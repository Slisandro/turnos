import { Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { createClient } from '@supabase/supabase-js';
import { CONFIG, type Config } from '../config.js';

/** Operaciones sobre cuentas que necesitan la clave secreta de Supabase */
@Injectable()
export class SupabaseAdmin {
  private readonly log = new Logger(SupabaseAdmin.name);
  constructor(@Inject(CONFIG) private readonly config: Config) {}

  /** Llamarlo antes de tocar datos, para no quedar a mitad de camino */
  exigirClave(): string {
    const clave = this.config.SUPABASE_SERVICE_ROLE_KEY;
    if (clave) return clave;
    this.log.error('Falta SUPABASE_SERVICE_ROLE_KEY en apps/api/.env');
    throw new ServiceUnavailableException();
  }

  private get admin() {
    return createClient(this.config.SUPABASE_URL, this.exigirClave(), {
      auth: { persistSession: false, autoRefreshToken: false },
    }).auth.admin;
  }

  async borrarUsuario(id: string) {
    const { error } = await this.admin.deleteUser(id);
    if (error && error.code !== 'user_not_found') this.fallar('borrar la cuenta', error);
  }

  /** Manda el correo de invitación. Si la persona ya tiene cuenta, no hace falta */
  async invitar(email: string) {
    // Quien acepta entra sin contraseña: la elige en /restablecer
    const { error } = await this.admin.inviteUserByEmail(email, {
      redirectTo: `${this.config.EMAIL_REDIRECT_BASE_URL}/restablecer`,
    });
    if (error && error.code !== 'email_exists') this.fallar('mandar la invitación', error);
  }

  private fallar(que: string, error: Error): never {
    this.log.error(`Supabase no pudo ${que}: ${error.message}`);
    throw new ServiceUnavailableException();
  }
}
