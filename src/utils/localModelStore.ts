export const localModelPrefix = 'local-model:';
export const isLocalModel = (url?: string) => !!url?.startsWith(localModelPrefix);
export const isLegacyModel = (url?: string) => !!url?.startsWith('blob:');

function modelRequest<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tdc-local-models', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('files');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      try {
        const tx = db.transaction('files', mode);
        const request = run(tx.objectStore('files'));
        tx.oncomplete = () => { db.close(); resolve(request.result); };
        tx.onabort = () => { db.close(); reject(tx.error); };
      } catch (error) {
        db.close();
        reject(error);
      }
    };
  });
}

interface StoredModel {
  bytes: ArrayBuffer;
  name: string;
  type: string;
  lastModified: number;
}

export async function readLocalModel(url: string) {
  const saved = await modelRequest<StoredModel | undefined>('readonly', store => store.get(url));
  return saved && new File([saved.bytes], saved.name, { type: saved.type, lastModified: saved.lastModified });
}

export async function writeLocalModel(file: File) {
  const url = localModelPrefix + crypto.randomUUID();
  const stored: StoredModel = {
    bytes: await file.arrayBuffer(),
    name: file.name,
    type: file.type,
    lastModified: file.lastModified,
  };
  await modelRequest('readwrite', store => store.add(stored, url));
  return url;
}

export async function removeLocalModel(url?: string) {
  if (url && isLocalModel(url)) await modelRequest('readwrite', store => store.delete(url));
}

export function sameOriginModelUrl(value: string): string | undefined {
  try {
    const url = new URL(value, location.href);
    if (url.origin === location.origin && /^https?:$/.test(url.protocol) && !url.username && !url.password) return url.href;
  } catch { /* An invalid URL is handled beside the field. */ }
}
