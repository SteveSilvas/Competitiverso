import { expect, test } from '@playwright/test';
import { openHome } from './helpers';

test.describe('Home', () => {
        test('primeiro acesso pede o apelido e deixa dispensar', async ({ page }) => {
                await page.goto('/');

                await expect(page.getByText('Como te chamamos?')).toBeVisible();

                await page.getByRole('button', { name: 'Depois' }).click();

                await expect(page.getByText('Como te chamamos?')).toBeHidden();
                await expect(page.getByText('Competitiverso').first()).toBeVisible();
        });

        test('lista o catálogo com os cards jogáveis', async ({ page }) => {
                await openHome(page);

                // O rótulo acessível do botão é `Detalhes de <jogo>`.
                const details = page.getByRole('button', { name: /^Detalhes de / });
                await expect(details.first()).toBeVisible();
                // O catálogo cresce a cada jogo novo: o teste cobra o mínimo, não o número exato.
                expect(await details.count()).toBeGreaterThanOrEqual(14);

                await expect(page.getByText('Ovni', { exact: true })).toBeVisible();
                await expect(page.getByText('Cobrinha')).toBeVisible();
        });

        test('o global.css entra no build (grade de cards)', async ({ page }) => {
                await openHome(page);

                const card = page.locator('.game-card').first();
                await expect(card).toBeVisible();

                // Sem a regra do global.css o card ocuparia a largura toda; com ela
                // são quatro colunas no desktop e duas no celular.
                const box = await card.boundingBox();
                const viewport = page.viewportSize();
                if (!box || !viewport) throw new Error('sem caixa do card ou do viewport');
                expect(box.width).toBeLessThan(viewport.width * 0.6);
        });

        test('a home no navegador oferece o APK no link fixo do release', async ({ page }) => {
                await openHome(page);

                // `Linking.openURL` no react-native-web termina em `window.open`: dá para
                // conferir a URL sem sair da página.
                await page.evaluate(() => {
                        (window as unknown as { __opened: string[] }).__opened = [];
                        window.open = ((url: string) => {
                                (window as unknown as { __opened: string[] }).__opened.push(url);
                                return null;
                        }) as typeof window.open;
                });

                // O hexágono (desktop) e o card (celular) convivem no DOM: quem manda é o CSS.
                await page
                        .locator('[data-testid="baixar-apk"]:visible, [data-testid="baixar-apk-card"]:visible')
                        .first()
                        .click();

                const opened = await page.evaluate(() => (window as unknown as { __opened: string[] }).__opened);
                expect(opened).toEqual([
                        'https://github.com/SteveSilvas/Competitiverso/releases/latest/download/competitiverso.apk',
                ]);
        });

        test('abre os detalhes de um jogo e fecha', async ({ page }) => {
                await openHome(page);

                await page.getByRole('button', { name: 'Detalhes de Ovni' }).click();

                await expect(page.getByText('Regras principais')).toBeVisible();
                await expect(page.getByText('Links úteis')).toBeVisible();

                await page.getByRole('button', { name: 'Fechar', exact: true }).click();
                await expect(page.getByText('Regras principais')).toBeHidden();
        });
});
