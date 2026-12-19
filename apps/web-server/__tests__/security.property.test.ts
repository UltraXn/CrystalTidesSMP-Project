import { describe, expect } from 'vitest';
import { test, fc } from '@fast-check/vitest';
import {
  isValidMinecraftNick,
  normalizeMinecraftUuid,
  isAllowedRedirectUrl,
} from '@crystaltides/shared';

describe('🛡️ Security & Identifier Property-Based Fuzzing', () => {
  // Property 1: isValidMinecraftNick boundary and regex integrity
  test.prop([fc.string({ minLength: 3, maxLength: 16 }).filter((s) => /^\w+$/.test(s))])(
    'Valid alphanumeric 3-16 strings are always recognized as valid Minecraft nicks',
    (validNick: string) => {
      expect(isValidMinecraftNick(validNick)).toBe(true);
    },
  );

  test.prop([
    fc.oneof(
      fc.string({ maxLength: 2 }), // too short
      fc.string({ minLength: 17, maxLength: 50 }), // too long
      fc.string().filter((s) => /\W/.test(s)), // illegal chars (spaces, dots, unicode)
      fc.anything().filter((v) => typeof v !== 'string'), // non-string types
    ),
  ])(
    'Illegal inputs are never accepted as valid Minecraft nicks and never throw',
    (invalidInput: unknown) => {
      expect(isValidMinecraftNick(invalidInput)).toBe(false);
    },
  );

  // Property 2: normalizeMinecraftUuid format & idempotency
  test.prop([fc.stringMatching(/^[0-9a-f]{32}$/)])(
    'Valid 32-hex string formats into canonical 8-4-4-4-12 UUID idempotently',
    (hex32: string) => {
      const normalized = normalizeMinecraftUuid(hex32);
      expect(normalized).not.toBeNull();
      expect(normalized).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);

      // Idempotency: normalizing the normalized output returns the exact same string
      const reNormalized = normalizeMinecraftUuid(normalized);
      expect(reNormalized).toBe(normalized);
    },
  );

  test.prop([
    fc.oneof(
      fc.string().filter((s) => s.replace(/-/g, '').length !== 32 || /[^0-9a-fA-F-]/.test(s)),
      fc.anything().filter((v) => typeof v !== 'string'),
    ),
  ])(
    'Malformed UUIDs always return null without throwing exceptions',
    (malformedInput: unknown) => {
      expect(normalizeMinecraftUuid(malformedInput)).toBeNull();
    },
  );

  // Property 3: isAllowedRedirectUrl open redirect prevention
  test.prop([
    fc.oneof(
      fc.stringMatching(/^\/\/[^\s]+/), // protocol-relative //evil.com
      fc.stringMatching(/^\/\/\/[^\s]+/), // triple slash
      fc.stringMatching(/^\\\\/), // UNC path
      fc
        .tuple(
          fc.constantFrom(
            'javascript:',
            'JAVASCRIPT:',
            'data:',
            'DATA:',
            'file:',
            'FILE:',
            'vbscript:',
            'VBSCRIPT:',
          ),
          fc.string({ maxLength: 50 }),
        )
        .map(([scheme, rest]) => `${scheme}${rest}`),
    ),
  ])(
    'Dangerous URL schemes and protocol-relative paths are unconditionally rejected',
    (dangerousUrl: string) => {
      expect(isAllowedRedirectUrl(dangerousUrl, ['crystaltides.net', 'localhost'])).toBe(false);
    },
  );

  test.prop([
    fc
      .string({ minLength: 1, maxLength: 50 })
      .filter((path) => path.startsWith('/') && !path.startsWith('//') && !path.startsWith('\\')),
  ])('Safe relative paths are consistently allowed', (safePath: string) => {
    expect(isAllowedRedirectUrl(safePath, ['crystaltides.net'])).toBe(true);
  });
});
