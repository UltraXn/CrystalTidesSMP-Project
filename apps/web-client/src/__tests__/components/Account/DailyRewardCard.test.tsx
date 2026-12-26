import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@/i18n';
import DailyRewardCard from '@/components/Account/DailyRewardCard';
import { apiRequest } from '@/services/apiClient';
import { ApiError } from '@/services/apiError';
import { renderWithProviders } from '@/utils/test-utils';

vi.mock('@/services/apiClient', () => ({ apiRequest: vi.fn() }));

const streak = (overrides: Record<string, unknown> = {}) => ({
  success: true,
  data: {
    currentStreak: 4,
    canClaim: true,
    pendingClaim: false,
    lastClaimAt: null,
    totalClaims: 3,
    prestigeLevel: 0,
    streakShields: 2,
    hasLegendaryAchievement: false,
    ...overrides,
  },
});

const claimed = {
  success: true,
  data: {
    claimedDay: 5,
    rewardAmount: 125,
    rewardTier: null,
    prestigeLevel: 0,
    achievementTitle: '',
    streakShields: 2,
    usedShield: false,
    rewardType: 'killucoins',
    newBalance: 600,
    unlockedAchievement: false,
    unlockedAchievements: [],
    recovered: false,
    message: 'ok',
  },
};

type Answer = (path: string, options: { auth: string; method?: string }) => Promise<unknown>;
const answer = (fn: Answer) => vi.mocked(apiRequest).mockImplementation(fn as never);

describe('Account/DailyRewardCard', () => {
  beforeEach(() => {
    vi.mocked(apiRequest).mockReset();
  });

  it('reads the streak with the session and claims with a POST', async () => {
    const user = userEvent.setup();
    answer(async (path) => (path === '/roadmap/claim' ? claimed : streak()));
    renderWithProviders(<DailyRewardCard />);

    expect(await screen.findByText(/Racha: día 4 de 30/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reclamar recompensa' }));

    expect(await screen.findByText('¡Recompensa del día 5 reclamada!')).toBeInTheDocument();
    expect(apiRequest).toHaveBeenCalledWith(
      '/roadmap/streak',
      expect.anything(),
      expect.objectContaining({ auth: 'session' }),
    );
    expect(apiRequest).toHaveBeenCalledWith(
      '/roadmap/claim',
      expect.anything(),
      expect.objectContaining({ auth: 'session', method: 'POST' }),
    );
  });

  it('disables the button once today is claimed', async () => {
    answer(async () => streak({ canClaim: false }));
    renderWithProviders(<DailyRewardCard />);

    expect(await screen.findByRole('button', { name: 'Ya reclamaste hoy' })).toBeDisabled();
  });

  it('explains the cooldown the server answers', async () => {
    const user = userEvent.setup();
    answer(async (path) => {
      if (path === '/roadmap/claim') {
        throw new ApiError('COOLDOWN_ACTIVE', 400, 'Debes esperar 20 horas entre reclamos');
      }
      return streak();
    });
    renderWithProviders(<DailyRewardCard />);

    await user.click(await screen.findByRole('button', { name: 'Reclamar recompensa' }));

    expect(await screen.findByText(/deben pasar 20 horas/)).toBeInTheDocument();
  });
});
