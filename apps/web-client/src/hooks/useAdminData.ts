import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import {
  adminUserListResponseSchema,
  donationStatsSchema,
  serverResourcesResponseSchema,
  ticketStatsResponseSchema,
  updateSettingResponseSchema,
  updateUserRoleResponseSchema,
  verify2FAResponseSchema,
  type AdminUser,
  type ServerResources,
} from '@crystaltides/shared';
import { useAuth } from '../context/AuthContext';
import { apiRequest, requestJson } from '../services/apiClient';
import { readApiError } from '../services/apiError';
import { ADMIN_QUERY_META } from '../services/queryClient';
import { fetchStaffPresence } from '../services/staffPresence';
import { API_URL } from '../utils/apiConfig';
import { UserDefinition } from '../components/Admin/Users/types';

const HTTP_METHODS = {
  POST: 'POST',
  PUT: 'PUT',
  PATCH: 'PATCH',
  DELETE: 'DELETE',
} as const;

const QUERY_KEYS = {
  ADMIN: 'admin',
  SETTINGS: 'settings',
  USERS: 'users',
  TICKETS: 'tickets',
  STATS: 'stats',
  SUGGESTIONS: 'suggestions',
  POLLS: 'polls',
  ACTIVE: 'active',
  HISTORY: 'history',
  TRANSLATIONS: 'translations',
  NEWS: 'news',
  WIKI: 'wiki',
  DONATIONS: 'donations',
  EVENTS: 'events',
  STAFF_ONLINE: 'staff-online',
  AUDIT_LOGS: 'audit-logs',
  SERVER: 'server',
  RESOURCES: 'resources',
  STATUS: 'status',
  LIVE: 'live',
  RULES: 'rules',
  POLICIES: 'policies',
  POLICY: 'policy',
} as const;

const TIME_CONSTANTS = {
  TEN_SECONDS: 10000,
  THIRTY_SECONDS: 30000,
  ONE_MINUTE: 60000,
  FIVE_MINUTES: 1000 * 60 * 5,
  TEN_MINUTES: 1000 * 60 * 10,
  ONE_HOUR: 1000 * 60 * 60,
  ONE_DAY: 1000 * 60 * 60 * 24,
} as const;

// --- Helper Functions ---
/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Options of a query that sends the session. The user id closes the key, so nobody reads
 * what another account loaded, and invalidating by prefix still works.
 */
const useAdminQueryScope = () => {
  const userId = useAuth()?.user?.id;
  return {
    scopedKey: (...parts: readonly unknown[]) => [QUERY_KEYS.ADMIN, ...parts, userId],
    scope: { enabled: Boolean(userId), meta: ADMIN_QUERY_META },
    /** Whether a query belongs to this user, to reuse its data as a placeholder. */
    isOwnQuery: (query?: { queryKey: readonly unknown[] }) => query?.queryKey.at(-1) === userId,
  };
};

/** Reads an admin operation that has no contract yet. */
const getAdminJson = <T = any>(path: string, fallbackMessage: string, signal: AbortSignal) =>
  requestJson(path, { auth: 'admin', signal }, fallbackMessage) as Promise<T>;

const sendJsonAuthRequest = async <T>(
  path: string,
  method: (typeof HTTP_METHODS)[keyof typeof HTTP_METHODS],
  bodyPayload: unknown,
  fallbackErrorMessage: string,
): Promise<T> =>
  (await requestJson(
    path,
    { auth: 'admin', method, body: JSON.stringify(bodyPayload) },
    fallbackErrorMessage,
  )) as T;

const executeDeleteRequest = async (
  path: string,
  fallbackErrorMessage: string,
): Promise<boolean> => {
  await requestJson(path, { auth: 'admin', method: HTTP_METHODS.DELETE }, fallbackErrorMessage);
  return true;
};
const unwrapDataField = <T = any>(payload: any): T => {
  if (payload && typeof payload === 'object' && 'success' in payload && 'data' in payload) {
    const withSuccess = payload as { success: boolean; data: any };
    return (withSuccess.success ? withSuccess.data : payload) as T;
  }
  return payload as T;
};

