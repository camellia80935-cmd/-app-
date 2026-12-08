import { AnimatePresence, motion } from 'motion/react';

export interface ToastState {
  id: number;
  message: string;
}

export function NotchToastHost({ toast }: { toast: ToastState | null }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-5 left-1/2 -translate-x-1/2 z-50"
    >
      <AnimatePresence mode="wait">
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="px-4 py-2 rounded-full bg-[#433D36] text-[#FFFDF9] text-xs font-medium shadow-md flex items-center gap-2 whitespace-nowrap"
          >
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
