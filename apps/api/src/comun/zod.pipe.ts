import { BadRequestException, type PipeTransform } from '@nestjs/common';
import { z } from 'zod';

z.config(z.locales.es());

/** Valida un body, query o parámetro: @Body(zod(MiSchema)) */
export function zod<T extends z.ZodType>(schema: T): PipeTransform<unknown, z.output<T>> {
  return {
    transform(valor) {
      const r = schema.safeParse(valor);
      if (r.success) return r.data;
      const e = r.error.issues[0];
      const campo = e.path.join('.');
      throw new BadRequestException(campo ? `${campo}: ${e.message}` : e.message);
    },
  };
}

export const Uuid = z.guid();
export const Texto = (max: number) => z.string().trim().max(max);
export const Nombre = Texto(100).min(1);
export const FechaHora = z.iso.datetime({ offset: true }).transform((v) => new Date(v));

/** Para los PATCH: todo opcional, pero al menos un campo */
export const alMenosUno = (o: object) => Object.values(o).some((v) => v !== undefined);
