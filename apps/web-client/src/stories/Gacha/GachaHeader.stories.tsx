import type { Meta, StoryObj } from '@storybook/react';
import { GachaHeader } from '../../pages/Gacha/GachaHeader';

const meta: Meta<typeof GachaHeader> = {
  title: 'Pages/Gacha/GachaHeader',
  component: GachaHeader,
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof GachaHeader>;

const onOpenHistory = () => console.log('History');

export const WithBalance: Story = { args: { balance: 12500, onOpenHistory } };
export const Empty: Story = { args: { balance: 0, onOpenHistory } };
