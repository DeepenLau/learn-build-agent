import {
  projectDraftKey,
  readProjectDraftRecord,
  type ProjectDraftRecord,
} from './drafts';
import {
  projectProgressKey,
  readProjectProgress,
  type ProjectProgress,
} from './progress';

const DATABASE_NAME = 'agent-lab-project-records';
const STORE_NAME = 'records';

export interface ReadOnlyLegacyRecordBackend {
  readIndexedDb(key: string | readonly [string, string]): Promise<string | null> | string | null;
  readLocalStorage(key: string): string | null;
}

export interface LegacyRecordSlot<T> {
  present: boolean;
  source: 'indexeddb' | 'localStorage' | 'both' | 'none';
  raw: string | null;
  indexedDbRaw: string | null;
  localStorageRaw: string | null;
  migrationOriginalRaw: string | null;
  parsed: T | null;
  corrupted: boolean;
  error: string | null;
}

export interface LegacyRecordsProbeResult {
  /** True only when legacy handwritten drafts, checkpoints, corrupted legacy records, or migration-original backups exist. */
  hasLegacyHandwrittenRecords: boolean;
  /** True when any legacy v1 draft, v1 progress, or migration-original record exists. */
  hasAnyLegacyRecords: boolean;
  draft: LegacyRecordSlot<ProjectDraftRecord>;
  progressV1: LegacyRecordSlot<ProjectProgress>;
  probeError: string | null;
}

export function emptyLegacyRecordsProbe(): LegacyRecordsProbeResult {
  return {
    hasLegacyHandwrittenRecords: false,
    hasAnyLegacyRecords: false,
    draft: {
      present: false,
      source: 'none',
      raw: null,
      indexedDbRaw: null,
      localStorageRaw: null,
      migrationOriginalRaw: null,
      parsed: null,
      corrupted: false,
      error: null,
    },
    progressV1: {
      present: false,
      source: 'none',
      raw: null,
      indexedDbRaw: null,
      localStorageRaw: null,
      migrationOriginalRaw: null,
      parsed: null,
      corrupted: false,
      error: null,
    },
    probeError: null,
  };
}

async function probeSlot<T>(
  backend: ReadOnlyLegacyRecordBackend,
  key: string,
  parser: (value: unknown) => T,
): Promise<LegacyRecordSlot<T>> {
  let indexedDbRaw: string | null = null;
  let migrationOriginalRaw: string | null = null;
  let localStorageRaw: string | null = null;
  let readError: string | null = null;

  try {
    indexedDbRaw = await backend.readIndexedDb(key);
  } catch (error) {
    readError = error instanceof Error ? error.message : '无法读取 IndexedDB 记录';
  }

  try {
    migrationOriginalRaw = await backend.readIndexedDb(['migration-original', key]);
  } catch {
    /* keep probing remaining slots */
  }

  try {
    localStorageRaw = backend.readLocalStorage(key);
  } catch {
    /* ignore restricted localStorage */
  }

  const raw = indexedDbRaw ?? localStorageRaw;
  const source: LegacyRecordSlot<T>['source'] =
    indexedDbRaw !== null && localStorageRaw !== null
      ? 'both'
      : indexedDbRaw !== null
        ? 'indexeddb'
        : localStorageRaw !== null
          ? 'localStorage'
          : 'none';
  const present = raw !== null || migrationOriginalRaw !== null;

  if (raw === null) {
    return {
      present,
      source,
      raw: null,
      indexedDbRaw,
      localStorageRaw,
      migrationOriginalRaw,
      parsed: null,
      corrupted: false,
      error: readError,
    };
  }

  try {
    const parsed = parser(JSON.parse(raw));
    return {
      present,
      source,
      raw,
      indexedDbRaw,
      localStorageRaw,
      migrationOriginalRaw,
      parsed,
      corrupted: false,
      error: null,
    };
  } catch (error) {
    return {
      present,
      source,
      raw,
      indexedDbRaw,
      localStorageRaw,
      migrationOriginalRaw,
      parsed: null,
      corrupted: true,
      error: error instanceof Error ? error.message : '历史记录格式无法识别',
    };
  }
}

/**
 * Strictly zero-write, read-only probe for legacy v1 drafts, v1 progress,
 * and `['migration-original', key]` records.
 */
export async function probeLegacyRecords(
  backend: ReadOnlyLegacyRecordBackend,
): Promise<LegacyRecordsProbeResult> {
  try {
    const [draft, progressV1] = await Promise.all([
      probeSlot(backend, projectDraftKey, readProjectDraftRecord),
      probeSlot(backend, projectProgressKey, readProjectProgress),
    ]);

    const hasLegacyHandwrittenRecords =
      draft.present ||
      draft.migrationOriginalRaw !== null ||
      progressV1.corrupted ||
      progressV1.migrationOriginalRaw !== null;
    const hasAnyLegacyRecords = hasLegacyHandwrittenRecords || progressV1.present;

    return {
      hasLegacyHandwrittenRecords,
      hasAnyLegacyRecords,
      draft,
      progressV1,
      probeError: null,
    };
  } catch (error) {
    return {
      ...emptyLegacyRecordsProbe(),
      probeError: error instanceof Error ? error.message : '历史记录检测失败',
    };
  }
}

