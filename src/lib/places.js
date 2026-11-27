import { GOOGLE_MAPS_API_KEY, hasGoogle } from './config';
import { CATEGORIES, CRAVINGS } from './options';
import { haversineKm } from './geo';

const BASE = 'https://places.googleapis.com/v1';

/**
 * Only fields we actually render. priceLevel / priceRange / rating / opening
 * hours are Places API (New) "Enterprise" fields — see README for billing notes.
 */
const FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.shortFormattedAddress',
  'places.rating',
  'places.userRatingCount',
  'places.priceLevel',
  'places.priceRange',
  'places.location',
  'places.primaryTypeDisplayName',
  'places.types',
  'places.currentOpeningHours.openNow',
  'places.regularOpeningHours.openNow',
  'places.photos.name',
  'places.googleMapsUri',
  'places.businessStatus',
  'nextPageToken',
].join(',');

const AREA_FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.shortFormattedAddress',
  'places.location',
].join(',');

export class PlacesError extends Error {
  constructor(code, message, detail) {
    super(message);
    this.name = 'PlacesError';
    this.code = code;
    this.detail = detail;
  }
}

function money(value) {
  if (!value) return null;
  const units = Number(value.units ?? 0);
  const nanos = Number(value.nanos ?? 0) / 1e9;
  const total = units + nanos;
  return Number.isFinite(total) ? total : null;
}

export function photoUrl(photoName, width = 900) {
  if (!photoName || !hasGoogle) return null;
  return `${BASE}/${photoName}/media?maxWidthPx=${width}&key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}`;
}

export function normalizePlace(raw) {
  if (!raw?.id) return null;
  const photoName = raw.photos?.[0]?.name ?? null;
  return {
    id: raw.id,
    name: raw.displayName?.text ?? 'Unnamed place',
    address: raw.formattedAddress ?? raw.shortFormattedAddress ?? '',
    shortAddress: raw.shortFormattedAddress ?? raw.formattedAddress ?? '',
    rating: typeof raw.rating === 'number' ? raw.rating : null,
    ratingCount: Number.isFinite(raw.userRatingCount) ? raw.userRatingCount : null,
    priceLevel: raw.priceLevel ?? null,
    priceRange: raw.priceRange
      ? {
          start: money(raw.priceRange.startPrice),
          end: money(raw.priceRange.endPrice),
        }
      : null,
    lat: raw.location?.latitude ?? null,
    lng: raw.location?.longitude ?? null,
    category: raw.primaryTypeDisplayName?.text ?? null,
    types: Array.isArray(raw.types) ? raw.types : [],
    openNow: raw.currentOpeningHours?.openNow ?? raw.regularOpeningHours?.openNow ?? null,
    photoName,
    photoUrl: photoName ? photoUrl(photoName) : null,
    mapsUrl: raw.googleMapsUri ?? null,
    businessStatus: raw.businessStatus ?? null,
  };
}

function friendlyError(status, payload) {
  const message = payload?.error?.message || '';
  if (!hasGoogle) {
    return new PlacesError('missing-key', 'No Google Maps API key is configured.');
  }
  if (/referer|referrer|not authorized|API key/i.test(message) || status === 403) {
    return new PlacesError(
      'forbidden',
      'Google rejected this API key for Places API (New). Check the key restrictions and that both "Places API (New)" and "Maps JavaScript API" are enabled.',
      message
    );
  }
  if (/SERVICE_DISABLED|is not enabled|has not been used/i.test(message)) {
    return new PlacesError(
      'api-disabled',
      'Places API (New) is not enabled for this Google Cloud project. Enable it, then try again.',
      message
    );
  }
  if (status === 429) {
    return new PlacesError('rate-limited', 'Google is rate limiting requests right now. Please wait a moment and retry.', message);
  }
  if (status === 400) {
    return new PlacesError('bad-request', message || 'Google rejected the search request.', message);
  }
  return new PlacesError('places-error', message || `Google Places returned an error (${status}).`, message);
}

