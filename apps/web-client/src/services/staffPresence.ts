import { z } from 'zod';
import { staffPresenceResponseSchema, type StaffPresence } from '@crystaltides/shared';
import { apiRequest } from './apiClient';

const staffPresenceBodySchema = z.union([
  staffPresenceResponseSchema.transform(({ data }) => data),
  // An API from before the contract always sends the same list, which measures nothing.
  z.array(z.unknown()).transform((): StaffPresence => ({ members: null })),
]);

export const fetchStaffPresence = (signal: AbortSignal): Promise<StaffPresence> =>
  apiRequest('/server/staff', staffPresenceBodySchema, { auth: 'public', signal });

export type StaffStatusByNick = Record<string, { mc: string; discord: string }>;

/** Status of each member by nick, in lower case. Empty when nothing measures the presence. */
export const toStatusByNick = (presence?: StaffPresence): StaffStatusByNick =>
  Object.fromEntries(
    (presence?.members ?? []).map(({ username, mc_status, discord_status }) => [
      username.toLowerCase(),
      { mc: mc_status, discord: discord_status },
    ]),
  );
