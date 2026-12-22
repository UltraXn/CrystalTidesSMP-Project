import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { AuthApiError, AuthRetryableFetchError, type AuthError } from '@supabase/supabase-js';
import type { Request, Response, NextFunction } from 'express';
import {
  authenticateHumanSession,
  authenticateToken,
  require2FA,
  optionalAuthenticateToken,
} from '../../middleware/authMiddleware.js';
import { checkRole, ADMIN_ROLES, STAFF_ROLES } from '../../utils/roleUtils.js';
import supabase from '../../config/supabaseClient.js';

// Mock auditService to avoid external logging overhead
vi.mock('../../services/auditService.js', () => ({
  logSecurityFailure: vi.fn().mockResolvedValue(undefined),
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
      await authenticateToken(mockReq as Request, mockRes as Response, mockNext);

      // Assert
      expect(mockNext).toHaveBeenCalled();
      expect(mockReq.user).toBeDefined();
      expect(mockReq.user?.role).toBe('service');
      expect(mockReq.user?.username).toBe('CrystalBot');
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
      expect(await outcomeOf(authenticateHumanSession)).toBe(401);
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

  describe('require2FA', () => {
    it('returns 401 if req.user is missing', async () => {
      // Arrange
      mockReq.user = undefined;

      // Act
      await require2FA(mockReq as Request, mockRes as Response, mockNext);

      // Assert
      expect(mockRes.status).toHaveBeenCalledWith(401);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('passes through if user does not have 2FA enabled', async () => {
      // Arrange
      mockReq.user = {
        id: 'user-1',
        email: 'u@test.com',
        username: 'User1',
        role: 'user',
        avatar_url: '',
        app_metadata: { two_factor_enabled: false },
      };

      // Act
      await require2FA(mockReq as Request, mockRes as Response, mockNext);

      // Assert
      expect(mockNext).toHaveBeenCalled();
    });

    it('returns 403 if user is admin but has not enrolled in 2FA', async () => {
      // Arrange
      mockReq.user = {
        id: 'admin-1',
        email: 'admin@test.com',
        username: 'Admin1',
        role: 'admin',
        avatar_url: '',
        app_metadata: { two_factor_enabled: false },
      };

      // Act
      await require2FA(mockReq as Request, mockRes as Response, mockNext);

      // Assert
      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('returns 403 if 2FA is enabled but no admin token provided', async () => {
      // Arrange
      mockReq.user = {
        id: 'admin-1',
        email: 'admin@test.com',
        username: 'Admin1',
        role: 'admin',
        avatar_url: '',
        app_metadata: { two_factor_enabled: true },
      };

      // Act
      await require2FA(mockReq as Request, mockRes as Response, mockNext);

      // Assert
      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: '2FA_REQUIRED',
          }),
        }),
      );
      expect(mockNext).not.toHaveBeenCalled();
    });
  });

  describe('checkRole', () => {
    it('returns 403 if user role is not in allowedRoles', () => {
      // Arrange
      mockReq.user = {
        id: 'user-2',
        email: 'u2@test.com',
        username: 'StandardUser',
        role: 'user',
        avatar_url: '',
      };
      const middleware = checkRole(ADMIN_ROLES);

      // Act
      middleware(mockReq as Request, mockRes as Response, mockNext);

      // Assert
      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({ error: 'Insufficent permissions' });
      expect(mockNext).not.toHaveBeenCalled();
    });

    it('calls next() if user role is in allowedRoles', () => {
      // Arrange
      mockReq.user = {
        id: 'admin-2',
        email: 'a2@test.com',
        username: 'AdminUser',
        role: 'admin',
        avatar_url: '',
      };
      const middleware = checkRole(ADMIN_ROLES);

      // Act
      middleware(mockReq as Request, mockRes as Response, mockNext);

      // Assert
      expect(mockNext).toHaveBeenCalled();
    });

    it('grants access to staff roles when checked against STAFF_ROLES', () => {
      // Arrange
      mockReq.user = {
        id: 'mod-1',
        email: 'mod@test.com',
        username: 'ModUser',
        role: 'moderator',
        avatar_url: '',
      };
      const middleware = checkRole(STAFF_ROLES);

      // Act
      middleware(mockReq as Request, mockRes as Response, mockNext);

      // Assert
      expect(mockNext).toHaveBeenCalled();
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
      const staffMiddleware = checkRole(STAFF_ROLES);
      staffMiddleware(mockReq as Request, mockRes as Response, staffNext);

      expect(mockRes.status).toHaveBeenCalledWith(403);
      expect(mockRes.json).toHaveBeenCalledWith({ error: 'Insufficent permissions' });
      expect(staffNext).not.toHaveBeenCalled();
    });
  });
});
