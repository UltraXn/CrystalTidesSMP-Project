import { Response } from 'express';
import type { ApiMeta } from '@crystaltides/shared';
import { getRequestId } from '../middleware/requestId.js';

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: ApiMeta;
}

/** Adds the request id to `meta`, or leaves it out when there is nothing to report. */
const buildMeta = (res: Response, meta?: ApiMeta): ApiMeta | undefined => {
  const requestId = getRequestId(res);
  return requestId ? { ...meta, requestId } : meta;
};

export const sendSuccess = <T>(
  res: Response,
  data: T,
  message?: string,
  meta?: ApiResponse<T>['meta'],
) => {
  return res.status(200).json({
    success: true,
    message,
    data,
    meta: buildMeta(res, meta),
  });
};

/** A logged text that quotes the request must not look like another entry. */
const toSingleLine = (text: string): string => text.replace(/[\n\r]/g, '');

export const sendError = (
  res: Response,
  message: string,
  code: string = 'INTERNAL_ERROR',
  statusCode: number = 500,
  details?: unknown,
) => {
  if (statusCode >= 500) {
    const requestId = getRequestId(res) ?? 'unknown';
    console.error(
      `[Server Error ${statusCode}] code=${code} requestId=${requestId}:`,
      typeof details === 'string' ? toSingleLine(details) : (details ?? toSingleLine(message)),
    );
  }

  // In production-ready systems, 5xx errors MUST NEVER leak internal messages, stacks, or database details to clients
  const safeMessage = statusCode >= 500 ? 'Internal server error' : message;
  const safeDetails = statusCode >= 500 ? undefined : details;

  return res.status(statusCode).json({
    success: false,
    error: {
      code,
      message: safeMessage,
      details: safeDetails,
    },
    meta: buildMeta(res),
  });
};

export const sendInternalError = (res: Response, err?: unknown) => {
  return sendError(res, 'Internal server error', 'INTERNAL_ERROR', 500, err);
};
