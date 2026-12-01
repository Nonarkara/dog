import { publicFile } from './portal';

const FULL_ATLAS_LOAD_MS = 6_000;
const LITE_ATLAS_LOAD_MS = 15_000;

export function readMotionImage(source: string, signal: AbortSignal): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const image = new Image();
    const settle = () => {
      window.clearTimeout(deadline);
      signal.removeEventListener('abort', abort);
      image.onload = image.onerror = null;
    };
    const fail = (reason: unknown) => {
      settle();
      image.removeAttribute('src');
      reject(reason);
    };
    const abort = () => fail(signal.reason);
    const wait = source.endsWith('-lite.webp') ? LITE_ATLAS_LOAD_MS : FULL_ATLAS_LOAD_MS;
    const deadline = window.setTimeout(() => fail(new Error('Motion artwork took too long to load')), wait);
    signal.addEventListener('abort', abort, { once: true });
    image.onload = () => {
      settle();
      resolve(image);
    };
    image.onerror = () => fail(new Error('Motion artwork could not load'));
    image.src = source;
  });
}

/** Both editions contain the same frames with the same registration. */
export async function loadMotionAtlas<T>(
  name: string,
  fullSizeSupported: boolean,
  signal: AbortSignal,
  read: (source: string, signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const dataSaver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const load = (lite: boolean) => read(publicFile(`dogs/motion/${name}-motion${lite ? '-lite' : ''}.webp`), signal);
  signal.throwIfAborted();
  if (fullSizeSupported && !dataSaver) {
    try {
      return await load(false);
    } catch {
      signal.throwIfAborted();
    }
  }
  return load(true);
}
