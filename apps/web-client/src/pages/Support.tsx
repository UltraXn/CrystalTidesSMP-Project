import { useState, useEffect, useCallback } from 'react';
import { m as motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../services/supabaseClient';
import { AlertCircle, ArrowRight, ChevronRight, Clock, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate, Link } from 'react-router';
import PageHeader from '../components/Layout/PageHeader';
import {
  ACTION_OUTLINE,
  ACTION_PRIMARY,
  ASIDE_GRID,
  EYEBROW,
  NOTICE,
  PAGE_WIDTH,
  TEXT_LINK,
} from '../components/Layout/pageStyles';
import LoadError from '../components/UI/LoadError';
import TicketForm from '../components/Support/TicketForm';
import type { CreateTicketFormValues } from '@crystaltides/shared';
import { SupportSkeleton } from '../components/Skeletons/PageSkeletons';
import { useSEO } from '../hooks/useSEO';

interface Ticket {
  id: string;
  user_id: string;
  subject: string;
  category: string;
  priority: string;
  status: string;
  created_at: string;
}

const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  DISCORD: 'https://discord.com/invite/TDmwYNnvyT',
  TICKET_DETAIL: (id: string) => `/support/${id}`,
} as const;

const STATUS_COLORS: Record<string, string> = {
  open: 'text-emerald-400',
  pending: 'text-amber-300',
  resolved: 'text-(--accent)',
  closed: 'text-gray-400',
};

function getStatusColor(status: string): string {
  return STATUS_COLORS[status] ?? 'text-gray-300';
}

function formatCategoryLabel(
  category: string | undefined,
  t: ReturnType<typeof useTranslation>['t'],
): string {
  const rawCategory = category ?? 'General';
  const translationKey = rawCategory.toLowerCase().replace(' ', '_');
  const fallbackLabel = rawCategory.charAt(0).toUpperCase() + rawCategory.slice(1);
  return t(`support.categories.${translationKey}`, fallbackLabel);
}

async function createTicketRecord(userId: string, data: CreateTicketFormValues) {
  const { data: ticketData, error: ticketError } = await supabase
    .from('tickets')
    .insert([
      {
        user_id: userId,
        subject: data.title,
        category: data.category,
        priority: data.priority,
        status: 'open',
        description: data.description,
      },
    ])
    .select()
    .single();

  if (ticketError) throw ticketError;

  const { error: msgError } = await supabase.from('ticket_messages').insert([
    {
      ticket_id: ticketData.id,
      user_id: userId,
      message: data.description,
    },
  ]);

  if (msgError) throw msgError;

  return ticketData;
}

function DiscordIcon() {
  return (
    <svg
      stroke="currentColor"
      fill="currentColor"
      strokeWidth="0"
      viewBox="0 0 640 512"
      height="20"
      width="20"
      xmlns="http://www.w3.org/2000/svg"
      className="text-[#7984f7]"
      aria-hidden="true"
    >
      <path d="M524.531,69.836a1.5,1.5,0,0,0-.764-.7A485.065,485.065,0,0,0,404.081,32.03a1.816,1.816,0,0,0-1.923.91,337.461,337.461,0,0,0-14.9,30.6,447.848,447.848,0,0,0-134.426,0,309.541,309.541,0,0,0-15.135-30.6,1.89,1.89,0,0,0-1.924-.91A483.689,483.689,0,0,0,116.085,69.137a1.712,1.712,0,0,0-.788.676C39.068,183.651,18.186,294.69,28.43,404.354a2.016,2.016,0,0,0,.765,1.375A487.666,487.666,0,0,0,176.02,479.918a1.9,1.9,0,0,0,2.063-.676A348.2,348.2,0,0,0,208.12,430.4a1.86,1.86,0,0,0-1.019-2.588,321.173,321.173,0,0,1-45.868-21.853,1.885,1.885,0,0,1-.185-3.126c3.082-2.309,6.166-4.711,9.109-7.137a1.819,1.819,0,0,1,1.9-.256c96.229,43.917,200.41,43.917,295.5,0a1.812,1.812,0,0,1,1.924.233c2.944,2.426,6.027,4.851,9.132,7.16a1.884,1.884,0,0,1-.162,3.126,301.407,301.407,0,0,1-45.89,21.83,1.875,1.875,0,0,0-1,2.611,391.055,391.055,0,0,0,30.014,48.815,1.864,1.864,0,0,0,2.063.7A486.048,486.048,0,0,0,610.7,405.729a1.882,1.882,0,0,0,.765-1.352C623.729,277.594,590.8,167.234,524.531,69.836ZM222.491,337.58c-28.972,0-52.844-26.587-52.844-59.239S193.056,219.1,222.491,219.1c29.665,0,53.306,26.82,52.843,59.239C275.334,310.993,251.924,337.58,222.491,337.58Zm195.38,0c-28.971,0-52.843-26.587-52.843-59.239S388.437,219.1,417.871,219.1c29.667,0,53.307,26.82,52.844,59.239C470.715,310.993,447.538,337.58,417.871,337.58Z" />
    </svg>
  );
}

