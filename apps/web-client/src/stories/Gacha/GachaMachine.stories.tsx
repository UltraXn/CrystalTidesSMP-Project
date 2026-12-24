import type { Meta, StoryObj } from '@storybook/react';
import { GachaMachine } from '../../pages/Gacha/GachaMachine';
import { createRef } from 'react';
import { DISPLAY_GACHA_TIERS } from '../../pages/Gacha/gachaDisplayUtils';
import { generateReelsForTier } from '../../pages/Gacha/gachaGameUtils';

const meta: Meta<typeof GachaMachine> = {
  title: 'Pages/Gacha/GachaMachine',
  component: GachaMachine,
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof GachaMachine>;

export const Stopped: Story = {
  args: {
    reelItemsSet: generateReelsForTier(DISPLAY_GACHA_TIERS[2]),
    reelRefs: [
      createRef<HTMLDivElement>(),
      createRef<HTMLDivElement>(),
      createRef<HTMLDivElement>(),
    ],
    machineName: 'Oro',
  },
};
