import crypto from 'node:crypto';
import { Request, Response } from 'express';
import { RowDataPacket } from 'mysql2';
import { createClient, User } from '@supabase/supabase-js';
import supabase from '../config/supabaseClient.js';
import * as minecraftService from '../services/minecraftService.js';
import * as skinService from '../services/skinService.js';
import { encodeQueueCommand, notifyCommandQueue } from '../services/commandService.js';
import pool from '../config/database.js';
import {
  collectBalance,
  handOffBalance,
  lockAccount,
  settleBalance,
  type LinkedAccountRow,
} from '../services/gachaBalanceService.js';
import { MYSQL_DEADLOCK, MYSQL_DUPLICATE_KEY, withTransaction } from '../utils/mysqlTransaction.js';
import { ensureString } from '../utils/typeUtils.js';
import { sendAccessDenied } from '../middleware/authMiddleware.js';
import { auditOperation } from '../services/auditService.js';
import { authorize, missingFactor } from '../services/authorizationService.js';
import {
  isValidMinecraftNick,
  normalizeMinecraftUuid,
  type ExchangeMsAuthCodePayload,
} from '@crystaltides/shared';
import type { PoolConnection, ResultSetHeader } from 'mysql2/promise';

// --- CONSTANTS ---
/**
 * Official Microsoft Xbox Live RelyingParty audience URI.
 * NOTE: Must literally be 'http://auth.xboxlive.com' per Xbox Live User Authentication protocol spec.
 * This is an audience identifier, not an active network endpoint (requests go to https://user.auth.xboxlive.com).
 */
// eslint-disable-next-line
const XBOX_AUTH_RELYING_PARTY = 'http://auth.xboxlive.com'; // NOSONAR
const CLIENT_ID_AZURE = process.env.MICROSOFT_CLIENT_ID ?? '';
const CLIENT_ID_LIVE = process.env.MICROSOFT_LIVE_CLIENT_ID ?? '';
const XBOX_SCOPE = 'XboxLive.SignIn XboxLive.offline_access';

const SOURCES = {
  MINECRAFT: 'minecraft',
  DISCORD: 'discord',
  WEB: 'web',
} as const;

const URLS = {
  LIVE_DEVICE_CODE: 'https://login.live.com/oauth20_connect.srf',
  LIVE_TOKEN: 'https://login.live.com/oauth20_token.srf',
  AZURE_DEVICE_CODE: 'https://login.microsoftonline.com/consumers/oauth2/v2.0/devicecode',
  AZURE_TOKEN: 'https://login.microsoftonline.com/consumers/oauth2/v2.0/token',
  XBOX_USER_AUTH: 'https://user.auth.xboxlive.com/user/authenticate',
  XSTS_AUTH: 'https://xsts.auth.xboxlive.com/xsts/authorize',
  MC_LOGIN_XBOX: 'https://api.minecraftservices.com/authentication/login_with_xbox',
  MC_PROFILE: 'https://api.minecraftservices.com/minecraft/profile',
  FALLBACK_MINOTAR_SKIN: 'https://minotar.net/skin',
} as const;

const HEADERS = {
  URLENCODED: { 'Content-Type': 'application/x-www-form-urlencoded' },
  JSON: { 'Content-Type': 'application/json', Accept: 'application/json' },
} as const;

const SQL = {
  CLEANUP_EMPTY_LINKS:
    'DELETE FROM linked_accounts WHERE web_user_id = ? AND minecraft_uuid IS NULL AND discord_id IS NULL',
  SELECT_LINK_BY_WEB_ID: 'SELECT * FROM linked_accounts WHERE web_user_id = ?',
  CLEAR_DISCORD_BY_DISCORD_ID:
    'UPDATE linked_accounts SET discord_id = NULL, discord_tag = NULL WHERE discord_id = ?',
  UPDATE_DISCORD_BY_WEB_ID:
    'UPDATE linked_accounts SET discord_id = ?, discord_tag = ? WHERE web_user_id = ?',
  DELETE_UNIVERSAL_CODE: 'DELETE FROM universal_links WHERE code = ?',
  LOCK_LINK_BY_MINECRAFT_UUID: 'SELECT * FROM linked_accounts WHERE minecraft_uuid = ? FOR UPDATE',
  RENAME_MINECRAFT_ACCOUNT:
    'UPDATE linked_accounts SET minecraft_name = ? WHERE minecraft_uuid = ?',
  RELEASE_WEB_USER_ROW:
    'UPDATE linked_accounts SET web_user_id = NULL, discord_id = NULL, discord_tag = NULL, gacha_balance = 0, unlocked_tiers = NULL WHERE web_user_id = ?',
  // Same statement the plugin runs after linking (WebBridgeModule).
  CLEANUP_ORPHAN_LINKS:
    'DELETE FROM linked_accounts WHERE minecraft_uuid IS NULL AND discord_id IS NULL AND web_user_id IS NULL',
  CLAIM_MINECRAFT_ROW:
    'UPDATE linked_accounts SET minecraft_name = ?, web_user_id = ?, discord_id = ?, discord_tag = ?, gacha_balance = ?, unlocked_tiers = ? WHERE minecraft_uuid = ?',
  INSERT_LINK:
    'INSERT INTO linked_accounts (minecraft_uuid, minecraft_name, web_user_id, discord_id, discord_tag, gacha_balance, unlocked_tiers) VALUES (?, ?, ?, ?, ?, ?, ?)',
  SELECT_UNIVERSAL_LINK:
    'SELECT source, source_id, player_name, avatar_url, expires_at FROM universal_links WHERE code = ?',
  INSERT_OR_UPDATE_UNIVERSAL_LINK:
    'INSERT INTO universal_links (code, source, source_id, expires_at) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE expires_at = ?',
  // The row is keyed by its Minecraft account, which keeps it with its stats and Discord link.
  RELEASE_MINECRAFT_ROW:
    'UPDATE linked_accounts SET web_user_id = NULL, gacha_balance = 0, unlocked_tiers = NULL WHERE web_user_id = ?',
  CLEAR_DISCORD_BY_WEB_ID:
    'UPDATE linked_accounts SET discord_id = NULL, discord_tag = NULL WHERE web_user_id = ?',
  INSERT_PENDING_COMMAND: 'INSERT INTO web_pending_commands (command) VALUES (?)',
} as const;

