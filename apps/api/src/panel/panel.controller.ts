import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query, UseGuards } from '@nestjs/common';
import { IANAZone } from 'luxon';
import { z } from 'zod';
import { AuthGuard } from '../comun/auth.guard.js';
import { MiembroGuard, SoloDueno } from '../comun/miembro.guard.js';
import { alMenosUno, FechaHora, Nombre, Texto, Uuid, zod } from '../comun/zod.pipe.js';
import { TurnosService } from '../turnos/turnos.service.js';
import { MiembrosService } from './miembros.service.js';
import { PanelService } from './panel.service.js';

const EditarNegocio = z
  .object({
    nombre: Nombre,
    descripcion: Texto(1000),
    direccion: Texto(200),
    ciudad: Texto(100),
    telefono: Texto(40),
    zonaHoraria: z.string().refine((v) => IANAZone.isValidZone(v), 'Zona horaria inválida'),
    intervaloMin: z.int().min(5).max(240),
    anticipacionMin: z.int().min(0).max(43_200),
    cancelacionMin: z.int().min(0).max(43_200),
    maxDias: z.int().min(1).max(365),
    activo: z.boolean(),
  })
  .partial()
  .refine(alMenosUno, 'No hay cambios');

const Servicio = z.object({
  nombre: Nombre,
  descripcion: Texto(500).optional(),
  duracionMin: z.int().min(5).max(1440),
  precio: z.int().min(0).max(1_000_000_000),
  activo: z.boolean().optional(),
});
const EditarServicio = Servicio.partial().refine(alMenosUno, 'No hay cambios');

const Profesional = z.object({
  nombre: Nombre,
  activo: z.boolean().optional(),
  servicioIds: z.array(Uuid).max(200).optional(),
});
const EditarProfesional = Profesional.partial().refine(alMenosUno, 'No hay cambios');

const Hora = z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/, 'Usá el formato HH:mm');
const Semana = z
  .array(z.object({ diaSemana: z.int().min(1).max(7), desde: Hora, hasta: Hora }))
  .max(50)
  .refine((hs) => hs.every((h) => h.hasta > h.desde), 'La hora de cierre tiene que ser posterior a la de apertura')
  .refine(
    (hs) =>
      hs.every((a, i) => hs.every((b, j) => i === j || a.diaSemana !== b.diaSemana || a.hasta <= b.desde || b.hasta <= a.desde)),
    'Hay horarios superpuestos en el mismo día',
  );

const NuevoBloqueo = z
  .object({ profesionalId: Uuid.nullable(), inicio: FechaHora, fin: FechaHora, motivo: Texto(200).optional() })
  .refine((b) => b.fin > b.inicio, 'El final tiene que ser posterior al inicio');

const Rango = z
  .object({ desde: FechaHora, hasta: FechaHora })
  .refine((r) => r.hasta > r.desde && r.hasta.getTime() - r.desde.getTime() <= 62 * 86_400_000, 'Pedí hasta dos meses');

const CargarTurno = z.object({
  servicioId: Uuid,
  profesionalId: Uuid,
  inicio: FechaHora,
  nota: Texto(500).optional(),
  cliente: z.object({ nombre: Nombre, telefono: Texto(40).optional() }),
});
const CambiarEstado = z.object({ estado: z.enum(['confirmado', 'cancelado', 'completado', 'ausente']) });
const InvitarMiembro = z.object({ email: z.string().trim().toLowerCase().pipe(z.email('Email inválido')) });

/** Todo lo que ve y hace un negocio sobre sus propios datos */
@Controller('panel/:negocioId')
@UseGuards(AuthGuard, MiembroGuard)
export class PanelController {
  constructor(
    private readonly panel: PanelService,
    private readonly turnos: TurnosService,
    private readonly miembros: MiembrosService,
  ) {}

  @Get()
  negocio(@Param('negocioId') n: string) {
    return this.panel.negocio(n);
  }

  @Patch()
  @SoloDueno()
  editarNegocio(@Param('negocioId') n: string, @Body(zod(EditarNegocio)) d: z.output<typeof EditarNegocio>) {
    return this.panel.editarNegocio(n, d);
  }

