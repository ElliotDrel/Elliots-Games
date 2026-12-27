import { empty, enqueue, type Shelf } from "./model";

let database: Promise<IDBDatabase> | undefined;
function open() {
  if (!database) {
    database = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("elliot-games-v1", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("shelves");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    database.catch(() => {
      database = undefined;
    });
  }
  return database;
}

// One read/write transaction serializes competing tabs. No network awaits
// inside the transaction. Each signed-in account has a separate local shelf.
export async function transact(
  user: string | null,
  edit?: (shelf: Shelf) => void,
  importGuest = false,
) {
  const db = await open();
  return new Promise<Shelf>((resolve, reject) => {
    const tx = db.transaction("shelves", edit || importGuest ? "readwrite" : "readonly");
    const store = tx.objectStore("shelves");
    const key = user ?? "guest";
    const current = store.get(key);
    const guest = importGuest && user ? store.get("guest") : null;
    let shelf: Shelf;
    tx.oncomplete = () => resolve(shelf);
    tx.onabort = () => reject(tx.error ?? new Error("Storage unavailable"));
    (guest ?? current).onsuccess = () => {
      try {
        shelf = current.result ?? empty();
        if (guest?.result) {
          for (const change of (guest.result as Shelf).pending) {
            if (change.kind === "save") change.result.ownerId = user;
            enqueue(shelf, change);
          }
          store.delete("guest");
        }
        edit?.(shelf);
        if (edit || guest) store.put(shelf, key);
      } catch (error) {
        tx.abort();
        reject(error);
      }
    };
  });
}
