import { staffPresenceResponseSchema, type StaffPresence } from '@crystaltides/shared';
import { apiRequest } from './apiClient';

export const fetchStaffPresence = async (signal: AbortSignal): Promise<StaffPresence> => {
  const options = { auth: 'public', signal } as const;
  const { data } = await apiRequest('/server/staff', staffPresenceResponseSchema, options);
  return data;
};

export interface StaffStatus {
  mc: string;
  discord: string;
}
export type StaffStatusByNick = Record<string, StaffStatus>;

/** Status of each member by nick, in lower case, or `null` when it is not known. */
export const toStatusByNick = (presence?: StaffPresence): StaffStatusByNick | null =>
  presence?.members
    ? Object.fromEntries(
        presence.members.map(({ username, mc_status, discord_status }) => [
          username.toLowerCase(),
          { mc: mc_status, discord: discord_status },
        ]),
      )
    : null;

/** Whoever is missing from a known presence is away. Without one, nobody is said to be. */
export const statusOf = (presence: StaffStatusByNick | null, nick: string): StaffStatus | null =>
  presence && (presence[nick.toLowerCase()] ?? { mc: 'offline', discord: 'offline' });