const ERRORS = {
  USER_ID_REQUIRED: 'UserId required',
  UNAUTHORIZED: 'Unauthorized',
  SUPABASE_UNCONFIGURED: 'Server configuration error (Supabase)',
  AUTH_PENDING: 'authorization_pending',
} as const;

// --- INTERFACES & TYPES ---
type AuthenticatedRequest = Request;

/** MySQL returns a BIGINT as a string when it does not fit in a number. */
type StoredBalance = number | string | null;

interface MetadataSync {
  minecraft_uuid?: string | null;
  minecraft_nick?: string | null;
  discord_id?: string | null;
  discord_tag?: string | null;
  discord_avatar?: string | null;
  gacha_balance?: StoredBalance;
  social_discord?: string | null;
}

interface UniversalLinkRecord extends RowDataPacket {
  code: string;
  source: string;
  source_id: string;
  player_name: string;
  avatar_url: string | null;
  expires_at: number;
}

interface XboxAuthResponse {
  Token: string;
  DisplayClaims?: {
    xui?: Array<{ uhs?: string }>;
  };
}

interface XstsAuthResponse {
  Token: string;
  XErr?: number;
}

interface MinecraftAuthResult {
  error?: string;
  profile?: Record<string, unknown>;
}

// --- PURE / SERVICE HELPERS ---
const extractAuthToken = (req: Request): string | undefined => {
  return req.headers.authorization?.split(' ')[1];
};

const getAuthUserId = (req: AuthenticatedRequest): string | undefined => {
  return req.user?.id;
};