async function openExistingDatabaseReadOnly(
  indexedDB: IDBFactory,
): Promise<IDBDatabase | null> {
  // Prefer indexedDB.databases() when supported so we never create a fresh DB on a clean browser.
  if (typeof indexedDB.databases === 'function') {
    try {
      const list = await indexedDB.databases();
      if (!list.some(info => info.name === DATABASE_NAME)) {
        return null;
      }
    } catch {
      /* fall through to guarded open */
    }
  }

  return new Promise<IDBDatabase | null>((resolve, reject) => {
    let abortedUpgrade = false;
    const request = indexedDB.open(DATABASE_NAME);

    request.onupgradeneeded = () => {
      // Never create or mutate schema during a read-only probe.
      abortedUpgrade = true;
      try {
        request.transaction?.abort();
      } catch {
        /* ignore */
      }
    };
    request.onblocked = () => resolve(null);
    request.onerror = () => {
      if (abortedUpgrade) {
        resolve(null);
        return;
      }
      reject(request.error ?? new Error('无法以只读方式打开历史记录库'));
    };
    request.onsuccess = () => {
      const db = request.result;
      if (abortedUpgrade || !db.objectStoreNames.contains(STORE_NAME)) {
        db.close();
        resolve(null);
        return;
      }
      resolve(db);
    };
  });
}

function readKeyReadOnly(
  db: IDBDatabase,
  key: string | readonly [string, string],
): Promise<string | null> {
  return new Promise<string | null>((resolve, reject) => {
    const idbKey: IDBValidKey = typeof key === 'string' ? key : [key[0], key[1]];
    const transaction = db.transaction(STORE_NAME, 'readonly');
    const request = transaction.objectStore(STORE_NAME).get(idbKey);
    let value: string | null = null;
    request.onsuccess = () => {
      value = typeof request.result === 'string' ? request.result : null;
    };
    transaction.oncomplete = () => resolve(value);
    transaction.onabort = () => reject(transaction.error ?? new Error('历史记录只读事务中断'));
    transaction.onerror = () => reject(transaction.error ?? new Error('历史记录读取失败'));
  });
}

/**
 * Browser implementation of the zero-write read-only legacy record probe.
 * Never opens a readwrite transaction, never triggers DB creation, and never writes localStorage.
 */
export async function probeBrowserLegacyRecords(
  access: () => Pick<Window, 'indexedDB' | 'localStorage'> = () => window,
): Promise<LegacyRecordsProbeResult> {
  if (typeof window === 'undefined') {
    return emptyLegacyRecordsProbe();
  }

  let db: IDBDatabase | null = null;
  let dbOpened = false;
  let dbPromise: Promise<IDBDatabase | null> | null = null;

  const getDb = () => {
    if (!dbPromise) {
      dbPromise = openExistingDatabaseReadOnly(access().indexedDB).then(opened => {
        db = opened;
        dbOpened = true;
        return opened;
      });
    }
    return dbPromise;
  };

  try {
    return await probeLegacyRecords({
      async readIndexedDb(key) {
        const database = await getDb();
        if (!database) return null;
        return readKeyReadOnly(database, key);
      },
      readLocalStorage(key) {
        try {
          return access().localStorage.getItem(key);
        } catch {
          return null;
        }
      },
    });
  } finally {
    if (dbOpened && db) {
      (db as IDBDatabase).close();
    }
  }
}

export function buildRawLegacyBackupPayload(probe: LegacyRecordsProbeResult) {
  return {
    schema: 1,
    exportedAt: new Date().toISOString(),
    source: 'legacy-records-raw-backup',
    draft: {
      key: projectDraftKey,
      source: probe.draft.source,
      corrupted: probe.draft.corrupted,
      error: probe.draft.error,
      raw: probe.draft.raw,
      indexedDbRaw: probe.draft.indexedDbRaw,
      localStorageRaw: probe.draft.localStorageRaw,
      migrationOriginalRaw: probe.draft.migrationOriginalRaw,
    },
    progressV1: {
      key: projectProgressKey,
      source: probe.progressV1.source,
      corrupted: probe.progressV1.corrupted,
      error: probe.progressV1.error,
      raw: probe.progressV1.raw,
      indexedDbRaw: probe.progressV1.indexedDbRaw,
      localStorageRaw: probe.progressV1.localStorageRaw,
      migrationOriginalRaw: probe.progressV1.migrationOriginalRaw,
    },
  };
}
