// Espejo en TypeScript de supabase/migrations. Si cambiás una tabla, cambiá los dos.
import { boolean, integer, pgEnum, pgTable, primaryKey, text, time, timestamp, uuid } from 'drizzle-orm/pg-core';

export const rolMiembro = pgEnum('rol_miembro', ['dueno', 'empleado']);
export const estadoTurno = pgEnum('estado_turno', ['pendiente', 'confirmado', 'cancelado', 'completado', 'ausente']);
export const origenTurno = pgEnum('origen_turno', ['app', 'panel']);

const fecha = (nombre: string) => timestamp(nombre, { withTimezone: true });
const id = () => uuid('id').primaryKey().defaultRandom();

export const perfiles = pgTable('perfiles', {
  id: uuid('id').primaryKey(),
  nombre: text('nombre').notNull().default(''),
  telefono: text('telefono'),
  creadoEn: fecha('creado_en').notNull().defaultNow(),
});

export const negocios = pgTable('negocios', {
  id: id(),
  slug: text('slug').notNull(),
  nombre: text('nombre').notNull(),
  descripcion: text('descripcion').notNull().default(''),
  direccion: text('direccion').notNull().default(''),
  ciudad: text('ciudad').notNull().default(''),
  telefono: text('telefono').notNull().default(''),
  zonaHoraria: text('zona_horaria').notNull().default('America/Argentina/Buenos_Aires'),
  intervaloMin: integer('intervalo_min').notNull().default(30),
  anticipacionMin: integer('anticipacion_min').notNull().default(60),
  cancelacionMin: integer('cancelacion_min').notNull().default(120),
  maxDias: integer('max_dias').notNull().default(60),
  activo: boolean('activo').notNull().default(true),
  creadoEn: fecha('creado_en').notNull().defaultNow(),
});

export const miembros = pgTable(
  'miembros',
  {
    negocioId: uuid('negocio_id').notNull(),
    usuarioId: uuid('usuario_id').notNull(),
    rol: rolMiembro('rol').notNull(),
  },
  (t) => [primaryKey({ columns: [t.negocioId, t.usuarioId] })],
);

export const servicios = pgTable('servicios', {
  id: id(),
  negocioId: uuid('negocio_id').notNull(),
  nombre: text('nombre').notNull(),
  descripcion: text('descripcion').notNull().default(''),
  duracionMin: integer('duracion_min').notNull(),
  precio: integer('precio').notNull().default(0),
  activo: boolean('activo').notNull().default(true),
});

export const profesionales = pgTable('profesionales', {
  id: id(),
  negocioId: uuid('negocio_id').notNull(),
  nombre: text('nombre').notNull(),
  activo: boolean('activo').notNull().default(true),
});

export const profesionalServicios = pgTable(
  'profesional_servicios',
  {
    negocioId: uuid('negocio_id').notNull(),
    profesionalId: uuid('profesional_id').notNull(),
    servicioId: uuid('servicio_id').notNull(),
  },
  (t) => [primaryKey({ columns: [t.profesionalId, t.servicioId] })],
);

export const horarios = pgTable('horarios', {
  id: id(),
  profesionalId: uuid('profesional_id').notNull(),
  diaSemana: integer('dia_semana').notNull(),
  desde: time('desde').notNull(),
  hasta: time('hasta').notNull(),
});

export const bloqueos = pgTable('bloqueos', {
  id: id(),
  negocioId: uuid('negocio_id').notNull(),
  profesionalId: uuid('profesional_id'),
  inicio: fecha('inicio').notNull(),
  fin: fecha('fin').notNull(),
  motivo: text('motivo').notNull().default(''),
});

export const clientes = pgTable('clientes', {
  id: id(),
  negocioId: uuid('negocio_id').notNull(),
  usuarioId: uuid('usuario_id'),
  nombre: text('nombre').notNull(),
  telefono: text('telefono'),
});

export const turnos = pgTable('turnos', {
  id: id(),
  negocioId: uuid('negocio_id').notNull(),
  profesionalId: uuid('profesional_id').notNull(),
  servicioId: uuid('servicio_id').notNull(),
  clienteId: uuid('cliente_id').notNull(),
  inicio: fecha('inicio').notNull(),
  fin: fecha('fin').notNull(),
  estado: estadoTurno('estado').notNull().default('confirmado'),
  origen: origenTurno('origen').notNull(),
  precio: integer('precio').notNull(),
  nota: text('nota').notNull().default(''),
  creadoEn: fecha('creado_en').notNull().defaultNow(),
  canceladoEn: fecha('cancelado_en'),
});

export const invitacionesMiembros = pgTable('invitaciones_miembros', {
  id: id(),
  negocioId: uuid('negocio_id').notNull(),
  email: text('email').notNull(),
  creadoEn: fecha('creado_en').notNull().defaultNow(),
});
