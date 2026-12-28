import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Bloqueo, Horario, Negocio, ProfesionalPanel, Servicio } from '@turnos/shared';
import { and, asc, eq, gt, inArray } from 'drizzle-orm';
import { DB, type Db } from '../db/db.module.js';
import { bloqueos, horarios, negocios, profesionales, profesionalServicios, servicios } from '../db/schema.js';
import { aNegocio } from '../negocios/negocios.service.js';

type Nuevo<T extends { $inferInsert: object }> = Omit<T['$inferInsert'], 'id' | 'negocioId'>;
interface DatosProfesional {
  nombre?: string;
  activo?: boolean;
  servicioIds?: string[];
}

@Injectable()
export class PanelService {
  constructor(@Inject(DB) private readonly db: Db) {}

  async negocio(id: string): Promise<Negocio> {
    const [n] = await this.db.select().from(negocios).where(eq(negocios.id, id));
    return aNegocio(n);
  }

  async editarNegocio(id: string, datos: Partial<typeof negocios.$inferInsert>): Promise<Negocio> {
    const [n] = await this.db.update(negocios).set(datos).where(eq(negocios.id, id)).returning();
    return aNegocio(n);
  }

  async servicios(negocioId: string): Promise<Servicio[]> {
    const filas = await this.db
      .select()
      .from(servicios)
      .where(eq(servicios.negocioId, negocioId))
      .orderBy(asc(servicios.nombre));
    return filas.map(({ negocioId: _, ...s }) => s);
  }

  async crearServicio(negocioId: string, datos: Nuevo<typeof servicios>) {
    const [s] = await this.db.insert(servicios).values({ ...datos, negocioId }).returning({ id: servicios.id });
    return s;
  }

  async editarServicio(negocioId: string, id: string, datos: Partial<Nuevo<typeof servicios>>) {
    const [s] = await this.db
      .update(servicios)
      .set(datos)
      .where(and(eq(servicios.id, id), eq(servicios.negocioId, negocioId)))
      .returning({ id: servicios.id });
    if (!s) throw new NotFoundException('No encontramos ese servicio.');
  }

  async profesionales(negocioId: string): Promise<ProfesionalPanel[]> {
    const profs = await this.db
      .select({ id: profesionales.id, nombre: profesionales.nombre, activo: profesionales.activo })
      .from(profesionales)
      .where(eq(profesionales.negocioId, negocioId))
      .orderBy(asc(profesionales.nombre));
    if (!profs.length) return [];
    const [pares, hs] = await Promise.all([
      this.db.select().from(profesionalServicios).where(eq(profesionalServicios.negocioId, negocioId)),
      this.db
        .select()
        .from(horarios)
        .where(inArray(horarios.profesionalId, profs.map((p) => p.id)))
        .orderBy(asc(horarios.diaSemana), asc(horarios.desde)),
    ]);
    return profs.map((p) => ({
      ...p,
      servicioIds: pares.filter((x) => x.profesionalId === p.id).map((x) => x.servicioId),
      horarios: hs
        .filter((h) => h.profesionalId === p.id)
        .map((h) => ({ diaSemana: h.diaSemana, desde: h.desde.slice(0, 5), hasta: h.hasta.slice(0, 5) })),
    }));
  }

  crearProfesional(negocioId: string, { servicioIds = [], ...datos }: DatosProfesional & { nombre: string }) {
    return this.db.transaction(async (tx) => {
      const [p] = await tx.insert(profesionales).values({ ...datos, negocioId }).returning({ id: profesionales.id });
      await this.asignar(tx, negocioId, p.id, servicioIds);
      return p;
    });
  }

  async editarProfesional(negocioId: string, id: string, { servicioIds, ...datos }: DatosProfesional) {
    await this.db.transaction(async (tx) => {
      await this.exigirProfesional(tx, negocioId, id);
      if (datos.nombre !== undefined || datos.activo !== undefined) {
        await tx.update(profesionales).set(datos).where(eq(profesionales.id, id));
      }
      if (servicioIds) {
        await tx.delete(profesionalServicios).where(eq(profesionalServicios.profesionalId, id));
        await this.asignar(tx, negocioId, id, servicioIds);
      }
    });
  }

  async guardarHorarios(negocioId: string, profesionalId: string, semana: Horario[]) {
    await this.db.transaction(async (tx) => {
      await this.exigirProfesional(tx, negocioId, profesionalId);
      await tx.delete(horarios).where(eq(horarios.profesionalId, profesionalId));
      if (semana.length) await tx.insert(horarios).values(semana.map((h) => ({ ...h, profesionalId })));
    });
  }

  /** Bloquea la fila para que dos ediciones a la vez no se mezclen */
  private async exigirProfesional(tx: Pick<Db, 'select'>, negocioId: string, id: string) {
    const [p] = await tx
      .select({ id: profesionales.id })
      .from(profesionales)
      .where(and(eq(profesionales.id, id), eq(profesionales.negocioId, negocioId)))
      .for('update');
    if (!p) throw new NotFoundException('No encontramos a ese profesional.');
  }

  private async asignar(tx: Pick<Db, 'insert'>, negocioId: string, profesionalId: string, ids: string[]) {
    if (!ids.length) return;
    await tx
      .insert(profesionalServicios)
      .values([...new Set(ids)].map((servicioId) => ({ negocioId, profesionalId, servicioId })));
  }

  async bloqueos(negocioId: string): Promise<Bloqueo[]> {
    const filas = await this.db
      .select()
      .from(bloqueos)
      .where(and(eq(bloqueos.negocioId, negocioId), gt(bloqueos.fin, new Date())))
      .orderBy(asc(bloqueos.inicio));
    return filas.map(({ negocioId: _, inicio, fin, ...b }) => ({
      ...b,
      inicio: inicio.toISOString(),
      fin: fin.toISOString(),
    }));
  }

  async crearBloqueo(negocioId: string, datos: Nuevo<typeof bloqueos>) {
    const [b] = await this.db.insert(bloqueos).values({ ...datos, negocioId }).returning({ id: bloqueos.id });
    return b;
  }

  async borrarBloqueo(negocioId: string, id: string) {
    await this.db.delete(bloqueos).where(and(eq(bloqueos.id, id), eq(bloqueos.negocioId, negocioId)));
  }
}
