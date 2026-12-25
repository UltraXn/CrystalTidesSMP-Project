import { useState } from 'react';
import { Search, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTranslation } from 'react-i18next';

import { useAdminTickets, useDeleteTicket } from '../../hooks/useAdminData';

// New Components
import { useAdminPermission } from './adminAccessContext';
import { Ticket, Message, AlertData } from './Tickets/types';
import { CustomAlert, CustomConfirm } from './Tickets/Shared';
import TicketTable from './Tickets/TicketTable';
import CreateTicketModal from './Tickets/CreateTicketModal';
import TicketDetailModal from './Tickets/TicketDetailModal';

interface TicketsManagerProps {
  mockTickets?: Ticket[];
  mockMessages?: Record<number, Message[]>;
}

export default function TicketsManager({ mockTickets, mockMessages }: TicketsManagerProps = {}) {
  const { t } = useTranslation();
  const { user } = useAuth() as { user: { id: string } | null };

  // TanStack Query Hooks
  const { data: fetchTicketsData, isLoading: loading, refetch: fetchTickets } = useAdminTickets();
  const deleteTicketMutation = useDeleteTicket();
  const canModerate = useAdminPermission('moderation.manage');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [selectedTicketIds, setSelectedTicketIds] = useState<number[]>([]);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [alert, setAlert] = useState<AlertData | null>(null);

  // Merge mock data or fetched data
  const allTickets = mockTickets || fetchTicketsData || [];
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const tickets = normalizedQuery
    ? allTickets.filter(
        (ticket: Ticket) =>
          String(ticket.id).includes(normalizedQuery) ||
          (ticket.subject ?? '').toLowerCase().includes(normalizedQuery) ||
          (ticket.description ?? '').toLowerCase().includes(normalizedQuery) ||
          (ticket.profiles?.username ?? '').toLowerCase().includes(normalizedQuery),
      )
    : allTickets;

  const toggleSelectTicket = (id: number) => {
    setSelectedTicketIds((prev) =>
      prev.includes(id) ? prev.filter((ticketId) => ticketId !== id) : [...prev, id],
    );
  };

  const toggleSelectAll = () => {
    if (selectedTicketIds.length === tickets.length) {
      setSelectedTicketIds([]);
    } else {
      setSelectedTicketIds(tickets.map((t: Ticket) => t.id));
    }
  };

  const handleBulkDelete = async () => {
    if (selectedTicketIds.length === 0) return;

    try {
      const results = await Promise.allSettled(
        selectedTicketIds.map((id) => deleteTicketMutation.mutateAsync(id)),
      );
      const failedIds = selectedTicketIds.filter((_, idx) => results[idx].status === 'rejected');

      if (failedIds.length === 0) {
        setAlert({
          message: t('admin.tickets.bulk_delete_success', 'Tickets eliminados'),
          type: 'success',
        });
      } else {
        setAlert({ message: t('admin.alerts.error_title', 'Error'), type: 'error' });
      }
      setSelectedTicketIds(failedIds);
    } finally {
      setConfirmBulkDelete(false);
    }
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: '1.25rem' }}>
      <div className="admin-toolbar">
        <div className="poll-search-wrapper" style={{ flex: '1 1 240px', maxWidth: '400px' }}>
          <Search className="search-icon" size={18} aria-hidden="true" />
          <input
            aria-label={t('admin.tickets.search_placeholder', 'Buscar tickets')}
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('admin.tickets.search_placeholder', 'Buscar tickets...')}
            className="poll-search-input"
          />
        </div>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          {canModerate && selectedTicketIds.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmBulkDelete(true)}
              style={{
                fontSize: '0.9375rem',
                minHeight: '44px',
                padding: '0 1.25rem',
                display: 'inline-flex',
                gap: '0.5rem',
                alignItems: 'center',
                background: 'rgba(185, 28, 28, 0.24)',
                color: '#fca5a5',
                border: '1px solid rgba(248, 113, 113, 0.45)',
                borderRadius: '14px',
                fontWeight: '600',
                cursor: 'pointer',
              }}
            >
              <Trash2 size={14} aria-hidden="true" />{' '}
              {t('admin.tickets.delete_selected', 'Eliminar')} ({selectedTicketIds.length})
            </button>
          )}
          <button type="button" className="btn-primary" onClick={() => setShowCreateModal(true)}>
            <Plus size={18} aria-hidden="true" /> {t('admin.tickets.new_ticket', 'Nuevo Ticket')}
          </button>
        </div>
      </div>

      {/* TICKETS TABLE */}
      <div
        className="admin-table-container tickets-table"
        style={{
          overflowX: 'auto',
          scrollbarGutter: 'auto',
          overscrollBehaviorX: 'contain',
          borderRadius: '18px',
          border: '1px solid rgba(255,255,255,0.08)',
          background: '#111316',
        }}
      >
        <TicketTable
          tickets={tickets}
          loading={loading}
          selectedTicketIds={selectedTicketIds}
          toggleSelectAll={toggleSelectAll}
          toggleSelectTicket={toggleSelectTicket}
          onViewTicket={setSelectedTicket}
        />
      </div>

      {/* MODALS */}
      {showCreateModal && (
        <CreateTicketModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => fetchTickets()}
          user={user}
        />
      )}

      {selectedTicket && (
        <TicketDetailModal
          ticket={selectedTicket}
          onClose={() => setSelectedTicket(null)}
          refreshTickets={() => fetchTickets()}
          mockMessages={mockMessages?.[selectedTicket.id]}
          user={user}
        />
      )}

      {alert && (
        <CustomAlert message={alert.message} type={alert.type} onClose={() => setAlert(null)} />
      )}

      {confirmBulkDelete && (
        <CustomConfirm
          message={t(
            'admin.tickets.bulk_delete_confirm',
            '¿Estás seguro de eliminar los tickets seleccionados?',
          )}
          onConfirm={handleBulkDelete}
          onCancel={() => setConfirmBulkDelete(false)}
        />
      )}
    </div>
  );
}
