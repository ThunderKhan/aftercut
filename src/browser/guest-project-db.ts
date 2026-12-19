import { guestProjectId } from "@/services/guest-project";

type StorageIssue = "blocked" | "unavailable" | "write" | "unreadable" | "missing" | "stale";
export type StoreName = "projects" | "meta" | "kits" | "artwork";
const databaseName = "aftercut-guest";
const databaseVersion = 3;
export const guestKey = "owner";

export class GuestProjectError extends Error {
  constructor(readonly issue: StorageIssue) {
    super(issue);
  }
}

export function guestStorageMessage(error: unknown): string {
  if (error instanceof GuestProjectError) {
    switch (error.issue) {
      case "blocked": return "Another Aftercut tab is holding browser storage open. Close that tab, then retry.";
      case "unavailable": return "Browser storage is unavailable. Allow local site storage, then retry.";
      case "unreadable": return "This browser could not read the saved draft. No stored data was changed.";
      case "missing": return "This draft is no longer in this browser. Refresh your project list.";
      case "stale": return "This draft changed in another tab. Refresh your project list before making changes.";
      case "write": return "The change was not saved. Your last saved draft was not changed. Try again.";
    }
  }
  return "Browser storage could not be used. Your last saved draft was not changed. Try again.";
}

function openGuestDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      reject(new GuestProjectError("unavailable"));
      return;
    }
    let request: IDBOpenDBRequest;
    try {
      request = window.indexedDB.open(databaseName, databaseVersion);
    } catch {
      reject(new GuestProjectError("unavailable"));
      return;
    }
    let blocked = false;
    request.onblocked = () => {
      blocked = true;
      reject(new GuestProjectError("blocked"));
    };
    request.onupgradeneeded = ({ oldVersion }) => {
      if (blocked) {
        request.transaction?.abort();
        return;
      }
      if (oldVersion < 1) {
        request.result.createObjectStore("projects", { keyPath: "id" });
        request.result.createObjectStore("meta");
      }
      if (oldVersion < 2) request.result.createObjectStore("kits", { keyPath: "projectId" });
      if (oldVersion < 3) request.result.createObjectStore("artwork", { keyPath: "projectId" });
    };
    request.onerror = () => reject(new GuestProjectError("unavailable"));
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) {
        db.close();
        return;
      }
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

type Observe = <T>(request: IDBRequest<T>, consume: (value: T) => void) => void;

export async function transact<T>(
  stores: StoreName[], mode: IDBTransactionMode,
  work: (tx: IDBTransaction, observe: Observe, finish: (value: T) => void) => void,
): Promise<T> {
  const db = await openGuestDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const fail = () => new GuestProjectError(mode === "readonly" ? "unreadable" : "write");
      let tx: IDBTransaction;
      try {
        tx = db.transaction(stores, mode);
      } catch {
        reject(fail());
        return;
      }
      let result: { value: T } | undefined;
      let failure: unknown;
      function guard(step: () => void) {
        try { step(); }
        catch (error) { failure = error; tx.abort(); }
      }
      const observe: Observe = (request, consume) => {
        request.onsuccess = () => guard(() => consume(request.result));
      };
      tx.onabort = () => reject(failure instanceof GuestProjectError ? failure : fail());
      tx.oncomplete = () => result ? resolve(result.value) : reject(fail());
      // A successful individual request is not proof the transaction committed.
      guard(() => work(tx, observe, (value) => { result = { value }; }));
    });
  } finally {
    db.close();
  }
}

// Scope application reads and writes to the active local guest. This is not a
// substitute for authenticated server authorization or same-origin isolation.
export function transactForGuest<T>(
  stores: StoreName[], mode: IDBTransactionMode,
  work: (ownerId: string | undefined, tx: IDBTransaction, read: Observe, finish: (value: T) => void) => void,
): Promise<T> {
  return transact<T>([...new Set<StoreName>([...stores, "meta"])], mode, (tx, read, finish) => {
    read(tx.objectStore("meta").get(guestKey), (stored: unknown) => {
      if (stored === undefined) {
        work(undefined, tx, read, finish);
        return;
      }
      const owner = guestProjectId.safeParse(stored);
      if (!owner.success) throw new GuestProjectError("unreadable");
      work(owner.data, tx, read, finish);
    });
  });
}

export function manualCopyKey(projectId: string) {
  return "manual:" + projectId;
}
