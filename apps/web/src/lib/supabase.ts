import { createClient } from '@supabase/supabase-js';

const { VITE_SUPABASE_URL, VITE_SUPABASE_KEY } = import.meta.env;
if (!VITE_SUPABASE_URL || !VITE_SUPABASE_KEY) throw new Error('Falta configurar apps/web/.env');

// Solo para el login. Los datos se piden siempre a la API.
export const supabase = createClient(VITE_SUPABASE_URL, VITE_SUPABASE_KEY);
