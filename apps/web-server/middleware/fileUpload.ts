import type { RequestHandler } from 'express';
import { MulterError } from 'multer';
import { sendError } from '../utils/responseHandler.js';

/** Raised by a `fileFilter` for a type the route does not take. */
export class FileTypeError extends Error {}

const refusal = (error: unknown): [message: string, code: string, status: number] => {
  if (error instanceof FileTypeError) return [error.message, 'INVALID_FILE_TYPE', 400];
  if (error instanceof MulterError && error.code === 'LIMIT_FILE_SIZE') {
    return ['File too large', 'FILE_TOO_LARGE', 413];
  }
  return ['Invalid file upload', 'INVALID_UPLOAD', 400];
};

/**
 * Runs multer and answers its errors here. Files stay in memory, so they always come from
 * what the client sent: the global handler would report them as a failure of the server.
 */
export const receiveFile =
  (upload: RequestHandler): RequestHandler =>
  (req, res, next) =>
    upload(req, res, (error?: unknown) => {
      if (error) sendError(res, ...refusal(error));
      else next();
    });
