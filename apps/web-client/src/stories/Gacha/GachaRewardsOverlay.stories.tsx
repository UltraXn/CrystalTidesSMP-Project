import type { Meta, StoryObj } from '@storybook/react';
import { GachaRewardsOverlay } from '../../pages/Gacha/GachaRewardsOverlay';
import { DISPLAY_GACHA_TIERS } from '../../pages/Gacha/gachaDisplayUtils';
import { generateMockRollResults } from '../../pages/Gacha/gachaGameUtils';

const meta: Meta<typeof GachaRewardsOverlay> = {
  title: 'Pages/Gacha/GachaRewardsOverlay',
  component: GachaRewardsOverlay,
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof GachaRewardsOverlay>;

const onClose = () => console.log('Close');

export const SinglePrize: Story = {
  args: { rewards: generateMockRollResults(DISPLAY_GACHA_TIERS[2], 1), onClose },
};
export const TenSpins: Story = {
  args: { rewards: generateMockRollResults(DISPLAY_GACHA_TIERS[2], 10), onClose },
};
