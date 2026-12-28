import { Inject, Injectable } from '@nestjs/common';
import type { Hueco } from '@turnos/shared';
import { and, asc, eq, gt, inArray, lt } from 'drizzle-orm';
import { DateTime } from 'luxon';
import { DB, type Db } from '../db/db.module.js';
import { bloqueos, horarios, profesionales, profesionalServicios, turnos, type negocios, type servicios } from '../db/schema.js';
import { calcularHuecos, ventanasDelDia, type Rango } from './huecos.js';

const rango = (r: { inicio: Date; fin: Date }): Rango => ({ inicio: r.inicio.getTime(), fin: r.fin.getTime() });

@Injectable()
export class DisponibilidadService {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** `fecha` es YYYY-MM-DD en la zona del negocio */
  async huecos(
    negocio: typeof negocios.$inferSelect,
    servicio: typeof servicios.$inferSelect,
    fecha: string,
    profesionalId?: string,
  ): Promise<Hueco[]> {
    const zona = negocio.zonaHoraria;
    const dia = DateTime.fromISO(fecha, { zone: zona });
    const ahora = DateTime.now().setZone(zona);
    if (dia < ahora.startOf('day') || dia > ahora.startOf('day').plus({ days: negocio.maxDias })) return [];

    const quienes = await this.db
      .select({ id: profesionales.id })
      .from(profesionales)
      .innerJoin(profesionalServicios, eq(profesionalServicios.profesionalId, profesionales.id))
      .where(
        and(
          eq(profesionales.negocioId, negocio.id),
          eq(profesionales.activo, true),
          eq(profesionalServicios.servicioId, servicio.id),
          profesionalId ? eq(profesionales.id, profesionalId) : undefined,
        ),
      )
      .orderBy(asc(profesionales.nombre), asc(profesionales.id));
    if (!quienes.length) return [];
    const ids = quienes.map((q) => q.id);

    const inicioDia = dia.toJSDate();
    const finDia = dia.plus({ days: 1 }).toJSDate();
    const [atencion, tomados, bloqueados] = await Promise.all([
      this.db
        .select()
        .from(horarios)
        .where(and(inArray(horarios.profesionalId, ids), eq(horarios.diaSemana, dia.weekday))),
      this.db
        .select({ profesionalId: turnos.profesionalId, inicio: turnos.inicio, fin: turnos.fin })
        .from(turnos)
        .where(
          and(
            inArray(turnos.profesionalId, ids),
            inArray(turnos.estado, ['pendiente', 'confirmado']),
            lt(turnos.inicio, finDia),
            gt(turnos.fin, inicioDia),
          ),
        ),
      this.db
        .select({ profesionalId: bloqueos.profesionalId, inicio: bloqueos.inicio, fin: bloqueos.fin })
        .from(bloqueos)
        .where(and(eq(bloqueos.negocioId, negocio.id), lt(bloqueos.inicio, finDia), gt(bloqueos.fin, inicioDia))),
    ]);

    // Si no se eligió profesional, cada horario aparece una vez, con el primero que esté libre
    const porInicio = new Map<number, Hueco>();
    for (const id of ids) {
      const libres = calcularHuecos({
        ventanas: ventanasDelDia(fecha, zona, atencion.filter((h) => h.profesionalId === id)),
        ocupados: [
          ...tomados.filter((t) => t.profesionalId === id),
          ...bloqueados.filter((b) => b.profesionalId === null || b.profesionalId === id),
        ].map(rango),
        duracionMin: servicio.duracionMin,
        intervaloMin: negocio.intervaloMin,
        desde: ahora.plus({ minutes: negocio.anticipacionMin }).toMillis(),
      });
      for (const h of libres) {
        if (!porInicio.has(h.inicio)) {
          porInicio.set(h.inicio, {
            inicio: new Date(h.inicio).toISOString(),
            fin: new Date(h.fin).toISOString(),
            profesionalId: id,
          });
        }
      }
    }
    return [...porInicio.entries()].sort((a, b) => a[0] - b[0]).map(([, h]) => h);
  }
}
