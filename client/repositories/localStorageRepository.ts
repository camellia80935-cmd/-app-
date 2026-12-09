import {
  isValidCategoryCode,
  isValidInvoiceStatus,
  type DailyRecord,
  type Expense,
  type ExpenseAttachment,
  type HandwritingNote,
  type HandwritingNoteFlag,
} from '../types/ledger';
import type {
  StorageRepository,
  UpdateExpensePatch,
  UpsertDailyRecordInput,
  UpsertHandwritingNoteInput,
} from './storageRepository';

const DEFAULT_STORAGE_KEY = 'trip_expense_db_v1';

interface LocalDatabaseSnapshot {
  schema_version: 1;
  daily_records: Record<string, DailyRecord>;
  handwriting_notes: Record<string, HandwritingNote>;
  expenses: Record<string, Expense>;
  expense_attachments: Record<string, ExpenseAttachment>;
}

function createEmptySnapshot(): LocalDatabaseSnapshot {
  return {
    schema_version: 1,
    daily_records: {},
    handwriting_notes: {},
    expenses: {},
    expense_attachments: {},
  };
}

function assertExpenseConstraints(expense: Expense): void {
  if (!Number.isInteger(expense.amount_cents) || expense.amount_cents <= 0) {
    throw new Error('Constraint violation: amount_cents must be a positive integer');
  }
  if (!isValidCategoryCode(expense.category_code)) {
    throw new Error(`Constraint violation: invalid category_code "${expense.category_code}"`);
  }
  if (!isValidInvoiceStatus(expense.invoice_status)) {
    throw new Error(`Constraint violation: invalid invoice_status "${expense.invoice_status}"`);
  }
}

export class LocalStorageRepository implements StorageRepository {
  private readonly storageKey: string;
  private readonly storage: Storage;

  constructor(storageKey = DEFAULT_STORAGE_KEY, storage: Storage = window.localStorage) {
    this.storageKey = storageKey;
    this.storage = storage;
  }

  private readSnapshot(): LocalDatabaseSnapshot {
    const raw = this.storage.getItem(this.storageKey);
    if (!raw) {
      const empty = createEmptySnapshot();
      this.writeSnapshot(empty);
      return empty;
    }
    try {
      const parsed = JSON.parse(raw) as Partial<LocalDatabaseSnapshot>;
      return {
        schema_version: 1,
        daily_records: parsed.daily_records ?? {},
        handwriting_notes: parsed.handwriting_notes ?? {},
        expenses: parsed.expenses ?? {},
        expense_attachments: parsed.expense_attachments ?? {},
      };
    } catch {
      const empty = createEmptySnapshot();
      this.writeSnapshot(empty);
      return empty;
    }
  }

  private writeSnapshot(snapshot: LocalDatabaseSnapshot): void {
    this.storage.setItem(this.storageKey, JSON.stringify(snapshot));
  }

  async init(): Promise<void> {
    this.readSnapshot();
  }

  async getDailyRecord(recordDate: string): Promise<DailyRecord | null> {
    const db = this.readSnapshot();
    return db.daily_records[recordDate] ?? null;
  }

  async listDailyRecordsByMonth(yearMonth: string): Promise<DailyRecord[]> {
    const db = this.readSnapshot();
    return Object.values(db.daily_records)
      .filter((r) => r.record_date.startsWith(`${yearMonth}-`))
      .sort((a, b) => a.record_date.localeCompare(b.record_date));
  }

  async listAllDailyRecords(): Promise<DailyRecord[]> {
    const db = this.readSnapshot();
    return Object.values(db.daily_records).sort((a, b) =>
      a.record_date.localeCompare(b.record_date)
    );
  }

  async upsertDailyRecord(record: UpsertDailyRecordInput): Promise<DailyRecord> {
    if (record.is_trip_day !== 0 && record.is_trip_day !== 1) {
      throw new Error('Constraint violation: is_trip_day must be 0 or 1');
    }
    const db = this.readSnapshot();
    const next: DailyRecord = {
      record_date: record.record_date,
      is_trip_day: record.is_trip_day,
      trip_location: record.trip_location,
      text_note: record.text_note,
      updated_at: record.updated_at ?? new Date().toISOString(),
    };
    db.daily_records[next.record_date] = next;
    this.writeSnapshot(db);
    return next;
  }

