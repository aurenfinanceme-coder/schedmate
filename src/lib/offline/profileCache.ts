import type { UserProfile } from '../../types/profile';

const DB_NAME = 'schedmate_local';
const DB_VERSION = 1;
const PROFILE_STORE = 'profiles';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PROFILE_STORE)) {
        db.createObjectStore(PROFILE_STORE, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function cacheProfileLocally(profile: UserProfile): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(PROFILE_STORE, 'readwrite');
      tx.objectStore(PROFILE_STORE).put(profile);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // IndexedDB may be unavailable in restricted contexts; fail gracefully.
  }
}

export async function getCachedProfileLocally(userId: string): Promise<UserProfile | null> {
  try {
    const db = await openDb();
    const profile = await new Promise<UserProfile | null>((resolve, reject) => {
      const tx = db.transaction(PROFILE_STORE, 'readonly');
      const req = tx.objectStore(PROFILE_STORE).get(userId);
      req.onsuccess = () => resolve((req.result as UserProfile | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return profile;
  } catch {
    return null;
  }
}

export async function clearCachedProfileLocally(userId: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(PROFILE_STORE, 'readwrite');
      tx.objectStore(PROFILE_STORE).delete(userId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore cleanup errors.
  }
}
