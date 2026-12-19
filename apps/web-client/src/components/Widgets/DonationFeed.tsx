import { useEffect, useState } from 'react';
import { supabase } from '../../services/supabaseClient';
import { Heart, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Skeleton } from 'boneyard-js/react';
import { formatDate } from '../../utils/date';
import '../../styles/widgets/donation-feed.css';

interface Donation {
  id?: string;
  message_id?: string;
  from_name: string;
  created_at: string;
  currency: string;
  amount: string | number;
  message?: string;
  message_en?: string;
  is_public: boolean;
}

interface DonationFeedProps {
  mockDonations?: Donation[];
}

function scheduleDonationHighlightExpiry(
  id: string,
  setNewDonationIds: React.Dispatch<React.SetStateAction<Set<string>>>,
  checkCancelled: () => boolean,
): void {
  setTimeout(() => {
    if (checkCancelled()) return;
    setNewDonationIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, 3000);
}

export default function DonationFeed({ mockDonations }: Readonly<DonationFeedProps> = {}) {
  const [donations, setDonations] = useState<Donation[]>(mockDonations || []);
  const [loading, setLoading] = useState(!mockDonations);
  const [newDonationIds, setNewDonationIds] = useState<Set<string>>(new Set());
  const { t, i18n } = useTranslation();

  useEffect(() => {
    if (mockDonations) return;
    let ignore = false;

    async function fetchDonations() {
      try {
        const { data, error } = await supabase
          .from('donations')
          .select('id,message_id,from_name,amount,currency,message,message_en,created_at,is_public')
          .eq('is_public', true)
          .order('created_at', { ascending: false })
          .limit(20);

        if (error) throw error;
        if (!ignore) setDonations(data || []);
      } catch (error) {
        console.error('Error fetching donations:', error);
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    fetchDonations();

    // Suscribirse a cambios en tiempo real
    const subscription = supabase
      .channel('public:donations')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'donations', filter: 'is_public=eq.true' },
        (payload: { new: Donation }) => {
          if (ignore) return;
          const donation = payload.new;
          if (donation.is_public !== true) return;
          const id = donation.id ?? donation.message_id ?? `new-${Date.now()}`;

          // Marcar como "nueva" temporalmente para la animación
          setNewDonationIds((prev) => new Set(prev).add(id));

          setDonations((prev) => [donation, ...prev.slice(0, 19)]);

          // Quitar el estado "nuevo" después de que pase la animación (600ms en CSS, damos un margen)
          scheduleDonationHighlightExpiry(id, setNewDonationIds, () => ignore);
        },
      )
      .subscribe();

    return () => {
      ignore = true;
      supabase.removeChannel(subscription);
    };
  }, [mockDonations]);

  const renderDonationCard = (donation: Donation, keyPrefix: string, isDuplicate = false) => {
    const baseId =
      donation.id ?? donation.message_id ?? `card-${donation.from_name}-${donation.created_at}`;
    const id = `${keyPrefix}-${baseId}`;
    const isNew = newDonationIds.has(baseId);
    const parsedAmount = Number(donation.amount);
    const amount = Number.isFinite(parsedAmount) ? parsedAmount : 0;
    const isPremium = amount >= 20; // Brillo dorado para donaciones >= 20

    return (
      <div
        aria-hidden={isDuplicate || undefined}
        className={`donation-card ${isNew ? 'new-donation' : ''} ${isPremium ? 'premium-glow' : ''}`}
        key={id}
      >
        <div className="donation-header">
          <div className="donation-user">
            <div className="donation-avatar" aria-hidden="true">
              <User size={20} aria-hidden="true" />
            </div>
            <div className="donation-info">
              <h4>{donation.from_name}</h4>
              <span className="donation-date">{formatDate(donation.created_at)}</span>
            </div>
          </div>
          <div className="donation-amount-badge">
            <Heart size={14} fill="currentColor" aria-hidden="true" />
            {donation.currency} {amount.toFixed(2)}
          </div>
        </div>
        {donation.message && (
          <blockquote className="donation-message">
            "
            {i18n.language === 'en' && donation.message_en ? donation.message_en : donation.message}
            "
          </blockquote>
        )}
      </div>
    );
  };

  const DonationFeedSkeleton = (
    <div className="donation-feed">
      <div className="donation-scroll-track animate-pulse">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div
            className="donation-card min-h-22.5 flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 p-4"
            key={`skel-${i}`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-full bg-white/10" />
                <div className="flex flex-col gap-2">
                  <div className="h-4 w-24 rounded-sm bg-white/10" />
                  <div className="h-3 w-16 rounded-sm bg-white/5" />
                </div>
              </div>
              <div className="h-6 w-16 rounded-full bg-white/10" />
            </div>
            <div className="h-3 w-3/4 rounded-sm bg-white/5" />
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <Skeleton
      name="donation-feed"
      loading={loading}
      fallback={DonationFeedSkeleton}
      animate="shimmer"
      color="#1a1a2e"
      darkColor="#0f0f1a"
    >
      <div className="donation-feed">
        {donations.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              color: 'var(--muted)',
              padding: '2rem',
              background: 'rgba(0,0,0,0.2)',
              borderRadius: '12px',
            }}
          >
            <p>{t('donors.no_donations')}</p>
          </div>
        ) : (
          <div className="donation-scroll-track">
            {donations.map((d, i) => renderDonationCard(d, `A-${i}`, false))}
            {donations.map((d, i) => renderDonationCard(d, `B-${i}`, true))}
          </div>
        )}
      </div>
    </Skeleton>
  );
}
