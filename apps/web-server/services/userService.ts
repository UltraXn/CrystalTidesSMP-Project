import supabase from './supabaseService.js';
import pool from '../config/database.js';
import { User } from '@supabase/supabase-js';
import type { RowDataPacket } from 'mysql2';
import type { UpdateUserMetadataPayload } from '@crystaltides/shared';

export interface WebUser {
  id: string;
  email?: string;
  username: string;
  role: string;
  medals: unknown[];
  avatar_url?: string;
  discord: { id: string; username: string } | null;
  twitch: { id: string; username: string } | null;
  created_at: string;
  last_sign_in?: string;
}

export interface PublicProfile {
  id: string;
  username: string;
  minecraft_nick?: string;
  original_username?: string;
  full_name?: string;
  role: string;
  medals: unknown[];
  avatar_url?: string;
  profile_banner_url?: string;
  created_at: string;
  public_stats: boolean;
  bio?: string;
  reputation: number;
  social_discord?: string;
  social_twitter?: string;
  social_twitch?: string;
  social_youtube?: string;
  minecraft_uuid?: string;
  social_avatar_url?: string;
  avatar_preference: string;
}

interface ConnectedIdentity {
  id: string;
  username: string;
}

interface IdentifierVariants {
  space: string;
  underscore: string;
  dash: string;
  raw: string;
}

/** Columns of `profiles` that only the server can write. */
interface ProtectedProfile {
  role: string;
  medals: unknown[];
}

interface TrustedProfileFields extends ProtectedProfile {
  reputation: number;
}

interface LinkedUuidRow extends RowDataPacket {
  minecraft_uuid: string | null;
  web_user_id?: string | null;
  minecraft_name?: string | null;
}

const CONSTANTS = {
  DEFAULT_ROLE: 'user',
  DEFAULT_DISPLAY_NAME: 'Usuario',
  FALLBACK_NICKNAME: 'Sin Nick',
  DEFAULT_AVATAR_PREF: 'minecraft',
  PG_UNIQUE_VIOLATION: '23505',
  PG_CHECK_VIOLATION: '23514',
  /** Raised by the trigger of 20261222_role_safeguards.sql. */
  PG_LAST_OWNER: 'CT001',
  KARMA_TABLE: 'karma_votes',
  PROFILES_TABLE: 'profiles',
  PROVIDER_DISCORD: 'discord',
  PROVIDER_TWITCH: 'twitch',
  USERS_PAGE_SIZE: 1000,
  ROLE_LOOKUP_BATCH: 100,
} as const;

const ERROR_MESSAGES = {
  USER_NOT_FOUND: 'User not found',
  ALREADY_VOTED: 'Ya le has dado karma a este usuario',
} as const;

/** The database rejected the role (profiles_role_check). */
export class InvalidRoleError extends Error {
  constructor(role: string) {
    super(`Role "${role}" is not allowed`);
    this.name = 'InvalidRoleError';
  }
}

/** The database refused to leave the site without an owner. */
export class LastOwnerError extends Error {
  constructor() {
    super('No se puede retirar el rango a la última cuenta propietaria');
    this.name = 'LastOwnerError';
  }
}

/**
 * Resolves Discord identity metadata for a Supabase auth user.
 */
const resolveDiscordIdentity = (user: User): ConnectedIdentity | null => {
  const identity = user.identities?.find((i) => i.provider === CONSTANTS.PROVIDER_DISCORD);
  if (!identity) return null;

  const data = identity.identity_data;
  const username =
    (data?.full_name as string | undefined) ??
    (data?.name as string | undefined) ??
    (data?.custom_claims?.global_name as string | undefined) ??
    '';

  return { id: identity.id, username };
};

/**
 * Resolves Twitch identity metadata for a Supabase auth user.
 */
const resolveTwitchIdentity = (user: User): ConnectedIdentity | null => {
  const identity = user.identities?.find((i) => i.provider === CONSTANTS.PROVIDER_TWITCH);
  if (!identity) return null;

  const data = identity.identity_data;
  const username =
    (data?.full_name as string | undefined) ??
    (data?.name as string | undefined) ??
    (data?.preferred_username as string | undefined) ??
    '';

  return { id: identity.id, username };
};

const asText = (value: unknown): string | undefined =>
  typeof value === 'string' ? value : undefined;

/**
 * Maps a Supabase user into the API's WebUser representation. user_metadata is editable
 * by its owner: a value of another type must not break the whole list for the admins.
 */
