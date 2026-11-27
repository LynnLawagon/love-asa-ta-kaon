import { haversineKm } from './geo';

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.openstreetmap.ru/api/interpreter',
];

const NOMINATIM_ENDPOINT = 'https://nominatim.openstreetmap.org/search';
const MAX_FETCH_RADIUS_KM = 20;
const CACHE_TTL_MS = 10 * 60 * 1000;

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
const areaCache = new Map();
const nominatimCache = new Map();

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
  const lat = Number(center.lat).toFixed(5);
  const lng = Number(center.lng).toFixed(5);
  const around = `(around:${radiusMeters},${lat},${lng})`;

  return `[out:json][timeout:15];
(
  nwr${around}[amenity~"^(restaurant|cafe|fast_food|food_court|ice_cream)$"];
  nwr${around}[shop~"^(bakery|confectionery|pastry|coffee|tea)$"];
);
out center tags;`;
}

async function fetchSingleEndpoint(endpoint, query, signal, timeoutMs = 8000) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const onParentAbort = () => controller.abort();
  signal?.addEventListener('abort', onParentAbort);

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
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    if (!Array.isArray(data?.elements)) {
      throw new Error('Malformed Overpass response');
    }
    return data;
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onParentAbort);
  }
}

async function fetchOverpassWithFallback(query, signal) {
  let lastError = null;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    try {
      return await fetchSingleEndpoint(endpoint, query, signal, 8000);
    } catch (error) {
      if (signal?.aborted) throw error;
      lastError = error;
    }
  }

  throw new PlacesError(
    'overpass-unavailable',
    'OpenStreetMap servers are temporarily busy. Please try again.',
    lastError?.message || ''
  );
}

function getAreaCacheKey(location) {
  return `${Number(location.lat).toFixed(3)}:${Number(location.lng).toFixed(3)}`;
}

export function getCachedAreaPlaces(location) {
  if (!location || !Number.isFinite(Number(location.lat)) || !Number.isFinite(Number(location.lng))) {
    return null;
  }
  const key = getAreaCacheKey(location);
  const cached = areaCache.get(key);
  if (!cached || Date.now() - cached.timestamp >= CACHE_TTL_MS) {
    return null;
  }
  return cached.places.map((place) => ({
    ...place,
    distanceKm: haversineKm(location, { lat: place.lat, lng: place.lng }),
  }));
}

export function filterPlaces(places = [], { distanceKm = 5, category = 'all' } = {}) {
  const maxKm = Math.max(1, Math.min(20, Number(distanceKm) || 5));
  return places
    .filter((place) => place.distanceKm != null && place.distanceKm <= maxKm)
    .filter((place) => matchesCategory(place.osmTags, category))
    .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
}

export async function fetchAreaEstablishments(location, signal) {
  if (!location || !Number.isFinite(Number(location.lat)) || !Number.isFinite(Number(location.lng))) {
    throw new PlacesError('no-location', 'Select a location or allow GPS access first.');
  }

  const cachedPlaces = getCachedAreaPlaces(location);
  if (cachedPlaces) return cachedPlaces;

  const query = buildOverpassQuery(location, MAX_FETCH_RADIUS_KM * 1000);
  const payload = await fetchOverpassWithFallback(query, signal);

  const deduped = new Map();
  for (const element of payload.elements || []) {
    const normalized = normalizeElement(element, location);
    if (!normalized) continue;
    if (!deduped.has(normalized.id)) {
      deduped.set(normalized.id, normalized);
    }
  }

  const allPlaces = [...deduped.values()].sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
  const key = getAreaCacheKey(location);
  areaCache.set(key, { places: allPlaces, timestamp: Date.now() });
  if (areaCache.size > 20) {
    areaCache.delete(areaCache.keys().next().value);
  }

  return allPlaces;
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

  const waitMs = Math.max(0, 1050 - (Date.now() - lastNominatimRequest));
  if (waitMs > 0) await sleep(waitMs);
  lastNominatimRequest = Date.now();

  const headers = { Accept: 'application/json' };
  const phUrl = `${NOMINATIM_ENDPOINT}?format=jsonv2&addressdetails=1&limit=6&countrycodes=ph&q=${encodeURIComponent(trimmed)}`;

  let response;
  try {
    response = await fetch(phUrl, { headers });
  } catch (error) {
    throw new PlacesError('network', 'Unable to reach the location search service.', error.message);
  }

  if (!response.ok) {
    throw new PlacesError('nominatim-error', `Location search failed (HTTP ${response.status}).`);
  }

  let rawResults = await response.json();

  if (!rawResults.length) {
    await sleep(1050);
    lastNominatimRequest = Date.now();
    const globalUrl = `${NOMINATIM_ENDPOINT}?format=jsonv2&addressdetails=1&limit=6&q=${encodeURIComponent(trimmed)}`;
    try {
      const globalResponse = await fetch(globalUrl, { headers });
      if (globalResponse.ok) {
        rawResults = await globalResponse.json();
      }
    } catch {
      // Ignore fallback error if PH search returned empty
    }
  }

  if (!rawResults.length) {
    throw new PlacesError('not-found', `No locations found matching "${trimmed}".`);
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