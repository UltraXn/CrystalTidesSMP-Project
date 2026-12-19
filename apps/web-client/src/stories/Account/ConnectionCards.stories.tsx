import { fn } from 'storybook/test';
import type { Meta, StoryObj } from '@storybook/react';
import ConnectionCards from '../../components/Account/ConnectionCards';

const meta: Meta<typeof ConnectionCards> = {
  title: 'Account/ConnectionCards',
  component: ConnectionCards,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof meta>;

const linked = {
  isLinked: true,
  statsDataUsername: undefined,
  linkCode: null,
  linkLoading: false,
  onGenerateCode: fn(),
  onLinkProvider: fn(),
  onUnlinkProvider: fn(),
  onUnlinkMinecraft: fn(),
  onUnlinkDiscord: fn(),
};
export const AllConnected: Story = {
  args: {
    ...linked,
    isDiscordLinked: true,
    discordMetadataName: 'Killu#1337',
    mcUsername: 'KilluBysmali',
  },
};
export const MinecraftOnlyConnected: Story = {
  args: { ...linked, isDiscordLinked: false, mcUsername: 'Steve' },
};
