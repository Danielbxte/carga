import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const clave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** false si aún no has puesto los datos de Supabase en .env: la app funciona solo en el móvil. */
export const supabaseConfigurado = Boolean(url && clave);

export const supabase: SupabaseClient | null = supabaseConfigurado
  ? createClient(url!, clave!, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'carga-sesion', flowType: 'pkce', detectSessionInUrl: true },
    })
  : null;
