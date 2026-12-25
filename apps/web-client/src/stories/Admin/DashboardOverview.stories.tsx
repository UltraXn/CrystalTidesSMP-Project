import type { Meta, StoryObj } from '@storybook/react';
import { DashboardView } from '../../components/Admin/DashboardOverview';

/** Simulated readings: the panel itself has no way to receive them. */
const meta: Meta<typeof DashboardView> = {
  title: 'Admin/DashboardOverview',
  component: DashboardView,
  parameters: {
    layout: 'centered',
  },
  args: { onRetry: () => {} },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof DashboardView>;

export const Default: Story = {
  args: {
    server: { state: 'ready', value: { online: true } },
    players: { state: 'ready', value: { online: 42, max: 100 } },
    tickets: { state: 'ready', value: { open: 3, urgent: 1 } },
    donations: {
      state: 'ready',
      value: { currentMonth: '145.00', percentChange: 12.5, count: 9 },
    },
    cpu: { state: 'ready', value: 14.5 },
    memory: { state: 'ready', value: { current: 8192, limit: 24576 } },
    staff: {
      state: 'ready',
      value: [
        {
          username: 'NeroFerno',
          avatar: 'https://mc-heads.net/avatar/NeroFerno/64',
          role: 'admin',
          login_time: Date.now(),
          mc_status: 'online',
          discord_status: 'online',
        },
      ],
    },
  },
};

/** Nothing measures the resources or the presence of the staff. */
export const WithoutSources: Story = {
  args: {
    ...Default.args,
    cpu: { state: 'unavailable' },
    memory: { state: 'unavailable' },
    staff: { state: 'unavailable' },
  },
};

/** The probe gets no answer: there is no player count, and everything else reads zero. */
export const ServerOffline: Story = {
  args: {
    server: { state: 'ready', value: { online: false } },
    players: { state: 'unavailable' },
    tickets: { state: 'ready', value: { open: 0, urgent: 0 } },
    donations: {
      state: 'ready',
      value: { currentMonth: '0.00', percentChange: null, count: 0 },
    },
    cpu: { state: 'ready', value: 0 },
    memory: { state: 'ready', value: { current: 0, limit: 24576 } },
    staff: { state: 'ready', value: [] },
  },
};

export const LoadFailed: Story = {
  args: {
    server: { state: 'error' },
    players: { state: 'error' },
    tickets: { state: 'error' },
    donations: { state: 'error' },
    cpu: { state: 'error' },
    memory: { state: 'error' },
    staff: { state: 'error' },
  },
};
