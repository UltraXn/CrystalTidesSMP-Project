import { useEffect, useRef, type ReactNode } from 'react';

interface GachaDialogProps {
  titleId: string;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}

/** Native modal window. Mount it only while it is open. Buttons with `data-close` close it. */
export function GachaDialog({
  titleId,
  onClose,
  className = '',
  children,
}: Readonly<GachaDialogProps>) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }, []);

  // The page stays inert until the dialog closes, so close it before moving the focus.
  const close = () => {
    dialogRef.current?.close?.();
    onClose();
  };

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- Escape already closes a native dialog
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        const target = event.target as Element;
        if (target === event.currentTarget || target.closest('[data-close]')) close();
      }}
      className={`bg-(--bg) m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto overscroll-contain rounded-3xl border border-white/15 p-0 text-white shadow-2xl backdrop:bg-black/75 ${className}`}
    >
      {children}
    </dialog>
  );
}
