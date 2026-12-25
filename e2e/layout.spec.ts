import { expect, test } from '@playwright/test';
import { openHome } from './helpers';

/**
 * Layout no navegador: o tabuleiro tem largura própria (`size`), então precisa
 * de um pai que o centralize e de uma altura que caiba na janela — sem isso ele
 * encosta na esquerda e a tela jogável passa a rolar.
 */
async function boardBox(page: import('@playwright/test').Page, testId: string) {
	const element = page.getByTestId(testId);
	await expect(element).toBeVisible();

	return page.evaluate((id) => {
		const rect = document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect();
		return {
			center: rect.x + rect.width / 2,
			width: rect.width,
			screenCenter: document.documentElement.clientWidth / 2,
			overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
			overflowY: document.documentElement.scrollHeight - window.innerHeight,
		};
	}, testId);
}

test.describe('Layout da tela jogável', () => {
	test('a Cobrinha centraliza o tabuleiro', async ({ page }) => {
		await page.goto('/cobrinha');
		const box = await boardBox(page, 'cobrinha-board');

		expect(Math.abs(box.center - box.screenCenter)).toBeLessThanOrEqual(1);
		expect(box.overflowX).toBeLessThanOrEqual(0);
	});

	test('a Cobrinha continua centralizada com a partida em andamento', async ({ page }) => {
		await page.goto('/cobrinha');
		await page.getByRole('button', { name: 'Jogar', exact: true }).click();

		const box = await boardBox(page, 'cobrinha-board');
		expect(Math.abs(box.center - box.screenCenter)).toBeLessThanOrEqual(1);
	});

	test('a Cobrinha cabe na janela baixa de navegador sem rolar nem sobrepor', async ({ page }) => {
		// 1280x720 é o notebook comum: com o tabuleiro estimado por `height * 0.42`
		// o "Jogar" caía abaixo da dobra (a tela rolava 70px) e, como o miolo virou
		// `flex-1`, um tabuleiro maior que a área passa por cima do direcional.
		await page.setViewportSize({ width: 1280, height: 720 });
		await page.goto('/cobrinha');

		const box = await boardBox(page, 'cobrinha-board');
		expect(box.overflowY).toBeLessThanOrEqual(0);
		// A área medida não pode espremer o tabuleiro a ponto de não dar para jogar.
		expect(box.width).toBeGreaterThanOrEqual(180);
		await expect(page.getByRole('button', { name: 'Jogar', exact: true })).toBeInViewport();

		const gap = await page.evaluate(() => {
			const board = document.querySelector('[data-testid="cobrinha-board"]')!.getBoundingClientRect();
			const joystick = document.querySelector('[data-testid="joystick-0"]')!.getBoundingClientRect();
			return joystick.y - (board.y + board.height);
		});
		expect(gap).toBeGreaterThanOrEqual(0);
	});

	test('a Memória centraliza o tabuleiro', async ({ page }) => {
		await page.goto('/memoria');
		const box = await boardBox(page, 'memoria-board');

		expect(Math.abs(box.center - box.screenCenter)).toBeLessThanOrEqual(1);
	});
});

