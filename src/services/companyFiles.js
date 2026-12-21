export function documentStore(action, key, file) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("delta-company-files", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("pdf");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction(
        "pdf",
        action === "get" ? "readonly" : "readwrite",
      );
      const store = tx.objectStore("pdf");
      const op = action === "put" ? store.put(file, key) : store[action](key);
      tx.oncomplete = () => resolve(op.result);
      tx.onabort = () => reject(tx.error);
      db.close();
    };
  });
}
