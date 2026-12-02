import { MAX_AREA_SPAN_KM, MIN_AREA_SPAN_KM } from './options';

const EARTH_RADIUS_KM = 6371;
const toRad = (deg) => (deg * Math.PI) / 180;

export function isValidCoord(lat, lng) {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  );
}

export function haversineKm(a, b) {
  if (!Number.isFinite(a?.lat) || !Number.isFinite(a?.lng) || !Number.isFinite(b?.lat) || !Number.isFinite(b?.lng)) {
    return null;
  }
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistance(km) {
  if (km == null || !Number.isFinite(km)) return null;
  if (km < 1) return `${Math.round(km * 1000)} m`;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

/** Route distance from OSRM, in metres. */
export function formatRouteDistance(meters) {
  if (!Number.isFinite(meters)) return null;
  return formatDistance(meters / 1000);
}

/** Route duration from OSRM, in seconds. */
export function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return null;
  const totalMinutes = Math.round(seconds / 60);
  if (totalMinutes < 1) return 'Under 1 min';
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/* ---------- Rectangular search areas ---------- */

/** @returns {{south:number, west:number, north:number, east:number}} */
export function bboxFromCorners(a, b) {
  return {
    south: Math.min(a.lat, b.lat),
    north: Math.max(a.lat, b.lat),
    west: Math.min(a.lng, b.lng),
    east: Math.max(a.lng, b.lng),
  };
}

export function bboxContains(bbox, point) {
  return (
    point.lat >= bbox.south && point.lat <= bbox.north && point.lng >= bbox.west && point.lng <= bbox.east
  );
}

export function bboxSpanKm(bbox) {
  const midLat = (bbox.south + bbox.north) / 2;
  const heightKm = haversineKm({ lat: bbox.south, lng: bbox.west }, { lat: bbox.north, lng: bbox.west });
  const widthKm = haversineKm({ lat: midLat, lng: bbox.west }, { lat: midLat, lng: bbox.east });
  return { widthKm, heightKm };
}

export function bboxProblem(bbox) {
  if (!bbox) return null;
  const { widthKm, heightKm } = bboxSpanKm(bbox);
  if (widthKm > MAX_AREA_SPAN_KM || heightKm > MAX_AREA_SPAN_KM) {
    return `That area is too large. Keep each side under ${MAX_AREA_SPAN_KM} km.`;
  }
  if (widthKm < MIN_AREA_SPAN_KM || heightKm < MIN_AREA_SPAN_KM) {
    return 'That area is too small. Pick two corners at least 100 m apart.';
  }
  return null;
}

export function bboxKey(bbox) {
  return [bbox.south, bbox.west, bbox.north, bbox.east].map((n) => n.toFixed(5)).join(',');
}

/* ---------- Directions links ---------- */

export function osmDirectionsUrl(place, origin = null, profile = 'driving') {
  if (!Number.isFinite(place?.lat) || !Number.isFinite(place?.lng)) return '#';
  const dest = `${place.lat.toFixed(6)},${place.lng.toFixed(6)}`;
  const start =
    Number.isFinite(origin?.lat) && Number.isFinite(origin?.lng)
      ? `${origin.lat.toFixed(6)},${origin.lng.toFixed(6)}`
      : '';
  const engine = profile === 'walking' ? 'fossgis_osrm_foot' : 'fossgis_osrm_car';
  return `https://www.openstreetmap.org/directions?engine=${engine}&route=${encodeURIComponent(`${start};${dest}`)}`;
}

/** Google Maps directions (opens the Google Maps app on phones). Origin is optional; Google uses the device location. */
export function googleMapsUrl(place, origin = null, profile = 'driving') {
  if (!Number.isFinite(place?.lat) || !Number.isFinite(place?.lng)) return '#';
  const params = new URLSearchParams({
    api: '1',
    destination: `${place.lat.toFixed(6)},${place.lng.toFixed(6)}`,
    travelmode: profile === 'walking' ? 'walking' : 'driving',
  });
  if (Number.isFinite(origin?.lat) && Number.isFinite(origin?.lng)) {
    params.set('origin', `${origin.lat.toFixed(6)},${origin.lng.toFixed(6)}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/** Waze navigation to the place's coordinates. */
export function wazeUrl(place) {
  if (!Number.isFinite(place?.lat) || !Number.isFinite(place?.lng)) return '#';
  return `https://waze.com/ul?ll=${place.lat.toFixed(6)},${place.lng.toFixed(6)}&navigate=yes`;
}