const mapUserToWebUser = (u: User, { role, medals }: ProtectedProfile): WebUser => {
  const meta = u.user_metadata ?? {};
  const username = asText(meta.username) ?? asText(meta.full_name) ?? CONSTANTS.FALLBACK_NICKNAME;

  return {
    id: u.id,
    email: u.email,
    username,
    role,
    medals,
    avatar_url: asText(meta.avatar_url),
    discord: resolveDiscordIdentity(u),
    twitch: resolveTwitchIdentity(u),
    created_at: u.created_at,
    last_sign_in: u.last_sign_in_at,
  };
};

/**
 * Evaluates whether a user matches a case-insensitive query string.
 */
const matchesQuery = (u: User, query: string): boolean => {
  const q = query.toLowerCase();
  const fields = [u.email, asText(u.user_metadata?.username), asText(u.user_metadata?.full_name)];
  return fields.some((field) => field?.toLowerCase().includes(q));
};

/**
 * Normalizes an identifier string into space, underscore, and dash variants.
 */
const buildIdentifierVariants = (identifier: string): IdentifierVariants => {
  const lower = identifier.toLowerCase();
  return {
    raw: identifier,
    space: lower.replace(/[-_]/g, ' '),
    underscore: lower.replaceAll(' ', '_'),
    dash: lower.replaceAll(' ', '-'),
  };
};

/**
 * Builds the public profile representation from a Supabase auth user.
 */
const buildPublicProfile = (target: User, trusted: TrustedProfileFields): PublicProfile => {
  const meta = target.user_metadata ?? {};
  const displayName =
    (meta.minecraft_nick as string | undefined) ??
    (meta.username as string | undefined) ??
    (meta.full_name as string | undefined) ??
    CONSTANTS.DEFAULT_DISPLAY_NAME;

  return {
    id: target.id,
    username: displayName,
    minecraft_nick: meta.minecraft_nick as string | undefined,
    original_username: meta.username as string | undefined,
    full_name: meta.full_name as string | undefined,
    role: trusted.role,
    medals: trusted.medals,
    avatar_url: meta.avatar_url as string | undefined,
    profile_banner_url: meta.profile_banner_url as string | undefined,
    created_at: target.created_at,
    public_stats: (meta.public_stats as boolean | undefined) ?? false,
    bio: meta.bio as string | undefined,
    reputation: trusted.reputation,
    social_discord:
      (meta.social_discord as string | undefined) ?? (meta.discord as string | undefined),
    social_twitter: meta.social_twitter as string | undefined,
    social_twitch: meta.social_twitch as string | undefined,
    social_youtube: meta.social_youtube as string | undefined,
    minecraft_uuid: meta.minecraft_uuid as string | undefined,
    social_avatar_url:
      (meta.picture as string | undefined) ?? (meta.avatar_url as string | undefined),
    avatar_preference:
      (meta.avatar_preference as string | undefined) ?? CONSTANTS.DEFAULT_AVATAR_PREF,
  };
};

/**
 * Supabase pages admin.listUsers (50 per page by default), so walk every page.
 */
const listAllAuthUsers = async (): Promise<User[]> => {
  const users: User[] = [];
  let page = 1;
  let pageSize: number = CONSTANTS.USERS_PAGE_SIZE;

  while (pageSize === CONSTANTS.USERS_PAGE_SIZE) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: CONSTANTS.USERS_PAGE_SIZE,
    });
    if (error) throw error;
    users.push(...data.users);
    pageSize = data.users.length;
    page += 1;
  }

  return users;
};

const WITHOUT_PROFILE: ProtectedProfile = { role: CONSTANTS.DEFAULT_ROLE, medals: [] };

/**
 * profiles is the only source of roles and medals the API trusts: user_metadata can be
 * rewritten by its owner through supabase.auth.updateUser().
 */
const fetchProtectedProfiles = async (
  userIds: string[],
): Promise<Map<string, ProtectedProfile>> => {
  const profiles = new Map<string, ProtectedProfile>();

  for (let i = 0; i < userIds.length; i += CONSTANTS.ROLE_LOOKUP_BATCH) {
    const batch = userIds.slice(i, i + CONSTANTS.ROLE_LOOKUP_BATCH);
    const { data, error } = await supabase
      .from(CONSTANTS.PROFILES_TABLE)
      .select('id, role, medals')
      .in('id', batch);
    if (error) throw error;

    for (const row of (data ?? []) as { id: string; role: string | null; medals: unknown }[]) {
      profiles.set(row.id, {
        role: row.role ?? CONSTANTS.DEFAULT_ROLE,
        medals: Array.isArray(row.medals) ? row.medals : [],
      });
    }
  }

  return profiles;
};

