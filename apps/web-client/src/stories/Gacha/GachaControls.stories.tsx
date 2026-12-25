import type { Meta, StoryObj } from '@storybook/react';
import { GachaControls } from '../../pages/Gacha/GachaControls';

const meta: Meta<typeof GachaControls> = {
  title: 'Pages/Gacha/GachaControls',
  component: GachaControls,
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof GachaControls>;

const args = {
  cost: 100,
  balance: 3500,
  isOpening: false,
  canSkip: false,
  isBlocked: false,
  hasFreeRoll: false,
  onSpin: (qty: number) => console.log('Spin:', qty),
  onSkip: () => console.log('Skip'),
};

export const Ready: Story = { args };
export const FreeRoll: Story = { args: { ...args, balance: 50, hasFreeRoll: true } };
export const Spinning: Story = { args: { ...args, isOpening: true, canSkip: true } };
export const Blocked: Story = {
  args: { ...args, isBlocked: true, notice: 'Esta máquina solo se abre durante los eventos.' },
};
