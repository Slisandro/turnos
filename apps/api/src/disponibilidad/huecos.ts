import { DateTime } from 'luxon';

const MIN = 60_000;

/** Momentos en milisegundos. El fin no está incluido */
export interface Rango {
  inicio: number;
  fin: number;
}

/** Pasa los horarios de un día ("09:00" a "13:00") a momentos concretos en la zona del negocio */
export function ventanasDelDia(fecha: string, zona: string, horarios: { desde: string; hasta: string }[]): Rango[] {
  const momento = (hora: string) => DateTime.fromISO(`${fecha}T${hora.slice(0, 5)}`, { zone: zona }).toMillis();
  return horarios.map((h) => ({ inicio: momento(h.desde), fin: momento(h.hasta) }));
}

/** Horarios libres = ventanas de atención menos lo ocupado, cada `intervaloMin` minutos */
export function calcularHuecos(p: {
  ventanas: Rango[];
  ocupados: Rango[];
  duracionMin: number;
  intervaloMin: number;
  /** No ofrecer nada que empiece antes de este momento */
  desde: number;
}): Rango[] {
  const duracion = p.duracionMin * MIN;
  const huecos: Rango[] = [];
  for (const v of p.ventanas) {
    for (let inicio = v.inicio; inicio + duracion <= v.fin; inicio += p.intervaloMin * MIN) {
      const fin = inicio + duracion;
      if (inicio < p.desde) continue;
      if (p.ocupados.some((o) => o.inicio < fin && inicio < o.fin)) continue;
      huecos.push({ inicio, fin });
    }
  }
  return huecos.sort((a, b) => a.inicio - b.inicio);
}
