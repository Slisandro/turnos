import type { EstadoTurno, MiTurno } from '@turnos/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { enZona, mayuscula, pesos } from '@/lib/formato';
import { useSesion } from '@/lib/sesion';
import { Boton, Cargando, ErrorMsj, Suave, Subtitulo, Tarjeta, Texto, Titulo } from '@/ui';

const ESTADOS: Record<EstadoTurno, string> = {
  pendiente: 'Pendiente de confirmación',
  confirmado: 'Confirmado',
  completado: 'Realizado',
  ausente: 'No asististe',
  cancelado: 'Cancelado',
};

export default function Turnos() {
  const { top } = useSafeAreaInsets();
  const router = useRouter();
  const sesion = useSesion();
  const turnos = useQuery({
    queryKey: ['mis-turnos'],
    queryFn: () => api<MiTurno[]>('/turnos/mios'),
    enabled: !!sesion,
  });
  const proximo = (t: MiTurno) => (t.estado === 'pendiente' || t.estado === 'confirmado') && Date.parse(t.fin) > Date.now();
  const proximos = turnos.data?.filter(proximo).reverse() ?? [];
  const anteriores = turnos.data?.filter((t) => !proximo(t)) ?? [];

  return (
    <ScrollView
      contentContainerStyle={{ padding: 20, paddingTop: top + 20, gap: 14 }}
      refreshControl={<RefreshControl refreshing={false} onRefresh={() => void turnos.refetch()} />}
    >
      <Titulo>Mis turnos</Titulo>
      {sesion === null && (
        <>
          <Suave>Iniciá sesión para ver tus reservas.</Suave>
          <Boton onPress={() => router.push('/ingreso')}>Iniciar sesión</Boton>
        </>
      )}
      <ErrorMsj error={turnos.error} reintentar={() => void turnos.refetch()} />
      {sesion && turnos.isPending && <Cargando />}
      {turnos.data && !proximos.length && (
        <>
          <Suave>No tenés turnos próximos.</Suave>
          <Boton onPress={() => router.navigate('/')}>Buscar un lugar</Boton>
        </>
      )}
      {proximos.map((t) => (
        <Turno key={t.id} t={t} />
      ))}
      {anteriores.length > 0 && <Subtitulo style={{ marginTop: 16 }}>Anteriores y cancelados</Subtitulo>}
      {anteriores.map((t) => (
        <Turno key={t.id} t={t} />
      ))}
    </ScrollView>
  );
}

function Turno({ t }: { t: MiTurno }) {
  const cache = useQueryClient();
  const [confirmando, setConfirmando] = useState(false);
  const cancelar = useMutation({
    mutationFn: () => api(`/turnos/${t.id}/cancelar`, 'POST'),
    onSettled: () => cache.invalidateQueries({ queryKey: ['mis-turnos'] }),
  });
  return (
    <Tarjeta>
      <Subtitulo>{mayuscula(enZona(t.inicio, t.negocio.zonaHoraria).toFormat("cccc d 'de' LLLL, HH:mm"))}</Subtitulo>
      <Texto>
        {t.servicio} con {t.profesional}
      </Texto>
      <Suave>{[t.negocio.nombre, t.negocio.direccion].filter(Boolean).join(', ')}</Suave>
      <Suave>{[ESTADOS[t.estado], t.precio > 0 && pesos(t.precio)].filter(Boolean).join(' · ')}</Suave>
      <ErrorMsj error={cancelar.error} />
      {t.sePuedeCancelar &&
        (confirmando ? (
          <View style={{ gap: 8, marginTop: 8 }}>
            <Boton variante="peligro" cargando={cancelar.isPending} onPress={() => cancelar.mutate()}>
              Sí, cancelar el turno
            </Boton>
            <Boton variante="secundario" onPress={() => setConfirmando(false)}>
              No, mantenerlo
            </Boton>
          </View>
        ) : (
          <Boton variante="enlace" onPress={() => setConfirmando(true)}>
            Cancelar turno
          </Boton>
        ))}
    </Tarjeta>
  );
}
