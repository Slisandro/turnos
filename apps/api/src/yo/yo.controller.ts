import { Body, Controller, Get, HttpCode, Inject, Patch, UseGuards } from '@nestjs/common';
import type { Yo } from '@turnos/shared';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { AuthGuard, Usuario, type UsuarioActual } from '../comun/auth.guard.js';
import { alMenosUno, Nombre, Texto, zod } from '../comun/zod.pipe.js';
import { DB, type Db } from '../db/db.module.js';
import { miembros, negocios, perfiles } from '../db/schema.js';

const Editar = z.object({ nombre: Nombre, telefono: Texto(40) }).partial().refine(alMenosUno, 'No hay cambios');

@Controller('yo')
@UseGuards(AuthGuard)
export class YoController {
  constructor(@Inject(DB) private readonly db: Db) {}

  @Get()
  async ver(@Usuario() u: UsuarioActual): Promise<Yo> {
    const [perfil] = await this.db.select().from(perfiles).where(eq(perfiles.id, u.id));
    const suyos = await this.db
      .select({ id: negocios.id, slug: negocios.slug, nombre: negocios.nombre, rol: miembros.rol })
      .from(miembros)
      .innerJoin(negocios, eq(negocios.id, miembros.negocioId))
      .where(eq(miembros.usuarioId, u.id))
      .orderBy(asc(negocios.nombre));
    return { ...u, nombre: perfil?.nombre ?? '', telefono: perfil?.telefono ?? null, negocios: suyos };
  }

  @Patch()
  @HttpCode(204)
  async editar(@Usuario() u: UsuarioActual, @Body(zod(Editar)) datos: z.output<typeof Editar>) {
    await this.db.update(perfiles).set(datos).where(eq(perfiles.id, u.id));
  }
}
