import { describe, expect, it } from 'vitest';
import { verifyLinkCodeSchema } from '@crystaltides/shared';

describe('Minecraft link codes', () => {
  it.each([
    ['AbC27x', 'ABC27X'],
    ['  abc27x  ', 'ABC27X'],
    ['123456', '123456'],
  ])('accepts the stored code format for %s', (code, expected) => {
    expect(verifyLinkCodeSchema.parse({ body: { code } }).body.code).toBe(expected);
  });

  it.each(['ABC-12', 'ABC 12', 'ABCDEFG', 'ABC12'])('rejects %s', (code) => {
    expect(verifyLinkCodeSchema.safeParse({ body: { code } }).success).toBe(false);
  });
});
