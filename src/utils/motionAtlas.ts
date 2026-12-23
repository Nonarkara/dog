import { LinearFilter, NoColorSpace, TextureLoader, type Texture } from 'three';
import { hasFlow } from '../components/parkMotion';
import { publicFile } from './portal';

const FULL_ATLAS_LOAD_MS = 6_000;
/** The small sheet may take as long as it needs while bytes keep arriving. Only silence this long gives up. */
const LITE_ATLAS_SILENCE_MS = 15_000;
/** A dog that cannot walk yet tries again, then again more patiently. */
const LITE_ATLAS_RETRY_MS = [5_000, 20_000, 60_000];

/** The file itself, not an image element: only file data can be decoded away from the page's thread. */
export async function readMotionFile(source: string, signal: AbortSignal): Promise<Blob> {
  signal.throwIfAborted();
  const request = new AbortController();
  const abort = () => request.abort(signal.reason);
  signal.addEventListener('abort', abort, { once: true });
  const lite = source.endsWith('-lite.webp');
  const expire = () => window.setTimeout(() => request.abort(new Error('Motion artwork took too long to load')), lite ? LITE_ATLAS_SILENCE_MS : FULL_ATLAS_LOAD_MS);
  let deadline = expire();
  try {
    const response = await fetch(source, { signal: request.signal });
    // A missing file can come back as the app's own page.
    if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) throw new Error('Motion artwork could not load');
    if (!lite || !response.body) return await response.blob();
    const reader = response.body.getReader(), parts: Uint8Array<ArrayBuffer>[] = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return new Blob(parts, { type: 'image/webp' });
      parts.push(value);
      window.clearTimeout(deadline);
      deadline = expire();
    }
  } finally {
    window.clearTimeout(deadline);
    signal.removeEventListener('abort', abort);
  }
}

/** Some browsers accept the flip option and ignore it, which would hang the dog upside down. Ask with two pixels. */
let flips: Promise<boolean> | undefined;
const canFlip = () => (flips ??= (async () => {
  const probe = new ImageData(new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]), 1, 2);
  const flipped = await createImageBitmap(probe, { imageOrientation: 'flipY' });
  const context = document.createElement('canvas').getContext('2d')!;
  context.drawImage(flipped, 0, 0);
  flipped.close();
  return context.getImageData(0, 0, 1, 1).data[2] > 128;
})().catch(() => false));

type Picture = HTMLImageElement | ImageBitmap;
export interface PreparedSheet {
  /** What to hand the GPU. `flipY` is what the texture must be told about it. */
  sheet: Picture;
  flipY: boolean;
  /** A small copy for reading pixels: outlines and touch masks. */
  small: Picture;
}
async function asImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}
/**
 * Decode a movement sheet in the background. Reading and uploading it as an image
 * element froze the dog for most of a second on a phone-speed processor.
 */
export async function prepareSheet(file: Blob, width: number, height: number, signal: AbortSignal): Promise<PreparedSheet> {
  signal.throwIfAborted();
  try {
    if (!(await canFlip())) throw new Error('This browser cannot flip a bitmap');
    const [sheet, small] = await Promise.all([
      createImageBitmap(file, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }),
      createImageBitmap(file, { resizeWidth: width, resizeHeight: height, resizeQuality: 'medium' }),
    ]);
    // A full sheet is about 50 MB decoded. Kept while the scene lives, in case the GPU asks for it again.
    const release = () => { sheet.close(); small.close(); };
    if (signal.aborted) release();
    else signal.addEventListener('abort', release, { once: true });
    return { sheet, flipY: false, small };
  } catch {
    const image = await asImage(file);
    return { sheet: image, flipY: true, small: image };
  }
}

/** How every part of the dog travels between drawings. Optional: without it he holds each drawing. */
export async function loadMotionMap(name: string, signal: AbortSignal): Promise<Texture | null> {
  if (!hasFlow(name)) return null;
  try {
    const map = await new TextureLoader().loadAsync(publicFile(`dogs/motion/${name}-flow.webp`));
    map.colorSpace = NoColorSpace; map.generateMipmaps = false; map.minFilter = map.magFilter = LinearFilter;
    if (signal.aborted) { map.dispose(); return null; }
    return map;
  } catch { return null; }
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
  for (const wait of LITE_ATLAS_RETRY_MS) {
    try {
      return await load(true);
    } catch {
      signal.throwIfAborted();
      await new Promise<void>(resolve => {
        const done = () => { window.clearTimeout(timer); signal.removeEventListener('abort', done); resolve(); };
        const timer = window.setTimeout(done, wait);
        signal.addEventListener('abort', done);
      });
      signal.throwIfAborted();
    }
  }
  return load(true);
}
