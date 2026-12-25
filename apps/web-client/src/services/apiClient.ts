import type { z } from 'zod';
import { API_URL } from '../utils/apiConfig';
import { API_ERROR_CODES, ApiError, readApiError } from './apiError';
import { getSessionEpoch } from './sessionScope';
import { supabase } from './supabaseClient';

/** `admin` marks the operations of the panel, which also need the second factor. */
export type ApiAuth = 'public' | 'session' | 'admin';

export interface ApiRequestOptions extends Omit<RequestInit, 'headers' | 'credentials'> {
  auth: ApiAuth;
  headers?: Record<string, string>;
}

// `%2e` counts as a dot: browsers resolve encoded dot segments too.
const DOT_SEGMENT = /^(?:\.|%2e){1,2}$/i;

/** The session must not leave for another host or for a path outside the API. */
function assertApiPath(path: string): void {
  const [pathname] = path.split(/[?#]/, 1);
  const isRelativeToApi = /^\/(?!\/)[^\\\s]*$/.test(pathname);
  if (!isRelativeToApi || pathname.split('/').some((segment) => DOT_SEGMENT.test(segment))) {
    throw new TypeError(`Not an API path: ${path}`);
  }
}

async function getCredentials(access: ApiAuth): Promise<Record<string, string>> {
  if (access === 'public') return {};
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new ApiError(API_ERROR_CODES.UNAUTHORIZED, 401, 'No session');
  return { Authorization: `Bearer ${token}` };
}

async function send(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(`${API_URL}${path}`, init);
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new ApiError(API_ERROR_CODES.NETWORK, 0, 'Network error', { cause: error });
  }
}

async function readBody(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch (error) {
    throw new ApiError(API_ERROR_CODES.INVALID_RESPONSE, res.status, 'The answer is not JSON', {
      cause: error,
    });
  }
}

/**
 * Sends a request and returns the body without checking its shape. Only for operations
 * that have no contract in @crystaltides/shared yet; the rest use `apiRequest`.
 */
export async function requestJson(
  path: string,
  { auth, headers, ...init }: ApiRequestOptions,
  fallbackMessage = 'Request failed',
): Promise<unknown> {
  assertApiPath(path);
  const epoch = getSessionEpoch();
  const assertSameSession = () => {
    if (auth !== 'public' && epoch !== getSessionEpoch()) {
      throw new ApiError(API_ERROR_CODES.SESSION_CHANGED, 0, 'The session changed');
    }
  };

  const credentials = await getCredentials(auth);
  assertSameSession();
  const res = await send(path, {
    ...init,
    headers: {
      ...(typeof init.body === 'string' ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
      ...credentials,
    },
    // The API is on another origin: without this the browser neither stores nor sends the
    // cookie of the second factor.
    credentials: auth === 'public' ? 'omit' : 'include',
  });

  try {
    if (!res.ok) throw await readApiError(res, fallbackMessage);
    return await readBody(res);
  } finally {
    // Also replaces an error: a 401 meant for the previous user says nothing about this one.
    assertSameSession();
  }
}

/** Sends a request and validates the whole body with the contract of the operation. */
export async function apiRequest<T>(
  path: string,
  schema: z.ZodType<T>,
  options: ApiRequestOptions,
): Promise<T> {
  const body = await requestJson(path, options);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError(API_ERROR_CODES.INVALID_RESPONSE, 0, 'The answer breaks its contract', {
      cause: parsed.error,
    });
  }
  return parsed.data;
}
