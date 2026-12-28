import type { Bloqueo } from '@turnos/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DateTime } from 'luxon';
import { useState } from 'react';
import { useNegocio } from '../App';
import { api } from '../lib/api';
import { campos } from '../lib/formato';
import { Campo, Dialogo, ErrorMsj, Vacio } from '../ui';
import { useProfesionales } from './Profesionales';

export function useBloqueos() {
  const { id } = useNegocio();
  return useQuery({ queryKey: ['panel', id, 'bloqueos'], queryFn: () => api<Bloqueo[]>(`/panel/${id}/bloqueos`) });
}

export function Bloqueos() {
  const { id, zonaHoraria } = useNegocio();
  const bloqueos = useBloqueos();
  const profesionales = useProfesionales();
  const cache = useQueryClient();
  const [abierto, setAbierto] = useState(false);
  const borrar = useMutation({
    mutationFn: (b: string) => api(`/panel/${id}/bloqueos/${b}`, 'DELETE'),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['panel', id, 'bloqueos'] }),
  });
  const cuando = (iso: string) =>
    DateTime.fromISO(iso, { zone: zonaHoraria, locale: 'es-AR' }).toFormat("ccc d 'de' LLL, HH:mm");

  return (
    <>
      <header className="titulo">
        <h1>Días cerrados</h1>
        <button className="principal" onClick={() => setAbierto(true)}>
          Cerrar un período
        </button>
      </header>
      <ErrorMsj error={bloqueos.error ?? borrar.error} />
      {bloqueos.data?.length === 0 && (
        <Vacio titulo="No hay cierres próximos">
          Cargá feriados, vacaciones o un rato en que no se atiende. Los turnos ya reservados no se cancelan solos.
        </Vacio>
      )}
      <ul className="lista">
        {bloqueos.data?.map((b) => (
          <li key={b.id}>
            <div>
              <strong>{b.motivo || 'Cerrado'}</strong>
              <p>
                {cuando(b.inicio)} a {cuando(b.fin)}
              </p>
              <p>
                {b.profesionalId ? profesionales.data?.find((p) => p.id === b.profesionalId)?.nombre : 'Todo el negocio'}
              </p>
            </div>
            <button disabled={borrar.isPending} onClick={() => borrar.mutate(b.id)}>
              Volver a abrir
            </button>
          </li>
        ))}
      </ul>
      {abierto && <Formulario alCerrar={() => setAbierto(false)} />}
    </>
  );
}

function Formulario({ alCerrar }: { alCerrar: () => void }) {
  const { id, zonaHoraria } = useNegocio();
  const profesionales = useProfesionales();
  const cache = useQueryClient();
  const hoy = DateTime.now().setZone(zonaHoraria).toISODate()!;
  const crear = useMutation({
    mutationFn: (d: Record<string, string>) => {
      const utc = (v: string) => DateTime.fromISO(v, { zone: zonaHoraria }).toUTC().toISO();
      return api(`/panel/${id}/bloqueos`, 'POST', {
        profesionalId: d.profesionalId || null,
        inicio: utc(d.inicio),
        fin: utc(d.fin),
        motivo: d.motivo,
      });
    },
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ['panel', id, 'bloqueos'] });
      alCerrar();
    },
  });
  return (
    <Dialogo titulo="Cerrar un período" alCerrar={alCerrar}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          crear.mutate(campos(e.currentTarget));
        }}
      >
        <Campo etiqueta="Quién no atiende">
          <select name="profesionalId">
            <option value="">Todo el negocio</option>
            {profesionales.data?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
        </Campo>
        <div className="fila">
          <Campo etiqueta="Desde">
            <input name="inicio" type="datetime-local" required defaultValue={`${hoy}T00:00`} />
          </Campo>
          <Campo etiqueta="Hasta">
            <input name="fin" type="datetime-local" required defaultValue={`${hoy}T23:59`} />
          </Campo>
        </div>
        <Campo etiqueta="Motivo" ayuda="Lo ves solo vos">
          <input name="motivo" maxLength={200} placeholder="Feriado, vacaciones…" />
        </Campo>
        <ErrorMsj error={crear.error} />
        <button className="principal" disabled={crear.isPending}>
          Cerrar período
        </button>
      </form>
    </Dialogo>
  );
}
