import { formatCents, type MonthlySummaryData } from '../services/ledgerService';
import { getCategoryLabel } from '../types/ledger';
import { CategoryIconBadge } from './CategoryIcons';
import { InvoiceStamp } from './ui/InvoiceStamp';

interface MonthlySummaryPageProps {
  summary: MonthlySummaryData;
  onBackToWorkbench: () => void;
  onChangeMonth: (delta: number) => void;
  onJumpToDateWithNote: (dateStr: string) => void;
  onOpenMonthPendingDrawer: () => void;
}

export function MonthlySummaryPage({
  summary,
  onBackToWorkbench,
  onChangeMonth,
  onJumpToDateWithNote,
  onOpenMonthPendingDrawer,
}: MonthlySummaryPageProps) {
  return (
    <div className="flex flex-col min-h-[620px]">
      <header className="px-4 md:px-6 py-3 bg-[#FFFDF9] border-b border-[#E4DDD2] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToWorkbench}
            className="paper-btn px-3 py-1.5 rounded-lg bg-[#FAF7F2] text-xs font-medium text-[#433D36] hover:bg-[#F4F1EB] cursor-pointer"
          >
            ← 返回日历账本
          </button>
          <h1 className="text-base md:text-lg font-semibold text-[#433D36]">
            月度出差与报销自动汇总
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="上个月"
            onClick={() => onChangeMonth(-1)}
            className="paper-btn w-8 h-8 rounded-lg bg-[#FFFDF9] text-sm cursor-pointer"
          >
            ◀
          </button>
          <span className="text-base font-semibold font-num min-w-[106px] text-center">
            {summary.year}年 {String(summary.month).padStart(2, '0')}月
          </span>
          <button
            type="button"
            aria-label="下个月"
            onClick={() => onChangeMonth(1)}
            className="paper-btn w-8 h-8 rounded-lg bg-[#FFFDF9] text-sm cursor-pointer"
          >
            ▶
          </button>
        </div>
      </header>

      <div className="p-4 md:p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="paper-card rounded-2xl p-4 flex flex-col gap-2.5">
            <div className="text-xs font-medium text-[#857D73]">
              当月出差天数（仅计手动标出差日）
            </div>
            <div className="text-2xl font-semibold font-num text-[#385599]">
              {summary.tripDaysCount} 天
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {summary.tripDays.length === 0 ? (
                <span className="text-xs text-[#857D73]">本月暂无标记出差日</span>
              ) : (
                summary.tripDays.map((d) => (
                  <button
                    key={d.record_date}
                    type="button"
                    onClick={() => onJumpToDateWithNote(d.record_date)}
                    className="px-2 py-0.5 rounded-md bg-[#EDF2FC] text-[#385599] text-xs font-medium font-num hover:underline cursor-pointer"
                  >
                    {d.record_date.slice(5)}
                    {d.trip_location ? ` · ${d.trip_location}` : ''}
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="paper-card rounded-2xl p-4 flex flex-col gap-2.5">
            <div className="text-xs font-medium text-[#857D73]">
              当月报销总额（含当月全部已记费用）
            </div>
            <div className="text-2xl font-semibold font-num text-[#433D36]">
              {formatCents(summary.totalAmountCents)}
            </div>
            <div className="text-xs text-[#857D73]">共 {summary.totalExpenseCount} 笔费用</div>
          </div>

          <div className="paper-card rounded-2xl p-4 flex flex-col gap-2">
            <div className="text-xs font-medium text-[#857D73]">当月开票完成情况</div>
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#2F856B]">
                  已开发票（{summary.invoiceStats.issued.count} 笔）
                </span>
                <span className="font-num font-medium">
                  {formatCents(summary.invoiceStats.issued.amountCents)}
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenMonthPendingDrawer}
                className="w-full flex justify-between text-[#C8503B] hover:underline cursor-pointer"
              >
                <span>待开发票（{summary.invoiceStats.pending.count} 笔 · 点击处理）</span>
                <span className="font-num font-semibold">
                  {formatCents(summary.invoiceStats.pending.amountCents)}
                </span>
              </button>
              <div className="flex justify-between text-[#857D73]">
                <span>无需发票（{summary.invoiceStats.not_required.count} 笔）</span>
                <span className="font-num">
                  {formatCents(summary.invoiceStats.not_required.amountCents)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 paper-card rounded-2xl p-4">
            <h2 className="text-sm font-semibold text-[#433D36] mb-3">按费用分类自动汇总</h2>
            <div className="space-y-2.5">
              {summary.categoryBreakdown.length === 0 ? (
                <div className="text-xs text-[#857D73] py-6 text-center">本月暂无费用数据</div>
              ) : (
                summary.categoryBreakdown.map((item) => (
                  <div key={item.categoryCode} className="flex items-center gap-2.5">
                    <CategoryIconBadge code={item.categoryCode} />
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium truncate">
                          {getCategoryLabel(item.categoryCode)}（{item.count} 笔）
                        </span>
                        <span className="font-num font-semibold">
                          {formatCents(item.amountCents)}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[#F4F1EB] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#3B5B9E]/75"
                          style={{ width: `${item.percentage}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-7 paper-card rounded-2xl p-4">
            <h2 className="text-sm font-semibold text-[#433D36] mb-3">当月费用流水</h2>
            <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
              {summary.ledgerRows.length === 0 ? (
                <div className="text-xs text-[#857D73] py-6 text-center">本月暂无费用流水</div>
              ) : (
                summary.ledgerRows.map(({ expense, isTripDay, tripLocation }) => (
                  <button
                    key={expense.id}
                    type="button"
                    onClick={() => onJumpToDateWithNote(expense.expense_date)}
                    className="w-full text-left p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DFD4] flex items-center justify-between gap-2 cursor-pointer hover:border-[#C9BFAF]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CategoryIconBadge code={expense.category_code} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="font-num font-medium">
                            {expense.expense_date.slice(5)}
                          </span>
                          {isTripDay && (
                            <span className="px-1.5 py-0.5 rounded bg-[#EDF2FC] text-[#385599] text-[10px]">
                              出差{tripLocation ? `·${tripLocation}` : ''}
                            </span>
                          )}
                          <span className="font-medium truncate">
                            {getCategoryLabel(expense.category_code)}
                          </span>
                        </div>
                        {expense.description && (
                          <div className="text-[11px] text-[#857D73] truncate">
                            {expense.description}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <InvoiceStamp status={expense.invoice_status} />
                      <span className="text-xs font-semibold font-num min-w-[64px] text-right">
                        {formatCents(expense.amount_cents)}
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
