import { useLocalSearchParams, useRouter } from 'expo-router';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { useDetalle } from '@/lib/detalle';
import { pesos } from '@/lib/formato';
import { Boton, Cargando, ErrorMsj, Suave, Subtitulo, Tarjeta, Texto, Titulo } from '@/ui';

export default function Negocio() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const { data: n, error, refetch } = useDetalle(slug);
  if (error) {
    return (
      <View style={{ padding: 20 }}>
        <ErrorMsj error={error} reintentar={() => void refetch()} />
      </View>
    );
  }
  if (!n) return <Cargando />;

  // Un servicio que nadie hace no se puede reservar
  const servicios = n.servicios.filter((s) => n.profesionales.some((p) => p.servicioIds.includes(s.id)));
  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 4, gap: 24 }}>
      <View style={{ gap: 8 }}>
        <Titulo>{n.nombre}</Titulo>
        {!!(n.direccion || n.ciudad) && <Suave>{[n.direccion, n.ciudad].filter(Boolean).join(', ')}</Suave>}
        {!!n.descripcion && <Texto>{n.descripcion}</Texto>}
        {!!n.telefono && (
          <Boton variante="enlace" onPress={() => void Linking.openURL(`tel:${n.telefono.replace(/[^\d+]/g, '')}`)}>
            {`Llamar al ${n.telefono}`}
          </Boton>
        )}
      </View>
      <View style={{ gap: 12 }}>
        <Subtitulo>Elegí un servicio</Subtitulo>
        {!servicios.length && <Suave>Este negocio todavía no tiene servicios para reservar.</Suave>}
        {servicios.map((s) => (
          <Pressable
            key={s.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/reservar/[slug]', params: { slug, servicioId: s.id } })}
          >
            <Tarjeta>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                <Subtitulo style={{ flex: 1 }}>{s.nombre}</Subtitulo>
                {s.precio > 0 && <Subtitulo>{pesos(s.precio)}</Subtitulo>}
              </View>
              <Suave>{s.duracionMin} minutos</Suave>
              {!!s.descripcion && <Suave>{s.descripcion}</Suave>}
            </Tarjeta>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}
