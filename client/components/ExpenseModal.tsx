import { useEffect, useState } from 'react';
import { centsToInputString } from '../services/ledgerService';
import {
  CATEGORY_TREE,
  type CategoryCode,
  type CategoryNodeCode,
  type Expense,
  type InvoiceStatus,
} from '../types/ledger';
import { CategoryIconSvg } from './CategoryIcons';
import { HoldConfirmButton } from './ui/HoldConfirmButton';
import { PaperDialog } from './ui/PaperDialog';

interface ExpenseModalProps {
  open: boolean;
  selectedDate: string;
  editingExpense: Expense | null;
  onClose: () => void;
  onSave: (payload: {
    amountInput: string;
    category_code: CategoryCode;
    description: string;
    invoice_status: InvoiceStatus;
  }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

function resolveCategoryLevels(code: CategoryCode): { l1: CategoryNodeCode; l2: CategoryNodeCode | '' } {
  if (code.startsWith('travel/car')) {
    return { l1: 'travel', l2: 'travel/car' };
  }
  if (code.startsWith('travel/')) {
    return { l1: 'travel', l2: code };
  }
  return { l1: code, l2: '' };
}

export function ExpenseModal({
  open,
  selectedDate,
  editingExpense,
  onClose,
  onSave,
  onDelete,
}: ExpenseModalProps) {
  const [amountInput, setAmountInput] = useState('');
  const [selectedCat, setSelectedCat] = useState<CategoryCode>('local_transport/taxi');
  const [selectedL1, setSelectedL1] = useState<CategoryNodeCode>('local_transport/taxi');
  const [selectedL2, setSelectedL2] = useState<CategoryNodeCode | ''>('');
  const [description, setDescription] = useState('');
  const [invoiceStatus, setInvoiceStatus] = useState<InvoiceStatus>('pending');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingExpense) {
      setAmountInput(centsToInputString(editingExpense.amount_cents));
      setDescription(editingExpense.description);
      setInvoiceStatus(editingExpense.invoice_status);
      setSelectedCat(editingExpense.category_code);
      const levels = resolveCategoryLevels(editingExpense.category_code);
      setSelectedL1(levels.l1);
      setSelectedL2(levels.l2);
    } else {
      setAmountInput('');
      setDescription('');
      setInvoiceStatus('pending');
      setSelectedCat('local_transport/taxi');
      setSelectedL1('local_transport/taxi');
      setSelectedL2('');
    }
  }, [open, editingExpense]);

  const l1Node = CATEGORY_TREE.find((c) => c.code === selectedL1);
  const l2Node = l1Node?.children?.find((c) => c.code === selectedL2);

  const handleSave = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onSave({
        amountInput,
        category_code: selectedCat,
        description,
        invoice_status: invoiceStatus,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PaperDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={editingExpense ? '编辑费用' : `记一笔 · ${selectedDate}`}
      variant="modal"
    >
      <div>
        <label
          htmlFor="expense-amount-input"
          className="block text-xs font-medium text-[#6E675E] mb-1"
        >
          金额（人民币 ¥，必填）
        </label>
        <input
          id="expense-amount-input"
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0.01"
          placeholder="0.00"
          value={amountInput}
          onChange={(e) => setAmountInput(e.target.value)}
          className="w-full px-3 py-2 text-xl font-semibold font-num rounded-xl bg-[#FAF7F2] border border-[#D8CFC2] focus:border-[#3B5B9E] focus:outline-none text-[#433D36]"
        />
      </div>

      <div>
        <div className="block text-xs font-medium text-[#6E675E] mb-1.5">费用分类</div>
        <div className="flex flex-wrap gap-1.5 mb-2">
          {CATEGORY_TREE.map((c1) => {
            const active = selectedL1 === c1.code;
            return (
              <button
                key={c1.code}
                type="button"
                onClick={() => {
                  setSelectedL1(c1.code);
                  if (c1.children?.length) {
                    const firstL2 = c1.children[0];
                    setSelectedL2(firstL2.code);
                    setSelectedCat(
                      (firstL2.children?.length ? firstL2.children[0].code : firstL2.code) as CategoryCode
                    );
                  } else {
                    setSelectedL2('');
                    setSelectedCat(c1.code as CategoryCode);
                  }
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-[#3B5B9E] text-[#FFFDF9] border-[#3B5B9E]'
                    : 'bg-[#FAF7F2] border-[#DFD8CC] text-[#433D36]'
                }`}
              >
                <span className={active ? 'bg-[#FFFDF9] rounded p-0.5 inline-flex' : 'inline-flex'}>
                  <CategoryIconSvg code={c1.code} className="w-3.5 h-3.5" />
                </span>
                <span>{c1.label}</span>
              </button>
            );
          })}
        </div>

        {l1Node?.children && (
          <div className="flex flex-wrap gap-1.5 mb-2 pl-2.5 border-l-2 border-[#3B5B9E]/60">
            {l1Node.children.map((c2) => {
              const active = selectedL2 === c2.code;
              return (
                <button
                  key={c2.code}
                  type="button"
                  onClick={() => {
                    setSelectedL2(c2.code);
                    setSelectedCat(
                      (c2.children?.length ? c2.children[0].code : c2.code) as CategoryCode
                    );
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium border flex items-center gap-1.5 cursor-pointer ${
                    active
                      ? 'bg-[#385599] text-[#FFFDF9] border-[#385599]'
                      : 'bg-[#FFFDF9] border-[#DFD8CC] text-[#433D36]'
                  }`}
                >
                  <span className={active ? 'bg-[#FFFDF9] rounded p-0.5 inline-flex' : 'inline-flex'}>
                    <CategoryIconSvg code={c2.code} className="w-3.5 h-3.5" />
                  </span>
                  <span>{c2.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {l2Node?.children && (
          <div className="flex flex-wrap gap-1.5 pl-2.5 border-l-2 border-[#2F856B]/60">
            {l2Node.children.map((c3) => {
              const active = selectedCat === c3.code;
              return (
                <button
                  key={c3.code}
                  type="button"
                  onClick={() => setSelectedCat(c3.code as CategoryCode)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium border flex items-center gap-1.5 cursor-pointer ${
                    active
                      ? 'bg-[#2F856B] text-[#FFFDF9] border-[#2F856B]'
                      : 'bg-[#FFFDF9] border-[#DFD8CC] text-[#433D36]'
                  }`}
                >
                  <span className={active ? 'bg-[#FFFDF9] rounded p-0.5 inline-flex' : 'inline-flex'}>
                    <CategoryIconSvg code={c3.code} className="w-3.5 h-3.5" />
                  </span>
                  <span>{c3.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div>
        <label
          htmlFor="expense-desc-input"
          className="block text-xs font-medium text-[#6E675E] mb-1"
        >
          简要说明（选填）
        </label>
        <input
          id="expense-desc-input"
          type="text"
          placeholder="如：虹桥站打车到客户公司"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full px-3 py-1.5 text-sm rounded-xl bg-[#FAF7F2] border border-[#D8CFC2] focus:border-[#3B5B9E] focus:outline-none text-[#433D36]"
        />
      </div>

      <div>
        <div className="block text-xs font-medium text-[#6E675E] mb-1.5">开票状态</div>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { value: 'pending', label: '待开发票', activeClass: 'bg-[#FDF3E4] text-[#C8503B] border-[#E8B8A8]' },
              { value: 'issued', label: '已开发票', activeClass: 'bg-[#E9F5F0] text-[#2F856B] border-[#B7DFCE]' },
              { value: 'not_required', label: '无需发票', activeClass: 'bg-[#433D36] text-[#FFFDF9] border-[#433D36]' },
            ] as const
          ).map((opt) => {
            const active = invoiceStatus === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => setInvoiceStatus(opt.value)}
                className={`paper-btn py-1.5 rounded-xl text-xs font-medium cursor-pointer ${
                  active ? opt.activeClass : 'bg-[#FAF7F2] text-[#857D73]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-dashed border-[#DFD8CC]">
        {editingExpense ? (
          <HoldConfirmButton
            onConfirm={() => {
              void onDelete(editingExpense.id);
            }}
          />
        ) : (
          <span />
        )}
        <div className="flex items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={onClose}
            className="paper-btn px-4 py-1.5 rounded-xl bg-[#F4F1EB] text-xs font-medium text-[#5A534A] cursor-pointer"
          >
            取消
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={submitting}
            className="paper-btn px-5 py-1.5 rounded-xl bg-[#3B5B9E] text-[#FFFDF9] text-xs font-medium cursor-pointer disabled:opacity-60"
          >
            保存
          </button>
        </div>
      </div>
    </PaperDialog>
  );
}
