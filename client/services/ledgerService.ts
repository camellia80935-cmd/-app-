import type { StorageRepository } from '../repositories/storageRepository';
import {
  isValidCategoryCode,
  isValidInvoiceStatus,
  type CategoryCode,
  type DailyRecord,
  type Expense,
  type HandwritingNote,
  type HandwritingStroke,
  type InvoiceStatus,
} from '../types/ledger';

export class LedgerValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LedgerValidationError';
  }
}

export function getTodayDateString(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatYearMonth(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function parseDateParts(dateStr: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) {
    throw new LedgerValidationError(`日期格式无效: ${dateStr}`);
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

const WEEKDAY_NAMES = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;

export function formatWeekdayLabel(dateStr: string): string {
  const { year, month, day } = parseDateParts(dateStr);
  const d = new Date(year, month - 1, day);
  return WEEKDAY_NAMES[d.getDay()];
}

export interface CalendarCell {
  dateStr: string | null;
  dayNumber: number | null;
}

export function buildMonthCalendarCells(year: number, month: number): CalendarCell[] {
  const firstDay = new Date(year, month - 1, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells: CalendarCell[] = [];

  for (let i = 0; i < startOffset; i++) {
    cells.push({ dateStr: null, dayNumber: null });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({
      dateStr: `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      dayNumber: d,
    });
  }
  return cells;
}

export function parseYuanInputToCents(raw: string | number): number {
  const str = typeof raw === 'number' ? raw.toString() : raw.trim();
  if (!str) {
    throw new LedgerValidationError('请输入大于 0 的金额');
  }
  const match = /^(\d+)(?:\.(\d+))?$/.exec(str);
  if (!match) {
    throw new LedgerValidationError('请输入大于 0 的有效金额');
  }
  const whole = match[1];
  const frac = match[2] ?? '';
  if (frac.length > 2) {
    throw new LedgerValidationError('金额最多支持两位小数（精确到分）');
  }
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents) || cents <= 0) {
    throw new LedgerValidationError('请输入大于 0 的金额');
  }
  return cents;
}

export function formatCents(cents: number): string {
  const safe = Math.trunc(cents);
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  const yuan = Math.floor(abs / 100);
  const fen = String(abs % 100).padStart(2, '0');
  return `${sign}¥${yuan}.${fen}`;
}

export function centsToInputString(cents: number): string {
  const abs = Math.abs(Math.trunc(cents));
  const yuan = Math.floor(abs / 100);
  const fen = String(abs % 100).padStart(2, '0');
  return `${yuan}.${fen}`;
}

export function sumExpenseCents(expenses: readonly Pick<Expense, 'amount_cents'>[]): number {
  return expenses.reduce((sum, item) => sum + item.amount_cents, 0);
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `exp_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export interface AddExpenseInput {
  expense_date: string;
  amountInput: string | number;
  category_code: CategoryCode;
  description?: string;
  invoice_status?: InvoiceStatus;
}

export interface EditExpenseInput {
  amountInput: string | number;
  category_code: CategoryCode;
  description?: string;
  invoice_status: InvoiceStatus;
}

export interface PendingOverview {
  count: number;
  totalCents: number;
}

export interface PendingDrawerItem {
  expense: Expense;
  isTripDay: boolean;
  tripLocation: string;
}

export const DEFAULT_CANVAS_HEIGHT = 800;
export const CANVAS_EXTEND_STEP = 300;
export const MIN_CANVAS_HEIGHT = 400;

export interface MonthlyCategorySummaryItem {
  categoryCode: CategoryCode;
  count: number;
  amountCents: number;
  percentage: number;
}

export interface MonthlyLedgerRow {
  expense: Expense;
  isTripDay: boolean;
  tripLocation: string;
}

export interface MonthlySummaryData {
  year: number;
  month: number;
  tripDaysCount: number;
  tripDays: DailyRecord[];
  totalAmountCents: number;
  totalExpenseCount: number;
  invoiceStats: {
    issued: { count: number; amountCents: number };
    pending: { count: number; amountCents: number };
    not_required: { count: number; amountCents: number };
  };
  categoryBreakdown: MonthlyCategorySummaryItem[];
  ledgerRows: MonthlyLedgerRow[];
}

export function computeMonthlySummary(
  year: number,
  month: number,
  dailyRecordsMap: Record<string, DailyRecord>,
  monthExpenses: Expense[]
): MonthlySummaryData {
  const ym = formatYearMonth(year, month);
  const tripDays = Object.values(dailyRecordsMap)
    .filter((r) => r.record_date.startsWith(`${ym}-`) && r.is_trip_day === 1)
    .sort((a, b) => a.record_date.localeCompare(b.record_date));

  const totalAmountCents = sumExpenseCents(monthExpenses);
  const invoiceStats = {
    issued: { count: 0, amountCents: 0 },
    pending: { count: 0, amountCents: 0 },
    not_required: { count: 0, amountCents: 0 },
  };

  const catMap = new Map<CategoryCode, { count: number; amountCents: number }>();

  for (const exp of monthExpenses) {
    invoiceStats[exp.invoice_status].count += 1;
    invoiceStats[exp.invoice_status].amountCents += exp.amount_cents;

    const existing = catMap.get(exp.category_code) ?? { count: 0, amountCents: 0 };
    existing.count += 1;
    existing.amountCents += exp.amount_cents;
    catMap.set(exp.category_code, existing);
  }

  const categoryBreakdown: MonthlyCategorySummaryItem[] = Array.from(catMap.entries())
    .map(([categoryCode, stats]) => ({
      categoryCode,
      count: stats.count,
      amountCents: stats.amountCents,
      percentage:
        totalAmountCents > 0 ? Math.round((stats.amountCents / totalAmountCents) * 100) : 0,
    }))
    .sort((a, b) => b.amountCents - a.amountCents || b.count - a.count);

  const ledgerRows: MonthlyLedgerRow[] = [...monthExpenses]
    .sort(
      (a, b) =>
        a.expense_date.localeCompare(b.expense_date) ||
        a.created_at.localeCompare(b.created_at) ||
        a.id.localeCompare(b.id)
    )
    .map((expense) => {
      const rec = dailyRecordsMap[expense.expense_date];
      return {
        expense,
        isTripDay: rec?.is_trip_day === 1,
        tripLocation: rec?.trip_location ?? '',
      };
    });

  return {
    year,
    month,
    tripDaysCount: tripDays.length,
    tripDays,
    totalAmountCents,
    totalExpenseCount: monthExpenses.length,
    invoiceStats,
    categoryBreakdown,
    ledgerRows,
  };
}

export class LedgerService {
  private readonly repo: StorageRepository;
  private readonly dailyWriteQueues = new Map<string, Promise<unknown>>();

  constructor(repo: StorageRepository) {
    this.repo = repo;
  }

  private enqueueDailyOp<T>(recordDate: string, op: () => Promise<T>): Promise<T> {
    const prev = this.dailyWriteQueues.get(recordDate) ?? Promise.resolve();
    const next = prev.then(op, op);
    this.dailyWriteQueues.set(recordDate, next);
    return next;
  }

  async init(): Promise<void> {
    await this.repo.init();
  }

  async getMonthData(year: number, month: number): Promise<{
    dailyRecordsMap: Record<string, DailyRecord>;
    monthExpenses: Expense[];
    handwritingFlagsMap: Record<string, number>;
  }> {
    const ym = formatYearMonth(year, month);
    const [records, monthExpenses, hwFlags] = await Promise.all([
      this.repo.listDailyRecordsByMonth(ym),
      this.repo.listExpensesByMonth(ym),
      this.repo.listHandwritingNoteFlagsByMonth(ym),
    ]);
    const dailyRecordsMap: Record<string, DailyRecord> = {};
    for (const r of records) {
      dailyRecordsMap[r.record_date] = r;
    }
    const handwritingFlagsMap: Record<string, number> = {};
    for (const f of hwFlags) {
      handwritingFlagsMap[f.record_date] = f.stroke_count;
    }
    return { dailyRecordsMap, monthExpenses, handwritingFlagsMap };
  }

  async getMonthlySummary(year: number, month: number): Promise<MonthlySummaryData> {
    const { dailyRecordsMap, monthExpenses } = await this.getMonthData(year, month);
    return computeMonthlySummary(year, month, dailyRecordsMap, monthExpenses);
  }

  async updateTextNote(recordDate: string, textNote: string): Promise<DailyRecord> {
    parseDateParts(recordDate);
    return this.enqueueDailyOp(recordDate, async () => {
      const existing = await this.repo.getDailyRecord(recordDate);
      return this.repo.upsertDailyRecord({
        record_date: recordDate,
        is_trip_day: existing?.is_trip_day ?? 0,
        trip_location: existing?.trip_location ?? '',
        text_note: textNote,
      });
    });
  }

  async getHandwriting(recordDate: string): Promise<{
    strokes: HandwritingStroke[];
    strokeCount: number;
    canvasHeight: number;
  }> {
    parseDateParts(recordDate);
    const note = await this.repo.getHandwritingNote(recordDate);
    if (!note) {
      return { strokes: [], strokeCount: 0, canvasHeight: DEFAULT_CANVAS_HEIGHT };
    }
    let strokes: HandwritingStroke[] = [];
    try {
      const parsed = JSON.parse(note.strokes_json);
      if (Array.isArray(parsed)) {
        strokes = parsed as HandwritingStroke[];
      }
    } catch {
      strokes = [];
    }
    return {
      strokes,
      strokeCount: note.stroke_count,
      canvasHeight: Math.max(MIN_CANVAS_HEIGHT, note.canvas_height || DEFAULT_CANVAS_HEIGHT),
    };
  }

  async saveHandwriting(
    recordDate: string,
    strokes: HandwritingStroke[],
    canvasHeight: number
  ): Promise<HandwritingNote> {
    parseDateParts(recordDate);
    const clampedHeight = Math.max(MIN_CANVAS_HEIGHT, Math.round(canvasHeight));
    const hasInk = strokes.some((s) => s.tool === 'pen' && s.points.length > 0);
    const normalized = hasInk ? strokes : [];
    const strokeCount = normalized.filter((s) => s.tool === 'pen').length;
    return this.repo.upsertHandwritingNote({
      record_date: recordDate,
      strokes_json: JSON.stringify(normalized),
      stroke_count: strokeCount,
      canvas_height: clampedHeight,
    });
  }

  async toggleTripDay(recordDate: string, isTripDay: boolean): Promise<DailyRecord> {
    parseDateParts(recordDate);
    return this.enqueueDailyOp(recordDate, async () => {
      const existing = await this.repo.getDailyRecord(recordDate);
      return this.repo.upsertDailyRecord({
        record_date: recordDate,
        is_trip_day: isTripDay ? 1 : 0,
        trip_location: existing?.trip_location ?? '',
        text_note: existing?.text_note ?? '',
      });
    });
  }

  async updateTripLocation(recordDate: string, tripLocation: string): Promise<DailyRecord> {
    parseDateParts(recordDate);
    return this.enqueueDailyOp(recordDate, async () => {
      const existing = await this.repo.getDailyRecord(recordDate);
      return this.repo.upsertDailyRecord({
        record_date: recordDate,
        is_trip_day: existing?.is_trip_day ?? 0,
        trip_location: tripLocation.trim(),
        text_note: existing?.text_note ?? '',
      });
    });
  }

  async addExpense(input: AddExpenseInput): Promise<Expense> {
    parseDateParts(input.expense_date);
    const amountCents = parseYuanInputToCents(input.amountInput);
    if (!isValidCategoryCode(input.category_code)) {
      throw new LedgerValidationError(`无效的费用分类: ${input.category_code}`);
    }
    const status: InvoiceStatus = input.invoice_status ?? 'pending';
    if (!isValidInvoiceStatus(status)) {
      throw new LedgerValidationError(`无效的开票状态: ${status}`);
    }
    const now = new Date().toISOString();
    return this.repo.createExpense({
      id: generateId(),
      expense_date: input.expense_date,
      amount_cents: amountCents,
      category_code: input.category_code,
      description: (input.description ?? '').trim(),
      invoice_status: status,
      created_at: now,
      updated_at: now,
    });
  }

  async editExpense(id: string, input: EditExpenseInput): Promise<Expense> {
    const amountCents = parseYuanInputToCents(input.amountInput);
    if (!isValidCategoryCode(input.category_code)) {
      throw new LedgerValidationError(`无效的费用分类: ${input.category_code}`);
    }
    if (!isValidInvoiceStatus(input.invoice_status)) {
      throw new LedgerValidationError(`无效的开票状态: ${input.invoice_status}`);
    }
    return this.repo.updateExpense(id, {
      amount_cents: amountCents,
      category_code: input.category_code,
      description: (input.description ?? '').trim(),
      invoice_status: input.invoice_status,
    });
  }

  async markInvoiceIssued(id: string): Promise<Expense> {
    return this.repo.updateExpense(id, { invoice_status: 'issued' });
  }

  async removeExpense(id: string): Promise<void> {
    await this.repo.deleteExpense(id);
  }

  async getGlobalPendingOverview(): Promise<PendingOverview> {
    const pending = await this.repo.listPendingExpenses();
    return {
      count: pending.length,
      totalCents: sumExpenseCents(pending),
    };
  }

  async listPendingForDrawer(
    filter: 'all' | 'month',
    currentYearMonth: string
  ): Promise<{ items: PendingDrawerItem[]; totalCents: number }> {
    const [pending, allRecords] = await Promise.all([
      this.repo.listPendingExpenses(filter === 'month' ? currentYearMonth : undefined),
      this.repo.listAllDailyRecords(),
    ]);
    const recordMap = new Map<string, DailyRecord>();
    for (const r of allRecords) {
      recordMap.set(r.record_date, r);
    }
    const items: PendingDrawerItem[] = pending.map((expense) => {
      const rec = recordMap.get(expense.expense_date);
      return {
        expense,
        isTripDay: rec?.is_trip_day === 1,
        tripLocation: rec?.trip_location ?? '',
      };
    });
    return {
      items,
      totalCents: sumExpenseCents(pending),
    };
  }
}
