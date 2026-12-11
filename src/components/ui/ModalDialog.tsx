'use client';

import type { MouseEvent, ReactNode, RefObject } from 'react';
import { cn } from '@/lib/utils/cn';

interface ModalDialogProps {
  dialogRef: RefObject<HTMLDialogElement | null>;
  labelledBy: string;
  onBackdropClose?: () => void;
  onClose?: () => void;
  className?: string;
  children: ReactNode;
}

/**
 * Native <dialog> dùng chung theo Modern Web Guidance, hỗ trợ đóng khi bấm ra ngoài backdrop.
 */
export default function ModalDialog({
  dialogRef,
  labelledBy,
  onBackdropClose,
  onClose,
  className,
  children,
}: ModalDialogProps) {
  const handleClick = (e: MouseEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const r = dialog.getBoundingClientRect();
    const outside =
      e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    if (outside) {
      dialog.close();
      onBackdropClose?.();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={labelledBy}
      onClose={onClose}
      onClick={handleClick}
      className={cn(
        'm-auto overflow-hidden rounded-3xl border p-0 text-slate-100 shadow-2xl',
        className
      )}
    >
      {children}
    </dialog>
  );
}
