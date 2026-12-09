import type { DailyRecord, Expense, HandwritingNote, HandwritingNoteFlag } from '../types/ledger';
import { SQLITE_CREATE_SCHEMA_SQL, SQLITE_PRAGMAS } from './sqliteSchema';
import type {
  StorageRepository,
  UpdateExpensePatch,
  UpsertDailyRecordInput,
  UpsertHandwritingNoteInput,
} from './storageRepository';

export interface SqliteExecutor {
  execute(statements: string, transaction?: boolean): Promise<void>;
  run(statement: string, values?: unknown[]): Promise<void>;
  query<T = Record<string, unknown>>(statement: string, values?: unknown[]): Promise<{ values?: T[] }>;
}

export class SqliteStorageRepository implements StorageRepository {
  private readonly db: SqliteExecutor;
  private initialized = false;

  constructor(db: SqliteExecutor) {
    this.db = db;
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    for (const pragma of SQLITE_PRAGMAS) {
      await this.db.execute(pragma, false);
    }
    for (const ddl of SQLITE_CREATE_SCHEMA_SQL) {
      await this.db.execute(ddl);
    }
    this.initialized = true;
  }

  async getDailyRecord(recordDate: string): Promise<DailyRecord | null> {
    await this.init();
    const res = await this.db.query<DailyRecord>(
      `SELECT record_date, is_trip_day, trip_location, text_note, updated_at
       FROM daily_records WHERE record_date = ? LIMIT 1;`,
      [recordDate]
    );
    return res.values?.[0] ?? null;
  }

  async listDailyRecordsByMonth(yearMonth: string): Promise<DailyRecord[]> {
    await this.init();
    const res = await this.db.query<DailyRecord>(
      `SELECT record_date, is_trip_day, trip_location, text_note, updated_at
       FROM daily_records WHERE record_date LIKE ? ORDER BY record_date ASC;`,
      [`${yearMonth}-%`]
    );
    return res.values ?? [];
  }

  async listAllDailyRecords(): Promise<DailyRecord[]> {
    await this.init();
    const res = await this.db.query<DailyRecord>(
      `SELECT record_date, is_trip_day, trip_location, text_note, updated_at
       FROM daily_records ORDER BY record_date ASC;`
    );
    return res.values ?? [];
  }

  async upsertDailyRecord(record: UpsertDailyRecordInput): Promise<DailyRecord> {
    await this.init();
    const updatedAt = record.updated_at ?? new Date().toISOString();
    await this.db.run(
      `INSERT INTO daily_records (record_date, is_trip_day, trip_location, text_note, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(record_date) DO UPDATE SET
         is_trip_day = excluded.is_trip_day,
         trip_location = excluded.trip_location,
         text_note = excluded.text_note,
         updated_at = excluded.updated_at;`,
      [record.record_date, record.is_trip_day, record.trip_location, record.text_note, updatedAt]
    );
    return {
      record_date: record.record_date,
      is_trip_day: record.is_trip_day,
      trip_location: record.trip_location,
      text_note: record.text_note,
      updated_at: updatedAt,
    };
  }

  async getHandwritingNote(recordDate: string): Promise<HandwritingNote | null> {
    await this.init();
    const res = await this.db.query<HandwritingNote>(
      `SELECT record_date, strokes_json, stroke_count, canvas_height, updated_at
       FROM handwriting_notes WHERE record_date = ? LIMIT 1;`,
      [recordDate]
    );
    return res.values?.[0] ?? null;
  }

  async listHandwritingNoteFlagsByMonth(yearMonth: string): Promise<HandwritingNoteFlag[]> {
    await this.init();
    const res = await this.db.query<HandwritingNoteFlag>(
      `SELECT record_date, stroke_count
       FROM handwriting_notes WHERE record_date LIKE ? ORDER BY record_date ASC;`,
      [`${yearMonth}-%`]
    );
    return res.values ?? [];
  }

