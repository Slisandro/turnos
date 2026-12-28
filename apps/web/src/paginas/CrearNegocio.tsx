import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { campos } from '../lib/formato';
import { supabase } from '../lib/supabase';
import { BorrarCuenta } from '../BorrarCuenta';
import { Campo, ErrorMsj } from '../ui';

export function CrearNegocio() {
  const cache = useQueryClient();
  const crear = useMutation({
    mutationFn: (d: Record<string, string>) => api('/negocios', 'POST', d),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['yo'] }),
  });
  return (
    <main className="centro">
      <h1>Contanos de tu negocio</h1>
      <p>Es lo que van a ver tus clientes en la app. Después lo podés cambiar.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          crear.mutate(campos(e.currentTarget));
        }}
      >
        <Campo etiqueta="Nombre">
          <input name="nombre" required maxLength={100} />
        </Campo>
        <Campo etiqueta="Ciudad">
          <input name="ciudad" maxLength={100} />
        </Campo>
        <Campo etiqueta="Dirección">
          <input name="direccion" maxLength={200} />
        </Campo>
        <Campo etiqueta="Teléfono">
          <input name="telefono" type="tel" maxLength={40} />
        </Campo>
        <ErrorMsj error={crear.error} />
        <button className="principal" disabled={crear.isPending}>
          Crear negocio
        </button>
      </form>
      <button className="texto" onClick={() => void supabase.auth.signOut()}>
        Cerrar sesión
      </button>
      <BorrarCuenta />
    </main>
  );
}
