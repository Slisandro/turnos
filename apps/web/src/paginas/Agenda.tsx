import type { EstadoTurno, TurnoPanel } from '@turnos/shared';
import type { EventInput } from '@fullcalendar/core';
import es from '@fullcalendar/core/locales/es';
import dayGrid from '@fullcalendar/daygrid';
import interaction from '@fullcalendar/interaction';
import luxon from '@fullcalendar/luxon3';
import FullCalendar from '@fullcalendar/react';
import timeGrid from '@fullcalendar/timegrid';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DateTime } from 'luxon';
import { useState } from 'react';
import { useNegocio } from '../App';
import { api } from '../lib/api';
import { campos, pesos } from '../lib/formato';
import { Campo, Dialogo, ErrorMsj } from '../ui';
import { useBloqueos } from './Bloqueos';
import { useProfesionales } from './Profesionales';
import { useServicios } from './Servicios';

const ESTADOS: Record<EstadoTurno, string> = {
  pendiente: 'Pendiente',
  confirmado: 'Confirmado',
  completado: 'Atendido',
  ausente: 'No vino',
  cancelado: 'Cancelado',
};

export function Agenda() {
  const n = useNegocio();
  const [rango, setRango] = useState<{ desde: string; hasta: string }>();
  const [quien, setQuien] = useState('');
  const [cancelados, setCancelados] = useState(false);
  const [abierto, setAbierto] = useState<string>();
  const [nuevo, setNuevo] = useState<string>();
  const profesionales = useProfesionales();
  const bloqueos = useBloqueos();
  const turnos = useQuery({
    queryKey: ['panel', n.id, 'turnos', rango],
    queryFn: () => api<TurnoPanel[]>(`/panel/${n.id}/turnos?${new URLSearchParams(rango)}`),
    enabled: !!rango,
    placeholderData: keepPreviousData,
    staleTime: 0,
    refetchInterval: 30_000, // para ver las reservas que entran por la app
  });

  const eventos: EventInput[] = [
    ...(turnos.data ?? [])
      .filter((t) => (!quien || t.profesional.id === quien) && (cancelados || t.estado !== 'cancelado'))
      .map((t) => ({
        id: t.id,
        start: t.inicio,
        end: t.fin,
        title: `${t.cliente.nombre} · ${t.servicio.nombre}${quien ? '' : ` · ${t.profesional.nombre}`}`,
        classNames: ['turno', t.estado],
      })),
    ...(bloqueos.data ?? [])
      .filter((b) => b.profesionalId === null || b.profesionalId === quien)
      .map((b) => ({ start: b.inicio, end: b.fin, display: 'background', classNames: ['bloqueo'] })),
  ];
  const turno = turnos.data?.find((t) => t.id === abierto);
  const enZona = (d: DateTime) => d.setZone(n.zonaHoraria).toFormat("yyyy-MM-dd'T'HH:mm");

  return (
    <>
      <header className="titulo">
        <h1>Agenda</h1>
        <div className="acciones">
          <select aria-label="Profesional" value={quien} onChange={(e) => setQuien(e.target.value)}>
            <option value="">Todos</option>
            {profesionales.data?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
          <label className="tilde">
            <input type="checkbox" checked={cancelados} onChange={(e) => setCancelados(e.target.checked)} /> Ver cancelados
          </label>
          <button
            className="principal"
            onClick={() => setNuevo(enZona(DateTime.now().plus({ hours: 1 }).startOf('hour')))}
          >
            Cargar turno
          </button>
        </div>
      </header>
      <ErrorMsj error={turnos.error} />
      <FullCalendar
        plugins={[timeGrid, dayGrid, interaction, luxon]}
        locale={es}
        timeZone={n.zonaHoraria}
        initialView={window.innerWidth < 760 ? 'timeGridDay' : 'timeGridWeek'}
        headerToolbar={{ left: 'prev,next today', center: 'title', right: 'timeGridDay,timeGridWeek,dayGridMonth' }}
        height="auto"
        allDaySlot={false}
        nowIndicator
        slotMinTime="07:00"
        slotMaxTime="23:00"
        slotEventOverlap={false}
        eventShortHeight={45}
        displayEventEnd={false}
        events={eventos}
        datesSet={(d) => setRango({ desde: d.start.toISOString(), hasta: d.end.toISOString() })}
        eventClick={(c) => c.event.id && setAbierto(c.event.id)}
        dateClick={(c) => setNuevo(c.allDay ? `${c.dateStr}T09:00` : c.dateStr.slice(0, 16))}
      />
      {turno && <Detalle turno={turno} alCerrar={() => setAbierto(undefined)} />}
      {nuevo && <Cargar inicio={nuevo} profesionalId={quien} alCerrar={() => setNuevo(undefined)} />}
    </>
  );
}

function Detalle({ turno: t, alCerrar }: { turno: TurnoPanel; alCerrar: () => void }) {
  const n = useNegocio();
  const cache = useQueryClient();
  const [confirmando, setConfirmando] = useState(false);
  const cambiar = useMutation({
    mutationFn: (estado: EstadoTurno) => api(`/panel/${n.id}/turnos/${t.id}`, 'PATCH', { estado }),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ['panel', n.id, 'turnos'] });
      alCerrar();
    },
  });
  const inicio = DateTime.fromISO(t.inicio, { zone: n.zonaHoraria, locale: 'es-AR' });
  const fin = DateTime.fromISO(t.fin, { zone: n.zonaHoraria });
  const empezo = inicio <= DateTime.now();
  const activo = t.estado === 'pendiente' || t.estado === 'confirmado';
  const boton = (estado: EstadoTurno, texto: string) => (
    <button disabled={cambiar.isPending} onClick={() => cambiar.mutate(estado)}>
      {texto}
    </button>
  );

  return (
    <Dialogo titulo={t.cliente.nombre} alCerrar={alCerrar}>
      <dl>
        <dt>Cuándo</dt>
        <dd>
          {inicio.toFormat("cccc d 'de' LLLL, HH:mm")} a {fin.toFormat('HH:mm')}
        </dd>
        <dt>Servicio</dt>
        <dd>
          {t.servicio.nombre} con {t.profesional.nombre}
        </dd>
        <dt>Precio</dt>
        <dd>{pesos(t.precio)}</dd>
        <dt>Teléfono</dt>
        <dd>{t.cliente.telefono ? <a href={`tel:${t.cliente.telefono}`}>{t.cliente.telefono}</a> : 'Sin cargar'}</dd>
        <dt>Estado</dt>
        <dd>{ESTADOS[t.estado]}</dd>
        {t.nota && (
          <>
            <dt>Nota</dt>
            <dd>{t.nota}</dd>
          </>
        )}
      </dl>
      <ErrorMsj error={cambiar.error} />
      {confirmando ? (
        <div className="acciones">
          <button className="peligro" disabled={cambiar.isPending} onClick={() => cambiar.mutate('cancelado')}>
            Sí, cancelar el turno
          </button>
          <button onClick={() => setConfirmando(false)}>No, dejarlo</button>
        </div>
      ) : (
        <div className="acciones">
          {t.estado === 'pendiente' && boton('confirmado', 'Confirmar')}
          {empezo && (t.estado === 'confirmado' || t.estado === 'ausente') && boton('completado', 'Marcar atendido')}
          {empezo && (t.estado === 'confirmado' || t.estado === 'completado') && boton('ausente', 'No vino')}
          {activo && <button onClick={() => setConfirmando(true)}>Cancelar turno</button>}
        </div>
      )}
    </Dialogo>
  );
}

