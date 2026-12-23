import { expect, test } from '@playwright/test';
import { centerOf } from './helpers';

/** Distância do disco até o topo do campo, em pixels. */
async function saucerTop(page: import('@playwright/test').Page) {
        const box = await page.getByTestId('ovni-disco').boundingBox();
        if (!box) throw new Error('disco sem caixa na tela');
        return box.y;
}

test.describe('Disco Voador', () => {
        test('começa na fase 1 e cai sozinho quando ninguém segura', async ({ page }) => {
                await page.goto('/ovni');

                await expect(page.getByText('Pronto para decolar')).toBeVisible();
                await expect(page.getByText(/^FASE 1$/)).toBeVisible();
                await page.getByRole('button', { name: 'Decolar' }).click();

                await expect(page.getByText('O disco caiu').first()).toBeVisible({ timeout: 20_000 });
                await expect(page.getByRole('button', { name: /Tentar de Novo/ })).toBeVisible();
        });

        test('o resultado oferece recomeçar e o campo volta ao repouso', async ({ page }) => {
                await page.goto('/ovni');
                await page.getByRole('button', { name: 'Decolar' }).click();

                const again = page.getByRole('button', { name: /Tentar de Novo/ });
                await expect(again).toBeVisible({ timeout: 20_000 });
                await expect(page.getByText('FIM DE PARTIDA')).toBeVisible();

                await again.click();

                await expect(again).toBeHidden();
                await expect(page.getByText('Pronto para decolar')).toBeVisible();
        });

        test('segurar a tela sobe o disco e soltar o derruba', async ({ page }) => {
                await page.goto('/ovni');
                await page.getByRole('button', { name: 'Decolar' }).click();
                await expect(page.getByText(/^Caindo devagar$/)).toBeVisible();

                const { x, y } = await centerOf(page, 'ovni-campo');
                await page.mouse.move(x, y);
                await page.mouse.down();
                await expect(page.getByText(/^Motor ligado$/)).toBeVisible();

                // O disco tem que subir de verdade enquanto o dedo está na tela.
                const before = await saucerTop(page);
                await page.waitForTimeout(600);
                const held = await saucerTop(page);
                expect(held).toBeLessThan(before - 20);

                await page.mouse.up();
                await expect(page.getByText(/^Caindo devagar$/)).toBeVisible();

                await page.waitForTimeout(900);
                expect(await saucerTop(page)).toBeGreaterThan(held);
        });

        test('toque fora do campo também liga o motor', async ({ page }) => {
                await page.goto('/ovni');
                await page.getByRole('button', { name: 'Decolar' }).click();
                await expect(page.getByText(/^Caindo devagar$/)).toBeVisible();

                // A dica fica embaixo do campo: é o "qualquer lugar da tela".
                const box = await page.getByText(/^Qualquer toque sobe/).boundingBox();
                if (!box) throw new Error('dica sem caixa na tela');
                await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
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
