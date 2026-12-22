/**
 * WALK TOGETHER — is the phone moving? Pure part first, the listener below.
 * One question only: has the acceleration been shaking over the last two seconds. It is not a step count and keeps no trace.
 */
// ponytail: one threshold; phones differ, so this is the tuning knob.
// It is the RMS deviation of the acceleration vector over the window: about 0.85 m/s² of swing on any one axis (a single-axis sine of amplitude A reads A/√2).
export const MOVE_SD = 0.6;
export const WINDOW_MS = 2000;
/** A throttled sensor gives a few samples in two seconds; that says nothing about movement. */
export const MIN_SAMPLES = 6;
/** Moving minutes inside one outing that count as a real walk. */
export const WALK_MIN_SEC = 300;

export type Vec = [number, number, number];

/** Population standard deviation. */
export const sd = (a: number[]): number => {
  if (!a.length) return 0;
  const m = a.reduce((x, y) => x + y, 0) / a.length;
  return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length);
};

/**
 * RMS deviation of the vector from a straight line through the window, per axis: sqrt(var_x + var_y + var_z).
 * The line takes out gravity whichever way the phone lies and a slow tilt (a ramp is a line); a swing, which comes back on itself, stays.
 * So `acceleration` (gravity removed) and `accelerationIncludingGravity` read the same.
 */
export function spread(s: { t: number; v: Vec }[]): number {
  const n = s.length; if (n < 3) return 0;
  const tm = s.reduce((a, p) => a + p.t, 0) / n, stt = s.reduce((a, p) => a + (p.t - tm) ** 2, 0);
  let sum = 0;
  for (let k = 0; k < 3; k++) {
    const m = s.reduce((a, p) => a + p.v[k], 0) / n, slope = stt > 0 ? s.reduce((a, p) => a + (p.t - tm) * (p.v[k] - m), 0) / stt : 0;
    sum += s.reduce((a, p) => a + (p.v[k] - m - slope * (p.t - tm)) ** 2, 0) / n;
  }
  return Math.sqrt(sum);
}

/** Feed it samples in time order. `push` returns the seconds of movement this sample adds: 0 when still. */
export function createDetector() {
  let samples: { t: number; v: Vec }[] = [], last = -Infinity;
  return {
    push(t: number, v: Vec): number {
      if (!Number.isFinite(t) || !v.every(Number.isFinite) || t < last) return 0;
      samples.push({ t, v }); samples = samples.filter(s => s.t > t - WINDOW_MS);
      const dt = last === -Infinity ? 0 : t - last; last = t;
      return samples.length >= MIN_SAMPLES && spread(samples) > MOVE_SD ? dt / 1000 : 0;
    },
  };
}

/** A still gap longer than this ends a stretch of movement. */
// ponytail: one gap; a stop at a crossing stays inside the stretch, a knock ten minutes before the walk does not. Widen it if walks with long stops get stamped late.
export const STRETCH_GAP_MS = 120_000;

/** One outing: moving seconds add up, and the walk is counted once, when they first reach five minutes. */
export function createOutingTally() {
  type Stretch = { start: number; sec: number };
  let moved = 0, counted = false, last = 0, cur: Stretch | null = null, best: Stretch | null = null;
  return {
    /** True exactly once per outing. `t` is the time of the reading that added `sec`. */
    add(sec: number, t = 0): boolean {
      if (!(sec > 0)) return false;
      if (!cur || t - last > STRETCH_GAP_MS) cur = { start: t - sec * 1000, sec: 0 };
      cur.sec += sec; last = t;
      if (!best || cur.sec > best.sec) best = cur;
      moved += sec;
      if (!counted && moved >= WALK_MIN_SEC) { counted = true; return true; }
      return false;
    },
    get moved() { return moved; },
    /** When this outing's longest stretch of movement began (ms), the earlier one on a tie, or null. A knock long before the walk does not set it. */
    get began() { return best ? best.start : null; },
  };
}

/** The acceleration vector of one reading: `acceleration` when it holds three real numbers, else the gravity-including one, else null (a desktop browser fires one empty event). */
export function vector(e: { acceleration?: { x: number | null; y: number | null; z: number | null } | null; accelerationIncludingGravity?: { x: number | null; y: number | null; z: number | null } | null }): Vec | null {
  const real = (v: { x: number | null; y: number | null; z: number | null } | null | undefined): Vec | null => v && [v.x, v.y, v.z].every(n => typeof n === 'number' && Number.isFinite(n)) ? [v.x!, v.y!, v.z!] : null;
  return real(e.acceleration) ?? real(e.accelerationIncludingGravity);
}

/** Phones only: a desktop browser defines the event but has no sensor, and shows no switch. */
export const motionSupported = (): boolean => {
  try { return 'DeviceMotionEvent' in window && !!window.matchMedia?.('(pointer: coarse)').matches; } catch { return false; }
};
/** iOS asks for permission, and only from a tap. */
export const needsPermission = (): boolean => typeof (window as unknown as { DeviceMotionEvent?: { requestPermission?: unknown } }).DeviceMotionEvent?.requestPermission === 'function';
export const requestPermission = async (): Promise<boolean> => {
  try { return (await (window as unknown as { DeviceMotionEvent: { requestPermission: () => Promise<string> } }).DeviceMotionEvent.requestPermission()) === 'granted'; } catch { return false; }
};
/** Listen to the sensor; returns the stop function. */
export function listenMotion(onSample: (v: Vec, t: number) => void): () => void {
  const h = (e: DeviceMotionEvent) => { const v = vector(e); if (v !== null) onSample(v, Date.now()); };
  window.addEventListener('devicemotion', h);
  return () => window.removeEventListener('devicemotion', h);
}
