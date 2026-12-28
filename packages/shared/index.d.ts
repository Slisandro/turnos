// Tipos de las respuestas de la API. Solo tipos: no genera código.
// Las fechas viajan como texto ISO en UTC.

export type EstadoTurno = 'pendiente' | 'confirmado' | 'cancelado' | 'completado' | 'ausente';
export type Rol = 'dueno' | 'empleado';

export interface Negocio {
  id: string;
  slug: string;
  nombre: string;
  descripcion: string;
  direccion: string;
  ciudad: string;
  telefono: string;
  zonaHoraria: string;
  /** Cada cuántos minutos se ofrece un horario */
  intervaloMin: number;
  /** Minutos mínimos entre la reserva y el turno */
  anticipacionMin: number;
  /** Hasta cuántos minutos antes puede cancelar el cliente */
  cancelacionMin: number;
  /** Con cuántos días de adelanto se puede reservar */
  maxDias: number;
  activo: boolean;
}

export interface Servicio {
  id: string;
  nombre: string;
  descripcion: string;
  duracionMin: number;
  /** Pesos enteros */
  precio: number;
  activo: boolean;
}

export interface Horario {
  /** 1 = lunes, 7 = domingo */
  diaSemana: number;
  /** HH:mm en la hora del negocio */
  desde: string;
  hasta: string;
}

export interface Profesional {
  id: string;
  nombre: string;
  activo: boolean;
  servicioIds: string[];
}

export interface ProfesionalPanel extends Profesional {
  horarios: Horario[];
}

export type NegocioResumen = Pick<Negocio, 'id' | 'slug' | 'nombre' | 'descripcion' | 'direccion' | 'ciudad'>;

export interface NegocioDetalle extends Negocio {
  servicios: Servicio[];
  profesionales: Profesional[];
}

export interface Hueco {
  inicio: string;
  fin: string;
  profesionalId: string;
}

export interface Bloqueo {
  id: string;
  /** null = todo el negocio */
  profesionalId: string | null;
  inicio: string;
  fin: string;
  motivo: string;
}

export interface TurnoPanel {
  id: string;
  inicio: string;
  fin: string;
  estado: EstadoTurno;
  origen: 'app' | 'panel';
  precio: number;
  nota: string;
  profesional: { id: string; nombre: string };
  servicio: { id: string; nombre: string };
  cliente: { id: string; nombre: string; telefono: string | null };
}

export interface MiTurno {
  id: string;
  inicio: string;
  fin: string;
  estado: EstadoTurno;
  precio: number;
  profesional: string;
  servicio: string;
  negocio: Pick<Negocio, 'slug' | 'nombre' | 'direccion' | 'telefono' | 'zonaHoraria'>;
  sePuedeCancelar: boolean;
}

export interface Yo {
  id: string;
  email: string | null;
  nombre: string;
  telefono: string | null;
  negocios: { id: string; slug: string; nombre: string; rol: Rol }[];
}

export interface Equipo {
  miembros: { usuarioId: string; nombre: string; email: string | null; rol: Rol }[];
  invitaciones: { id: string; email: string }[];
}
