import { expect, test } from '@playwright/test';
import { centerOf } from './helpers';

/** Distância da nave até o topo do campo, em pixels. */
async function shipTop(page: import('@playwright/test').Page) {
	const box = await page.getByTestId('navinha-nave').boundingBox();
	if (!box) throw new Error('nave sem caixa na tela');
	return box.y;
}

test.describe('Navinha', () => {
	test('abre no setor 1 com o campo, a nave e o placar zerado', async ({ page }) => {
		await page.goto('/navinha');

		await expect(page.getByTestId('navinha-field')).toBeVisible();
		await expect(page.getByTestId('navinha-nave')).toBeVisible();
		await expect(page.getByTestId('navinha-setor')).toContainText('Setor 1');
		await expect(page.getByTestId('navinha-score')).toHaveText('0');
		await expect(page.getByTestId('navinha-lives')).toHaveText('3');
		await expect(page.getByRole('button', { name: 'Decolar' })).toBeVisible();
	});

	test('decolar liga a rajada automática na direção do bico', async ({ page }) => {
		await page.goto('/navinha');
		await page.getByRole('button', { name: 'Decolar' }).click();

		await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();
		// A nave atira sozinha: o campo ganha tiros sem nenhum toque extra.
		await expect.poll(() => page.getByTestId('navinha-tiro').count(), { timeout: 5_000 }).toBeGreaterThan(0);
	});

	test('segurar a tela sobe a nave e soltar devolve a queda', async ({ page }) => {
		await page.goto('/navinha');
		await page.getByRole('button', { name: 'Decolar' }).click();
		await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();

		const { x, y } = await centerOf(page, 'navinha-field');
		const before = await shipTop(page);

		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.waitForTimeout(600);
		const held = await shipTop(page);
		expect(held).toBeLessThan(before - 20);

		await page.mouse.up();
		// Solto, a nave sobe um instante (o toque mínimo) e então cai de novo.
		await expect.poll(() => shipTop(page), { timeout: 4_000 }).toBeGreaterThan(held + 20);
	});

	test('sem ninguém segurar, a partida termina e oferece jogar de novo', async ({ page }) => {
		await page.goto('/navinha');
		await page.getByRole('button', { name: 'Decolar' }).click();

		const again = page.getByRole('dialog').getByRole('button', { name: 'Jogar de novo' });
		await expect(again).toBeVisible({ timeout: 30_000 });

		await again.click();

		await expect(again).toBeHidden();
		await expect(page.getByRole('button', { name: 'Decolar' })).toBeVisible();
		await expect(page.getByTestId('navinha-lives')).toHaveText('3');
	});
});
