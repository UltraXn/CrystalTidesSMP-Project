import type { Meta, StoryObj } from '@storybook/react';
import ResourceUsage from '../../../components/Admin/Dashboard/ResourceUsage';

const meta: Meta<typeof ResourceUsage> = {
  title: 'AdminDashboard/ResourceUsage',
  component: ResourceUsage,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof ResourceUsage>;

export const HealthyServerResources: Story = {
  args: {
    cpu: { state: 'ready', value: 35 },
    memory: { state: 'ready', value: { current: 12697, limit: 32768 } },
  },
};

export const HighLoadServer: Story = {
  args: {
    cpu: { state: 'ready', value: 92 },
    memory: { state: 'ready', value: { current: 29491, limit: 32768 } },
  },
};