async function syncSupabaseMetadata(
  userId: string,
  _token: string | undefined,
  metadata: MetadataSync,
): Promise<boolean> {
  if (!supabase) return false;
  try {
    const { error } = await supabase.auth.admin.updateUserById(userId, {
      user_metadata: metadata,
    });
    if (error) {
      console.error('Supabase Sync Error:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Supabase Sync Exception:', err);
    return false;
  }
}

export interface LinkRow {
  minecraft_uuid: string | null;
  web_user_id: string | null;
  discord_id: string | null;
  discord_tag: string | null;
  gacha_balance: StoredBalance;
  unlocked_tiers?: string | null;
}

export interface LinkStatement {
  sql: string;
  params: (string | number | null)[];
}

/**
 * Statements that link Minecraft account `sourceId` to web user `targetUserId`.
 *
 * linked_accounts holds one row per Minecraft account, and the plugin keeps
 * that account's stats in it. So a row is never deleted or re-pointed to
 * another account: the web user's coins, unlocked tiers and Discord link move
 * to the new account's row, and the old account keeps its own row and stats.
 *
 * `current` is the web user's row and `account` the Minecraft account's row;
 * both are the same row when the user re-links the account they already have.
 */
/** Union of two `unlocked_tiers` values (JSON arrays as the plugin stores them), or null if both are empty. */
function mergeUnlockedTiers(a?: string | null, b?: string | null): string | null {
  const tiers = [a, b].flatMap((raw) =>
    (raw ?? '')
      .replace(/[[\]"]/g, '')
      .split(',')
      .map((tier) => tier.trim())
      .filter(Boolean),
  );
  return tiers.length > 0 ? JSON.stringify([...new Set(tiers)]) : null;
}

/** The database ignores letter case when it compares identifiers, so this has to as well. */
const isOwnedBy = (account: LinkRow | undefined, userId: string): boolean =>
  account?.web_user_id?.toLowerCase() === userId.toLowerCase();

export function planMinecraftLink(
  current: LinkRow | undefined,
  account: LinkRow | undefined,
  sourceId: string,
  playerName: string,
  targetUserId: string,
): LinkStatement[] {
  if (isOwnedBy(account, targetUserId)) {
    return [{ sql: SQL.RENAME_MINECRAFT_ACCOUNT, params: [playerName, sourceId] }];
  }

  // A row nobody owns on the web belongs to the Minecraft account being linked.
  // A row owned by another web user does not: their coins and Discord link stay
  // theirs (syncMinecraftLink hands that balance off before the row is claimed).
  const inherited = account && !account.web_user_id ? account : undefined;
  const balance = Number(current?.gacha_balance ?? 0) + Number(inherited?.gacha_balance ?? 0);
  const discordId = current?.discord_id ?? inherited?.discord_id ?? null;
  const discordTag = current?.discord_tag ?? inherited?.discord_tag ?? null;
  // Tiers are bought with the web user's coins, so they follow the user like the balance.
  const tiers = mergeUnlockedTiers(current?.unlocked_tiers, inherited?.unlocked_tiers);

  const statements: LinkStatement[] = [];
  if (current) {
    // The UNIQUE keys on web_user_id and discord_id force the release to go first.
    statements.push(
      { sql: SQL.RELEASE_WEB_USER_ROW, params: [targetUserId] },
      { sql: SQL.CLEANUP_ORPHAN_LINKS, params: [] },
    );
  }
  statements.push(
    account
      ? {
          sql: SQL.CLAIM_MINECRAFT_ROW,
          params: [playerName, targetUserId, discordId, discordTag, balance, tiers, sourceId],
        }
      : {
          sql: SQL.INSERT_LINK,
          params: [sourceId, playerName, targetUserId, discordId, discordTag, balance, tiers],
        },
  );
  return statements;
}

export async function syncMinecraftLink(
  sourceId: string,
  playerName: string,
  targetUserId: string,
): Promise<string | null> {
  return withTransaction(
    (conn) => syncMinecraftLinkOnConnection(conn, sourceId, playerName, targetUserId),
    LINK_RETRIES,
  );
}

// Two users linking each other's accounts lock the same two rows in opposite order, and
// MySQL aborts one as the deadlock victim. A link that commits between two searches can
// also leave a duplicate key. The transaction is safe to replay: it only touches MySQL.
const LINK_RETRIES = [MYSQL_DEADLOCK, MYSQL_DUPLICATE_KEY];

async function syncMinecraftLinkOnConnection(
  conn: PoolConnection,
  sourceId: string,
  playerName: string,
  targetUserId: string,
): Promise<string | null> {
  const current = await lockAccount(conn, targetUserId);
  const [[account]] = await conn.execute<LinkedAccountRow[]>(SQL.LOCK_LINK_BY_MINECRAFT_UUID, [
    sourceId,
  ]);

  // Claiming a row another web user owns overwrites its balance: those coins stay theirs.
  const isTheirs = isOwnedBy(account, targetUserId);
  const previousOwner = account?.web_user_id && !isTheirs ? account.web_user_id : null;
  if (previousOwner) {
    await handOffBalance(conn, previousOwner, Number(account?.gacha_balance ?? 0));
  }

  const plan = planMinecraftLink(current, account, sourceId, playerName, targetUserId);
  for (const { sql, params } of plan) {
    await conn.execute(sql, params);
  }
  if (!current && !isTheirs) await collectBalance(conn, targetUserId);
  return previousOwner;
}

/** The link already changed: whatever is not settled now is settled by the next balance read. */
async function settleAfterLinkChange(userId: string): Promise<void> {
  await settleBalance(userId).catch((error: unknown) => {
    console.error('[Link] Balance left to settle later:', error);
  });
}

/** Once the link is stored: moves the coins, clears any displaced owner's stale metadata, and updates profile. */
async function finishMinecraftLink(
  userId: string,
  token: string | undefined,
  uuid: string,
  playerName: string,
  previousOwner: string | null = null,
): Promise<void> {
  await settleAfterLinkChange(userId);
  if (previousOwner) {
    await settleAfterLinkChange(previousOwner);
    await clearSupabaseMetadata(previousOwner, undefined, {
      minecraft_uuid: null,
      minecraft_nick: null,
    }).catch((err: unknown) => {
      console.error('[Link] Failed to clear displaced owner metadata:', err);
    });
  }
  await syncSupabaseMetadata(userId, token, { minecraft_uuid: uuid, minecraft_nick: playerName });
}

/** Unlinks the Minecraft account and returns its name, or null if there was none. */
const releaseMinecraftAccount = (userId: string): Promise<string | null> =>
  withTransaction(async (conn) => {
    const row = await lockAccount(conn, userId);
    if (!row?.minecraft_uuid) return null;
    await handOffBalance(conn, userId, Number(row.gacha_balance ?? 0));
    await conn.execute(SQL.RELEASE_MINECRAFT_ROW, [userId]);
    return row.minecraft_name;
  });

const releaseDiscordAccount = (userId: string): Promise<void> =>
  withTransaction(async (conn) => {
    const row = await lockAccount(conn, userId);
    if (!row) return;
    await conn.execute(SQL.CLEAR_DISCORD_BY_WEB_ID, [userId]);
    if (row.minecraft_uuid !== null) return;
    // Older databases allow rows without a Minecraft account, and this one is now empty.
    await handOffBalance(conn, userId, Number(row.gacha_balance ?? 0));
    await conn.execute(SQL.CLEANUP_EMPTY_LINKS, [userId]);
  });

class DiscordLinkConflict extends Error {}

async function syncDatabaseLink(
  conn: PoolConnection,
  { source, source_id: sourceId, player_name: playerName }: UniversalLinkRecord,
  targetUserId: string,
): Promise<string | null> {
  if (source === SOURCES.MINECRAFT) {
    return syncMinecraftLinkOnConnection(conn, sourceId, playerName, targetUserId);
  } else if (source === SOURCES.DISCORD) {
    await conn.execute(SQL.CLEAR_DISCORD_BY_DISCORD_ID, [sourceId]);
    const [result] = await conn.execute<ResultSetHeader>(SQL.UPDATE_DISCORD_BY_WEB_ID, [
      sourceId,
      playerName,
      targetUserId,
    ]);
    // Throw inside withTransaction so the old Discord owner and code survive.
    if (result.affectedRows !== 1) throw new DiscordLinkConflict();
  }
  return null;
}

async function clearSupabaseMetadata(
  userId: string,
  token: string | undefined,
  metadataToClear: Record<string, null>,
): Promise<void> {
  const sbUrl = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
  const sbAnonKey = process.env.SUPABASE_ANON_KEY ?? process.env.VITE_SUPABASE_ANON_KEY;

  if (token && sbUrl && sbAnonKey) {
    const userSupabase = createClient(sbUrl, sbAnonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    await userSupabase.auth.updateUser({ data: metadataToClear });
    return;
  }

  if (supabase) {
    await supabase.auth.admin.updateUserById(userId, {
      user_metadata: metadataToClear,
    });
  }
}

// --- MICROSOFT / XBOX AUTH PIPELINE ---
async function fetchXboxLiveToken(
  accessToken: string,
): Promise<{ token: string; userHash: string } | null> {
  const rpsTicket =
    accessToken.startsWith('Ew') || accessToken.startsWith('d=') ? accessToken : `d=${accessToken}`;

  const requestAuth = (ticket: string) =>
    fetch(URLS.XBOX_USER_AUTH, {
      method: 'POST',
      headers: HEADERS.JSON,
      body: JSON.stringify({
        Properties: {
          AuthMethod: 'RPS',
          SiteName: 'user.auth.xboxlive.com',
          RpsTicket: ticket,
        },
        RelyingParty: XBOX_AUTH_RELYING_PARTY,
        TokenType: 'JWT',
      }),
    });

  let response = await requestAuth(rpsTicket);
  if (!response.ok) {
    response = await requestAuth(`t=${accessToken}`);
    if (!response.ok) return null;
  }

  const xblData = (await response.json()) as XboxAuthResponse;
  const token = xblData.Token;
  const userHash = xblData.DisplayClaims?.xui?.[0]?.uhs ?? '';
  return { token, userHash };
}

async function fetchXstsToken(xblToken: string): Promise<{ token?: string; error?: string }> {
  const response = await fetch(URLS.XSTS_AUTH, {
    method: 'POST',
    headers: HEADERS.JSON,
    body: JSON.stringify({
      Properties: {
        SandboxId: 'RETAIL',
        UserTokens: [xblToken],
      },
      RelyingParty: 'rp://api.minecraftservices.com/',
      TokenType: 'JWT',
    }),
  });

  const xstsData = (await response.json()) as XstsAuthResponse;
  if (!response.ok) {
    if (xstsData.XErr === 2148916028) {
      return { error: 'Esta cuenta de Microsoft no posee un perfil de Minecraft comprado.' };
    }
    return { error: `Error XSTS (${xstsData.XErr ?? 'desconocido'})` };
  }

  return { token: xstsData.Token };
}

async function authenticateMinecraftWithToken(accessToken: string): Promise<MinecraftAuthResult> {
  const xboxAuth = await fetchXboxLiveToken(accessToken);
  if (!xboxAuth) {
    return { error: 'Fallo la autenticación con Xbox Live' };
  }

  const xstsAuth = await fetchXstsToken(xboxAuth.token);
  if (xstsAuth.error || !xstsAuth.token) {
    return { error: xstsAuth.error ?? 'Error al obtener token XSTS' };
  }

  const mcLoginRes = await fetch(URLS.MC_LOGIN_XBOX, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      identityToken: `XBL3.0 x=${xboxAuth.userHash};${xstsAuth.token}`,
    }),
  });
  const mcAuthData = (await mcLoginRes.json()) as { access_token?: string };
  if (!mcLoginRes.ok || !mcAuthData.access_token) {
    return { error: 'Fallo el inicio de sesión en los servicios de Minecraft' };
  }

  const profileRes = await fetch(URLS.MC_PROFILE, {
    headers: { Authorization: `Bearer ${mcAuthData.access_token}` },
  });
  const profile = (await profileRes.json()) as Record<string, unknown> & {
    error?: string;
    errorMessage?: string;
  };

  if (!profileRes.ok || profile.error) {
    return { error: profile.errorMessage ?? 'No se pudo obtener el perfil de Minecraft' };
  }

  return { profile };
}

// --- DISCORD SYNC HELPER ---
function extractDiscordIdentity(user: User) {
  const identity = user.identities?.find((i) => i.provider === SOURCES.DISCORD);
  if (!identity) return null;

  const data = identity.identity_data;
  const tag = data?.full_name || data?.name || data?.custom_claims?.global_name || data?.user_name;
  const avatar = data?.avatar_url || data?.image_url || data?.picture;

  return {
    id: identity.id,
    tag: typeof tag === 'string' ? tag : null,
    avatar: typeof avatar === 'string' ? avatar : null,
  };
}

async function handleDiscordAutoSync(
  userId: string,
  userToken: string | undefined,
  currentRows: RowDataPacket[],
): Promise<void> {
  if (!supabase) return;
  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.admin.getUserById(userId);
    if (userError || !user) return;

    const discord = extractDiscordIdentity(user);
    if (!discord) return;

    if (currentRows.length > 0) {
      const link = currentRows[0];
      if (link.discord_id !== discord.id || link.discord_tag !== discord.tag) {
        const updated = await withTransaction(async (conn) => {
          await conn.execute(SQL.CLEAR_DISCORD_BY_DISCORD_ID, [discord.id]);
          const [updateResult] = await conn.execute<ResultSetHeader>(SQL.UPDATE_DISCORD_BY_WEB_ID, [
            discord.id,
            discord.tag,
            userId,
          ]);
          if (updateResult.affectedRows !== 1) {
            throw new DiscordLinkConflict();
          }
          const [newRows] = await conn.execute<RowDataPacket[]>(SQL.SELECT_LINK_BY_WEB_ID, [userId]);
          return newRows[0] ?? null;
        }, LINK_RETRIES);

        if (updated) {
          currentRows[0] = updated;
        }
      }
    }

    if (discord.avatar) {
      await syncSupabaseMetadata(userId, userToken, {
        discord_id: discord.id,
        discord_tag: discord.tag,
        discord_avatar: discord.avatar,
      });
    }
  } catch (syncError) {
    console.error('Discord auto-sync non-fatal error:', syncError);
  }
}

