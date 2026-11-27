import { haversineKm } from './geo';

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

const NOMINATIM_ENDPOINT = 'https://nominatim.openstreetmap.org/search';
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

// Query nodes and ways in the selected radius; public Overpass servers may need extra time in dense cities.
function buildOverpassQuery(center, radiusMeters) {
  const lat = Number(center.lat).toFixed(5);
  const lng = Number(center.lng).toFixed(5);
  const around = `(around:${radiusMeters},${lat},${lng})`;

  return `[out:json][timeout:25];
(
  node${around}[amenity~"^(restaurant|cafe|fast_food|food_court|ice_cream)$"][name];
  way${around}[amenity~"^(restaurant|cafe|fast_food|food_court|ice_cream)$"][name];
  node${around}[shop~"^(bakery|confectionery|pastry|coffee|tea)$"][name];
  way${around}[shop~"^(bakery|confectionery|pastry|coffee|tea)$"][name];
);
out center tags;`;
}

async function queryEndpoint(endpoint, query, parentSignal, timeoutMs = 28000) {
  if (parentSignal?.aborted) {
    throw new DOMException('Search cancelled', 'AbortError');
  }

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onParentAbort = () => controller.abort();
  parentSignal?.addEventListener('abort', onParentAbort, { once: true });

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} from ${new URL(endpoint).host}`);
    }

    const data = await response.json();
    if (!Array.isArray(data?.elements)) {
      throw new Error('Invalid Overpass response');
    }
    return data;
  } catch (error) {
    if (parentSignal?.aborted) {
      throw new DOMException('Search cancelled', 'AbortError');
    }
    if (timedOut || error?.name === 'AbortError') {
      throw new Error(`Request timed out at ${new URL(endpoint).host}`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
    parentSignal?.removeEventListener('abort', onParentAbort);
  }
}

// Try public Overpass instances one at a time. Racing all mirrors at once can
// overload public services and makes browser cancellation errors hard to diagnose.
async function fetchOverpassFast(query, signal) {
  if (signal?.aborted) {
    throw new DOMException('Search cancelled', 'AbortError');
  }

  const failures = [];
  for (const endpoint of OVERPASS_ENDPOINTS) {
    if (signal?.aborted) {
      throw new DOMException('Search cancelled', 'AbortError');
    }
    try {
      return await queryEndpoint(endpoint, query, signal, 28000);
    } catch (error) {
      if (signal?.aborted || error?.name === 'AbortError') throw error;
      failures.push(error?.message || 'Unknown service error');
    }
  }

  throw new PlacesError(
    'overpass-unavailable',
    'Restaurant data services are temporarily unavailable or taking too long. Please try again in a moment.',
    failures.join(' | ')
  );
}

function getAreaCacheKey(location, radiusKm) {
  return `${Number(location.lat).toFixed(3)}:${Number(location.lng).toFixed(3)}:${radiusKm}`;
}

export function getCachedAreaPlaces(location, distanceKm = 5) {
  if (!location || !Number.isFinite(Number(location.lat)) || !Number.isFinite(Number(location.lng))) {
    return null;
  }
  const fetchRadiusKm = Math.max(5, Math.min(20, Number(distanceKm) || 5));
  const key = getAreaCacheKey(location, fetchRadiusKm);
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

export async function fetchAreaEstablishments(location, distanceKm = 5, signal) {
  if (!location || !Number.isFinite(Number(location.lat)) || !Number.isFinite(Number(location.lng))) {
    throw new PlacesError('no-location', 'Select a location or allow GPS access first.');
  }

  // Fetch up to 10 km by default (or 20 km if selected) so dense urban queries don't time out
  const fetchRadiusKm = Number(distanceKm) > 10 ? 20 : 10;
  const cachedPlaces = getCachedAreaPlaces(location, fetchRadiusKm);
  if (cachedPlaces) return cachedPlaces;

  const query = buildOverpassQuery(location, fetchRadiusKm * 1000);
  const payload = await fetchOverpassFast(query, signal);

  const deduped = new Map();
  for (const element of payload.elements || []) {
    const normalized = normalizeElement(element, location);
    if (!normalized) continue;
    if (!deduped.has(normalized.id)) {
      deduped.set(normalized.id, normalized);
    }
  }

  const allPlaces = [...deduped.values()].sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
  const key = getAreaCacheKey(location, fetchRadiusKm);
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