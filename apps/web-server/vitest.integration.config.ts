import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['__tests__/integration/**/*.{test,spec}.ts'],
    testTimeout: 90000,
    hookTimeout: 90000,
    pool: 'forks',
    maxWorkers: 1,
  },
});
