import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Ticket as TicketIcon, X, Send } from 'lucide-react';

import { useTranslation } from 'react-i18next';
import { supabase } from '../../../services/supabaseClient';
import { getAuthHeaders } from '../../../services/adminAuth';
import { API_URL } from '../../../utils/apiConfig';
import Loader from '../../UI/Loader';
import { AlertData } from './types';
import { CustomAlert } from './Shared';
import { useAdminDialog } from '../useAdminDialog';

interface CreateTicketModalProps {
  onClose: () => void;
  onSuccess: () => void;
  user: { id: string } | null;
}

export default function CreateTicketModal({
  onClose,
  onSuccess,
  user,
}: Readonly<CreateTicketModalProps>) {
  const { t } = useTranslation();
  const { dialogRef } = useAdminDialog({ isOpen: true, onClose });
  const [newTicket, setNewTicket] = useState<{
    subject: string;
    description: string;
    priority: 'low' | 'medium' | 'high' | 'urgent';
  }>({ subject: '', description: '', priority: 'medium' });
  const [alert, setAlert] = useState<AlertData | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCreateTicket = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!newTicket.subject) {
      setAlert({
        message: t('admin.tickets.create_modal.error_subject', 'Falta el asunto'),
        type: 'error',
      });
      return;
    }

    if (!user) return;

    try {
      setIsSubmitting(true);
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const headers = {
        'Content-Type': 'application/json',
        ...getAuthHeaders(session?.access_token ?? null),
      };

      const res = await fetch(`${API_URL}/tickets`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          user_id: user.id,
          subject: newTicket.subject,
          description: newTicket.description,
          priority: newTicket.priority,
        }),
      });

      if (!res.ok) throw new Error('Error creating ticket');

      onSuccess();
      onClose();
    } catch (error) {
      setAlert({
        message:
          t('admin.tickets.create_modal.error_create', 'Error al crear') +
          ': ' +
          (error instanceof Error ? error.message : String(error)),
        type: 'error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <dialog
      ref={dialogRef}
      open
      tabIndex={-1}
      aria-modal="true"
      aria-labelledby="create-ticket-modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="modal-overlay"
      style={{
        backdropFilter: 'blur(10px)',
        background: 'rgba(0,0,0,0.7)',
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        border: 'none',
        margin: 0,
        padding: 0,
        width: '100%',
        height: '100dvh',
        maxWidth: 'none',
        maxHeight: 'none',
      }}
    >
      <div
        className="admin-card modal-content"
        style={{
          width: '500px',
          maxWidth: '90%',
          border: '1px solid rgba(255,255,255,0.14)',
          boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
          background: '#111',
          borderRadius: '24px',
          padding: '0',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            marginBottom: '0',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
            padding: '1.5rem',
            alignItems: 'center',
            background: 'rgba(255,255,255,0.02)',
          }}
        >
          <h3
            id="create-ticket-modal-title"
            style={{
              margin: 0,
              display: 'flex',
              alignItems: 'center',
              gap: '0.8rem',
              fontSize: '1.2rem',
              color: '#fff',
            }}
          >
            <TicketIcon style={{ color: 'var(--accent)' }} aria-hidden="true" />{' '}
            {t('admin.tickets.create_modal.title', 'Nuevo Ticket')}
          </h3>
          <button
            aria-label={t('common.close', 'Cerrar modal')}
            type="button"
            onClick={onClose}
            className="hover-rotate"
            style={{
              background: 'none',
              border: 'none',
              borderRadius: '8px',
              minWidth: '40px',
              minHeight: '40px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'rgba(255,255,255,0.75)',
              cursor: 'pointer',
              fontSize: '1.2rem',
            }}
          >
            <X aria-hidden="true" />
          </button>
        </div>

        <form noValidate onSubmit={handleCreateTicket} style={{ padding: '2rem' }}>
          <div style={{ marginBottom: '1.5rem' }}>
            <label
              htmlFor="ticket-subject"
              style={{
                display: 'block',
                marginBottom: '0.8rem',
                color: 'rgba(255,255,255,0.85)',
                fontSize: '0.9rem',
                fontWeight: '700',
              }}
            >
              {t('admin.tickets.create_modal.subject', 'Asunto')}
            </label>
            <input
              id="ticket-subject"
              required
              className="admin-input-premium"
              value={newTicket.subject}
              onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })}
              placeholder={t('admin.tickets.subject_ph', 'Ej: Problema con rango')}
              style={{ width: '100%', padding: '1rem', fontSize: '1rem', borderRadius: '12px' }}
            />
          </div>

          <div style={{ marginBottom: '1.5rem' }}>
            <label
              htmlFor="ticket-description"
              style={{
                display: 'block',
                marginBottom: '0.8rem',
                color: 'rgba(255,255,255,0.7)',
                fontSize: '0.9rem',
                fontWeight: '700',
              }}
            >
              {t('admin.tickets.create_modal.description', 'Descripción')}
            </label>
            <textarea
              id="ticket-description"
              className="admin-input-premium"
              rows={5}
              value={newTicket.description}
              onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })}
              placeholder={t(
                'admin.tickets.create_modal.desc_placeholder',
                'Detalla el problema...',
              )}
              style={{
                width: '100%',
                padding: '1rem',
                fontSize: '0.95rem',
                borderRadius: '12px',
                resize: 'vertical',
              }}
            />
          </div>

          <div style={{ marginBottom: '2rem' }}>
            <label
              htmlFor="ticket-priority"
              style={{
                display: 'block',
                marginBottom: '0.8rem',
                color: 'rgba(255,255,255,0.7)',
                fontSize: '0.9rem',
                fontWeight: '700',
              }}
            >
              {t('admin.tickets.table.priority', 'Prioridad')}
            </label>
            <div style={{ position: 'relative' }}>
              <select
                id="ticket-priority"
                className="admin-input-premium"
                style={{
                  width: '100%',
                  padding: '1rem',
                  fontSize: '1rem',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  appearance: 'none',
                }}
                value={newTicket.priority}
                onChange={(e) =>
                  setNewTicket({
                    ...newTicket,
                    priority: e.target.value as 'low' | 'medium' | 'high' | 'urgent',
                  })
                }
              >
                <option value="low">🟢 {t('admin.tickets.priority.low', 'Baja')}</option>
                <option value="medium">🟡 {t('admin.tickets.priority.medium', 'Media')}</option>
                <option value="high">🟠 {t('admin.tickets.priority.high', 'Alta')}</option>
                <option value="urgent">🔴 {t('admin.tickets.priority.urgent', 'Urgente')}</option>
              </select>
            </div>
          </div>

          <div
            style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', paddingTop: '1rem' }}
          >
            <button
              type="button"
              onClick={onClose}
              className="hover-lift"
              style={{
                minHeight: '44px',
                padding: '1rem 2rem',
                background: 'transparent',
                border: '1px solid rgba(255,255,255,0.2)',
                color: '#e2e8f0',
                borderRadius: '12px',
                cursor: 'pointer',
                fontWeight: '600',
              }}
            >
              {t('admin.tickets.create_modal.cancel', 'Cancelar')}
            </button>
            <button
              type="submit"
              className="modal-btn-primary hover-lift"
              disabled={isSubmitting}
              style={{ padding: '1rem 3rem', borderRadius: '12px' }}
            >
              {isSubmitting ? (
                <Loader minimal size={20} />
              ) : (
                <>
                  <Send aria-hidden="true" /> {t('admin.tickets.create_modal.submit', 'Crear Ticket')}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
      {alert && (
        <CustomAlert message={alert.message} type={alert.type} onClose={() => setAlert(null)} />
      )}
    </dialog>,
    document.body,
  );
}
