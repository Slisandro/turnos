import type { NegocioResumen } from '@turnos/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { Campo, Cargando, ErrorMsj, Suave, Subtitulo, Tarjeta, Titulo } from '@/ui';

export default function Buscar() {
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setQ(texto.trim()), 300);
    return () => clearTimeout(t);
  }, [texto]);

  const negocios = useQuery({
    queryKey: ['negocios', q],
    queryFn: () => api<NegocioResumen[]>(`/negocios?q=${encodeURIComponent(q)}`),
    placeholderData: keepPreviousData,
  });

  return (
    <View style={{ flex: 1, paddingTop: top }}>
      <View style={{ padding: 20, gap: 16 }}>
        <Titulo>¿Dónde querés un turno?</Titulo>
        <Campo etiqueta="Nombre o ciudad" value={texto} onChangeText={setTexto} autoCorrect={false} returnKeyType="search" />
      </View>
      <FlatList
        data={negocios.data ?? []}
        keyExtractor={(n) => n.id}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24, gap: 12 }}
        keyboardShouldPersistTaps="handled"
        refreshing={false}
        onRefresh={() => void negocios.refetch()}
        ListEmptyComponent={
          negocios.isPending ? (
            <Cargando />
          ) : negocios.error ? (
            <ErrorMsj error={negocios.error} reintentar={() => void negocios.refetch()} />
          ) : (
            <Suave>{q ? `No encontramos nada con “${q}”. Probá con otra palabra.` : 'Todavía no hay negocios cargados.'}</Suave>
          )
        }
        renderItem={({ item: n }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/negocio/[slug]', params: { slug: n.slug } })}
          >
            <Tarjeta>
              <Subtitulo>{n.nombre}</Subtitulo>
              {!!(n.direccion || n.ciudad) && <Suave>{[n.direccion, n.ciudad].filter(Boolean).join(', ')}</Suave>}
            </Tarjeta>
          </Pressable>
        )}
      />
    </View>
  );
}
