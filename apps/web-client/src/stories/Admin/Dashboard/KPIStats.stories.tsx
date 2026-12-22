import type { Meta, StoryObj } from '@storybook/react';
import KPIStats from '../../../components/Admin/Dashboard/KPIStats';

const meta: Meta<typeof KPIStats> = {
  title: 'AdminDashboard/KPIStats',
  component: KPIStats,
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof KPIStats>;

export const ServerOnlineHealthy: Story = {
  args: {
    server: { state: 'ready', value: { online: true } },
    players: { state: 'ready', value: { online: 142, max: 200 } },
    tickets: { state: 'ready', value: { open: 5, urgent: 2 } },
    donations: {
      state: 'ready',
      value: { currentMonth: '1245.00', percentChange: 12.5, count: 40 },
    },
  },
};

export const ServerOffline: Story = {
  args: {
    server: { state: 'ready', value: { online: false } },
    players: { state: 'unavailable' },
    tickets: { state: 'ready', value: { open: 18, urgent: 8 } },
    donations: {
      state: 'ready',
      value: { currentMonth: '890.50', percentChange: -5.2, count: 40 },
    },
  },
};
