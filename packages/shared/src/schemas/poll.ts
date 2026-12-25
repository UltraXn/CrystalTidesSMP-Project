import { z } from 'zod';

const option = z.object({
  label: z.string().trim().min(1).max(255),
  label_en: z.string().max(255).optional(),
});

export const createPollPayloadSchema = z.object({
  title: z.string().trim().min(1).max(255),
  title_en: z.string().max(255).optional(),
  question: z.string().trim().min(5).max(255),
  question_en: z.string().max(255).optional(),
  options: z.array(option).min(2).max(50),
  closes_at: z.string().datetime().nullable().optional(),
});

const id = z
  .union([z.string().regex(/^\d+$/), z.number()])
  .transform(Number)
  .pipe(z.number().int().positive());
export const votePollPayloadSchema = z.object({ pollId: id, optionId: id });

export const updatePollPayloadSchema = createPollPayloadSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0);

// Express route wrapper schemas
export const createPollSchema = z.object({
  body: createPollPayloadSchema,
});

export const votePollSchema = z.object({
  body: votePollPayloadSchema,
});

export const updatePollSchema = z.object({
  body: updatePollPayloadSchema,
});

export type CreatePollPayload = z.infer<typeof createPollPayloadSchema>;
export type VotePollPayload = z.infer<typeof votePollPayloadSchema>;
export type UpdatePollPayload = z.infer<typeof updatePollPayloadSchema>;
