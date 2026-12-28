import { DateTime } from 'luxon';

export const pesos = (n: number) => `$ ${String(n).replace(/\B(?=(\d{3})+$)/g, '.')}`;

/** Siempre en la hora del negocio, aunque el celular esté en otra zona */
export const enZona = (iso: string, zona: string) => DateTime.fromISO(iso, { zone: zona, locale: 'es' });

export const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
