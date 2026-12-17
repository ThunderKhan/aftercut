import { guestProject, guestProjectDraft, guestProjectId, guestTopic, type GuestProject } from "@/services/guest-project";

type StorageIssue = "blocked" | "unavailable" | "write" | "unreadable" | "missing" | "stale";
type StoreName = "projects" | "meta";
const databaseName = "aftercut-guest";
const databaseVersion = 1;
const guestKey = "owner";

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
    request.onupgradeneeded = () => {
      if (blocked) {
        request.transaction?.abort();
        return;
      }
      request.result.createObjectStore("projects", { keyPath: "id" });
      request.result.createObjectStore("meta");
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

async function transact<T>(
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

function decodeProject(value: unknown): GuestProject {
  const parsed = guestProject.safeParse(value);
  if (!parsed.success) throw new GuestProjectError("unreadable");
  return parsed.data;
}

export function listGuestProjects(): Promise<GuestProject[]> {
  return transact(["projects"], "readonly", (tx, read, finish) => {
    read(tx.objectStore("projects").getAll(), (rows) => finish(
      rows.map(decodeProject).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id)),
    ));
  });
}

export function getGuestProject(id: string): Promise<GuestProject | null> {
  const parsed = guestProjectId.safeParse(id);
  if (!parsed.success) return Promise.resolve(null);
  return transact(["projects"], "readonly", (tx, read, finish) => {
    read(tx.objectStore("projects").get(parsed.data), (row) => finish(row === undefined ? null : decodeProject(row)));
  });
}

export async function createGuestProject(input: unknown): Promise<GuestProject> {
  const draft = guestProjectDraft.parse(input);
  return transact(["projects", "meta"], "readwrite", (tx, read, finish) => {
    const meta = tx.objectStore("meta");
    read(meta.get(guestKey), (savedOwner) => {
      const ownerId = savedOwner === undefined ? crypto.randomUUID() : guestProjectId.safeParse(savedOwner).data;
      if (!ownerId) throw new GuestProjectError("unreadable");
      if (savedOwner === undefined) meta.add(ownerId, guestKey);
      const now = new Date().toISOString();
      const created = guestProject.parse({
        ...draft,
        schemaVersion: 1,
        id: crypto.randomUUID(),
        owner: { scope: "guest", id: ownerId },
        revision: crypto.randomUUID(),
        language: "en",
        createdAt: now,
        updatedAt: now,
      });
      tx.objectStore("projects").add(created);
      finish(created);
    });
  });
}

function changeDraft<T>(
  id: string, expectedRevision: string, update: (store: IDBObjectStore, current: GuestProject) => T,
): Promise<T> {
  return transact(["projects"], "readwrite", (tx, read, finish) => {
    const projects = tx.objectStore("projects");
    read(projects.get(id), (row) => {
      if (row === undefined) throw new GuestProjectError("missing");
      const current = decodeProject(row);
      if (current.revision !== expectedRevision) throw new GuestProjectError("stale");
      finish(update(projects, current));
    });
  });
}

export async function renameGuestProject(id: string, expectedRevision: string, topic: string): Promise<GuestProject> {
  const name = guestTopic.parse(topic);
  return changeDraft(id, expectedRevision, (store, current) => {
    if (current.topic === name) return current;
    const updated = guestProject.parse({
      ...current,
      topic: name,
      revision: crypto.randomUUID(),
      updatedAt: new Date().toISOString(),
    });
    store.put(updated);
    return updated;
  });
}

export function deleteGuestProject(id: string, expectedRevision: string): Promise<void> {
  return changeDraft(id, expectedRevision, (store) => { store.delete(id); });
}
