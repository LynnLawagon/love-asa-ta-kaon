const EARTH_RADIUS_KM = 6371;

const toRad = (deg) => (deg * Math.PI) / 180;

/** Great-circle distance in km between two {lat,lng} points. */
export function haversineKm(a, b) {
  if (!a?.lat || !b?.lat || !a?.lng || !b?.lng) return null;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistance(km) {
  if (km == null || !Number.isFinite(km)) return null;
  if (km < 1) return `${Math.round(km * 1000)} m`;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

/**
 * Typical per-person spend implied by a Google price level. Google does not
 * publish exact menu prices, so these are estimates and are labelled as such
 * everywhere they are shown.
 */
const LEVEL_ESTIMATE = {
  PRICE_LEVEL_INEXPENSIVE: { min: 120, max: 300, mid: 200 },
  PRICE_LEVEL_MODERATE: { min: 300, max: 700, mid: 480 },
  PRICE_LEVEL_EXPENSIVE: { min: 700, max: 1500, mid: 1000 },
  PRICE_LEVEL_VERY_EXPENSIVE: { min: 1500, max: 3000, mid: 2200 },
};

const LEVEL_SYMBOL = {
  PRICE_LEVEL_INEXPENSIVE: '₱',
  PRICE_LEVEL_MODERATE: '₱₱',
  PRICE_LEVEL_EXPENSIVE: '₱₱₱',
  PRICE_LEVEL_VERY_EXPENSIVE: '₱₱₱₱',
};

function moneyUnits(money) {
  if (!money) return null;
  const units = Number(money.units ?? 0);
  const nanos = Number(money.nanos ?? 0) / 1e9;
  const value = units + nanos;
  return Number.isFinite(value) && value > 0 ? value : null;
}

/**
 * Returns the price information we can honestly display for a place:
 * { kind: 'range' | 'level' | 'unknown', min, max, mid, label, symbol, estimated }
 */
export function priceInfo(place) {
  const range = place?.priceRange;
  const start = moneyUnits(range?.startPrice);
  const end = moneyUnits(range?.endPrice);
  if (start || end) {
    const min = start ?? end;
    const max = end ?? start;
    return {
      kind: 'range',
      min,
      max,
      mid: (min + max) / 2,
      label: min === max ? `₱${Math.round(min)} / person` : `₱${Math.round(min)}–₱${Math.round(max)} / person`,
      symbol: LEVEL_SYMBOL[place?.priceLevel] || '₱₱',
      estimated: false,
    };
  }

  const estimate = LEVEL_ESTIMATE[place?.priceLevel];
  if (estimate) {
    return {
      kind: 'level',
      min: estimate.min,
      max: estimate.max,
      mid: estimate.mid,
      label: `about ₱${estimate.min}–₱${estimate.max} / person (estimated from price level)`,
      symbol: LEVEL_SYMBOL[place.priceLevel],
      estimated: true,
    };
  }

  return { kind: 'unknown', min: null, max: null, mid: null, label: 'Price not published', symbol: null, estimated: false };
}

/**
 * true  -> published price data fits the budget
 * false -> published price data does not fit
 * null  -> the place does not publish price data
 */
export function budgetFit(place, budget) {
  if (!budget) return true;
  const info = priceInfo(place);
  if (info.kind === 'unknown') return null;
  return info.min <= budget;
}

export function isPlaceOpen(place) {
  if (typeof place?.openNow === 'boolean') return place.openNow;
  return null;
}

export function priceSymbol(place) {
  return LEVEL_SYMBOL[place?.priceLevel] || null;
}

export function placeCategory(place) {
  if (place?.category) return place.category;
  const type = (place?.types || []).find((t) => t !== 'point_of_interest' && t !== 'establishment');
  if (!type) return 'Food place';
  return type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function directionsUrl(place) {
  if (!place) return '#';
  if (place.mapsUrl) return place.mapsUrl;
  if (place.lat && place.lng) {
    const dest = `${place.lat},${place.lng}`;
    const placeId = place.id || place.placeId;
    const params = new URLSearchParams({ api: '1', destination: dest, travelmode: 'driving' });
    if (placeId && !String(placeId).includes('/')) params.set('destination_place_id', placeId);
    return `https://www.google.com/maps/dir/?${params.toString()}`;
  }
  return '#';
}

export function mapsSearchUrl(name) {
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: name }).toString()}`;
}
