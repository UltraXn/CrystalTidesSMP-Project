import { useEffect, useState } from 'react';
import { supabase } from '../../services/supabaseClient';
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

  const renderDonation = (donation: Donation) => {
    const id = donation.id ?? donation.message_id ?? `${donation.from_name}-${donation.created_at}`;
    const parsedAmount = Number(donation.amount);
    const amount = Number.isFinite(parsedAmount) ? parsedAmount : 0;
    const message =
      i18n.language === 'en' && donation.message_en ? donation.message_en : donation.message;

    return (
      <li className={`donation-row ${newDonationIds.has(id) ? 'new-donation' : ''}`} key={id}>
        <div className="min-w-0">
          <h4 className="donation-name">
            {donation.from_name}
            <span className="donation-date">{formatDate(donation.created_at)}</span>
          </h4>
          {message && <blockquote className="donation-message">"{message}"</blockquote>}
        </div>
        <span className="donation-amount">
          {donation.currency} {amount.toFixed(2)}
        </span>
      </li>
    );
  };

  const donationFeedSkeleton = (
    <div className="donation-feed donation-list animate-pulse">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <div className="donation-row" key={`skel-${i}`}>
          <div className="h-4 w-32 rounded-sm bg-white/10" />
          <div className="h-5 w-20 rounded-sm bg-white/10" />
        </div>
      ))}
    </div>
  );

  return (
    <Skeleton
      name="donation-feed"
      loading={loading}
      fallback={donationFeedSkeleton}
      animate="shimmer"
      color="#1a1a2e"
      darkColor="#0f0f1a"
    >
      {donations.length === 0 ? (
        <p className="text-gray-300">{t('donors.no_donations')}</p>
      ) : (
        <div className="donation-feed">
          <div className="donation-track">
            <ul className="donation-list">{donations.map(renderDonation)}</ul>
            {/* Second copy, so the loop has no visible seam */}
            <ul className="donation-list" aria-hidden="true">
              {donations.map(renderDonation)}
            </ul>
          </div>
        </div>
      )}
    </Skeleton>
  );
}