// --- CONTROLLER ACTIONS ---

export const getStatus = async (req: Request, res: Response) => {
  try {
    const host = process.env.MC_SERVER_HOST ?? 'mc.crystaltidessmp.net';
    const port = Number.parseInt(process.env.MC_SERVER_PORT ?? '25565', 10);

    const status = await minecraftService.getServerStatus(host, port);
    res.json(status);
  } catch (error) {
    console.error('[Minecraft Status CRITICAL 500]:', error);
    res.status(500).json({
      online: false,
      error: 'Internal server error fetching status',
    });
  }
};

export const getSkin = async (req: Request, res: Response) => {
  const username = ensureString(req.params.username);
  if (!username) {
    return res.status(400).json({ error: 'Username required' });
  }

  try {
    const skinData = await skinService.getSkinUrl(username);
    res.json(skinData);
  } catch (error) {
    console.error('Error fetching skin:', error);
    res.json({
      url: `${URLS.FALLBACK_MINOTAR_SKIN}/${username}`,
      source: 'fallback',
    });
  }
};

export const verifyLinkCode = async (req: Request, res: Response) => {
  try {
    const targetUserId = getAuthUserId(req);
    if (!targetUserId) {
      return res.status(401).json({ error: ERRORS.UNAUTHORIZED });
    }

    if (!supabase) {
      return res.status(503).json({ error: ERRORS.SUPABASE_UNCONFIGURED });
    }

    const upperCode = req.body.code.toUpperCase();
    const result = await withTransaction(async (conn) => {
      const [rows] = await conn.execute<UniversalLinkRecord[]>(
        `${SQL.SELECT_UNIVERSAL_LINK} FOR UPDATE`,
        [upperCode],
      );

      if (rows.length === 0) {
        return { status: 404, error: 'Código inválido o inexistente.' } as const;
      }

      const verification = rows[0];
      if (verification.source !== SOURCES.MINECRAFT && verification.source !== SOURCES.DISCORD) {
        return {
          status: 400,
          error: 'Este código debe canjearse desde Minecraft o Discord.',
        } as const;
      }

      const [deleteResult] = await conn.execute<ResultSetHeader>(SQL.DELETE_UNIVERSAL_CODE, [
        upperCode,
      ]);

      if (deleteResult.affectedRows !== 1) {
        return { status: 404, error: 'Código inválido o ya utilizado.' } as const;
      }

      if (Date.now() > Number(verification.expires_at)) {
        return { status: 400, error: 'El código ha expirado.' } as const;
      }

      const previousOwner = await syncDatabaseLink(conn, verification, targetUserId);
      return { verification, previousOwner };
    }, LINK_RETRIES);

    if (!result.verification) {
      return res.status(result.status).json({ error: result.error });
    }

    const {
      source,
      source_id: sourceId,
      player_name: playerName,
      avatar_url: avatarUrl,
    } = result.verification;

    const token = extractAuthToken(req);
    if (source === SOURCES.MINECRAFT) {
      await finishMinecraftLink(targetUserId, token, sourceId, playerName, result.previousOwner);
    } else if (source === SOURCES.DISCORD) {
      await syncSupabaseMetadata(targetUserId, token, {
        discord_id: sourceId,
        discord_tag: playerName,
        discord_avatar: avatarUrl,
      });
    }

    res.json({ success: true, source, linked: true, playerName });
  } catch (error) {
    if (error instanceof DiscordLinkConflict) {
      return res.status(409).json({ error: 'No se pudo vincular Discord a esta cuenta.' });
    }
    console.error('[Discord Link Error]:', error);
    res.status(500).json({ error: 'Error al procesar la vinculación.' });
  }
};