test.describe('Hexágono do modo de jogo', () => {
        // O mesmo botão em toda tela: hexágono sem retângulo, com o nome do modo embaixo.
        const ROTAS = ['/damas', '/velha', '/xadrez', '/cobrinha', '/memoria', '/truco', '/tranca', '/ludo', '/domino', '/pife', '/cartas-e-cores', '/vinte-um', '/batalha-naval'];

        for (const rota of ROTAS) {
                test(`${rota} usa o hexágono com o nome embaixo`, async ({ page }) => {
                        await page.goto(rota);

                        const botao = page.getByRole('button', { name: /Modo de jogo/ });
                        await expect(botao).toBeVisible();

                        // `page.evaluate` busca o nó na hora: telas que se redesenham
                        // deixariam um handle do `locator.evaluate` fora do documento,
                        // e `getComputedStyle` de nó solto volta vazio.
                        const medidas = await page.evaluate(() => {
                                const el = document.querySelector('[aria-label^="Modo de jogo"]');
                                if (!el) return null;
                                const estilo = getComputedStyle(el);
                                const forma = el.querySelector('svg polygon')!.getBoundingClientRect();
                                const caixa = el.getBoundingClientRect();
                                return {
                                        poligonos: el.querySelectorAll('svg polygon').length,
                                        raio: estilo.borderTopLeftRadius,
                                        fundo: estilo.backgroundColor,
                                        borda: estilo.borderTopWidth,
                                        sobraEmbaixo: Math.round(caixa.bottom - forma.bottom),
                                };
                        });

                        expect(medidas).toMatchObject({ poligonos: 1, raio: '0px', fundo: 'rgba(0, 0, 0, 0)', borda: '0px' });
                        // O rótulo do modo fica abaixo da forma, não dentro dela.
                        if (!medidas) throw new Error('botão do modo sem forma na tela');
                        expect(medidas.sobraEmbaixo).toBeGreaterThanOrEqual(10);
                });
        }
});

test.describe('APK na home', () => {
	test('no cabeçalho largo vira hexágono ao lado do modo de jogo', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		await openHome(page);

		const apk = page.getByTestId('baixar-apk');
		await expect(apk).toBeVisible();
		await expect(apk.getByText('Baixar APK')).toBeVisible();

		const boxes = await page.evaluate(() => {
			const box = (element: Element | null) => {
				if (!element) throw new Error('elemento ausente');
				const rect = element.getBoundingClientRect();
				return { x: rect.x, width: rect.width, centerY: rect.y + rect.height / 2 };
			};
			return {
				apk: box(document.querySelector('[data-testid="baixar-apk"]')),
				mode: box(document.querySelector('[aria-label^="Modo de jogo"]')),
			};
		});

		// Hexágono, não o card largo.
		expect(boxes.apk.width).toBeLessThan(100);
		// O card continua no DOM (quem esconde é o CSS), então o teste confere.
		await expect(page.getByTestId('baixar-apk-card')).toBeHidden();
		// Na mesma linha do modo de jogo, logo à direita dele.
		expect(Math.abs(boxes.apk.centerY - boxes.mode.centerY)).toBeLessThanOrEqual(2);
		expect(boxes.apk.x).toBeGreaterThan(boxes.mode.x + boxes.mode.width - 1);
		expect(boxes.apk.x - (boxes.mode.x + boxes.mode.width)).toBeLessThanOrEqual(24);
	});

	test('no celular continua como card, com o tamanho do APK', async ({ page }) => {
		await page.setViewportSize({ width: 412, height: 900 });
		await openHome(page);

		const apk = page.getByTestId('baixar-apk-card');
		await expect(apk).toBeVisible();
		await expect(apk.getByText('Baixar o APK (Android)')).toBeVisible();
		await expect(page.getByTestId('baixar-apk')).toBeHidden();

		const width = (await apk.boundingBox())?.width ?? 0;
		expect(width).toBeGreaterThan(200);
	});

	// O formato vem do CSS, então vale até sem hidratar: é esse HTML que o
	// `expo export` pré-renderiza e que aparece no primeiro quadro (e para quem
	// abre o site antes do JS baixar).
	test('o formato já sai certo no HTML pré-renderizado, sem JavaScript', async ({ browser }) => {
		const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 800 } });
		const page = await context.newPage();

		await page.goto('/');
		await expect(page.getByTestId('baixar-apk')).toBeVisible();
		await expect(page.getByTestId('baixar-apk-card')).toBeHidden();

		await page.setViewportSize({ width: 412, height: 900 });
		await expect(page.getByTestId('baixar-apk-card')).toBeVisible();
		await expect(page.getByTestId('baixar-apk')).toBeHidden();

		await context.close();
	});
});
