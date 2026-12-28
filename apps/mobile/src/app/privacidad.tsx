import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { Suave, Subtitulo } from '@/ui';

// Borrador: completá EXPO_PUBLIC_EMAIL_CONTACTO y hacelo revisar antes de publicar.
// El mismo texto está en apps/web/src/paginas/Privacidad.tsx
const CONTACTO = process.env.EXPO_PUBLIC_EMAIL_CONTACTO;

const Parte = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <View style={{ gap: 4 }}>
    <Subtitulo>{titulo}</Subtitulo>
    <Suave>{children}</Suave>
  </View>
);

export default function Privacidad() {
  return (
    <ScrollView contentContainerStyle={{ padding: 20, gap: 20 }}>
      <Parte titulo="Qué datos guardamos">Tu nombre, tu email, tu teléfono y los turnos que reservás.</Parte>
      <Parte titulo="Para qué los usamos">Para manejar tu cuenta y tus reservas. No vendemos tus datos.</Parte>
      <Parte titulo="Quién los ve">
        Cada negocio en el que reservás ve tu nombre, tu teléfono y los turnos que sacaste ahí. La información se guarda en
        Supabase, nuestro proveedor de base de datos.
      </Parte>
      <Parte titulo="Cómo borrarlos">
        Desde Cuenta, en la app, o desde Mi cuenta, en el panel. Se borran tu nombre, tu email y tu teléfono, y se cancelan tus
        próximos turnos. Los turnos pasados quedan en la agenda del negocio sin tus datos.
      </Parte>
      {!!CONTACTO && (
        <Parte titulo="Consultas">Para ver, corregir o borrar tus datos también podés escribir a {CONTACTO}.</Parte>
      )}
    </ScrollView>
  );
}
