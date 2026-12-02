import { bboxContains, bboxKey, haversineKm, isValidCoord } from './geo';

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

const NOMINATIM_ENDPOINT = 'https://nominatim.openstreetmap.org/search';
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 24;
// Per-mirror client timeout. Three mirrors in a row must not leave people waiting over a minute.
const REQUEST_TIMEOUT_MS = 15000;
// Margin added to radius fetches so small GPS/search offsets inside one cache cell never clip the edge.
const RADIUS_MARGIN_M = 150;
const DUPLICATE_DISTANCE_KM = 0.03;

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

/*
 * OSM mappers rarely add a `cuisine` tag to chains and neighbourhood eateries, so category filters that rely on it
 * alone return almost nothing in places like Davao. These patterns match the venue name or `brand` tag as well.
 */
const BRAND_PATTERNS = {
  milk_tea:
    /\b(milk\s*tea|boba|bubble\s*tea|gong\s*cha|chatime|coco\s*(fresh\s*tea|milk\s*tea)|tiger\s*sugar|serenitea|happy\s*lemon|macao\s*imperial|infinitea|dakasi|yi\s*fang)\b/i,
  pizza: /\b(pizza|shakey'?s|greenwich|yellow\s*cab|domino'?s|papa\s*john'?s|sbarro)\b/i,
  burgers: /\b(burger|mcdonald'?s|mcdo|burger\s*king|wendy'?s|carl'?s\s*jr|angel'?s\s*burger|army\s*navy)\b/i,
  filipino:
    /\b(jollibee|mang\s*inasal|chowking|max'?s|goldilocks|red\s*ribbon|andok'?s|lechon|inasal|carinderia|turo[-\s]?turo|bulalo|sisig|lutong\s*bahay|tapsilog|tapsi|silogan|pares|batchoy|kinilaw|halo[-\s]?halo|pinoy|filipino|kainan)\b/i,
  korean: /\b(samgyup|samgyeop|korean|k-?bbq)\b/i,
};

/** Name plus brand tags: what a person would recognise the venue by. */
function displayNames(tags = {}) {
  return [tags.name, tags.brand, tags['brand:en'], tags.operator].filter(Boolean).join(' ');
}

function nameMatches(tags, key) {
  return BRAND_PATTERNS[key].test(displayNames(tags));
}

function isMilkTea(tags = {}) {
  return (
    (tags.shop || '').toLowerCase() === 'tea' ||
    getCuisineTokens(tags).includes('bubble_tea') ||
    nameMatches(tags, 'milk_tea')
  );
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

  if (isMilkTea(tags)) {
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
      return isMilkTea(tags);
    case 'dessert':
      return (
        amenity === 'ice_cream' ||
        shop === 'confectionery' ||
        shop === 'pastry' ||
        shop === 'chocolate' ||
        cuisines.some((c) => ['ice_cream', 'dessert', 'pastry', 'cake', 'donut', 'gelato'].includes(c))
      );
    case 'pizza':
      return cuisines.includes('pizza') || nameMatches(tags, 'pizza');
    case 'burgers':
      return cuisines.includes('burger') || nameMatches(tags, 'burgers');
    case 'filipino':
      return cuisines.includes('filipino') || nameMatches(tags, 'filipino');
    case 'japanese':
      return cuisines.some((c) => ['japanese', 'sushi', 'ramen', 'udon', 'takoyaki'].includes(c));
    case 'korean':
      return cuisines.some((c) => ['korean', 'korean_bbq', 'samgyeopsal'].includes(c)) || nameMatches(tags, 'korean');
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

/** Only http(s) URLs are ever linked; anything else in an OSM tag is ignored. */
function safeWebUrl(value) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(candidate);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function extractContact(tags = {}) {
  const phone = tags.phone || tags['contact:phone'] || tags['contact:mobile'] || null;
  const website = safeWebUrl(tags.website || tags['contact:website'] || tags.url);
  const facebook = safeWebUrl(tags['contact:facebook']);
  return { phone: phone ? String(phone).trim() : null, website, facebook };
}

// OSM has no standard price tag for restaurants; these are the ones mappers actually use.
const PRICE_TAGS = ['price_range', 'price:range', 'price', 'charge'];

function extractPrice(tags = {}) {
  for (const key of PRICE_TAGS) {
    if (tags[key]) return String(tags[key]).trim();
  }
  return null;
}

function extractDescription(tags = {}) {
  const text = tags['description:en'] || tags.description || null;
  return text ? String(text).trim() : null;
}

export function normalizeElement(element) {
  const tags = element.tags || {};
  const lat = element.lat ?? element.center?.lat;
  const lng = element.lon ?? element.center?.lon;

  if (!tags.name || !isValidCoord(lat, lng)) return null;

  const { phone, website, facebook } = extractContact(tags);

  return {
    id: `osm-${element.type}-${element.id}`,
    osmType: element.type,
    osmId: element.id,
    name: String(tags.name).trim(),
    category: classifyEstablishment(tags),
    cuisines: getCuisineTokens(tags),
    address: buildAddress(tags),
    openingHours: tags.opening_hours ? String(tags.opening_hours).trim() : null,
    phone,
    website,
    facebook,
    price: extractPrice(tags),
    description: extractDescription(tags),
    lat,
    lng,
    osmUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`,
    osmTags: tags,
  };
}

/** Remove repeated OSM ids and the same venue mapped twice (e.g. a node inside its own building way). */
export function dedupePlaces(elements) {
  const byId = new Map();
  for (const place of elements) {
    if (place && !byId.has(place.id)) byId.set(place.id, place);
  }

  const kept = [];
  const byName = new Map();
  for (const place of byId.values()) {
    const key = `${place.name.toLowerCase().replace(/\s+/g, ' ')}|${place.category || ''}`;
    const group = byName.get(key) || [];
    const twinIndex = group.findIndex((other) => haversineKm(other, place) < DUPLICATE_DISTANCE_KM);
    if (twinIndex === -1) {
      group.push(place);
      byName.set(key, group);
      kept.push(place);
    } else {
      const twin = group[twinIndex];
      if (Object.keys(place.osmTags).length > Object.keys(twin.osmTags).length) {
        group[twinIndex] = place;
        kept[kept.indexOf(twin)] = place;
      }
    }
  }
  return kept;
}

/* ---------- Search areas ----------
 * An "area" is either
 *   { type: 'radius', center: {lat, lng}, radiusKm }
 *   { type: 'bbox', bbox: {south, west, north, east} }
 */

function radiusBucketKm(radiusKm) {
  const km = Number(radiusKm) || 5;
  return km <= 5 ? 5 : km <= 10 ? 10 : 20;
}

const roundCell = (n) => Number(n).toFixed(3);

function expandBbox(bbox) {
  return {
    south: Math.floor(bbox.south * 1000) / 1000,
    west: Math.floor(bbox.west * 1000) / 1000,
    north: Math.ceil(bbox.north * 1000) / 1000,
    east: Math.ceil(bbox.east * 1000) / 1000,
  };
}

function radiusKey(center, bucketKm) {
  return `r:${roundCell(center.lat)}:${roundCell(center.lng)}:${bucketKm}`;
}

/** Cache key of the Overpass request that satisfies an area (several radii share one request). */
export function getFetchKey(area) {
  if (!area) return '';
  if (area.type === 'radius') return radiusKey(area.center, radiusBucketKm(area.radiusKm));
  return `b:${bboxKey(expandBbox(area.bbox))}`;
}

function buildOverpassQuery(area) {
  let scope;
  if (area.type === 'radius') {
    const meters = radiusBucketKm(area.radiusKm) * 1000 + RADIUS_MARGIN_M;
    scope = `(around:${meters},${Number(area.center.lat).toFixed(5)},${Number(area.center.lng).toFixed(5)})`;
  } else {
    const b = expandBbox(area.bbox);
    scope = `(${b.south.toFixed(5)},${b.west.toFixed(5)},${b.north.toFixed(5)},${b.east.toFixed(5)})`;
  }

  return `[out:json][timeout:20];
(
  node${scope}[amenity~"^(restaurant|cafe|fast_food|food_court|ice_cream)$"][name];
  way${scope}[amenity~"^(restaurant|cafe|fast_food|food_court|ice_cream)$"][name];
  node${scope}[shop~"^(bakery|confectionery|pastry|coffee|tea)$"][name];
  way${scope}[shop~"^(bakery|confectionery|pastry|coffee|tea)$"][name];
);
out center tags;`;
}

async function queryEndpoint(endpoint, query, parentSignal, timeoutMs = REQUEST_TIMEOUT_MS) {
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
      throw new Error(`Invalid Overpass response from ${new URL(endpoint).host}`);
    }
    // Overpass reports a server-side timeout/out-of-memory as a "remark" with partial or no data.
    if (data.remark && /timed out|out of memory|runtime error/i.test(data.remark)) {
      throw new Error(`Overpass query did not complete at ${new URL(endpoint).host}`);
    }
    return data;
  } catch (error) {
    if (parentSignal?.aborted) {
      throw new DOMException('Search cancelled', 'AbortError');
    }
    if (timedOut || error?.name === 'AbortError') {
      throw new Error(`Request timed out at ${new URL(endpoint).host}`, { cause: error });
    }
    throw error;
  } finally {
    clearTimeout(timer);
    parentSignal?.removeEventListener('abort', onParentAbort);
  }
}

// Try public Overpass instances one at a time. Racing all mirrors at once can
// overload public services and makes browser cancellation errors hard to diagnose.
async function fetchOverpassSequential(query, signal) {
  const failures = [];
  for (const endpoint of OVERPASS_ENDPOINTS) {
    if (signal?.aborted) {
      throw new DOMException('Search cancelled', 'AbortError');
    }
    try {
      return await queryEndpoint(endpoint, query, signal);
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

/*
 * Results are also kept in sessionStorage so a page refresh (or accidental reload on mobile) does not hit the public
 * Overpass servers again within the cache window. Storage can be unavailable or full; every access is guarded.
 */
const STORAGE_PREFIX = 'lat:area:v1:';

function readStored(key) {
  try {
    const raw = sessionStorage.getItem(STORAGE_PREFIX + key);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    if (!entry || !Array.isArray(entry.places) || Date.now() - entry.timestamp >= CACHE_TTL_MS) {
      sessionStorage.removeItem(STORAGE_PREFIX + key);
      return null;
    }
    return entry;
  } catch {
    return null;
  }
}

function writeStored(key, entry) {
  try {
    sessionStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(entry));
  } catch {
    // Quota exceeded: drop our older entries and try once more, then give up silently.
    try {
      for (let i = sessionStorage.length - 1; i >= 0; i -= 1) {
        const k = sessionStorage.key(i);
        if (k && k.startsWith(STORAGE_PREFIX)) sessionStorage.removeItem(k);
      }
      sessionStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(entry));
    } catch {
      /* storage unavailable */
    }
  }
}

function lookupCache(key) {
  const memory = areaCache.get(key);
  if (memory && Date.now() - memory.timestamp < CACHE_TTL_MS) return memory.places;
  const stored = readStored(key);
  if (stored) {
    areaCache.set(key, stored);
    return stored.places;
  }
  return null;
}

/** Cached raw establishments for an area, or null. Larger radius buckets at the same cell also qualify. */
export function getCachedPlaces(area) {
  if (!area) return null;
  const keys =
    area.type === 'radius'
      ? [5, 10, 20].filter((km) => km >= radiusBucketKm(area.radiusKm)).map((km) => radiusKey(area.center, km))
      : [getFetchKey(area)];

  for (const key of keys) {
    const cached = lookupCache(key);
    if (cached) return cached;
  }
  return null;
}

export function clearPlacesCache() {
  areaCache.clear();
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i -= 1) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith(STORAGE_PREFIX)) sessionStorage.removeItem(k);
    }
  } catch {
    /* storage unavailable */
  }
}

function storeInCache(key, places) {
  const entry = { places, timestamp: Date.now() };
  areaCache.set(key, entry);
  writeStored(key, entry);
  while (areaCache.size > CACHE_MAX_ENTRIES) {
    areaCache.delete(areaCache.keys().next().value);
  }
}

/** Fetch raw (unfiltered, de-duplicated) establishments for an area from Overpass. */
export async function fetchEstablishments(area, signal, force = false) {
  if (!area) throw new PlacesError('no-area', 'Choose a location or draw a search area first.');
  if (area.type === 'radius' && !isValidCoord(Number(area.center?.lat), Number(area.center?.lng))) {
    throw new PlacesError('no-location', 'Select a location or allow GPS access first.');
  }

  const cached = force ? null : getCachedPlaces(area);
  if (cached) return cached;

  const payload = await fetchOverpassSequential(buildOverpassQuery(area), signal);
  const places = dedupePlaces((payload.elements || []).map(normalizeElement));
  storeInCache(getFetchKey(area), places);
  return places;
}

/**
 * Apply the active boundary, category and origin. Distances always come from the
 * selected location; markers and cards both use this exact list.
 */
export function filterPlaces(rawPlaces = [], area, category = 'all', origin = null) {
  if (!area) return [];

  const inBoundary =
    area.type === 'radius'
      ? (p) => p.distanceKm != null && p.distanceKm <= area.radiusKm
      : (p) => bboxContains(area.bbox, p);

  const withDistance = rawPlaces.map((place) => ({
    ...place,
    distanceKm: origin ? haversineKm(origin, place) : null,
  }));

  return withDistance
    .filter(inBoundary)
    .filter((place) => matchesCategory(place.osmTags, category))
    .sort((a, b) => {
      if (a.distanceKm != null && b.distanceKm != null) return a.distanceKm - b.distanceKm;
      return a.name.localeCompare(b.name);
    });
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