import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { vi } from 'vitest';
import type { User } from '@supabase/supabase-js';
import supabase from '../../config/supabaseClient.js';
import { factorIdOf, signAdminToken } from '../../services/twoFactorService.js';
import { FakeSupabase } from './fakeSupabase.js';

interface SignInOptions {
  username?: string;
  id?: string;
  /** false: the account never set up its second factor. */
  enrolled?: boolean;
  /** Database to sign in to, when the test already has one. */
  db?: FakeSupabase;
}

let addressNumber = 0;
/** Each person comes from their own address, so the general limiter stays out of the way. */
const nextAddress = () => {
  addressNumber += 1;
  return `198.51.${addressNumber >> 8}.${addressNumber & 255}`;
};

/**
 * Authenticates supertest requests as a user whose profiles.role is `role`,
 * with 2FA enrolled and a valid admin session. Writes through the shared
 * Supabase client (system_logs included) land in the returned fake db.
 * Restore with vi.restoreAllMocks().
 */
export function signInAs(
  role: string,
  { username = `${role}-user`, id, enrolled = true, db = new FakeSupabase() }: SignInOptions = {},
) {
  const userId = id ?? crypto.randomUUID();
  const user = {
    id: userId,
    email: `${username}@example.test`,
    app_metadata: { two_factor_enabled: enrolled },
    user_metadata: {},
  } as unknown as User;

  vi.spyOn(supabase.auth, 'getUser').mockResolvedValue({
    data: { user },
    error: null,
  } as Awaited<ReturnType<typeof supabase.auth.getUser>>);

  const ciphertext = `sealed-${crypto.randomUUID()}`;
  db.rows('profiles').push({ id: userId, username, role, avatar_url: '' });
  if (enrolled) {
    db.rows('user_totp_secrets').push({ user_id: userId, secret_ciphertext: ciphertext });
  }
  vi.spyOn(supabase, 'from').mockImplementation(db.from as unknown as typeof supabase.from);

  // A fresh bearer per sign-in: authenticateToken caches users by token.
  const sessionId = crypto.randomUUID();
  const session = {
    'X-Forwarded-For': nextAddress(),
    Authorization: `Bearer ${jwt.sign({ sub: userId, session_id: sessionId }, 'supabase-test-key')}`,
  };
  const adminToken = signAdminToken({
    userId,
    role,
    sessionId,
    factorId: factorIdOf(ciphertext),
  });
  const headers = { ...session, 'x-admin-token': adminToken };
  return { headers, session, db, userId, sessionId };
}
