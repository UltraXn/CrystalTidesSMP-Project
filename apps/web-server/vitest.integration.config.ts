import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    // twoFactorService throws at import without it; no DB mocks here, Testcontainers runs real databases.
    env: { ADMIN_JWT_SECRET: 'test-admin-jwt-secret-0123456789abcdef' },
    include: ['__tests__/integration/**/*.{test,spec}.ts'],
    testTimeout: 90000,
    hookTimeout: 90000,
    pool: 'forks',
    maxWorkers: 1,
  },
});