export const initWebLink = async (req: Request, res: Response) => {
  try {
    const authUserId = getAuthUserId(req as AuthenticatedRequest);
    const requestedId: unknown = req.body?.userId;
    let userId = authUserId;
    // Only whoever moderates may start the link of another account. The rest get their own.
    const delegation = await authorize(req, 'moderation.manage');
    if (typeof requestedId === 'string' && requestedId && requestedId !== authUserId) {
      const missing = missingFactor(delegation);
      if (missing) return sendAccessDenied(res, missing);
      if (delegation.granted) {
        auditOperation(req, res, delegation.permission);
        userId = requestedId;
      }
    }
    if (!userId) {
      return res.status(400).json({ error: ERRORS.USER_ID_REQUIRED });
    }

    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(crypto.randomInt(0, chars.length));
    }

    const expiresAt = Date.now() + 15 * 60 * 1000;

    await pool.execute(SQL.INSERT_OR_UPDATE_UNIVERSAL_LINK, [
      code,
      SOURCES.WEB,
      userId,
      expiresAt,
      expiresAt,
    ]);

    res.json({ success: true, code });
  } catch (error) {
    console.error('Init Web Link Error:', error);
    res.status(500).json({ error: 'Error al generar código de vinculación.' });
  }
};

export const checkLinkStatus = async (req: Request, res: Response) => {
  try {
    // Always the caller's own link: a `userId` in the query is ignored.
    const userId = getAuthUserId(req as AuthenticatedRequest);
    if (!userId) {
      return res.status(401).json({ error: ERRORS.UNAUTHORIZED });
    }

    if (!supabase) {
      return res.status(503).json({ error: 'Supabase not configured' });
    }

    await settleBalance(userId);
    const [rows] = await pool.execute<RowDataPacket[]>(SQL.SELECT_LINK_BY_WEB_ID, [userId]);
    const token = extractAuthToken(req);

    await handleDiscordAutoSync(userId, token, rows);

    if (rows.length === 0) {
      return res.json({ linked: false });
    }

    const link = rows[0];
    let existingAvatar: string | null = null;
    try {
      const {
        data: { user: userData },
      } = await supabase.auth.admin.getUserById(userId);
      existingAvatar = (userData?.user_metadata?.discord_avatar as string) || null;
    } catch {
      /* ignore */
    }

    await syncSupabaseMetadata(userId, token, {
      minecraft_uuid: link.minecraft_uuid,
      minecraft_nick: link.minecraft_name,
      discord_id: link.discord_id,
      discord_tag: link.discord_tag,
      discord_avatar: existingAvatar,
      gacha_balance: link.gacha_balance,
    });

    return res.json({
      linked: true,
      minecraft: { uuid: link.minecraft_uuid, name: link.minecraft_name },
      discord: { id: link.discord_id, tag: link.discord_tag },
      balance: link.gacha_balance,
    });
  } catch (error) {
    console.error('Check Link Status Error:', error);
    res.status(500).json({ error: 'Error al consultar la vinculación.' });
  }
};

