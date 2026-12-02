// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  classifyEstablishment,
  clearPlacesCache,
  dedupePlaces,
  fetchEstablishments,
  filterPlaces,
  getFetchKey,
  matchesCategory,
  normalizeElement,
} from './places';

const center = { lat: 7.0731, lng: 125.6128 };

const el = (id, tags, lat = center.lat, lon = center.lng, type = 'node') => ({ type, id, lat, lon, tags });

describe('classifyEstablishment', () => {
  it('uses amenity and shop tags', () => {
    expect(classifyEstablishment({ amenity: 'restaurant', name: 'A' })).toBe('Restaurant');
    expect(classifyEstablishment({ amenity: 'cafe' })).toBe('Café');
    expect(classifyEstablishment({ amenity: 'fast_food' })).toBe('Fast Food');
    expect(classifyEstablishment({ shop: 'bakery' })).toBe('Bakery');
    expect(classifyEstablishment({ amenity: 'ice_cream' })).toBe('Dessert Shop');
  });
  it('recognises milk tea brands by name or brand tag', () => {
    expect(classifyEstablishment({ amenity: 'cafe', name: 'Gong Cha' })).toBe('Milk Tea');
    expect(classifyEstablishment({ amenity: 'fast_food', name: 'Branch 2', brand: 'Chatime' })).toBe('Milk Tea');
  });
  it('returns null for unrelated places', () => {
    expect(classifyEstablishment({ shop: 'hardware' })).toBeNull();
  });
});

describe('matchesCategory with brand heuristics', () => {
  it('finds Filipino food that has no cuisine tag', () => {
    expect(matchesCategory({ amenity: 'fast_food', name: 'Jollibee' }, 'filipino')).toBe(true);
    expect(matchesCategory({ amenity: 'fast_food', name: 'Mang Inasal' }, 'filipino')).toBe(true);
    expect(matchesCategory({ amenity: 'restaurant', name: 'Lola Nena Carinderia' }, 'filipino')).toBe(true);
    expect(matchesCategory({ amenity: 'restaurant', name: 'Sushi Place', cuisine: 'japanese' }, 'filipino')).toBe(false);
  });
  it('still honours cuisine tags', () => {
    expect(matchesCategory({ amenity: 'restaurant', name: 'X', cuisine: 'filipino;seafood' }, 'filipino')).toBe(true);
    expect(matchesCategory({ amenity: 'restaurant', name: 'X', cuisine: 'filipino;seafood' }, 'seafood')).toBe(true);
  });
  it('matches pizza and burger chains by name', () => {
    expect(matchesCategory({ amenity: 'restaurant', name: "Shakey's" }, 'pizza')).toBe(true);
    expect(matchesCategory({ amenity: 'fast_food', name: "McDonald's" }, 'burgers')).toBe(true);
    expect(matchesCategory({ amenity: 'fast_food', name: "McDonald's" }, 'pizza')).toBe(false);
  });
  it('treats "all" as everything', () => {
    expect(matchesCategory({}, 'all')).toBe(true);
  });
});

describe('normalizeElement', () => {
  it('drops unnamed places and invalid coordinates', () => {
    expect(normalizeElement(el(1, { amenity: 'cafe' }))).toBeNull();
    expect(normalizeElement(el(2, { amenity: 'cafe', name: 'Ok' }, 200, 125))).toBeNull();
  });
  it('uses way centres', () => {
    const place = normalizeElement({ type: 'way', id: 9, center: { lat: 7.1, lon: 125.6 }, tags: { name: 'W', amenity: 'cafe' } });
    expect(place).toMatchObject({ id: 'osm-way-9', lat: 7.1, lng: 125.6 });
  });
  it('only links http(s) websites', () => {
    const bad = normalizeElement(el(3, { name: 'B', amenity: 'cafe', website: 'javascript:alert(1)' }));
    const good = normalizeElement(el(4, { name: 'G', amenity: 'cafe', website: 'example.com/menu' }));
    expect(bad.website).toBeNull();
    expect(good.website).toBe('https://example.com/menu');
  });
});

