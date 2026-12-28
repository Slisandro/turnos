import {
  ForbiddenException,
  Inject,
  Injectable,
  SetMetadata,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { and, eq } from 'drizzle-orm';
import { DB, type Db } from '../db/db.module.js';
import { miembros } from '../db/schema.js';
import type { PedidoConUsuario } from './auth.guard.js';
import { Uuid } from './zod.pipe.js';

const SOLO_DUENO = 'soloDueno';
export const SoloDueno = () => SetMetadata(SOLO_DUENO, true);

/** Va después de AuthGuard. Exige que el usuario pertenezca al negocio de la URL */
@Injectable()
export class MiembroGuard implements CanActivate {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    const pedido = ctx.switchToHttp().getRequest<PedidoConUsuario>();
    const negocioId = Uuid.safeParse(pedido.params.negocioId);
    const [m] = negocioId.success
      ? await this.db
          .select({ rol: miembros.rol })
          .from(miembros)
          .where(and(eq(miembros.negocioId, negocioId.data), eq(miembros.usuarioId, pedido.usuario.id)))
      : [];
    if (!m) throw new ForbiddenException('No tenés acceso a este negocio.');
    if (m.rol !== 'dueno' && this.reflector.get<boolean>(SOLO_DUENO, ctx.getHandler())) {
      throw new ForbiddenException('Solo el dueño del negocio puede hacer esto.');
    }
    return true;
  }
}
