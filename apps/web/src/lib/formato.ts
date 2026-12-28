export const pesos = (n: number) =>
  n.toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });

export const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

/** Lee un <form> como objeto de textos */
export const campos = (f: HTMLFormElement) => Object.fromEntries(new FormData(f)) as Record<string, string>;
