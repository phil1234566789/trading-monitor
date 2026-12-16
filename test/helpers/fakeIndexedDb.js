// Kleiner asynchroner IndexedDB-Ersatz (ein Store, keyPath "key") für den echten Ladepfad von candleCache.js; store ist die Map dahinter.
export function fakeIndexedDb(store = new Map()) {
  const later = (fn) => queueMicrotask(fn);
  return {
    store,
    open() {
      const request = {};
      later(() => {
        request.result = {
          transaction() {
            const tx = {
              objectStore: () => ({
                get(key) { const read = {}; later(() => { read.result = store.get(key); read.onsuccess(); }); return read; },
                put(value) { store.set(value.key, structuredClone(value)); later(() => tx.oncomplete?.()); },
              }),
            };
            return tx;
          },
        };
        request.onsuccess();
      });
      return request;
    },
  };
}
