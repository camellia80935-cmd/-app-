import { describe, expect, it } from 'vitest';
import {
  LocalStorageRepository,
  SqliteStorageRepository,
  type SqliteExecutor,
} from '../client/repositories';
import {
  formatCents,
  LedgerService,
  LedgerValidationError,
  parseYuanInputToCents,
  sumExpenseCents,
} from '../client/services/ledgerService';
import { getCategoryLabel, VALID_CATEGORY_CODES } from '../client/types/ledger';

describe('LedgerService & StorageRepository integration', () => {
  it('parses and sums yuan amounts in integer cents without floating-point error', async () => {
    expect(parseYuanInputToCents('128.50')).toBe(12850);
    expect(parseYuanInputToCents('19.99')).toBe(1999);
    expect(parseYuanInputToCents('0.1')).toBe(10);
    expect(parseYuanInputToCents('0.2')).toBe(20);
    expect(formatCents(10 + 20)).toBe('¥0.30');

    expect(() => parseYuanInputToCents('0')).toThrow(LedgerValidationError);
    expect(() => parseYuanInputToCents('-5')).toThrow(LedgerValidationError);
    expect(() => parseYuanInputToCents('12.345')).toThrow(LedgerValidationError);
    expect(() => parseYuanInputToCents('')).toThrow(LedgerValidationError);

    const repo = new LocalStorageRepository('test_cents_db');
    const service = new LedgerService(repo);
    await service.init();

    const e1 = await service.addExpense({
      expense_date: '2026-12-08',
      amountInput: '128.50',
      category_code: 'travel/train',
    });
    const e2 = await service.addExpense({
      expense_date: '2026-12-08',
      amountInput: '46.55',
      category_code: 'local_transport/taxi',
    });
    const e3 = await service.addExpense({
      expense_date: '2026-12-08',
      amountInput: '19.99',
      category_code: 'dining',
    });

    const total = sumExpenseCents([e1, e2, e3]);
    expect(total).toBe(19504);
    expect(formatCents(total)).toBe('¥195.04');
  });

  it('supports all 9 category leaf codes and rejects invalid codes', async () => {
    expect(VALID_CATEGORY_CODES).toHaveLength(9);
    const repo = new LocalStorageRepository('test_cats_db');
    const service = new LedgerService(repo);
    await service.init();

    for (const code of VALID_CATEGORY_CODES) {
      const created = await service.addExpense({
        expense_date: '2026-12-08',
        amountInput: '10.00',
        category_code: code,
      });
      expect(created.category_code).toBe(code);
      expect(getCategoryLabel(code).length).toBeGreaterThan(0);
    }

    await expect(
      service.addExpense({
        expense_date: '2026-12-08',
        amountInput: '10.00',
        category_code: 'invalid/cat' as never,
      })
    ).rejects.toThrow(LedgerValidationError);
  });

  it('decouples trip day flag from expenses in both directions', async () => {
    const repo = new LocalStorageRepository('test_decouple_db');
    const service = new LedgerService(repo);
    await service.init();

    // 1. Adding expense on unmarked date does NOT mark it as trip day
    await service.addExpense({
      expense_date: '2026-12-09',
      amountInput: '35.00',
      category_code: 'local_transport/taxi',
      description: '市区打车',
    });
    const recBefore = await repo.getDailyRecord('2026-12-09');
    expect(recBefore).toBeNull();

    // 2. Updating trip location while switch is OFF keeps is_trip_day = 0
    const recLoc = await service.updateTripLocation('2026-12-09', '北京');
    expect(recLoc.is_trip_day).toBe(0);
    expect(recLoc.trip_location).toBe('北京');

    // 3. Turning trip day ON then OFF preserves all expenses on that date
    await service.toggleTripDay('2026-12-09', true);
    await service.toggleTripDay('2026-12-09', false);
    const recAfter = await repo.getDailyRecord('2026-12-09');
    expect(recAfter?.is_trip_day).toBe(0);
    const expenses = await repo.listExpensesByDate('2026-12-09');
    expect(expenses).toHaveLength(1);
    expect(expenses[0].amount_cents).toBe(3500);
  });

  it('aggregates cross-month pending invoices, filters by month, and persists across reload', async () => {
    const storageKey = 'test_persist_db';
    const service1 = new LedgerService(new LocalStorageRepository(storageKey));
    await service1.init();

    await service1.toggleTripDay('2026-11-27', true);
    await service1.updateTripLocation('2026-11-27', '杭州');
    const novExp = await service1.addExpense({
      expense_date: '2026-11-27',
      amountInput: '580.00',
      category_code: 'accommodation',
      invoice_status: 'pending',
    });
    await service1.addExpense({
      expense_date: '2026-12-08',
      amountInput: '120.50',
      category_code: 'travel/train',
      invoice_status: 'pending',
    });

    const overview = await service1.getGlobalPendingOverview();
    expect(overview.count).toBe(2);
    expect(overview.totalCents).toBe(70050);

    const monthOnly = await service1.listPendingForDrawer('month', '2026-12');
    expect(monthOnly.items).toHaveLength(1);
    expect(monthOnly.totalCents).toBe(12050);

    await service1.markInvoiceIssued(novExp.id);

    // Simulate page reload with fresh service & repository instance
    const service2 = new LedgerService(new LocalStorageRepository(storageKey));
    await service2.init();
    const overviewAfter = await service2.getGlobalPendingOverview();
    expect(overviewAfter.count).toBe(1);
    expect(overviewAfter.totalCents).toBe(12050);
    const allPending = await service2.listPendingForDrawer('all', '2026-12');
    expect(allPending.items[0].expense.expense_date).toBe('2026-12-08');
  });

  it('initializes all 4 SQLite tables and indexes via SqliteStorageRepository', async () => {
    const executed: string[] = [];
    const mockExecutor: SqliteExecutor = {
      async execute(sql) {
        executed.push(sql);
      },
      async run() {},
      async query() {
        return { values: [] };
      },
    };

    const sqliteRepo = new SqliteStorageRepository(mockExecutor);
    await sqliteRepo.init();

    const joined = executed.join('\n');
    expect(joined).toContain('PRAGMA foreign_keys = ON;');
    expect(joined).toContain('PRAGMA journal_mode = WAL;');
    expect(joined).toContain('CREATE TABLE IF NOT EXISTS daily_records');
    expect(joined).toContain('CREATE TABLE IF NOT EXISTS handwriting_notes');
    expect(joined).toContain('CREATE TABLE IF NOT EXISTS expenses');
    expect(joined).toContain('CREATE TABLE IF NOT EXISTS expense_attachments');
    expect(joined).toContain('idx_expenses_date');
    expect(joined).toContain('idx_expenses_pending_invoice');
    expect(joined).toContain('idx_attachments_expense_id');
  });

  it('computes monthly summary distinguishing trip days from all monthly expenses', async () => {
    const repo = new LocalStorageRepository('test_m2_summary_db');
    const service = new LedgerService(repo);
    await service.init();

    // 1. Trip day without expenses
    await service.toggleTripDay('2026-12-06', true);
    await service.updateTripLocation('2026-12-06', '上海');

    // 2. Trip day with expenses
    await service.toggleTripDay('2026-12-08', true);
    await service.updateTripLocation('2026-12-08', '上海');
    await service.addExpense({
      expense_date: '2026-12-08',
      amountInput: '420.00',
      category_code: 'travel/train',
      invoice_status: 'pending',
    });

    // 3. Non-trip day with expense
    await service.addExpense({
      expense_date: '2026-12-09',
      amountInput: '35.50',
      category_code: 'local_transport/taxi',
      invoice_status: 'issued',
    });

    const summary = await service.getMonthlySummary(2026, 12);
    expect(summary.tripDaysCount).toBe(2);
    expect(summary.totalExpenseCount).toBe(2);
    expect(summary.totalAmountCents).toBe(45550);
    expect(summary.invoiceStats.pending).toEqual({ count: 1, amountCents: 42000 });
    expect(summary.invoiceStats.issued).toEqual({ count: 1, amountCents: 3550 });
    expect(summary.categoryBreakdown[0].categoryCode).toBe('travel/train');
  });

  it('preserves trip day and location when updating text_note and persists handwriting', async () => {
    const repo = new LocalStorageRepository('test_m2_notes_db');
    const service = new LedgerService(repo);
    await service.init();

    await service.toggleTripDay('2026-12-08', true);
    await service.updateTripLocation('2026-12-08', '杭州');
    const updated = await service.updateTextNote('2026-12-08', '拜访客户');

    expect(updated.is_trip_day).toBe(1);
    expect(updated.trip_location).toBe('杭州');
    expect(updated.text_note).toBe('拜访客户');

    await service.saveHandwriting(
      '2026-12-08',
      [{ tool: 'pen', color: '#433D36', width: 2, points: [[10, 10, 0.5], [30, 30, 0.6]] }],
      1100
    );

    const hw = await service.getHandwriting('2026-12-08');
    expect(hw.strokeCount).toBe(1);
    expect(hw.canvasHeight).toBe(1100);
    expect(hw.strokes).toHaveLength(1);

    const flags = await repo.listHandwritingNoteFlagsByMonth('2026-12');
    expect(flags).toEqual([{ record_date: '2026-12-08', stroke_count: 1 }]);
  });
});
