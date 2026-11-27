import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchAreaEstablishments, filterPlaces, getCachedAreaPlaces } from './places';

export function usePlaceSearch(location, filters) {
  const [rawPlaces, setRawPlaces] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const locationKey = location ? `${Number(location.lat).toFixed(4)},${Number(location.lng).toFixed(4)}` : '';
  const abortRef = useRef(null);

  useEffect(() => {
    if (!location) {
      setRawPlaces([]);
      setError(null);
      setLoading(false);
      return undefined;
    }

    const cached = getCachedAreaPlaces(location);
    if (cached && refreshTick === 0) {
      setRawPlaces(cached);
      setError(null);
      setLoading(false);
      return undefined;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    fetchAreaEstablishments(location, controller.signal)
      .then((results) => {
        if (!controller.signal.aborted) {
          setRawPlaces(results);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setRawPlaces([]);
          setError(err);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationKey, refreshTick]);

  const places = useMemo(
    () => filterPlaces(rawPlaces, { distanceKm: filters.distanceKm, category: filters.category }),
    [rawPlaces, filters.distanceKm, filters.category]
  );

  const reload = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  return { places, loading, error, reload };
}