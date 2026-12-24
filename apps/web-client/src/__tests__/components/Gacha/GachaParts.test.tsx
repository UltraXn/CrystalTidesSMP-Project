import { existsSync } from 'node:fs';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { GachaControls } from '@/pages/Gacha/GachaControls';
import { GachaHistoryDrawer } from '@/pages/Gacha/GachaHistory';
import { GachaRewardsOverlay } from '@/pages/Gacha/GachaRewardsOverlay';
import {
  getPrizeOdds,
  getRewardImage,
  isLossReward,
  SHARED_TIERS,
} from '@/pages/Gacha/gachaDisplayUtils';
import { playSpinSequence } from '@/pages/Gacha/gachaGameUtils';
import type { MappedGachaResult } from '@/pages/Gacha/types';
import en from '@/locales/en/global.json';
import es from '@/locales/es/global.json';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { count?: number; total?: number }) =>
      options?.total ? `${key} ${options.count}/${options.total}` : key,
  }),
}));

const result = (id: string, name: string): MappedGachaResult => ({
  id,
  reward_id: id,
  name,
  rarity: 'rare',
  created_at: '',
  color: '#fff',
  image_url: '',
});
const prize = result('s_pick', '1x Pico Hierro');
const loss = result('s_loss', '¡SUERTE PARA LA PRÓXIMA!');

const prizes = SHARED_TIERS.flatMap((tier) => tier.rewards).filter(
  (reward) => !isLossReward(reward),
);

describe('gacha prizes', () => {
  it.each(prizes.map((reward) => reward.id))('%s has an image and a name in es and en', (id) => {
    const image = getRewardImage(id);
    expect(image && existsSync(`public${image}`)).toBe(true);
    expect(es.gacha.items).toHaveProperty(id);
    expect(en.gacha.items).toHaveProperty(id);
  });

  it('finds the image of a reel copy by its prize', () => {
    expect(getRewardImage('s_pick-slot-1-20')).toContain('Iron_Pickaxe');
  });

  it.each(SHARED_TIERS.map((tier) => tier.id))('odds of %s add up to 100', (tierId) => {
    const total = getPrizeOdds(tierId).reduce((sum, item) => sum + item.pct, 0);
    expect(total).toBeCloseTo(100);
  });
});

describe('GachaControls', () => {
  const props = {
    cost: 100,
    balance: 500,
    isOpening: false,
    canSkip: false,
    isBlocked: false,
    hasFreeRoll: false,
    onSpin: vi.fn(),
    onSkip: vi.fn(),
  };

  it('only allows the spins the balance covers', () => {
    render(<GachaControls {...props} />);
    const spin = screen.getByRole('button', { name: /gacha\.spin 100 KC|gacha\.spin100 KC/ });
    expect(screen.getByRole('button', { name: /spin_ten/ })).toBeDisabled();
    fireEvent.click(spin);
    expect(props.onSpin).toHaveBeenCalledWith(1);
  });

  it('offers to skip while the reels turn', () => {
    render(<GachaControls {...props} isOpening canSkip />);
    fireEvent.click(screen.getByRole('button', { name: 'gacha.skip' }));
    expect(props.onSkip).toHaveBeenCalled();
  });

  it('blocks both spins and explains why', () => {
    render(<GachaControls {...props} balance={9000} isBlocked notice="Solo en eventos" />);
    for (const button of screen.getAllByRole('button')) expect(button).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('Solo en eventos');
  });
});

describe('GachaRewardsOverlay', () => {
  it('counts only real prizes in ten spins', () => {
    render(<GachaRewardsOverlay rewards={[prize, loss, prize]} onClose={vi.fn()} />);
    expect(screen.getByRole('heading')).toHaveTextContent('gacha.rewards.bulk_title 2/3');
  });

  it('closes from its button', () => {
    const onClose = vi.fn();
    render(<GachaRewardsOverlay rewards={[loss]} onClose={onClose} />);
    expect(screen.getByRole('heading')).toHaveTextContent('gacha.no_prize');
    fireEvent.click(screen.getByRole('button', { name: 'gacha.rewards.accept' }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});

it('the history drawer keeps its list out of reach until it opens', () => {
  const onToggle = vi.fn();
  const props = { history: [prize, loss], loading: false, onToggle };
  const { container, rerender } = render(<GachaHistoryDrawer {...props} isOpen={false} />);
  const tab = screen.getByRole('button', { expanded: false });
  expect(container.querySelector('[inert]')).toBeInTheDocument();
  tab.focus();
  fireEvent.click(tab);
  expect(onToggle).toHaveBeenCalledOnce();

  rerender(<GachaHistoryDrawer {...props} isOpen />);
  expect(container.querySelector('[inert]')).not.toBeInTheDocument();
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
  expect(screen.getByRole('button', { name: 'common.close' })).toHaveFocus();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(onToggle).toHaveBeenCalledTimes(2);

  rerender(<GachaHistoryDrawer {...props} isOpen={false} />);
  expect(tab).toHaveFocus();
});

it('playSpinSequence stops as soon as the player skips', async () => {
  let skipped = false;
  const spin = vi.fn(async () => {
    skipped = true;
  });
  await playSpinSequence([prize, prize, prize], spin, () => skipped);
  expect(spin).toHaveBeenCalledTimes(1);
});
