import { empty, type Shelf } from "./model";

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
// `withGuest` also hands the guest shelf to `edit`, so a move between the two
// either finishes completely or leaves both untouched.
export async function transact(
  user: string | null,
  edit?: (shelf: Shelf, guest: Shelf) => void,
  withGuest = false,
) {
  const db = await open();
  return new Promise<Shelf>((resolve, reject) => {
    const tx = db.transaction("shelves", edit ? "readwrite" : "readonly");
    const store = tx.objectStore("shelves");
    const key = user ?? "guest";
    const current = store.get(key);
    const other = withGuest && user ? store.get("guest") : null;
    let shelf: Shelf;
    tx.oncomplete = () => resolve(shelf);
    tx.onabort = () => reject(tx.error ?? new Error("Storage unavailable"));
    (other ?? current).onsuccess = () => {
      try {
        shelf = current.result ?? empty();
        if (!edit) return;
        const guest: Shelf = user ? (other?.result ?? empty()) : shelf;
        edit(shelf, guest);
        // The first save starts this browser's guest profile, online or not.
        if (!user) guest.guestId ??= crypto.randomUUID();
        if (other) store.put(guest, "guest");
        store.put(shelf, key);
      } catch (error) {
        tx.abort();
        reject(error);
      }
    };
  });
}
