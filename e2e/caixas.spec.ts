import { expect, Page, test } from '@playwright/test';

/** Coluna do construtor mostrada no cabeçalho (1..8). */
async function builderColumn(page: Page): Promise<number> {
	return Number(await page.getByTestId('caixas-column').textContent());
}

/** Toca no meio de uma coluna do campo, como o jogador faz na tela. */
async function tapColumn(page: Page, col: number) {
	const field = await page.getByTestId('caixas-field').boundingBox();
	const area = await page.getByTestId('caixas-tap-area').boundingBox();
	if (!field || !area) throw new Error('campo não medido');

	const cell = (field.width - 12) / 8;
	await page.mouse.click(field.x + 6 + cell * (col + 0.5), area.y + area.height / 2);
}

test.describe('Caixas', () => {
	test('começa parado e o Jogar liga a partida', async ({ page }) => {
		await page.goto('/caixas');

		await expect(page.getByText('Pronto para começar')).toBeVisible();
		await expect(page.getByTestId('caixas-field')).toBeVisible();
		await expect(page.getByTestId('caixas-builder')).toBeVisible();

		await page.getByRole('button', { name: 'Jogar' }).click();

		await expect(page.getByText('Você está jogando')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();
	});

	test('o construtor fica dentro do poço, no chão', async ({ page }) => {
		await page.goto('/caixas');
		await page.getByRole('button', { name: 'Jogar' }).click();

		const field = await page.getByTestId('caixas-field').boundingBox();
		const builder = await page.getByTestId('caixas-builder').boundingBox();
		if (!field || !builder) throw new Error('campo ou construtor não medido');

		expect(builder.y).toBeGreaterThan(field.y);
		expect(builder.y + builder.height).toBeLessThanOrEqual(field.y + field.height + 1);
	});

	test('a caixa cai sozinha e encaixa pontuando', async ({ page }) => {
		await page.goto('/caixas');
		await page.getByRole('button', { name: 'Jogar' }).click();

		await expect
			.poll(async () => Number(await page.getByTestId('caixas-score').textContent()))
			.toBeGreaterThan(0);
	});

	test('o toque na tela leva o construtor para a coluna tocada', async ({ page }) => {
		await page.goto('/caixas');
		await page.getByRole('button', { name: 'Jogar' }).click();

		await tapColumn(page, 7);
		await expect.poll(async () => builderColumn(page)).toBe(8);

		await tapColumn(page, 0);
		await expect.poll(async () => builderColumn(page)).toBe(1);
	});

	test('empurrar sem caixa na frente só avisa', async ({ page }) => {
		await page.goto('/caixas');
		await page.getByRole('button', { name: 'Jogar' }).click();

		await page.getByRole('button', { name: 'Empurrar' }).click();
		await expect(page.getByText('Nada na frente dele para empurrar.')).toBeVisible();
	});

	test('empurra a caixa encaixada uma coluna para a frente', async ({ page }) => {
		let pushed = false;

		// A caixa nasce sorteada: recomeça quando ela cai numa beirada, sem de onde empurrar.
		for (let attempt = 0; attempt < 4 && !pushed; attempt += 1) {
			await page.goto('/caixas');
			await page.getByRole('button', { name: 'Jogar' }).click();

			const field = await page.getByTestId('caixas-field').boundingBox();
			if (!field) throw new Error('campo não medido');
			const cell = (field.width - 12) / 8;

			const falling = await page.getByTestId('caixas-box').boundingBox();
			if (!falling) throw new Error('caixa não medida');
			const col = Math.round((falling.x - field.x - 6) / cell);

			// Alinha embaixo da caixa e espera ela encaixar no chão da coluna dele.
			await tapColumn(page, col);
			await expect.poll(async () => builderColumn(page)).toBe(col + 1);
			await expect.poll(async () => Number(await page.getByTestId('caixas-score').textContent())).toBe(1);
			if (col < 1 || col > 6) continue;

			// Um passo para o lado e o toque de volta: o passo barrado vira ele de frente.
			await tapColumn(page, col - 1);
			await expect.poll(async () => builderColumn(page)).toBe(col);
			await tapColumn(page, col);
			await expect.poll(async () => builderColumn(page)).toBe(col);
			// O toque só vira o passo barrado no tique do caminhante: dá tempo a ele.
			await page.waitForTimeout(400);

			await page.getByRole('button', { name: 'Empurrar' }).click();

			// Ele avança para a coluna da caixa e a caixa desliza para a frente.
			await expect.poll(async () => builderColumn(page)).toBe(col + 1);
			const moved = await page.getByTestId('caixas-stack').first().boundingBox();
			if (!moved) throw new Error('caixa empurrada não medida');
			expect(Math.round((moved.x - field.x - 6) / cell)).toBe(col + 1);
			pushed = true;
		}

		expect(pushed).toBe(true);
	});

	test('subir uma casa e andar sem apoio: o construtor volta para o chão', async ({ page }) => {
		await page.goto('/caixas');
		await page.getByRole('button', { name: 'Jogar' }).click();

		const before = await page.getByTestId('caixas-builder').boundingBox();
		if (!before) throw new Error('construtor não medido');

		await page.getByRole('button', { name: 'Cima' }).click();
		const up = await page.getByTestId('caixas-builder').boundingBox();
		if (!up) throw new Error('construtor não medido');
		expect(up.y).toBeLessThan(before.y - 4);

		// No ar ele não fica: o primeiro passo de lado o derruba no chão.
		await page.keyboard.press('ArrowRight');
		const dropped = await page.getByTestId('caixas-builder').boundingBox();
		if (!dropped) throw new Error('construtor não medido');
		expect(dropped.y).toBeGreaterThan(up.y + 4);
	});

	test('o teclado move o construtor e empurra a caixa', async ({ page }) => {
		await page.goto('/caixas');

		await expect(async () => {
			await page.keyboard.press('Enter');
			await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible({ timeout: 1_000 });
		}).toPass({ timeout: 15_000 });

		const start = await builderColumn(page);
		await page.keyboard.press('ArrowRight');
		await expect.poll(async () => builderColumn(page)).toBe(Math.min(8, start + 1));

		// As setas alinham o construtor com a caixa que está caindo.
		for (let step = 0; step < 10; step += 1) {
			const box = await page.getByTestId('caixas-box').boundingBox();
			const builder = await page.getByTestId('caixas-builder').boundingBox();
			if (!box || !builder) break;
			const distance = box.x - builder.x;
			if (Math.abs(distance) < 8) break;
			await page.keyboard.press(distance > 0 ? 'ArrowRight' : 'ArrowLeft');
			await page.waitForTimeout(150);
		}

		// Espaço empurra em vez de pausar: a partida segue rodando.
		await page.keyboard.press(' ');
		await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();
	});
});
