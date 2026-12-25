import { useEffect, useRef, useState } from 'react';
import { m } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { ticketFormSchema, type CreateTicketFormValues } from '@crystaltides/shared';
import { ACTION_OUTLINE, ACTION_PRIMARY, EYEBROW, FIELD, NOTICE } from '../Layout/pageStyles';

interface TicketFormProps {
  onClose: () => void;
  onSubmit: (data: CreateTicketFormValues) => Promise<void>;
}

const LABEL = `${EYEBROW} text-(--accent) mb-2.5 block`;

function TicketFieldError({ id, message }: Readonly<{ id: string; message?: string }>) {
  if (!message) return null;
  return (
    <span id={id} role="alert" className="block pt-2 text-sm font-medium text-red-300">
      {message}
    </span>
  );
}

export default function TicketForm({ onClose, onSubmit }: Readonly<TicketFormProps>) {
  const { t } = useTranslation();
  const [generalError, setGeneralError] = useState('');
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const supportsShowModal =
    typeof HTMLDialogElement !== 'undefined' &&
    typeof HTMLDialogElement.prototype.showModal === 'function';

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (typeof dialog.showModal === 'function' && !dialog.open) {
      dialog.showModal();
    }
    dialog.querySelector<HTMLSelectElement>('#ticket-category')?.focus();
    return () => {
      if (dialog.open && typeof dialog.close === 'function') {
        dialog.close();
      }
    };
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateTicketFormValues>({
    resolver: zodResolver(ticketFormSchema),
    defaultValues: {
      category: 'general',
      priority: 'medium',
      title: '',
      description: '',
    },
  });

  const handleFormSubmit = async (data: CreateTicketFormValues) => {
    setGeneralError('');
    try {
      await onSubmit(data);
    } catch (error) {
      console.error('Error submitting ticket:', error);
      setGeneralError(t('support.error_create', 'Error creating ticket'));
    }
  };

  return (
    <m.dialog
      ref={dialogRef}
      open={!supportsShowModal}
      initial={{ scale: 0.9, opacity: 0, y: 20 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      exit={{ scale: 0.9, opacity: 0, y: 20 }}
      aria-labelledby="ticket-form-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="border-white/12 max-w-160 m-auto max-h-[90dvh] w-full overflow-y-auto overscroll-contain rounded-3xl border bg-[#0a0c11] p-6 text-inherit sm:p-8"
      onClick={(e) => e.stopPropagation()}
    >
      <h2
        id="ticket-form-title"
        className="mb-8 text-balance text-[1.75rem]/tight font-extrabold tracking-tight text-white"
      >
        {t('support.new_ticket_title')}
      </h2>

      {generalError && (
        <div
          role="alert"
          className={`${NOTICE} mb-6 border-red-400/70 text-[15px] font-medium text-red-200`}
        >
          {generalError}
        </div>
      )}

      <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="ticket-category" className={LABEL}>
              {t('support.category', 'Category')}
            </label>
            <select
              id="ticket-category"
              {...register('category')}
              aria-invalid={!!errors.category}
              aria-describedby={errors.category ? 'ticket-category-error' : undefined}
              className={FIELD}
            >
              <option value="general">{t('support.categories.general', 'General')}</option>
              <option value="bug">{t('support.categories.bug', 'Bug Report')}</option>
              <option value="report">{t('support.categories.player', 'Player Report')}</option>
              <option value="billing">{t('support.categories.billing', 'Billing')}</option>
              <option value="other">{t('support.categories.other', 'Other')}</option>
            </select>
            <TicketFieldError id="ticket-category-error" message={errors.category?.message} />
          </div>
          <div>
            <label htmlFor="ticket-priority" className={LABEL}>
              {t('support.priority', 'Priority')}
            </label>
            <select
              id="ticket-priority"
              {...register('priority')}
              aria-invalid={!!errors.priority}
              aria-describedby={errors.priority ? 'ticket-priority-error' : undefined}
              className={FIELD}
            >
              <option value="low">{t('support.priorities.low', 'Low')}</option>
              <option value="medium">{t('support.priorities.medium', 'Medium')}</option>
              <option value="high">{t('support.priorities.high', 'High')}</option>
            </select>
            <TicketFieldError id="ticket-priority-error" message={errors.priority?.message} />
          </div>
        </div>

        <div>
          <label htmlFor="ticket-subject" className={LABEL}>
            {t('support.subject')}
          </label>
          <input
            id="ticket-subject"
            type="text"
            placeholder={t('support.subject_placeholder')}
            {...register('title')}
            aria-invalid={!!errors.title}
            aria-describedby={errors.title ? 'ticket-subject-error' : undefined}
            className={FIELD}
          />
          <TicketFieldError id="ticket-subject-error" message={errors.title?.message} />
        </div>
        <div>
          <label htmlFor="ticket-message" className={LABEL}>
            {t('support.message')}
          </label>
          <textarea
            id="ticket-message"
            rows={5}
            placeholder={t('support.message_placeholder')}
            {...register('description')}
            aria-invalid={!!errors.description}
            aria-describedby={errors.description ? 'ticket-message-error' : undefined}
            className={`${FIELD} resize-y`}
          ></textarea>
          <TicketFieldError id="ticket-message-error" message={errors.description?.message} />
        </div>
        <div className="grid grid-cols-2 gap-4 pt-2">
          <button
            type="button"
            onClick={onClose}
            className={ACTION_OUTLINE}
            disabled={isSubmitting}
          >
            {t('common.cancel', 'Cancel')}
          </button>
          <button type="submit" className={ACTION_PRIMARY} disabled={isSubmitting}>
            {isSubmitting ? t('common.loading', 'Loading...') : t('common.submit', 'Submit')}
          </button>
        </div>
      </form>
    </m.dialog>
  );
}