const unwrapArrayField = <T = any>(payload: unknown): T[] => {
  if (Array.isArray(payload)) {
    return payload as T[];
  }
  if (payload && typeof payload === 'object' && 'data' in payload) {
    const withData = payload as { data: unknown };
    if (Array.isArray(withData.data)) {
      return withData.data as T[];
    }
  }
  return [];
};

const parseJsonArray = <T = any>(val: unknown): T[] => {
  if (!val) {
    return [];
  }
  if (Array.isArray(val)) {
    return val as T[];
  }
  if (typeof val !== 'string') {
    return [];
  }
  try {
    const parsed = JSON.parse(val);
    return (Array.isArray(parsed) ? parsed : []) as T[];
  } catch {
    return [];
  }
};

// --- Auth ---

export const useVerifyAdmin2FA = () => {
  return useMutation({
    mutationFn: async (code: string) => {
      const { data } = await apiRequest('/auth/2fa/verify', verify2FAResponseSchema, {
        auth: 'session',
        method: HTTP_METHODS.POST,
        body: JSON.stringify({ token: code }),
      });
      return data;
    },
  });
};

// --- Settings ---

export interface SiteSettings {
  theme: string;
  maintenance_mode: string;
  broadcast_config: string | { message: string; type: 'info' | 'alert' | 'error'; active: boolean };
  hero_slides: string | unknown[];
  recruitment_status?: string;
  recruitment_link?: string;
  server_rules?: string | unknown[];
  medal_definitions?: string | unknown[];
  achievement_definitions?: string | unknown[];
  donors_list?: string | unknown[];
  staff_cards?: string | unknown[];
  [key: string]: unknown;
}

export const useSiteSettings = () => {
  return useQuery<SiteSettings>({
    queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.SETTINGS],
    queryFn: async () => {
      const res = await fetch(`${API_URL}/settings`);
      if (!res.ok) {
        throw await readApiError(res, 'Failed to fetch settings');
      }
      return (await res.json()) as SiteSettings;
    },
    staleTime: TIME_CONSTANTS.TEN_MINUTES,
  });
};

export const useAdminSettings = () => {
  const query = useSiteSettings();

  const parsedData = useMemo(() => {
    if (!query.data) {
      return { medals: [], achievements: [], donors: [], staff: [] };
    }

    return {
      medals: parseJsonArray(query.data.medal_definitions),
      achievements: parseJsonArray(query.data.achievement_definitions),
      donors: parseJsonArray(query.data.donors_list),
      staff: parseJsonArray(query.data.staff_cards),
    };
  }, [query.data]);

  return { ...query, data: parsedData };
};

export const useUpdateSiteSetting = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      key,
      value,
    }: {
      key: string;
      value: unknown;
      /** Ignored: the server signs the change with the session. */
      username?: string;
      userId?: string;
    }) => {
      return apiRequest(`/settings/${encodeURIComponent(key)}`, updateSettingResponseSchema, {
        auth: 'admin',
        method: HTTP_METHODS.PUT,
        body: JSON.stringify({ value: String(value) }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.SETTINGS] });
    },
  });
};

// --- Users Management ---

const toUserDefinition = (user: AdminUser): UserDefinition => ({
  ...user,
  email: user.email ?? '',
  medals: user.medals as number[],
});

export const useUsers = (search = '') => {
  const { scopedKey, scope } = useAdminQueryScope();
  return useQuery<UserDefinition[]>({
    ...scope,
    queryKey: scopedKey(QUERY_KEYS.USERS, search),
    queryFn: async ({ signal }) => {
      const { data } = await apiRequest(
        `/users?search=${encodeURIComponent(search)}`,
        adminUserListResponseSchema,
        { auth: 'admin', signal },
      );
      return data.map(toUserDefinition);
    },
    staleTime: TIME_CONSTANTS.FIVE_MINUTES,
  });
};

