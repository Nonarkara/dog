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
export interface Rhythm { v: 1; since: number; days: Record<string, RhythmDay>; follow?: Record<string, boolean>; asks?: boolean; motion?: boolean; lastSaid?: Record<string,string> }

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
/** A day counts toward the moved finding from this many moving seconds. */
export const MOVED_DAY_MIN = 60;
export const addActive = (r: Rhythm, seconds: number, now: number): Rhythm =>
  !(seconds > 0) || !Number.isFinite(seconds) ? r : touch(r, now, d => { const h = new Date(now).getHours(); d.sec[h] = Math.min(BIN_CAP, d.sec[h] + seconds); });
export const addOpen = (r: Rhythm, now: number): Rhythm => touch(r, now, d => { d.opens = Math.min(COUNT_CAP, d.opens + 1); });
export const addCare = (r: Rhythm, kind: CareKind, now: number): Rhythm =>
  touch(r, now, d => { d.care = { ...d.care, [kind]: Math.min(COUNT_CAP, (d.care?.[kind] ?? 0) + 1) }; });
export const answerAsk = (r: Rhythm, q: 'sleep' | 'out' | 'mood', value: number, now: number): Rhythm =>
  !(q === 'sleep' || q === 'out' || q === 'mood') || !int(value, 0, q === 'out' ? 1 : 2) ? r : touch(r, now, d => { d.ask = { ...d.ask, [q]: value } as RhythmDay['ask']; });
/** At most 6 a kind a day: a seventh is refused, so the count the owner sees is the count stored. */
export const REAL_CAP = 6, TRAIN_GAP_MIN = 30;
export const logReal = (r: Rhythm, kind: 'walk' | 'meal' | 'train', now: number): Rhythm =>
  (r.days[ownerDay(now)]?.real?.[kind]?.length ?? 0) >= REAL_CAP ? r : touch(r, now, d => { d.real = { ...d.real, [kind]: [...(d.real?.[kind] ?? []), minuteOf(now)] }; });
/** Take back the entry logged at `at`: the newest entry of that minute on that owner-day. Nothing else changes. */
export const unlogReal = (r: Rhythm, kind: 'walk' | 'meal' | 'train', at: number): Rhythm => {
  const key = ownerDay(at), d = r.days[key], list = d?.real?.[kind], i = list ? list.lastIndexOf(minuteOf(at)) : -1;
  if (!d || !list || i < 0) return r;
  const next = list.filter((_, j) => j !== i), real = { ...d.real }; if (next.length) real[kind] = next; else delete real[kind];
  const { real: _old, ...rest } = d, day: RhythmDay = Object.keys(real).length ? { ...rest, real } : rest;
  return { ...r, days: { ...r.days, [key]: day } };
};
/** A real, performed rep counts as a training session, but not twice inside 30 minutes. */
export const logRealRep = (r: Rhythm, now: number): Rhythm => {
  const last = r.days[ownerDay(now)]?.real?.train, m = minuteOf(now);
  return last?.length && m - Math.max(...last) < TRAIN_GAP_MIN ? r : logReal(r, 'train', now);
};
export const addMoved = (r: Rhythm, seconds: number, now: number): Rhythm =>
  !(seconds > 0) || !Number.isFinite(seconds) ? r : touch(r, now, d => { d.moved = Math.min(MOVED_CAP, (d.moved ?? 0) + seconds); });

