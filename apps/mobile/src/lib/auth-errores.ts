const MENSAJES: Record<string, string> = {
  invalid_credentials: 'El email o la contraseña no coinciden.',
  email_not_confirmed: 'Todavía no confirmaste tu email. Buscá el correo que te mandamos.',
  user_already_exists: 'Ya hay una cuenta con ese email. Iniciá sesión.',
  weak_password: 'Elegí una contraseña más larga o más difícil de adivinar.',
  over_email_send_rate_limit: 'Se mandaron demasiados correos. Esperá un rato y probá de nuevo.',
};

export const mensajeAuth = (e: { code?: string }) =>
  MENSAJES[e.code ?? ''] ?? 'No pudimos completar el ingreso. Probá de nuevo.';
