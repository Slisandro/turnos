import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase } from './supabase';

const SesionCtx = createContext<Session | null | undefined>(undefined);

/** undefined mientras carga, null sin sesión */
export const useSesion = () => useContext(SesionCtx);

export function SesionProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Session | null>();
  const cache = useQueryClient();
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((evento, s) => {
      if (evento === 'SIGNED_OUT') cache.clear();
      setSesion(s);
    });
    return () => data.subscription.unsubscribe();
  }, [cache]);
  return <SesionCtx value={sesion}>{children}</SesionCtx>;
}