const getProtectedProfile = async (userId: string): Promise<ProtectedProfile> => {
  const profiles = await fetchProtectedProfiles([userId]);
  return profiles.get(userId) ?? WITHOUT_PROFILE;
};

export const getProfileRole = async (userId: string): Promise<string> =>
  (await getProtectedProfile(userId)).role;

/** Reputation is derived from karma_votes (one row per voter), never from metadata. */
const countReputation = async (userId: string): Promise<number> => {
  const { count, error } = await supabase
    .from(CONSTANTS.KARMA_TABLE)
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId);

  if (error) throw error;
  return count ?? 0;
};

/**
 * The game database link is authoritative; user_metadata.minecraft_uuid is
 * user-editable and must not decide whose wallet is shown.
 */
export const getLinkedMinecraftUuid = async (webUserId: string): Promise<string | null> => {
  try {
    const [rows] = await pool.execute<LinkedUuidRow[]>(
      'SELECT minecraft_uuid FROM linked_accounts WHERE web_user_id = ? LIMIT 1',
      [webUserId],
    );
    return rows[0]?.minecraft_uuid ?? null;
  } catch (error) {
    console.error('[UserService] Linked account lookup failed:', error);
    return null;
  }
};

/**
 * Synchronizes denormalized reputation count in the user's metadata cache.
 */
const syncReputationCache = async (user: User, reputation: number): Promise<void> => {
  const cleanMetadata = { ...user.user_metadata };
  delete cleanMetadata.voters;

  await supabase.auth.admin.updateUserById(user.id, {
    user_metadata: { ...cleanMetadata, reputation },
  });
};

/**
 * Get Staff Users from Database (Stubbed - Legacy)
 */
export const getStaffUsers = async (): Promise<WebUser[]> => {
  return [];
};

/**
 * Get all users from Supabase Auth (Requires Service Role)
 */
export const getAllUsers = async (query = ''): Promise<WebUser[]> => {
  const users = await listAllAuthUsers();
  const filtered = query ? users.filter((u) => matchesQuery(u, query)) : users;
  const profiles = await fetchProtectedProfiles(filtered.map((u) => u.id));

  return filtered.map((u) => mapUserToWebUser(u, profiles.get(u.id) ?? WITHOUT_PROFILE));
};

/**
 * Writes the authoritative role to profiles. The metadata copies only keep the
 * current web-client in sync, which still reads user_metadata.role for its UI.
 */
export const updateUserRole = async (
  userId: string,
  newRole: string,
): Promise<{ id: string; role: string }> => {
  const { data: updatedProfiles, error: profileError } = await supabase
    .from(CONSTANTS.PROFILES_TABLE)
    .update({ role: newRole })
    .eq('id', userId)
    .select('id');

  if (profileError?.code === CONSTANTS.PG_CHECK_VIOLATION) throw new InvalidRoleError(newRole);
  if (profileError?.code === CONSTANTS.PG_LAST_OWNER) throw new LastOwnerError();
  if (profileError) throw profileError;
  if (!updatedProfiles?.length) throw new Error(ERROR_MESSAGES.USER_NOT_FOUND);

  const { error } = await supabase.auth.admin.updateUserById(userId, {
    user_metadata: { role: newRole },
    app_metadata: { role: newRole },
  });

  if (error) throw error;
  return { id: userId, role: newRole };
};

/** Merges into the metadata of the account, which its owner can also edit. */
export const updateUserMetadata = async (
  userId: string,
  metadata: Record<string, unknown>,
): Promise<void> => {
  const { error } = await supabase.auth.admin.updateUserById(userId, { user_metadata: metadata });
  if (error) throw error;
};

const saveMedals = async (userId: string, medals: number[]): Promise<void> => {
  const { data, error } = await supabase
    .from(CONSTANTS.PROFILES_TABLE)
    .update({ medals })
    .eq('id', userId)
    .select('id');

  if (error) throw error;
  if (!data?.length) throw new Error(ERROR_MESSAGES.USER_NOT_FOUND);
};

/**
 * Grants medals and achievements. Returns what was saved, never the account: it carries
 * the email, the linked identities and the sign-in history.
 *
 * Medals are public, so they live in a column their owner cannot write. Achievements are
 * only shown to their owner and stay in the metadata.
 */
