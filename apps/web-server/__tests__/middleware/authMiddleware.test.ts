import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { AuthApiError, AuthRetryableFetchError, type AuthError } from '@supabase/supabase-js';
import type { Request, Response, NextFunction } from 'express';
import {
  authenticateHumanOrService,
  authenticateHumanSession,
  authenticateToken,
  optionalAuthenticateToken,
  requirePermission,
} from '../../middleware/authMiddleware.js';
import supabase from '../../config/supabaseClient.js';
import { signInAs } from '../helpers/signInAs.js';

// Mock auditService to avoid external logging overhead
vi.mock('../../services/auditService.js', () => ({
  logSecurityFailure: vi.fn().mockResolvedValue(undefined),
  auditOperation: vi.fn(),
}));

interface MockUser {
  id: string;
  username?: string;
  role: string;
  email?: string;
  avatar_url?: string;
  app_metadata?: {
    two_factor_enabled?: boolean;
    [key: string]: unknown;
  };
}

interface MockRequest extends Partial<Request> {
  user?: MockUser;
}

describe('Auth Middleware Suite', () => {
  let mockReq: MockRequest;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    vi.clearAllMocks();
    mockReq = {
      headers: {},
      ip: '127.0.0.1',
      originalUrl: '/api/test',
    };
    mockRes = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis(),
    };
    mockNext = vi.fn();
  });

  describe('authenticateToken', () => {
    it('returns 401 if no Authorization header is provided', async () => {
      // Arrange
      mockReq.headers = {};

      // Act
      await authenticateToken(mockReq as Request, mockRes as Response, mockNext);

      // Assert
      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: 'AUTH_ERROR',
            message: 'No authentication token provided',
          }),
        }),
      );
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('authenticates system bot when token matches BOT_API_KEY', async () => {
      // Arrange
      process.env.BOT_API_KEY = 'test-bot-key';
      mockReq.headers = { authorization: 'Bearer test-bot-key' };

      // Act
      await authenticateHumanOrService(mockReq as Request, mockRes as Response, mockNext);

      // Assert
      expect(mockNext).toHaveBeenCalled();
      expect(mockReq.user).toBeDefined();
      expect(mockReq.user?.role).toBe('service');
      expect(mockReq.user?.username).toBe('CrystalBot');
    });

    it('refuses the bot where the route did not ask for it', async () => {
      process.env.BOT_API_KEY = 'test-bot-key';
      mockReq.headers = { authorization: 'Bearer test-bot-key' };

      await authenticateToken(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockReq.user).toBeUndefined();
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('returns 401 when Supabase rejects token', async () => {
      // Arrange
      mockReq.headers = { authorization: 'Bearer invalid-token-xyz' };
      vi.spyOn(supabase.auth, 'getUser').mockResolvedValueOnce({
        data: { user: null },
        error: { message: 'Invalid JWT' } as unknown as import('@supabase/supabase-js').AuthError,
      });

      // Act
      await authenticateToken(mockReq as Request, mockRes as Response, mockNext);

      // Assert
      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('returns 503 when Supabase suffers an unexpected outage or network failure', async () => {
      // Arrange
      mockReq.headers = { authorization: 'Bearer some-user-token' };
      vi.spyOn(supabase.auth, 'getUser').mockRejectedValueOnce(
        new Error('Supabase network connection timeout'),
      );

      // Act
      await authenticateToken(mockReq as Request, mockRes as Response, mockNext);

      // Assert
      expect(mockRes.status).toHaveBeenCalledWith(503);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('successfully authenticates valid user and populates req.user', async () => {
      // Arrange
      const token = 'valid-token-for-user-1';
      mockReq.headers = { authorization: `Bearer ${token}` };

      vi.spyOn(supabase.auth, 'getUser').mockResolvedValueOnce({
        data: {
          user: {
            id: 'user-uuid-1',
            email: 'player@crystaltides.net',
            user_metadata: { full_name: 'Alex' },
            app_metadata: { provider: 'email' },
          } as unknown as import('@supabase/supabase-js').User,
        },
        error: null,
      });

      // Mock profiles table lookup
      vi.spyOn(supabase, 'from').mockReturnValueOnce({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValueOnce({
          data: {
            username: 'AlexCrystal',
            role: 'developer',
            avatar_url: 'https://example.com/alex.png',
          },
          error: null,
        }),
      } as unknown as ReturnType<typeof supabase.from>);

      // Act
      await authenticateToken(mockReq as Request, mockRes as Response, mockNext);

      // Assert
      expect(mockNext).toHaveBeenCalled();
      expect(mockReq.user).toBeDefined();
      expect(mockReq.user?.id).toBe('user-uuid-1');
      expect(mockReq.user?.username).toBe('AlexCrystal');
      expect(mockReq.user?.role).toBe('developer');
    });
  });

  describe('optionalAuthenticateToken', () => {
    it('passes through and calls next() without error if no token is present', async () => {
      // Arrange
      mockReq.headers = {};

      // Act
      await optionalAuthenticateToken(mockReq as Request, mockRes as Response, mockNext);

      // Assert
      expect(mockNext).toHaveBeenCalled();
      expect(mockReq.user).toBeUndefined();
    });
  });

  describe('authenticateHumanSession', () => {
    const sessionOf = (id: string) => ({
      data: {
        user: {
          id,
          user_metadata: {},
          app_metadata: {},
        } as unknown as import('@supabase/supabase-js').User,
      },
      error: null,
    });
    const failure = (error: AuthError) => ({ data: { user: null }, error });
    const expired = failure(new AuthApiError('token is expired', 403, 'bad_jwt'));
    const getUserReturns = (result: ReturnType<typeof sessionOf> | typeof expired) =>
      vi.spyOn(supabase.auth, 'getUser').mockResolvedValue(result);
    /** Status the middleware answers with, or 'next' when it lets the request through. */
    const outcomeOf = async (middleware: typeof authenticateToken) => {
      const next = vi.fn();
      const status = vi.fn().mockReturnThis();
      const res = { status, json: vi.fn().mockReturnThis() } as unknown as Response;
      await middleware({ ...mockReq, user: undefined } as unknown as Request, res, next);
      return next.mock.calls.length > 0 ? 'next' : status.mock.calls[0][0];
    };

    beforeEach(() => {
      vi.spyOn(supabase, 'from').mockReturnValue({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: null, error: null }),
      } as unknown as ReturnType<typeof supabase.from>);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('does not extend the cached identity that other routes rely on', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      const start = Date.now();
      mockReq.headers = { authorization: 'Bearer cached-at-second-0' };
      getUserReturns(sessionOf('user-uuid-4'));
      expect(await outcomeOf(authenticateToken)).toBe('next');

      vi.setSystemTime(start + 55_000);
      expect(await outcomeOf(authenticateHumanSession)).toBe('next');
      getUserReturns(expired);

      vi.setSystemTime(start + 61_000);
      expect(await outcomeOf(authenticateToken)).toBe(401);
    });

    it('does not cache an identity on its own', async () => {
      mockReq.headers = { authorization: 'Bearer never-cached' };
      getUserReturns(sessionOf('user-uuid-5'));
      expect(await outcomeOf(authenticateHumanSession)).toBe('next');

      getUserReturns(expired);
      expect(await outcomeOf(authenticateToken)).toBe(401);
    });

    it('drops the cached identity once Supabase rejects the session', async () => {
      mockReq.headers = { authorization: 'Bearer rejected-while-cached' };
      getUserReturns(sessionOf('user-uuid-6'));
      expect(await outcomeOf(authenticateToken)).toBe('next');

      getUserReturns(expired);
      expect(await outcomeOf(authenticateHumanSession)).toBe(401);
      expect(await outcomeOf(authenticateToken)).toBe(401);
    });

    it.each([
      ['the network fails', new AuthRetryableFetchError('fetch failed', 0)],
      ['Supabase is down', new AuthRetryableFetchError('HTTP 503', 503)],
      ['Supabase rate limits us', new AuthApiError('rate limit', 429, 'over_request_rate_limit')],
    ])('keeps the cached identity for other routes when %s', async (reason, error) => {
      mockReq.headers = { authorization: `Bearer cached-while ${reason}` };
      getUserReturns(sessionOf('user-uuid-7'));
      expect(await outcomeOf(authenticateToken)).toBe('next');

      getUserReturns(failure(error));
      // Not a 401: the session may be fine, and the client must not send anybody to log in.
      expect(await outcomeOf(authenticateHumanSession)).toBe(503);
      expect(await outcomeOf(authenticateToken)).toBe('next');
    });

    it('revalidates a cached identity while authenticateToken keeps using the cache', async () => {
      mockReq.headers = { authorization: 'Bearer cached-then-expired' };
      const getUser = vi
        .spyOn(supabase.auth, 'getUser')
        .mockResolvedValueOnce(sessionOf('user-uuid-2'))
        .mockResolvedValue(expired);

      await authenticateToken(mockReq as Request, mockRes as Response, mockNext);
      await authenticateToken(mockReq as Request, mockRes as Response, mockNext);
      expect(getUser).toHaveBeenCalledTimes(1);
      expect(mockNext).toHaveBeenCalledTimes(2);

      const humanNext = vi.fn();
      await authenticateHumanSession(mockReq as Request, mockRes as Response, humanNext);

      expect(getUser).toHaveBeenCalledTimes(2);
      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(humanNext).not.toHaveBeenCalled();
    });

    it('accepts a live session', async () => {
      mockReq.headers = { authorization: 'Bearer live-human-session' };
      vi.spyOn(supabase.auth, 'getUser').mockResolvedValue(sessionOf('user-uuid-3'));

      await authenticateHumanSession(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalledTimes(1);
      expect(mockReq.user?.id).toBe('user-uuid-3');
    });

    it('rejects the bot API key', async () => {
      process.env.BOT_API_KEY = 'test-bot-key';
      mockReq.headers = { authorization: 'Bearer test-bot-key' };

      await authenticateHumanSession(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockReq.user).toBeUndefined();
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('requirePermission', () => {
    // Which role holds what is in adminPermissions.test.ts, against the real routes.
    const requirePanel = requirePermission('panel.access');

    it('returns 401 if req.user is missing', async () => {
      mockReq.user = undefined;

      await requirePanel(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('never trusts an identity that may come from the cache', async () => {
      const { headers } = signInAs('owner');
      mockReq.headers = {
        authorization: headers.Authorization,
        'x-admin-token': headers['x-admin-token'],
      };

      await authenticateToken(mockReq as Request, mockRes as Response, vi.fn());
      await requirePanel(mockReq as Request, mockRes as Response, mockNext);
      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockNext).not.toHaveBeenCalled();

      await authenticateHumanSession(mockReq as Request, mockRes as Response, vi.fn());
      await requirePanel(mockReq as Request, mockRes as Response, mockNext);
      expect(mockNext).toHaveBeenCalledOnce();
      vi.restoreAllMocks();
    });
  });

  describe('optionalAuthenticateToken', () => {
    it('assigns role "service" (not owner) when bot API key is provided and gets rejected by staff routes', async () => {
      process.env.BOT_API_KEY = 'test-bot-key';
      mockReq.headers = { authorization: 'Bearer test-bot-key' };

      await optionalAuthenticateToken(mockReq as Request, mockRes as Response, mockNext);

      expect(mockNext).toHaveBeenCalled();
      expect(mockReq.user).toBeDefined();
      expect(mockReq.user?.role).toBe('service');
      expect(mockReq.user?.role).not.toBe('owner');

      const staffNext = vi.fn();
      await requirePermission('panel.access')(mockReq as Request, mockRes as Response, staffNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(staffNext).not.toHaveBeenCalled();
    });
  });
});
