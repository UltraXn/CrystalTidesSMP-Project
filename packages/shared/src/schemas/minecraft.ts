import { z } from 'zod';

export const verifyLinkCodePayloadSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[a-z0-9]{6}$/i, 'Link code must contain six letters or digits')
    .toUpperCase(),
  userId: z.string().uuid().optional(),
});

export const getSkinParamsSchema = z.object({
  username: z.string().min(3).max(16).regex(/^\w+$/, 'Invalid Minecraft username'),
});

export const exchangeMsAuthCodePayloadSchema = z.object({
  code: z.string().min(1).max(4096),
  redirectUri: z.url().max(2048),
  /** PKCE (RFC 7636): only the page that asked for the code knows it. */
  codeVerifier: z.string().regex(/^[\w.~-]{43,128}$/, 'Invalid PKCE code verifier'),
});

// Express route wrapper schemas
export const verifyLinkCodeSchema = z.object({
  body: verifyLinkCodePayloadSchema,
});

export const exchangeMsAuthCodeSchema = z.object({
  body: exchangeMsAuthCodePayloadSchema,
});

export const getSkinSchema = z.object({
  params: getSkinParamsSchema,
});

export type VerifyLinkCodePayload = z.infer<typeof verifyLinkCodePayloadSchema>;
export type ExchangeMsAuthCodePayload = z.infer<typeof exchangeMsAuthCodePayloadSchema>;
export type GetSkinParams = z.infer<typeof getSkinParamsSchema>;