export const unlinkAccount = async (req: Request, res: Response) => {
  try {
    const userId = getAuthUserId(req as AuthenticatedRequest);
    const token = extractAuthToken(req);

    if (!userId) {
      return res.status(401).json({ error: ERRORS.UNAUTHORIZED });
    }

    const minecraftName = await releaseMinecraftAccount(userId);
    await settleAfterLinkChange(userId);

    try {
      await clearSupabaseMetadata(userId, token, {
        minecraft_uuid: null,
        minecraft_nick: null,
      });
    } catch (metaError) {
      console.error('Error updating Supabase metadata (non-fatal):', metaError);
    }

    if (minecraftName) {
      try {
        await pool.execute(SQL.INSERT_PENDING_COMMAND, [
          encodeQueueCommand(`crystalcore sync ${minecraftName}`),
        ]);
        notifyCommandQueue();
      } catch (dbError) {
        console.error(
          'Warning: Could not insert sync command (Plugin likely not updated or table missing):',
          dbError,
        );
      }
    }

    res.json({ success: true, message: 'Minecraft account unlinked successfully' });
  } catch (error) {
    console.error('Unlink Account Error:', error);
    if (error instanceof Error) {
      console.error('Stack:', error.stack);
      // @ts-expect-error sqlMessage exists on MySQL errors but not standard Error
      if (error.sqlMessage) console.error('SQL Message:', error.sqlMessage);
    }
    res.status(500).json({ error: 'Error al desvincular la cuenta.' });
  }
};

