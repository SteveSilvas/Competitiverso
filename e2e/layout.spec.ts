import { expect, test } from '@playwright/test';

/**
 * Layout de tela de jogo no navegador: o tabuleiro tem largura própria
 * (`size`), então precisa de um pai que o centralize — sem isso ele encosta na
 * esquerda da coluna e a tela jogável fica torta em janelas largas e baixas.
 */
async function expectBoardCentered(page: import('@playwright/test').Page, testId: string) {
	const board = page.getByTestId(testId);
	await expect(board).toBeVisible();

	const { boardCenter, screenCenter, scrollX } = await page.evaluate((id) => {
		const element = document.querySelector(`[data-testid="${id}"]`) as HTMLElement;
		const rect = element.getBoundingClientRect();
		return {
			boardCenter: rect.x + rect.width / 2,
			screenCenter: document.documentElement.clientWidth / 2,
			scrollX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
		};
	}, testId);

	expect(Math.abs(boardCenter - screenCenter)).toBeLessThanOrEqual(1);
	// Nada pode vazar para o lado: era o sintoma de o tabuleiro empurrar a coluna.
	expect(scrollX).toBeLessThanOrEqual(0);
}

test.describe('Layout da tela jogável', () => {
	test('a Cobrinha centraliza o tabuleiro', async ({ page }) => {
		await page.goto('/cobrinha');
		await expectBoardCentered(page, 'cobrinha-board');
	});

	test('a Cobrinha continua centralizada com a partida em andamento', async ({ page }) => {
		await page.goto('/cobrinha');
		await page.getByRole('button', { name: 'Jogar', exact: true }).click();
		await expectBoardCentered(page, 'cobrinha-board');
	});

	test('a Memória centraliza o tabuleiro', async ({ page }) => {
		await page.goto('/memoria');
		await expectBoardCentered(page, 'memoria-board');
	});
});