describe('dedupePlaces', () => {
  it('merges a node and building of the same venue and keeps the richer record', () => {
    const a = normalizeElement(el(1, { name: 'Cafe Uno', amenity: 'cafe' }));
    const b = normalizeElement(el(2, { name: 'Cafe  Uno', amenity: 'cafe', phone: '123', website: 'a.com' }, center.lat + 0.0001, center.lng, 'way'));
    const result = dedupePlaces([a, b]);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('osm-way-2');
  });
  it('keeps same-named branches that are far apart', () => {
    const a = normalizeElement(el(1, { name: 'Jollibee', amenity: 'fast_food' }));
    const b = normalizeElement(el(2, { name: 'Jollibee', amenity: 'fast_food' }, center.lat + 0.05, center.lng));
    expect(dedupePlaces([a, b])).toHaveLength(2);
  });
});

describe('filterPlaces', () => {
  const raw = [
    normalizeElement(el(1, { name: 'Far', amenity: 'cafe' }, center.lat + 0.04, center.lng)),
    normalizeElement(el(2, { name: 'Near', amenity: 'restaurant' }, center.lat + 0.002, center.lng)),
    normalizeElement(el(3, { name: 'Mid', amenity: 'cafe' }, center.lat + 0.02, center.lng)),
  ];

  it('limits to the radius and sorts by distance', () => {
    const places = filterPlaces(raw, { type: 'radius', center, radiusKm: 3 }, 'all', center);
    expect(places.map((p) => p.name)).toEqual(['Near', 'Mid']);
    expect(places[0].distanceKm).toBeLessThan(places[1].distanceKm);
  });
  it('applies the category inside the boundary', () => {
    const places = filterPlaces(raw, { type: 'radius', center, radiusKm: 10 }, 'cafe', center);
    expect(places.map((p) => p.name)).toEqual(['Mid', 'Far']);
  });
  it('filters by rectangle', () => {
    const bbox = { south: center.lat, north: center.lat + 0.01, west: center.lng - 0.01, east: center.lng + 0.01 };
    const places = filterPlaces(raw, { type: 'bbox', bbox }, 'all', center);
    expect(places.map((p) => p.name)).toEqual(['Near']);
  });
  it('returns nothing without an area', () => {
    expect(filterPlaces(raw, null)).toEqual([]);
  });
});

describe('getFetchKey', () => {
  it('shares one request across radii in the same bucket', () => {
    const k = (radiusKm) => getFetchKey({ type: 'radius', center, radiusKm });
    expect(k(1)).toBe(k(5));
    expect(k(10)).not.toBe(k(5));
    expect(k(20)).not.toBe(k(10));
  });
});

describe('fetchEstablishments (network, mirrors and cache)', () => {
  const area = { type: 'radius', center, radiusKm: 5 };
  const okBody = { elements: [el(1, { name: 'Cafe Uno', amenity: 'cafe' })] };
  const respond = (status, body) => ({ ok: status === 200, status, json: async () => body });

  beforeEach(() => {
    clearPlacesCache();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('falls back to the next mirror when one fails', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(respond(503, {})).mockResolvedValueOnce(respond(200, okBody));
    vi.stubGlobal('fetch', fetchMock);

    const places = await fetchEstablishments(area);
    expect(places).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(new URL(fetchMock.mock.calls[0][0]).host).not.toBe(new URL(fetchMock.mock.calls[1][0]).host);
  });

  it('reports a friendly error when every mirror fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respond(503, {})));
    await expect(fetchEstablishments(area)).rejects.toMatchObject({ code: 'overpass-unavailable' });
  });

  it('serves repeat searches from cache, stores them in sessionStorage, and can be forced', async () => {
    const fetchMock = vi.fn().mockResolvedValue(respond(200, okBody));
    vi.stubGlobal('fetch', fetchMock);

    await fetchEstablishments(area);
    await fetchEstablishments(area);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const storedKeys = Object.keys(sessionStorage).filter((k) => k.startsWith('lat:area:v1:'));
    expect(storedKeys.length).toBe(1);

    await fetchEstablishments(area, undefined, true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
