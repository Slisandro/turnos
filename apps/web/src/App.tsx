import type { Negocio, Yo } from '@turnos/shared';
import { useQuery } from '@tanstack/react-query';
import { createContext, useContext, useState } from 'react';
import { Navigate, NavLink, Route, Routes } from 'react-router';
import { api } from './lib/api';
import { supabase } from './lib/supabase';
import { Agenda } from './paginas/Agenda';
import { Ajustes } from './paginas/Ajustes';
import { Bloqueos } from './paginas/Bloqueos';
import { CrearNegocio } from './paginas/CrearNegocio';
import { Cuenta } from './paginas/Cuenta';
import { Equipo } from './paginas/Equipo';
import { Ingreso } from './paginas/Ingreso';
import { Profesionales } from './paginas/Profesionales';
import { Servicios } from './paginas/Servicios';
import { Privacidad } from './paginas/Privacidad';
import { Restablecer } from './paginas/Restablecer';
import { useSesion } from './sesion';
import { ErrorMsj } from './ui';

const NegocioCtx = createContext<Negocio | null>(null);
export function useNegocio() {
  const n = useContext(NegocioCtx);
  if (!n) throw new Error('useNegocio se usa adentro del panel');
  return n;
}

export function App() {
  return (
    <Routes>
      <Route path="privacidad" element={<Privacidad />} />
      <Route path="restablecer" element={<Restablecer />} />
      <Route path="*" element={<Inicio />} />
    </Routes>
  );
}

function Inicio() {
  const sesion = useSesion();
  if (sesion === undefined) return <p className="cargando">Cargando…</p>;
  return sesion ? <Panel /> : <Ingreso />;
}

function leerElegido() {
  try {
    return localStorage.getItem('negocio');
  } catch {
    return null;
  }
}

function Panel() {
  const [elegido, setElegido] = useState(leerElegido);
  const yo = useQuery({ queryKey: ['yo'], queryFn: () => api<Yo>('/yo') });
  const id = yo.data?.negocios.find((n) => n.id === elegido)?.id ?? yo.data?.negocios[0]?.id;
  const negocio = useQuery({
    queryKey: ['panel', id, 'negocio'],
    queryFn: () => api<Negocio>(`/panel/${id}`),
    enabled: !!id,
  });

  const error = yo.error ?? negocio.error;
  if (error) {
    return (
      <main className="centro">
        <ErrorMsj error={error} />
        <button onClick={() => void supabase.auth.signOut()}>Cerrar sesión</button>
      </main>
    );
  }
  if (yo.data && !id) return <CrearNegocio />;
  if (!yo.data || !negocio.data) return <p className="cargando">Cargando…</p>;

  const esDueno = yo.data.negocios.find((n) => n.id === id)?.rol === 'dueno';
  const elegir = (nuevo: string) => {
    setElegido(nuevo);
    try {
      localStorage.setItem('negocio', nuevo);
    } catch {
      // Sin almacenamiento: se elige de nuevo la próxima vez
    }
  };

  return (
    <NegocioCtx value={negocio.data}>
      <div className="panel">
        <nav className="lateral">
          {yo.data.negocios.length > 1 ? (
            <select aria-label="Negocio" value={id} onChange={(e) => elegir(e.target.value)}>
              {yo.data.negocios.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.nombre}
                </option>
              ))}
            </select>
          ) : (
            <strong className="marca">{negocio.data.nombre}</strong>
          )}
          <div className="enlaces">
            <NavLink to="/" end>
              Agenda
            </NavLink>
            <NavLink to="/servicios">Servicios</NavLink>
            <NavLink to="/profesionales">Profesionales</NavLink>
            <NavLink to="/bloqueos">Días cerrados</NavLink>
            {esDueno && (
              <>
                <NavLink to="/equipo">Equipo</NavLink>
                <NavLink to="/ajustes">Ajustes</NavLink>
              </>
            )}
            <NavLink to="/cuenta">Mi cuenta</NavLink>
          </div>
          <button className="texto" onClick={() => void supabase.auth.signOut()}>
            Cerrar sesión
          </button>
        </nav>
        <main key={id}>
          <Routes>
            <Route index element={<Agenda />} />
            <Route path="servicios" element={<Servicios />} />
            <Route path="profesionales" element={<Profesionales />} />
            <Route path="bloqueos" element={<Bloqueos />} />
            {esDueno && (
              <>
                <Route path="equipo" element={<Equipo />} />
                <Route path="ajustes" element={<Ajustes />} />
              </>
            )}
            <Route path="cuenta" element={<Cuenta yo={yo.data} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </NegocioCtx>
  );
}
