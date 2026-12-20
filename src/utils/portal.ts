/// <reference types="vite/client" />

export const portalPlay = import.meta.env?.MODE === 'portal';
export const hostedGame = 'https://dog.nonarkara.org/';

export function publicFile(path: string): string {
  return (import.meta.env?.BASE_URL ?? '/') + path;
}

const session = new Map<string, string>();

/** A portal frame can play with storage disabled or an opaque origin. */
export const gameStorage = {
  getItem(key: string): string | null {
    return portalPlay ? session.get(key) ?? null : localStorage.getItem(key);
  },
  setItem(key: string, value: string): void {
    if (portalPlay) session.set(key, value);
    else localStorage.setItem(key, value);
  },
  removeItem(key: string): void {
    if (portalPlay) session.delete(key);
    else localStorage.removeItem(key);
  },
};
