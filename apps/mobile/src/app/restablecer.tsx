import { useMutation, useQuery } from '@tanstack/react-query';
import { useLinkingURL } from 'expo-linking';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { mensajeAuth } from '@/lib/auth-errores';
import { supabase } from '@/lib/supabase';
import { Boton, Campo, Cargando, ErrorMsj, Suave, Titulo } from '@/ui';

/** Acá llega el enlace de "olvidé mi contraseña", con la sesión después del # */
export default function Restablecer() {
  const router = useRouter();
  const url = useLinkingURL();
  const [clave, setClave] = useState('');

  const enlace = useQuery({
    queryKey: ['enlace-clave', url],
    enabled: !!url,
    retry: false,
    staleTime: Infinity,
    queryFn: async () => {
      const p = new URLSearchParams(url!.split('#')[1]);
      const [access_token, refresh_token] = [p.get('access_token'), p.get('refresh_token')];
      if (p.get('type') !== 'recovery' || !access_token || !refresh_token) throw new Error('Enlace inválido');
      const { data, error } = await supabase.auth.setSession({ access_token, refresh_token });
      if (error) throw error;
      return data.user?.email ?? '';
    },
  });
  const guardar = useMutation({
    mutationFn: async () => {
      const r = await supabase.auth.updateUser({ password: clave });
      if (r.error) throw new Error(mensajeAuth(r.error));
    },
  });

  return (
    <ScrollView contentContainerStyle={{ padding: 24, gap: 18 }} keyboardShouldPersistTaps="handled">
      {enlace.isPending ? (
        <Cargando />
      ) : enlace.isError ? (
        <>
          <Titulo>El enlace ya no sirve</Titulo>
          <Suave>Venció o ya se usó. Pedí uno nuevo con “Olvidé mi contraseña”.</Suave>
          <Boton onPress={() => router.replace('/ingreso')}>Iniciar sesión</Boton>
        </>
      ) : guardar.isSuccess ? (
        <>
          <Titulo>Contraseña guardada</Titulo>
          <Suave>Desde ahora entrás con tu contraseña nueva.</Suave>
          <Boton onPress={() => router.replace('/')}>Ir al inicio</Boton>
        </>
      ) : (
        <>
          <Titulo>Elegí tu contraseña</Titulo>
          <Suave>Es para la cuenta {enlace.data}.</Suave>
          <Campo
            etiqueta="Contraseña nueva (al menos 8 caracteres)"
            value={clave}
            onChangeText={setClave}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="new-password"
          />
          <ErrorMsj error={guardar.error} />
          <Boton disabled={clave.length < 8} cargando={guardar.isPending} onPress={() => guardar.mutate()}>
            Guardar contraseña
          </Boton>
        </>
      )}
    </ScrollView>
  );
}
