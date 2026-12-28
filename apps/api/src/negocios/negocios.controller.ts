import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { AuthGuard, Usuario, type UsuarioActual } from '../comun/auth.guard.js';
import { Nombre, Texto, Uuid, zod } from '../comun/zod.pipe.js';
import { NegociosService } from './negocios.service.js';

const Buscar = z.object({ q: Texto(100).default('') });
const Disponibilidad = z.object({ servicioId: Uuid, fecha: z.iso.date(), profesionalId: Uuid.optional() });
const Crear = z.object({
  nombre: Nombre,
  ciudad: Texto(100).optional(),
  direccion: Texto(200).optional(),
  telefono: Texto(40).optional(),
});

@Controller('negocios')
export class NegociosController {
  constructor(private readonly negocios: NegociosService) {}

  @Get()
  buscar(@Query(zod(Buscar)) { q }: z.output<typeof Buscar>) {
    return this.negocios.buscar(q);
  }

  @Get(':slug')
  detalle(@Param('slug') slug: string) {
    return this.negocios.detalle(slug);
  }

  @Get(':slug/disponibilidad')
  disponibilidad(@Param('slug') slug: string, @Query(zod(Disponibilidad)) q: z.output<typeof Disponibilidad>) {
    return this.negocios.huecos(slug, q.servicioId, q.fecha, q.profesionalId);
  }

  @Post()
  @UseGuards(AuthGuard)
  crear(@Usuario() u: UsuarioActual, @Body(zod(Crear)) datos: z.output<typeof Crear>) {
    return this.negocios.crear(u.id, datos);
  }
}
