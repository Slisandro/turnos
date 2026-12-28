import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { EstadoTurno, MiTurno, TurnoPanel } from '@turnos/shared';
import { and, asc, desc, eq, gt, lt, type SQL } from 'drizzle-orm';
import { DateTime } from 'luxon';
import type { UsuarioActual } from '../comun/auth.guard.js';
import { DB, type Db } from '../db/db.module.js';
import { clientes, negocios, perfiles, profesionales, servicios, turnos } from '../db/schema.js';
import { DisponibilidadService } from '../disponibilidad/disponibilidad.service.js';
import { TURNO_CANCELADO, TURNO_CREADO, type TurnoCancelado, type TurnoCreado } from './eventos.js';

const MIN = 60_000;

/** A qué estados se puede pasar desde cada uno, a mano desde el panel */
const TRANSICIONES: Record<EstadoTurno, EstadoTurno[]> = {
  pendiente: ['confirmado', 'cancelado'],
  confirmado: ['cancelado', 'completado', 'ausente'],
  completado: ['ausente'],
  ausente: ['completado'],
  cancelado: [],
};

export interface NuevoTurno {
  servicioId: string;
  profesionalId: string;
  inicio: Date;
  nota?: string;
}

@Injectable()
export class TurnosService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly disponibilidad: DisponibilidadService,
    private readonly eventos: EventEmitter2,
  ) {}

  /** Reserva desde la app: respeta horarios, bloqueos y anticipación */
  async reservar(u: UsuarioActual, datos: NuevoTurno): Promise<{ id: string }> {
    const [fila] = await this.db
      .select({ servicio: servicios, negocio: negocios })
      .from(servicios)
      .innerJoin(negocios, eq(negocios.id, servicios.negocioId))
      .where(and(eq(servicios.id, datos.servicioId), eq(servicios.activo, true), eq(negocios.activo, true)));
    if (!fila) throw new NotFoundException('Ese servicio ya no está disponible.');
    const { servicio, negocio } = fila;

    const fecha = DateTime.fromJSDate(datos.inicio, { zone: negocio.zonaHoraria }).toISODate()!;
    const libres = await this.disponibilidad.huecos(negocio, servicio, fecha, datos.profesionalId);
    if (!libres.some((h) => h.inicio === datos.inicio.toISOString())) {
      throw new ConflictException('Ese horario ya no está disponible. Elegí otro.');
    }

    // Entre el control de arriba y este insert puede colarse otra reserva:
    // en ese caso la restricción turnos_sin_superposicion la rechaza (409).
    const id = await this.db.transaction(async (tx) => {
      const [perfil] = await tx.select().from(perfiles).where(eq(perfiles.id, u.id));
      const contacto = { nombre: perfil?.nombre || u.email || 'Sin nombre', telefono: perfil?.telefono ?? null };
      const [cliente] = await tx
        .insert(clientes)
        .values({ negocioId: negocio.id, usuarioId: u.id, ...contacto })
        .onConflictDoUpdate({ target: [clientes.negocioId, clientes.usuarioId], set: contacto })
        .returning({ id: clientes.id });
      return this.insertar(tx, servicio, cliente.id, datos, 'app');
    });
    this.eventos.emit(TURNO_CREADO, { turnoId: id } satisfies TurnoCreado);
    return { id };
  }

  /** Carga manual desde el panel: puede ir fuera de horario, pero nunca encima de otro turno */
  async cargar(
    negocioId: string,
    datos: NuevoTurno & { cliente: { nombre: string; telefono?: string } },
  ): Promise<{ id: string }> {
    const [servicio] = await this.db
      .select()
      .from(servicios)
      .where(and(eq(servicios.id, datos.servicioId), eq(servicios.negocioId, negocioId)));
    if (!servicio) throw new NotFoundException('No encontramos ese servicio.');
    const id = await this.db.transaction(async (tx) => {
      const [cliente] = await tx
        .insert(clientes)
        .values({ negocioId, nombre: datos.cliente.nombre, telefono: datos.cliente.telefono || null })
        .returning({ id: clientes.id });
      return this.insertar(tx, servicio, cliente.id, datos, 'panel');
    });
    this.eventos.emit(TURNO_CREADO, { turnoId: id } satisfies TurnoCreado);
    return { id };
  }

  private async insertar(
    tx: Pick<Db, 'insert'>,
    servicio: typeof servicios.$inferSelect,
    clienteId: string,
    datos: NuevoTurno,
    origen: 'app' | 'panel',
  ) {
    const [t] = await tx
      .insert(turnos)
      .values({
        negocioId: servicio.negocioId,
        profesionalId: datos.profesionalId,
        servicioId: servicio.id,
        clienteId,
        inicio: datos.inicio,
        fin: new Date(datos.inicio.getTime() + servicio.duracionMin * MIN),
        precio: servicio.precio,
        nota: datos.nota ?? '',
        origen,
      })
      .returning({ id: turnos.id });
    return t.id;
  }

  async mios(usuarioId: string): Promise<MiTurno[]> {
    const filas = await this.db
      .select({ t: turnos, negocio: negocios, profesional: profesionales.nombre, servicio: servicios.nombre })
      .from(turnos)
      .innerJoin(clientes, eq(clientes.id, turnos.clienteId))
      .innerJoin(negocios, eq(negocios.id, turnos.negocioId))
      .innerJoin(profesionales, eq(profesionales.id, turnos.profesionalId))
      .innerJoin(servicios, eq(servicios.id, turnos.servicioId))
      .where(eq(clientes.usuarioId, usuarioId))
      .orderBy(desc(turnos.inicio))
      .limit(100);
    return filas.map(({ t, negocio: n, profesional, servicio }) => ({
      id: t.id,
      inicio: t.inicio.toISOString(),
      fin: t.fin.toISOString(),
      estado: t.estado,
      precio: t.precio,
      profesional,
      servicio,
      negocio: { slug: n.slug, nombre: n.nombre, direccion: n.direccion, telefono: n.telefono, zonaHoraria: n.zonaHoraria },
      sePuedeCancelar: sePuedeCancelar(t, n.cancelacionMin),
    }));
  }

  async cancelarMio(usuarioId: string, turnoId: string) {
    const [fila] = await this.db
      .select({ t: turnos, cancelacionMin: negocios.cancelacionMin })
      .from(turnos)
      .innerJoin(clientes, eq(clientes.id, turnos.clienteId))
      .innerJoin(negocios, eq(negocios.id, turnos.negocioId))
      .where(and(eq(turnos.id, turnoId), eq(clientes.usuarioId, usuarioId)));
    if (!fila) throw new NotFoundException('No encontramos ese turno.');
    if (!sePuedeCancelar(fila.t, fila.cancelacionMin)) {
      throw new ConflictException('Este turno ya no se puede cancelar desde la app. Comunicate con el negocio.');
    }
    await this.pasarA(fila.t, 'cancelado', 'cliente');
  }

  async cambiarEstado(negocioId: string, turnoId: string, estado: EstadoTurno) {
    const [t] = await this.db
      .select()
      .from(turnos)
      .where(and(eq(turnos.id, turnoId), eq(turnos.negocioId, negocioId)));
    if (!t) throw new NotFoundException('No encontramos ese turno.');
    if (!TRANSICIONES[t.estado].includes(estado)) {
      throw new ConflictException(`Un turno ${t.estado} no puede pasar a ${estado}.`);
    }
    if ((estado === 'completado' || estado === 'ausente') && t.inicio > new Date()) {
      throw new ConflictException('El turno todavía no empezó.');
    }
    await this.pasarA(t, estado, 'negocio');
  }

  private async pasarA(t: typeof turnos.$inferSelect, estado: EstadoTurno, por: 'cliente' | 'negocio') {
    // El estado anterior va en el where por si otra persona lo cambió recién
    const [ok] = await this.db
      .update(turnos)
      .set({ estado, canceladoEn: estado === 'cancelado' ? new Date() : null })
      .where(and(eq(turnos.id, t.id), eq(turnos.estado, t.estado)))
      .returning({ id: turnos.id });
    if (!ok) throw new ConflictException('El turno cambió recién. Actualizá y probá de nuevo.');
    if (estado === 'cancelado') {
      this.eventos.emit(TURNO_CANCELADO, { turnoId: t.id, por } satisfies TurnoCancelado);
    }
  }

  async agenda(negocioId: string, desde: Date, hasta: Date): Promise<TurnoPanel[]> {
    const filtro: SQL | undefined = and(eq(turnos.negocioId, negocioId), lt(turnos.inicio, hasta), gt(turnos.fin, desde));
    const filas = await this.db
      .select({
        t: turnos,
        profesional: { id: profesionales.id, nombre: profesionales.nombre },
        servicio: { id: servicios.id, nombre: servicios.nombre },
        cliente: { id: clientes.id, nombre: clientes.nombre, telefono: clientes.telefono },
      })
      .from(turnos)
      .innerJoin(profesionales, eq(profesionales.id, turnos.profesionalId))
      .innerJoin(servicios, eq(servicios.id, turnos.servicioId))
      .innerJoin(clientes, eq(clientes.id, turnos.clienteId))
      .where(filtro)
      .orderBy(asc(turnos.inicio));
    return filas.map(({ t, ...resto }) => ({
      id: t.id,
      inicio: t.inicio.toISOString(),
      fin: t.fin.toISOString(),
      estado: t.estado,
      origen: t.origen,
      precio: t.precio,
      nota: t.nota,
      ...resto,
    }));
  }
}

function sePuedeCancelar(t: { estado: EstadoTurno; inicio: Date }, cancelacionMin: number) {
  const activo = t.estado === 'pendiente' || t.estado === 'confirmado';
  return activo && t.inicio.getTime() - cancelacionMin * MIN >= Date.now();
}
