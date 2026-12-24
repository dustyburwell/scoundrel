import { describe, expect, it } from 'vitest';
import { dailySeed, dateKey, parseSeedCode, seedCode } from './seed';

describe('seeds', () => {
  it('round-trips codes', () => {
    for (const s of [0, 1, 31, 32, 123456789, 0xffffffff, 0x80000000]) {
      const code = seedCode(s);
      expect(code).toHaveLength(7);
      expect(parseSeedCode(code)).toBe(s);
    }
  });

  it('parses leniently and rejects junk', () => {
    const code = seedCode(987654321);
    expect(parseSeedCode(code.toLowerCase())).toBe(987654321);
    expect(parseSeedCode(` ${code.slice(0, 3)}-${code.slice(3)} `)).toBe(987654321);
    expect(parseSeedCode('O1')).toBe(parseSeedCode('01'));
    expect(parseSeedCode('')).toBeNull();
    expect(parseSeedCode('ZZZZZZZZ')).toBeNull();
    expect(parseSeedCode('U')).toBeNull();
  });

  it('daily seed is stable per day and differs across days', () => {
    expect(dailySeed('2026-12-24')).toBe(dailySeed('2026-12-24'));
    expect(dailySeed('2026-12-24')).not.toBe(dailySeed('2026-12-25'));
    expect(dateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});
