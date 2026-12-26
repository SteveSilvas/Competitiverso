import { expect, Page, test } from '@playwright/test';
import { dragFrom } from './helpers';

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

/** Coluna (0-based) da caixa que está caindo. */
async function fallingColumn(page: Page): Promise<number> {
	const field = await page.getByTestId('caixas-field').boundingBox();
	const box = await page.getByTestId('caixas-box').boundingBox();
	if (!field || !box) throw new Error('caixa ou campo não medido');

	const cell = (field.width - 12) / 8;
	return Math.round((box.x - field.x - 6) / cell);
}

/** Sai de baixo da caixa: na casa do construtor ela explode e a partida acaba. */
async function desviarDaCaixa(page: Page) {
	const col = await fallingColumn(page);
	await tapColumn(page, col === 0 ? 1 : col - 1);
	await expect.poll(async () => builderColumn(page)).toBe(col === 0 ? 2 : col);
}

test.describe('Caixas', () => {
	test('começa parado e o Jogar liga a partida', async ({ page }) => {
		await page.goto('/caixas');

		await expect(page.getByText('Pronto para começar')).toBeVisible();
		await expect(page.getByTestId('caixas-field')).toBeVisible();
		await expect(page.getByTestId('caixas-builder')).toBeVisible();
		// O movimento é o direcional da cobrinha: os botões de passo não existem mais.
		await expect(page.getByTestId('caixas-joystick')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Cima' })).toHaveCount(0);
		// A queda acelerada tem hexágono próprio, à direita do direcional.
		await expect(page.getByTestId('caixas-soft-drop')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Descer' })).toBeDisabled();
		await expect(page.getByRole('button', { name: 'Empurrar' })).toBeDisabled();

		await page.getByRole('button', { name: 'Jogar' }).click();

		await expect(page.getByText('Você está jogando')).toBeVisible();
		await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();
	});

	test('o direcional fica à esquerda e as duas ações em hexágonos à direita', async ({ page }) => {
		await page.goto('/caixas');

		const joystick = await page.getByTestId('caixas-joystick').boundingBox();
		const descer = await page.getByTestId('caixas-soft-drop').boundingBox();
		const empurrar = await page.getByTestId('caixas-push').boundingBox();
		if (!joystick || !descer || !empurrar) throw new Error('controles não medidos');

		// Direcional à esquerda; os dois hexágonos na mesma linha à direita dele.
		expect(joystick.x + joystick.width).toBeLessThan(descer.x);
		expect(Math.abs(descer.y - empurrar.y)).toBeLessThan(2);
		// Com folga entre eles: encostados, o dedo que desce a caixa empurrava sem querer.
		expect(empurrar.x - (descer.x + descer.width)).toBeGreaterThanOrEqual(8);

		// Pequenos e no padrão do resto do app: hexágono sem retângulo, nome embaixo.
		for (const testId of ['caixas-soft-drop', 'caixas-push']) {
			const medidas = await page.evaluate((id) => {
				const el = document.querySelector(`[data-testid="${id}"]`);
				if (!el) return null;
				const estilo = getComputedStyle(el);
				const forma = el.querySelector('svg polygon')!.getBoundingClientRect();
				const caixa = el.getBoundingClientRect();
				return {
					poligonos: el.querySelectorAll('svg polygon').length,
					raio: estilo.borderTopLeftRadius,
					fundo: estilo.backgroundColor,
					borda: estilo.borderTopWidth,
					largura: Math.round(caixa.width),
					sobraEmbaixo: Math.round(caixa.bottom - forma.bottom),
				};
			}, testId);

			expect(medidas).toMatchObject({ poligonos: 1, raio: '0px', fundo: 'rgba(0, 0, 0, 0)', borda: '0px' });
			if (!medidas) throw new Error('hexágono não encontrado');
			expect(medidas.largura).toBeLessThanOrEqual(60);
			expect(medidas.sobraEmbaixo).toBeGreaterThanOrEqual(10);
		}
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

		// Sai de baixo da caixa: na cabeça do construtor ela explodiria.
		await desviarDaCaixa(page);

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

			if (col < 1 || col > 6) continue;

			// Fica ao lado da caixa: embaixo dela a caixa explodiria na cabeça dele.
			await tapColumn(page, col - 1);
			await expect.poll(async () => builderColumn(page)).toBe(col);
			await expect.poll(async () => Number(await page.getByTestId('caixas-score').textContent())).toBe(1);

			// O toque na coluna da caixa é barrado e vira ele de frente para ela.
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

	test('o pulo sobe uma casa e a gravidade devolve o construtor ao chão', async ({ page }) => {
		await page.goto('/caixas');
		await page.getByRole('button', { name: 'Jogar' }).click();

		const builderY = async () => {
			const box = await page.getByTestId('caixas-builder').boundingBox();
			if (!box) throw new Error('construtor não medido');
			return box.y;
		};

		const ground = await builderY();
		await dragFrom(page, 'caixas-joystick', 0, -60);

		// O pulo tira o pé do chão por uma casa...
		await expect.poll(async () => Math.round(ground - (await builderY()))).toBeGreaterThan(4);

		// ...e o tempo de ar acaba: ele volta ao chão sozinho, sem passo nenhum.
		await expect.poll(builderY, { timeout: 3000 }).toBeGreaterThan(ground - 4);
	});

	test('o pulo leva o construtor para cima da caixa vizinha', async ({ page }) => {
		// Caixa sempre na coluna 0: a pilha encaixa longe da coluna onde ele começa.
		await page.addInitScript(() => {
			Math.random = () => 0.05;
		});
		await page.goto('/caixas');
		await page.getByRole('button', { name: 'Jogar' }).click();

		await expect(page.getByTestId('caixas-stack').first()).toBeVisible({ timeout: 20000 });

		const field = await page.getByTestId('caixas-field').boundingBox();
		if (!field) throw new Error('campo não medido');
		const cell = (field.width - 12) / 8;

		// Ao lado da caixa, no chão.
		await tapColumn(page, 1);
		await expect.poll(async () => builderColumn(page)).toBe(2);

		const beside = await page.getByTestId('caixas-builder').boundingBox();
		if (!beside) throw new Error('construtor não medido');

		// Pula e entra na coluna da caixa no ar: ele fica em cima dela, uma casa acima.
		await page.keyboard.press('ArrowUp');
		await page.waitForTimeout(80);
		await page.keyboard.press('ArrowLeft');
		await expect.poll(async () => builderColumn(page), { timeout: 3000 }).toBe(1);

		await page.waitForTimeout(600);
		const onTop = await page.getByTestId('caixas-builder').boundingBox();
		if (!onTop) throw new Error('construtor não medido');
		expect(Math.round(beside.y - onTop.y)).toBeGreaterThan(cell - 5);
	});

	test('o direcional anda uma casa para cada lado', async ({ page }) => {
		await page.goto('/caixas');
		await page.getByRole('button', { name: 'Jogar' }).click();

		const start = await builderColumn(page);
		await dragFrom(page, 'caixas-joystick', 60, 0);
		await expect.poll(async () => builderColumn(page)).toBe(start + 1);

		await dragFrom(page, 'caixas-joystick', -60, 0);
		await expect.poll(async () => builderColumn(page)).toBe(start);
	});

	test('a caixa que cai no construtor explode e encerra a partida', async ({ page }) => {
		await page.goto('/caixas');
		await page.getByRole('button', { name: 'Jogar' }).click();

		// Vai para baixo da caixa: é na casa dele que ela bate.
		const col = await fallingColumn(page);
		await tapColumn(page, col);
		await expect.poll(async () => builderColumn(page)).toBe(col + 1);

		await expect(page.getByTestId('caixas-explosion')).toBeVisible({ timeout: 20_000 });
		await expect(page.getByText('A caixa explodiu', { exact: true })).toBeVisible();
		// O resultado espera a animação: ele chega depois, com o título da explosão.
		await expect(page.getByText('A caixa explodiu!')).toBeVisible({ timeout: 20_000 });
		await expect(page.getByRole('button', { name: /Jogar Novamente/ })).toBeVisible();
	});

	test('depois da explosão o Jogar Novamente recomeça sem explosão no campo', async ({ page }) => {
		await page.goto('/caixas');
		await page.getByRole('button', { name: 'Jogar' }).click();

		const col = await fallingColumn(page);
		await tapColumn(page, col);
		await expect(page.getByTestId('caixas-explosion')).toBeVisible({ timeout: 20_000 });

		await page.getByRole('button', { name: /Jogar Novamente/ }).click({ timeout: 20_000 });

		await expect(page.getByTestId('caixas-explosion')).toBeHidden();
		await expect(page.getByText('Você está jogando')).toBeVisible();
	});

	test('um toque na seta para baixo desce a caixa uma casa', async ({ page }) => {
		await page.goto('/caixas');
		await page.getByRole('button', { name: 'Jogar' }).click();

		const field = await page.getByTestId('caixas-field').boundingBox();
		if (!field) throw new Error('campo não medido');
		const cell = field.height / 13;

		const before = await page.getByTestId('caixas-box').boundingBox();
		if (!before) throw new Error('caixa não medida');

		await page.getByTestId('caixas-soft-drop').click();

		const after = await page.getByTestId('caixas-box').boundingBox();
		if (!after) throw new Error('caixa não medida');
		// Uma casa na hora, sem esperar os 520 ms da gravidade do nível 1.
		expect(after.y - before.y).toBeGreaterThan(cell * 0.8);
	});

	test('segurar a seta para baixo derruba a caixa bem antes da gravidade', async ({ page }) => {
		await page.goto('/caixas');
		await page.getByRole('button', { name: 'Jogar' }).click();

		// Sai de baixo da caixa: na cabeça do construtor ela explodiria.
		await desviarDaCaixa(page);

		const button = await page.getByTestId('caixas-soft-drop').boundingBox();
		if (!button) throw new Error('botão não medido');

		// Do topo ao chão são 12 casas: com a gravidade do nível 1 (520 ms) isso
		// levaria mais de 6 s; segurado, o botão encaixa a caixa em ~1 s.
		await page.mouse.move(button.x + button.width / 2, button.y + button.height / 2);
		await page.mouse.down();
		await expect
			.poll(async () => Number(await page.getByTestId('caixas-score').textContent()), { timeout: 4000 })
			.toBeGreaterThan(0);
		await page.mouse.up();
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

		// A seta para baixo apressa a queda sem parar a partida.
		const above = await page.getByTestId('caixas-box').boundingBox();
		await page.keyboard.press('ArrowDown');
		const below = await page.getByTestId('caixas-box').boundingBox();
		if (!above || !below) throw new Error('caixa não medida');
		expect(below.y).toBeGreaterThan(above.y);

		// Espaço empurra em vez de pausar: a partida segue rodando.
		await page.keyboard.press(' ');
		await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();
	});

	// O modal de fim de partida é o VictoryModal, compartilhado por todos os jogos:
	// o Caixas só é o caminho mais curto até ele.
	test('o fim de partida oferece Início à esquerda do ver tabuleiro', async ({ page }) => {
		await page.goto('/caixas');
		await page.getByRole('button', { name: 'Jogar' }).click();

		// Fica na coluna da caixa: ela cai no construtor e encerra a partida.
		await desviarDaCaixa(page);
		const col = await fallingColumn(page);
		await tapColumn(page, col);
		await expect.poll(async () => builderColumn(page)).toBe(col + 1);
		await expect(page.getByText('A caixa explodiu!')).toBeVisible({ timeout: 20_000 });

		const inicio = await page.getByTestId('victory-home').boundingBox();
		const tabuleiro = await page.getByRole('button', { name: 'Ver tabuleiro' }).boundingBox();
		if (!inicio || !tabuleiro) throw new Error('botões do resultado não medidos');

		// Lado a lado, com o Início à esquerda do Ver tabuleiro.
		expect(inicio.x + inicio.width).toBeLessThan(tabuleiro.x);
		expect(Math.abs(inicio.y + inicio.height / 2 - (tabuleiro.y + tabuleiro.height / 2))).toBeLessThan(8);

		await page.getByTestId('victory-home').click();

		await expect.poll(() => new URL(page.url()).pathname).toBe('/');
		await expect(page.getByTestId('caixas-tap-area')).toHaveCount(0);
		await expect(page.getByRole('button', { name: /^Detalhes de / }).first()).toBeVisible();
	});
});
