import type { Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { sendError } from '../utils/responseHandler.js';

describe('sendError', () => {
  it.each([
    ['message', undefined],
    ['details', 'bad id\r\n[Server Error 500] forged'],
  ])('logs %s with line breaks as a single entry', (_field, details) => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = { locals: {}, status: vi.fn().mockReturnThis(), json: vi.fn() };

    sendError(
      res as unknown as Response,
      'bad id\r\n[Server Error 500] forged',
      'FAILED',
      500,
      details,
    );

    expect(log.mock.calls[0][1]).toBe('bad id[Server Error 500] forged');
    log.mockRestore();
  });
});
