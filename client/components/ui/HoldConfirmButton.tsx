import { useCallback, useEffect, useRef, useState } from 'react';

interface HoldConfirmButtonProps {
  onConfirm: () => void;
  holdDurationMs?: number;
  label?: string;
  holdingLabel?: string;
  className?: string;
}

export function HoldConfirmButton({
  onConfirm,
  holdDurationMs = 1300,
  label = '按住 1.3s 删除',
  holdingLabel = '继续按住以删除…',
  className = '',
}: HoldConfirmButtonProps) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);
  const confirmedRef = useRef(false);

  const cancelHold = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setHolding(false);
    setProgress(0);
    confirmedRef.current = false;
  }, []);

  const startHold = useCallback(() => {
    if (timerRef.current !== null) return;
    confirmedRef.current = false;
    startTimeRef.current = Date.now();
    setHolding(true);
    setProgress(0);

    timerRef.current = setInterval(() => {
      const elapsed = Date.now() - startTimeRef.current;
      const pct = Math.min(100, (elapsed / holdDurationMs) * 100);
      setProgress(pct);
      if (elapsed >= holdDurationMs && !confirmedRef.current) {
        confirmedRef.current = true;
        if (timerRef.current !== null) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setHolding(false);
        setProgress(0);
        onConfirm();
      }
    }, 25);
  }, [holdDurationMs, onConfirm]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  return (
    <button
      type="button"
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onMouseDown={startHold}
      onMouseUp={cancelHold}
      onMouseLeave={cancelHold}
      onTouchStart={startHold}
      onTouchEnd={cancelHold}
      onTouchCancel={cancelHold}
      className={`hold-btn paper-btn px-3 py-1.5 rounded-xl bg-[#FDF3E4] text-[#C8503B] text-xs font-medium border-[#F0D3C8] cursor-pointer ${className}`}
    >
      <span
        className="pointer-events-none absolute inset-y-0 left-0 bg-[#C8503B]/15 transition-[width] duration-75"
        style={{ width: `${progress}%` }}
      />
      <span
        className="pointer-events-none absolute bottom-0 left-0 h-[3px] bg-[#C8503B] transition-[width] duration-75"
        style={{ width: `${progress}%` }}
      />
      <span className="relative z-10">{holding ? holdingLabel : label}</span>
    </button>
  );
}
