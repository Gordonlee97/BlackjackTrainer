import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Tests run in node; a test that renders React opts into jsdom with `// @vitest-environment jsdom`.
    include: ['src/**/*.test.{ts,tsx}'],
    globals: false,
  },
});
