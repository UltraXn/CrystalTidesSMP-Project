import { z } from 'zod';

// 512 queue limit minus 65 chars for `<64-hex-hmac>:` signature prefix
export const MAX_BRIDGE_COMMAND_LENGTH = 447;

export const queueCommandPayloadSchema = z.object({
  command: z
    .string()
    .min(1, 'Command cannot be empty')
    .max(MAX_BRIDGE_COMMAND_LENGTH, `Command too long (max ${MAX_BRIDGE_COMMAND_LENGTH} chars)`)
    // eslint-disable-next-line no-control-regex -- reject C0, DEL and C1 control characters
    .regex(/^[^\x00-\x08\x0E-\x1F\x7F-\x9F]*$/, 'Command contains forbidden control characters'),
});

export const queueCommandSchema = z.object({
  body: queueCommandPayloadSchema,
});

export type QueueCommandPayload = z.infer<typeof queueCommandPayloadSchema>;
