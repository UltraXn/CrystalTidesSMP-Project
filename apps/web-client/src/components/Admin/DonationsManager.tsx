import { secureRandom } from '../../utils/random';
import { useState, useMemo } from 'react';
import { Search, DollarSign, BarChart3, Filter, Plus, HandCoins } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Donation } from './Donations/types';
import DonationsTable from './Donations/DonationsTable';
import DonationFormModal from './Donations/DonationFormModal';
import DonationDeleteModal from './Donations/DonationDeleteModal';
import {
  useAdminDonations,
  useCreateDonation,
  useUpdateDonation,
  useDeleteDonation,
} from '../../hooks/useAdminData';

interface DonationsManagerProps {
  mockDonations?: Donation[];
}

export default function DonationsManager({ mockDonations }: DonationsManagerProps = {}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // CRUD State
  const [showModal, setShowModal] = useState(false);
  const [currentDonation, setCurrentDonation] = useState<Donation | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [simNotice, setSimNotice] = useState<{ text: string; isError?: boolean } | null>(null);

  // TanStack Query Hooks
  const { data: donationsData, isLoading: loading } = useAdminDonations(page, 20, search);
  const createMutation = useCreateDonation();
  const updateMutation = useUpdateDonation();
  const deleteMutation = useDeleteDonation();

  const donations = useMemo(
    () => mockDonations || donationsData?.data || [],
    [mockDonations, donationsData?.data],
  );
  const totalPages = donationsData?.totalPages || 1;

  // Stats calculation
  const stats = useMemo(() => {
    const groups = new Map<string, { sum: number; count: number }>();
    for (const donation of donations) {
      const currency = donation.currency?.toUpperCase() || 'USD';
      const group = groups.get(currency) ?? { sum: 0, count: 0 };
      group.sum += Number(donation.amount) || 0;
      group.count++;
      groups.set(currency, group);
    }
    const format = (average: boolean) =>
      Array.from(
        groups,
        ([currency, { sum, count }]) =>
          (currency === 'USD' ? '$' : currency + ' ') + (sum / (average ? count : 1)).toFixed(2),
      ).join(' · ') || '$0.00';
    return { total: format(false), count: donations.length, avg: format(true) };
  }, [donations]);

  const handleNew = () => {
    setCurrentDonation(null);
    setShowModal(true);
  };

  const handleEdit = (donation: Donation) => {
    setCurrentDonation({ ...donation });
    setShowModal(true);
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    deleteMutation.mutate(deleteConfirm, {
      onSuccess: () => setDeleteConfirm(null),
    });
  };

  const handleSave = async (donationData: Donation) => {
    // Map Donation to DonationPayload expected by mutations
    const payload = {
      donor_name: donationData.from_name,
      is_public: donationData.is_public,
      amount: donationData.amount,
      currency: donationData.currency,
      message: donationData.message,
      source: 'admin', // Default source for manual admin entries
      status: 'completed', // Default status for manual admin entries
    };

    if (donationData.id) {
      updateMutation.mutate(
        { id: donationData.id, payload },
        {
          onSuccess: () => setShowModal(false),
        },
      );
    } else {
      createMutation.mutate(payload, {
        onSuccess: () => setShowModal(false),
      });
    }
  };

  return (
    <div className="donations-manager-container">
      <div className="donations-header" style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <div
            style={{
              padding: '12px',
              background: 'color-mix(in oklab, var(--accent) 14%, transparent)',
              borderRadius: '16px',
              color: 'var(--accent)',
              fontSize: '1.2rem',
              display: 'flex',
              flexShrink: 0,
            }}
          >
            <HandCoins aria-hidden="true" />
          </div>
          <div style={{ flex: '1', minWidth: '0' }}>
            <p
              className="donations-subtitle"
              style={{
                margin: 0,
                fontSize: 'clamp(0.7rem, 2vw, 0.8rem)',
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
                color: 'rgba(255,255,255,0.74)',
              }}
            >
              {t('admin.donations.title')}
            </p>
            <span
              style={{
                color: '#fff',
                fontWeight: 800,
                fontSize: 'clamp(0.95rem, 3vw, 1.1rem)',
                wordBreak: 'break-word',
              }}
            >
              {t('admin.donations.manager_desc')}
            </span>
          </div>
        </div>

        <div
          className="donations-actions"
          style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', width: '100%' }}
        >
          <div
            className="poll-search-wrapper"
            style={{ flex: '1 1 100%', minWidth: '200px', maxWidth: '100%' }}
          >
            <Search className="search-icon" aria-hidden="true" />
            <input
              aria-label={t('admin.donations.search_ph', 'Buscar donaciones')}
              type="search"
              placeholder={t('admin.donations.search_ph')}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="poll-search-input"
            />
          </div>
          <div style={{ display: 'flex', gap: '0.8rem', flex: '1 1 auto' }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={async () => {
                setSimNotice(null);
                try {
                  const { simulateDonation } = await import('../../services/donationService');
                  const names = ['Killu', 'Nero', 'User123', 'CrystalFan'];
                  const name = names[Math.floor(secureRandom() * names.length)];
                  await simulateDonation(name, Math.floor(secureRandom() * 50) + 1, 'USD');
                  setSimNotice({
                    text: t(
                      'admin.donations.sim_success',
                      'Donación simulada con éxito. Revisa el carrusel en el inicio.',
                    ),
                  });
                } catch (err) {
                  setSimNotice({
                    isError: true,
                    text: `${t('admin.donations.sim_error', 'Error simulando:')} ${err instanceof Error ? err.message : String(err)}`,
                  });
                }
              }}
              style={{ height: '52px', borderRadius: '18px', padding: '0 1.5rem', fontWeight: 700 }}
            >
              {t('admin.donations.test_btn', 'Simular Donación')}
            </button>
            <button
              type="button"
              className="btn-primary poll-new-btn"
              onClick={handleNew}
              style={{
                flex: '1',
                height: '52px',
                padding: '0 2rem',
                borderRadius: '18px',
                boxShadow: '0 10px 20px color-mix(in oklab, var(--accent) 22%, transparent)',
              }}
            >
              <Plus aria-hidden="true" /> {t('admin.donations.new_btn')}
            </button>
          </div>
        </div>
      </div>

      {simNotice && (
        <output
          aria-live="polite"
          style={{
            display: 'block',
            marginBottom: '1rem',
            padding: '0.85rem 1.25rem',
            borderRadius: '14px',
            background: simNotice.isError ? 'rgba(239, 68, 68, 0.14)' : 'rgba(16, 185, 129, 0.14)',
            border: `1px solid ${simNotice.isError ? 'rgba(248, 113, 113, 0.35)' : 'rgba(52, 211, 153, 0.35)'}`,
            color: simNotice.isError ? '#fca5a5' : '#6ee7b7',
            fontWeight: 700,
            fontSize: '0.9rem',
          }}
        >
          {simNotice.text}
        </output>
      )}

      <div className="donations-stats-grid">
        <div className="donation-stat-card">
          <div
            className="stat-icon-wrapper"
            style={{ background: 'rgba(16, 185, 129, 0.12)', color: '#34d399' }}
          >
            <DollarSign aria-hidden="true" />
          </div>
          <div className="stat-info">
            <span className="stat-value tabular-nums">{stats.total}</span>
            <span className="stat-label">{t('admin.donations.stats.total')}</span>
          </div>
        </div>
        <div className="donation-stat-card">
          <div
            className="stat-icon-wrapper"
            style={{ background: 'rgba(59, 130, 246, 0.12)', color: '#60a5fa' }}
          >
            <BarChart3 aria-hidden="true" />
          </div>
          <div className="stat-info">
            <span className="stat-value tabular-nums">{stats.count}</span>
            <span className="stat-label">{t('admin.donations.stats.count')}</span>
          </div>
        </div>
        <div className="donation-stat-card">
          <div
            className="stat-icon-wrapper"
            style={{ background: 'rgba(250, 204, 21, 0.12)', color: '#fde047' }}
          >
            <Filter aria-hidden="true" />
          </div>
          <div className="stat-info">
            <span className="stat-value tabular-nums">{stats.avg}</span>
            <span className="stat-label">{t('admin.donations.stats.avg')}</span>
          </div>
        </div>
      </div>

      <DonationsTable
        donations={donations}
        loading={loading}
        onEdit={handleEdit}
        onDelete={setDeleteConfirm}
        page={page}
        totalPages={totalPages}
        setPage={setPage}
      />

      <DonationFormModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onSave={handleSave}
        initialData={currentDonation}
        saving={createMutation.isPending || updateMutation.isPending}
      />

      <DonationDeleteModal
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={handleDelete}
        deleting={deleteMutation.isPending}
      />
    </div>
  );
}
