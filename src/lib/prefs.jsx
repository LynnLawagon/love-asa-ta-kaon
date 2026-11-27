import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_FILTERS } from './options';

const PREF_KEY = 'latk.prefs.v1';
const FiltersContext = createContext(null);

function readPrefs() {
  try {
    const parsed = JSON.parse(localStorage.getItem(PREF_KEY) || 'null');
    const filters = { ...DEFAULT_FILTERS, ...(parsed?.filters || {}) };
    filters.budget = Number(filters.budget) || 0;
    filters.distanceKm = Number(filters.distanceKm) || DEFAULT_FILTERS.distanceKm;
    return { filters, location: parsed?.location || null };
  } catch {
    return { filters: { ...DEFAULT_FILTERS }, location: null };
  }
}

export function PreferencesProvider({ children }) {
  const initial = useMemo(readPrefs, []);
  const [filters, setFilters] = useState(initial.filters);
  const [location, setLocationState] = useState(initial.location);

  useEffect(() => {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify({ filters, location }));
    } catch {
      /* preferences are best-effort */
    }
  }, [filters, location]);

  const setFilter = useCallback((key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters({ ...DEFAULT_FILTERS });
  }, []);

  const setLocation = useCallback((next) => {
    setLocationState(next ? { ...next, savedAt: new Date().toISOString() } : null);
  }, []);

  const value = useMemo(
    () => ({ filters, setFilters, setFilter, resetFilters, location, setLocation }),
    [filters, setFilter, resetFilters, location, setLocation]
  );

  return <FiltersContext.Provider value={value}>{children}</FiltersContext.Provider>;
}

export function useFilters() {
  const context = useContext(FiltersContext);
  if (!context) throw new Error('useFilters must be used inside PreferencesProvider');
  return context;
}
