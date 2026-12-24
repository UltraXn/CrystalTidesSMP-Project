import type { Meta, StoryObj } from '@storybook/react';
import { LazyMotion, domAnimation } from 'framer-motion';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import NotificationCenter from '../../components/UI/NotificationCenter';
import type { AppNotification } from '../../services/notificationService';

const USER_ID = 'story-user';

const NOTIFICATIONS: AppNotification[] = [
  {
    id: 1,
    type: 'ticket_reply',
    data: { ticket_id: 7, title: 'No puedo entrar al servidor' },
    read_at: null,
    created_at: '2026-12-23T12:00:00Z',
  },
  {
    id: 2,
    type: 'news',
    data: { news_id: 3, title: 'Parche navideño', title_en: 'Christmas patch' },
    read_at: '2026-12-22T12:00:00Z',
    created_at: '2026-12-21T12:00:00Z',
  },
];

const createClient = (notifications: AppNotification[]) => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(['notifications', USER_ID], notifications);
  return client;
};

const withNotifications = (client: QueryClient) => (StoryComponent: React.ComponentType) => (
  <QueryClientProvider client={client}>
    <LazyMotion features={domAnimation}>
      <div className="flex h-96 w-[28rem] justify-end p-8">
        <StoryComponent />
      </div>
    </LazyMotion>
  </QueryClientProvider>
);

const meta: Meta<typeof NotificationCenter> = {
  title: 'UI/NotificationCenter',
  component: NotificationCenter,
  args: { userId: USER_ID, initialOpen: true },
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
};

export default meta;
type Story = StoryObj<typeof NotificationCenter>;

export const WithNotifications: Story = {
  decorators: [withNotifications(createClient(NOTIFICATIONS))],
};

export const Empty: Story = {
  decorators: [withNotifications(createClient([]))],
};