export const grantAwards = async (
  userId: string,
  metadata: UpdateUserMetadataPayload['metadata'],
): Promise<{ id: string; user_metadata: UpdateUserMetadataPayload['metadata'] }> => {
  const { medals, ...rest } = metadata;
  if (medals) await saveMedals(userId, medals);
  if (Object.keys(rest).length > 0) await updateUserMetadata(userId, rest);
  return { id: userId, user_metadata: metadata };
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PROFILE_IDENTIFIER_REGEX = /^[A-Za-z0-9_\- ]{1,64}$/;

/**
 * Escapes PostgREST ilike pattern wildcards (%, _, \) so matching is literal.
 */
const escapeIlikePattern = (pattern: string): string => pattern.replace(/([\\%_])/g, '\\$1');

async function lookupUserByProfile(identifier: string): Promise<User | null> {
  if (!PROFILE_IDENTIFIER_REGEX.test(identifier) && !UUID_REGEX.test(identifier)) {
    return null;
  }

  try {
    const variants = buildIdentifierVariants(identifier);
    const candidateVariants = [variants.raw, variants.space, variants.underscore];
    const uniqueVariants = [...new Set(candidateVariants)];

    for (const variant of uniqueVariants) {
      const escaped = escapeIlikePattern(variant);
      let query = supabase.from(CONSTANTS.PROFILES_TABLE).select('id');

      if (UUID_REGEX.test(variant)) {
        query = query.or(`id.eq.${variant},minecraft_uuid.eq.${variant}`);
      } else {
        query = query.or(
          `username.ilike.${escaped},minecraft_nick.ilike.${escaped},minecraft_name.ilike.${escaped}`,
        );
      }

      const { data, error } = await query.limit(1);

      if (error) throw error;
      const profile = (data as { id: string }[] | null)?.[0];
      if (profile?.id) {
        const {
          data: { user },
        } = await supabase.auth.admin.getUserById(profile.id);
        if (user) return user;
      }
    }

    return null;
  } catch (error) {
    console.warn('[UserService] Profile lookup failed, falling back:', error);
    return null;
  }
}

async function lookupUserByLinkedAccount(identifier: string): Promise<User | null> {
  try {
    const [rows] = await pool.execute<LinkedUuidRow[]>(
      'SELECT web_user_id FROM linked_accounts WHERE minecraft_uuid = ? OR minecraft_name = ? LIMIT 1',
      [identifier, identifier],
    );
    const linkedWebId = rows[0]?.web_user_id;
    if (!linkedWebId) return null;
    const {
      data: { user },
    } = await supabase.auth.admin.getUserById(linkedWebId);
    return user ?? null;
  } catch (error) {
    console.error('[UserService] Linked account identifier lookup failed:', error);
    return null;
  }
}

async function findUserByIdentifier(identifier: string): Promise<User | null> {
  if (UUID_REGEX.test(identifier)) {
    try {
      const {
        data: { user },
      } = await supabase.auth.admin.getUserById(identifier);
      if (user) return user;
    } catch {
      // UUID lookup fallback
    }
  }

  const userFromProfile = await lookupUserByProfile(identifier);
  if (userFromProfile) return userFromProfile;

  const userFromLinked = await lookupUserByLinkedAccount(identifier);
  if (userFromLinked) return userFromLinked;

  return null;
}

/**
 * Get public profile by username, nickname, or Minecraft UUID.
 * Queries profiles and linked_accounts directly to avoid listAllAuthUsers full scans
 * and ensure users beyond page 1 (50+) resolve properly.
 */
export const getPublicProfile = async (identifier: string): Promise<PublicProfile | null> => {
  const target = await findUserByIdentifier(identifier);

  if (!target) return null;

  const [profile, reputation] = await Promise.all([
    getProtectedProfile(target.id),
    countReputation(target.id),
  ]);
  return buildPublicProfile(target, { ...profile, reputation });
};

/**
 * Give Karma to a user.
 *
 * Race-safe design: the `karma_votes` table (PK user_id+voter_id) is the
 * source of truth, so concurrent duplicate votes are rejected atomically by
 * the database (23505). The `reputation` counter in user_metadata is kept as
 * a denormalized cache for read paths; it is recomputed as COUNT(*) after
 * every vote and self-heals on the next one.
 */
export const giveKarma = async (userId: string, voterId: string): Promise<number> => {
  const {
    data: { user },
    error: fetchError,
  } = await supabase.auth.admin.getUserById(userId);
  if (fetchError || !user) {
    throw new Error(ERROR_MESSAGES.USER_NOT_FOUND);
  }

  const { error: insertError } = await supabase
    .from(CONSTANTS.KARMA_TABLE)
    .insert({ user_id: userId, voter_id: voterId });

  if (insertError) {
    if (insertError.code === CONSTANTS.PG_UNIQUE_VIOLATION) {
      throw new Error(ERROR_MESSAGES.ALREADY_VOTED);
    }
    throw insertError;
  }

  const newReputation = await countReputation(userId);
  await syncReputationCache(user, newReputation);

  return newReputation;
};