  async getHandwritingNote(recordDate: string): Promise<HandwritingNote | null> {
    const db = this.readSnapshot();
    return db.handwriting_notes[recordDate] ?? null;
  }

  async listHandwritingNoteFlagsByMonth(yearMonth: string): Promise<HandwritingNoteFlag[]> {
    const db = this.readSnapshot();
    return Object.values(db.handwriting_notes)
      .filter((n) => n.record_date.startsWith(`${yearMonth}-`))
      .sort((a, b) => a.record_date.localeCompare(b.record_date))
      .map((n) => ({ record_date: n.record_date, stroke_count: n.stroke_count }));
  }

  async upsertHandwritingNote(note: UpsertHandwritingNoteInput): Promise<HandwritingNote> {
    if (!Number.isInteger(note.stroke_count) || note.stroke_count < 0) {
      throw new Error('Constraint violation: stroke_count must be >= 0');
    }
    if (!Number.isInteger(note.canvas_height) || note.canvas_height < 400) {
      throw new Error('Constraint violation: canvas_height must be >= 400');
    }
    const db = this.readSnapshot();
    const next: HandwritingNote = {
      record_date: note.record_date,
      strokes_json: note.strokes_json,
      stroke_count: note.stroke_count,
      canvas_height: note.canvas_height,
      updated_at: note.updated_at ?? new Date().toISOString(),
    };
    db.handwriting_notes[next.record_date] = next;
    this.writeSnapshot(db);
    return next;
  }

  async getExpenseById(id: string): Promise<Expense | null> {
    const db = this.readSnapshot();
    return db.expenses[id] ?? null;
  }

  async listExpensesByDate(expenseDate: string): Promise<Expense[]> {
    const db = this.readSnapshot();
    return Object.values(db.expenses)
      .filter((e) => e.expense_date === expenseDate)
      .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
  }

  async listExpensesByMonth(yearMonth: string): Promise<Expense[]> {
    const db = this.readSnapshot();
    return Object.values(db.expenses)
      .filter((e) => e.expense_date.startsWith(`${yearMonth}-`))
      .sort(
        (a, b) =>
          a.expense_date.localeCompare(b.expense_date) ||
          a.created_at.localeCompare(b.created_at) ||
          a.id.localeCompare(b.id)
      );
  }

  async listPendingExpenses(yearMonth?: string): Promise<Expense[]> {
    const db = this.readSnapshot();
    return Object.values(db.expenses)
      .filter(
        (e) =>
          e.invoice_status === 'pending' &&
          (!yearMonth || e.expense_date.startsWith(`${yearMonth}-`))
      )
      .sort(
        (a, b) =>
          b.expense_date.localeCompare(a.expense_date) ||
          b.created_at.localeCompare(a.created_at) ||
          b.id.localeCompare(a.id)
      );
  }

  async createExpense(expense: Expense): Promise<Expense> {
    assertExpenseConstraints(expense);
    const db = this.readSnapshot();
    db.expenses[expense.id] = { ...expense };
    this.writeSnapshot(db);
    return { ...expense };
  }

  async updateExpense(id: string, patch: UpdateExpensePatch): Promise<Expense> {
    const db = this.readSnapshot();
    const existing = db.expenses[id];
    if (!existing) {
      throw new Error(`Expense not found: ${id}`);
    }
    const next: Expense = {
      ...existing,
      ...patch,
      updated_at: patch.updated_at ?? new Date().toISOString(),
    };
    assertExpenseConstraints(next);
    db.expenses[id] = next;
    this.writeSnapshot(db);
    return { ...next };
  }

  async deleteExpense(id: string): Promise<void> {
    const db = this.readSnapshot();
    delete db.expenses[id];
    // Cascade delete attachments matching ON DELETE CASCADE
    for (const [attId, att] of Object.entries(db.expense_attachments)) {
      if (att.expense_id === id) {
        delete db.expense_attachments[attId];
      }
    }
    this.writeSnapshot(db);
  }
}
