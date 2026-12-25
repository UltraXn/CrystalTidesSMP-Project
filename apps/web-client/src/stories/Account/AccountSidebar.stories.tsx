import { fn } from 'storybook/test';
import type { Meta, StoryObj } from '@storybook/react';
import AccountSidebar from '../../components/Account/AccountSidebar';

const meta: Meta<typeof AccountSidebar> = {
  title: 'Account/AccountSidebar',
  component: AccountSidebar,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

const account = (name: string) => ({
  user: {
    id: name,
    aud: 'authenticated',
    app_metadata: {},
    user_metadata: { username: name },
    created_at: '2026-01-01T00:00:00Z',
  },
  mcUsername: name,
  isLinked: true,
  setActiveTab: fn(),
});

export const ProfileTabActive: Story = {
  args: { ...account('KilluBysmali'), activeTab: 'profile' },
};
export const SecurityTabActive: Story = { args: { ...account('UltraXn'), activeTab: 'security' } };
