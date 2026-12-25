import { z } from 'zod';

export const createTicketPayloadSchema = z
  .object({
    title: z
      .string()
      .min(5, 'Title must be at least 5 characters')
      .max(100, 'Title too long')
      .optional(),
    subject: z
      .string()
      .min(5, 'Subject must be at least 5 characters')
      .max(100, 'Subject too long')
      .optional(),
    description: z.string().min(20, 'Please provide more detail (min 20 chars)').max(2000),
    priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
    category: z.enum(['general', 'bug', 'report', 'billing', 'other']).optional(),
  })
  .refine((data) => Boolean(data.title || data.subject), {
    message: 'Title or subject is required',
    path: ['title'],
  });

export const addTicketMessagePayloadSchema = z.object({
  message: z.string().min(1, 'Message cannot be empty').max(1000),
});

export const updateTicketStatusPayloadSchema = z.object({
  status: z.enum(['open', 'closed', 'pending', 'resolved']),
});

export const banUserPayloadSchema = z.object({
  username: z.string().regex(/^[A-Za-z0-9_]{3,16}$/, 'Invalid Minecraft username'),
  // No command separators or control chars allowed (defense in depth with controller sanitize)
  // Max 426 chars so `ban <16-char-nick> <reason>` fits inside the 447-char signed queue limit
  reason: z
    .string()
    .min(5, 'Reason too short')
    .max(426)
    // eslint-disable-next-line no-control-regex -- intentionally rejecting control chars
    .regex(/^[^;&|`\\\r\n\x00-\x1F\x7F-\x9F]*$/, 'Reason contains forbidden characters'),
});

// Express route wrapper schemas
export const createTicketSchema = z.object({
  body: createTicketPayloadSchema,
});

export const addTicketMessageSchema = z.object({
  body: addTicketMessagePayloadSchema,
});

export const updateTicketStatusSchema = z.object({
  body: updateTicketStatusPayloadSchema,
});

export const banUserSchema = z.object({
  body: banUserPayloadSchema,
});

// Form-compatible aliases for web-client
export const ticketFormSchema = createTicketPayloadSchema;
export const addTicketMessageFormSchema = addTicketMessagePayloadSchema;

// Inferred TypeScript types
export type CreateTicketPayload = z.infer<typeof createTicketPayloadSchema>;
export type AddTicketMessagePayload = z.infer<typeof addTicketMessagePayloadSchema>;
export type UpdateTicketStatusPayload = z.infer<typeof updateTicketStatusPayloadSchema>;
export type BanUserPayload = z.infer<typeof banUserPayloadSchema>;

export type CreateTicketFormValues = CreateTicketPayload;
export type AddTicketMessageFormValues = AddTicketMessagePayload;
