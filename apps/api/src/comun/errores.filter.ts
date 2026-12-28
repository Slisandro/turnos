import { BadRequestException, Catch, ConflictException, type ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';

/** Traduce los errores de Postgres que son culpa del pedido y no del servidor */
@Catch()
export class ErroresFilter extends BaseExceptionFilter {
  override catch(error: unknown, host: ArgumentsHost) {
    super.catch(traducir(error), host);
  }
}

function traducir(error: unknown) {
  switch (codigoPg(error)) {
    case '23P01':
      return new ConflictException('Ese horario se acaba de ocupar. Elegí otro.');
    case '23503':
      return new BadRequestException('Alguno de los datos elegidos no existe en este negocio.');
    default:
      return error;
  }
}

/** Drizzle envuelve el error original en `cause` */
export function codigoPg(error: unknown): string | undefined {
  const e = error as { code?: string; cause?: { code?: string } } | undefined;
  return e?.cause?.code ?? e?.code;
}
