const env = import.meta.env;

function clean(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export const SUPABASE_URL = clean(env.VITE_SUPABASE_URL);
export const SUPABASE_ANON_KEY = clean(env.VITE_SUPABASE_ANON_KEY);
export const GOOGLE_MAPS_API_KEY = clean(env.VITE_GOOGLE_MAPS_API_KEY);
export const GOOGLE_MAPS_MAP_ID = clean(env.VITE_GOOGLE_MAPS_MAP_ID) || 'DEMO_MAP_ID';

export const hasSupabase = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
export const hasGoogle = Boolean(GOOGLE_MAPS_API_KEY);

/** 'supabase' when a project is configured, otherwise the local browser fallback. */
export const mode = hasSupabase ? 'supabase' : 'local';
export const isLocalMode = mode === 'local';
