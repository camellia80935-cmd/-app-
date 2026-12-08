import { formatCents, type PendingDrawerItem } from '../services/ledgerService';
import { getCategoryLabel } from '../types/ledger';
import { CategoryIconBadge, HairlineEmptyInvoiceSvg } from './CategoryIcons';
import { PaperDialog } from './ui/PaperDialog';

interface PendingInvoiceDrawerProps {
  open: boolean;
  filter: 'all' | 'month';
  items: PendingDrawerItem[];
  totalCents: number;
  onClose: () => void;
  onChangeFilter: (filter: 'all' | 'month') => void;
  onLocateDate: (dateStr: string) => void;
  onQuickIssue: (id: string) => void;
}

export function PendingInvoiceDrawer({
  open,
  filter,
  items,
  totalCents,
  onClose,
  onChangeFilter,
  onLocateDate,
  onQuickIssue,
}: PendingInvoiceDrawerProps) {
  return (
    <PaperDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title="待开发票集中核销"
      variant="drawer"
    >
      <div className="flex items-center justify-between pb-3 border-b border-[#E4DDD2]">
        <div>
          <h2 className="text-base font-semibold text-[#433D36]">待开发票集中核销</h2>
          <p className="text-xs text-[#C8503B] font-medium font-num mt-0.5">
            共 {items.length} 笔待开发票 · 合计 {formatCents(totalCents)}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭抽屉"
          className="paper-btn w-8 h-8 rounded-lg bg-[#F4F1EB] text-sm text-[#6E675E] cursor-pointer"
        >
          ✕
        </button>
      </div>

      <div className="flex gap-2 my-3">
        <button
          type="button"
          onClick={() => onChangeFilter('all')}
          className={`paper-btn px-3 py-1 rounded-full text-xs font-medium cursor-pointer ${
            filter === 'all'
              ? 'bg-[#433D36] text-[#FFFDF9] border-[#433D36]'
              : 'bg-[#FAF7F2] text-[#6E675E]'
          }`}
        >
          全部未开票
        </button>
        <button
          type="button"
          onClick={() => onChangeFilter('month')}
          className={`paper-btn px-3 py-1 rounded-full text-xs font-medium cursor-pointer ${
            filter === 'month'
              ? 'bg-[#433D36] text-[#FFFDF9] border-[#433D36]'
              : 'bg-[#FAF7F2] text-[#6E675E]'
          }`}
        >
          仅看本月
        </button>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
        {items.length === 0 ? (
          <div className="py-12 flex flex-col items-center justify-center text-center gap-2.5">
            <HairlineEmptyInvoiceSvg />
            <div className="text-xs font-medium text-[#2F856B]">
              ✓ 当前筛选范围内所有发票均已开齐
            </div>
          </div>
        ) : (
          items.map(({ expense, isTripDay, tripLocation }) => (
            <div
              key={expense.id}
              className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD4] flex flex-col gap-2"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-medium font-num text-[#433D36]">
                    {expense.expense_date}
                  </span>
                  {isTripDay && (
                    <span className="px-1.5 py-0.5 rounded bg-[#EDF2FC] text-[#385599] text-[10px] font-medium">
                      出差{tripLocation ? `·${tripLocation}` : ''}
                    </span>
                  )}
                </div>
                <span className="text-sm font-semibold font-num text-[#C8503B]">
                  {formatCents(expense.amount_cents)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <CategoryIconBadge code={expense.category_code} />
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#433D36] truncate">
                    {getCategoryLabel(expense.category_code)}
                  </div>
                  {expense.description && (
                    <div className="text-[11px] text-[#857D73] truncate">
                      {expense.description}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onLocateDate(expense.expense_date)}
                  className="paper-btn px-2.5 py-1 rounded-lg bg-[#FFFDF9] text-xs font-medium text-[#5A534A] cursor-pointer"
                >
                  定位到该日
                </button>
                <button
                  type="button"
                  onClick={() => onQuickIssue(expense.id)}
                  className="paper-btn px-2.5 py-1 rounded-lg bg-[#E9F5F0] text-[#2F856B] text-xs font-medium cursor-pointer"
                >
                  标为已开票
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </PaperDialog>
  );
}
