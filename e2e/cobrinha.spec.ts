import { expect, test } from '@playwright/test';
import { dragFrom } from './helpers';

test.describe('Cobrinha', () => {
        test('o direcional vira a cobra e começa a partida', async ({ page }) => {
                await page.goto('/cobrinha');

                await expect(page.getByText('Pronto para começar')).toBeVisible();
                await expect(page.getByTestId('joystick-0')).toBeVisible();

                await dragFrom(page, 'joystick-0', 0, -60);

                await expect(page.getByText('Você está jogando')).toBeVisible();
                await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();
        });

        test('toque parado no centro do direcional não vira a cobra', async ({ page }) => {
                await page.goto('/cobrinha');

                await page.getByTestId('joystick-0').click();

                // Zona morta: sem arrasto, a partida continua parada.
                await expect(page.getByText('Pronto para começar')).toBeVisible();
                await expect(page.getByRole('button', { name: 'Jogar' })).toBeVisible();
        });

        test('pausa e retoma a partida', async ({ page }) => {
                await page.goto('/cobrinha');
                await page.getByRole('button', { name: 'Jogar' }).click();

                await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible({ timeout: 15_000 });
                await page.getByRole('button', { name: 'Pausar' }).click();
                // `Pausado` também casa com o kicker em maiúsculas: exija o label exato.
                await expect(page.getByText(/^Pausado$/)).toBeVisible();

                await page.getByRole('button', { name: 'Continuar' }).click();
                await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();
        });

        test('no modo versus cada jogador tem o seu direcional', async ({ page }) => {
                await page.goto('/cobrinha?mode=versus');

                await expect(page.getByTestId('joystick-0')).toBeVisible();
                await expect(page.getByTestId('joystick-1')).toBeVisible();

                await dragFrom(page, 'joystick-1', 0, -60);

                await expect(page.getByText('Duas cobras na pista')).toBeVisible();
                await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();
        });

        test('no modo solo há um direcional só e o recorde no placar', async ({ page }) => {
                await page.goto('/cobrinha?mode=solo');

                await expect(page.getByTestId('joystick-0')).toBeVisible();
                await expect(page.getByTestId('joystick-1')).toHaveCount(0);
                await expect(page.getByText('RECORDE')).toBeVisible();
        });
});
