import { HttpResponse } from 'msw';
import type { z } from 'zod';

/**
 * Type-safe contract helper that validates mock data against its shared Zod schema
 * before returning an MSW HttpResponse.json().
 *
 * If mock data drifts from the official schema contract, parsing throws a ZodError,
 * failing the unit or integration test immediately.
 */
export function contractJson<T extends z.ZodTypeAny>(
  schema: T,
  mockPayload: z.input<T>,
  init?: ResponseInit,
): Response {
  const validatedPayload = schema.parse(mockPayload);
  return HttpResponse.json(validatedPayload, init);
}
