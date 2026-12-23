import { describe, it, expect } from 'vitest';
import jwt from 'jsonwebtoken';
import speakeasy from 'speakeasy';
import * as twoFactorService from '../services/twoFactorService.js';

describe('Two-Factor Authentication Service', () => {
  it('should generate a secret with appropriate otpauth_url and base32 secret', () => {
    const email = 'test@crystaltides.com';
    const secret = twoFactorService.generateSecret(email);

    expect(secret).toHaveProperty('otpauth_url');
    expect(secret).toHaveProperty('base32');
    expect(secret.base32).toBeTypeOf('string');
    expect(secret.otpauth_url).toContain('CrystalTides');
    expect(secret.otpauth_url).toContain('image=');
  });

  it('should generate a base64 data URL for QR Code', async () => {
    const email = 'test@crystaltides.com';
    const secret = twoFactorService.generateSecret(email);
    const qrCode = await twoFactorService.generateQRCode(secret.otpauth_url!);

    expect(qrCode).toBeTypeOf('string');
    expect(qrCode.startsWith('data:image/png;base64,')).toBe(true);
  });

  it('should verify a valid TOTP token and reject invalid ones', () => {
    const email = 'test@crystaltides.com';
    const secret = twoFactorService.generateSecret(email);

    // Generate a valid token using speakeasy
    const validToken = speakeasy.totp({
      secret: secret.base32,
      encoding: 'base32',
    });

    const isVerified = twoFactorService.verifyToken(validToken, secret.base32);
    expect(isVerified).toBe(true);

    const isInvalidVerified = twoFactorService.verifyToken('123456', secret.base32);
    expect(isInvalidVerified).toBe(false);
  });

  it('should sign an admin session of 15 minutes and read it back', () => {
    const session = {
      userId: 'user-123-uuid',
      role: 'admin',
      sessionId: 'session-1',
      factorId: 'factor-1',
    };

    const before = Date.now();
    const read = twoFactorService.verifyAdminToken(twoFactorService.signAdminToken(session));

    expect(read).toMatchObject(session);
    const lifetime = Date.parse(read!.expiresAt) - before;
    expect(lifetime).toBeGreaterThan(14 * 60_000);
    expect(lifetime).toBeLessThanOrEqual(15 * 60_000);
  });

  it.each([
    ['an absent token', null],
    ['an empty token', ''],
    ['garbage', 'invalid-jwt-token-string'],
    [
      // Signed by the previous version: without a session or a factor to compare
      'the older format',
      jwt.sign({ sub: 'u', role: 'owner', verified: true }, process.env.ADMIN_JWT_SECRET!, {
        expiresIn: '15m',
      }),
    ],
    ['another key', jwt.sign({ sub: 'u', role: 'owner', sid: 's', fid: 'f', verified: true }, 'x')],
  ])('should refuse %s', (_name, token) => {
    expect(twoFactorService.verifyAdminToken(token)).toBeNull();
  });
});
