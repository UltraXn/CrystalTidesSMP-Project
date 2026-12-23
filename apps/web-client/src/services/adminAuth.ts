import { requestJson } from './apiClient';

/**
 * The second factor lives in an HttpOnly cookie that scripts cannot read. A request of the
 * panel only has to let the browser send it, with `credentials: 'include'`.
 */
export const getAuthHeaders = (sessionToken: string | null): Record<string, string> =>
  sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {};

const CLOSE_TIMEOUT_MS = 2000;

/** Not a secret: only that this browser may still hold the cookie, whatever the role is now. */
const SESSION_MARK = 'admin_session_open';
export const rememberAdminSession = (): void => localStorage.setItem(SESSION_MARK, 'true');
export const hasAdminSession = (): boolean => localStorage.getItem(SESSION_MARK) !== null;

/**
 * Removes that cookie. Best effort: the server ties it to the Supabase session, so it is
 * useless as soon as the session closes.
 */
export async function closeAdminSession(): Promise<void> {
  try {
    await requestJson('/auth/2fa/logout', {
      auth: 'session',
      method: 'POST',
      signal: AbortSignal.timeout(CLOSE_TIMEOUT_MS),
    });
    localStorage.removeItem(SESSION_MARK);
  } catch (error) {
    console.warn('The second factor cookie could not be removed:', error);
  }
}
