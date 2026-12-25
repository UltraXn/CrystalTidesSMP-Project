import { z } from 'zod';

export const ALLOWED_UPLOAD_BUCKETS = [
  'forum-uploads',
  'avatars',
  'content',
  'admin-assets',
  'medals',
] as const;

export const uploadImagePayloadSchema = z.object({
  bucket: z.enum(ALLOWED_UPLOAD_BUCKETS, {
    message: 'Bucket not allowed',
  }),
  folder: z
    .string()
    .max(100, 'Folder path too long')
    .regex(/^[a-zA-Z0-9_\-/]*$/, 'Folder contains invalid characters')
    .optional(),
});

export const uploadImageSchema = z.object({
  body: uploadImagePayloadSchema,
});

export type UploadImagePayload = z.infer<typeof uploadImagePayloadSchema>;
