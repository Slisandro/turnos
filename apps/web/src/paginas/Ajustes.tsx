import type { Negocio } from '@turnos/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNegocio } from '../App';
import { api } from '../lib/api';
import { campos } from '../lib/formato';
import { Campo, ErrorMsj } from '../ui';

const ZONAS = Intl.supportedValuesOf('timeZone');

export function Ajustes() {
  const n = useNegocio();
  const cache = useQueryClient();
  const guardar = useMutation({
    mutationFn: (d: Record<string, string>) =>
      api<Negocio>(`/panel/${n.id}`, 'PATCH', {
        nombre: d.nombre,
        descripcion: d.descripcion,
        direccion: d.direccion,
        ciudad: d.ciudad,
        telefono: d.telefono,
        zonaHoraria: d.zonaHoraria,
        intervaloMin: Number(d.intervaloMin),
        anticipacionMin: Math.round(Number(d.anticipacionHoras) * 60),
        cancelacionMin: Math.round(Number(d.cancelacionHoras) * 60),
        maxDias: Number(d.maxDias),
        activo: d.activo === 'on',
      }),
    onSuccess: (nuevo) => {
      cache.setQueryData(['panel', n.id, 'negocio'], nuevo);
      return cache.invalidateQueries({ queryKey: ['yo'] });
    },
  });
  // Algunos navegadores listan esta zona con su nombre viejo
  const zonas = ZONAS.includes(n.zonaHoraria) ? ZONAS : [n.zonaHoraria, ...ZONAS];

  return (
    <>
      <header className="titulo">
        <h1>Ajustes</h1>
      </header>
      <form
        className="angosto"
        onChange={() => guardar.isSuccess && guardar.reset()}
        onSubmit={(e) => {
          e.preventDefault();
          guardar.mutate(campos(e.currentTarget));
        }}
      >
        <h2>Lo que ven tus clientes</h2>
        <Campo etiqueta="Nombre">
          <input name="nombre" required maxLength={100} defaultValue={n.nombre} />
        </Campo>
        <Campo etiqueta="Descripción">
          <textarea name="descripcion" rows={3} maxLength={1000} defaultValue={n.descripcion} />
        </Campo>
        <div className="fila">
          <Campo etiqueta="Dirección">
            <input name="direccion" maxLength={200} defaultValue={n.direccion} />
          </Campo>
          <Campo etiqueta="Ciudad">
            <input name="ciudad" maxLength={100} defaultValue={n.ciudad} />
          </Campo>
        </div>
        <Campo etiqueta="Teléfono">
          <input name="telefono" type="tel" maxLength={40} defaultValue={n.telefono} />
        </Campo>
        <h2>Reglas para reservar</h2>
        <div className="fila">
          <Campo etiqueta="Ofrecer un horario cada" ayuda="minutos">
            <input name="intervaloMin" type="number" required min={5} max={240} defaultValue={n.intervaloMin} />
          </Campo>
          <Campo etiqueta="Reservar hasta con" ayuda="días de adelanto">
            <input name="maxDias" type="number" required min={1} max={365} defaultValue={n.maxDias} />
          </Campo>
        </div>
        <div className="fila">
          <Campo etiqueta="Anticipación mínima" ayuda="horas antes del turno">
            <input name="anticipacionHoras" type="number" required min={0} max={720} step="any" defaultValue={n.anticipacionMin / 60} />
          </Campo>
          <Campo etiqueta="Cancelar hasta" ayuda="horas antes del turno">
            <input name="cancelacionHoras" type="number" required min={0} max={720} step="any" defaultValue={n.cancelacionMin / 60} />
          </Campo>
        </div>
        <Campo etiqueta="Zona horaria">
          <select name="zonaHoraria" defaultValue={n.zonaHoraria}>
            {zonas.map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
        </Campo>
        <label className="tilde">
          <input name="activo" type="checkbox" defaultChecked={n.activo} /> Mostrar el negocio en la app y aceptar reservas
        </label>
        <ErrorMsj error={guardar.error} />
        {guardar.isSuccess && <p role="status">Cambios guardados.</p>}
        <button className="principal" disabled={guardar.isPending}>
          Guardar cambios
        </button>
      </form>
    </>
  );
}
