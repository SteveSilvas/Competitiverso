import { expect, test } from '@playwright/test';
import { centerOf } from './helpers';

/** Distância do disco até o topo do campo, em pixels. */
async function saucerTop(page: import('@playwright/test').Page) {
        const box = await page.getByTestId('ovni-disco').boundingBox();
        if (!box) throw new Error('disco sem caixa na tela');
        return box.y;
}

/**
 * Entra no Ovni travando a nave do modal que abre antes de decolar. Toda partida
 * começa por aqui: o modal fica por cima da tela e engoliria os cliques.
 */
async function abrirOvni(page: import('@playwright/test').Page) {
        await page.goto('/ovni');
        await page.getByTestId('ovni-setup-confirm').click();
        await expect(page.getByTestId('ovni-setup')).toBeHidden();
}

test.describe('Ovni', () => {
        test('a configuração abre antes de decolar com as naves no carrossel', async ({ page }) => {
                await page.goto('/ovni');

                await expect(page.getByTestId('ovni-setup')).toBeVisible();
                await expect(page.getByText('Escolha a sua nave')).toBeVisible();
                for (const id of ['prata', 'branco', 'neon', 'vermelho']) {
                        await expect(page.getByTestId(`ovni-setup-option-${id}`)).toBeVisible();
                }
                await expect(page.getByTestId('ovni-setup-option-prata')).toHaveAttribute('aria-label', 'Prata — escolhida');

                // As setas andam pelo carrossel e a escolha acompanha.
                await page.getByTestId('ovni-setup-next').click();
                await expect(page.getByTestId('ovni-setup-option-branco')).toHaveAttribute('aria-label', 'Branco — escolhida');
                await expect(page.getByTestId('ovni-setup-option-prata')).toHaveAttribute('aria-label', 'Prata');
        });

        test('trava a nave escolhida e o campo passa a usar a arte dela', async ({ page }) => {
                await page.goto('/ovni');
                const arte = () => page.getByTestId('ovni-disco').evaluate((el) => el.outerHTML);
                const prata = await arte();

                await page.getByTestId('ovni-setup-option-neon').click();
                await page.getByTestId('ovni-setup-confirm').click();

                await expect(page.getByTestId('ovni-setup')).toBeHidden();
                await expect(page.getByTestId('ovni-nave')).toContainText('Neon');
                await expect.poll(async () => (await arte()) !== prata).toBe(true);
        });

        test('dá para jogar com a nave atual sem escolher outra', async ({ page }) => {
                await page.goto('/ovni');
                await page.getByTestId('ovni-setup-dismiss').click();

                await expect(page.getByTestId('ovni-setup')).toBeHidden();
                await expect(page.getByText('Pronto para decolar')).toBeVisible();
                await expect(page.getByTestId('ovni-nave')).toContainText('Prata');
        });

        test('trocar a nave no meio da partida pausa e devolve o voo ao confirmar', async ({ page }) => {
                await abrirOvni(page);
                await page.getByRole('button', { name: 'Decolar' }).click();
                await expect(page.getByText(/^Caindo devagar$/)).toBeVisible();

                await page.getByTestId('ovni-nave').click();
                await expect(page.getByTestId('ovni-setup')).toBeVisible();
                await expect(page.getByText('Pausado', { exact: true })).toBeVisible();

                await page.getByTestId('ovni-setup-confirm').click();
                await expect(page.getByTestId('ovni-setup')).toBeHidden();
                await expect(page.getByText(/^Caindo devagar$/)).toBeVisible();
        });

        test('começa na fase 1 e cai sozinho quando ninguém segura', async ({ page }) => {
                await abrirOvni(page);

                await expect(page.getByText('Pronto para decolar')).toBeVisible();
                await expect(page.getByText(/^FASE 1$/)).toBeVisible();
                await page.getByRole('button', { name: 'Decolar' }).click();

                await expect(page.getByText('O disco caiu').first()).toBeVisible({ timeout: 20_000 });
                await expect(page.getByRole('button', { name: /Tentar de Novo/ })).toBeVisible();
        });

        test('o resultado oferece recomeçar e o campo volta ao repouso', async ({ page }) => {
                await abrirOvni(page);
                await page.getByRole('button', { name: 'Decolar' }).click();

                const again = page.getByRole('button', { name: /Tentar de Novo/ });
                await expect(again).toBeVisible({ timeout: 20_000 });
                await expect(page.getByText('FIM DE PARTIDA')).toBeVisible();

                await again.click();

                await expect(again).toBeHidden();
                await expect(page.getByText('Pronto para decolar')).toBeVisible();
        });

        test('segurar a tela sobe o disco e soltar o derruba', async ({ page }) => {
                await abrirOvni(page);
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
                await abrirOvni(page);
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
                await abrirOvni(page);

                await page.getByRole('button', { name: /Modo de jogo/ }).click();

                await expect(
                        page.getByRole('button', { name: /^Versus\. Este jogo ainda não tem esse modo\.$/ })
                ).toBeVisible();
        });
});
