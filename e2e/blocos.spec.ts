import { expect, test } from '@playwright/test';

test.describe('Blocos', () => {
	test('começa parado e a partida liga no Jogar', async ({ page }) => {
		await page.goto('/blocos');

		await expect(page.getByText('Pronto para começar')).toBeVisible();
		await expect(page.getByTestId('blocos-board')).toBeVisible();

		await page.getByRole('button', { name: 'Jogar' }).click();

		await expect(page.getByText('Você está jogando')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();
	});

	test('a queda instantânea encaixa a peça e pontua', async ({ page }) => {
		await page.goto('/blocos');
		await page.getByRole('button', { name: 'Jogar' }).click();
		await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();

		await page.getByRole('button', { name: 'Cair' }).click();

		// Queda de 18 linhas vale 2 pontos por linha; o valor exato depende da peça,
		// então o teste cobra só que houve pontuação.
		await expect
			.poll(async () => Number(await page.getByTestId('blocos-score').textContent()))
			.toBeGreaterThan(0);
	});

	test('os controles movem e giram a peça sem sair do poço', async ({ page }) => {
		await page.goto('/blocos');
		await page.getByRole('button', { name: 'Jogar' }).click();

		for (let step = 0; step < 8; step += 1) {
			await page.getByRole('button', { name: 'Esquerda' }).click();
		}
		await page.getByRole('button', { name: 'Girar' }).click();
		await page.getByRole('button', { name: 'Direita' }).click();

		// Sem sair do poço e sem erro na tela: o jogo continua rodando.
		await expect(page.getByText('Você está jogando')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();
	});

	test('pausa congela a partida e continuar retoma', async ({ page }) => {
		await page.goto('/blocos');
		await page.getByRole('button', { name: 'Jogar' }).click();
		await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();

		await page.getByRole('button', { name: 'Pausar' }).click();
		await expect(page.getByText(/^Pausado$/)).toBeVisible();

		await page.getByRole('button', { name: 'Continuar' }).click();
		await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();
	});

	test('a décima coluna cabe inteira dentro do poço', async ({ page }) => {
		await page.goto('/blocos');
		await page.getByRole('button', { name: 'Jogar' }).click();
		await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();

		for (let step = 0; step < 12; step += 1) {
			await page.getByRole('button', { name: 'Direita' }).click();
		}
		await page.getByRole('button', { name: 'Cair' }).click();

		// Margem em cada célula somava 2 px por coluna e empurrava a última coluna
		// para fora da grade, que corta o excesso (`overflow-hidden`).
		const geometry = await page.evaluate(() => {
			const grid = document.querySelector('[data-testid="blocos-board"]')?.firstElementChild as HTMLElement;
			const rows = Array.from(grid.children);
			const cells = Array.from(rows[rows.length - 1].children);
			const gridBox = grid.getBoundingClientRect();
			const lastBox = cells[cells.length - 1].getBoundingClientRect();
			return {
				overflow: grid.scrollWidth - grid.clientWidth,
				bleed: Math.round((lastBox.right - gridBox.right) * 100) / 100,
			};
		});

		expect(geometry.overflow).toBe(0);
		expect(geometry.bleed).toBeLessThanOrEqual(0);
	});

	test('o teclado joga no navegador', async ({ page }) => {
		await page.goto('/blocos');

		// O atalho só existe depois da hidratação: o Enter é repetido até pegar.
		await expect(async () => {
			await page.keyboard.press('Enter');
			await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible({ timeout: 1_000 });
		}).toPass({ timeout: 15_000 });

		await page.keyboard.press('ArrowLeft');
		await page.keyboard.press('ArrowUp');
		await page.keyboard.press('Space');

		await expect
			.poll(async () => Number(await page.getByTestId('blocos-score').textContent()))
			.toBeGreaterThan(0);
	});
});
