import { isValidCoord } from './geo';

/**
 * Route calculation with OSRM.
 *
 * The public router.project-osrm.org demo server only has a car profile (it answers
 * "walking" requests with a driving route), so it is used ONLY as a driving fallback.
 * Walking routes come exclusively from the FOSSGIS foot-profile OSRM server; if that
 * server fails the user gets an error, never a driving route labelled as walking.
 */
const PROFILE_ENDPOINTS = {
  driving: [
    'https://routing.openstreetmap.de/routed-car/route/v1/driving',
    'https://router.project-osrm.org/route/v1/driving',
  ],
  walking: ['https://routing.openstreetmap.de/routed-foot/route/v1/foot'],
};

const REQUEST_TIMEOUT_MS = 15000;
const MIN_REQUEST_GAP_MS = 1100; // OSRM public servers: max ~1 request per second
const CACHE_TTL_MS = 10 * 60 * 1000;

const routeCache = new Map();
let lastRequestAt = 0;

export class RoutingError extends Error {
  constructor(code, message, detail = '') {
    super(message);
    this.name = 'RoutingError';
    this.code = code;
    this.detail = detail;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function abortError() {
  return new DOMException('Route request cancelled', 'AbortError');
}

async function waitForTurn(signal) {
  const wait = Math.max(0, lastRequestAt + MIN_REQUEST_GAP_MS - Date.now());
  lastRequestAt = Date.now() + wait;
  if (wait > 0) await sleep(wait);
  if (signal?.aborted) throw abortError();
}

async function requestRoute(endpoint, from, to, parentSignal) {
  const coords = `${from.lng.toFixed(6)},${from.lat.toFixed(6)};${to.lng.toFixed(6)},${to.lat.toFixed(6)}`;
  const url = `${endpoint}/${coords}?overview=full&geometries=geojson&steps=false&alternatives=false`;

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  const onParentAbort = () => controller.abort();
  parentSignal?.addEventListener('abort', onParentAbort, { once: true });

  try {
    const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    // OSRM answers "no route" with HTTP 200 or 400 plus a JSON body, so read the body before judging the status.
    let data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }

    if (data?.code === 'Ok' && Array.isArray(data.routes) && data.routes.length > 0) return data.routes[0];
    if (data?.code === 'NoRoute') {
      throw new RoutingError('no-route', 'No route could be found between these two points.');
    }
    if (data?.code === 'NoSegment') {
      throw new RoutingError(
        'no-segment',
        'One of the points is too far from a road or path that can be used for this travel mode.'
      );
    }
    throw new Error(`HTTP ${response.status}${data?.code ? ` (${data.code})` : ''} from ${new URL(endpoint).host}`);
  } catch (error) {
    if (parentSignal?.aborted) throw abortError();
    if (error instanceof RoutingError) throw error;
    if (timedOut || error?.name === 'AbortError') {
      throw new Error(`Request timed out at ${new URL(endpoint).host}`, { cause: error });
    }
    throw error;
  } finally {
    clearTimeout(timer);
    parentSignal?.removeEventListener('abort', onParentAbort);
  }
}

function parseGeometry(route) {
  const raw = route?.geometry?.coordinates;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((pair) => Array.isArray(pair) && isValidCoord(pair[1], pair[0]))
    .map(([lng, lat]) => [lat, lng]);
}

/**
 * @param {{lat:number,lng:number}} from
 * @param {{lat:number,lng:number}} to
 * @param {'driving'|'walking'} profile
 * @returns {Promise<{profile:string, distanceMeters:number, durationSeconds:number, coordinates:number[][]}>}
 */
export async function fetchRoute(from, to, profile, signal) {
  const endpoints = PROFILE_ENDPOINTS[profile];
  if (!endpoints) throw new RoutingError('bad-profile', 'Unsupported travel mode.');
  if (!isValidCoord(from?.lat, from?.lng)) {
    throw new RoutingError('no-start', 'Set your starting location first (use My Location or search for a place).');
  }
  if (!isValidCoord(to?.lat, to?.lng)) {
    throw new RoutingError('no-destination', 'This establishment has no valid coordinates.');
  }

  const cacheKey = `${profile}:${from.lat.toFixed(5)},${from.lng.toFixed(5)}:${to.lat.toFixed(5)},${to.lng.toFixed(5)}`;
  const cached = routeCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) return cached.route;

  const failures = [];
  for (const endpoint of endpoints) {
    if (signal?.aborted) throw abortError();
    try {
      await waitForTurn(signal);
      const raw = await requestRoute(endpoint, from, to, signal);
      const coordinates = parseGeometry(raw);
      if (coordinates.length < 2 || !Number.isFinite(raw.distance) || !Number.isFinite(raw.duration)) {
        throw new Error(`Incomplete route returned by ${new URL(endpoint).host}`);
      }
      const route = {
        profile,
        distanceMeters: raw.distance,
        durationSeconds: raw.duration,
        coordinates,
      };
      routeCache.set(cacheKey, { route, timestamp: Date.now() });
      if (routeCache.size > 30) routeCache.delete(routeCache.keys().next().value);
      return route;
    } catch (error) {
      if (signal?.aborted || error?.name === 'AbortError') throw error;
      // A definitive "no route" answer is not a server failure: do not shop it around other servers.
      if (error instanceof RoutingError) throw error;
      failures.push(error?.message || 'Unknown routing error');
    }
  }

  const label = profile === 'walking' ? 'walking' : 'driving';
  throw new RoutingError(
    'unavailable',
    `The ${label} route service is unavailable right now. Please try again in a moment.`,
    failures.join(' | ')
  );
}
