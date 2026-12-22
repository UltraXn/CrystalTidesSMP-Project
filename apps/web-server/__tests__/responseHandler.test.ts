import type { Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { sendError } from '../utils/responseHandler.js';

describe('sendError', () => {
  it('logs a message with line breaks as a single entry', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = { locals: {}, status: vi.fn().mockReturnThis(), json: vi.fn() };

    sendError(res as unknown as Response, 'bad id\r\n[Server Error 500] forged', 'FAILED', 500);

    expect(log.mock.calls[0][1]).toBe('bad id [Server Error 500] forged');
    log.mockRestore();
  });
});
