import { Controller, Get, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { ErroresFilter } from './comun/errores.filter.js';
import { DbModule } from './db/db.module.js';
import { DisponibilidadService } from './disponibilidad/disponibilidad.service.js';
import { NegociosController } from './negocios/negocios.controller.js';
import { NegociosService } from './negocios/negocios.service.js';
import { MiembrosService } from './panel/miembros.service.js';
import { PanelController } from './panel/panel.controller.js';
import { PanelService } from './panel/panel.service.js';
import { TurnosController } from './turnos/turnos.controller.js';
import { TurnosService } from './turnos/turnos.service.js';
import { SupabaseAdmin } from './comun/supabase-admin.js';
import { CuentaService } from './yo/cuenta.service.js';
import { YoController } from './yo/yo.controller.js';

@Controller('salud')
class SaludController {
  @Get()
  ver() {
    return { ok: true };
  }
}

@Module({
  imports: [
    DbModule,
    EventEmitterModule.forRoot(),
    // Hasta 200 pedidos por minuto y por IP
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 200 }]),
  ],
  controllers: [SaludController, YoController, NegociosController, TurnosController, PanelController],
  providers: [
    DisponibilidadService,
    NegociosService,
    TurnosService,
    PanelService,
    MiembrosService,
    CuentaService,
    SupabaseAdmin,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_FILTER, useClass: ErroresFilter },
  ],
})
export class AppModule {}
