import type { TFunction } from 'i18next';
import { z } from 'zod';
import {
  apiErrorResponseSchema,
  messageErrorResponseSchema,
  textErrorResponseSchema,
} from '@crystaltides/shared';

/** A failed API call. `status` is 0 when there was no usable answer. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(code: string, status: number, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

export const API_ERROR_CODES = {
  NETWORK: 'NETWORK_ERROR',
  INVALID_RESPONSE: 'INVALID_RESPONSE',
  SESSION_CHANGED: 'SESSION_CHANGED',
  UNAUTHORIZED: 'UNAUTHORIZED',
  INSUFFICIENT_PERMISSIONS: 'INSUFFICIENT_PERMISSIONS',
  SECOND_FACTOR_REQUIRED: '2FA_REQUIRED',
  ENROLMENT_REQUIRED: '2FA_ENROLLMENT_REQUIRED',
  FOREIGN_SITE: 'FOREIGN_SITE',
} as const;

/** Codes for the older error shapes, which carry only text. */
const STATUS_CODES: Readonly<Record<number, string>> = {
  400: 'INVALID_REQUEST',
  401: API_ERROR_CODES.UNAUTHORIZED,
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  429: 'TOO_MANY_REQUESTS',
};

// The role check answers "Insufficent permissions" (sic), without a code. The cross-site
// guard uses the same status and shape, so only the text tells them apart.
const ROLE_DENIAL = /^insuffic/i;
const CROSS_SITE_DENIAL = /^cross-site/i;

function codeFromStatus(status: number, message: string): string {
  if (status === 403 && ROLE_DENIAL.test(message)) return API_ERROR_CODES.INSUFFICIENT_PERMISSIONS;
  if (status === 403 && CROSS_SITE_DENIAL.test(message)) return API_ERROR_CODES.FOREIGN_SITE;
  return STATUS_CODES[status] ?? (status >= 500 ? 'INTERNAL_ERROR' : 'UNKNOWN_ERROR');
}

const errorDetailsSchema = z.object({
  details: z.union([
    z.string(),
    z
      .array(z.object({ message: z.string() }))
      .transform((issues) => issues.map((issue) => issue.message).join(', ')),
  ]),
});

function textFromBody(body: unknown): string | null {
  const text = textErrorResponseSchema.safeParse(body);
  if (text.success && text.data.error) {
    const details = errorDetailsSchema.safeParse(body);
    return details.success && details.data.details
      ? `${text.data.error}: ${details.data.details}`
      : text.data.error;
  }
  const message = messageErrorResponseSchema.safeParse(body);
  return message.success && message.data.message ? message.data.message : null;
}

/** Turns a refused answer into an ApiError, whichever of the server's error shapes it has. */
export async function readApiError(res: Response, fallbackMessage: string): Promise<ApiError> {
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // Not JSON (a proxy page, an empty body): the status is all there is.
  }

  const envelope = apiErrorResponseSchema.safeParse(body);
  if (envelope.success) {
    const { code, message } = envelope.data.error;
    return new ApiError(code, res.status, message);
  }
  const message = textFromBody(body) ?? fallbackMessage;
  return new ApiError(codeFromStatus(res.status, message), res.status, message);
}

export const API_ERROR_KEYS: Readonly<Record<string, string>> = {
  NETWORK_ERROR: 'api_errors.network',
  INVALID_RESPONSE: 'api_errors.invalid_response',
  SESSION_CHANGED: 'api_errors.session_changed',
  UNAUTHORIZED: 'api_errors.unauthorized',
  AUTH_ERROR: 'api_errors.unauthorized',
  AUTH_REQUIRED: 'api_errors.unauthorized',
  AUTH_UNEXPECTED: 'api_errors.unavailable',
  INSUFFICIENT_PERMISSIONS: 'api_errors.insufficient_permissions',
  FORBIDDEN: 'api_errors.forbidden',
  FOREIGN_SITE: 'api_errors.foreign_site',
  '2FA_REQUIRED': 'api_errors.second_factor_required',
  '2FA_ENROLLMENT_REQUIRED': 'api_errors.second_factor_not_enabled',
  '2FA_NOT_ENABLED': 'api_errors.second_factor_not_enabled',
  '2FA_ALREADY_ENABLED': 'api_errors.second_factor_already_enabled',
  '2FA_SETUP_REQUIRED': 'api_errors.second_factor_setup_required',
  '2FA_NOT_CONFIGURED': 'api_errors.second_factor_unavailable',
  '2FA_TOO_MANY_ATTEMPTS': 'api_errors.too_many_attempts',
  INVALID_TOKEN: 'api_errors.invalid_code',
  INVALID_REQUEST: 'api_errors.invalid_request',
  INVALID_JSON: 'api_errors.invalid_request',
  NOT_FOUND: 'api_errors.not_found',
  CONFLICT: 'api_errors.conflict',
  LAST_OWNER: 'api_errors.last_owner',
  TOO_MANY_REQUESTS: 'api_errors.too_many_requests',
  RATE_LIMIT_EXCEEDED: 'api_errors.too_many_requests',
  INTERNAL_ERROR: 'api_errors.server',
};

/** Text for the user, in their language. Unknown codes and other errors get a generic one. */
export function getApiErrorMessage(t: TFunction, error: unknown): string {
  const key = error instanceof ApiError ? API_ERROR_KEYS[error.code] : undefined;
  return t(key ?? 'api_errors.generic');
}
