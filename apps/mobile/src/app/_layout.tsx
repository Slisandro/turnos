import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { SesionProvider } from '@/lib/sesion';
import { C } from '@/ui';

const cliente = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 10_000 } } });

export default function Raiz() {
  // Al volver a la app, actualizar lo que haya quedado viejo
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const s = AppState.addEventListener('change', (e) => focusManager.setFocused(e === 'active'));
    return () => s.remove();
  }, []);

  return (
    <QueryClientProvider client={cliente}>
      <SesionProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerTintColor: C.verde,
            headerTitleStyle: { color: C.tinta },
            headerStyle: { backgroundColor: C.fondo },
            headerShadowVisible: false,
            headerBackButtonDisplayMode: 'minimal',
            contentStyle: { backgroundColor: C.fondo },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="negocio/[slug]" options={{ title: '' }} />
          <Stack.Screen name="reservar/[slug]" options={{ title: 'Reservar' }} />
          <Stack.Screen name="ingreso" options={{ title: '', presentation: 'modal' }} />
          <Stack.Screen name="restablecer" options={{ title: '' }} />
          <Stack.Screen name="privacidad" options={{ title: 'Política de privacidad' }} />
        </Stack>
      </SesionProvider>
    </QueryClientProvider>
  );
}
