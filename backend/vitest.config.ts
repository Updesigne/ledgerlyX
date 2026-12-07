import { tmpdir } from 'node:os';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    hookTimeout: 20_000,
    testTimeout: 20_000,
    // Never let tests reset the developer's actual ledger data directory.
    env: {
      DATA_DIR: path.join(tmpdir(), 'ledgerly-vitest-data'),
    },
  },
});
