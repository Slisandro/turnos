import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';
import { C } from '@/ui';

const icono =
  (name: ComponentProps<typeof Ionicons>['name']) =>
  ({ color, size }: { color: ColorValue; size: number }) => <Ionicons name={name} color={color as string} size={size} />;

export default function Pestanias() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.verde,
        tabBarInactiveTintColor: C.suave,
        tabBarStyle: { backgroundColor: C.papel, borderTopColor: C.linea },
        sceneStyle: { backgroundColor: C.fondo },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Buscar', tabBarIcon: icono('search') }} />
      <Tabs.Screen name="turnos" options={{ title: 'Mis turnos', tabBarIcon: icono('calendar-outline') }} />
      <Tabs.Screen name="cuenta" options={{ title: 'Cuenta', tabBarIcon: icono('person-outline') }} />
    </Tabs>
  );
}