async function callPlaces(path, body, fieldMask) {
  if (!hasGoogle) {
    throw new PlacesError('missing-key', 'No Google Maps API key is configured.');
  }
  let response;
  try {
    response = await fetch(`${BASE}/${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': GOOGLE_MAPS_API_KEY,
        'X-Goog-FieldMask': fieldMask,
      },
      body: JSON.stringify(body),
    });
  } catch (error) {
    throw new PlacesError(
      'network',
      'Could not reach Google Places. Check your internet connection, then retry.',
      error.message
    );
  }

  if (!response.ok) {
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    throw friendlyError(response.status, payload);
  }

  return response.json();
}

function buildSearchRequest(filters, location, pageToken) {
  const radius = Math.min(50000, Math.max(500, Math.round((filters.distanceKm || 5) * 1000)));
  const center = { latitude: location.lat, longitude: location.lng };
  const category = CATEGORIES.find((c) => c.id === filters.category) || CATEGORIES[0];
  const craving = CRAVINGS.find((c) => c.id === filters.craving) || CRAVINGS[0];
  const textQuery = [craving.query, category.query].filter(Boolean).join(' ').trim();

  const common = {
    languageCode: 'en',
    regionCode: 'PH',
    maxResultCount: 20,
  };

  if (textQuery) {
    return {
      kind: 'text',
      body: {
        ...common,
        textQuery,
        locationBias: { circle: { center, radius } },
        rankPreference: 'RELEVANCE',
        // Nearby Search (New) has no pageToken; Text Search does.
        ...(pageToken ? { pageToken } : {}),
      },
    };
  }

  return {
    kind: 'nearby',
    body: {
      ...common,
      includedTypes: category.types,
      locationRestriction: { circle: { center, radius } },
      rankPreference: 'POPULARITY',
    },
  };
}

/**
 * Searches real establishments near `location`.
 * Returns normalized places, already trimmed to the requested radius.
 */
export async function searchPlaces({ filters, location, pageToken }) {
  if (!location?.lat || !location?.lng) {
    throw new PlacesError('no-location', 'Set a location before searching.');
  }

  const { kind, body } = buildSearchRequest(filters, location, pageToken);
  const payload = await callPlaces(
    kind === 'text' ? 'places:searchText' : 'places:searchNearby',
    body,
    FIELD_MASK
  );

  const radiusKm = (filters.distanceKm || 5) * 1;
  const seen = new Set();
  const places = [];
  for (const raw of payload.places || []) {
    const place = normalizePlace(raw);
    if (!place) continue;
    if (seen.has(place.id)) continue;
    if (place.businessStatus && place.businessStatus !== 'OPERATIONAL') continue;
    if (place.lat == null || place.lng == null) continue;
    const distance = haversineKm(location, { lat: place.lat, lng: place.lng });
    if (distance == null || distance > radiusKm + 0.35) continue;
    seen.add(place.id);
    places.push({ ...place, distanceKm: distance });
  }

  places.sort((a, b) => a.distanceKm - b.distanceKm);

  return { places, nextPageToken: payload.nextPageToken || null };
}

/**
 * Resolves a typed area ("Cebu City", "IT Park") to coordinates using the same
 * Places API. Biased to the Philippines, not restricted to it.
 */
export async function resolveArea(query) {
  const text = String(query || '').trim();
  if (!text) throw new PlacesError('bad-request', 'Type an area or landmark to search.');

  const payload = await callPlaces(
    'places:searchText',
    {
      textQuery: text,
      maxResultCount: 5,
      languageCode: 'en',
      regionCode: 'PH',
      locationBias: {
        rectangle: {
          low: { latitude: 4.5, longitude: 116.0 },
          high: { latitude: 21.5, longitude: 127.0 },
        },
      },
    },
    AREA_FIELD_MASK
  );

  const first = (payload.places || []).find((p) => p.location?.latitude != null);
  if (!first) {
    throw new PlacesError('not-found', `We couldn't find "${text}" on Google Maps. Try a city or landmark.`);
  }

  return {
    lat: first.location.latitude,
    lng: first.location.longitude,
    label: first.shortFormattedAddress || first.formattedAddress || first.displayName?.text || text,
    source: 'search',
  };
}

/** Converts a Google Places place into the snapshot shape we persist. */
export function toPlaceSnapshot(place) {
  if (!place) return null;
  return {
    placeId: place.id || place.placeId,
    name: place.name,
    address: place.address || '',
    rating: place.rating ?? null,
    priceLevel: place.priceLevel ?? null,
    priceLabel: place.priceLabel ?? null,
    category: place.category ?? null,
    lat: place.lat ?? null,
    lng: place.lng ?? null,
    photoUrl: place.photoUrl ?? null,
    mapsUrl: place.mapsUrl ?? null,
  };
}
