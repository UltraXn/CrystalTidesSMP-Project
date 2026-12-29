import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Gift } from 'lucide-react';
import {
  roadmapClaimResponseSchema,
  roadmapStreakResponseSchema,
  type RoadmapStreakResponse,
} from '@crystaltides/shared';
import { apiRequest } from '../../services/apiClient';
import { ApiError, getApiErrorMessage } from '../../services/apiError';
import { LoadingRegion, RowBones } from '../Skeletons/SkeletonBlocks';

type Streak = RoadmapStreakResponse['data'];

const STREAK_QUERY_KEY = ['roadmapStreak'] as const;

/** Claim errors the server answers with its own code; anything else gets the usual text. */
const CLAIM_ERROR_KEYS: Readonly<Record<string, string>> = {
  COOLDOWN_ACTIVE: 'account.daily_reward.error_cooldown',
  ALREADY_CLAIMED: 'account.daily_reward.error_already_claimed',
};

const fetchStreak = async (signal: AbortSignal): Promise<Streak> => {
  const { data } = await apiRequest('/roadmap/streak', roadmapStreakResponseSchema, {
    auth: 'session',
    signal,
  });
  return data;
};

const claimReward = () =>
  apiRequest('/roadmap/claim', roadmapClaimResponseSchema, {
    auth: 'session',
    method: 'POST',
    body: JSON.stringify({}),
  });

/** The daily streak of the roadmap, with the button to claim today's reward. */
export default function DailyRewardCard() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const {
    data: streak,
    isLoading,
    error: loadError,
  } = useQuery({
    queryKey: STREAK_QUERY_KEY,
    queryFn: ({ signal }) => fetchStreak(signal),
    staleTime: 60_000,
  });

  const { mutate: claim, isPending: claiming } = useMutation({
    mutationFn: claimReward,
    onSuccess: ({ data }) => {
      setResult({ ok: true, text: t('account.daily_reward.claimed', { day: data.claimedDay }) });
    },
    onError: (error) => {
      const key = error instanceof ApiError ? CLAIM_ERROR_KEYS[error.code] : undefined;
      setResult({ ok: false, text: key ? t(key) : getApiErrorMessage(t, error) });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: STREAK_QUERY_KEY }),
  });

  return (
    <section
      aria-labelledby="daily-reward-title"
      className="bg-white/3 mb-8 rounded-2xl border border-white/10 p-6"
    >
      <h2
        id="daily-reward-title"
        className="mb-4 flex items-center gap-2 text-lg font-black uppercase tracking-tight text-white"
      >
        <Gift size={20} aria-hidden="true" />
        {t('account.daily_reward.title')}
      </h2>

      {isLoading && (
        <LoadingRegion label={t('account.daily_reward.loading')}>
          <RowBones count={1} avatar={false} />
        </LoadingRegion>
      )}

      {loadError && <p className="text-sm text-red-300">{getApiErrorMessage(t, loadError)}</p>}

      {streak && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-gray-300">
            {t('account.daily_reward.streak', { day: streak.currentStreak })}
            {' · '}
            {t('account.daily_reward.shields', { count: streak.streakShields })}
          </p>
          <button
            type="button"
            onClick={() => claim()}
            disabled={!streak.canClaim || claiming}
            aria-busy={claiming}
            className="min-h-11 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {streak.canClaim
              ? t('account.daily_reward.claim')
              : t('account.daily_reward.claimed_today')}
          </button>
        </div>
      )}

      {result && (
        <p
          role="status"
          className={`mt-4 text-sm ${result.ok ? 'text-emerald-300' : 'text-red-300'}`}
        >
          {result.text}
        </p>
      )}
    </section>
  );
}
