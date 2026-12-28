import type { Horario, ProfesionalPanel } from '@turnos/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { useNegocio } from '../App';
import { api } from '../lib/api';
import { DIAS } from '../lib/formato';
import { Campo, Dialogo, ErrorMsj, Vacio } from '../ui';
import { useServicios } from './Servicios';

export function useProfesionales() {
  const { id } = useNegocio();
  return useQuery({
    queryKey: ['panel', id, 'profesionales'],
    queryFn: () => api<ProfesionalPanel[]>(`/panel/${id}/profesionales`),
  });
}

export function Profesionales() {
  const profesionales = useProfesionales();
  const servicios = useServicios();
  const [datos, setDatos] = useState<ProfesionalPanel | 'nuevo'>();
  const [horarios, setHorarios] = useState<ProfesionalPanel>();
  const nombreDe = (id: string) => servicios.data?.find((s) => s.id === id)?.nombre;

  return (
    <>
      <header className="titulo">
        <h1>Profesionales</h1>
        <button className="principal" onClick={() => setDatos('nuevo')}>
          Agregar profesional
        </button>
      </header>
      <ErrorMsj error={profesionales.error ?? servicios.error} />
      {profesionales.data?.length === 0 && (
        <Vacio titulo="Todavía no hay nadie">
          Agregá a cada persona que atiende. Si alquilás espacios, cargá cada cancha o sala como si fuera una.
        </Vacio>
      )}
      <ul className="lista">
        {profesionales.data?.map((p) => (
          <li key={p.id}>
            <div>
              <strong>{p.nombre}</strong> {!p.activo && <span className="etiqueta">Pausado</span>}
              <p>{p.servicioIds.map(nombreDe).filter(Boolean).join(', ') || 'Sin servicios asignados'}</p>
              <p>{resumen(p.horarios)}</p>
            </div>
            <div className="acciones">
              <button onClick={() => setHorarios(p)}>Horarios</button>
              <button onClick={() => setDatos(p)}>Editar</button>
            </div>
          </li>
        ))}
      </ul>
      {datos && <Datos profesional={datos === 'nuevo' ? undefined : datos} alCerrar={() => setDatos(undefined)} />}
      {horarios && <Semana profesional={horarios} alCerrar={() => setHorarios(undefined)} />}
    </>
  );
}

function resumen(hs: Horario[]) {
  const dias = [...new Set(hs.map((h) => h.diaSemana))];
  return dias.length ? `Atiende ${dias.map((d) => DIAS[d - 1].toLowerCase()).join(', ')}` : 'Sin horarios: no aparece en la app';
}

function useGuardar(alCerrar: () => void) {
  const { id } = useNegocio();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: ({ ruta, metodo, cuerpo }: { ruta: string; metodo: string; cuerpo: unknown }) =>
      api(`/panel/${id}/profesionales${ruta}`, metodo, cuerpo),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ['panel', id, 'profesionales'] });
      alCerrar();
    },
  });
}

function Datos({ profesional: p, alCerrar }: { profesional?: ProfesionalPanel; alCerrar: () => void }) {
  const servicios = useServicios();
  const guardar = useGuardar(alCerrar);
  return (
    <Dialogo titulo={p ? 'Editar profesional' : 'Agregar profesional'} alCerrar={alCerrar}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const cuerpo = { nombre: f.get('nombre'), activo: f.has('activo'), servicioIds: f.getAll('servicio') };
          guardar.mutate(p ? { ruta: `/${p.id}`, metodo: 'PATCH', cuerpo } : { ruta: '', metodo: 'POST', cuerpo });
        }}
      >
        <Campo etiqueta="Nombre">
          <input name="nombre" required maxLength={100} defaultValue={p?.nombre} />
        </Campo>
        <fieldset>
          <legend>Servicios que hace</legend>
          {servicios.data?.map((s) => (
            <label className="tilde" key={s.id}>
              <input type="checkbox" name="servicio" value={s.id} defaultChecked={p ? p.servicioIds.includes(s.id) : true} />{' '}
              {s.nombre}
            </label>
          ))}
          {servicios.data?.length === 0 && (
            <p>
              Primero <Link to="/servicios">cargá un servicio</Link>.
            </p>
          )}
        </fieldset>
        <label className="tilde">
          <input name="activo" type="checkbox" defaultChecked={p?.activo ?? true} /> Se puede reservar
        </label>
        <ErrorMsj error={guardar.error} />
        <button className="principal" disabled={guardar.isPending || !servicios.data}>
          Guardar
        </button>
      </form>
    </Dialogo>
  );
}

function Semana({ profesional: p, alCerrar }: { profesional: ProfesionalPanel; alCerrar: () => void }) {
  const [semana, setSemana] = useState(p.horarios);
  const guardar = useGuardar(alCerrar);
  const cambiar = (h: Horario, c: Partial<Horario>) => setSemana(semana.map((x) => (x === h ? { ...x, ...c } : x)));

  const agregar = (diaSemana: number) => {
    const ultimo = semana.filter((h) => h.diaSemana === diaSemana).at(-1);
    setSemana([...semana, { diaSemana, desde: ultimo ? '16:00' : '09:00', hasta: ultimo ? '20:00' : '13:00' }]);
  };
  const copiarLunes = () => {
    const lunes = semana.filter((h) => h.diaSemana === 1);
    const resto = semana.filter((h) => h.diaSemana > 5);
    setSemana([...[1, 2, 3, 4, 5].flatMap((d) => lunes.map((h) => ({ ...h, diaSemana: d }))), ...resto]);
  };

  return (
    <Dialogo titulo={`Horarios de ${p.nombre}`} alCerrar={alCerrar}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          guardar.mutate({ ruta: `/${p.id}/horarios`, metodo: 'PUT', cuerpo: semana });
        }}
      >
        <div className="semana">
          {DIAS.map((nombre, i) => {
            const delDia = semana.filter((h) => h.diaSemana === i + 1);
            return (
              <div key={nombre} className="dia">
                <span>{nombre}</span>
                <div>
                  {delDia.map((h, j) => (
                    <div key={j} className="franja">
                      <input
                        type="time"
                        required
                        aria-label={`${nombre}, desde`}
                        value={h.desde}
                        onChange={(e) => cambiar(h, { desde: e.target.value })}
                      />
                      a
                      <input
                        type="time"
                        required
                        aria-label={`${nombre}, hasta`}
                        value={h.hasta}
                        onChange={(e) => cambiar(h, { hasta: e.target.value })}
                      />
                      <button
                        type="button"
                        className="cerrar"
                        aria-label={`Quitar franja del ${nombre.toLowerCase()}`}
                        onClick={() => setSemana(semana.filter((x) => x !== h))}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <button type="button" className="texto" onClick={() => agregar(i + 1)}>
                    {delDia.length ? 'Agregar otra franja' : 'Agregar horario'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <button type="button" onClick={copiarLunes} disabled={!semana.some((h) => h.diaSemana === 1)}>
          Copiar el lunes a toda la semana (lunes a viernes)
        </button>
        <ErrorMsj error={guardar.error} />
        <button className="principal" disabled={guardar.isPending}>
          Guardar horarios
        </button>
      </form>
    </Dialogo>
  );
}
