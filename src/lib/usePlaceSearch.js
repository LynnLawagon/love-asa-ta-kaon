import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchEstablishments, filterPlaces, getCachedPlaces, getFetchKey } from './places';

const SEARCH_DEBOUNCE_MS = 350;

/**
 * @param {object|null} area   { type:'radius', center, radiusKm } | { type:'bbox', bbox } | null
 * @param {object|null} origin selected location (distances and routes start here)
 * @param {string} category
 */
export function usePlaceSearch(area, origin, category) {
  const [rawPlaces, setRawPlaces] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);

  // Several radii share one Overpass request, so only the fetch key (not the radius) triggers a request.
  const fetchKey = getFetchKey(area);
  const areaRef = useRef(area);
  const forceRefreshRef = useRef(false);
  areaRef.current = area;

  useEffect(() => {
    const currentArea = areaRef.current;
    if (!currentArea) {
      setRawPlaces([]);
      setError(null);
      setLoading(false);
      return undefined;
    }

    const forceRefresh = forceRefreshRef.current;
    forceRefreshRef.current = false;

    if (!forceRefresh) {
      const cached = getCachedPlaces(currentArea);
      if (cached) {
        setRawPlaces(cached);
        setError(null);
        setLoading(false);
        return undefined;
      }
    }

    // Drop stale results immediately so markers and cards never belong to a different boundary.
    setRawPlaces([]);
    setError(null);
    setLoading(true);

    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetchEstablishments(currentArea, controller.signal, forceRefresh)
        .then((results) => {
          if (!controller.signal.aborted) setRawPlaces(results);
        })
        .catch((err) => {
          if (!controller.signal.aborted) {
            setRawPlaces([]);
            setError(err);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [fetchKey, refreshTick]);

  const places = useMemo(
    () => filterPlaces(rawPlaces, area, category, origin),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rawPlaces, fetchKey, area?.radiusKm, area?.bbox, category, origin?.lat, origin?.lng, area?.type]
  );

  const reload = useCallback(() => {
    forceRefreshRef.current = true;
    setRefreshTick((t) => t + 1);
  }, []);

  return { places, totalFound: rawPlaces.length, loading, error, reload };
}
