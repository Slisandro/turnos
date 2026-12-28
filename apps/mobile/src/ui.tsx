import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableProps,
  type TextInputProps,
  type TextProps,
} from 'react-native';

export const C = {
  fondo: '#F4F6F3',
  papel: '#FFFFFF',
  tinta: '#1B2620',
  suave: '#5A685F',
  linea: '#D9DFD9',
  verde: '#1F6F54',
  verdeClaro: '#DCECE4',
  rojo: '#A93226',
  rojoClaro: '#F8E3E0',
};

export const Titulo = (p: TextProps) => <Text accessibilityRole="header" {...p} style={[e.titulo, p.style]} />;
export const Subtitulo = (p: TextProps) => <Text accessibilityRole="header" {...p} style={[e.subtitulo, p.style]} />;
export const Texto = (p: TextProps) => <Text {...p} style={[e.texto, p.style]} />;
export const Suave = (p: TextProps) => <Text {...p} style={[e.suave, p.style]} />;

type Variante = 'principal' | 'secundario' | 'peligro' | 'enlace';
export function Boton({
  children,
  variante = 'principal',
  cargando,
  disabled,
  ...p
}: Omit<PressableProps, 'children' | 'style'> & { children: string; variante?: Variante; cargando?: boolean }) {
  const color = { principal: '#fff', peligro: '#fff', secundario: C.tinta, enlace: C.verde }[variante];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || cargando}
      {...p}
      style={({ pressed }) => [e.boton, e[variante], (pressed || disabled || cargando) && { opacity: 0.6 }]}
    >
      {cargando ? <ActivityIndicator color={color} /> : <Text style={[e.botonTexto, { color }]}>{children}</Text>}
    </Pressable>
  );
}

/** Opción para elegir una entre varias: profesional, día, horario */
export function Opcion({ children, elegida, onPress }: { children: string; elegida: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      aria-checked={elegida}
      onPress={onPress}
      style={[e.opcion, elegida && { backgroundColor: C.verde, borderColor: C.verde }]}
    >
      <Text style={[e.opcionTexto, elegida && { color: '#fff' }]}>{children}</Text>
    </Pressable>
  );
}

export function Campo({ etiqueta, ...p }: TextInputProps & { etiqueta: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={e.etiqueta}>{etiqueta}</Text>
      <TextInput accessibilityLabel={etiqueta} placeholderTextColor={C.suave} {...p} style={e.entrada} />
    </View>
  );
}

export function ErrorMsj({ error, reintentar }: { error: Error | null; reintentar?: () => void }) {
  if (!error) return null;
  return (
    <View style={{ gap: 10 }}>
      <Text accessibilityRole="alert" style={e.error}>
        {error.message}
      </Text>
      {reintentar && (
        <Boton variante="secundario" onPress={reintentar}>
          Reintentar
        </Boton>
      )}
    </View>
  );
}

export const Cargando = () => <ActivityIndicator color={C.verde} style={{ padding: 32 }} />;
export const Tarjeta = ({ children }: { children: ReactNode }) => <View style={e.tarjeta}>{children}</View>;

const e = StyleSheet.create({
  titulo: { fontSize: 28, lineHeight: 34, fontWeight: '700', color: C.tinta, letterSpacing: -0.4 },
  subtitulo: { fontSize: 18, lineHeight: 24, fontWeight: '600', color: C.tinta },
  texto: { fontSize: 16, lineHeight: 23, color: C.tinta },
  suave: { fontSize: 15, lineHeight: 21, color: C.suave },
  boton: { minHeight: 50, borderRadius: 12, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  botonTexto: { fontSize: 16, fontWeight: '600' },
  principal: { backgroundColor: C.verde },
  peligro: { backgroundColor: C.rojo },
  secundario: { backgroundColor: C.papel, borderWidth: 1, borderColor: C.linea },
  enlace: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  opcion: {
    minHeight: 46,
    minWidth: 76,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.linea,
    backgroundColor: C.papel,
    alignItems: 'center',
    justifyContent: 'center',
  },
  opcionTexto: { fontSize: 16, fontWeight: '500', color: C.tinta, textAlign: 'center' },
  etiqueta: { fontSize: 15, fontWeight: '600', color: C.tinta },
  entrada: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: '#A9B5AC',
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 16,
    color: C.tinta,
    backgroundColor: C.papel,
  },
  error: { color: C.rojo, backgroundColor: C.rojoClaro, padding: 12, borderRadius: 10, fontSize: 15, overflow: 'hidden' },
  tarjeta: { backgroundColor: C.papel, borderRadius: 14, borderWidth: 1, borderColor: C.linea, padding: 16, gap: 6 },
});
