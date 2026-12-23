import { expect, test } from '@playwright/test';
import { centerOf } from './helpers';

test.describe('Disco Voador', () => {
        test('o disco cai sozinho quando ninguém segura', async ({ page }) => {
                await page.goto('/ovni');

                await expect(page.getByText('Pronto para decolar')).toBeVisible();
                await page.getByRole('button', { name: 'Decolar' }).click();

                await expect(page.getByText('O disco caiu').first()).toBeVisible({ timeout: 20_000 });
                await expect(page.getByRole('button', { name: 'Jogar Novamente' })).toBeVisible();
        });

        test('fechar o resultado mantém a Lua na tela', async ({ page }) => {
                await page.goto('/ovni');
                await page.getByRole('button', { name: 'Decolar' }).click();
                await expect(page.getByRole('button', { name: 'Ver a Lua' })).toBeVisible({ timeout: 20_000 });

                await page.getByRole('button', { name: 'Ver a Lua' }).click();

                await expect(page.getByRole('button', { name: 'Jogar Novamente' })).toBeHidden();
                // A faixa de status continua contando o fim da partida.
                await expect(page.getByText('FIM DE PARTIDA')).toBeVisible();
        });

        test('segurar o campo liga o motor e soltar desliga', async ({ page }) => {
                await page.goto('/ovni');
                await page.getByRole('button', { name: 'Decolar' }).click();
                await expect(page.getByText(/^Caindo devagar$/)).toBeVisible();

                const { x, y } = await centerOf(page, 'ovni-campo');
                await page.mouse.move(x, y);
                await page.mouse.down();
                await expect(page.getByText(/^Motor ligado$/)).toBeVisible();

                await page.mouse.up();
                await expect(page.getByText(/^Caindo devagar$/)).toBeVisible();
        });

        test('o seletor avisa que o jogo é só contra o bot', async ({ page }) => {
                await page.goto('/ovni');

                await page.getByRole('button', { name: /Modo de jogo/ }).click();

                await expect(
                        page.getByRole('button', { name: /^Versus\. Este jogo ainda não tem esse modo\.$/ })
                ).toBeVisible();
        });
});
