import crypto from 'node:crypto';
import { Request, Response, NextFunction, type RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import type { AuthError } from '@supabase/supabase-js';
import type { Permission } from '@crystaltides/shared';
import supabase from '../config/supabaseClient.js';
import { sendError } from '../utils/responseHandler.js';
import { auditOperation, logSecurityFailure } from '../services/auditService.js';
import { authorize, type AccessDenial } from '../services/authorizationService.js';
import { SERVICE_ROLE } from '../utils/roleUtils.js';

type CachedUser = NonNullable<Express.Request['user']>;

interface ProfileRecord {
  username?: string | null;
  role?: string | null;
  avatar_url?: string | null;
}

interface SupabaseAuthUser {
  id: string;
  email?: string;
  user_metadata?: {
    full_name?: string;
    [key: string]: unknown;
  };
  app_metadata: Record<string, unknown>;
}

const AUTH_CONSTANTS = {
  CACHE_TTL_MS: 60_000,
  DEFAULT_ROLE: 'user',
  DEFAULT_USERNAME: 'Unknown',
  BOT_SYSTEM_ID: 'bot_system_id',
  BOT_EMAIL: 'bot@crystaltidessmp.net',
  BOT_USERNAME: 'CrystalBot',
  AUTH_HEADER: 'authorization',
} as const;

const ERROR_MESSAGES = {
  NO_TOKEN: 'No authentication token provided',
  UNAUTHORIZED: 'Unauthorized',
  AUTH_FAILED: 'Auth failed',
  AUTH_REQUIRED: 'Authentication required',
  HUMAN_SESSION_REQUIRED: 'A player session is required',
  SECURITY_LOG_FAILED: 'Failed to log security event:',
  UNKNOWN_ERROR: 'Unknown error',
} as const;

const ERROR_CODES = {
  AUTH_ERROR: 'AUTH_ERROR',
  AUTH_UNEXPECTED: 'AUTH_UNEXPECTED',
  AUTH_REQUIRED: 'AUTH_REQUIRED',
  HUMAN_SESSION_REQUIRED: 'HUMAN_SESSION_REQUIRED',
} as const;

const DENIAL_MESSAGES: Readonly<Record<AccessDenial, string>> = {
  INSUFFICIENT_PERMISSIONS: 'Insufficient permissions',
  '2FA_ENROLLMENT_REQUIRED': 'Set up 2FA to continue',
  '2FA_REQUIRED': '2FA Verification Required',
};

/** PostgREST: `single()` found no row, so the account has no profile. */
const NO_ROWS_CODE = 'PGRST116';

const MAX_TOKEN_CACHE_SIZE = 1000;

// 60s in-memory token cache to eliminate Supabase HTTP roundtrip on repeated requests
const tokenCache = new Map<string, { user: CachedUser; exp: number }>();

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers[AUTH_CONSTANTS.AUTH_HEADER];
  if (typeof authHeader !== 'string') {
    return null;
  }
  if (!authHeader.toLowerCase().startsWith('bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  return token || null;
}

function isBotApiKey(token: string): boolean {
  const botApiKey = process.env.BOT_API_KEY ?? process.env.SERVER_API_KEY;
  if (!botApiKey || !token) {
    return false;
  }
  const tokenBuf = Buffer.from(token);
  const keyBuf = Buffer.from(botApiKey);
  if (tokenBuf.length !== keyBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(tokenBuf, keyBuf);
}

function createBotUser(): CachedUser {
  return {
    id: AUTH_CONSTANTS.BOT_SYSTEM_ID,
    email: AUTH_CONSTANTS.BOT_EMAIL,
    username: AUTH_CONSTANTS.BOT_USERNAME,
    // Not an admin: routes must grant SERVICE_ROLE explicitly (see roleUtils).
    role: SERVICE_ROLE,
    avatar_url: '',
    app_metadata: { two_factor_enabled: false },
  };
}

function getCachedUser(token: string): CachedUser | null {
  const cached = tokenCache.get(token);
  if (!cached) {
    return null;
  }
  if (cached.exp <= Date.now()) {
    tokenCache.delete(token);
    return null;
  }
  return cached.user;
}

function setCachedUser(token: string, user: CachedUser): void {
  if (tokenCache.size >= MAX_TOKEN_CACHE_SIZE) {
    const oldestKey = tokenCache.keys().next().value;
    if (oldestKey) {
      tokenCache.delete(oldestKey);
    }
  }
  tokenCache.set(token, {
    user,
    exp: Date.now() + AUTH_CONSTANTS.CACHE_TTL_MS,
  });
}

/**
 * Supabase also reports outages (5xx, no network) and rate limits as errors. Only these
 * statuses mean the token itself was refused: expired, revoked or signed out.
 */
function isSessionRejected(status: number | undefined): boolean {
  return status === 400 || status === 401 || status === 403;
}

/** No answer about the token: no network, rate limited or down. */
function isAuthUnavailable(status: number | undefined): boolean {
  return status === 0 || status === 429 || (status !== undefined && status >= 500);
}

/** `mustRead`: an unreadable profile is a failure, not an account without privileges. */
async function fetchProfile(userId: string, mustRead: boolean): Promise<ProfileRecord | null> {
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('username, role, avatar_url')
    .eq('id', userId)
    .single();

  if (mustRead && error && error.code !== NO_ROWS_CODE) throw error;
  return profile as ProfileRecord | null;
}

/** Only call it with a token Supabase has just accepted: nothing here checks its signature. */
function readSessionId(token: string): string | undefined {
  const claims = jwt.decode(token);
  const sessionId: unknown = typeof claims === 'object' ? claims?.session_id : undefined;
  return typeof sessionId === 'string' ? sessionId : undefined;
}

function buildCachedUser(
  user: SupabaseAuthUser,
  profile: ProfileRecord | null,
  token: string,
): CachedUser {
  const username =
    profile?.username ??
    user.user_metadata?.full_name ??
    user.email?.split('@')[0] ??
    AUTH_CONSTANTS.DEFAULT_USERNAME;

  return {
    id: user.id,
    email: user.email,
    username,
    role: profile?.role ?? AUTH_CONSTANTS.DEFAULT_ROLE,
    avatar_url: profile?.avatar_url ?? '',
    session_id: readSessionId(token),
    app_metadata: user.app_metadata,
  };
}

function logSecurityEvent(req: Request, message: string, isSuspicious: boolean): void {
  logSecurityFailure(req, message, isSuspicious).catch((err: unknown) => {
    console.error(ERROR_MESSAGES.SECURITY_LOG_FAILED, err);
  });
}

interface AuthenticationOptions {
  /** Reuses an identity for 60 s. Never for a route that needs a permission. */
  useCache: boolean;
  /** Accepts the bot API key. */
  allowService?: boolean;
}

function refuseService(req: Request, res: Response): Response {
  logSecurityEvent(req, ERROR_MESSAGES.HUMAN_SESSION_REQUIRED, true);
  return sendError(
    res,
    ERROR_MESSAGES.HUMAN_SESSION_REQUIRED,
    ERROR_CODES.HUMAN_SESSION_REQUIRED,
    403,
  );
}

type Identity = { user: CachedUser } | { user: null; error: AuthError | null };

/** Asks Supabase whose token it is and reads the profile. Throws when it cannot know. */
async function fetchIdentity(token: string, mustReadProfile: boolean): Promise<Identity> {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);
  if (error || !user) return { user: null, error };

  const profile = await fetchProfile(user.id, mustReadProfile);
  return { user: buildCachedUser(user as SupabaseAuthUser, profile, token) };
}

function refuseSession(
  req: Request,
  res: Response,
  token: string,
  error: AuthError | null,
): Response {
  console.error('Auth error:', error);
  if (isSessionRejected(error?.status)) {
    tokenCache.delete(token);
  }
  logSecurityEvent(req, ERROR_MESSAGES.UNAUTHORIZED, false);
  if (isAuthUnavailable(error?.status)) {
    return sendError(res, ERROR_MESSAGES.AUTH_FAILED, ERROR_CODES.AUTH_UNEXPECTED, 503, error);
  }
  return sendError(res, ERROR_MESSAGES.UNAUTHORIZED, ERROR_CODES.AUTH_ERROR, 401, error);
}

const authenticateRequest = async (
  req: Request,
  res: Response,
  next: NextFunction,
  { useCache, allowService = false }: AuthenticationOptions,
): Promise<void | Response> => {
  const token = extractBearerToken(req);

  if (!token) {
    logSecurityEvent(req, ERROR_MESSAGES.NO_TOKEN, false);
    return sendError(res, ERROR_MESSAGES.NO_TOKEN, ERROR_CODES.AUTH_ERROR, 401);
  }

  try {
    if (isBotApiKey(token)) {
      if (!allowService) return refuseService(req, res);
      req.user = createBotUser();
      return next();
    }

    const cachedUser = useCache ? getCachedUser(token) : null;
    if (cachedUser) {
      req.user = cachedUser;
      return next();
    }

    const identity = await fetchIdentity(token, !useCache);
    if (!identity.user) return refuseSession(req, res, token, identity.error);

    if (useCache) {
      setCachedUser(token, identity.user);
      req.user = identity.user;
    } else {
      req.user = { ...identity.user, revalidated: true };
    }
    next();
  } catch (err: unknown) {
    const errorDetail = err instanceof Error ? err.message : ERROR_MESSAGES.UNKNOWN_ERROR;
    console.error('Unexpected auth error:', errorDetail);
    logSecurityEvent(req, ERROR_MESSAGES.AUTH_FAILED, true);
    return sendError(res, ERROR_MESSAGES.AUTH_FAILED, ERROR_CODES.AUTH_UNEXPECTED, 503, err);
  }
};

/**
 * For a person's own operations. Its role may be up to 60 s old, so it is only good for
 * display: anything that needs a permission uses `adminOperation` or `authorize`.
 */
export const authenticateToken = (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void | Response> => authenticateRequest(req, res, next, { useCache: true });

/**
 * Always checks the session and the role with Supabase, because the 60s cache can outlive
 * a token that expired or was revoked. It never adds or renews a cached identity, but
 * drops one whose session was refused.
 */
export const authenticateHumanSession = (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void | Response> => authenticateRequest(req, res, next, { useCache: false });

/** The only way in for the bot API key. The route decides what the bot may do there. */
export const authenticateHumanOrService = (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void | Response> =>
  authenticateRequest(req, res, next, { useCache: false, allowService: true });

export const sendAccessDenied = (res: Response, code: AccessDenial): Response =>
  sendError(res, DENIAL_MESSAGES[code], code, 403);

/** Needs `permission` and a verified second factor. Goes after a fresh authentication. */
export const requirePermission =
  (permission: Permission): RequestHandler =>
  async (req, res, next) => {
    if (!req.user) {
      logSecurityEvent(req, ERROR_MESSAGES.AUTH_REQUIRED, false);
      sendError(res, ERROR_MESSAGES.AUTH_REQUIRED, ERROR_CODES.AUTH_REQUIRED, 401);
      return;
    }

    const decision = await authorize(req, permission);
    if (!decision.granted) {
      logSecurityEvent(req, `${DENIAL_MESSAGES[decision.code]} (${permission})`, true);
      sendAccessDenied(res, decision.code);
      return;
    }
    auditOperation(req, res, permission);
    next();
  };

/** Every route of the panel starts with this: session, role and second factor, all fresh. */
export const adminOperation = (permission: Permission): RequestHandler[] => [
  authenticateHumanSession,
  requirePermission(permission),
];

/**
 * Optional authentication: Populates req.user if a valid token is present,
 * but DOES NOT fail if the token is missing or invalid. It skips the identity cache,
 * because some public routes show more to whoever holds a permission.
 */
export const optionalAuthenticateToken = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  const token = extractBearerToken(req);

  if (!token) {
    return next();
  }

  try {
    if (isBotApiKey(token)) {
      req.user = createBotUser();
      return next();
    }

    const { user } = await fetchIdentity(token, true);
    if (user) req.user = { ...user, revalidated: true };
    next();
  } catch {
    // Silently continue for optional auth
    next();
  }
};
