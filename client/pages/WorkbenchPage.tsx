import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarGrid } from '../components/CalendarGrid';
import { DayBillPanel } from '../components/DayBillPanel';
import { ExpenseModal } from '../components/ExpenseModal';
import { PendingInvoiceDrawer } from '../components/PendingInvoiceDrawer';
import { NotchToastHost, type ToastState } from '../components/ui/NotchToastHost';
import { createDefaultRepository } from '../repositories';
import {
  formatCents,
  formatYearMonth,
  getTodayDateString,
  LedgerService,
  LedgerValidationError,
  parseDateParts,
  type PendingDrawerItem,
  type PendingOverview,
} from '../services/ledgerService';
import type { CategoryCode, DailyRecord, Expense, InvoiceStatus } from '../types/ledger';

interface WorkbenchPageProps {
  service?: LedgerService;
  initialToday?: string;
}

export function WorkbenchPage({ service: externalService, initialToday }: WorkbenchPageProps) {
  const service = useMemo(
    () => externalService ?? new LedgerService(createDefaultRepository()),
    [externalService]
  );

  const todayStr = useMemo(() => initialToday ?? getTodayDateString(), [initialToday]);
  const initialParts = useMemo(() => parseDateParts(todayStr), [todayStr]);

  const [viewYear, setViewYear] = useState(initialParts.year);
  const [viewMonth, setViewMonth] = useState(initialParts.month);
  const [selectedDate, setSelectedDate] = useState(todayStr);

  const [dailyRecordsMap, setDailyRecordsMap] = useState<Record<string, DailyRecord>>({});
  const [monthExpenses, setMonthExpenses] = useState<Expense[]>([]);
  const [globalPending, setGlobalPending] = useState<PendingOverview>({ count: 0, totalCents: 0 });

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerFilter, setDrawerFilter] = useState<'all' | 'month'>('all');
  const [drawerItems, setDrawerItems] = useState<PendingDrawerItem[]>([]);
  const [drawerTotalCents, setDrawerTotalCents] = useState(0);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    setToast({ id: Date.now(), message });
    if (toastTimerRef.current !== null) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const refreshData = useCallback(
    async (targetYear = viewYear, targetMonth = viewMonth, targetFilter = drawerFilter) => {
      const ym = formatYearMonth(targetYear, targetMonth);
      const [monthData, pendingOverview, drawerData] = await Promise.all([
        service.getMonthData(targetYear, targetMonth),
        service.getGlobalPendingOverview(),
        service.listPendingForDrawer(targetFilter, ym),
      ]);
      setDailyRecordsMap(monthData.dailyRecordsMap);
      setMonthExpenses(monthData.monthExpenses);
      setGlobalPending(pendingOverview);
      setDrawerItems(drawerData.items);
      setDrawerTotalCents(drawerData.totalCents);
    },
    [service, viewYear, viewMonth, drawerFilter]
  );

  useEffect(() => {
    let active = true;
    void (async () => {
      await service.init();
      if (active) {
        await refreshData();
      }
    })();
    return () => {
      active = false;
    };
  }, [service, refreshData]);

  const handleChangeMonth = (delta: number) => {
    let nextMonth = viewMonth + delta;
    let nextYear = viewYear;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    setViewYear(nextYear);
    setViewMonth(nextMonth);
    setSelectedDate(`${nextYear}-${String(nextMonth).padStart(2, '0')}-01`);
  };

  const handleFocusToday = () => {
    const parts = parseDateParts(todayStr);
    setViewYear(parts.year);
    setViewMonth(parts.month);
    setSelectedDate(todayStr);
  };

  const handleSelectDate = (dateStr: string) => {
    const parts = parseDateParts(dateStr);
    setViewYear(parts.year);
    setViewMonth(parts.month);
    setSelectedDate(dateStr);
  };

  const handleToggleTripDay = async (isTrip: boolean) => {
    await service.toggleTripDay(selectedDate, isTrip);
    await refreshData();
    showToast(isTrip ? '已标记为出差日' : '已取消出差日（当日费用已保留）');
  };

  const handleSaveTripLocation = async (dateStr: string, location: string) => {
    await service.updateTripLocation(dateStr, location);
    await refreshData();
  };

  const handleSaveExpense = async (payload: {
    amountInput: string;
    category_code: CategoryCode;
    description: string;
    invoice_status: InvoiceStatus;
  }) => {
    try {
      if (editingExpense) {
        await service.editExpense(editingExpense.id, payload);
        showToast('✓ 已更新费用记录');
      } else {
        await service.addExpense({
          expense_date: selectedDate,
          ...payload,
        });
        showToast('✓ 已记入账本');
      }
      setExpenseModalOpen(false);
      setEditingExpense(null);
      await refreshData();
    } catch (err) {
      if (err instanceof LedgerValidationError) {
        showToast(err.message);
        return;
      }
      throw err;
    }
  };

  const handleDeleteExpense = async (id: string) => {
    await service.removeExpense(id);
    setExpenseModalOpen(false);
    setEditingExpense(null);
    await refreshData();
    showToast('✓ 已删除该笔费用');
  };

  const handleQuickIssue = async (id: string) => {
    await service.markInvoiceIssued(id);
    await refreshData();
    showToast('✓ 已标为已开发票');
  };

  const dayExpenses = useMemo(
    () => monthExpenses.filter((e) => e.expense_date === selectedDate),
    [monthExpenses, selectedDate]
  );

  return (
    <div className="min-h-screen p-3 md:p-5 flex flex-col items-center">
      <div className="w-full max-w-5xl bg-[#FAF7F2] border border-[#D8CFC2] rounded-2xl shadow-[0_8px_28px_rgba(84,70,52,0.10)] overflow-hidden relative flex flex-col">
        <header className="px-4 md:px-6 py-3 bg-[#FFFDF9] border-b border-[#E4DDD2] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="上个月"
              onClick={() => handleChangeMonth(-1)}
              className="paper-btn w-8 h-8 rounded-lg bg-[#FFFDF9] flex items-center justify-center text-sm text-[#6E675E] hover:bg-[#FAF7F2] cursor-pointer"
            >
              ◀
            </button>
            <h1 className="text-lg md:text-xl font-semibold font-num min-w-[118px] text-center text-[#433D36]">
              {viewYear}年 {String(viewMonth).padStart(2, '0')}月
            </h1>
            <button
              type="button"
              aria-label="下个月"
              onClick={() => handleChangeMonth(1)}
              className="paper-btn w-8 h-8 rounded-lg bg-[#FFFDF9] flex items-center justify-center text-sm text-[#6E675E] hover:bg-[#FAF7F2] cursor-pointer"
            >
              ▶
            </button>
            <button
              type="button"
              onClick={handleFocusToday}
              className="paper-btn px-3 h-8 rounded-lg bg-[#F4F1EB] text-xs font-medium text-[#5A534A] ml-1 hover:bg-[#EBE6DD] cursor-pointer"
            >
              今天
            </button>
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className={
              globalPending.count > 0
                ? 'paper-btn px-3.5 py-1.5 rounded-full bg-[#FDF3E4] border-[#ECD0C3] text-[#C8503B] flex items-center gap-2 text-xs md:text-sm font-medium cursor-pointer'
                : 'paper-btn px-3.5 py-1.5 rounded-full bg-[#E9F5F0] border-[#C5E3D7] text-[#2F856B] flex items-center gap-2 text-xs md:text-sm font-medium cursor-pointer'
            }
          >
            {globalPending.count > 0 ? (
              <>
                <span className="w-2 h-2 rounded-full bg-[#C8503B]" />
                <span>
                  待开发票 {globalPending.count} 笔 ·{' '}
                  <span className="font-num font-semibold">
                    {formatCents(globalPending.totalCents)}
                  </span>
                </span>
              </>
            ) : (
              <span>✓ 暂无待开发票</span>
            )}
          </button>
        </header>

        <main className="grid grid-cols-1 md:grid-cols-12 min-h-[540px]">
          <CalendarGrid
            year={viewYear}
            month={viewMonth}
            todayStr={todayStr}
            selectedDate={selectedDate}
            dailyRecordsMap={dailyRecordsMap}
            monthExpenses={monthExpenses}
            onSelectDate={handleSelectDate}
          />
          <DayBillPanel
            selectedDate={selectedDate}
            dailyRecord={dailyRecordsMap[selectedDate] ?? null}
            dayExpenses={dayExpenses}
            onToggleTripDay={(checked) => void handleToggleTripDay(checked)}
            onSaveTripLocation={(dateStr, loc) => void handleSaveTripLocation(dateStr, loc)}
            onOpenCreateExpense={() => {
              setEditingExpense(null);
              setExpenseModalOpen(true);
            }}
            onOpenEditExpense={(exp) => {
              setEditingExpense(exp);
              setExpenseModalOpen(true);
            }}
            onQuickIssueExpense={(id) => void handleQuickIssue(id)}
          />
        </main>
      </div>

      <ExpenseModal
        open={expenseModalOpen}
        selectedDate={selectedDate}
        editingExpense={editingExpense}
        onClose={() => {
          setExpenseModalOpen(false);
          setEditingExpense(null);
        }}
        onSave={handleSaveExpense}
        onDelete={handleDeleteExpense}
      />

      <PendingInvoiceDrawer
        open={drawerOpen}
        filter={drawerFilter}
        items={drawerItems}
        totalCents={drawerTotalCents}
        onClose={() => setDrawerOpen(false)}
        onChangeFilter={(f) => setDrawerFilter(f)}
        onLocateDate={(dateStr) => {
          handleSelectDate(dateStr);
          setDrawerOpen(false);
        }}
        onQuickIssue={(id) => void handleQuickIssue(id)}
      />

      <NotchToastHost toast={toast} />
    </div>
  );
}
