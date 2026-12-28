import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';

/** undefined mientras carga, null sin sesión */
export function useSesion() {
  const [sesion, setSesion] = useState<Session | null>();
  const cache = useQueryClient();
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((evento, s) => {
      if (evento === 'SIGNED_OUT') cache.clear();
      setSesion(s);
    });
    return () => data.subscription.unsubscribe();
  }, [cache]);
  return sesion;
}
