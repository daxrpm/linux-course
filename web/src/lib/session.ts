// session.ts — shell único + persistencia durable de la estación en IndexedDB.
import { buildStation } from "./vfs";
import { Shell, ShellSnapshot } from "./shell";

const DB_NAME = "vsandbox-lab";
const STORE_NAME = "sessions";
const RECORD_KEY = "primary";
const SESSION_VERSION = 1;

export interface TerminalSessionState {
  history: string[];
  serializedBuffer: string;
  transcript: string[];
}

interface PersistedSession {
  version: 1;
  updatedAt: number;
  shell: ShellSnapshot;
  terminal: TerminalSessionState;
}

let shell: Shell | null = null;
let hydrated = false;
let hydratePromise: Promise<TerminalSessionState | null> | null = null;
let terminalCache: TerminalSessionState | null = null;

export function getShell(): Shell {
  if (!shell) shell = new Shell(buildStation());
  return shell;
}

export function hydrateSession(): Promise<TerminalSessionState | null> {
  if (hydrated) return Promise.resolve(terminalCache);
  if (hydratePromise) return hydratePromise;
  hydratePromise = readRecord()
    .then((record) => {
      if (record?.version === SESSION_VERSION) {
        getShell().restore(record.shell);
        terminalCache = record.terminal;
        hydrated = true;
        return record.terminal;
      }
      hydrated = true;
      return null;
    })
    .catch(() => {
      hydrated = true;
      return null;
    });
  return hydratePromise;
}

export async function saveSession(terminal: TerminalSessionState): Promise<number> {
  const updatedAt = Date.now();
  const record: PersistedSession = {
    version: SESSION_VERSION,
    updatedAt,
    shell: getShell().snapshot(),
    terminal: {
      history: terminal.history.slice(-200),
      serializedBuffer: terminal.serializedBuffer,
      transcript: terminal.transcript.slice(-1000),
    },
  };
  terminalCache = record.terminal;
  await writeRecord(record);
  return updatedAt;
}

export async function resetShell(): Promise<void> {
  shell = new Shell(buildStation());
  hydrated = true;
  hydratePromise = null;
  terminalCache = null;
  await deleteRecord();
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage?.persist) return false;
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function exportSession(): Promise<string> {
  const record = await readRecord();
  if (!record) throw new Error("Todavía no hay una sesión guardada.");
  return JSON.stringify({ app: "vsandbox", ...record }, null, 2);
}

export async function importSession(raw: string): Promise<TerminalSessionState> {
  const parsed = JSON.parse(raw) as PersistedSession & { app?: string };
  if (parsed.app !== "vsandbox" || parsed.version !== SESSION_VERSION || !parsed.shell || !parsed.terminal) {
    throw new Error("El archivo no contiene una sesión compatible de V-Sandbox.");
  }
  await writeRecord(parsed);
  shell = new Shell(buildStation());
  shell.restore(parsed.shell);
  terminalCache = parsed.terminal;
  hydrated = true;
  hydratePromise = Promise.resolve(parsed.terminal);
  return parsed.terminal;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB no está disponible"));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) database.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("No se pudo abrir IndexedDB"));
  });
}

async function readRecord(): Promise<PersistedSession | null> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).get(RECORD_KEY);
    request.onsuccess = () => resolve((request.result as PersistedSession | undefined) ?? null);
    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => database.close();
  });
}

async function writeRecord(record: PersistedSession): Promise<void> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put(record, RECORD_KEY);
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => reject(transaction.error);
  });
}

async function deleteRecord(): Promise<void> {
  try {
    const database = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).delete(RECORD_KEY);
      transaction.oncomplete = () => {
        database.close();
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    });
  } catch {
    // El reset de la UI debe seguir funcionando incluso sin IndexedDB.
  }
}
