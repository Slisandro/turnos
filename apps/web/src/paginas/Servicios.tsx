import type { Servicio } from '@turnos/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNegocio } from '../App';
import { api } from '../lib/api';
import { campos, pesos } from '../lib/formato';
import { Campo, Dialogo, ErrorMsj, Vacio } from '../ui';

export function useServicios() {
  const { id } = useNegocio();
  return useQuery({ queryKey: ['panel', id, 'servicios'], queryFn: () => api<Servicio[]>(`/panel/${id}/servicios`) });
}

export function Servicios() {
  const servicios = useServicios();
  const [editando, setEditando] = useState<Servicio | 'nuevo'>();
  return (
    <>
      <header className="titulo">
        <h1>Servicios</h1>
        <button className="principal" onClick={() => setEditando('nuevo')}>
          Agregar servicio
        </button>
      </header>
      <ErrorMsj error={servicios.error} />
      {servicios.data?.length === 0 && (
        <Vacio titulo="Todavía no hay servicios">Agregá lo que ofrecés, cuánto dura y cuánto cuesta.</Vacio>
      )}
      <ul className="lista">
        {servicios.data?.map((s) => (
          <li key={s.id}>
            <div>
              <strong>{s.nombre}</strong> {!s.activo && <span className="etiqueta">Pausado</span>}
              <p>
                {s.duracionMin} min · {s.precio ? pesos(s.precio) : 'Sin precio'}
              </p>
            </div>
            <button onClick={() => setEditando(s)}>Editar</button>
          </li>
        ))}
      </ul>
      {editando && (
        <Formulario servicio={editando === 'nuevo' ? undefined : editando} alCerrar={() => setEditando(undefined)} />
      )}
    </>
  );
}

function Formulario({ servicio, alCerrar }: { servicio?: Servicio; alCerrar: () => void }) {
  const { id } = useNegocio();
  const cache = useQueryClient();
  const guardar = useMutation({
    mutationFn: (d: Record<string, string>) => {
      const cuerpo = {
        nombre: d.nombre,
        descripcion: d.descripcion,
        duracionMin: Number(d.duracionMin),
        precio: Number(d.precio),
        activo: d.activo === 'on',
      };
      return servicio
        ? api(`/panel/${id}/servicios/${servicio.id}`, 'PATCH', cuerpo)
        : api(`/panel/${id}/servicios`, 'POST', cuerpo);
    },
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ['panel', id, 'servicios'] });
      alCerrar();
    },
  });
  return (
    <Dialogo titulo={servicio ? 'Editar servicio' : 'Agregar servicio'} alCerrar={alCerrar}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          guardar.mutate(campos(e.currentTarget));
        }}
      >
        <Campo etiqueta="Nombre">
          <input name="nombre" required maxLength={100} defaultValue={servicio?.nombre} />
        </Campo>
        <Campo etiqueta="Descripción">
          <textarea name="descripcion" rows={2} maxLength={500} defaultValue={servicio?.descripcion} />
        </Campo>
        <div className="fila">
          <Campo etiqueta="Duración (minutos)">
            <input name="duracionMin" type="number" required min={5} max={1440} defaultValue={servicio?.duracionMin ?? 30} />
          </Campo>
          <Campo etiqueta="Precio ($)">
            <input name="precio" type="number" required min={0} defaultValue={servicio?.precio ?? 0} />
          </Campo>
        </div>
        <label className="tilde">
          <input name="activo" type="checkbox" defaultChecked={servicio?.activo ?? true} /> Se puede reservar
        </label>
        <ErrorMsj error={guardar.error} />
        <button className="principal" disabled={guardar.isPending}>
          Guardar
        </button>
      </form>
    </Dialogo>
  );
}
