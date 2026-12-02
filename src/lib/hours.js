/**
 * "Open now" status from an OpenStreetMap `opening_hours` string.
 *
 * The `opening_hours` parser is loaded on demand so it stays out of the main bundle. Status is only computed for
 * places inside the Philippines, which uses a single time zone (UTC+8, no daylight saving), so the answer is right
 * whatever time zone the visitor's device is set to. Anything the parser cannot evaluate with certainty returns
 * null and the UI simply shows the raw hours, as before.
 */
export const PH_TIME_ZONE = 'Asia/Manila';

const PH_BOUNDS = { south: 4.5, north: 21.5, west: 116, east: 127 };

export function isInPhilippines(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= PH_BOUNDS.south &&
    lat <= PH_BOUNDS.north &&
    lng >= PH_BOUNDS.west &&
    lng <= PH_BOUNDS.east
  );
}

/** A Date whose local fields show the current wall-clock time in the Philippines. */
export function manilaWallClock(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: PH_TIME_ZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  })
    .formatToParts(now)
    .reduce((acc, part) => ({ ...acc, [part.type]: Number(part.value) }), {});
  return new Date(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
}

function formatClock(date) {
  const h = date.getHours();
  const m = date.getMinutes();
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

let parserPromise = null;
function loadParser() {
  parserPromise ??= import('opening_hours').then((mod) => mod.default ?? mod);
  return parserPromise;
}

/**
 * @returns {Promise<null | {open: boolean, label: string}>}
 */
export async function getOpenStatus(openingHours, lat, lng, now = new Date()) {
  if (!openingHours || !isInPhilippines(lat, lng)) return null;

  try {
    const OpeningHours = await loadParser();
    const oh = new OpeningHours(String(openingHours));
    const wall = manilaWallClock(now);
    if (oh.getUnknown(wall)) return null;

    const open = oh.getState(wall);
    const change = oh.getNextChange(wall);
    const sameDay = change && change.toDateString() === wall.toDateString();

    let label = open ? 'Open now' : 'Closed now';
    if (change) {
      if (sameDay) {
        label += open ? ` · closes ${formatClock(change)}` : ` · opens ${formatClock(change)}`;
      } else if (!open) {
        label += ' · opens later';
      }
    } else if (open) {
      label = 'Open 24/7';
    }
    return { open, label };
  } catch {
    return null;
  }
}