/** Follow-my-hours on or off. Same value, same memory object. */
export const setFollow = (r: Rhythm, dogId: string, on: boolean): Rhythm => {
  if (!DOG_KEY.test(dogId) || r.follow?.[dogId] === on) return r;
  const { [dogId]: _old, ...rest } = r.follow ?? {}, next = { ...rest, [dogId]: on }, keys = Object.keys(next);
  return { ...r, follow: Object.fromEntries(keys.slice(Math.max(0, keys.length - 16)).map(k => [k, next[k]])) };
};
/** The one-question-a-day switch. Same value, same memory object. Never set means on. */
export const setAsks = (r: Rhythm, on: boolean): Rhythm => r.asks === on ? r : { ...r, asks: on };
/** The Walk together switch. Never set means off. Same value, same memory object. */
export const setMotion = (r: Rhythm, on: boolean): Rhythm => (r.motion ?? false) === on ? r : { ...r, motion: on };
/** Note that `id` was said on this owner-day. Ids are `[a-z-]{1,24}` and days real dates, else nothing changes; at most 16 are kept, the newest. */
export const markSaid = (r: Rhythm, id: string, ownerDayKey: string): Rhythm => {
  if (!SAID_KEY.test(id) || !realDate(ownerDayKey)) return r;
  const next = { ...r.lastSaid, [id]: ownerDayKey }, keys = Object.keys(next).sort((a, b) => next[a] < next[b] ? -1 : next[a] > next[b] ? 1 : a < b ? -1 : 1);
  return { ...r, lastSaid: Object.fromEntries(keys.slice(Math.max(0, keys.length - 16)).map(k => [k, next[k]])) };
};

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
const DAY_KEY = /^(\d{4})-(\d{2})-(\d{2})$/, SAID_KEY = /^[a-z-]{1,24}$/, DOG_KEY = /^[A-Za-z0-9_.:-]{1,64}$/;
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
  if (x.follow !== undefined && !(isObj(x.follow) && Object.keys(x.follow).length <= 16 && Object.entries(x.follow).every(([k, v]) => DOG_KEY.test(k) && typeof v === 'boolean'))) return false;
  for (const f of ['asks', 'motion'] as const) if (x[f] !== undefined && typeof x[f] !== 'boolean') return false;
  if (x.lastSaid !== undefined && !(isObj(x.lastSaid) && Object.keys(x.lastSaid).length <= 16 && Object.keys(x.lastSaid).every(k => SAID_KEY.test(k)) && Object.values(x.lastSaid).every(v => typeof v === 'string' && realDate(v)))) return false;
  return true;
}


// ONE QUESTION A DAY: asked only after the dog has listened for 3 recorded days, only until one is answered, by the owner-day clock
// and not again once dismissed for the owner-day (`lastSaid.ask`). (00:00 to 03:59 still belongs to the day before, so it asks how the day is, not whether you slept).
export type AskId = 'sleep' | 'out' | 'mood';
export interface Ask { id: AskId; text: string; answers: [string, number][] }
export const ASK_MIN_DAYS = 3;
export function askFor(r: Rhythm, now: number): Ask | null {
  if (r.asks === false || r.lastSaid?.ask === ownerDay(now) || Object.keys(r.days).length < ASK_MIN_DAYS) return null;
  const d = r.days[ownerDay(now)];
  if (d?.ask && (d.ask.sleep !== undefined || d.ask.out !== undefined || d.ask.mood !== undefined)) return null;
  const m = minuteOf(now);
  return m < 720 ? { id: 'sleep', text: 'Slept well?', answers: [['Yes', 2], ['So-so', 1], ['No', 0]] }
    : m < 900 ? { id: 'out', text: 'Been outside today?', answers: [['Yes', 1], ['Not yet', 0]] }
    : { id: 'mood', text: 'How is the day?', answers: [['Good', 2], ['Okay', 1], ['Hard', 0]] };
}
/** The dog's answer, in the stage note. The top value of each question wags; the middle leans; the bottom stays close. No reward goes with it. */
export const askReply = (id: AskId, value: number, name: string): string =>
  value === (id === 'out' ? 1 : 2) ? `${name} wags.` : value === 0 && id !== 'out' ? `${name} stays close.` : `${name} leans on you.`;

// WHAT THE DOG NOTICED: plain rules over the stored days. Medians, never means; no sentence rests on fewer than 3 days.
export type FindingId = 'first' | 'last' | 'late' | 'weekend' | 'part' | 'gaps' | 'run' | 'asked-sleep' | 'asked-out' | 'real-walk' | 'real-meal' | 'moved';
/** `n` days the sentence is computed from, `of` days looked at, `since` the first of them (YYYY-MM-DD), `early` when n < 7. */
export interface Finding { id: FindingId; text: string; n: number; of: number; since: string; early: boolean }
export const MIN_DAYS = 3, EARLY_BELOW = 7, MAX_SHOWN = 5;
/** Median findings are counted in days used; count findings already carry their count in the sentence, so their chip says what was counted over. */
const COUNTED: FindingId[] = ['late', 'gaps', 'run', 'moved'];
/** Findings from the owner's own words and logs: counted in days asked or logged, never an early guess. */
const ASKED: FindingId[] = ['asked-sleep', 'asked-out'], REAL: FindingId[] = ['real-walk', 'real-meal'];

