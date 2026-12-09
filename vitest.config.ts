import { defineConfig } from 'vitest/config'

// Tests run in plain Node without the TanStack Start or Nitro plugins.
// Database tests use PGlite, an in-process Postgres, so no server is needed.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
