import type { CategoryNodeCode } from '../types/ledger';

interface IconProps {
  code: CategoryNodeCode;
  className?: string;
}

export function CategoryIconSvg({ code, className = 'w-5 h-5' }: IconProps) {
  const shared = {
    className: `${className} shrink-0`,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: '#433D36',
    strokeWidth: 1.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  switch (code) {
    case 'travel':
    case 'travel/car':
    case 'travel/car/private':
      return (
        <svg {...shared} aria-hidden="true">
          <rect x="4.5" y="10.5" width="16" height="6" rx="2" fill="#D9E4F8" stroke="none" />
          <path d="M5 11l1.8-4.2A1.5 1.5 0 0 1 8.2 6h7.6a1.5 1.5 0 0 1 1.4.8L19 11" />
          <rect x="3.5" y="11" width="17" height="5.5" rx="1.8" />
          <path d="M6.5 16.5v1.8M17.5 16.5v1.8" />
          <circle cx="7" cy="13.8" r="0.8" fill="#433D36" stroke="none" />
          <circle cx="17" cy="13.8" r="0.8" fill="#433D36" stroke="none" />
        </svg>
      );
    case 'travel/car/public/fuel':
      return (
        <svg {...shared} aria-hidden="true">
          <rect x="5.5" y="5.5" width="9.5" height="14" rx="1.5" fill="#D9E4F8" stroke="none" />
          <rect x="4.5" y="4.5" width="9.5" height="15" rx="1.5" />
          <path d="M7 8h4.5v3.5H7z" />
          <path d="M14 9.5h1.5a1.5 1.5 0 0 1 1.5 1.5v4.5a1.5 1.5 0 0 0 3 0V10l-1.8-1.8" />
          <path d="M3.5 19.5h11.5" />
        </svg>
      );
    case 'travel/car/public/toll':
      return (
        <svg {...shared} aria-hidden="true">
          <rect x="4.5" y="10" width="6.5" height="10" rx="1" fill="#D9E4F8" stroke="none" />
          <rect x="3.5" y="9" width="6.5" height="10.5" rx="1" />
          <path d="M5.2 12h3M10 13.5l9.5-5.5" />
          <path d="M12.5 12l2-1.1M16 10l2-1.1" />
          <path d="M2.5 19.5h18" />
        </svg>
      );
    case 'travel/train':
      return (
        <svg {...shared} aria-hidden="true">
          <path
            d="M7 6.5c0-1.5 1.5-2.5 5-2.5s5 1 5 2.5v8.5a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V6.5z"
            fill="#D8ECE3"
            stroke="none"
          />
          <rect x="6" y="4" width="12" height="12.5" rx="3" />
          <path d="M6.5 10h11M9 13.5h.5M14.5 13.5h.5" />
          <path d="M8.5 16.5L6 20M15.5 16.5L18 20M7 18.5h10" />
        </svg>
      );
    case 'travel/flight':
      return (
        <svg {...shared} aria-hidden="true">
          <path
            d="M12.8 4.2l1.8 6.3 5.5 3.3v1.8l-5.5-1.6-.2 4.2 2 1.5v1.3l-3.6-1-3.6 1v-1.3l2-1.5-.2-4.2-5.5 1.6v-1.8l5.5-3.3 1.8-6.3z"
            fill="#D8ECE3"
            stroke="none"
          />
          <path d="M12 3.5l1.6 6.2 5.9 3.4v1.7l-5.9-1.5-.2 4.2 2.1 1.5v1.2L12 19.2l-3.5 1v-1.2l2.1-1.5-.2-4.2-5.9 1.5v-1.7l5.9-3.4L12 3.5z" />
        </svg>
      );
    case 'local_transport/taxi':
      return (
        <svg {...shared} aria-hidden="true">
          <rect x="4.5" y="10.5" width="16" height="6" rx="2" fill="#F7E5BE" stroke="none" />
          <path d="M9.5 6.5h5v2h-5z" />
          <path d="M5.5 11l1.5-2.5h10l1.5 2.5" />
          <rect x="3.5" y="11" width="17" height="5.5" rx="1.8" />
          <path d="M6.5 16.5v1.8M17.5 16.5v1.8" />
          <circle cx="7" cy="13.8" r="0.8" fill="#433D36" stroke="none" />
          <circle cx="17" cy="13.8" r="0.8" fill="#433D36" stroke="none" />
        </svg>
      );
    case 'accommodation':
      return (
        <svg {...shared} aria-hidden="true">
          <rect x="4.5" y="11.5" width="16" height="5.5" rx="1" fill="#F3DFD8" stroke="none" />
          <path d="M3.5 7v12M20.5 12v7M3.5 16.5h17" />
          <path d="M3.5 12.5h5.5a2 2 0 0 1 2 2v2" />
          <rect x="5" y="9.5" width="4" height="3" rx="1" />
        </svg>
      );
    case 'dining':
      return (
        <svg {...shared} aria-hidden="true">
          <path d="M5.5 13h14a6.5 6.5 0 0 1-14 0z" fill="#F7E5BE" stroke="none" />
          <path d="M4.5 12.5h15a7 7 0 0 1-14 0h-1z" />
          <path d="M9.5 19.5h5" />
          <path d="M13 5l4.5 7.5M16.5 4.5l2 8" />
        </svg>
      );
    default:
      return (
        <svg {...shared} aria-hidden="true">
          <path
            d="M6.5 4.5h8l4 4v11.5a1.5 1.5 0 0 1-1.5 1.5h-10.5a1.5 1.5 0 0 1-1.5-1.5V6a1.5 1.5 0 0 1 1.5-1.5z"
            fill="#E7E1D7"
            stroke="none"
          />
          <path d="M6 4h7.5L18 8.5V19a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19V5.5A1.5 1.5 0 0 1 6 4z" />
          <path d="M13.5 4v4.5H18M8 12h6.5M8 15.5h4.5" />
        </svg>
      );
  }
}

export function CategoryIconBadge({ code }: { code: CategoryNodeCode }) {
  return (
    <div className="w-8 h-8 rounded-lg bg-[#FFFDF9] border border-[#E4DDD2] flex items-center justify-center shrink-0">
      <CategoryIconSvg code={code} className="w-5 h-5" />
    </div>
  );
}

export function HairlineEmptyLedgerSvg() {
  return (
    <svg
      className="w-14 h-14 text-[#9E9589]"
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.3}
      aria-hidden="true"
    >
      <rect x="14" y="10" width="36" height="44" rx="5" />
      <line x1="22" y1="22" x2="42" y2="22" />
      <line x1="22" y1="30" x2="36" y2="30" />
      <line x1="22" y1="38" x2="32" y2="38" />
      <circle cx="44" cy="44" r="8" fill="#FAF7F2" />
      <path d="M44 40v8M40 44h8" />
    </svg>
  );
}

export function HairlineEmptyInvoiceSvg() {
  return (
    <svg
      className="w-14 h-14 text-[#2F856B]/70"
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.3}
      aria-hidden="true"
    >
      <rect x="15" y="12" width="34" height="40" rx="5" />
      <line x1="23" y1="23" x2="41" y2="23" />
      <line x1="23" y1="31" x2="35" y2="31" />
      <circle cx="42" cy="42" r="9" fill="#FFFDF9" />
      <path d="M38 42l3 3 5-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
