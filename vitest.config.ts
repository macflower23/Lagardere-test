import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unidad', include: ['pruebas/unidad/**/*.test.ts'] } },
      // Necesita el emulador en marcha. Comparten base: van de uno en uno.
      { test: { name: 'servidor', include: ['pruebas/servidor/**/*.test.ts'], fileParallelism: false, testTimeout: 20_000, hookTimeout: 30_000 } },
    ],
  },
});
