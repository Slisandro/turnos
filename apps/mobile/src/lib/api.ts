import { supabase } from './supabase';

const BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';

export async function api<T = void>(ruta: string, metodo = 'GET', cuerpo?: unknown): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const headers: Record<string, string> = {};
  if (data.session) headers.Authorization = `Bearer ${data.session.access_token}`;
  if (cuerpo !== undefined) headers['Content-Type'] = 'application/json';

  const r = await fetch(BASE + ruta, { method: metodo, headers, body: JSON.stringify(cuerpo) }).catch(() => {
    throw new Error('No pudimos conectarnos con el servidor. Revisá tu conexión.');
  });
  if (!r.ok) {
    const e = await r.json().catch(() => null);
    throw new Error(r.status < 500 && e?.message ? e.message : 'Algo falló de nuestro lado. Probá de nuevo.');
  }
  return r.status === 204 ? (undefined as T) : r.json();
}
