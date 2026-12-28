import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Negocio, NegocioDetalle, NegocioResumen, Hueco } from '@turnos/shared';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { DB, type Db } from '../db/db.module.js';
import { miembros, negocios, profesionales, profesionalServicios, servicios } from '../db/schema.js';
import { DisponibilidadService } from '../disponibilidad/disponibilidad.service.js';

@Injectable()
export class NegociosService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly disponibilidad: DisponibilidadService,
  ) {}

  buscar(q: string): Promise<NegocioResumen[]> {
    const patron = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
    return this.db
      .select({
        id: negocios.id,
        slug: negocios.slug,
        nombre: negocios.nombre,
        descripcion: negocios.descripcion,
        direccion: negocios.direccion,
        ciudad: negocios.ciudad,
      })
      .from(negocios)
      .where(and(eq(negocios.activo, true), q ? sql`extensions.unaccent(${negocios.nombre} || ' ' || ${negocios.ciudad}) ilike extensions.unaccent(${patron})` : undefined))
      .orderBy(asc(negocios.nombre))
      .limit(50);
  }

  private async activo(slug: string) {
    const [n] = await this.db
      .select()
      .from(negocios)
      .where(and(eq(negocios.slug, slug), eq(negocios.activo, true)));
    if (!n) throw new NotFoundException('No encontramos ese negocio.');
    return n;
  }

  async detalle(slug: string): Promise<NegocioDetalle> {
    const n = await this.activo(slug);
    const [servs, profs] = await Promise.all([
      this.db
        .select()
        .from(servicios)
        .where(and(eq(servicios.negocioId, n.id), eq(servicios.activo, true)))
        .orderBy(asc(servicios.nombre)),
      this.db
        .select()
        .from(profesionales)
        .where(and(eq(profesionales.negocioId, n.id), eq(profesionales.activo, true)))
        .orderBy(asc(profesionales.nombre)),
    ]);
    const pares = profs.length
      ? await this.db
          .select()
          .from(profesionalServicios)
          .where(inArray(profesionalServicios.profesionalId, profs.map((p) => p.id)))
      : [];
    return {
      ...aNegocio(n),
      servicios: servs.map(({ negocioId: _, ...s }) => s),
      profesionales: profs.map(({ negocioId: _, ...p }) => ({
        ...p,
        servicioIds: pares.filter((x) => x.profesionalId === p.id).map((x) => x.servicioId),
      })),
    };
  }

  async huecos(slug: string, servicioId: string, fecha: string, profesionalId?: string): Promise<Hueco[]> {
    const n = await this.activo(slug);
    const [s] = await this.db
      .select()
      .from(servicios)
      .where(and(eq(servicios.id, servicioId), eq(servicios.negocioId, n.id), eq(servicios.activo, true)));
    if (!s) throw new NotFoundException('No encontramos ese servicio.');
    return this.disponibilidad.huecos(n, s, fecha, profesionalId);
  }

  /** Crea el negocio y deja a quien lo crea como dueño */
  async crear(usuarioId: string, datos: { nombre: string; ciudad?: string; direccion?: string; telefono?: string }): Promise<Negocio> {
    const base =
      datos.nombre
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'negocio';
    return this.db.transaction(async (tx) => {
      const insertar = (slug: string) =>
        tx
          .insert(negocios)
          .values({ ...datos, slug })
          .onConflictDoNothing({ target: negocios.slug })
          .returning();
      const [n] = await insertar(base);
      const creado = n ?? (await insertar(`${base}-${randomBytes(3).toString('hex')}`))[0];
      await tx.insert(miembros).values({ negocioId: creado.id, usuarioId, rol: 'dueno' });
      return aNegocio(creado);
    });
  }
}

export function aNegocio({ creadoEn: _, ...n }: typeof negocios.$inferSelect): Negocio {
  return n;
}
