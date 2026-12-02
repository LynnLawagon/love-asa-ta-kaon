import { describe, expect, it } from 'vitest';
import { getOpenStatus, isInPhilippines, manilaWallClock } from './hours';

const DAVAO = [7.0731, 125.6128];
// 2026-12-02 03:00 UTC is 11:00 in Manila; 15:00 UTC is 23:00 in Manila.
const MIDMORNING = new Date('2026-12-02T03:00:00Z');
const LATE_NIGHT = new Date('2026-12-02T15:00:00Z');

describe('manilaWallClock', () => {
  it('shows Philippine wall-clock time in local fields, whatever the device time zone', () => {
    const wall = manilaWallClock(MIDMORNING);
    expect(wall.getHours()).toBe(11);
    expect(wall.getMinutes()).toBe(0);
    expect(wall.getDate()).toBe(2);
  });
});

describe('isInPhilippines', () => {
  it('recognises Philippine coordinates only', () => {
    expect(isInPhilippines(...DAVAO)).toBe(true);
    expect(isInPhilippines(51.5, -0.12)).toBe(false);
    expect(isInPhilippines(NaN, 125)).toBe(false);
  });
});

describe('getOpenStatus', () => {
  it('reports open with the closing time', async () => {
    const status = await getOpenStatus('Mo-Su 08:00-21:00', ...DAVAO, MIDMORNING);
    expect(status).toEqual({ open: true, label: 'Open now · closes 9:00 PM' });
  });

  it('reports closed with the next opening time', async () => {
    const status = await getOpenStatus('Mo-Su 08:00-21:00', ...DAVAO, LATE_NIGHT);
    expect(status?.open).toBe(false);
    expect(status?.label).toMatch(/^Closed now/);
  });

  it('handles 24/7 venues', async () => {
    const status = await getOpenStatus('24/7', ...DAVAO, MIDMORNING);
    expect(status).toEqual({ open: true, label: 'Open 24/7' });
  });

  it('returns null rather than guessing for unparseable hours', async () => {
    expect(await getOpenStatus('when the owner feels like it', ...DAVAO, MIDMORNING)).toBeNull();
  });

  it('returns null outside the Philippines or without hours', async () => {
    expect(await getOpenStatus('Mo-Su 08:00-21:00', 51.5, -0.12, MIDMORNING)).toBeNull();
    expect(await getOpenStatus('', ...DAVAO, MIDMORNING)).toBeNull();
  });
});
