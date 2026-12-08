import { CapacitorSQLite, SQLiteConnection, type SQLiteDBConnection } from '@capacitor-community/sqlite';
import type { SqliteExecutor } from './sqliteStorageRepository';

export class CapacitorSqliteExecutor implements SqliteExecutor {
  private readonly sqlite = new SQLiteConnection(CapacitorSQLite);
  private dbPromise: Promise<SQLiteDBConnection> | null = null;
  private readonly dbName = 'trip_expense';

  private getDb(): Promise<SQLiteDBConnection> {
    if (!this.dbPromise) {
      this.dbPromise = (async () => {
        const ret = await this.sqlite.checkConnectionsConsistency();
        const isConn = (await this.sqlite.isConnection(this.dbName, false)).result;
        const db =
          ret.result && isConn
            ? await this.sqlite.retrieveConnection(this.dbName, false)
            : await this.sqlite.createConnection(this.dbName, false, 'no-encryption', 1, false);
        await db.open();
        return db;
      })();
    }
    return this.dbPromise;
  }

  async execute(statements: string, transaction = true): Promise<void> {
    const db = await this.getDb();
    await db.execute(statements, transaction);
  }

  async run(statement: string, values: unknown[] = []): Promise<void> {
    const db = await this.getDb();
    await db.run(statement, values);
  }

  async query<T = Record<string, unknown>>(
    statement: string,
    values: unknown[] = []
  ): Promise<{ values?: T[] }> {
    const db = await this.getDb();
    const res = await db.query(statement, values);
    return { values: (res.values as T[] | undefined) ?? [] };
  }
}
