import { useEffect, useRef, type RefObject } from 'react';

interface UseAdminDialogOptions {
  isOpen: boolean;
  onClose: () => void;
  initialFocusRef?: RefObject<HTMLElement | null>;
}

function isTopMostDialog(dialog: HTMLDialogElement | null): boolean {
  if (!dialog) return false;
  const openDialogs = document.querySelectorAll('dialog[open]');
  return openDialogs.length === 0 || openDialogs[openDialogs.length - 1] === dialog;
}

/**
 * Handles Escape-to-close, initial focus, and focus restoration for admin dialogs.
 */
export function useAdminDialog({ isOpen, onClose, initialFocusRef }: UseAdminDialogOptions) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const activeEl = document.activeElement;
    previousFocusRef.current = activeEl instanceof HTMLElement ? activeEl : null;

    const initialTarget = initialFocusRef?.current;
    const dialog = dialogRef.current;
    if (initialTarget) {
      initialTarget.focus({ preventScroll: true });
    } else if (dialog && !dialog.contains(activeEl)) {
      dialog.focus({ preventScroll: true });
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (!isTopMostDialog(dialogRef.current)) return;
      event.preventDefault();
      event.stopPropagation();
      onCloseRef.current();
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      const prev = previousFocusRef.current;
      if (prev?.isConnected) {
        prev.focus({ preventScroll: true });
      }
      previousFocusRef.current = null;
    };
  }, [isOpen, initialFocusRef]);

  return { dialogRef };
}
