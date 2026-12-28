import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router';
import { mensajeAuth } from '../lib/auth-errores';
import { campos } from '../lib/formato';
import { supabase } from '../lib/supabase';
import { useSesion } from '../sesion';
import { Campo, ErrorMsj } from '../ui';

/** Acá llegan los enlaces de "olvidé mi contraseña" y de las invitaciones. El enlace ya inicia la sesión */
export function Restablecer() {
  const sesion = useSesion();
  const guardar = useMutation({
    mutationFn: async ({ clave }: Record<string, string>) => {
      const r = await supabase.auth.updateUser({ password: clave });
      if (r.error) throw new Error(mensajeAuth(r.error));
    },
  });

  if (sesion === undefined) return <p className="cargando">Cargando…</p>;
  if (!sesion) {
    return (
      <main className="centro">
        <h1>El enlace ya no sirve</h1>
        <p>Venció o ya se usó. Pedí uno nuevo con “Olvidé mi contraseña”.</p>
        <Link to="/">Ir a iniciar sesión</Link>
      </main>
    );
  }
  if (guardar.isSuccess) {
    return (
      <main className="centro">
        <h1>Contraseña guardada</h1>
        <p>Desde ahora entrás con {sesion.user.email} y tu contraseña nueva.</p>
        <Link to="/">Ir al panel</Link>
      </main>
    );
  }
  return (
    <main className="centro">
      <h1>Elegí tu contraseña</h1>
      <p>Es para la cuenta {sesion.user.email}.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          guardar.mutate(campos(e.currentTarget));
        }}
      >
        <Campo etiqueta="Contraseña nueva" ayuda="Al menos 8 caracteres">
          <input name="clave" type="password" required minLength={8} autoComplete="new-password" />
        </Campo>
        <ErrorMsj error={guardar.error} />
        <button className="principal" disabled={guardar.isPending}>
          Guardar contraseña
        </button>
      </form>
    </main>
  );
}
