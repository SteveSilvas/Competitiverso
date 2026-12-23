import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 8099);
const BASE_URL = `http://127.0.0.1:${PORT}`;

/**
 * Testes de ponta a ponta no build web (`expo export --platform web`), servido
 * pelo `e2e/static-server.mjs`. Rode com `npm run test:e2e`: o script gera o
 * `dist/` antes, então o que é testado é exatamente o que sai do build.
 */
export default defineConfig({
        testDir: './e2e',
        fullyParallel: true,
        forbidOnly: Boolean(process.env.CI),
        retries: process.env.CI ? 2 : 0,
        workers: process.env.CI ? 2 : undefined,
        timeout: 60_000,
        expect: { timeout: 10_000 },
        reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
        use: {
                baseURL: BASE_URL,
                trace: 'on-first-retry',
                screenshot: 'only-on-failure',
                video: 'off',
        },
        projects: [
                { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } } },
                // O app é mobile-first: o mesmo roteiro roda em viewport de celular.
                { name: 'mobile', use: { ...devices['Pixel 7'] } },
        ],
        webServer: {
                command: 'node e2e/static-server.mjs',
                url: BASE_URL,
                reuseExistingServer: !process.env.CI,
                timeout: 30_000,
        },
});
