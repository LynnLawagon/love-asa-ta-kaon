import { useCallback, useEffect, useRef, useState } from 'react';
import { searchNearbyEstablishments } from './places';

export function usePlaceSearch(location, filters) {
  const [places, setPlaces] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [refreshCounter, setRefreshCounter] = useState(0);

  const locationKey = location ? `${Number(location.lat).toFixed(5)},${Number(location.lng).toFixed(5)}` : '';
  const abortRef = useRef(null);

  useEffect(() => {
    if (!location) {
      setPlaces([]);
      setError(null);
      setLoading(false);
      return undefined;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    const timer = setTimeout(async () => {
      try {
        const results = await searchNearbyEstablishments({
          location,
          distanceKm: filters.distanceKm,
          category: filters.category,
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setPlaces(results);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setPlaces([]);
          setError(err);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationKey, filters.distanceKm, filters.category, refreshCounter]);

  const reload = useCallback(() => {
    setRefreshCounter((c) => c + 1);
  }, []);

  return { places, loading, error, reload };
}