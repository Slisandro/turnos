import { useMutation } from '@tanstack/react-query';
import { createURL } from 'expo-linking';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { mensajeAuth } from '@/lib/auth-errores';
import { supabase } from '@/lib/supabase';
import { Boton, Campo, ErrorMsj, Suave, Titulo } from '@/ui';

export default function Ingreso() {
  const router = useRouter();
  const [crear, setCrear] = useState(false);
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState('');
  const [clave, setClave] = useState('');
  const [recuperar, setRecuperar] = useState(false);
  const [recEmail, setRecEmail] = useState('');

  const enviar = useMutation({
    mutationFn: async () => {
      const datos = { email: email.trim(), password: clave };
      const r = crear
        ? await supabase.auth.signUp({ ...datos, options: { data: { nombre: nombre.trim(), telefono: telefono.trim() } } })
        : await supabase.auth.signInWithPassword(datos);
      if (r.error) throw new Error(mensajeAuth(r.error));
      return { faltaConfirmar: !r.data.session };
    },
    onSuccess: (r) => {
      if (r.faltaConfirmar) return;
      if (router.canGoBack()) router.back();
      else router.replace('/');
    },
  });
  const recuperacion = useMutation({
    mutationFn: async () => {
      const r = await supabase.auth.resetPasswordForEmail(recEmail.trim(), {
        // turnos://restablecer en la app instalada, exp://... en Expo Go
        redirectTo: createURL('/restablecer'),
      });
      if (r.error) throw new Error(mensajeAuth(r.error));
    },
  });
  const completo = email.trim() && (crear ? nombre.trim() && telefono.trim() && clave.length >= 8 : clave);

  if (enviar.data?.faltaConfirmar) {
    return (
      <ScrollView contentContainerStyle={{ padding: 24, gap: 16 }}>
        <Titulo>Revisá tu correo</Titulo>
        <Suave>Mandamos un enlace a {email.trim()}. Abrilo para activar la cuenta y después iniciá sesión acá.</Suave>
        <Boton
          onPress={() => {
            setCrear(false);
            enviar.reset();
          }}
        >
          Iniciar sesión
        </Boton>
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 24, gap: 18 }} keyboardShouldPersistTaps="handled">
        {recuperar ? (
          <>
            <Titulo>Recuperá tu contraseña</Titulo>
            <Campo etiqueta="Email" value={recEmail} onChangeText={setRecEmail} autoComplete="email" keyboardType="email-address" autoCapitalize="none" />
            <ErrorMsj error={recuperacion.error} />
            {recuperacion.isSuccess && <Suave>Si hay una cuenta con ese email, le mandamos un enlace. Abrilo en este celular para elegir una contraseña nueva.</Suave>}
            <Boton disabled={!recEmail.trim()} cargando={recuperacion.isPending} onPress={() => recuperacion.mutate()}>
              Enviar enlace
            </Boton>
            <Boton
              variante="enlace"
              onPress={() => {
                setRecuperar(false);
                recuperacion.reset();
              }}
            >
              Volver
            </Boton>
          </>
        ) : (
          <>
            <Titulo>{crear ? 'Creá tu cuenta' : 'Iniciá sesión'}</Titulo>
            {crear && (
              <>
                <Campo etiqueta="Nombre y apellido" value={nombre} onChangeText={setNombre} autoComplete="name" maxLength={100} />
                <Campo etiqueta="Teléfono" value={telefono} onChangeText={setTelefono} autoComplete="tel" keyboardType="phone-pad" maxLength={40} />
              </>
            )}
            <Campo etiqueta="Email" value={email} onChangeText={setEmail} autoComplete="email" keyboardType="email-address" autoCapitalize="none" />
            <Campo
              etiqueta={crear ? 'Contraseña (al menos 8 caracteres)' : 'Contraseña'}
              value={clave}
              onChangeText={setClave}
              secureTextEntry
              autoCapitalize="none"
              autoComplete={crear ? 'new-password' : 'current-password'}
            />
            <ErrorMsj error={enviar.error} />
            <Boton disabled={!completo} cargando={enviar.isPending} onPress={() => enviar.mutate()}>
              {crear ? 'Crear cuenta' : 'Iniciar sesión'}
            </Boton>
            <Boton
              variante="enlace"
              onPress={() => {
                setCrear(!crear);
                enviar.reset();
              }}
            >
              {crear ? 'Ya tengo cuenta' : 'Crear una cuenta'}
            </Boton>
            <Boton
              variante="enlace"
              onPress={() => {
                setRecEmail(email);
                setRecuperar(true);
                enviar.reset();
              }}
            >
              Olvidé mi contraseña
            </Boton>
            <Boton variante="enlace" onPress={() => router.push('/privacidad')}>
              Política de privacidad
            </Boton>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