export const useUpdateUserRole = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: string }) => {
      return apiRequest(`/users/${userId}/role`, updateUserRoleResponseSchema, {
        auth: 'admin',
        method: HTTP_METHODS.PATCH,
        body: JSON.stringify({ role }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.USERS] });
    },
  });
};

export const useUpdateUserMetadata = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      userId,
      type,
      values,
    }: {
      userId: string;
      type: 'medals' | 'achievements';
      values: (string | number)[];
    }) => {
      const payload = type === 'medals' ? { medals: values } : { achievements: values };
      return sendJsonAuthRequest(
        `/users/${userId}/metadata`,
        HTTP_METHODS.PATCH,
        { metadata: payload },
        'Failed to update user metadata',
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.USERS] });
    },
  });
};

// --- Tickets Management ---

export interface Ticket {
  id: number;
  user_id: string;
  subject: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'open' | 'pending' | 'resolved' | 'closed';
  created_at: string;
  profiles?: {
    username: string;
    avatar_url: string;
  };
}

export const useAdminTickets = () => {
  const { scopedKey, scope } = useAdminQueryScope();
  return useQuery<Ticket[]>({
    ...scope,
    queryKey: scopedKey(QUERY_KEYS.TICKETS),
    queryFn: async ({ signal }) => {
      const data = await getAdminJson(`/tickets`, 'Failed to fetch tickets', signal);
      return unwrapArrayField<Ticket>(data);
    },
  });
};

export const useTicketStats = () => {
  const { scopedKey, scope } = useAdminQueryScope();
  return useQuery({
    ...scope,
    queryKey: scopedKey(QUERY_KEYS.TICKETS, QUERY_KEYS.STATS),
    queryFn: async ({ signal }) => {
      const { data } = await apiRequest('/tickets/stats', ticketStatsResponseSchema, {
        auth: 'admin',
        signal,
      });
      return data;
    },
    refetchInterval: TIME_CONSTANTS.THIRTY_SECONDS,
  });
};

export const useDeleteTicket = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => executeDeleteRequest(`/tickets/${id}`, 'Failed to delete ticket'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.TICKETS] });
    },
  });
};

// --- Suggestions Management ---

export interface Suggestion {
  id: number;
  type: string;
  nickname: string;
  message: string;
  created_at: string;
  status: 'pending' | 'approved' | 'rejected' | 'implemented';
  votes?: number;
}

export const useAdminSuggestions = () => {
  return useQuery<Suggestion[]>({
    queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.SUGGESTIONS],
    queryFn: async () => {
      const res = await fetch(`${API_URL}/suggestions`);
      if (!res.ok) {
        throw await readApiError(res, 'Failed to fetch suggestions');
      }
      return (await res.json()) as Suggestion[];
    },
    staleTime: TIME_CONSTANTS.FIVE_MINUTES,
  });
};

export const useUpdateSuggestionStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      return sendJsonAuthRequest(
        `/suggestions/${id}/status`,
        HTTP_METHODS.PATCH,
        { status },
        'Failed to update status',
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.SUGGESTIONS] });
    },
  });
};

export const useDeleteSuggestion = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      executeDeleteRequest(`/suggestions/${id}`, 'Failed to delete suggestion'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.SUGGESTIONS] });
    },
  });
};

// --- Polls Management ---

export interface PollPayload {
  title: string;
  title_en?: string;
  question: string;
  question_en?: string;
  options: { label: string; label_en?: string }[];
  closes_at: string;
}

export const useAdminActivePoll = () => {
  return useQuery({
    queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.POLLS, QUERY_KEYS.ACTIVE],
    queryFn: async () => {
      const res = await fetch(`${API_URL}/polls/active`);
      if (!res.ok) {
        throw await readApiError(res, 'Failed to fetch active poll');
      }
      const data = await res.json();
      return unwrapDataField(data);
    },
    staleTime: TIME_CONSTANTS.ONE_MINUTE,
  });
};

