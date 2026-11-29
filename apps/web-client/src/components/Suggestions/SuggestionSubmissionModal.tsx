import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SuggestionForm from './SuggestionForm';
import type { SuggestionItem } from './types';

interface SuggestionSubmissionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuggestionCreated: (newSuggestion: SuggestionItem) => void;
}

export default function SuggestionSubmissionModal({
  isOpen,
  onClose,
  onSuggestionCreated,
}: Readonly<SuggestionSubmissionModalProps>) {
  const { t } = useTranslation();

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    globalThis.addEventListener('keydown', handleKeyDown);
    return () => globalThis.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('suggestions.form_title', 'Enviar sugerencia')}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
    >
      <div className="relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-[2.5rem] border border-white/15 bg-[#0c0d12] p-5 shadow-2xl sm:p-6">
        <button
          type="button"
          aria-label={t('common.close_modal', 'Cerrar modal')}
          onClick={onClose}
          className="absolute right-5 top-5 flex size-11 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-300 transition-colors hover:bg-white/15 hover:text-white active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent)"
        >
          <X size={18} aria-hidden="true" />
        </button>

        <SuggestionForm
          onSuggestionCreated={(suggestion) => {
            onSuggestionCreated(suggestion);
            onClose();
          }}
        />
      </div>
    </div>
  );
}
