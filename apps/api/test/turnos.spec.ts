import type { Hueco, MiTurno, TurnoPanel } from '@turnos/shared';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DateTime } from 'luxon';
import { TURNO_CANCELADO, TURNO_CREADO } from '../src/turnos/eventos.js';
import { levantar } from './entorno.js';

type Entorno = Awaited<ReturnType<typeof levantar>>;
type Usuario = Awaited<ReturnType<Entorno['usuario']>>;

const lunes = DateTime.now().setZone('America/Argentina/Buenos_Aires').startOf('week').plus({ weeks: 1 });
const dia = lunes.toISODate()!;
const a = (hora: string) => DateTime.fromISO(`${dia}T${hora}`, { zone: lunes.zone }).toUTC().toISO()!;

let e: Entorno;
let duena: Usuario;
let ana: Usuario;
let beto: Usuario;
let panel: string;
let slug: string;
let corte: string;
let color: string;
let juan: string;
let pepa: string;

beforeAll(async () => {
  e = await levantar();
  [duena, ana, beto] = await Promise.all(['Dueña', 'Ana', 'Beto'].map(e.usuario));
  const n = (await duena.post('/negocios', { nombre: 'Peluquería Ñandú', ciudad: 'Olavarría' }).expect(201)).body;
  slug = n.slug;
  panel = `/panel/${n.id}`;
  corte = (await duena.post(`${panel}/servicios`, { nombre: 'Corte', duracionMin: 30, precio: 10000 }).expect(201)).body.id;
  color = (await duena.post(`${panel}/servicios`, { nombre: 'Color', duracionMin: 60, precio: 30000 }).expect(201)).body.id;
  juan = (await duena.post(`${panel}/profesionales`, { nombre: 'Juan', servicioIds: [corte] }).expect(201)).body.id;
  pepa = (await duena.post(`${panel}/profesionales`, { nombre: 'Pepa', servicioIds: [corte, color] }).expect(201)).body.id;
  for (const id of [juan, pepa]) {
    await duena.put(`${panel}/profesionales/${id}/horarios`, [{ diaSemana: 1, desde: '09:00', hasta: '11:00' }] as object).expect(204);
  }
}, 30_000);
afterAll(() => e?.cerrar());
beforeEach(() => e.sql`truncate turnos, bloqueos, clientes cascade`);

const libres = async (servicioId = corte, extra = '') =>
  (await e.http.get(`/negocios/${slug}/disponibilidad?servicioId=${servicioId}&fecha=${dia}${extra}`).expect(200)).body as Hueco[];
const reservar = (u: Usuario, hora = '09:00', profesionalId = juan, servicioId = corte) =>
  u.post('/turnos', { servicioId, profesionalId, inicio: a(hora) });

describe('sesión y permisos', () => {
  it('rechaza pedidos sin token, vencidos o de otra audiencia', async () => {
    await e.http.get('/yo').expect(401);
    await e.http.get('/yo').set('Authorization', `Bearer ${await ana.token('-1m')}`).expect(401);
    await e.http.get('/yo').set('Authorization', `Bearer ${await ana.token('1h', 'otra')}`).expect(401);
  });

  it('crea el perfil al registrarse', async () => {
    const yo = (await ana.get('/yo').expect(200)).body;
    expect(yo).toMatchObject({ nombre: 'Ana', telefono: '2284 000000', negocios: [] });
  });

  it('no deja entrar al panel de un negocio ajeno', async () => {
    await ana.get(`${panel}/turnos?desde=${a('00:00')}&hasta=${a('23:00')}`).expect(403);
    await ana.patch(panel, { nombre: 'Hackeado' }).expect(403);
    await duena.get('/panel/cualquiera').expect(403);
  });

  it('no deja usar servicios ni profesionales de otro negocio', async () => {
    const otro = (await beto.post('/negocios', { nombre: 'Peluquería Ñandú' }).expect(201)).body;
    expect(otro.slug).not.toBe(slug);
    await beto.post(`/panel/${otro.id}/profesionales`, { nombre: 'X', servicioIds: [corte] }).expect(400);
    await beto.patch(`/panel/${otro.id}/servicios/${corte}`, { precio: 1 }).expect(404);
    await beto.put(`/panel/${otro.id}/profesionales/${juan}/horarios`, []).expect(404);
  });
});

describe('disponibilidad', () => {
  it('ofrece los horarios del día y se los saca al reservar', async () => {
    expect((await libres(corte, `&profesionalId=${juan}`)).map((h) => h.inicio)).toEqual(
      ['09:00', '09:30', '10:00', '10:30'].map((h) => new Date(a(h)).toISOString()),
    );
    await reservar(ana).expect(201);
    expect(await libres(corte, `&profesionalId=${juan}`)).toHaveLength(3);
  });

  it('sin profesional elegido ofrece el que esté libre', async () => {
    await reservar(ana).expect(201);
    const hs = await libres();
    expect(hs).toHaveLength(4);
    expect(hs[0].profesionalId).toBe(pepa);
  });

  it('un bloqueo general afecta a todos y uno individual a esa persona', async () => {
    await duena.post(`${panel}/bloqueos`, { profesionalId: null, inicio: a('09:00'), fin: a('10:00') }).expect(201);
    expect(await libres()).toHaveLength(2);
    await duena.post(`${panel}/bloqueos`, { profesionalId: juan, inicio: a('10:00'), fin: a('11:00') }).expect(201);
    expect(await libres(corte, `&profesionalId=${juan}`)).toHaveLength(0);
    expect(await libres()).toHaveLength(2);
  });

  it('no ofrece fechas pasadas ni más allá del máximo', async () => {
    const pedir = (fecha: string) => e.http.get(`/negocios/${slug}/disponibilidad?servicioId=${corte}&fecha=${fecha}`);
    expect((await pedir(lunes.minus({ weeks: 2 }).toISODate()!).expect(200)).body).toEqual([]);
    expect((await pedir(lunes.plus({ weeks: 20 }).toISODate()!).expect(200)).body).toEqual([]);
    await pedir('2027-02-31').expect(400);
  });
});

