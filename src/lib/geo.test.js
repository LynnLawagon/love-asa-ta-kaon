import { describe, expect, it } from 'vitest';
import {
  bboxContains,
  bboxFromCorners,
  bboxProblem,
  formatDistance,
  formatDuration,
  googleMapsUrl,
  haversineKm,
  isValidCoord,
  wazeUrl,
} from './geo';

const davao = { lat: 7.0731, lng: 125.6128 };

describe('isValidCoord', () => {
  it('accepts real coordinates and rejects bad ones', () => {
    expect(isValidCoord(7.07, 125.6)).toBe(true);
    expect(isValidCoord(91, 0)).toBe(false);
    expect(isValidCoord(0, 181)).toBe(false);
    expect(isValidCoord('7', '125')).toBe(false);
    expect(isValidCoord(NaN, 1)).toBe(false);
    expect(isValidCoord(undefined, undefined)).toBe(false);
  });
});

describe('haversineKm', () => {
  it('is zero for the same point', () => {
    expect(haversineKm(davao, davao)).toBeCloseTo(0, 6);
  });
  it('matches a known distance (about 1.11 km per 0.01 degree of latitude)', () => {
    const d = haversineKm(davao, { lat: davao.lat + 0.01, lng: davao.lng });
    expect(d).toBeGreaterThan(1.1);
    expect(d).toBeLessThan(1.12);
  });
  it('returns null for missing input', () => {
    expect(haversineKm(null, davao)).toBeNull();
    expect(haversineKm(davao, { lat: 1 })).toBeNull();
  });
});

describe('formatting', () => {
  it('formats distances', () => {
    expect(formatDistance(0.45)).toBe('450 m');
    expect(formatDistance(2.34)).toBe('2.3 km');
    expect(formatDistance(14.6)).toBe('15 km');
    expect(formatDistance(null)).toBeNull();
  });
  it('formats durations', () => {
    expect(formatDuration(20)).toBe('Under 1 min');
    expect(formatDuration(600)).toBe('10 min');
    expect(formatDuration(3600)).toBe('1 h');
    expect(formatDuration(5400)).toBe('1 h 30 min');
  });
});

describe('rectangular areas', () => {
  const box = bboxFromCorners({ lat: 7.08, lng: 125.62 }, { lat: 7.07, lng: 125.61 });

  it('normalises corners in any order', () => {
    expect(box).toEqual({ south: 7.07, north: 7.08, west: 125.61, east: 125.62 });
  });
  it('tests containment inclusively', () => {
    expect(bboxContains(box, { lat: 7.075, lng: 125.615 })).toBe(true);
    expect(bboxContains(box, { lat: 7.07, lng: 125.61 })).toBe(true);
    expect(bboxContains(box, { lat: 7.09, lng: 125.615 })).toBe(false);
  });
  it('rejects areas that are too large or too small', () => {
    expect(bboxProblem(box)).toBeNull();
    expect(bboxProblem({ south: 7, north: 7.5, west: 125.5, east: 125.7 })).toMatch(/too large/);
    expect(bboxProblem({ south: 7.0, north: 7.0002, west: 125.5, east: 125.5002 })).toMatch(/too small/);
    expect(bboxProblem(null)).toBeNull();
  });
});

describe('external map links', () => {
  const place = { lat: 7.0731, lng: 125.6128 };

  it('builds a Google Maps directions link with mode and optional origin', () => {
    const url = new URL(googleMapsUrl(place, { lat: 7.05, lng: 125.59 }, 'walking'));
    expect(url.origin + url.pathname).toBe('https://www.google.com/maps/dir/');
    expect(url.searchParams.get('destination')).toBe('7.073100,125.612800');
    expect(url.searchParams.get('origin')).toBe('7.050000,125.590000');
    expect(url.searchParams.get('travelmode')).toBe('walking');
  });
  it('omits the origin when none is set', () => {
    const url = new URL(googleMapsUrl(place));
    expect(url.searchParams.has('origin')).toBe(false);
    expect(url.searchParams.get('travelmode')).toBe('driving');
  });
  it('builds a Waze link', () => {
    expect(wazeUrl(place)).toBe('https://waze.com/ul?ll=7.073100,125.612800&navigate=yes');
  });
  it('never links to a place without coordinates', () => {
    expect(googleMapsUrl({})).toBe('#');
    expect(wazeUrl({})).toBe('#');
  });
});
