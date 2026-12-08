import type { InvoiceStatus } from '../../types/ledger';

interface InvoiceStampProps {
  status: InvoiceStatus;
  onQuickIssue?: () => void;
}

export function InvoiceStamp({ status, onQuickIssue }: InvoiceStampProps) {
  if (status === 'pending') {
    if (onQuickIssue) {
      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onQuickIssue();
          }}
          title="点击标为已开票"
          className="stamp bg-[#FDF3E4] text-[#C8503B] hover:scale-105 transition-transform cursor-pointer"
        >
          待开发票
        </button>
      );
    }
    return <span className="stamp bg-[#FDF3E4] text-[#C8503B]">待开发票</span>;
  }

  if (status === 'issued') {
    return <span className="stamp bg-[#E9F5F0] text-[#2F856B]">已开发票</span>;
  }

  return <span className="stamp bg-[#F4F1EB] text-[#857D73]">无需发票</span>;
}