  async upsertHandwritingNote(note: UpsertHandwritingNoteInput): Promise<HandwritingNote> {
    await this.init();
    const updatedAt = note.updated_at ?? new Date().toISOString();
    await this.db.run(
      `INSERT INTO handwriting_notes (record_date, strokes_json, stroke_count, canvas_height, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(record_date) DO UPDATE SET
         strokes_json = excluded.strokes_json,
         stroke_count = excluded.stroke_count,
         canvas_height = excluded.canvas_height,
         updated_at = excluded.updated_at;`,
      [note.record_date, note.strokes_json, note.stroke_count, note.canvas_height, updatedAt]
    );
    return {
      record_date: note.record_date,
      strokes_json: note.strokes_json,
      stroke_count: note.stroke_count,
      canvas_height: note.canvas_height,
      updated_at: updatedAt,
    };
  }

  async getExpenseById(id: string): Promise<Expense | null> {
    await this.init();
    const res = await this.db.query<Expense>(
      `SELECT id, expense_date, amount_cents, category_code, description, invoice_status, created_at, updated_at
       FROM expenses WHERE id = ? LIMIT 1;`,
      [id]
    );
    return res.values?.[0] ?? null;
  }

  async listExpensesByDate(expenseDate: string): Promise<Expense[]> {
    await this.init();
    const res = await this.db.query<Expense>(
      `SELECT id, expense_date, amount_cents, category_code, description, invoice_status, created_at, updated_at
       FROM expenses WHERE expense_date = ? ORDER BY created_at ASC, id ASC;`,
      [expenseDate]
    );
    return res.values ?? [];
  }

  async listExpensesByMonth(yearMonth: string): Promise<Expense[]> {
    await this.init();
    const res = await this.db.query<Expense>(
      `SELECT id, expense_date, amount_cents, category_code, description, invoice_status, created_at, updated_at
       FROM expenses WHERE expense_date LIKE ? ORDER BY expense_date ASC, created_at ASC, id ASC;`,
      [`${yearMonth}-%`]
    );
    return res.values ?? [];
  }

  async listPendingExpenses(yearMonth?: string): Promise<Expense[]> {
    await this.init();
    if (yearMonth) {
      const res = await this.db.query<Expense>(
        `SELECT id, expense_date, amount_cents, category_code, description, invoice_status, created_at, updated_at
         FROM expenses WHERE invoice_status = 'pending' AND expense_date LIKE ?
         ORDER BY expense_date DESC, created_at DESC, id DESC;`,
        [`${yearMonth}-%`]
      );
      return res.values ?? [];
    }
    const res = await this.db.query<Expense>(
      `SELECT id, expense_date, amount_cents, category_code, description, invoice_status, created_at, updated_at
       FROM expenses WHERE invoice_status = 'pending'
       ORDER BY expense_date DESC, created_at DESC, id DESC;`
    );
    return res.values ?? [];
  }

  async createExpense(expense: Expense): Promise<Expense> {
    await this.init();
    await this.db.run(
      `INSERT INTO expenses (id, expense_date, amount_cents, category_code, description, invoice_status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        expense.id,
        expense.expense_date,
        expense.amount_cents,
        expense.category_code,
        expense.description,
        expense.invoice_status,
        expense.created_at,
        expense.updated_at,
      ]
    );
    return expense;
  }

  async updateExpense(id: string, patch: UpdateExpensePatch): Promise<Expense> {
    await this.init();
    const existing = await this.getExpenseById(id);
    if (!existing) {
      throw new Error(`Expense not found: ${id}`);
    }
    const next: Expense = {
      ...existing,
      ...patch,
      updated_at: patch.updated_at ?? new Date().toISOString(),
    };
    await this.db.run(
      `UPDATE expenses
       SET amount_cents = ?, category_code = ?, description = ?, invoice_status = ?, updated_at = ?
       WHERE id = ?;`,
      [next.amount_cents, next.category_code, next.description, next.invoice_status, next.updated_at, id]
    );
    return next;
  }

  async deleteExpense(id: string): Promise<void> {
    await this.init();
    await this.db.run('DELETE FROM expenses WHERE id = ?;', [id]);
  }
}
