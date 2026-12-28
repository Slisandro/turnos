import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { and, eq, gt, inArray, sql } from 'drizzle-orm';
import { SupabaseAdmin } from '../comun/supabase-admin.js';
import { DB, type Db } from '../db/db.module.js';
import { clientes, miembros, negocios, turnos } from '../db/schema.js';
import { TURNO_CANCELADO, type TurnoCancelado } from '../turnos/eventos.js';

@Injectable()
export class CuentaService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly supabase: SupabaseAdmin,
    private readonly eventos: EventEmitter2,
  ) {}

  /**
   * Borra la cuenta y los datos personales. Los turnos pasados quedan en la agenda del
   * negocio sin nombre ni teléfono; los próximos se cancelan y liberan el horario.
   */
  async borrar(usuarioId: string) {
    this.supabase.exigirClave();
    const cancelados = await this.db.transaction(async (tx) => {
      const propios = await tx
        .select({ id: miembros.negocioId })
        .from(miembros)
        .where(
          and(
            eq(miembros.usuarioId, usuarioId),
            eq(miembros.rol, 'dueno'),
            sql`not exists (select 1 from miembros otro where otro.negocio_id = ${miembros.negocioId}
              and otro.rol = 'dueno' and otro.usuario_id <> ${usuarioId})`,
          ),
        );
      const ids = propios.map((p) => p.id);
      const activoYFuturo = and(inArray(turnos.estado, ['pendiente', 'confirmado']), gt(turnos.fin, sql`now()`));
      if (ids.length) {
        // Bloquear el negocio frena las reservas nuevas mientras se controla
        await tx.select({ id: negocios.id }).from(negocios).where(inArray(negocios.id, ids)).for('update');
        const [t] = await tx
          .select({ id: turnos.id })
          .from(turnos)
          .where(and(inArray(turnos.negocioId, ids), activoYFuturo))
          .limit(1);
        if (t) {
          throw new ConflictException('Tu negocio tiene turnos próximos. Cancelalos desde la agenda antes de borrar la cuenta.');
        }
        await tx.delete(negocios).where(inArray(negocios.id, ids));
      }

      const suyos = tx.select({ id: clientes.id }).from(clientes).where(eq(clientes.usuarioId, usuarioId));
      const cancelados = await tx
        .update(turnos)
        .set({ estado: 'cancelado', canceladoEn: new Date() })
        .where(and(inArray(turnos.clienteId, suyos), activoYFuturo))
        .returning({ id: turnos.id });
      await tx.update(turnos).set({ nota: '' }).where(inArray(turnos.clienteId, suyos));
      await tx
        .update(clientes)
        .set({ nombre: 'Cuenta eliminada', telefono: null, usuarioId: null })
        .where(eq(clientes.usuarioId, usuarioId));
      return cancelados;
    });
    for (const t of cancelados) {
      this.eventos.emit(TURNO_CANCELADO, { turnoId: t.id, por: 'cliente' } satisfies TurnoCancelado);
    }
    // Al final: si Supabase falla, se puede volver a intentar sin problema
    await this.supabase.borrarUsuario(usuarioId);
  }
}
