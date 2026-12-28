import type { Yo } from '@turnos/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { BorrarCuenta } from '../BorrarCuenta';
import { api } from '../lib/api';
import { campos } from '../lib/formato';
import { Campo, ErrorMsj } from '../ui';

export function Cuenta({ yo }: { yo: Yo }) {
  const cache = useQueryClient();
  const guardar = useMutation({
    mutationFn: ({ nombre, telefono }: Record<string, string>) => api('/yo', 'PATCH', { nombre, telefono }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['yo'] }),
  });
  return (
    <>
      <header className="titulo">
        <h1>Mi cuenta</h1>
      </header>
      <p className="bajada">{yo.email}</p>
      <form
        className="angosto"
        onChange={() => guardar.isSuccess && guardar.reset()}
        onSubmit={(e) => {
          e.preventDefault();
          guardar.mutate(campos(e.currentTarget));
        }}
      >
        <Campo etiqueta="Nombre">
          <input name="nombre" required maxLength={100} defaultValue={yo.nombre} autoComplete="name" />
        </Campo>
        <Campo etiqueta="Teléfono">
          <input name="telefono" type="tel" maxLength={40} defaultValue={yo.telefono ?? ''} autoComplete="tel" />
        </Campo>
        <ErrorMsj error={guardar.error} />
        {guardar.isSuccess && <p role="status">Cambios guardados.</p>}
        <button className="principal" disabled={guardar.isPending}>
          Guardar cambios
        </button>
      </form>
      <div className="pie">
        <Link to="/privacidad">Política de privacidad</Link>
        <BorrarCuenta />
      </div>
    </>
  );
}
