import { calcularHuecos, ventanasDelDia } from './huecos.js';

const BA = 'America/Argentina/Buenos_Aires';
const lunes = '2027-01-04';
const horas = (desde: string, hasta: string) => ventanasDelDia(lunes, BA, [{ desde, hasta }]);
const inicios = (hs: { inicio: number }[]) =>
  hs.map((h) => new Date(h.inicio - 3 * 3_600_000).toISOString().slice(11, 16)); // hora argentina

describe('calcularHuecos', () => {
  const base = { ocupados: [], duracionMin: 45, intervaloMin: 30, desde: 0 };

  it('pasa la hora del negocio a UTC', () => {
    expect(new Date(horas('09:00', '10:00')[0].inicio).toISOString()).toBe('2027-01-04T12:00:00.000Z');
  });

  it('solo ofrece turnos que terminan antes del cierre', () => {
    expect(inicios(calcularHuecos({ ...base, ventanas: horas('09:00', '11:00') }))).toEqual(['09:00', '09:30', '10:00']);
  });

  it('saltea lo ocupado, pero permite turnos pegados', () => {
    const ocupados = horas('09:45', '10:30');
    const ventanas = horas('09:00', '12:00');
    expect(inicios(calcularHuecos({ ...base, ventanas, ocupados }))).toEqual(['09:00', '10:30', '11:00']);
  });

  it('respeta la anticipación mínima', () => {
    const desde = horas('10:10', '11:00')[0].inicio;
    expect(inicios(calcularHuecos({ ...base, desde, ventanas: horas('09:00', '12:00') }))).toEqual(['10:30', '11:00']);
  });
});