function Cargar({ inicio, profesionalId, alCerrar }: { inicio: string; profesionalId: string; alCerrar: () => void }) {
  const n = useNegocio();
  const cache = useQueryClient();
  const servicios = useServicios();
  const profesionales = useProfesionales();
  const [servicioId, setServicioId] = useState('');
  const disponibles = profesionales.data?.filter((p) => p.activo && p.servicioIds.includes(servicioId)) ?? [];
  const cargar = useMutation({
    mutationFn: (d: Record<string, string>) =>
      api(`/panel/${n.id}/turnos`, 'POST', {
        servicioId: d.servicioId,
        profesionalId: d.profesionalId,
        inicio: DateTime.fromISO(d.inicio, { zone: n.zonaHoraria }).toUTC().toISO(),
        nota: d.nota,
        cliente: { nombre: d.nombre, telefono: d.telefono },
      }),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ['panel', n.id, 'turnos'] });
      alCerrar();
    },
  });
  return (
    <Dialogo titulo="Cargar turno" alCerrar={alCerrar}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          cargar.mutate(campos(e.currentTarget));
        }}
      >
        <div className="fila">
          <Campo etiqueta="Cliente">
            <input name="nombre" required maxLength={100} />
          </Campo>
          <Campo etiqueta="Teléfono">
            <input name="telefono" type="tel" maxLength={40} />
          </Campo>
        </div>
        <Campo etiqueta="Servicio">
          <select name="servicioId" required value={servicioId} onChange={(e) => setServicioId(e.target.value)}>
            <option value="">Elegí un servicio</option>
            {servicios.data
              ?.filter((s) => s.activo)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre} ({s.duracionMin} min)
                </option>
              ))}
          </select>
        </Campo>
        <Campo etiqueta="Profesional" ayuda={servicioId && !disponibles.length ? 'Nadie tiene asignado este servicio' : undefined}>
          <select name="profesionalId" required key={servicioId} defaultValue={profesionalId} disabled={!disponibles.length}>
            {disponibles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Fecha y hora">
          <input name="inicio" type="datetime-local" required defaultValue={inicio} />
        </Campo>
        <Campo etiqueta="Nota">
          <textarea name="nota" rows={2} maxLength={500} />
        </Campo>
        <ErrorMsj error={cargar.error} />
        <button className="principal" disabled={cargar.isPending || !disponibles.length}>
          Cargar turno
        </button>
      </form>
    </Dialogo>
  );
}
