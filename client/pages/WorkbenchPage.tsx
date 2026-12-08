import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarGrid } from '../components/CalendarGrid';
import { DayBillPanel } from '../components/DayBillPanel';
import { ExpenseModal } from '../components/ExpenseModal';
import { MonthlySummaryPage } from '../components/MonthlySummaryPage';
import { NotePanel } from '../components/NotePanel';
import { PendingInvoiceDrawer } from '../components/PendingInvoiceDrawer';
import { NotchToastHost, toast } from '../components/ui/NotchToastHost';
import { createDefaultRepository } from '../repositories';
import {
  computeMonthlySummary,
  formatCents,
  formatYearMonth,
  getTodayDateString,
  LedgerService,
  LedgerValidationError,
  parseDateParts,
  type PendingDrawerItem,
  type PendingOverview,
} from '../services/ledgerService';
import type {
  CategoryCode,
  DailyRecord,
  Expense,
  HandwritingStroke,
  InvoiceStatus,
} from '../types/ledger';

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

  const [currentView, setCurrentView] = useState<'workbench' | 'summary'>('workbench');
  const [notePanelOpen, setNotePanelOpen] = useState(false);

  const [viewYear, setViewYear] = useState(initialParts.year);
  const [viewMonth, setViewMonth] = useState(initialParts.month);
  const [selectedDate, setSelectedDate] = useState(todayStr);

  const [dailyRecordsMap, setDailyRecordsMap] = useState<Record<string, DailyRecord>>({});
  const [monthExpenses, setMonthExpenses] = useState<Expense[]>([]);
  const [handwritingFlagsMap, setHandwritingFlagsMap] = useState<Record<string, number>>({});
  const [globalPending, setGlobalPending] = useState<PendingOverview>({ count: 0, totalCents: 0 });

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerFilter, setDrawerFilter] = useState<'all' | 'month'>('all');
  const [drawerItems, setDrawerItems] = useState<PendingDrawerItem[]>([]);
  const [drawerTotalCents, setDrawerTotalCents] = useState(0);

  const showToast = useCallback((message: string) => {
    toast(message, { duration: 2200 });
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
      setHandwritingFlagsMap(monthData.handwritingFlagsMap);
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

  const handleCalendarDateClick = (dateStr: string) => {
    handleSelectDate(dateStr);
    setNotePanelOpen(true);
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

  const handleSaveTextNote = useCallback(
    async (dateStr: string, textNote: string) => {
      await service.updateTextNote(dateStr, textNote);
      await refreshData();
    },
    [service, refreshData]
  );

  const loadHandwriting = useCallback(
    (dateStr: string) => service.getHandwriting(dateStr),
    [service]
  );

  const handleSaveHandwriting = useCallback(
    async (dateStr: string, strokes: HandwritingStroke[], canvasHeight: number) => {
      await service.saveHandwriting(dateStr, strokes, canvasHeight);
      await refreshData();
    },
    [service, refreshData]
  );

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

  const monthlySummary = useMemo(
    () => computeMonthlySummary(viewYear, viewMonth, dailyRecordsMap, monthExpenses),
    [viewYear, viewMonth, dailyRecordsMap, monthExpenses]
  );

  return (
    <div className="min-h-screen p-3 md:p-4 flex flex-col items-center">
      <div className="w-full max-w-7xl bg-[#FAF7F2] border border-[#D8CFC2] rounded-2xl shadow-[0_8px_28px_rgba(84,70,52,0.10)] overflow-hidden relative flex flex-col">
        {currentView === 'workbench' ? (
          <>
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
                <h1 className="text-lg md:text-xl font-semibold font-num min-w-[116px] text-center text-[#433D36]">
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

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setCurrentView('summary')}
                  className="paper-btn px-3.5 py-1.5 rounded-full bg-[#EDF2FC] border-[#C6D5F5] text-[#385599] flex items-center gap-1.5 text-xs md:text-sm font-medium hover:bg-[#E2EAFB] cursor-pointer"
                >
                  <span>月度汇总</span>
                  <span className="font-num text-xs opacity-90">
                    · {monthlySummary.tripDaysCount}天 ·{' '}
                    {formatCents(monthlySummary.totalAmountCents)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDrawerFilter('all');
                    setDrawerOpen(true);
                  }}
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
              </div>
            </header>

            <main className="grid grid-cols-1 lg:grid-cols-12 min-h-[570px]">
              <CalendarGrid
                year={viewYear}
                month={viewMonth}
                todayStr={todayStr}
                selectedDate={selectedDate}
                notePanelOpen={notePanelOpen}
                dailyRecordsMap={dailyRecordsMap}
                handwritingFlagsMap={handwritingFlagsMap}
                monthExpenses={monthExpenses}
                onSelectDate={handleCalendarDateClick}
              />
              <DayBillPanel
                selectedDate={selectedDate}
                notePanelOpen={notePanelOpen}
                dailyRecord={dailyRecordsMap[selectedDate] ?? null}
                dayExpenses={dayExpenses}
                onToggleNotePanel={() => setNotePanelOpen((v) => !v)}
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
              {notePanelOpen && (
                <NotePanel
                  selectedDate={selectedDate}
                  initialTextNote={dailyRecordsMap[selectedDate]?.text_note ?? ''}
                  loadHandwriting={loadHandwriting}
                  onSaveTextNote={handleSaveTextNote}
                  onSaveHandwriting={handleSaveHandwriting}
                  onClose={() => setNotePanelOpen(false)}
                  onNotifyToast={showToast}
                />
              )}
            </main>
          </>
        ) : (
          <MonthlySummaryPage
            summary={monthlySummary}
            onBackToWorkbench={() => setCurrentView('workbench')}
            onChangeMonth={handleChangeMonth}
            onJumpToDateWithNote={(dateStr) => {
              handleSelectDate(dateStr);
              setCurrentView('workbench');
              setNotePanelOpen(true);
            }}
            onOpenMonthPendingDrawer={() => {
              setDrawerFilter('month');
              setDrawerOpen(true);
            }}
          />
        )}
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
          setCurrentView('workbench');
          setNotePanelOpen(true);
          setDrawerOpen(false);
        }}
        onQuickIssue={(id) => void handleQuickIssue(id)}
      />

      <NotchToastHost />
    </div>
  );
}
