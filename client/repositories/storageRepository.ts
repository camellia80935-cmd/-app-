import type { DailyRecord, Expense, HandwritingNote, HandwritingNoteFlag } from '../types/ledger';

export type UpsertDailyRecordInput = Omit<DailyRecord, 'updated_at'> & {
  updated_at?: string;
};

export type UpsertHandwritingNoteInput = Omit<HandwritingNote, 'updated_at'> & {
  updated_at?: string;
};

export type UpdateExpensePatch = Partial<
  Pick<
    Expense,
    'amount_cents' | 'category_code' | 'description' | 'invoice_status' | 'updated_at'
  >
>;

export interface StorageRepository {
  init(): Promise<void>;
  getDailyRecord(recordDate: string): Promise<DailyRecord | null>;
  listDailyRecordsByMonth(yearMonth: string): Promise<DailyRecord[]>;
  listAllDailyRecords(): Promise<DailyRecord[]>;
  upsertDailyRecord(record: UpsertDailyRecordInput): Promise<DailyRecord>;
  getHandwritingNote(recordDate: string): Promise<HandwritingNote | null>;
  listHandwritingNoteFlagsByMonth(yearMonth: string): Promise<HandwritingNoteFlag[]>;
  upsertHandwritingNote(note: UpsertHandwritingNoteInput): Promise<HandwritingNote>;
  getExpenseById(id: string): Promise<Expense | null>;
  listExpensesByDate(expenseDate: string): Promise<Expense[]>;
  listExpensesByMonth(yearMonth: string): Promise<Expense[]>;
  listPendingExpenses(yearMonth?: string): Promise<Expense[]>;
  createExpense(expense: Expense): Promise<Expense>;
  updateExpense(id: string, patch: UpdateExpensePatch): Promise<Expense>;
  deleteExpense(id: string): Promise<void>;
}
