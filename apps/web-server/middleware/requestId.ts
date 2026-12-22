import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

/**
 * Gives each request a random id, so an error a user reports can be found in the logs.
 * An id sent by the client is ignored: it would let anyone forge log entries.
 */
export const requestId = (_req: Request, res: Response, next: NextFunction): void => {
  const id = randomUUID();
  res.locals.requestId = id;
  res.setHeader('X-Request-Id', id);
  next();
};

/** Undefined for responses that did not go through the middleware. */
export const getRequestId = (res: Response): string | undefined => {
  const id: unknown = res.locals?.requestId;
  return typeof id === 'string' ? id : undefined;
};
