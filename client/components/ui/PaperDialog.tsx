import * as Dialog from '@radix-ui/react-dialog';
import type { ReactNode } from 'react';

interface PaperDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  variant?: 'modal' | 'drawer';
  children: ReactNode;
}

export function PaperDialog({
  open,
  onOpenChange,
  title,
  variant = 'modal',
  children,
}: PaperDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-[#433D36]/30 backdrop-blur-[1px]" />
        {variant === 'modal' ? (
          <Dialog.Content
            aria-describedby={undefined}
            className="fixed inset-0 z-40 flex items-center justify-center p-4 pointer-events-none"
          >
            <div className="paper-card pointer-events-auto w-full max-w-md rounded-2xl p-5 flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-dashed border-[#DFD8CC] pb-2.5">
                <Dialog.Title className="text-base font-semibold text-[#433D36]">
                  {title}
                </Dialog.Title>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label="关闭"
                    className="text-sm text-[#857D73] px-2 py-0.5 rounded-lg hover:bg-[#F4F1EB] cursor-pointer"
                  >
                    ✕
                  </button>
                </Dialog.Close>
              </div>
              {children}
            </div>
          </Dialog.Content>
        ) : (
          <Dialog.Content
            aria-describedby={undefined}
            className="fixed inset-y-0 right-0 z-40 w-full max-w-md bg-[#FFFDF9] border-l border-[#DDD5C9] shadow-xl h-full flex flex-col p-5 focus:outline-none"
          >
            <Dialog.Title className="sr-only">{title}</Dialog.Title>
            {children}
          </Dialog.Content>
        )}
      </Dialog.Portal>
    </Dialog.Root>
  );
}