const parseKey = (k: string) => { const [y, m, d] = k.split('-').map(Number); return { y, m, d }; };
/** The `count` owner-days ending on the owner-day of `now`, oldest first. Local wall-clock arithmetic, so a clock change never skips or repeats a day. */
export function recentDays(now: number, count: number): string[] {
  const { y, m, d } = parseKey(ownerDay(now));
  return Array.from({ length: count }, (_, i) => { const t = new Date(y, m - 1, d - (count - 1 - i), 12); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`; });
}
const median = (a: number[]): number => { const s = a.slice().sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : Math.round((s[h - 1] + s[h]) / 2); };
/** 07:05 from minutes after midnight; past 24:00 it wraps (1470 is 00:30). */
export const clockText = (m: number): string => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
export const monthDay = (k: string): string => { const { m, d } = parseKey(k); return `${d} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]}`; };
const isWeekend = (k: string) => { const { y, m, d } = parseKey(k), w = new Date(y, m - 1, d, 12).getDay(); return w === 0 || w === 6; };
const PARTS = [['morning', 4, 12], ['afternoon', 12, 17], ['evening', 17, 22], ['night', 22, 28]] as const;
const partOf = (h: number) => PARTS.find(([, a, b]) => (h < 4 ? h + 24 : h) >= a && (h < 4 ? h + 24 : h) < b)![0];

/** The days a pass looks at. `incl`: the last 14 owner-days up to today. `done`: the 14 before today (today is unfinished). Neither reaches back past the first day on record. */
function look(r: Rhythm, now: number) {
  const have = Object.keys(r.days).sort();
  if (!have.length) return null;
  const today = ownerDay(now), from = (k: string) => k >= have[0];
  return { today, incl: recentDays(now, 14).filter(from), done: recentDays(now, 15).filter(k => k !== today && from(k)), r };
}
/** Median arrival and last visit, in minutes, each from at least 3 days; null below that. */
export function learnedHours(r: Rhythm, now: number): { wake: number | null; bed: number | null } {
  const w = look(r, now); if (!w) return { wake: null, bed: null };
  const f = w.incl.filter(k => r.days[k]).map(k => r.days[k].first), l = w.done.filter(k => r.days[k]).map(k => r.days[k].last);
  return { wake: f.length >= MIN_DAYS ? median(f) : null, bed: l.length >= MIN_DAYS ? median(l) : null };
}
export function findings(r: Rhythm, now: number): Finding[] {
  const w = look(r, now); if (!w) return [];
  const { incl, done } = w, has = (k: string) => r.days[k] !== undefined, out: Finding[] = [];
  const add = (id: FindingId, text: string, n: number, win: string[]) => { if (n >= MIN_DAYS && win.length) out.push({ id, text, n, of: win.length, since: win[0], early: n < EARLY_BELOW && !COUNTED.includes(id) }); };
  const usedIncl = incl.filter(has), usedDone = done.filter(has), { wake, bed } = learnedHours(r, now);
  if (wake !== null) add('first', `You usually arrive around ${clockText(wake)}.`, usedIncl.length, incl);
  if (bed !== null) add('last', `Your last visit is usually around ${clockText(bed)}.`, usedDone.length, done);
  const week = done.slice(-7), lateK = week.filter(k => has(k) && r.days[k].last >= 1500).length;
  if (lateK >= 2) add('late', `${lateK} nights this week you were here after 01:00.`, week.filter(has).length, week);
  const wk = usedIncl.filter(isWeekend), wd = usedIncl.filter(k => !isWeekend(k));
  if (wk.length >= 2 && wd.length >= 3) {
    const diff = median(wk.map(k => r.days[k].first)) - median(wd.map(k => r.days[k].first));
    if (Math.abs(diff) >= 45) add('weekend', `Weekends start ${Math.abs(diff)} min ${diff > 0 ? 'later' : 'earlier'} than weekdays.`, usedIncl.length, incl);
  }
  const share: Record<string, number> = { morning: 0, afternoon: 0, evening: 0, night: 0 }; let total = 0, withTime = 0;
  for (const k of usedDone) { const s = r.days[k].sec.reduce((a, b) => a + b, 0); if (s > 0) withTime++; total += s; r.days[k].sec.forEach((v, h) => { share[partOf(h)] += v; }); }
  const top = PARTS.map(([p]) => p).reduce((a, b) => share[b] > share[a] ? b : a);
  // A tie is not a finding: the top two parts must differ by 5 points of the total.
  const second = Math.max(...PARTS.map(([p]) => p).filter(p => p !== top).map(p => share[p]));
  if (total > 0 && share[top] / total >= 0.4 && (share[top] - second) / total >= 0.05) add('part', `Most of our time is in the ${top}.`, withTime, done);
  const missed = done.length - usedDone.length;
  if (missed >= 2 && done.length >= 7) add('gaps', `${missed} days without a visit in the last ${done.length}.`, usedDone.length, done);
  let run = 0, best = 0; for (const k of incl) { run = has(k) ? run + 1 : 0; best = Math.max(best, run); }
  if (best >= 4) add('run', `Longest run: ${best} days in a row.`, usedIncl.length, incl);
  // Room is kept for what the owner told the dog: at most one answers finding and one real-dog finding take their slots first; visit findings fill the rest, in order.
  const extra: Finding[] = [], own = (id: FindingId, text: string, days: string[]) => { if (days.length >= MIN_DAYS && incl.length) extra.push({ id, text, n: days.length, of: incl.length, since: days[0], early: false }); };
  const asked = (q: AskId) => usedIncl.filter(k => r.days[k].ask?.[q] !== undefined);
  const sl = asked('sleep'), ou = asked('out');
  if (sl.length >= MIN_DAYS && sl.length >= ou.length) own('asked-sleep', `You slept well on ${sl.filter(k => r.days[k].ask!.sleep === 2).length} of ${sl.length} days I asked.`, sl);
  else if (ou.length >= MIN_DAYS) own('asked-out', `By early afternoon you had been outside on ${ou.filter(k => r.days[k].ask!.out === 1).length} of ${ou.length} days I asked.`, ou);
  // `since` is the first day asked or logged inside the window, not the window's first day.
  const logged = (kind: 'walk' | 'meal') => usedIncl.filter(k => r.days[k].real?.[kind]?.length), firstOf = (k: string, kind: 'walk' | 'meal') => Math.min(...r.days[k].real![kind]!);
  const rw = logged('walk'), rm = logged('meal');
  if (rw.length >= MIN_DAYS) own('real-walk', `The first real walk of the day is usually around ${clockText(median(rw.map(k => firstOf(k, 'walk'))))}.`, rw);
  else if (rm.length >= MIN_DAYS) own('real-meal', `The first real meal of the day is usually around ${clockText(median(rm.map(k => firstOf(k, 'meal'))))}.`, rm);
  // Walk together shares the real-dog slot: it speaks only when no real walk or meal does. Days with at least a minute of movement, counted in whole minutes.
  else { const mv = usedIncl.filter(k => (r.days[k].moved ?? 0) >= MOVED_DAY_MIN); if (mv.length >= MIN_DAYS) own('moved', `You were on the move for ${Math.floor(mv.reduce((a, k) => a + r.days[k].moved!, 0) / 60)} min of our walks.`, mv); }
  return [...out.slice(0, MAX_SHOWN - extra.length), ...extra];
}

/** Flat steps for the week grid: 0 none, 1 under a minute, 2 under five, 3 five or more. */
export const level = (sec: number): 0 | 1 | 2 | 3 => sec <= 0 ? 0 : sec < 60 ? 1 : sec < 300 ? 2 : 3;
export interface GridRow { key: string; short: string; name: string; levels: (0 | 1 | 2 | 3)[]; said: string }
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** The last 7 owner-days, newest last. A row's 24 cells run in owner-day order, 04:00 first, so a late night stays inside its own day. */
export function weekGrid(r: Rhythm, now: number): GridRow[] {
  return recentDays(now, 7).map(key => {
    const { y, m, d } = parseKey(key), name = WEEKDAYS[new Date(y, m - 1, d, 12).getDay()], sec = r.days[key]?.sec;
    const levels = Array.from({ length: 24 }, (_, i) => level(sec ? sec[(DAY_START_H + i) % 24] : 0));
    const spans: string[] = [];
    for (let i = 0; i < 24; i++) if (levels[i] && !levels[i - 1]) { let j = i; while (levels[j + 1]) j++; spans.push(`${pad((DAY_START_H + i) % 24)}:00 to ${pad((DAY_START_H + j + 1) % 24)}:00`); }
    return { key, short: name.slice(0, 3), name, levels, said: `${name}: ${spans.length ? `active ${spans.join(' and ')}` : 'no activity'}` };
  });
}

/** A fixed example: 14 days from Tue 1 Dec 2026, 3 and 4 Dec missing, weekends later, two late nights. A pure function of nothing; never stored. */
export const SAMPLE_NOW = new Date(2026, 11, 14, 12).getTime();
function buildSample(): Rhythm {
  const days: Record<string, RhythmDay> = {};
  for (let i = 0; i < 14; i++) {
    if (i === 2 || i === 3) continue; // 3 and 4 Dec: no visit
    const t = new Date(2026, 11, 1 + i, 12), key = `2026-12-${pad(1 + i)}`, wkend = t.getDay() === 0 || t.getDay() === 6, today = i === 13, late = i === 7 || i === 10;
    const sec = Array<number>(24).fill(0);
    sec[wkend ? 9 : 7] = 180; sec[wkend ? 10 : 8] = 120; sec[13] = 120;
    if (!today) { sec[19] = 300; sec[20] = 900; sec[21] = 1200; sec[22] = 420; }
    if (late) { sec[23] = 600; sec[0] = 420; sec[1] = 120; }
    const first = (wkend ? 540 : 450) + (i * 7) % 15;
    days[key] = { sec, first, last: today ? 750 : late ? 1505 + i : 1350 + (i * 5) % 20, opens: 2 };
    // What the owner told the dog: sleep asked on 7 days (4 slept well), outside asked on 4, a real walk logged on 6 and a meal on 5.
    if ([0, 1, 5, 6, 8, 9, 12].includes(i)) days[key].ask = { sleep: [0, 1, 5, 9].includes(i) ? 2 : 1 };
    else if ([4, 10, 11, 13].includes(i)) days[key].ask = { out: i === 10 || i === 13 ? 1 : 0 };
    if ([0, 1, 4, 6, 8, 12].includes(i)) days[key].real = { walk: [first + 40 + (i * 3) % 12] };
    if ([0, 4, 5, 8, 9].includes(i)) days[key].real = { ...days[key].real, meal: [first + 20] };
  }
  return { v: 1, since: new Date(2026, 11, 1, 7).getTime(), days };
}
export const SAMPLE_RHYTHM: Rhythm = buildSample();

export const evidence = (f: Finding): string =>
  ASKED.includes(f.id) ? `${f.n} days asked · since ${monthDay(f.since)}` : REAL.includes(f.id) ? `${f.n} days logged · since ${monthDay(f.since)}` :
  `${COUNTED.includes(f.id) ? `${f.n} days recorded of the last ${f.of}` : `${f.n} of ${f.of} days`} · since ${monthDay(f.since)}`;
/** Days in the window `findings` looks at that have anything on record. */
export function recentRecorded(r: Rhythm, now: number): number { const w = look(r, now); return w ? w.incl.filter(k => r.days[k] !== undefined).length : 0; }

// FOLLOW MY HOURS: the dog's bedtime and wake time taken from the owner's own days. Finished days only (today is just starting when a visit begins).
export const FOLLOW_DAYS = 14, FOLLOW_MIN = 7, WAKE_RANGE = [240, 600] as const, BED_RANGE = [1200, 1500] as const;
const finished = (r: Rhythm, count: number, now: number) => { const t = ownerDay(now), have = Object.keys(r.days).sort(); return have.length ? recentDays(now, count + 1).filter(k => k !== t && k >= have[0]) : []; };
const to30 = (m: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, Math.round(m / 30) * 30));
/** Recorded days among the last 14 finished owner-days. */
export const followCount = (r: Rhythm, now: number): number => finished(r, FOLLOW_DAYS, now).filter(k => r.days[k]).length;
/** Wake half an hour before the median first visit, bed half an hour after the median last, each to the nearest 30 and inside what the controls can show. Null under 7 recorded days. */
export function followHours(r: Rhythm, now: number): { wake: number; bed: number; n: number } | null {
  const used = finished(r, FOLLOW_DAYS, now).filter(k => r.days[k]);
  if (used.length < FOLLOW_MIN) return null;
  return { wake: to30(median(used.map(k => r.days[k].first)) - 30, WAKE_RANGE), bed: to30(median(used.map(k => r.days[k].last)) + 30, BED_RANGE), n: used.length };
}
/** On when chosen; when never chosen, on only while the owner has not set their own hours (`atDefaults`). */
export const followOn = (r: Rhythm, dogId: string, atDefaults: boolean): boolean => r.follow?.[dogId] ?? atDefaults;

// REMINDERS AT YOUR HOUR: a reminder time waits for an hour the owner is usually around. An hour is usual when it has active seconds on
// 40% or more of the recorded days among the last 14 finished owner-days, and only with at least 7 recorded days. Pure; the time only ever moves later.
export const USUAL_SHARE_PCT = 40, USUAL_REACH_MS = 3 * 3_600_000;
/** A moved reminder starts between 07:00 and 20:00 local, so a reminder is never thinned to a short evening window. */
export const MOVE_FROM_H = 7, MOVE_TO_H = 20;
/** The 24 local clock hours, true where the hour is usual; null under 7 recorded days. Integer arithmetic: 40% is exactly 2 in 5. */
function usualHours(r: Rhythm, now: number): boolean[] | null {
  const used = finished(r, FOLLOW_DAYS, now).filter(k => r.days[k]);
  if (used.length < FOLLOW_MIN) return null;
  return Array.from({ length: 24 }, (_, h) => used.filter(k => r.days[k].sec[h] > 0).length * 100 >= used.length * USUAL_SHARE_PCT);
}
/** Whether a reminder could ever move: 7 or more recorded days among the last 14 finished, and a usual hour from 07:00 to 20:00. */
export const hasUsualHours = (r: Rhythm, now: number): boolean => !!usualHours(r, now)?.some((u, h) => u && h >= MOVE_FROM_H && h <= MOVE_TO_H);
/** `at`, or the start of the first usual clock hour after it when that is within 3 hours. Never earlier than `at`. Local wall-clock fields, so a clock-change night cannot move it by more than 3 hours or backwards. */
export function preferUsualHour(at: number, r: Rhythm, now: number): number {
  const usual = Number.isFinite(at) ? usualHours(r, now) : null;
  if (!usual || usual[new Date(at).getHours()]) return at;
  const a = new Date(at);
  let s = new Date(a.getFullYear(), a.getMonth(), a.getDate(), a.getHours() + 1, 0, 0, 0).getTime();
  while (s > at && s <= at + USUAL_REACH_MS) {
    const d = new Date(s);
    if (usual[d.getHours()]) return s;
    const n = new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + 1, 0, 0, 0).getTime();
    if (!(n > s)) break;
    s = n;
  }
  return at;
}

// A MATCHING CHARACTER: computed live from the last 28 finished days, never stored.
export type ChronoId = 'weekender' | 'night-owl' | 'early-bird' | 'clockwork' | 'free-spirit';
export interface Chrono { id: ChronoId; label: string; line: string; n: number; of: number; since: string }
const CHRONO: Record<ChronoId, [string, string]> = {
  'weekender': ['Weekender', 'Weekender: saves the best of the week for the weekend.'],
  'night-owl': ['Night owl', 'Night owl: wide awake when the house is quiet.'],
  'early-bird': ['Early bird', 'Early bird: up before the kettle.'],
  'clockwork': ['Clockwork', 'Clockwork: could set a watch by you.'],
  'free-spirit': ['Free spirit', 'Free spirit: never the same day twice.'],
};
export function chronotype(r: Rhythm, now: number): Chrono | null {
  const win = finished(r, 28, now), used = win.filter(k => r.days[k]);
  if (used.length < 14) return null;
  const sum = (ks: string[]) => ks.reduce((a, k) => a + r.days[k].sec.reduce((x, y) => x + y, 0), 0), total = sum(used), firsts = used.map(k => r.days[k].first).sort((a, b) => a - b);
  const q = (p: number) => firsts[Math.round((firsts.length - 1) * p)];
  const id: ChronoId = total > 0 && sum(used.filter(isWeekend)) / total >= 0.6 ? 'weekender'
    : median(used.map(k => r.days[k].last)) >= 1410 ? 'night-owl'
    : median(firsts) <= 420 ? 'early-bird'
    : q(0.75) - q(0.25) <= 30 ? 'clockwork' : 'free-spirit';
  return { id, label: CHRONO[id][0], line: CHRONO[id][1], n: used.length, of: win.length, since: win[0] };
}
export const chronoEvidence = (c: Chrono): string => `${c.n} of ${c.of} days · since ${monthDay(c.since)}`;

// GREETINGS: said once, on the first visit of the owner-day, from at least 7 recorded days of the last 14, in place of the plain return line
// when the last visit before this one was within 36 hours (after a longer absence the dog "missed you" and nothing replaces it).
export interface RhythmGreeting { id: 'late-nights' | 'not-expected' | 'waiting'; text: string }
export const GREETING_GAP_H = 36;
const daysBetween = (a: string, b: string) => { const p = parseKey(a), q2 = parseKey(b); return Math.round((new Date(q2.y, q2.m - 1, q2.d, 12).getTime() - new Date(p.y, p.m - 1, p.d, 12).getTime()) / 86_400_000); };
/** Was there a visit earlier today? The memory may or may not already hold this visit (`addOpen` runs about now): two opens, or one open that began before this minute, is an earlier visit. */
export function visitedEarlier(r: Rhythm, now: number): boolean {
  const d = r.days[ownerDay(now)]; if (!d) return false;
  return d.opens >= 2 || (d.opens === 1 && d.first < minuteOf(now) - 2);
}
/** Hours since the last visit on an earlier owner-day, or null when there is none. */
export function hoursSinceLastVisit(r: Rhythm, now: number): number | null {
  const today = ownerDay(now), prev = Object.keys(r.days).filter(k => k < today).sort().pop();
  if (!prev) return null;
  const { y, m, d } = parseKey(prev);
  return (now - new Date(y, m - 1, d, 0, r.days[prev].last).getTime()) / 3_600_000;
}
export function rhythmGreeting(r: Rhythm, now: number, name: string): RhythmGreeting | null {
  const used = finished(r, 14, now).filter(k => r.days[k]);
  if (used.length < FOLLOW_MIN || visitedEarlier(r, now)) return null;
  const gap = hoursSinceLastVisit(r, now);
  if (gap === null || gap > GREETING_GAP_H) return null;
  const today = ownerDay(now), said = r.lastSaid ?? {}, mins = minuteOf(now), hour = new Date(now).getHours(), arrive = median(used.map(k => r.days[k].first));
  // Distance on the 24-hour clock: owner-day minutes do not wrap at 04:00, so 03:50 and 04:10 are 20 minutes apart, not 1420.
  const away = Math.abs(mins - arrive), apart = Math.min(away, 1440 - away);
  const lateK = finished(r, 7, now).filter(k => r.days[k] && r.days[k].last >= 1500).length;
  const lastLate = said['late-nights'];
  if (lateK >= 3 && !(lastLate && daysBetween(lastLate, today) < 7)) return { id: 'late-nights', text: `${lateK} late nights this week. ${name} stayed up with you.` };
  if (said['waiting'] !== today && apart <= 30) return { id: 'waiting', text: `${name} was waiting. You usually come about now.` };
  if (said['not-expected'] !== today && apart > 120 && used.every(k => r.days[k].sec[hour] <= 0)) return { id: 'not-expected', text: `${name} did not expect you at ${clockText(mins)}. You are usually here around ${clockText(arrive)}.` };
  return null;
}
