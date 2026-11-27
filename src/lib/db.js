import { isLocalMode } from './config';
import * as local from './localBackend';
import * as supabase from './supabaseBackend';

/**
 * Single data interface used by every screen.
 * Supabase when configured; otherwise the local browser fallback (labelled in the UI).
 */
export const db = isLocalMode ? local : supabase;
export const dataMode = isLocalMode ? 'local' : 'supabase';
export { isLocalMode };
