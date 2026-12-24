import { describe, expect, it } from 'vitest';
import { loadStats, recordRun, type ScoreEntry } from './scores';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const entry = (score: number, won = score > 0, day = 1): ScoreEntry => ({
  score,
  won,
  date: `2026-12-${String(day).padStart(2, '0')}T00:00:00Z`,
  rooms: 5,
  seed: 1,
});

describe('scores', () => {
  it('starts empty and tolerates garbage', () => {
    const s = mem();
    expect(loadStats(s)).toMatchObject({ runs: 0, wins: 0, best: null, top: [] });
    s.setItem('scoundrel.stats', '{not json');
    expect(loadStats(s).runs).toBe(0);
  });

  it('tracks runs, wins, best and rank', () => {
    const s = mem();
    recordRun(entry(-40), s);
    const r = recordRun(entry(12), s);
    expect(r.rank).toBe(0);
    expect(r.stats).toMatchObject({ runs: 2, wins: 1, best: 12 });
    expect(recordRun(entry(-80), s).rank).toBe(2);
  });

  it('keeps only the top 10', () => {
    const s = mem();
    for (let i = 0; i < 12; i++) recordRun(entry(i, true, i + 1), s);
    const stats = loadStats(s);
    expect(stats.top).toHaveLength(10);
    expect(stats.top[0].score).toBe(11);
    expect(recordRun(entry(-1, false), s).rank).toBe(-1);
  });

  it('records only the first attempt at a daily dungeon', () => {
    const s = mem();
    const a = recordRun({ ...entry(5), mode: 'daily', day: '2026-12-24' }, s);
    const b = recordRun({ ...entry(15), mode: 'daily', day: '2026-12-24' }, s);
    expect(a.dailyFirst).toBe(true);
    expect(b.dailyFirst).toBe(false);
    expect(b.stats.daily?.['2026-12-24'].score).toBe(5);
    expect(b.stats.runs).toBe(2);
  });
});
