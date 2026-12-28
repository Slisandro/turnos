import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { mensajeAuth } from '../lib/auth-errores';
import { campos } from '../lib/formato';
import { supabase } from '../lib/supabase';
import { Campo, ErrorMsj } from '../ui';

export function Ingreso() {
  const [crear, setCrear] = useState(false);
  const enviar = useMutation({
    mutationFn: async ({ email, clave, nombre }: Record<string, string>) => {
      const r = crear
        ? await supabase.auth.signUp({ email, password: clave, options: { data: { nombre: nombre.trim() } } })
        : await supabase.auth.signInWithPassword({ email, password: clave });
      if (r.error) throw new Error(mensajeAuth(r.error));
      return { faltaConfirmar: !r.data.session, email };
    },
  });

  if (enviar.data?.faltaConfirmar) {
    return (
      <main className="centro">
        <h1>Revisá tu correo</h1>
        <p>Mandamos un enlace a {enviar.data.email}. Abrilo para activar la cuenta y después iniciá sesión.</p>
        <button
          onClick={() => {
            setCrear(false);
            enviar.reset();
          }}
        >
          Iniciar sesión
        </button>
      </main>
    );
  }

  return (
    <main className="centro">
      <h1>{crear ? 'Creá tu cuenta' : 'Entrá a tu agenda'}</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          enviar.mutate(campos(e.currentTarget));
        }}
      >
        {crear && (
          <Campo etiqueta="Tu nombre">
            <input name="nombre" required maxLength={100} autoComplete="name" />
          </Campo>
        )}
        <Campo etiqueta="Email">
          <input name="email" type="email" required autoComplete="email" />
        </Campo>
        <Campo etiqueta="Contraseña" ayuda={crear ? 'Al menos 8 caracteres' : undefined}>
          <input
            name="clave"
            type="password"
            required
            minLength={crear ? 8 : undefined}
            autoComplete={crear ? 'new-password' : 'current-password'}
          />
        </Campo>
        <ErrorMsj error={enviar.error} />
        <button className="principal" disabled={enviar.isPending}>
          {crear ? 'Crear cuenta' : 'Iniciar sesión'}
        </button>
      </form>
      <button
        className="texto"
        onClick={() => {
          setCrear(!crear);
          enviar.reset();
        }}
      >
        {crear ? 'Ya tengo cuenta' : 'Crear una cuenta'}
      </button>
    </main>
  );
}
