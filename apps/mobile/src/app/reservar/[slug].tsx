import type { Hueco } from '@turnos/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { DateTime } from 'luxon';
import { useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { useDetalle } from '@/lib/detalle';
import { enZona, mayuscula, pesos } from '@/lib/formato';
import { useSesion } from '@/lib/sesion';
import { Boton, C, Cargando, ErrorMsj, Opcion, Suave, Subtitulo, Texto, Titulo } from '@/ui';

export default function Reservar() {
  const { slug, servicioId } = useLocalSearchParams<{ slug: string; servicioId: string }>();
  const router = useRouter();
  const cache = useQueryClient();
  const sesion = useSesion();
  const { bottom } = useSafeAreaInsets();
  const { data: n, error, refetch } = useDetalle(slug);
  const [profesionalId, setProfesionalId] = useState('');
  const [fechaElegida, setFecha] = useState<string>();
  const [hueco, setHueco] = useState<Hueco>();

  const zona = n?.zonaHoraria ?? 'utc';
  const hoy = DateTime.now().setZone(zona).startOf('day').setLocale('es');
  const fecha = fechaElegida ?? hoy.toISODate()!;

  const huecos = useQuery({
    queryKey: ['huecos', slug, servicioId, fecha, profesionalId],
    queryFn: () =>
      api<Hueco[]>(
        `/negocios/${slug}/disponibilidad?${new URLSearchParams({ servicioId, fecha, ...(profesionalId && { profesionalId }) })}`,
      ),
    enabled: !!n,
    staleTime: 0,
  });

  const reservar = useMutation({
    mutationFn: (h: Hueco) =>
      api<{ id: string }>('/turnos', 'POST', { servicioId, profesionalId: h.profesionalId, inicio: h.inicio }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['mis-turnos'] }),
    onError: () => {
      // Lo más común es que alguien lo haya reservado antes: mostrar lo que queda
      setHueco(undefined);
      void huecos.refetch();
    },
  });

  if (error) {
    return (
      <View style={{ padding: 20 }}>
        <ErrorMsj error={error} reintentar={() => void refetch()} />
      </View>
    );
  }
  if (!n) return <Cargando />;
  const servicio = n.servicios.find((s) => s.id === servicioId);
  if (!servicio) {
    return (
      <View style={{ padding: 20 }}>
        <Suave>Este servicio ya no está disponible.</Suave>
      </View>
    );
  }
  const cuando = (iso: string) => mayuscula(enZona(iso, zona).toFormat("cccc d 'de' LLLL 'a las' HH:mm"));

  if (reservar.isSuccess) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 12 }}>
        <Titulo>Turno reservado</Titulo>
        <Texto>{cuando(reservar.variables.inicio)}</Texto>
        <Suave>
          {servicio.nombre} en {n.nombre}
        </Suave>
        <View style={{ height: 8 }} />
        <Boton onPress={() => router.dismissTo('/turnos')}>Ver mis turnos</Boton>
      </View>
    );
  }

  const profesionales = n.profesionales.filter((p) => p.servicioIds.includes(servicioId));
  const dias = Array.from({ length: n.maxDias + 1 }, (_, i) => hoy.plus({ days: i }));
  const elegir = (accion: () => void) => {
    accion();
    setHueco(undefined);
    reservar.reset();
  };

  const elegirHora = (h: Hueco) => {
    setHueco(h);
    reservar.reset();
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingVertical: 8, gap: 26 }}>
        <View style={{ paddingHorizontal: 20, gap: 2 }}>
          <Titulo>{servicio.nombre}</Titulo>
          <Suave>
            {servicio.duracionMin} minutos{servicio.precio > 0 ? ` · ${pesos(servicio.precio)}` : ''}
          </Suave>
        </View>

        {profesionales.length > 1 && (
          <View style={{ gap: 10 }}>
            <Subtitulo style={{ paddingHorizontal: 20 }}>¿Con quién?</Subtitulo>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>
              {[{ id: '', nombre: 'Me da igual' }, ...profesionales].map((p) => (
                <Opcion key={p.id} elegida={p.id === profesionalId} onPress={() => elegir(() => setProfesionalId(p.id))}>
                  {p.nombre}
                </Opcion>
              ))}
            </ScrollView>
          </View>
        )}

        <View style={{ gap: 10 }}>
          <Subtitulo style={{ paddingHorizontal: 20 }}>¿Qué día?</Subtitulo>
          <FlatList
            horizontal
            data={dias}
            extraData={fecha}
            keyExtractor={(d) => d.toISODate()!}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}
            renderItem={({ item: d, index }) => (
              <Opcion elegida={d.toISODate() === fecha} onPress={() => elegir(() => setFecha(d.toISODate()!))}>
                {index === 0 ? 'Hoy' : index === 1 ? 'Mañana' : mayuscula(d.toFormat('ccc d/L'))}
              </Opcion>
            )}
          />
        </View>

        <View style={{ gap: 10, paddingHorizontal: 20 }}>
          <Subtitulo>¿A qué hora?</Subtitulo>
          <ErrorMsj error={huecos.error} reintentar={() => void huecos.refetch()} />
          {huecos.isPending && <Cargando />}
          {huecos.data?.length === 0 && <Suave>No quedan horarios este día. Probá con otro.</Suave>}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {huecos.data?.map((h) => (
              <Opcion key={h.inicio} elegida={h.inicio === hueco?.inicio} onPress={() => elegirHora(h)}>
                {enZona(h.inicio, zona).toFormat('HH:mm')}
              </Opcion>
            ))}
          </View>
        </View>
      </ScrollView>

      <View style={{ padding: 20, paddingBottom: bottom + 16, gap: 10, borderTopWidth: 1, borderColor: C.linea, backgroundColor: C.papel }}>
        <ErrorMsj error={reservar.error} />
        {hueco && (
          <Texto>
            {cuando(hueco.inicio)}, con {profesionales.find((p) => p.id === hueco.profesionalId)?.nombre}
          </Texto>
        )}
        <Boton
          disabled={!hueco}
          cargando={reservar.isPending}
          onPress={() => (sesion ? hueco && reservar.mutate(hueco) : router.push('/ingreso'))}
        >
          {!hueco ? 'Elegí un horario' : sesion ? 'Reservar turno' : 'Iniciar sesión para reservar'}
        </Boton>
      </View>
    </View>
  );
}
