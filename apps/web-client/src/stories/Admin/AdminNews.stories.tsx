import type { Meta, StoryObj } from '@storybook/react';
import AdminNews from '../../components/Admin/AdminNews';

const meta: Meta<typeof AdminNews> = {
  title: 'Admin/News/AdminNews',
  component: AdminNews,
  parameters: {
    layout: 'padded',
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof AdminNews>;

export const AuthenticatedAdminNewsManager: Story = {};
