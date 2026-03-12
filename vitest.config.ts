import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@scoring': path.resolve(__dirname, 'supabase/functions/shared/scoring'),
      '@env': path.resolve(__dirname, 'src/__tests__/__mocks__/env.ts'),
    },
  },
});