export const useAdminPolls = (page: number, limit: number = 10) => {
  return useQuery({
    queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.POLLS, QUERY_KEYS.HISTORY, page, limit],
    queryFn: async () => {
      const res = await fetch(`${API_URL}/polls?page=${page}&limit=${limit}`);
      if (!res.ok) {
        throw await readApiError(res, 'Failed to fetch polls history');
      }
      const data = await res.json();
      const payload = unwrapDataField<{ data?: any[]; totalPages?: number }>(data);
      return {
        data: Array.isArray(payload.data) ? payload.data : [],
        totalPages: payload.totalPages ?? 1,
      };
    },
    placeholderData: (previousData) => previousData,
  });
};

export const useCreatePoll = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: PollPayload) => {
      return sendJsonAuthRequest(
        `/polls/create`,
        HTTP_METHODS.POST,
        payload,
        'Failed to create poll',
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.POLLS] });
    },
  });
};

export const useUpdatePoll = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: PollPayload }) => {
      return sendJsonAuthRequest(
        `/polls/update/${id}`,
        HTTP_METHODS.PUT,
        payload,
        'Failed to update poll',
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.POLLS] });
    },
  });
};

export const useClosePoll = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      await requestJson(
        `/polls/close/${id}`,
        { auth: 'admin', method: HTTP_METHODS.POST },
        'Failed to close poll',
      );
      return true;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.POLLS] });
    },
  });
};

export const useDeletePoll = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => executeDeleteRequest(`/polls/${id}`, 'Failed to delete poll'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.POLLS] });
    },
  });
};

export const useTranslateText = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ text, targetLang = 'en' }: { text: string; targetLang?: string }) => {
      const data = await sendJsonAuthRequest<{ translatedText?: string }>(
        `/translation`,
        HTTP_METHODS.POST,
        { text, targetLang },
        'Translation failed',
      );
      return data.translatedText ?? '';
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.TRANSLATIONS] });
    },
  });
};

// --- News Management ---

export interface NewsPayload {
  title: string;
  title_en?: string;
  content: string;
  content_en?: string;
  category: string;
  status?: 'Published' | 'Draft';
  id?: number;
  image?: string;
  image_url?: string;
  author?: string;
  author_id?: string;
  username?: string;
  user_id?: string;
}

export const useAdminNews = () => {
  return useQuery({
    queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.NEWS],
    queryFn: async () => {
      const res = await fetch(`${API_URL}/news`);
      if (!res.ok) {
        throw await readApiError(res, 'Failed to fetch news');
      }
      return await res.json();
    },
  });
};

export const useCreateNews = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: NewsPayload) => {
      return sendJsonAuthRequest(`/news`, HTTP_METHODS.POST, payload, 'Failed to create news');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.NEWS] });
    },
  });
};

export const useUpdateNews = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string | number; payload: NewsPayload }) => {
      return sendJsonAuthRequest(`/news/${id}`, HTTP_METHODS.PUT, payload, 'Failed to update news');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.NEWS] });
    },
  });
};

export const useDeleteNews = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) =>
      executeDeleteRequest(`/news/${id}`, 'Failed to delete news'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.NEWS] });
    },
  });
};

// --- Wiki Management ---

export interface WikiPayload {
  title: string;
  title_en?: string;
  content: string;
  content_en?: string;
  description: string;
  description_en?: string;
  category: string;
  slug: string;
  icon?: string;
}

export const useWikiArticles = () => {
  return useQuery({
    queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.WIKI],
    queryFn: async () => {
      const res = await fetch(`${API_URL}/wiki`);
      if (!res.ok) {
        throw await readApiError(res, 'Failed to fetch wiki articles');
      }
      const json = await res.json();
      return unwrapArrayField(json);
    },
  });
};

export const useCreateWikiArticle = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: WikiPayload) => {
      return sendJsonAuthRequest(
        `/wiki`,
        HTTP_METHODS.POST,
        payload,
        'Failed to create wiki article',
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.WIKI] });
    },
  });
};

export const useUpdateWikiArticle = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string | number; payload: WikiPayload }) => {
      return sendJsonAuthRequest(
        `/wiki/${id}`,
        HTTP_METHODS.PUT,
        payload,
        'Failed to update wiki article',
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.WIKI] });
    },
  });
};

