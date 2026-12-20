import type {CareKind} from './life';

/** One owner-day: seconds active per local clock hour, first and last visit, and small counts. */
export interface RhythmDay {
  sec: number[];
  first: number; last: number;
  opens: number;
  care?: Partial<Record<CareKind, number>>;
  ask?: { sleep?: 0|1|2; out?: 0|1; mood?: 0|1|2 };
  real?: { walk?: number[]; meal?: number[]; train?: number[] };
  moved?: number;
}
export interface Rhythm { v: 1; since: number; days: Record<string, RhythmDay>; follow?: boolean; asks?: boolean; motion?: boolean; lastSaid?: Record<string,string> }

export const WINDOW_DAYS = 56;
const DAY_START_H = 4, MIN_FIRST = 240, MAX_LAST = 1679;
const pad = (n: number) => String(n).padStart(2, '0');

/** The owner-day starts at 04:00 local: a visit at 00:30 belongs to the day before. */
export function ownerDay(now: number): string {
  // Local wall-clock fields only: subtracting elapsed hours disagrees with the wall clock on a clock-change night.
  const t = new Date(now), d = t.getHours() < DAY_START_H ? new Date(t.getFullYear(), t.getMonth(), t.getDate() - 1, 12) : t;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
/** Minutes after local midnight of the owner-day, 240..1679. */
function minuteOf(now: number): number {
  const d = new Date(now), m = d.getHours() * 60 + d.getMinutes();
  return m < DAY_START_H * 60 ? m + 1440 : m;
}

export const emptyRhythm = (now: number): Rhythm => ({ v: 1, since: now, days: {} });

const prune = (days: Record<string, RhythmDay>): Record<string, RhythmDay> => {
  const keys = Object.keys(days).sort();
  return keys.length <= WINDOW_DAYS ? days : Object.fromEntries(keys.slice(keys.length - WINDOW_DAYS).map(k => [k, days[k]]));
};
/** Copy the day (creating it if absent), apply `fn`, widen first/last to this moment, prune. */
function touch(r: Rhythm, now: number, fn: (d: RhythmDay) => void): Rhythm {
  const key = ownerDay(now), m = minuteOf(now), old = r.days[key];
  const d: RhythmDay = old
    ? { ...old, sec: old.sec.slice(), care: old.care && { ...old.care }, ask: old.ask && { ...old.ask }, real: old.real && { ...old.real }, first: Math.min(old.first, m), last: Math.max(old.last, m) }
    : { sec: Array(24).fill(0), first: m, last: m, opens: 0 };
  fn(d);
  return { ...r, days: prune({ ...r.days, [key]: d }) };
}

// CLOSURE RULE: every reducer clamps to the bounds validRhythm enforces, so nothing a reducer produces can fail validation
// (a memory that fails validation is unreadable and is never written over). Two windows, or a repeated hour on a clocks-back night, hit the caps.
const BIN_CAP = 3600, COUNT_CAP = 100_000, MOVED_CAP = 86_400;
export const addActive = (r: Rhythm, seconds: number, now: number): Rhythm =>
  !(seconds > 0) || !Number.isFinite(seconds) ? r : touch(r, now, d => { const h = new Date(now).getHours(); d.sec[h] = Math.min(BIN_CAP, d.sec[h] + seconds); });
export const addOpen = (r: Rhythm, now: number): Rhythm => touch(r, now, d => { d.opens = Math.min(COUNT_CAP, d.opens + 1); });
export const addCare = (r: Rhythm, kind: CareKind, now: number): Rhythm =>
  touch(r, now, d => { d.care = { ...d.care, [kind]: Math.min(COUNT_CAP, (d.care?.[kind] ?? 0) + 1) }; });
export const answerAsk = (r: Rhythm, q: 'sleep' | 'out' | 'mood', value: number, now: number): Rhythm =>
  !int(value, 0, q === 'out' ? 1 : 2) ? r : touch(r, now, d => { d.ask = { ...d.ask, [q]: value } as RhythmDay['ask']; });
export const logReal = (r: Rhythm, kind: 'walk' | 'meal' | 'train', now: number): Rhythm =>
  touch(r, now, d => { d.real = { ...d.real, [kind]: [...(d.real?.[kind] ?? []), minuteOf(now)].slice(-6) }; });
export const addMoved = (r: Rhythm, seconds: number, now: number): Rhythm =>
  !(seconds > 0) || !Number.isFinite(seconds) ? r : touch(r, now, d => { d.moved = Math.min(MOVED_CAP, (d.moved ?? 0) + seconds); });

/** Care the owner just did: what grew in the care log. 'missed' is the dog's, and nothing counts from a hidden page, so neither is a moment the owner was there. */
export function grownCare(before: Partial<Record<CareKind, number>> | undefined, after: Partial<Record<CareKind, number>> | undefined, hidden: boolean): CareKind[] {
  if (hidden) return [];
  return (Object.keys(after ?? {}) as CareKind[]).filter(k => k !== 'missed').flatMap(k => Array<CareKind>(Math.max(0, Math.min(5, (after?.[k] ?? 0) - (before?.[k] ?? 0)))).fill(k));
}

// The backup file is a trust boundary: nothing is believed until it passes this.
const CARE_KINDS: Record<CareKind, true> = { feed: true, play: true, pet: true, walk: true, train: true, cups: true, answered: true, missed: true };
/** Own keys only, all from the allowed list: a hostile file cannot smuggle a field in. */
const only = (o: Record<string, unknown>, allowed: readonly string[]): boolean => Object.keys(o).every(k => allowed.includes(k));
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const num = (x: unknown, lo: number, hi: number): x is number => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
const int = (x: unknown, lo: number, hi: number): x is number => num(x, lo, hi) && Number.isInteger(x);
const minutes = (x: unknown): boolean => Array.isArray(x) && x.length <= 6 && x.every(m => int(m, MIN_FIRST, MAX_LAST));
const DAY_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;
const realDate = (k: string): boolean => {
  const m = DAY_KEY.exec(k); if (!m) return false;
  const [y, mo, d] = [+m[1], +m[2], +m[3]], t = new Date(y, mo - 1, d);
  return t.getFullYear() === y && t.getMonth() === mo - 1 && t.getDate() === d;
};
function validDay(d: unknown): d is RhythmDay {
  if (!isObj(d)) return false;
  if (!Array.isArray(d.sec) || d.sec.length !== 24 || !d.sec.every(s => num(s, 0, 3600))) return false;
  if (!only(d, ['sec', 'first', 'last', 'opens', 'care', 'ask', 'real', 'moved'])) return false;
  if (!int(d.first, MIN_FIRST, MAX_LAST) || !int(d.last, MIN_FIRST, MAX_LAST) || d.first > d.last) return false;
  if (!int(d.opens, 0, 100_000)) return false;
  if (d.care !== undefined && !(isObj(d.care) && Object.entries(d.care).every(([k, v]) => Object.hasOwn(CARE_KINDS, k) && int(v, 0, 100_000)))) return false;
  if (d.ask !== undefined) {
    const a = d.ask;
    if (!isObj(a) || !only(a, ['sleep', 'out', 'mood'])) return false;
    if ((a.sleep !== undefined && !int(a.sleep, 0, 2)) || (a.out !== undefined && !int(a.out, 0, 1)) || (a.mood !== undefined && !int(a.mood, 0, 2))) return false;
  }
  if (d.real !== undefined) {
    const r = d.real;
    if (!isObj(r) || !only(r, ['walk', 'meal', 'train']) || Object.values(r).some(v => !minutes(v))) return false;
  }
  return d.moved === undefined || num(d.moved, 0, 86_400);
}
export function validRhythm(x: unknown): x is Rhythm {
  if (!isObj(x) || !only(x, ['v', 'since', 'days', 'follow', 'asks', 'motion', 'lastSaid']) || x.v !== 1 || !num(x.since, 0, 8.64e15) || !isObj(x.days)) return false;
  const keys = Object.keys(x.days);
  if (keys.length > WINDOW_DAYS || !keys.every(k => realDate(k) && validDay((x.days as Record<string, unknown>)[k]))) return false;
  for (const f of ['follow', 'asks', 'motion'] as const) if (x[f] !== undefined && typeof x[f] !== 'boolean') return false;
  if (x.lastSaid !== undefined && !(isObj(x.lastSaid) && Object.keys(x.lastSaid).length <= 20 && Object.keys(x.lastSaid).every(k => k.length <= 40) && Object.values(x.lastSaid).every(v => typeof v === 'string' && v.length <= 40))) return false;
  return true;
}
