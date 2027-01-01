// Everything the user owns lives here, on this device (IndexedDB). With an account, js/cloud.js hears about every change through watch and saves a copy online.
let dbp;
const open = () => dbp ??= new Promise((ok, no) => {
  const r = indexedDB.open('longbox', 2);
  r.onupgradeneeded = () => { const d = r.result, has = n => d.objectStoreNames.contains(n); if (!has('items')) d.createObjectStore('items', { keyPath: 'id' }); if (!has('photos')) d.createObjectStore('photos'); if (!has('cache')) d.createObjectStore('cache'); };
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); dbp = null; }; ok(r.result); }; r.onerror = () => no(r.error);
});
const run = async (store, mode, fn) => {
  const db = await open();
  return new Promise((ok, no) => { const t = db.transaction(store, mode); const q = fn(t.objectStore(store)); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error); });
};
export const allItems = () => run('items', 'readonly', o => o.getAll());
export const watch = { fn: null }; const tell = (kind, id) => { try { watch.fn?.(kind, id); } catch { /* never in the way of saving */ } };
export const putItem = async it => { await run('items', 'readwrite', o => o.put(it)); if (!it.sample) tell('item', it.id); };
const wipeOne = async id => { await run('items', 'readwrite', o => o.delete(id)); await run('photos', 'readwrite', o => o.delete(id)); };
export const delItem = async id => { await wipeOne(id); tell('gone', id); };
export const getPhoto = id => run('photos', 'readonly', o => o.get(id));
export const putPhoto = async (id, data) => { await run('photos', 'readwrite', o => o.put(data, id)); tell('photo', id); };
export const photoKeys = () => run('photos', 'readonly', o => o.getAllKeys());
export const allPhotos = async () => { const k = await run('photos', 'readonly', o => o.getAllKeys()); const v = await run('photos', 'readonly', o => o.getAll()); return Object.fromEntries(k.map((x, i) => [x, v[i]])); };
export const cacheGet = k => run('cache', 'readonly', o => o.get(k));
export const cachePut = (k, v) => run('cache', 'readwrite', o => o.put(v, k));
export const clearAll = async () => { await run('items', 'readwrite', o => o.clear()); await run('photos', 'readwrite', o => o.clear()); };
export const kv = {
  get(k, d) { try { const v = localStorage.getItem('lb.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { raw.kv(k, v); tell('kv', k); },
};
// The same, but quiet: for what comes from the account itself
export const raw = { item: it => run('items', 'readwrite', o => o.put(it)), del: wipeOne, photo: (id, d) => run('photos', 'readwrite', o => o.put(d, id)), kv(k, v) { try { localStorage.setItem('lb.' + k, JSON.stringify(v)); } catch { /* storage blocked or full */ } } };
