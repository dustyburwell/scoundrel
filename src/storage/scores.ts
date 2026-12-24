/** Local high scores and lifetime stats, versioned in localStorage. */

export interface ScoreEntry {
  score: number;
  won: boolean;
  /** ISO date. */
  date: string;
  rooms: number;
  seed: number;
}

export interface Stats {
  version: 1;
  runs: number;
  wins: number;
  best: number | null;
  top: ScoreEntry[];
}

const KEY = 'scoundrel.stats';
const TOP_N = 10;

const empty = (): Stats => ({ version: 1, runs: 0, wins: 0, best: null, top: [] });

export function loadStats(storage: Pick<Storage, 'getItem'> = localStorage): Stats {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return empty();
    const s = JSON.parse(raw);
    if (s?.version !== 1) return empty();
    return s as Stats;
  } catch {
    return empty();
  }
}

/** Record a finished run. Returns updated stats and the entry's rank in the top list (or -1). */
export function recordRun(
  entry: ScoreEntry,
  storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage,
): { stats: Stats; rank: number } {
  const s = loadStats(storage);
  s.runs++;
  if (entry.won) s.wins++;
  s.best = s.best === null ? entry.score : Math.max(s.best, entry.score);
  const top = [...s.top, entry].sort((a, b) => b.score - a.score || a.date.localeCompare(b.date));
  s.top = top.slice(0, TOP_N);
  const rank = s.top.indexOf(entry);
  storage.setItem(KEY, JSON.stringify(s));
  return { stats: s, rank };
}