export const unlinkDiscord = async (req: Request, res: Response) => {
  try {
    const userId = getAuthUserId(req as AuthenticatedRequest);
    const token = extractAuthToken(req);

    if (!userId) {
      return res.status(401).json({ error: ERRORS.UNAUTHORIZED });
    }

    await releaseDiscordAccount(userId);
    await settleAfterLinkChange(userId);

    try {
      await clearSupabaseMetadata(userId, token, {
        discord_id: null,
        discord_tag: null,
        discord_avatar: null,
        social_discord: null,
      });
    } catch (metaError) {
      console.error('Error updating Supabase metadata (non-fatal):', metaError);
    }

    res.json({ success: true, message: 'Discord account unlinked successfully' });
  } catch (error) {
    console.error('Unlink Discord Error:', error);
    res.status(500).json({ error: 'Error al desvincular Discord.' });
  }
};

export const requestMsDeviceCode = async (_req: Request, res: Response) => {
  try {
    if (!CLIENT_ID_LIVE && !CLIENT_ID_AZURE) {
      return res.status(500).json({
        error:
          'Las credenciales de autenticación con Microsoft no están configuradas en el servidor.',
      });
    }

    let dataLive: Record<string, unknown> & {
      user_code?: string;
      device_code?: string;
      verification_uri?: string;
      interval?: number;
      expires_in?: number;
      error_description?: string;
      error?: string;
    } = {};

    if (CLIENT_ID_LIVE) {
      const bodyLive = new URLSearchParams({
        client_id: CLIENT_ID_LIVE,
        scope: 'service::user.auth.xboxlive.com::MBI_SSL',
        response_type: 'device_code',
      });

      const rLive = await fetch(URLS.LIVE_DEVICE_CODE, {
        method: 'POST',
        headers: HEADERS.URLENCODED,
        body: bodyLive.toString(),
      });

      dataLive = (await rLive.json()) as typeof dataLive;

      if (rLive.ok && dataLive.user_code && dataLive.device_code) {
        return res.json({
          user_code: dataLive.user_code,
          device_code: dataLive.device_code,
          verification_uri: dataLive.verification_uri ?? 'https://www.microsoft.com/link',
          interval: dataLive.interval ?? 5,
          expires_in: dataLive.expires_in ?? 900,
          isLive: true,
        });
      }
    }

    const bodyAzure = new URLSearchParams({
      client_id: CLIENT_ID_AZURE,
      scope: XBOX_SCOPE,
    });

    const rAzure = await fetch(URLS.AZURE_DEVICE_CODE, {
      method: 'POST',
      headers: HEADERS.URLENCODED,
      body: bodyAzure.toString(),
    });

    const dataAzure = (await rAzure.json()) as Record<string, unknown> & {
      device_code?: string;
      error_description?: string;
      error?: string;
    };

    if (rAzure.ok && dataAzure.device_code) {
      return res.json({ ...dataAzure, isLive: false });
    }

    return res.status(400).json({
      error:
        dataLive.error_description ??
        dataLive.error ??
        dataAzure.error_description ??
        dataAzure.error ??
        'Error al solicitar código de Microsoft',
    });
  } catch (err: unknown) {
    console.error('msDeviceCode error:', err);
    res.status(500).json({ error: 'Error al solicitar el código de dispositivo de Microsoft.' });
  }
};

