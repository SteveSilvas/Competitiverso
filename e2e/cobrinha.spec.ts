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

        test('o modal deixa escolher as bordas e o banner avisa qual vale', async ({ page }) => {
                await page.goto('/cobrinha');

                await page.getByRole('button', { name: /Modo de jogo/ }).click();
                await expect(page.getByText('BORDAS DO TABULEIRO')).toBeVisible();
                await expect(page.getByRole('button', { name: /Bordas duras, em uso/ })).toBeVisible();

                await page.getByTestId('bordas-wrap').click();
                await expect(page.getByRole('button', { name: /Bordas atravessáveis, em uso/ })).toBeVisible();

                await page.getByRole('button', { name: 'Fechar', exact: true }).click();
                await expect(page.getByText(/Bordas atravessáveis: sai de um lado e volta pelo outro/)).toBeVisible();

                await page.getByRole('button', { name: /Modo de jogo/ }).click();
                await page.getByTestId('bordas-solid').click();
                await page.getByRole('button', { name: 'Fechar', exact: true }).click();
                await expect(page.getByText(/Bordas duras: bater na borda encerra a partida/)).toBeVisible();
        });

        test('a borda escolhida continua valendo ao fechar e voltar no jogo', async ({ page }) => {
                await page.goto('/cobrinha');

                await page.getByRole('button', { name: /Modo de jogo/ }).click();
                await page.getByTestId('bordas-wrap').click();
                await page.getByRole('button', { name: 'Fechar', exact: true }).click();
                await expect(page.getByText(/Bordas atravessáveis/)).toBeVisible();

                // Recarregar joga fora o estado do React: só a preferência salva pode trazer a escolha de volta.
                await page.reload();
                await expect(page.getByText(/Bordas atravessáveis: sai de um lado e volta pelo outro/)).toBeVisible();

                await page.getByRole('button', { name: /Modo de jogo/ }).click();
                await expect(page.getByRole('button', { name: /Bordas atravessáveis, em uso/ })).toBeVisible();
                await page.getByTestId('bordas-solid').click();
                await page.getByRole('button', { name: 'Fechar', exact: true }).click();

                // A volta também é lembrada: nada de ficar preso na borda atravessável.
                await page.reload();
                await expect(page.getByText(/Bordas duras: bater na borda encerra a partida/)).toBeVisible();
        });

        test('com borda atravessável a cobra sai de um lado e volta pelo outro', async ({ page }) => {
                await page.goto('/cobrinha?mode=solo');

                await page.getByRole('button', { name: /Modo de jogo/ }).click();
                await page.getByTestId('bordas-wrap').click();
                await page.getByRole('button', { name: 'Fechar', exact: true }).click();

                const head = () => page.getByTestId('cobrinha-head-0').boundingBox();
                const start = await head();
                if (!start) throw new Error('cabeça não medida');
                // A cabeça ocupa a célula menos 1px de recuo de cada lado: serve de régua.
                const cell = start.width + 1;

                // Sobe uma casa antes de virar à esquerda: o retorno de 180° é recusado.
                await dragFrom(page, 'joystick-0', 0, -60);
                await expect
                        .poll(async () => (await head())?.y ?? start.y, { timeout: 5_000 })
                        .toBeLessThan(start.y - cell * 0.8);

                await dragFrom(page, 'joystick-0', -60, 0);
                // Coluna 3 → 0 → 14: a cabeça reaparece do outro lado, e a partida continua.
                await expect
                        .poll(async () => (await head())?.x ?? start.x, { timeout: 12_000 })
                        .toBeGreaterThan(start.x + cell * 5);
                await expect(page.getByText('Você está jogando')).toBeVisible();
        });

        test('no modo solo há um direcional só e o recorde no placar', async ({ page }) => {
                await page.goto('/cobrinha?mode=solo');

                await expect(page.getByTestId('joystick-0')).toBeVisible();
                await expect(page.getByTestId('joystick-1')).toHaveCount(0);
                await expect(page.getByText('RECORDE')).toBeVisible();
        });
});
