import { describe, expect, it } from 'vitest';
import { medalForTime, nextMedalTarget, formatTime } from '../src/tracks/medals';

const medals = { platinum: 30, gold: 40, silver: 50, bronze: 60 };

describe('medal calculation', () => {
  it('assigns correct tiers by time thresholds', () => {
    expect(medalForTime(29.9, medals)).toBe('platinum');
    expect(medalForTime(30, medals)).toBe('platinum');
    expect(medalForTime(40, medals)).toBe('gold');
    expect(medalForTime(50, medals)).toBe('silver');
    expect(medalForTime(60, medals)).toBe('bronze');
    expect(medalForTime(60.01, medals)).toBe(null);
  });

  it('rejects invalid times', () => {
    expect(medalForTime(-1, medals)).toBe(null);
    expect(medalForTime(Number.NaN, medals)).toBe(null);
  });

  it('formats times consistently', () => {
    expect(formatTime(0)).toBe('0:00.00');
    expect(formatTime(65.5)).toBe('1:05.50');
    expect(formatTime(9.01)).toBe('0:09.01');
  });

  it('reports next medal target', () => {
    expect(nextMedalTarget(55, medals)).toEqual({ tier: 'silver', time: 50 });
    expect(nextMedalTarget(45, medals)).toEqual({ tier: 'gold', time: 40 });
    expect(nextMedalTarget(35, medals)).toEqual({ tier: 'platinum', time: 30 });
    expect(nextMedalTarget(25, medals)).toEqual({ tier: 'platinum', time: 30 });
  });
});