export const useDeleteWikiArticle = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) =>
      executeDeleteRequest(`/wiki/${id}`, 'Failed to delete wiki article'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.WIKI] });
    },
  });
};

// --- Donations Management ---

export interface DonationPayload {
  is_public: boolean;
  donor_name: string;
  amount: number;
  currency: string;
  message?: string;
  source: string;
  status: string;
}

export const useAdminDonations = (page: number, limit: number, search: string) => {
  const { scopedKey, scope, isOwnQuery } = useAdminQueryScope();
  return useQuery({
    ...scope,
    queryKey: scopedKey(QUERY_KEYS.DONATIONS, page, limit, search),
    queryFn: async ({ signal }) => {
      return await getAdminJson(
        `/donations?page=${page}&limit=${limit}&search=${encodeURIComponent(search)}`,
        'Donations fetch failed',
        signal,
      );
    },
    placeholderData: (previousData, previousQuery) =>
      isOwnQuery(previousQuery) ? previousData : undefined,
  });
};

export const useCreateDonation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: DonationPayload) => {
      return sendJsonAuthRequest(
        `/donations`,
        HTTP_METHODS.POST,
        payload,
        'Donation creation failed',
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.DONATIONS] });
    },
  });
};

export const useUpdateDonation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string | number; payload: DonationPayload }) => {
      return sendJsonAuthRequest(
        `/donations/${id}`,
        HTTP_METHODS.PUT,
        payload,
        'Donation update failed',
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.DONATIONS] });
    },
  });
};

export const useDeleteDonation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) =>
      executeDeleteRequest(`/donations/${id}`, 'Donation deletion failed'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.DONATIONS] });
    },
  });
};

export const useDonationStats = ({ enabled }: { enabled: boolean }) => {
  const { scopedKey, scope } = useAdminQueryScope();
  return useQuery({
    ...scope,
    enabled: scope.enabled && enabled,
    queryKey: scopedKey(QUERY_KEYS.DONATIONS, QUERY_KEYS.STATS),
    queryFn: ({ signal }) =>
      apiRequest('/donations/stats', donationStatsSchema, { auth: 'admin', signal }),
    refetchInterval: TIME_CONSTANTS.ONE_MINUTE,
  });
};

// --- Events Management ---

export interface EventPayload {
  title: string;
  title_en?: string;
  description: string;
  description_en?: string;
  type: string;
  status: string;
  image_url?: string;
  event_date?: string;
}

export const useAdminEvents = () => {
  const { scopedKey, scope } = useAdminQueryScope();
  return useQuery({
    ...scope,
    queryKey: scopedKey(QUERY_KEYS.EVENTS),
    queryFn: async ({ signal }) => {
      return await getAdminJson(`/events`, 'Events fetch failed', signal);
    },
  });
};

export const useCreateEvent = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: EventPayload) => {
      return sendJsonAuthRequest(`/events`, HTTP_METHODS.POST, payload, 'Event creation failed');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.EVENTS] });
    },
  });
};

export const useUpdateEvent = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string | number; payload: EventPayload }) => {
      return sendJsonAuthRequest(`/events/${id}`, HTTP_METHODS.PUT, payload, 'Event update failed');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.EVENTS] });
    },
  });
};

export const useDeleteEvent = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) =>
      executeDeleteRequest(`/events/${id}`, 'Event deletion failed'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.EVENTS] });
    },
  });
};

export const useStaffOnlineStatus = () => {
  return useQuery({
    queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.STAFF_ONLINE],
    queryFn: ({ signal }) => fetchStaffPresence(signal),
    refetchInterval: TIME_CONSTANTS.ONE_MINUTE,
  });
};

export const useAuditLogs = (page: number, limit: number, search: string, source: string) => {
  const { scopedKey, scope } = useAdminQueryScope();
  return useQuery({
    ...scope,
    queryKey: scopedKey(QUERY_KEYS.AUDIT_LOGS, page, limit, search, source),
    queryFn: async ({ signal }) => {
      const queryParams = `page=${page}&limit=${limit}&search=${encodeURIComponent(search)}&source=${encodeURIComponent(source)}`;
      return await getAdminJson(`/logs?${queryParams}`, 'Failed to fetch audit logs', signal);
    },
  });
};

