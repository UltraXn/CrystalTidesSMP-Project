import type { ComponentType } from 'react';
import type { Permission } from '@crystaltides/shared';
import {
  BarChart3,
  Book,
  Briefcase,
  Calendar,
  CircleDollarSign,
  Gamepad2,
  Gift,
  IdCard,
  Lightbulb,
  List,
  MapPin,
  Newspaper,
  PieChart,
  Settings,
  Ticket,
  Users,
  type LucideIcon,
} from 'lucide-react';
import AdminDocs from './AdminDocs';
import AdminNews from './AdminNews';
import AuditLog from './AuditLog';
import LocationsManager from './Config/LocationsManager';
import DashboardOverview from './DashboardOverview';
import DonationsManager from './DonationsManager';
import EventsManager from './EventsManager';
import GamificationManager from './GamificationManager';
import PollsManager from './PollsManager';
import RoadmapAdminManager from './RoadmapAdminManager';
import SiteConfig from './SiteConfig';
import StaffCardsManager from './StaffCardsManager';
import StaffWorkspace from './StaffHub/StaffWorkspace';
import SuggestionsManager from './SuggestionsManager';
import TicketsManager from './TicketsManager';
import UsersManager from './UsersManager';
import WikiManager from './WikiManager';

export const ADMIN_TAB_GROUPS = [
  { id: 'general', labelKey: 'admin.sidebar.general' },
  { id: 'community', labelKey: 'admin.sidebar.community' },
  { id: 'staff', labelKey: 'admin.sidebar.staff_management' },
] as const;

export interface AdminTab {
  id: string;
  group: (typeof ADMIN_TAB_GROUPS)[number]['id'];
  /** The one its requests need. The server checks each of them anyway. */
  permission: Permission;
  labelKey: string;
  headerKey: string;
  icon: LucideIcon;
  iconColor?: string;
  /** Also in the bar at the bottom of small screens. */
  inMobileBar?: boolean;
  /** What it renders, or the page it leads to. */
  content: { component: ComponentType } | { path: string };
}

type TabDetails = Omit<AdminTab, 'id' | 'group' | 'permission' | 'labelKey' | 'headerKey'>;

const tab = (
  id: string,
  group: AdminTab['group'],
  permission: Permission,
  details: TabDetails,
): AdminTab => ({
  id,
  group,
  permission,
  labelKey: `admin.tabs.${id === 'overview' ? 'general' : id}`,
  headerKey: `admin.headers.${id}`,
  ...details,
});

/** News, events, polls, wiki and places: what the site publishes. */
const PUBLISH: Permission = 'news.manage';

/** Every section of the panel, in order. The sidebar, the mobile bar and the content use it. */
export const ADMIN_TABS: readonly AdminTab[] = [
  tab('overview', 'general', 'panel.access', {
    icon: PieChart,
    inMobileBar: true,
    content: { component: DashboardOverview },
  }),
  tab('settings', 'general', 'settings.write', {
    icon: Settings,
    inMobileBar: true,
    content: { component: SiteConfig },
  }),
  tab('logs', 'general', 'audit.read', { icon: List, content: { component: AuditLog } }),
  tab('docs', 'general', 'panel.access', { icon: Book, content: { component: AdminDocs } }),
  tab('users', 'community', 'users.read', { icon: Users, content: { component: UsersManager } }),
  tab('donations', 'community', 'donations.manage', {
    icon: CircleDollarSign,
    content: { component: DonationsManager },
  }),
  tab('news', 'community', PUBLISH, { icon: Newspaper, content: { component: AdminNews } }),
  tab('events', 'community', PUBLISH, {
    icon: Calendar,
    content: { component: EventsManager },
  }),
  tab('gamification', 'community', 'settings.write', {
    icon: Gamepad2,
    content: { component: GamificationManager },
  }),
  tab('roadmap', 'community', 'rewards.manage', {
    icon: Gift,
    iconColor: '#2DD4BF',
    content: { component: RoadmapAdminManager },
  }),
  tab('suggestions', 'community', 'moderation.manage', {
    icon: Lightbulb,
    content: { component: SuggestionsManager },
  }),
  tab('polls', 'community', PUBLISH, {
    icon: BarChart3,
    content: { component: PollsManager },
  }),
  tab('wiki', 'community', PUBLISH, { icon: Book, content: { component: WikiManager } }),
  tab('locations', 'community', PUBLISH, {
    icon: MapPin,
    content: { component: LocationsManager },
  }),
  tab('gacha_dev', 'community', 'rewards.manage', {
    icon: Gift,
    iconColor: '#ff8000',
    content: { path: '/gacha' },
  }),
  tab('staff_hub', 'staff', 'panel.access', {
    icon: Briefcase,
    inMobileBar: true,
    content: { component: StaffWorkspace },
  }),
  tab('team', 'staff', 'settings.write', {
    icon: IdCard,
    content: { component: StaffCardsManager },
  }),
  tab('tickets', 'staff', 'tickets.manage', {
    icon: Ticket,
    content: { component: TicketsManager },
  }),
];

export const getAllowedTabs = (permissions: readonly Permission[]): AdminTab[] =>
  ADMIN_TABS.filter(({ permission }) => permissions.includes(permission));
