import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from './lib/api';
import { supabase } from './lib/supabase';
import { Dialogo, ErrorMsj } from './ui';

export function BorrarCuenta() {
  const [abierto, setAbierto] = useState(false);
  const borrar = useMutation({
    mutationFn: () => api('/yo', 'DELETE'),
    onSuccess: () => supabase.auth.signOut({ scope: 'local' }),
  });
  return (
    <>
      <button className="texto rojo" onClick={() => setAbierto(true)}>
        Borrar mi cuenta
      </button>
      {abierto && (
        <Dialogo titulo="¿Borrar tu cuenta?" alCerrar={() => setAbierto(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              borrar.mutate();
            }}
          >
            <p>
              Se borran tus datos y se cancelan los turnos que hayas sacado como cliente. Si sos el único dueño de un negocio,
              también se borra el negocio con toda su agenda. No se puede deshacer.
            </p>
            <ErrorMsj error={borrar.error} />
            <div className="acciones">
              <button className="peligro" disabled={borrar.isPending}>
                Borrar mi cuenta
              </button>
              <button type="button" onClick={() => setAbierto(false)}>
                No, volver
              </button>
            </div>
          </form>
        </Dialogo>
      )}
    </>
  );
}
