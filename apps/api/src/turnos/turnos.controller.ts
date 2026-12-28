import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { AuthGuard, Usuario, type UsuarioActual } from '../comun/auth.guard.js';
import { FechaHora, Texto, Uuid, zod } from '../comun/zod.pipe.js';
import { TurnosService } from './turnos.service.js';

const Reservar = z.object({
  servicioId: Uuid,
  profesionalId: Uuid,
  inicio: FechaHora,
  nota: Texto(500).optional(),
});

@Controller('turnos')
@UseGuards(AuthGuard)
export class TurnosController {
  constructor(private readonly turnos: TurnosService) {}

  @Post()
  reservar(@Usuario() u: UsuarioActual, @Body(zod(Reservar)) datos: z.output<typeof Reservar>) {
    return this.turnos.reservar(u, datos);
  }

  @Get('mios')
  mios(@Usuario() u: UsuarioActual) {
    return this.turnos.mios(u.id);
  }

  @Post(':id/cancelar')
  @HttpCode(204)
  cancelar(@Usuario() u: UsuarioActual, @Param('id', zod(Uuid)) id: string) {
    return this.turnos.cancelarMio(u.id, id);
  }
}
