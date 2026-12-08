import { buildMonthCalendarCells, formatCents, sumExpenseCents } from '../services/ledgerService';
import type { DailyRecord, Expense } from '../types/ledger';

interface CalendarGridProps {
  year: number;
  month: number;
  todayStr: string;
  selectedDate: string;
  notePanelOpen: boolean;
  dailyRecordsMap: Record<string, DailyRecord>;
  handwritingFlagsMap: Record<string, number>;
  monthExpenses: Expense[];
  onSelectDate: (dateStr: string) => void;
}

const WEEKDAY_HEADERS = ['一', '二', '三', '四', '五', '六', '日'] as const;

export function CalendarGrid({
  year,
  month,
  todayStr,
  selectedDate,
  notePanelOpen,
  dailyRecordsMap,
  handwritingFlagsMap,
  monthExpenses,
  onSelectDate,
}: CalendarGridProps) {
  const cells = buildMonthCalendarCells(year, month);

  return (
    <section
      className={`${
        notePanelOpen ? 'lg:col-span-5 p-4' : 'lg:col-span-7 p-4 md:p-5'
      } border-b lg:border-b-0 lg:border-r border-[#E4DDD2]`}
    >
      <div className="grid grid-cols-7 text-center text-xs font-medium text-[#857D73] mb-2">
        {WEEKDAY_HEADERS.map((w) => (
          <div key={w}>{w}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((cell, idx) => {
          if (!cell.dateStr || cell.dayNumber === null) {
            return <div key={`blank-${idx}`} className="h-20 rounded-xl bg-[#F4F1EB]/60" />;
          }

          const dateStr = cell.dateStr;
          const rec = dailyRecordsMap[dateStr];
          const dayExps = monthExpenses.filter((e) => e.expense_date === dateStr);
          const dayTotalCents = sumExpenseCents(dayExps);
          const hasPending = dayExps.some((e) => e.invoice_status === 'pending');
          const hasNote = Boolean(
            (rec?.text_note?.trim().length ?? 0) > 0 || (handwritingFlagsMap[dateStr] ?? 0) > 0
          );
          const isSelected = selectedDate === dateStr;
          const isToday = dateStr === todayStr;

          return (
            <button
              key={dateStr}
              type="button"
              data-date={dateStr}
              aria-label={dateStr}
              aria-pressed={isSelected}
              onClick={() => onSelectDate(dateStr)}
              className={`h-20 p-1.5 rounded-xl border text-left flex flex-col justify-between relative transition-all cursor-pointer ${
                isSelected
                  ? 'bg-[#FFFDF9] border-[#3B5B9E] ring-1 ring-[#3B5B9E]/30 shadow-[0_2px_8px_rgba(59,91,158,0.12)]'
                  : 'bg-[#FFFDF9]/85 border-[#E6DFD4] hover:border-[#C9BFAF]'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span
                  className={`text-xs font-medium font-num ${
                    isToday
                      ? 'px-1.5 py-0.5 rounded-full bg-[#3B5B9E] text-[#FFFDF9]'
                      : 'text-[#5A534A]'
                  }`}
                >
                  {cell.dayNumber}
                </span>
                <div className="flex items-center gap-1">
                  {hasNote && (
                    <svg
                      data-testid={`note-icon-${dateStr}`}
                      className="w-3 h-3 text-[#857D73]"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2}
                      aria-label="有备注"
                    >
                      <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                  )}
                  {hasPending && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#C8503B]"
                      title="有待开发票"
                    />
                  )}
                </div>
              </div>

              <div className="space-y-0.5 w-full overflow-hidden">
                {rec?.is_trip_day === 1 && (
                  <div className="truncate px-1.5 py-0.5 rounded-md bg-[#EDF2FC] text-[#385599] text-[10px] font-medium">
                    出差{rec.trip_location ? `·${rec.trip_location}` : ''}
                  </div>
                )}
                {dayTotalCents > 0 && (
                  <div className="text-[11px] font-medium font-num text-[#433D36] truncate">
                    {formatCents(dayTotalCents)}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