async function queryDeviceToken(
  deviceCode: string,
  isLive: boolean,
): Promise<{ accessToken: string | null; authError: Record<string, unknown> | null }> {
  const clientId = isLive ? CLIENT_ID_LIVE : CLIENT_ID_AZURE;
  if (!clientId) {
    return {
      accessToken: null,
      authError: {
        error: 'microsoft_auth_not_configured',
        error_description: 'Microsoft Client ID no está configurado en el servidor.',
      },
    };
  }

  const url = isLive ? URLS.LIVE_TOKEN : URLS.AZURE_TOKEN;

  const body = new URLSearchParams({
    client_id: clientId,
    grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
    device_code: deviceCode,
  });

  const response = await fetch(url, {
    method: 'POST',
    headers: HEADERS.URLENCODED,
    body: body.toString(),
  });

  const data = (await response.json()) as Record<string, unknown> & {
    access_token?: string;
    error?: string;
  };

  return {
    accessToken: data.access_token ?? null,
    authError: data.error ? data : null,
  };
}

export const pollMsDeviceToken = async (req: Request, res: Response) => {
  try {
    const { deviceCode, isLive } = req.body;
    if (!deviceCode) {
      return res.status(400).json({ error: 'deviceCode is required' });
    }

    const { accessToken, authError } = await queryDeviceToken(deviceCode, isLive !== false);

    if (accessToken) {
      const authResult = await authenticateMinecraftWithToken(accessToken);
      if (authResult.error) {
        return res.status(400).json({ error: authResult.error });
      }
      return res.json({ success: true, profile: authResult.profile });
    }

    return res.json(authError ?? { error: ERRORS.AUTH_PENDING });
  } catch (err: unknown) {
    console.error('pollMsDeviceToken error:', err);
    res.status(500).json({ error: 'Error al verificar la autorización con Microsoft.' });
  }
};

const isAllowedRedirectUri = (redirectUri: string): boolean => {
  try {
    const { protocol, hostname } = new URL(redirectUri);
    if (protocol === 'https:' || protocol === 'tauri:') return true;
    return protocol === 'http:' && (hostname === 'localhost' || hostname === '127.0.0.1');
  } catch {
    return false;
  }
};

/**
 * Links the Minecraft account of whoever signed in to Microsoft. The server stores the link
 * itself: what the browser writes in its own metadata proves nothing.
 */
export const exchangeMsAuthCode = async (req: Request, res: Response) => {
  try {
    const userId = getAuthUserId(req);
    if (!userId) {
      return res.status(401).json({ error: ERRORS.UNAUTHORIZED });
    }

    const { code, redirectUri, codeVerifier } = req.body as ExchangeMsAuthCodePayload;
    if (!isAllowedRedirectUri(redirectUri)) {
      return res.status(400).json({ error: 'Invalid redirectUri' });
    }

    if (!CLIENT_ID_AZURE) {
      return res.status(500).json({
        error:
          'El Client ID de Microsoft Azure (MICROSOFT_CLIENT_ID) no está configurado en el servidor.',
      });
    }

    const tokenParams: Record<string, string> = {
      client_id: CLIENT_ID_AZURE,
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      code_verifier: codeVerifier,
      scope: XBOX_SCOPE,
    };

    if (process.env.MICROSOFT_CLIENT_SECRET) {
      tokenParams.client_secret = process.env.MICROSOFT_CLIENT_SECRET;
    }

    const body = new URLSearchParams(tokenParams);

    const rMs = await fetch(URLS.AZURE_TOKEN, {
      method: 'POST',
      headers: HEADERS.URLENCODED,
      body: body.toString(),
    });

    const msData = (await rMs.json()) as Record<string, unknown> & {
      access_token?: string;
      error_description?: string;
      error?: string;
    };

    if (!rMs.ok || !msData.access_token) {
      return res.status(400).json({
        error:
          msData.error_description ??
          msData.error ??
          'Error al canjear el código de autorización de Microsoft',
      });
    }

    const { error, profile } = await authenticateMinecraftWithToken(msData.access_token);
    const uuid = normalizeMinecraftUuid(profile?.id);
    const playerName = profile?.name;
    const hasName = typeof playerName === 'string' && isValidMinecraftNick(playerName);
    if (error || !uuid || !hasName) {
      return res.status(400).json({ error: error ?? 'No se pudo obtener el perfil de Minecraft' });
    }

    const previousOwner = await syncMinecraftLink(uuid, playerName, userId);
    await finishMinecraftLink(userId, extractAuthToken(req), uuid, playerName, previousOwner);

    return res.json({ success: true, profile });
  } catch (err: unknown) {
    console.error('exchangeMsAuthCode error:', err);
    res.status(500).json({ error: 'Error al autenticar con Microsoft.' });
  }
};