describe('reservas', () => {
  it('de 10 pedidos simultáneos por el mismo horario entra uno solo', async () => {
    const r = await Promise.all(Array.from({ length: 10 }, (_, i) => reservar(i % 2 ? ana : beto)));
    expect(r.map((x) => x.status).sort()).toEqual([201, ...Array(9).fill(409)]);
  });

  it('la base rechaza superposiciones parciales aunque la API no las vea', async () => {
    const cargar = (hora: string) =>
      duena.post(`${panel}/turnos`, { servicioId: color, profesionalId: pepa, inicio: a(hora), cliente: { nombre: 'Marta' } });
    await cargar('15:00').expect(201);
    const r = await cargar('15:45').expect(409);
    expect(r.body.message).toContain('ocupar');
    await cargar('16:00').expect(201);
  });

  it('rechaza horarios fuera de la grilla o que ese profesional no atiende', async () => {
    await reservar(ana, '09:10').expect(409);
    await reservar(ana, '14:00').expect(409);
    await reservar(ana, '09:00', juan, color).expect(409);
  });

  it('el cliente cancela lo suyo, libera el horario y se emiten los avisos', async () => {
    const avisos: unknown[] = [];
    const bus = e.app.get(EventEmitter2);
    bus.on(TURNO_CREADO, () => avisos.push('creado'));
    bus.on(TURNO_CANCELADO, (x) => avisos.push(x.por));
    const { id } = (await reservar(ana).expect(201)).body;
    const [mio] = (await ana.get('/turnos/mios').expect(200)).body as MiTurno[];
    expect(mio).toMatchObject({ id, servicio: 'Corte', profesional: 'Juan', precio: 10000, sePuedeCancelar: true });
    await beto.post(`/turnos/${id}/cancelar`).expect(404);
    await ana.post(`/turnos/${id}/cancelar`).expect(204);
    await ana.post(`/turnos/${id}/cancelar`).expect(409);
    await reservar(beto).expect(201);
    expect(avisos).toEqual(['creado', 'cliente', 'creado']);
  });

  it('no deja cancelar fuera de término', async () => {
    const { id } = (await reservar(ana).expect(201)).body;
    await duena.patch(panel, { cancelacionMin: 43_200 }).expect(200);
    await ana.post(`/turnos/${id}/cancelar`).expect(409);
    await duena.patch(panel, { cancelacionMin: 120 }).expect(200);
  });

  it('el panel ve la agenda y cambia estados con reglas', async () => {
    const { id } = (await reservar(ana).expect(201)).body;
    const agenda = (await duena.get(`${panel}/turnos?desde=${a('00:00')}&hasta=${a('23:00')}`).expect(200)).body as TurnoPanel[];
    expect(agenda).toHaveLength(1);
    expect(agenda[0]).toMatchObject({ id, origen: 'app', cliente: { nombre: 'Ana', telefono: '2284 000000' } });
    await duena.patch(`${panel}/turnos/${id}`, { estado: 'completado' }).expect(409); // todavía no empezó
    await e.sql`update turnos set inicio = now() - interval '1 hour', fin = now() - interval '30 minutes'`;
    await duena.patch(`${panel}/turnos/${id}`, { estado: 'completado' }).expect(204);
    await duena.patch(`${panel}/turnos/${id}`, { estado: 'cancelado' }).expect(409);
  });
});

describe('panel', () => {
  it('un PATCH cambia solo lo que se manda', async () => {
    await duena.patch(`${panel}/servicios/${color}`, { precio: 35000 }).expect(204);
    const s = (await duena.get(`${panel}/servicios`).expect(200)).body.find((x: { id: string }) => x.id === color);
    expect(s).toMatchObject({ nombre: 'Color', duracionMin: 60, precio: 35000, activo: true });
    await duena.patch(`${panel}/servicios/${color}`, {}).expect(400);
  });

  it('rechaza horarios superpuestos y no pisa los anteriores', async () => {
    const url = `${panel}/profesionales/${juan}/horarios`;
    await duena.put(url, [
      { diaSemana: 1, desde: '09:00', hasta: '12:00' },
      { diaSemana: 1, desde: '11:00', hasta: '13:00' },
    ]).expect(400);
    const p = (await duena.get(`${panel}/profesionales`).expect(200)).body.find((x: { id: string }) => x.id === juan);
    expect(p.horarios).toEqual([{ diaSemana: 1, desde: '09:00', hasta: '11:00' }]);
  });

  it('un negocio pausado desaparece de la app', async () => {
    expect((await e.http.get('/negocios?q=olavarria').expect(200)).body).toHaveLength(1);
    await duena.patch(panel, { activo: false }).expect(200);
    await e.http.get(`/negocios/${slug}`).expect(404);
    await reservar(ana).expect(404);
    await duena.patch(panel, { activo: true }).expect(200);
  });
});
