// Two generations per large save. Commit both in the same transaction.
export const HISTORY = 'hon-kiem.history.v1';
export const OFFLINE = 'hon-kiem.offline.v1';
const STORE = 'records';
export const slots = [OFFLINE,OFFLINE+'.2',OFFLINE+'.3'];
const keys = [HISTORY,...slots];
const earlier = new Map<string,string>();
export const previousSave=(key:string)=>earlier.get(key) ?? null;
const cache = new Map<string, string | null>();
let db: IDBDatabase | undefined;
let pending = Promise.resolve(true);
const fallback = (key: string) => key + '.pending';
export function readLarge(key: string): string | null {
  if (cache.has(key)) return cache.get(key) ?? null;
  const queued = localStorage.getItem(fallback(key));
  return queued === 'deleted' ? null : queued ?? localStorage.getItem(key);
}
function valid(key: string, value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const data = JSON.parse(value);
    return key === HISTORY ? Array.isArray(data?.entries) && !!data.mastery :
      typeof data?.rules === 'string' && typeof data.tape === 'string' && Number.isSafeInteger(data.ticks);
  } catch { return false; }
}
function transaction(changes: [string, string | null][]): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const tx = db!.transaction(STORE, 'readwrite');
    tx.oncomplete = () => resolve(true);
    tx.onabort = () => resolve(false);
    const store = tx.objectStore(STORE);
    for (const [key, value] of changes) {
      const before = store.get(key);
      before.onsuccess = () => {
        if (value === null) {
          store.delete(key);
          store.delete(key + '.previous');
        } else {
          if (before.result!==value && valid(key, before.result)) store.put(before.result, key + '.previous');
          store.put(value, key);
        }
      };
    }
  }).catch(() => false);
}

export async function initSaves(): Promise<void> {
  if (db || typeof indexedDB === 'undefined') return;
  try {
    const connection = await new Promise<IDBDatabase>((resolve,reject) => {
      const req = indexedDB.open('hon-kiem-saves', 1);
      const timeout = setTimeout(() => reject(Error('Storage unavailable')), 4000);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onerror = () => { clearTimeout(timeout); reject(req.error); };
      req.onsuccess = () => { clearTimeout(timeout); resolve(req.result); };
    });
    const data = await Promise.all(keys.map(async key => {
      const store = connection.transaction(STORE).objectStore(STORE);
      const get = (name: string) => new Promise<unknown>((resolve,reject) => {
        const read = store.get(name);
        read.onsuccess = () => resolve(read.result);
        read.onerror = () => reject(read.error);
      });
      const [current, previous] = await Promise.all([get(key), get(key + '.previous')]);
      if(typeof previous==='string' && valid(key,previous)) earlier.set(key,previous);
      const backup = localStorage.getItem(fallback(key));
      const old = localStorage.getItem(key);
      const value = backup === 'deleted' ? null : [backup,current,previous,old].find(v => valid(key,v)) ?? null;
      return { key, value: value as string | null, migrate: backup !== null || value !== (current ?? null) };
    }));
    db = connection;
    connection.onversionchange = () => { connection.close(); db = undefined; cache.clear(); };
    for (const {key,value,migrate} of data) {
      cache.set(key,value);
      if (migrate) writeLarge(key,value);
    }
    await pending;
  } catch { /* Old saves remain readable in private mode. */ }
}

export function writeLarge(key: string, value: string | null): void {
  if (!db) {
    if (localStorage.getItem(fallback(key)) !== null) {
      localStorage.setItem(fallback(key),value ?? 'deleted');
      return;
    }
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key,value);
    return;
  }
  const before = cache.get(key);
  if(value===null) earlier.delete(key);
  else if(before && before!==value) earlier.set(key,before);
  cache.set(key,value);
  const result = transaction([[key,value]]).then(ok => {
    try {
      if (ok) {
        localStorage.removeItem(fallback(key));
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(fallback(key), value ?? 'deleted');
      }
      return true;
    } catch { return ok; }
  });
  pending = Promise.all([pending, result]).then(([,saved]) => saved);
}
export function flushed(): Promise<boolean> { return pending; }

// Imports replace checkpoint and history together. A failed transaction leaves both unchanged.
export async function importLarge(rows: [string,string][]) {
  if (!rows.length) return;
  await pending;
  if (db) {
    if (!await transaction(rows)) throw Error('Could not commit profile');
    for (const [key,value] of rows) {
      cache.set(key,value);
      try { localStorage.removeItem(fallback(key)); localStorage.removeItem(key); } catch { /* private browsing */ }
    }
  } else {
    const previous = rows.map(([key]) => readLarge(key));
    let i=0;
    try { for (;i<rows.length;i++) writeLarge(rows[i][0],rows[i][1]); }
    catch(error) { while (i--) writeLarge(rows[i][0],previous[i]); throw error; }
  }
}
