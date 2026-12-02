// ---------------------------------------------------------------------------
// Persistência local via IndexedDB
//
// v1 gravava o app inteiro numa chave só (`kv/state`). A partir da v2 cada
// página, bloco e histórico de versões tem o seu registro, e as imagens ficam
// como Blob na store `assets`, gravadas uma vez só.
// ---------------------------------------------------------------------------

const DB_NAME = 'anotadin-db';
const DB_VERSION = 2;

export const KV = 'kv';
export const PAGES = 'pages';
export const BLOCKS = 'blocks';
export const VERSIONS = 'versions';
export const ASSETS = 'assets';
const ALL_STORES = [KV, PAGES, BLOCKS, VERSIONS, ASSETS];

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const name of ALL_STORES) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Falha ao abrir o IndexedDB'));
  });
  return dbPromise;
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function dbGet<T>(key: string): Promise<T | undefined> {
  const db = await openDb();
  return request(db.transaction(KV, 'readonly').objectStore(KV).get(key)) as Promise<T | undefined>;
}

/** Lê uma store inteira como mapa chave → valor. */
export async function dbReadAll<T>(store: string): Promise<Map<string, T>> {
  const db = await openDb();
  const os = db.transaction(store, 'readonly').objectStore(store);
  const [keys, values] = await Promise.all([request(os.getAllKeys()), request(os.getAll())]);
  const out = new Map<string, T>();
  keys.forEach((k, i) => out.set(String(k), values[i] as T));
  return out;
}

export interface DbWrite {
  store: string;
  key: string;
  /** `undefined` apaga o registro. */
  value: unknown;
}

/** Grava (e apaga) tudo numa única transação: ou entra tudo, ou nada. */
export async function dbCommit(writes: DbWrite[]): Promise<void> {
  if (writes.length === 0) return;
  const db = await openDb();
  const stores = [...new Set(writes.map((w) => w.store))];
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, 'readwrite');
    for (const w of writes) {
      const os = tx.objectStore(w.store);
      if (w.value === undefined) os.delete(w.key);
      else os.put(w.value, w.key);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Transação abortada'));
  });
}