  @Get('servicios')
  servicios(@Param('negocioId') n: string) {
    return this.panel.servicios(n);
  }

  @Post('servicios')
  crearServicio(@Param('negocioId') n: string, @Body(zod(Servicio)) d: z.output<typeof Servicio>) {
    return this.panel.crearServicio(n, d);
  }

  @Patch('servicios/:id')
  @HttpCode(204)
  editarServicio(
    @Param('negocioId') n: string,
    @Param('id', zod(Uuid)) id: string,
    @Body(zod(EditarServicio)) d: z.output<typeof EditarServicio>,
  ) {
    return this.panel.editarServicio(n, id, d);
  }

  @Get('profesionales')
  profesionales(@Param('negocioId') n: string) {
    return this.panel.profesionales(n);
  }

  @Post('profesionales')
  crearProfesional(@Param('negocioId') n: string, @Body(zod(Profesional)) d: z.output<typeof Profesional>) {
    return this.panel.crearProfesional(n, d);
  }

  @Patch('profesionales/:id')
  @HttpCode(204)
  editarProfesional(
    @Param('negocioId') n: string,
    @Param('id', zod(Uuid)) id: string,
    @Body(zod(EditarProfesional)) d: z.output<typeof EditarProfesional>,
  ) {
    return this.panel.editarProfesional(n, id, d);
  }

  @Put('profesionales/:id/horarios')
  @HttpCode(204)
  guardarHorarios(
    @Param('negocioId') n: string,
    @Param('id', zod(Uuid)) id: string,
    @Body(zod(Semana)) d: z.output<typeof Semana>,
  ) {
    return this.panel.guardarHorarios(n, id, d);
  }

  @Get('bloqueos')
  bloqueos(@Param('negocioId') n: string) {
    return this.panel.bloqueos(n);
  }

  @Post('bloqueos')
  crearBloqueo(@Param('negocioId') n: string, @Body(zod(NuevoBloqueo)) d: z.output<typeof NuevoBloqueo>) {
    return this.panel.crearBloqueo(n, d);
  }

  @Delete('bloqueos/:id')
  @HttpCode(204)
  borrarBloqueo(@Param('negocioId') n: string, @Param('id', zod(Uuid)) id: string) {
    return this.panel.borrarBloqueo(n, id);
  }

  @Get('turnos')
  agenda(@Param('negocioId') n: string, @Query(zod(Rango)) r: z.output<typeof Rango>) {
    return this.turnos.agenda(n, r.desde, r.hasta);
  }

  @Post('turnos')
  cargarTurno(@Param('negocioId') n: string, @Body(zod(CargarTurno)) d: z.output<typeof CargarTurno>) {
    return this.turnos.cargar(n, d);
  }

  @Patch('turnos/:id')
  @HttpCode(204)
  cambiarEstado(
    @Param('negocioId') n: string,
    @Param('id', zod(Uuid)) id: string,
    @Body(zod(CambiarEstado)) d: z.output<typeof CambiarEstado>,
  ) {
    return this.turnos.cambiarEstado(n, id, d.estado);
  }

  @Get('miembros')
  @SoloDueno()
  equipo(@Param('negocioId') n: string) {
    return this.miembros.equipo(n);
  }

  @Post('miembros/invitaciones')
  @HttpCode(204)
  @SoloDueno()
  invitar(@Param('negocioId') n: string, @Body(zod(InvitarMiembro)) d: z.output<typeof InvitarMiembro>) {
    return this.miembros.invitar(n, d.email);
  }

  @Delete('miembros/invitaciones/:id')
  @HttpCode(204)
  @SoloDueno()
  anularInvitacion(@Param('negocioId') n: string, @Param('id', zod(Uuid)) id: string) {
    return this.miembros.anularInvitacion(n, id);
  }

  @Delete('miembros/:usuarioId')
  @HttpCode(204)
  @SoloDueno()
  quitarMiembro(@Param('negocioId') n: string, @Param('usuarioId', zod(Uuid)) id: string) {
    return this.miembros.quitar(n, id);
  }
}
