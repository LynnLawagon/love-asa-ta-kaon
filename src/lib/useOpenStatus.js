import { useEffect, useState } from 'react';
import { getOpenStatus } from './hours';

/** "Open now / Closed now" for a place, or null when it cannot be determined. Resolves asynchronously. */
export function useOpenStatus(place) {
  const [result, setResult] = useState({ key: null, status: null });
  const key = `${place.id}|${place.openingHours || ''}`;

  useEffect(() => {
    if (!place.openingHours) return undefined;
    let cancelled = false;
    getOpenStatus(place.openingHours, place.lat, place.lng).then((status) => {
      if (!cancelled) setResult({ key, status });
    });
    return () => {
      cancelled = true;
    };
  }, [key, place.openingHours, place.lat, place.lng]);

  return result.key === key ? result.status : null;
}
