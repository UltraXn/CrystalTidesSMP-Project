import { useEffect, useRef, useState } from 'react';
import { m } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { ticketFormSchema, type CreateTicketFormValues } from '@crystaltides/shared';

interface TicketFormProps {
  onClose: () => void;
  onSubmit: (data: CreateTicketFormValues) => Promise<void>;
}

const TICKET_LABEL_STYLE: React.CSSProperties = {
  display: 'block',
  marginBottom: '0.5rem',
  fontSize: '0.9rem',
  color: '#d4d4d8',
};

const TICKET_FIELD_STYLE: React.CSSProperties = {
  width: '100%',
  minHeight: '44px',
  padding: '0.85rem 1rem',
  borderRadius: '1rem',
  background: 'rgba(255,255,255,0.04)',
  border: '1px solid rgba(255,255,255,0.22)',
  color: 'white',
};

const TICKET_SELECT_STYLE: React.CSSProperties = {
  ...TICKET_FIELD_STYLE,
  colorScheme: 'dark',
};

const TICKET_FIELD_CLASS =
  'focus-visible:outline-(--accent) user-invalid:border-red-400/70 user-valid:border-emerald-400/50 focus-visible:outline-2 focus-visible:outline-offset-2';

function TicketFieldError({ id, message }: Readonly<{ id: string; message?: string }>) {
  if (!message) return null;
  return (
    <span id={id} role="alert" style={{ color: '#f87171', fontSize: '0.8rem' }}>
      {message}
    </span>
  );
}

export default function TicketForm({ onClose, onSubmit }: Readonly<TicketFormProps>) {
  const { t } = useTranslation();
  const [generalError, setGeneralError] = useState('');
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const supportsShowModal =
    typeof HTMLDialogElement !== 'undefined' && typeof HTMLDialogElement.prototype.showModal === 'function';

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
      className="modal-content"
      style={{
        background: '#0B0C10',
        padding: '2rem',
        borderRadius: '2rem',
        width: '100%',
        maxWidth: '600px',
        maxHeight: '90dvh',
        overflowY: 'auto',
        overscrollBehavior: 'contain',
        scrollbarGutter: 'stable',
        margin: 'auto',
        border: '1px solid rgba(255,255,255,0.18)',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
        color: 'inherit',
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
        <div
          aria-hidden="true"
          style={{
            width: '3rem',
            height: '3rem',
            background: 'var(--accent-soft)',
            borderRadius: '1rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Plus style={{ color: 'var(--accent)' }} aria-hidden="true" />
        </div>
        <h1 id="ticket-form-title" style={{ margin: 0, fontSize: '1.8rem', textWrap: 'balance' }}>
          {t('support.new_ticket_title')}
        </h1>
      </div>

      {generalError && (
        <div
          role="alert"
          aria-live="polite"
          style={{
            color: '#fca5a5',
            background: 'rgba(255, 107, 107, 0.14)',
            padding: '0.75rem',
            borderRadius: '8px',
            marginBottom: '1.5rem',
            textAlign: 'center',
            fontSize: '0.9rem',
            border: '1px solid rgba(248, 113, 113, 0.35)',
          }}
        >
          {generalError}
        </div>
      )}

      <form
        onSubmit={handleSubmit(handleFormSubmit)}
        style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '1rem',
          }}
        >
          <div>
            <label htmlFor="ticket-category" style={TICKET_LABEL_STYLE}>
              {t('support.category', 'Category')}
            </label>
            <select
              id="ticket-category"
              {...register('category')}
              aria-invalid={!!errors.category}
              aria-describedby={errors.category ? 'ticket-category-error' : undefined}
              className={TICKET_FIELD_CLASS}
              style={TICKET_SELECT_STYLE}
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
            <label htmlFor="ticket-priority" style={TICKET_LABEL_STYLE}>
              {t('support.priority', 'Priority')}
            </label>
            <select
              id="ticket-priority"
              {...register('priority')}
              aria-invalid={!!errors.priority}
              aria-describedby={errors.priority ? 'ticket-priority-error' : undefined}
              className={TICKET_FIELD_CLASS}
              style={TICKET_SELECT_STYLE}
            >
              <option value="low">{t('support.priorities.low', 'Low')}</option>
              <option value="medium">{t('support.priorities.medium', 'Medium')}</option>
              <option value="high">{t('support.priorities.high', 'High')}</option>
            </select>
            <TicketFieldError id="ticket-priority-error" message={errors.priority?.message} />
          </div>
        </div>

        <div>
          <label htmlFor="ticket-subject" style={TICKET_LABEL_STYLE}>
            {t('support.subject')}
          </label>
          <input
            id="ticket-subject"
            type="text"
            placeholder={t('support.subject_placeholder')}
            {...register('title')}
            aria-invalid={!!errors.title}
            aria-describedby={errors.title ? 'ticket-subject-error' : undefined}
            className={TICKET_FIELD_CLASS}
            style={TICKET_FIELD_STYLE}
          />
          <TicketFieldError id="ticket-subject-error" message={errors.title?.message} />
        </div>
        <div>
          <label htmlFor="ticket-message" style={TICKET_LABEL_STYLE}>
            {t('support.message')}
          </label>
          <textarea
            id="ticket-message"
            rows={5}
            placeholder={t('support.message_placeholder')}
            {...register('description')}
            aria-invalid={!!errors.description}
            aria-describedby={errors.description ? 'ticket-message-error' : undefined}
            className={TICKET_FIELD_CLASS}
            style={{ ...TICKET_FIELD_STYLE, resize: 'vertical' }}
          ></textarea>
          <TicketFieldError id="ticket-message-error" message={errors.description?.message} />
        </div>
        <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
          <button
            type="button"
            onClick={onClose}
            className="nav-btn focus-visible:outline-(--accent) focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
            disabled={isSubmitting}
            style={{
              flex: 1,
              minHeight: '44px',
              padding: '0.85rem 1rem',
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.18)',
            }}
          >
            {t('common.cancel', 'Cancel')}
          </button>
          <button
            type="submit"
            className="nav-btn primary focus-visible:outline-(--accent) focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.96]"
            disabled={isSubmitting}
            style={{ flex: 1, minHeight: '44px', padding: '0.85rem 1rem', boxShadow: 'none' }}
          >
            {isSubmitting ? t('common.loading', 'Loading...') : t('common.submit', 'Submit')}
          </button>
        </div>
      </form>
    </m.dialog>
  );
}
