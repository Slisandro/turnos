import type { Equipo as DatosEquipo } from '@turnos/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNegocio } from '../App';
import { api } from '../lib/api';
import { campos } from '../lib/formato';
import { Campo, Dialogo, ErrorMsj } from '../ui';

export function Equipo() {
  const { id } = useNegocio();
  const cache = useQueryClient();
  const [invitando, setInvitando] = useState(false);
  const equipo = useQuery({
    queryKey: ['panel', id, 'equipo'],
    queryFn: () => api<DatosEquipo>(`/panel/${id}/miembros`),
  });
  const quitar = useMutation({
    mutationFn: (ruta: string) => api(`/panel/${id}/miembros/${ruta}`, 'DELETE'),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['panel', id, 'equipo'] }),
  });

  return (
    <>
      <header className="titulo">
        <h1>Equipo</h1>
        <button className="principal" onClick={() => setInvitando(true)}>
          Invitar
        </button>
      </header>
      <p className="bajada">
        Los empleados manejan la agenda, los servicios, los profesionales y los días cerrados. Solo el dueño cambia los
        ajustes y el equipo.
      </p>
      <ErrorMsj error={equipo.error ?? quitar.error} />
      <ul className="lista">
        {equipo.data?.miembros.map((m) => (
          <li key={m.usuarioId}>
            <div>
              <strong>{m.nombre || m.email}</strong>
              <p>
                {m.rol === 'dueno' ? 'Dueño' : 'Empleado'}
                {m.nombre && m.email && ` · ${m.email}`}
              </p>
            </div>
            {m.rol === 'empleado' && (
              <button disabled={quitar.isPending} onClick={() => quitar.mutate(m.usuarioId)}>
                Quitar del equipo
              </button>
            )}
          </li>
        ))}
        {equipo.data?.invitaciones.map((i) => (
          <li key={i.id}>
            <div>
              <strong>{i.email}</strong> <span className="etiqueta">Todavía no entró</span>
            </div>
            <button disabled={quitar.isPending} onClick={() => quitar.mutate(`invitaciones/${i.id}`)}>
              Anular invitación
            </button>
          </li>
        ))}
      </ul>
      {invitando && <Invitar alCerrar={() => setInvitando(false)} />}
    </>
  );
}

function Invitar({ alCerrar }: { alCerrar: () => void }) {
  const { id } = useNegocio();
  const cache = useQueryClient();
  const invitar = useMutation({
    mutationFn: ({ email }: Record<string, string>) => api(`/panel/${id}/miembros/invitaciones`, 'POST', { email }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['panel', id, 'equipo'] }),
  });
  return (
    <Dialogo titulo="Invitar al equipo" alCerrar={alCerrar}>
      {invitar.isSuccess ? (
        <>
          <p>
            Si {invitar.variables.email} no tiene cuenta, le mandamos un correo para crearla. Si ya tiene, le alcanza con
            entrar a este panel con ese email.
          </p>
          <br />
          <button className="principal" onClick={alCerrar}>
            Listo
          </button>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            invitar.mutate(campos(e.currentTarget));
          }}
        >
          <Campo etiqueta="Email">
            <input name="email" type="email" required />
          </Campo>
          <ErrorMsj error={invitar.error} />
          <button className="principal" disabled={invitar.isPending}>
            Invitar
          </button>
        </form>
      )}
    </Dialogo>
  );
}
