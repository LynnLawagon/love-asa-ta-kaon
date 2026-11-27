import { useCallback, useEffect, useRef, useState } from 'react';
import { hasGoogle } from './config';
import { searchPlaces } from './places';

function dedupe(places) {
  const seen = new Set();
  return places.filter((place) => {
    if (seen.has(place.id)) return false;
    seen.add(place.id);
    return true;
  });
}

/**
 * Runs a live Google Places search for the current filters and location.
 * Debounced, cancellable (via request id) and paginated with Google's pageToken.
 */
export function usePlaceSearch(filters, location) {
  const [places, setPlaces] = useState([]);
  const [nextPageToken, setNextPageToken] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);

  const requestRef = useRef(0);
  const filtersRef = useRef(filters);
  const locationRef = useRef(location);
  filtersRef.current = filters;
  locationRef.current = location;

  const filterKey = `${filters.craving}|${filters.category}|${filters.budget}|${filters.distanceKm}`;
  const locationKey = location ? `${Number(location.lat).toFixed(4)},${Number(location.lng).toFixed(4)}` : '';

  const run = useCallback(
    async (pageToken) => {
      const currentLocation = locationRef.current;
      if (!hasGoogle || !currentLocation) {
        setPlaces([]);
        setNextPageToken(null);
        setError(null);
        setLoading(false);
        setLoadingMore(false);
        return;
      }

      const requestId = requestRef.current + 1;
      requestRef.current = requestId;
      setError(null);
      if (pageToken) setLoadingMore(true);
      else {
        setLoading(true);
        setPlaces([]);
      }

      try {
        const result = await searchPlaces({ filters: filtersRef.current, location: currentLocation, pageToken });
        if (requestId !== requestRef.current) return;
        setPlaces((previous) => (pageToken ? dedupe([...previous, ...result.places]) : result.places));
        setNextPageToken(result.nextPageToken || null);
      } catch (err) {
        if (requestId !== requestRef.current) return;
        if (!pageToken) setPlaces([]);
        setNextPageToken(null);
        setError(err);
      } finally {
        if (requestId === requestRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    // Recreate when the query inputs change so the effect below re-runs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filterKey, locationKey]
  );

  useEffect(() => {
    if (!hasGoogle || !location) {
      setPlaces([]);
      setNextPageToken(null);
      setError(null);
      return undefined;
    }
    const timer = setTimeout(() => run(null), 350);
    return () => clearTimeout(timer);
  }, [run, locationKey, hasGoogle, Boolean(location)]);

  const loadMore = useCallback(() => {
    if (nextPageToken && !loadingMore && !loading) run(nextPageToken);
  }, [nextPageToken, loadingMore, loading, run]);

  const reload = useCallback(() => run(null), [run]);

  return {
    places,
    loading,
    loadingMore,
    error,
    hasMore: Boolean(nextPageToken),
    loadMore,
    reload,
  };
}
