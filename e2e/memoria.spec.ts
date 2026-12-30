import { expect, test } from '@playwright/test';

/** Tempo de leitura do par na mesa (`RESOLVE_DELAY` da tela). */
const RESOLVE_MS = 950;

/**
 * Deixa o sorteio determinístico: com `Math.random = 0` o tabuleiro de 6 pares
 * vira `[0,1,1,2,2,3,3,4,4,5,5,0]`, então os pares são (0,11), (1,2), (3,4),
 * (5,6), (7,8) e (9,10).
 */
async function embaralhoFixo(page: import('@playwright/test').Page) {
        await page.addInitScript(() => {
                Math.random = () => 0;
        });
}

/** Cartas na ordem do tabuleiro: o índice é o id da carta. */
function cartas(page: import('@playwright/test').Page) {
        return page.getByTestId('memoria-board').getByRole('button');
}

/** Abre duas cartas e espera a jogada fechar (par certo ou vez passando). */
async function abrir(page: import('@playwright/test').Page, primeira: number, segunda: number) {
        await cartas(page).nth(primeira).click();
        await cartas(page).nth(segunda).click();
        await page.waitForTimeout(RESOLVE_MS);
}

test('as pílulas trocam o tamanho do tabuleiro', async ({ page }) => {
        await page.goto('/memoria');

        await expect(cartas(page)).toHaveCount(20);
        await page.getByTestId('memoria-pares-6').click();
        await expect(cartas(page)).toHaveCount(12);
        await page.getByTestId('memoria-pares-15').click();
        await expect(cartas(page)).toHaveCount(30);
        // Voltar para o tamanho anterior também reinicia a partida.
        await page.getByTestId('memoria-pares-10').click();
        await expect(cartas(page)).toHaveCount(20);
});

test('quem venceu a partida começa a seguinte', async ({ page }) => {
        await embaralhoFixo(page);
        await page.goto('/memoria?mode=versus');
        await page.getByTestId('memoria-pares-6').click();
        await expect(cartas(page)).toHaveCount(12);

        // Jogador 1 erra (faces 0 e 1) e passa a vez.
        await abrir(page, 0, 1);
        await expect(page.getByText('Jogador 2 joga')).toBeVisible();

        // Jogador 2 acha os seis pares e vence por 6 × 0.
        for (const [primeira, segunda] of [
                [1, 2],
                [3, 4],
                [5, 6],
                [7, 8],
                [9, 10],
                [0, 11],
        ]) {
                await abrir(page, primeira, segunda);
        }
        const modal = page.getByRole('dialog');
        await expect(modal.getByText('Jogador 2 venceu')).toBeVisible();

        // A partida nova começa em quem venceu a anterior.
        await modal.getByRole('button', { name: 'Jogar Novamente' }).click();
        await expect(page.getByText('Jogador 2 joga')).toBeVisible();
        await expect(page.getByTestId('memoria-board')).toBeVisible();
});