interface SupportActionsProps {
  onOpenCreateModal: () => void;
}

function SupportActions({ onOpenCreateModal }: Readonly<SupportActionsProps>) {
  const { t } = useTranslation();

  return (
    <>
      <button
        type="button"
        onClick={onOpenCreateModal}
        className={`${ACTION_PRIMARY} max-sm:w-full`}
      >
        <Plus className="size-4.5" aria-hidden="true" />
        {t('support.create_ticket')}
        <ArrowRight className="size-4" aria-hidden="true" />
      </button>
      <a
        href={ROUTES.DISCORD}
        target="_blank"
        rel="noreferrer"
        className={`${ACTION_OUTLINE} max-sm:w-full`}
      >
        <DiscordIcon />
        {t('support.discord_btn')}
        <ArrowRight className="size-4 text-gray-400" aria-hidden="true" />
      </a>
    </>
  );
}

function Breadcrumbs() {
  const { t } = useTranslation();

  return (
    <nav
      aria-label={t('support.breadcrumb')}
      className="flex items-center gap-2.5 self-start text-[13px] font-medium text-gray-400"
    >
      <Link
        to={ROUTES.HOME}
        className="focus-visible:outline-(--accent) inline-flex min-h-11 items-center rounded-lg text-gray-400 no-underline transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        {t('navbar.home')}
      </Link>
      <ChevronRight className="size-3" aria-hidden="true" />
      <span aria-current="page" className="text-(--accent)">
        {t('navbar.support')}
      </span>
    </nav>
  );
}

function LoginPrompt() {
  const { t } = useTranslation();

  return (
    <div
      className={`${NOTICE} flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-red-400/70`}
    >
      <div>
        <h2 className="flex items-center gap-3 text-lg font-semibold text-white">
          <AlertCircle className="size-5 shrink-0 text-red-400" aria-hidden="true" />
          {t('support.login_required')}
        </h2>
        <p className="mt-2 text-base text-gray-200">{t('support.login_hint')}</p>
      </div>
      <Link to={ROUTES.LOGIN} className={TEXT_LINK}>
        {t('login.submit')}
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </div>
  );
}

interface EmptyTicketsStateProps {
  onCreateTicket: () => void;
}

function EmptyTicketsState({ onCreateTicket }: Readonly<EmptyTicketsStateProps>) {
  const { t } = useTranslation();

  return (
    <output aria-live="polite" className="block pt-8">
      <h3 className="text-[clamp(1.5rem,1.1rem+1.8vw,2.5rem)]/tight font-extrabold italic tracking-[-0.03em] text-white">
        {t('support.no_tickets')}
      </h3>
      <p className="mt-3 text-base text-gray-300">{t('support.create_first')}</p>
      <button
        type="button"
        onClick={onCreateTicket}
        className={`${TEXT_LINK} text-(--accent)! mt-4`}
      >
        {t('support.create_first_btn')}
        <ArrowRight className="size-4" aria-hidden="true" />
      </button>
    </output>
  );
}

interface TicketRowProps {
  ticket: Ticket;
  onClick: () => void;
}

