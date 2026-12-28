/**
 * Avisos internos para enganchar las notificaciones push, los emails o Mercado Pago
 * sin tocar la lógica de reservas. Se emiten cuando el cambio ya está guardado.
 *
 *   @OnEvent(TURNO_CREADO)
 *   async alCrear({ turnoId }: TurnoCreado) { ... }
 */
export const TURNO_CREADO = 'turno.creado';
export const TURNO_CANCELADO = 'turno.cancelado';

export interface TurnoCreado {
  turnoId: string;
}
export interface TurnoCancelado {
  turnoId: string;
  por: 'cliente' | 'negocio';
}
