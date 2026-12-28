import { ConflictException, Inject, Injectable } from '@nestjs/common';
import type { Equipo } from '@turnos/shared';
import { and, asc, eq, sql } from 'drizzle-orm';
import { SupabaseAdmin } from '../comun/supabase-admin.js';
import { DB, type Db } from '../db/db.module.js';
import { invitacionesMiembros, miembros, perfiles } from '../db/schema.js';

@Injectable()
export class MiembrosService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly supabase: SupabaseAdmin,
  ) {}

  async equipo(negocioId: string): Promise<Equipo> {
    const [suyos, invitaciones] = await Promise.all([
      this.db
        .select({
          usuarioId: miembros.usuarioId,
          nombre: perfiles.nombre,
          email: sql<string | null>`(select email from auth.users where id = ${miembros.usuarioId})`,
          rol: miembros.rol,
        })
        .from(miembros)
        .innerJoin(perfiles, eq(perfiles.id, miembros.usuarioId))
        .where(eq(miembros.negocioId, negocioId))
        .orderBy(asc(miembros.rol), asc(perfiles.nombre)),
      this.db
        .select({ id: invitacionesMiembros.id, email: invitacionesMiembros.email })
        .from(invitacionesMiembros)
        .where(eq(invitacionesMiembros.negocioId, negocioId))
        .orderBy(asc(invitacionesMiembros.email)),
    ]);
    return { miembros: suyos, invitaciones };
  }

  /** Invitar de nuevo al mismo email vuelve a mandar el correo */
  async invitar(negocioId: string, email: string) {
    this.supabase.exigirClave();
    const [ya] = await this.db
      .select({ id: miembros.usuarioId })
      .from(miembros)
      .where(
        and(
          eq(miembros.negocioId, negocioId),
          sql`${miembros.usuarioId} in (select id from auth.users where lower(email) = ${email})`,
        ),
      );
    if (ya) throw new ConflictException('Esa persona ya está en el equipo.');
    const [nueva] = await this.db
      .insert(invitacionesMiembros)
      .values({ negocioId, email })
      .onConflictDoNothing()
      .returning({ id: invitacionesMiembros.id });
    try {
      await this.supabase.invitar(email);
    } catch (e) {
      if (nueva) await this.anularInvitacion(negocioId, nueva.id);
      throw e;
    }
  }

  async anularInvitacion(negocioId: string, id: string) {
    await this.db
      .delete(invitacionesMiembros)
      .where(and(eq(invitacionesMiembros.id, id), eq(invitacionesMiembros.negocioId, negocioId)));
  }

  async quitar(negocioId: string, usuarioId: string) {
    const [quitado] = await this.db
      .delete(miembros)
      .where(and(eq(miembros.negocioId, negocioId), eq(miembros.usuarioId, usuarioId), eq(miembros.rol, 'empleado')))
      .returning({ id: miembros.usuarioId });
    if (!quitado) throw new ConflictException('Solo se puede quitar a empleados del equipo.');
  }

  /** Suma al usuario a los negocios que invitaron a su email */
  async aceptarInvitaciones(usuarioId: string, email: string) {
    await this.db.transaction(async (tx) => {
      const suyas = await tx
        .delete(invitacionesMiembros)
        .where(eq(invitacionesMiembros.email, email.toLowerCase()))
        .returning({ negocioId: invitacionesMiembros.negocioId });
      if (!suyas.length) return;
      await tx
        .insert(miembros)
        .values(suyas.map(({ negocioId }) => ({ negocioId, usuarioId, rol: 'empleado' as const })))
        .onConflictDoNothing();
    });
  }
}
