import type { Meta, StoryObj } from '@storybook/react';
import { GachaHistoryDrawer } from '../../pages/Gacha/GachaHistory';
import { DISPLAY_GACHA_TIERS } from '../../pages/Gacha/gachaDisplayUtils';
import { createMockHistorySeed } from '../../pages/Gacha/gachaGameUtils';

const meta: Meta<typeof GachaHistoryDrawer> = {
  title: 'Pages/Gacha/GachaHistory',
  component: GachaHistoryDrawer,
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof GachaHistoryDrawer>;

const drawer = { isOpen: true, onToggle: () => console.log('Toggle') };

export const WithEntries: Story = {
  args: {
    history: createMockHistorySeed(DISPLAY_GACHA_TIERS[2].rewards),
    loading: false,
    ...drawer,
  },
};
export const Empty: Story = { args: { history: [], loading: false, ...drawer } };
export const Loading: Story = { args: { history: [], loading: true, ...drawer } };