function TicketRow({ ticket, onClick }: Readonly<TicketRowProps>) {
  const { t, i18n } = useTranslation();

  return (
    <li className="border-white/8 border-b">
      <button
        type="button"
        onClick={onClick}
        className="hover:bg-white/3 focus-visible:outline-(--accent) group flex w-full cursor-pointer items-center justify-between gap-6 rounded-xl py-6 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 sm:px-4"
      >
        <span className="min-w-0">
          <span className="group-hover:text-(--accent) wrap-anywhere block text-xl font-extrabold tracking-tight text-white transition-colors">
            {ticket.subject}
          </span>
          <span className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-gray-400">
            <span
              className={`${EYEBROW} ${getStatusColor(ticket.status)} inline-flex items-center gap-2`}
            >
              <span aria-hidden="true" className="size-2 rounded-full bg-current" />
              {t(`admin.tickets.status.${ticket.status}`, ticket.status.toUpperCase())}
            </span>
            <span className="inline-flex items-center gap-2 tabular-nums">
              <Clock className="size-4" aria-hidden="true" />
              {new Date(ticket.created_at).toLocaleDateString(i18n.language, {
                timeZone: 'UTC',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
              })}
            </span>
            <span>{formatCategoryLabel(ticket.category, t)}</span>
            <span className="tabular-nums">#{String(ticket.id).slice(0, 8).toUpperCase()}</span>
          </span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-gray-400" aria-hidden="true" />
      </button>
    </li>
  );
}

interface TicketsSectionProps {
  tickets: Ticket[];
  onCreateTicket: () => void;
  onSelectTicket: (ticketId: string) => void;
}

function TicketsSection({
  tickets,
  onCreateTicket,
  onSelectTicket,
}: Readonly<TicketsSectionProps>) {
  const { t } = useTranslation();

  return (
    <section>
      <div className="border-white/8 flex flex-wrap items-baseline justify-between gap-4 border-b pb-5">
        <h2 className="text-[1.75rem]/tight font-extrabold tracking-tight text-white">
          {t('support.your_tickets')}
        </h2>
        <span className="text-sm tabular-nums text-gray-400">
          {tickets.length} {t('support.total')}
        </span>
      </div>

      {tickets.length === 0 ? (
        <EmptyTicketsState onCreateTicket={onCreateTicket} />
      ) : (
        <ul>
          {tickets.map((ticket) => (
            <TicketRow key={ticket.id} ticket={ticket} onClick={() => onSelectTicket(ticket.id)} />
          ))}
        </ul>
      )}
    </section>
  );
}

interface CreateTicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateTicketFormValues) => Promise<void>;
}

function CreateTicketModal({ isOpen, onClose, onSubmit }: Readonly<CreateTicketModalProps>) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="modal-overlay"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.85)',
            backdropFilter: 'blur(8px)',
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            overscrollBehavior: 'contain',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              onClose();
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && e.target === e.currentTarget) {
              onClose();
            }
          }}
        >
          <div>
            <TicketForm onClose={onClose} onSubmit={onSubmit} />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function Support() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();

  useSEO({
    title: t('seo.support.title'),
    description: t('seo.support.description'),
    canonical: 'https://crystaltidessmp.net/support',
  });
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(() => Boolean(user));
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  const fetchTickets = useCallback(async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('tickets')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setTickets(data || []);
      setLoadFailed(false);
    } catch (error) {
      console.error('Error loading tickets:', error);
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    let isMounted = true;
    Promise.resolve().then(() => {
      if (!isMounted) return;
      if (user) {
        fetchTickets();
      } else {
        setLoading(false);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [user, fetchTickets]);

  const handleCreateTicket = async (data: CreateTicketFormValues) => {
    if (!user) return;
    // A failure reaches the form, which shows it next to what the user wrote.
    await createTicketRecord(user.id, data);
    setShowCreateModal(false);
    void fetchTickets();
  };

  const handleOpenCreateModal = () => {
    if (user) {
      setShowCreateModal(true);
    } else {
      navigate(ROUTES.LOGIN);
    }
  };

  if (loading) return <SupportSkeleton />;

  return (
    <div>
      <PageHeader
        title={t('support.title')}
        accent={t('support.title_accent')}
        subtitle={t('support.subtitle')}
      >
        <SupportActions onOpenCreateModal={handleOpenCreateModal} />
      </PageHeader>

      <div className={`${PAGE_WIDTH} ${ASIDE_GRID} md:pt-18 py-10 md:pb-36`}>
        <Breadcrumbs />

        <div className="min-w-0">
          {!user && <LoginPrompt />}
          {user && loadFailed && (
            <LoadError message={t('support.load_error')} onRetry={() => void fetchTickets()} />
          )}
          {user && !loadFailed && (
            <TicketsSection
              tickets={tickets}
              onCreateTicket={handleOpenCreateModal}
              onSelectTicket={(ticketId) => navigate(ROUTES.TICKET_DETAIL(ticketId))}
            />
          )}
        </div>
      </div>

      <CreateTicketModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSubmit={handleCreateTicket}
      />
    </div>
  );
}
