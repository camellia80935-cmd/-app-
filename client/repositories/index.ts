import { Capacitor } from '@capacitor/core';
import { CapacitorSqliteExecutor } from './capacitorSqliteAdapter';
import { LocalStorageRepository } from './localStorageRepository';
import { SqliteStorageRepository, type SqliteExecutor } from './sqliteStorageRepository';
import type { StorageRepository } from './storageRepository';

export type {
  StorageRepository,
  UpdateExpensePatch,
  UpsertDailyRecordInput,
  UpsertHandwritingNoteInput,
} from './storageRepository';
export { LocalStorageRepository } from './localStorageRepository';
export { SqliteStorageRepository, type SqliteExecutor } from './sqliteStorageRepository';
export { SQLITE_CREATE_SCHEMA_SQL, SQLITE_PRAGMAS } from './sqliteSchema';

declare global {
  interface Window {
    __TRIP_LEDGER_SQLITE__?: SqliteExecutor;
  }
}

export function createDefaultRepository(): StorageRepository {
  if (typeof window !== 'undefined' && window.__TRIP_LEDGER_SQLITE__) {
    return new SqliteStorageRepository(window.__TRIP_LEDGER_SQLITE__);
  }
  if (Capacitor.isNativePlatform()) {
    return new SqliteStorageRepository(new CapacitorSqliteExecutor());
  }
  return new LocalStorageRepository();
}
