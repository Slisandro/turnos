import type { Yo } from '@turnos/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { useSesion } from '@/lib/sesion';
import { supabase } from '@/lib/supabase';
import { Boton, Campo, Cargando, ErrorMsj, Suave, Subtitulo, Titulo } from '@/ui';

export default function Cuenta() {
  const { top } = useSafeAreaInsets();
  const router = useRouter();
  const sesion = useSesion();
  const yo = useQuery({ queryKey: ['yo'], queryFn: () => api<Yo>('/yo'), enabled: !!sesion });

  return (
    <ScrollView contentContainerStyle={{ padding: 20, paddingTop: top + 20, gap: 18 }} keyboardShouldPersistTaps="handled">
      <Titulo>Cuenta</Titulo>
      {sesion === null && (
        <>
          <Suave>Con una cuenta podés reservar y ver tus turnos.</Suave>
          <Boton onPress={() => router.push('/ingreso')}>Iniciar sesión</Boton>
        </>
      )}
      <ErrorMsj error={yo.error} reintentar={() => void yo.refetch()} />
      {sesion && yo.isPending && <Cargando />}
      {yo.data && <Datos yo={yo.data} />}
      {sesion && (
        <Boton variante="secundario" onPress={() => void supabase.auth.signOut({ scope: 'local' })}>
          Cerrar sesión
        </Boton>
      )}
      <Boton variante="enlace" onPress={() => router.push('/privacidad')}>
        Política de privacidad
      </Boton>
      {yo.data && <BorrarCuenta yo={yo.data} />}
    </ScrollView>
  );
}

function Datos({ yo }: { yo: Yo }) {
  const cache = useQueryClient();
  const [nombre, setNombre] = useState(yo.nombre);
  const [telefono, setTelefono] = useState(yo.telefono ?? '');
  const guardar = useMutation({
    mutationFn: () => api('/yo', 'PATCH', { nombre, telefono }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['yo'] }),
  });
  const cambio = nombre !== yo.nombre || telefono !== (yo.telefono ?? '');
  return (
    <>
      <Suave>{yo.email}</Suave>
      <Campo etiqueta="Nombre y apellido" value={nombre} onChangeText={setNombre} autoComplete="name" maxLength={100} />
      <Campo etiqueta="Teléfono" value={telefono} onChangeText={setTelefono} autoComplete="tel" keyboardType="phone-pad" maxLength={40} />
      <ErrorMsj error={guardar.error} />
      <Boton disabled={!cambio || !nombre.trim()} cargando={guardar.isPending} onPress={() => guardar.mutate()}>
        Guardar cambios
      </Boton>
    </>
  );
}

function BorrarCuenta({ yo }: { yo: Yo }) {
  const [confirmando, setConfirmando] = useState(false);
  const borrar = useMutation({
    mutationFn: () => api('/yo', 'DELETE'),
    onSuccess: () => supabase.auth.signOut({ scope: 'local' }),
  });
  const suyos = yo.negocios.filter((n) => n.rol === 'dueno').map((n) => n.nombre);
  if (!confirmando) {
    return (
      <Boton variante="enlace" onPress={() => setConfirmando(true)}>
        Borrar mi cuenta
      </Boton>
    );
  }
  return (
    <View style={{ gap: 12 }}>
      <Subtitulo>¿Borrar tu cuenta?</Subtitulo>
      <Suave>Se borran tus datos y se cancelan tus próximos turnos. No se puede deshacer.</Suave>
      {suyos.length > 0 && (
        <Suave>Si sos el único dueño, también se borra con toda su agenda: {suyos.join(', ')}.</Suave>
      )}
      <ErrorMsj error={borrar.error} />
      <Boton variante="peligro" cargando={borrar.isPending} onPress={() => borrar.mutate()}>
        Sí, borrar mi cuenta
      </Boton>
      <Boton variante="secundario" onPress={() => setConfirmando(false)}>
        No, volver
      </Boton>
    </View>
  );
}
