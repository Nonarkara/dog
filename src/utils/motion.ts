/**
 * WALK TOGETHER — is the phone moving? Pure part first, the listener below.
 * One question only: has the acceleration been shaking over the last two seconds. It is not a step count and keeps no trace.
 */
export const MOVE_SD = 0.6; // ponytail: one threshold; phones differ, so this is the tuning knob
export const WINDOW_MS = 2000;
/** A throttled sensor gives a few samples in two seconds; that says nothing about movement. */
export const MIN_SAMPLES = 6;
/** Moving minutes inside one outing that count as a real walk. */
export const WALK_MIN_SEC = 300;

/** Population standard deviation. */
export const sd = (a: number[]): number => {
  if (!a.length) return 0;
  const m = a.reduce((x, y) => x + y, 0) / a.length;
  return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length);
};

/** Feed it samples in time order. `push` returns the seconds of movement this sample adds: 0 when still. */
export function createDetector() {
  let samples: { t: number; a: number }[] = [], last = -Infinity;
  return {
    push(t: number, a: number): number {
      if (!Number.isFinite(t) || !Number.isFinite(a) || t < last) return 0;
      samples.push({ t, a }); samples = samples.filter(s => s.t > t - WINDOW_MS);
      const dt = last === -Infinity ? 0 : t - last; last = t;
      return samples.length >= MIN_SAMPLES && sd(samples.map(s => s.a)) > MOVE_SD ? dt / 1000 : 0;
    },
  };
}

/** One outing: moving seconds add up, and the walk is counted once, when they first reach five minutes. */
export function createOutingTally() {
  let moved = 0, counted = false;
  return {
    /** True exactly once per outing. */
    add(sec: number): boolean {
      if (!(sec > 0)) return false;
      moved += sec;
      if (!counted && moved >= WALK_MIN_SEC) { counted = true; return true; }
      return false;
    },
    get moved() { return moved; },
  };
}

/** Acceleration magnitude of one reading, or null when the reading holds no real numbers (a desktop browser fires one empty event). */
export function magnitude(e: { acceleration?: { x: number | null; y: number | null; z: number | null } | null; accelerationIncludingGravity?: { x: number | null; y: number | null; z: number | null } | null }): number | null {
  const real = (v: { x: number | null; y: number | null; z: number | null } | null | undefined) => v && [v.x, v.y, v.z].every(n => typeof n === 'number' && Number.isFinite(n)) ? Math.hypot(v.x!, v.y!, v.z!) : null;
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
export function listenMotion(onSample: (a: number, t: number) => void): () => void {
  const h = (e: DeviceMotionEvent) => { const a = magnitude(e); if (a !== null) onSample(a, Date.now()); };
  window.addEventListener('devicemotion', h);
  return () => window.removeEventListener('devicemotion', h);
}