// --- Dashboard & Server Stats ---

const serverResourcesBodySchema = z.union([
  serverResourcesResponseSchema.transform(({ data }) => data),
  // An API from before the contract always says "offline" and zeros, which measures nothing.
  z
    .object({ status: z.literal('offline'), cpu: z.literal(0) })
    .transform((): ServerResources => ({ cpu: null, memory: null })),
]);

/** What the panel reads of the probe. */
const liveStatusSchema = z.object({
  online: z.boolean(),
  players: z.object({ online: z.number(), max: z.number() }),
});

export const useServerResources = () => {
  const { scopedKey, scope } = useAdminQueryScope();
  return useQuery({
    ...scope,
    queryKey: scopedKey(QUERY_KEYS.SERVER, QUERY_KEYS.RESOURCES),
    queryFn: ({ signal }) =>
      apiRequest('/server/resources', serverResourcesBodySchema, { auth: 'admin', signal }),
    refetchInterval: TIME_CONSTANTS.TEN_SECONDS,
  });
};

export const useServerLiveStatus = () => {
  return useQuery({
    queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.SERVER, QUERY_KEYS.STATUS, QUERY_KEYS.LIVE],
    queryFn: ({ signal }) =>
      apiRequest('/server/status/live', liveStatusSchema, { auth: 'public', signal }),
    refetchInterval: TIME_CONSTANTS.TEN_SECONDS,
  });
};

// --- Rules Management ---

export interface Rule {
  id: number;
  category: string;
  title: string;
  title_en?: string;
  content: string;
  content_en?: string;
  color?: string;
  sort_order: number;
}

export const useRules = () => {
  return useQuery({
    queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.RULES],
    queryFn: async () => {
      const res = await fetch(`${API_URL}/rules`);
      if (!res.ok) {
        throw await readApiError(res, 'Failed to fetch rules');
      }
      const data = await res.json();
      return unwrapDataField(data);
    },
    staleTime: TIME_CONSTANTS.ONE_HOUR,
  });
};

export const useCreateRule = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Omit<Rule, 'id'>) => {
      const data = await sendJsonAuthRequest<{ data: Rule }>(
        `/rules`,
        HTTP_METHODS.POST,
        payload,
        'Failed to create rule',
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.RULES] });
    },
  });
};

export const useUpdateRule = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: Partial<Rule> }) => {
      const data = await sendJsonAuthRequest<{ data: Rule }>(
        `/rules/${id}`,
        HTTP_METHODS.PUT,
        payload,
        'Failed to update rule',
      );
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.RULES] });
    },
  });
};

export const useDeleteRule = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => executeDeleteRequest(`/rules/${id}`, 'Failed to delete rule'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.RULES] });
    },
  });
};

// --- Policies Management ---

export interface Policy {
  id: number;
  slug: string;
  title: string;
  content: string;
  title_en?: string;
  content_en?: string;
  updated_at: string;
}

export const usePolicies = () => {
  return useQuery({
    queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.POLICIES],
    queryFn: async () => {
      const res = await fetch(`${API_URL}/policies`);
      if (!res.ok) {
        throw await readApiError(res, 'Failed to fetch policies');
      }
      const data = await res.json();
      return unwrapDataField(data);
    },
    staleTime: TIME_CONSTANTS.ONE_DAY,
  });
};

export const useUpdatePolicy = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ slug, payload }: { slug: string; payload: Partial<Policy> }) => {
      const data = await sendJsonAuthRequest<{ data: Policy }>(
        `/policies/${slug}`,
        HTTP_METHODS.PUT,
        payload,
        'Failed to update policy',
      );
      return data.data;
    },
    onSuccess: (_, { slug }) => {
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.POLICIES] });
      queryClient.invalidateQueries({ queryKey: [QUERY_KEYS.ADMIN, QUERY_KEYS.POLICY, slug] });
    },
  });
};
