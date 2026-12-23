import { expect, test } from '@playwright/test';

/** Letra sorteada na rodada, lida do cartão grande. */
async function currentLetter(page: import('@playwright/test').Page) {
	const letter = ((await page.getByTestId('stop-letter').textContent()) ?? '').trim();
	expect(letter).toMatch(/^[A-Z]$/);
	return letter;
}

async function fillAnswers(page: import('@playwright/test').Page, values: string[]) {
	for (let index = 0; index < values.length; index += 1) {
		await page.getByTestId(`stop-answer-${index}`).fill(values[index]);
	}
}

test.describe('Stop', () => {
	test('duas pessoas jogam uma rodada e a conferência pontua', async ({ page }) => {
		await page.goto('/stop?mode=versus');

		await expect(page.getByText('Uma letra, cinco categorias')).toBeVisible();
		await page.getByRole('button', { name: 'Começar' }).click();

		const letter = await currentLetter(page);

		await fillAnswers(page, Array.from({ length: 5 }, (_, index) => `${letter}bacaxi${index}`));
		await page.getByRole('button', { name: 'STOP!' }).click();

		// O aparelho passa para o segundo jogador com as respostas escondidas.
		await expect(page.getByText('APARELHO NA MÃO DE')).toBeVisible();
		await page.getByRole('button', { name: 'Sou Jogador 2' }).click();

		// A primeira palavra repete a do jogador 1; as outras são inéditas.
		await fillAnswers(page, [
			`${letter}bacaxi0`,
			`${letter}ve`,
			`${letter}nel`,
			`${letter}bacate`,
			`${letter}nzol`,
		]);
		await page.getByRole('button', { name: 'STOP!' }).click();

		await expect(page.getByText('+5').first()).toBeVisible();
		await expect(page.getByText('+10').first()).toBeVisible();
		await expect(page.getByRole('button', { name: 'Próxima rodada' })).toBeVisible();

		await page.getByRole('button', { name: 'Próxima rodada' }).click();
		await expect(page.getByText('RODADA 2/5')).toBeVisible();
		await expect(page.getByTestId('stop-answer-0')).toHaveValue('');
	});

	test('no modo solo o Stop revela na hora', async ({ page }) => {
		await page.goto('/stop');

		await page.getByRole('button', { name: 'Jogar sozinho' }).click();
		await page.getByRole('button', { name: 'Começar' }).click();

		const letter = await currentLetter(page);
		await fillAnswers(page, Array.from({ length: 5 }, (_, index) => `${letter}mor${index}`));
		await page.getByRole('button', { name: 'STOP!' }).click();

		// Um jogador só: sem passar o aparelho, vai direto para a conferência.
		await expect(page.getByText('APARELHO NA MÃO DE')).toBeHidden();
		await expect(page.getByRole('button', { name: 'Próxima rodada' })).toBeVisible();
	});

	test('o relógio do turno conta para baixo', async ({ page }) => {
		await page.goto('/stop?mode=versus');
		await page.getByRole('button', { name: 'Começar' }).click();

		const seconds = async () =>
			Number(((await page.getByTestId('stop-timer').textContent()) ?? '').replace('s', ''));

		const first = await seconds();
		await page.waitForTimeout(1_600);
		expect(await seconds()).toBeLessThan(first);
	});

	test('resposta fora da letra não pontua na conferência', async ({ page }) => {
		await page.goto('/stop');
		await page.getByRole('button', { name: 'Começar' }).click();

		const letter = await currentLetter(page);
		const wrong = letter === 'Z' ? 'Abacaxi' : 'Zebra';
		await fillAnswers(page, Array.from({ length: 5 }, () => wrong));
		await page.getByRole('button', { name: 'STOP!' }).click();

		await expect(page.getByText('+0').first()).toBeVisible();
	});
});
