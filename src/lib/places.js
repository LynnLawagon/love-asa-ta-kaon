import { haversineKm } from './geo';

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

const NOMINATIM_ENDPOINT = 'https://nominatim.openstreetmap.org/search';

export class PlacesError extends Error {
  constructor(code, message, detail = '') {
    super(message);
    this.name = 'PlacesError';
    this.code = code;
    this.detail = detail;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let lastNominatimRequest = 0;
const overpassCache = new Map();
const nominatimCache = new Map();
const CACHE_TTL_MS = 5 * 60 * 1000;

function hasToken(value, pattern) {
  return pattern.test(String(value || ''));
}

function getCuisineTokens(tags = {}) {
  return String(tags.cuisine || '')
    .toLowerCase()
    .split(/[;,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function classifyEstablishment(tags = {}) {
  const amenity = (tags.amenity || '').toLowerCase();
  const shop = (tags.shop || '').toLowerCase();
  const cuisines = getCuisineTokens(tags);
  const name = tags.name || '';

  if (shop === 'tea' || cuisines.includes('bubble_tea') || hasToken(name, /\b(milk\s*tea|boba|bubble\s*tea)\b/i)) {
    return 'Milk Tea';
  }
  if (shop === 'bakery' || amenity === 'bakery') {
    return 'Bakery';
  }
  if (
    amenity === 'ice_cream' ||
    shop === 'confectionery' ||
    shop === 'pastry' ||
    shop === 'chocolate' ||
    cuisines.some((c) => ['ice_cream', 'dessert', 'pastry', 'cake', 'donut', 'gelato'].includes(c))
  ) {
    return 'Dessert Shop';
  }
  if (amenity === 'cafe' || shop === 'coffee' || cuisines.includes('coffee_shop')) {
    return 'Café';
  }
  if (amenity === 'fast_food') {
    return 'Fast Food';
  }
  if (amenity === 'food_court') {
    return 'Food Court';
  }
  if (amenity === 'restaurant') {
    return 'Restaurant';
  }
  return null;
}

export function matchesCategory(tags = {}, categoryId = 'all') {
  if (!categoryId || categoryId === 'all') return true;

  const amenity = (tags.amenity || '').toLowerCase();
  const shop = (tags.shop || '').toLowerCase();
  const cuisines = getCuisineTokens(tags);
  const name = tags.name || '';

  switch (categoryId) {
    case 'restaurant':
      return amenity === 'restaurant';
    case 'fast_food':
      return amenity === 'fast_food' || amenity === 'food_court';
    case 'cafe':
      return amenity === 'cafe' || shop === 'coffee' || cuisines.includes('coffee_shop');
    case 'bakery':
      return shop === 'bakery' || amenity === 'bakery';
    case 'milk_tea':
      return (
        shop === 'tea' ||
        cuisines.includes('bubble_tea') ||
        hasToken(name, /\b(milk\s*tea|boba|bubble\s*tea)\b/i)
      );
    case 'dessert':
      return (
        amenity === 'ice_cream' ||
        shop === 'confectionery' ||
        shop === 'pastry' ||
        shop === 'chocolate' ||
        cuisines.some((c) => ['ice_cream', 'dessert', 'pastry', 'cake', 'donut', 'gelato'].includes(c))
      );
    case 'pizza':
      return cuisines.includes('pizza') || hasToken(name, /\bpizza\b/i);
    case 'burgers':
      return cuisines.includes('burger') || hasToken(name, /\bburger\b/i);
    case 'filipino':
      return cuisines.includes('filipino');
    case 'japanese':
      return cuisines.some((c) => ['japanese', 'sushi', 'ramen', 'udon', 'takoyaki'].includes(c));
    case 'korean':
      return cuisines.some((c) => ['korean', 'korean_bbq', 'samgyeopsal'].includes(c)) || hasToken(name, /\bsamgyup/i);
    case 'chinese':
      return cuisines.some((c) => ['chinese', 'dim_sum', 'dimsum', 'cantonese'].includes(c));
    case 'seafood':
      return cuisines.includes('seafood');
    default:
      return true;
  }
}

function buildAddress(tags = {}) {
  if (tags['addr:full']) return tags['addr:full'];
  const streetLine = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ');
  const parts = [
    streetLine,
    tags['addr:suburb'] || tags['addr:barangay'] || tags['addr:neighbourhood'],
    tags['addr:city'] || tags['addr:town'] || tags['addr:municipality'],
    tags['addr:province'] || tags['addr:state'],
  ].filter(Boolean);
  return parts.length ? parts.join(', ') : null;
}

function extractContact(tags = {}) {
  const phone = tags.phone || tags['contact:phone'] || tags['contact:mobile'] || null;
  const website = tags.website || tags['contact:website'] || tags['contact:facebook'] || null;
  return { phone, website };
}

function normalizeElement(element, origin) {
  const tags = element.tags || {};
  const lat = element.lat ?? element.center?.lat;
  const lng = element.lon ?? element.center?.lon;

  if (!tags.name || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const id = `osm-${element.type}-${element.id}`;
  const distanceKm = haversineKm(origin, { lat, lng });
  const { phone, website } = extractContact(tags);

  return {
    id,
    osmType: element.type,
    osmId: element.id,
    name: tags.name.trim(),
    category: classifyEstablishment(tags),
    cuisines: getCuisineTokens(tags),
    address: buildAddress(tags),
    openingHours: tags.opening_hours || null,
    phone,
    website,
    lat,
    lng,
    distanceKm,
    osmUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`,
    osmTags: tags,
  };
}

function buildOverpassQuery(center, radiusMeters) {
  const lat = Number(center.lat).toFixed(6);
  const lng = Number(center.lng).toFixed(6);
  const around = `(around:${radiusMeters},${lat},${lng})`;

  return `[out:json][timeout:25];
(
  node${around}[amenity~"^(restaurant|cafe|fast_food|food_court|ice_cream)$"];
  way${around}[amenity~"^(restaurant|cafe|fast_food|food_court|ice_cream)$"];
  relation${around}[amenity~"^(restaurant|cafe|fast_food|food_court|ice_cream)$"];
  node${around}[shop~"^(bakery|confectionery|pastry|coffee|tea)$"];
  way${around}[shop~"^(bakery|confectionery|pastry|coffee|tea)$"];
  relation${around}[shop~"^(bakery|confectionery|pastry|coffee|tea)$"];
);
out center tags;`;
}

async function fetchOverpassWithFallback(query, signal) {
  let lastError = null;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 22000);
    const abortHandler = () => controller.abort();
    signal?.addEventListener('abort', abortHandler);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Overpass server responded with HTTP ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      if (signal?.aborted) throw error;
      lastError = error;
    } finally {
      clearTimeout(timeoutId);
      signal?.removeEventListener('abort', abortHandler);
    }
  }

  throw new PlacesError(
    'overpass-unavailable',
    'OpenStreetMap servers are temporarily busy or unreachable. Please try again in a few seconds.',
    lastError?.message || ''
  );
}

export async function searchNearbyEstablishments({ location, distanceKm = 5, category = 'all', signal }) {
  if (!location || !Number.isFinite(Number(location.lat)) || !Number.isFinite(Number(location.lng))) {
    throw new PlacesError('no-location', 'Select a location or allow GPS access first.');
  }

  const clampedKm = Math.max(1, Math.min(20, Number(distanceKm) || 5));
  const radiusMeters = Math.round(clampedKm * 1000);
  const cacheKey = `${Number(location.lat).toFixed(4)}:${Number(location.lng).toFixed(4)}:${radiusMeters}`;

  let payload = null;
  const cached = overpassCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    payload = cached.payload;
  } else {
    const query = buildOverpassQuery(location, radiusMeters);
    payload = await fetchOverpassWithFallback(query, signal);
    overpassCache.set(cacheKey, { payload, timestamp: Date.now() });
    if (overpassCache.size > 25) {
      overpassCache.delete(overpassCache.keys().next().value);
    }
  }

  const deduped = new Map();
  for (const element of payload.elements || []) {
    const normalized = normalizeElement(element, location);
    if (!normalized) continue;
    if (normalized.distanceKm == null || normalized.distanceKm > clampedKm) continue;
    if (!deduped.has(normalized.id)) {
      deduped.set(normalized.id, normalized);
    }
  }

  const filtered = [...deduped.values()].filter((place) => matchesCategory(place.osmTags, category));
  filtered.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));

  return filtered;
}

export async function searchLocations(query) {
  const trimmed = String(query || '').trim();
  if (!trimmed) {
    throw new PlacesError('empty-query', 'Enter a city, municipality, barangay, street, or landmark.');
  }

  const cacheKey = trimmed.toLowerCase();
  const cached = nominatimCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.results;
  }

  const waitMs = Math.max(0, 1100 - (Date.now() - lastNominatimRequest));
  if (waitMs > 0) await sleep(waitMs);
  lastNominatimRequest = Date.now();

  const headers = { Accept: 'application/json' };

  // Prioritize Philippine locations first, then fall back to worldwide search
  const phUrl = `${NOMINATIM_ENDPOINT}?format=jsonv2&addressdetails=1&limit=6&countrycodes=ph&q=${encodeURIComponent(trimmed)}`;
  let response;
  try {
    response = await fetch(phUrl, { headers });
  } catch (error) {
    throw new PlacesError('network', 'Unable to reach the location search service. Check your connection.', error.message);
  }

  if (!response.ok) {
    throw new PlacesError('nominatim-error', `Location search failed (HTTP ${response.status}).`);
  }

  let rawResults = await response.json();

  if (!rawResults.length) {
    await sleep(1100);
    lastNominatimRequest = Date.now();
    const globalUrl = `${NOMINATIM_ENDPOINT}?format=jsonv2&addressdetails=1&limit=6&q=${encodeURIComponent(trimmed)}`;
    try {
      const globalResponse = await fetch(globalUrl, { headers });
      if (globalResponse.ok) {
        rawResults = await globalResponse.json();
      }
    } catch {
      // Ignore fallback network error if PH query succeeded with 0 results
    }
  }

  if (!rawResults.length) {
    throw new PlacesError('not-found', `No locations found matching "${trimmed}". Try a nearby city, barangay, or landmark.`);
  }

  const results = rawResults
    .map((item) => ({
      id: `${item.osm_type}-${item.osm_id}`,
      lat: Number(item.lat),
      lng: Number(item.lon),
      label: item.name || item.display_name.split(',')[0],
      fullLabel: item.display_name,
      type: item.type || item.class || 'place',
      source: 'search',
    }))
    .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng));

  nominatimCache.set(cacheKey, { results, timestamp: Date.now() });
  return results;
}