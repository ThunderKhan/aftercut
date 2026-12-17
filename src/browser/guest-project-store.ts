import { editorialDraft, editorialProjection, initialEditorialDraft, type EditorialDraft, type EditorialFields } from "@/services/editorial-kit";
import { guestProject, guestProjectDraft, guestProjectId, guestTopic, type GuestProject } from "@/services/guest-project";
import { readQuickFixture, type QuickKit, type QuickSave } from "@/services/generation/quick";

type StorageIssue = "blocked" | "unavailable" | "write" | "unreadable" | "missing" | "stale";
type StoreName = "projects" | "meta" | "kits";
const databaseName = "aftercut-guest";
const databaseVersion = 2;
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
  id: string, expectedRevision: string, update: (store: IDBObjectStore, current: GuestProject, tx: IDBTransaction) => T,
  stores: StoreName[] = ["projects"],
): Promise<T> {
  return transact(stores, "readwrite", (tx, read, finish) => {
    const projects = tx.objectStore("projects");
    read(projects.get(id), (row) => {
      if (row === undefined) throw new GuestProjectError("missing");
      const current = decodeProject(row);
      if (current.revision !== expectedRevision) throw new GuestProjectError("stale");
      finish(update(projects, current, tx));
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
  return changeDraft(id, expectedRevision, (store, _current, tx) => {
    tx.objectStore("kits").delete(id);
    store.delete(id);
  }, ["projects", "kits"]);
}

export type GuestEditorialScope = Pick<GuestProject, "id" | "owner" | "revision">;

function currentEdition(row: unknown, project: GuestEditorialScope): boolean {
  if (row === undefined) return false;
  const current = decodeProject(row);
  return current.id === project.id &&
    current.owner.id === project.owner.id && current.revision === project.revision;
}

export function getGuestQuickKit(project: GuestProject): Promise<QuickKit | null> {
  return transact(["projects", "kits"], "readonly", (tx, read, finish) => {
    read(tx.objectStore("projects").get(project.id), (row) => {
      if (!currentEdition(row, project)) {
        finish(null);
        return;
      }
      read(tx.objectStore("kits").get(project.id), (row: unknown) => {
        if (!row || typeof row !== "object" || !("ownerId" in row) || !("inputRevision" in row) || !("result" in row) ||
            row.ownerId !== project.owner.id || row.inputRevision !== project.revision) {
          finish(null);
          return;
        }
        const kit = readQuickFixture(row.result, { id: project.id, inputRevision: project.revision });
        if (!kit) throw new GuestProjectError("unreadable");
        finish(kit);
      });
    });
  });
}

export async function saveGuestQuickKit(project: GuestProject, result: QuickKit): Promise<QuickSave> {
  const kit = readQuickFixture(result, { id: project.id, inputRevision: project.revision });
  if (!kit) return "unavailable";
  try {
    return await transact<QuickSave>(["projects", "kits"], "readwrite", (tx, read, finish) => {
      read(tx.objectStore("projects").get(project.id), (row) => {
        if (!currentEdition(row, project)) {
          finish("stale");
          return;
        }
        const kits = tx.objectStore("kits");
        read(kits.get(project.id), (existing: unknown) => {
          if (existing !== undefined) {
            if (!existing || typeof existing !== "object" ||
                !("ownerId" in existing) || existing.ownerId !== project.owner.id ||
                !("inputRevision" in existing)) {
              finish("unavailable");
              return;
            }

            const storedRevision = guestProjectId.safeParse(existing.inputRevision);
            if (!storedRevision.success) {
              finish("unavailable");
              return;
            }
            // Reopening from a stale tab must not replace a current kit or its editorial approval.
            // A different stored revision is replaceable only after checking the active project above.
            if (storedRevision.data === project.revision) {
              finish("stale");
              return;
            }
          }

          kits.put({
            projectId: project.id, inputRevision: project.revision, ownerId: project.owner.id, result: kit,
          });
          finish("saved");
        });
      });
    });
  } catch {
    return "unavailable";
  }
}

function accessEditorial<T>(
  project: GuestEditorialScope,
  kitId: string,
  mode: IDBTransactionMode,
  consume: (draft: EditorialDraft, save: (next: EditorialDraft) => void) => T,
): Promise<T> {
  return transact<T>(["projects", "kits"], mode, (tx, read, finish) => {
    read(tx.objectStore("projects").get(project.id), row => {
      if (!currentEdition(row, project)) throw new GuestProjectError("stale");
      const kits = tx.objectStore("kits");
      read(kits.get(project.id), (saved: unknown) => {
        if (!saved || typeof saved !== "object" || !("ownerId" in saved) || !("inputRevision" in saved) || !("result" in saved) ||
            saved.ownerId !== project.owner.id || saved.inputRevision !== project.revision) {
          throw new GuestProjectError("stale");
        }
        const kit = readQuickFixture(saved.result, { id: project.id, inputRevision: project.revision });
        if (!kit) throw new GuestProjectError("unreadable");
        if (kit.kit.id !== kitId) throw new GuestProjectError("stale");

        const raw = "editorial" in saved ? saved.editorial : undefined;
        const decoded = raw === undefined ? null : editorialDraft.safeParse(raw);
        if (decoded && !decoded.success) throw new GuestProjectError("unreadable");
        const current = decoded?.data ?? initialEditorialDraft(kit.kit);
        finish(consume(current, next => kits.put({
          projectId: project.id, inputRevision: project.revision, ownerId: project.owner.id,
          result: kit, editorial: next,
        })));
      });
    });
  });
}

export function getGuestEditorial(project: GuestEditorialScope, kitId: string): Promise<EditorialDraft> {
  return accessEditorial(project, kitId, "readonly", draft => draft);
}

export function saveGuestEditorial(
  project: GuestEditorialScope,
  kitId: string,
  expectedRevision: string,
  fields: EditorialFields,
  approve: boolean,
): Promise<EditorialDraft> {
  return accessEditorial(project, kitId, "readwrite", (current, save) => {
    if (current.revision !== expectedRevision) throw new GuestProjectError("stale");
    const revision = crypto.randomUUID();
    const next = editorialDraft.parse({
      ...fields, schemaVersion: 1, revision, approvedRevision: approve ? revision : null,
    });
    if (approve && !editorialProjection(next).success) throw new GuestProjectError("write");
    save(next);
    return next;
  });
}
