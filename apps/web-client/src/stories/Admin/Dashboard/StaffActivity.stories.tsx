import type { Meta, StoryObj } from '@storybook/react';
import StaffActivity from '../../../components/Admin/Dashboard/StaffActivity';

const meta: Meta<typeof StaffActivity> = {
  title: 'Admin/Dashboard/StaffActivity',
  component: StaffActivity,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Online: Story = {
  args: {
    serverOnline: true,
    staff: {
      state: 'ready',
      value: [
        {
          username: 'UltraXn',
          avatar: '/images/ui/logo.webp',
          role: 'admin',
          login_time: null,
          mc_status: 'online',
          discord_status: 'online',
        },
      ],
    },
  },
};
export const Offline: Story = { args: { serverOnline: false, staff: { state: 'ready', value: [] } } };
