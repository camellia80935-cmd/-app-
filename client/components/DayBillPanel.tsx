import { useEffect, useRef, useState } from 'react';
import { formatCents, formatWeekdayLabel, sumExpenseCents } from '../services/ledgerService';
import { getCategoryLabel, type DailyRecord, type Expense } from '../types/ledger';
import { CategoryIconBadge, HairlineEmptyLedgerSvg } from './CategoryIcons';
import { InvoiceStamp } from './ui/InvoiceStamp';
import { PaperSwitch } from './ui/PaperSwitch';

interface DayBillPanelProps {
  selectedDate: string;
  dailyRecord: DailyRecord | null;
  dayExpenses: Expense[];
  onToggleTripDay: (isTrip: boolean) => void;
  onSaveTripLocation: (dateStr: string, location: string) => void;
  onOpenCreateExpense: () => void;
  onOpenEditExpense: (expense: Expense) => void;
  onQuickIssueExpense: (id: string) => void;
}

export function DayBillPanel({
  selectedDate,
  dailyRecord,
  dayExpenses,
  onToggleTripDay,
  onSaveTripLocation,
  onOpenCreateExpense,
  onOpenEditExpense,
  onQuickIssueExpense,
}: DayBillPanelProps) {
  const isTrip = dailyRecord?.is_trip_day === 1;
  const [locationDraft, setLocationDraft] = useState(dailyRecord?.trip_location ?? '');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current !== null) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    setLocationDraft(dailyRecord?.trip_location ?? '');
  }, [selectedDate, dailyRecord?.trip_location]);

  useEffect(() => {
    return () => {
      if (debounceRef.current !== null) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const handleLocationChange = (value: string) => {
    setLocationDraft(value);
    const targetDate = selectedDate;
    if (debounceRef.current !== null) {
      clearTimeout(debounceRef.current);
    }
    debounceRef.current = setTimeout(() => {
      debounceRef.current = null;
      onSaveTripLocation(targetDate, value);
    }, 250);
  };

  const handleLocationBlur = () => {
    if (debounceRef.current !== null) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    if (locationDraft.trim() !== (dailyRecord?.trip_location ?? '')) {
      onSaveTripLocation(selectedDate, locationDraft);
    }
  };

  const subtotalCents = sumExpenseCents(dayExpenses);

  return (
    <section className="md:col-span-5 p-4 md:p-5 pl-7 md:pl-8 bg-[#FFFDF9] binder-holes flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-dashed border-[#DFD8CC]">
          <div>
            <div className="text-lg font-semibold font-num text-[#433D36]">
              {selectedDate} {formatWeekdayLabel(selectedDate)}
            </div>
            <div className="text-xs text-[#857D73]">点击费用可编辑 · 点印章一键核销</div>
          </div>
          <button
            type="button"
            onClick={onOpenCreateExpense}
            className="paper-btn px-4 py-2 rounded-xl bg-[#3B5B9E] text-[#FFFDF9] text-sm font-medium flex items-center gap-1.5 shrink-0 hover:bg-[#324E8A] cursor-pointer"
          >
            <span>+ 记一笔</span>
          </button>
        </div>

        <div className="my-3 p-3 rounded-xl bg-[#FAF7F2] border border-[#E4DDD2] flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-[#433D36]">出差日</span>
              {isTrip && (
                <span className="px-2 py-0.5 rounded-md bg-[#EDF2FC] text-[#385599] text-[11px] font-medium border border-[#C6D5F5]">
                  出差贴纸
                </span>
              )}
            </div>
            <PaperSwitch
              checked={isTrip}
              onCheckedChange={onToggleTripDay}
              aria-label="出差日"
            />
          </div>
          <input
            type="text"
            aria-label="出差地点 / 事由"
            value={locationDraft}
            onChange={(e) => handleLocationChange(e.target.value)}
            onBlur={handleLocationBlur}
            placeholder="出差地点 / 事由（选填，如：上海客户拜访）"
            className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#FFFDF9] border border-[#DFD8CC] focus:border-[#3B5B9E] focus:outline-none text-[#433D36] placeholder-[#A8A095]"
          />
        </div>

        <div className="space-y-2.5 mt-2">
          {dayExpenses.length === 0 ? (
            <div className="py-10 flex flex-col items-center justify-center text-center gap-2.5 border border-dashed border-[#DFD8CC] rounded-xl bg-[#FAF7F2]/60">
              <HairlineEmptyLedgerSvg />
              <div className="text-xs text-[#857D73]">当日暂无报销费用</div>
              <button
                type="button"
                onClick={onOpenCreateExpense}
                className="paper-btn px-3 py-1 rounded-lg bg-[#FFFDF9] text-xs font-medium text-[#433D36] cursor-pointer"
              >
                + 记一笔
              </button>
            </div>
          ) : (
            dayExpenses.map((exp) => (
              <div
                key={exp.id}
                role="button"
                tabIndex={0}
                onClick={() => onOpenEditExpense(exp)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenEditExpense(exp);
                  }
                }}
                className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DFD4] flex items-center justify-between gap-2 cursor-pointer hover:border-[#C9BFAF] hover:bg-[#F6F2EA] transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <CategoryIconBadge code={exp.category_code} />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#433D36] truncate">
                      {getCategoryLabel(exp.category_code)}
                    </div>
                    {exp.description && (
                      <div className="text-[11px] text-[#857D73] truncate">{exp.description}</div>
                    )}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className="text-sm font-semibold font-num text-[#433D36]">
                    {formatCents(exp.amount_cents)}
                  </span>
                  <InvoiceStamp
                    status={exp.invoice_status}
                    onQuickIssue={
                      exp.invoice_status === 'pending'
                        ? () => onQuickIssueExpense(exp.id)
                        : undefined
                    }
                  />
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-[#E4DDD2] flex items-center justify-between">
        <span className="text-xs font-medium text-[#857D73]">
          当日报销小计（<span className="font-num">{dayExpenses.length}</span> 笔）
        </span>
        <span className="text-lg font-semibold font-num text-[#433D36]">
          {formatCents(subtotalCents)}
        </span>
      </div>
    </section>
  );
}
