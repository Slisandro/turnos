import {
  createParamDecorator,
  Inject,
  Injectable,
  Logger,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import { createRemoteJWKSet, errors, jwtVerify, type JWTPayload } from 'jose';
import { CONFIG, type Config } from '../config.js';

export interface UsuarioActual {
  id: string;
  email: string | null;
}
export type PedidoConUsuario = Request & { usuario: UsuarioActual };

/** Exige un token de Supabase Auth válido */
@Injectable()
export class AuthGuard implements CanActivate {
  private readonly log = new Logger(AuthGuard.name);
  private readonly verificar: (token: string) => Promise<JWTPayload>;

  constructor(@Inject(CONFIG) config: Config) {
    const emisor = `${config.SUPABASE_URL}/auth/v1`;
    const opciones = { issuer: emisor, audience: 'authenticated' };
    if (config.SUPABASE_JWT_SECRET) {
      const secreto = new TextEncoder().encode(config.SUPABASE_JWT_SECRET);
      this.verificar = async (t) => (await jwtVerify(t, secreto, { ...opciones, algorithms: ['HS256'] })).payload;
    } else {
      const claves = createRemoteJWKSet(new URL(`${emisor}/.well-known/jwks.json`));
      this.verificar = async (t) => (await jwtVerify(t, claves, opciones)).payload;
    }
  }

  async canActivate(ctx: ExecutionContext) {
    const pedido = ctx.switchToHttp().getRequest<PedidoConUsuario>();
    const token = pedido.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
    if (!token) throw new UnauthorizedException('Iniciá sesión para continuar.');
    try {
      const p = await this.verificar(token);
      if (!p.sub) throw new Error('El token no tiene usuario');
      pedido.usuario = { id: p.sub, email: typeof p.email === 'string' && p.email ? p.email : null };
      return true;
    } catch (e) {
      // Un token vencido es normal; cualquier otra cosa suele ser configuración
      if (!(e instanceof errors.JWTExpired)) this.log.warn(`Token rechazado: ${(e as Error).message}`);
      throw new UnauthorizedException('Tu sesión venció. Volvé a iniciar sesión.');
    }
  }
}

export const Usuario = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<PedidoConUsuario>().usuario,
);
