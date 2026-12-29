import { expect, test, type Page } from '@playwright/test';
import { dragFrom, openHome } from './helpers';

/**
 * O botão da borda não escreve o nome da regra: o ícone é que diz. Caixa sólida
 * com o zigue-zague do choque = duras; caixa pontilhada = atravessáveis.
 */
async function expectBordersChip(page: Page, walls: 'duras' | 'atravessáveis') {
        const chip = page.getByTestId('cobrinha-bordas');
        await expect(chip).toHaveAccessibleName(new RegExp(`Bordas ${walls}`, 'i'));
        await expect(chip.getByText('Bordas')).toBeVisible();

        // Hexágono regular, no mesmo tamanho do botão de modo: um polígono e
        // nenhuma caixa (fundo, borda ou canto) por trás do ícone.
        await expect(chip.locator('svg polygon')).toHaveCount(1);
        const caixas = await chip.evaluate((el) =>
                Array.from(el.querySelectorAll('*')).filter((node) => {
                        const style = getComputedStyle(node);
                        return (
                                style.borderTopLeftRadius !== '0px' ||
                                style.borderTopWidth !== '0px' ||
                                style.backgroundColor !== 'rgba(0, 0, 0, 0)'
                        );
                }).length,
        );
        expect(caixas).toBe(0);

        const dashed = await chip.locator('rect').getAttribute('stroke-dasharray');
        expect(dashed === null).toBe(walls === 'duras');
}

test.describe('Cobrinha', () => {
        test('o direcional vira a cobra e começa a partida', async ({ page }) => {
                await page.goto('/cobrinha');

                await expect(page.getByText('Pronto para começar')).toBeVisible();
                await expect(page.getByTestId('joystick-0')).toBeVisible();

                await dragFrom(page, 'joystick-0', 0, -60);

                await expect(page.getByText('Você está jogando')).toBeVisible();
                await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();
                // A largada é lenta e o banner mostra o ritmo: 250 ms por casa no nível 1.
                await expect(page.getByText('NÍVEL 1 · 250 MS')).toBeVisible();
        });

        test('toque parado no centro do direcional não vira a cobra', async ({ page }) => {
                await page.goto('/cobrinha');

                // `dragFrom` com deslocamento zero é um toque parado no centro: o
                // `page.mouse` não exige que o direcional esteja "estável", e no CI
                // ele nunca fica (é dimensionado pelo tabuleiro; ver AGENTS.md).
                await dragFrom(page, 'joystick-0', 0, 0);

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

        test('escolher versus na home não muda a Cobrinha: ela abre solo', async ({ page }) => {
                await openHome(page);

                await page.getByRole('button', { name: /^Modo de jogo/ }).click();
                // Escolher no modal já fecha e vale para a home.
                await page.getByRole('button', { name: /^Versus\./ }).click();
                await expect(page.getByRole('button', { name: /Modo de jogo: Versus/ })).toBeVisible();

                // Como o Ovni e as Caixas, a Cobrinha ignora o seletor de fora: a partida é de uma pessoa só.
                await page.getByRole('button', { name: /^Cobrinha,/ }).click();

                await expect(page).toHaveURL(/mode=solo/);
                await expect(page.getByRole('button', { name: /Modo de jogo: Partida solo/ })).toBeVisible();
                await expect(page.getByTestId('joystick-1')).toHaveCount(0);
                await expect(page.getByText('RECORDE')).toBeVisible();
        });

        test('no modo versus cada jogador tem o seu direcional', async ({ page }) => {
                await page.goto('/cobrinha?mode=versus');

                await expect(page.getByTestId('joystick-0')).toBeVisible();
                await expect(page.getByTestId('joystick-1')).toBeVisible();

                await dragFrom(page, 'joystick-1', 0, -60);

                await expect(page.getByText('Duas cobras na pista')).toBeVisible();
                await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();
        });

        test('o botão das bordas abre a escolha e o banner avisa qual vale', async ({ page }) => {
                await page.goto('/cobrinha');

                // O modo de jogo não carrega mais as bordas: elas têm modal próprio, ao lado dele.
                await expectBordersChip(page, 'duras');

                await page.getByTestId('cobrinha-bordas').click();
                await expect(page.getByTestId('cobrinha-bordas-modal')).toBeVisible();
                await expect(page.getByText('BORDAS DO TABULEIRO')).toBeVisible();

                await page.getByTestId('cobrinha-bordas-modal-option-wrap').click();
                await page.getByTestId('cobrinha-bordas-modal-confirm').click();

                await expect(page.getByTestId('cobrinha-bordas-modal')).toHaveCount(0);
                await expectBordersChip(page, 'atravessáveis');
                await expect(page.getByText(/Bordas atravessáveis: sai de um lado e volta pelo outro/)).toBeVisible();

                await page.getByTestId('cobrinha-bordas').click();
                await page.getByTestId('cobrinha-bordas-modal-option-solid').click();
                await page.getByTestId('cobrinha-bordas-modal-confirm').click();
                await expect(page.getByText(/Bordas duras: bater na borda encerra a partida/)).toBeVisible();
        });

        test('abrir a escolha pausa a partida e trocar a borda recomeça o tabuleiro', async ({ page }) => {
                await page.goto('/cobrinha');

                // Joga com a borda atravessável: a cobra não morre enquanto o teste abre o modal.
                await page.getByTestId('cobrinha-bordas').click();
                await page.getByTestId('cobrinha-bordas-modal-option-wrap').click();
                await page.getByTestId('cobrinha-bordas-modal-confirm').click();
                await dragFrom(page, 'joystick-0', 0, -60);
                await expect(page.getByText('Você está jogando')).toBeVisible();

                await page.getByTestId('cobrinha-bordas').click();
                // `Pausado` também casa com o kicker em maiúsculas: exija o label exato.
                await expect(page.getByText(/^Pausado$/)).toBeVisible();

                // Manter as atuais devolve a partida de onde ela parou.
                await page.getByTestId('cobrinha-bordas-modal-dismiss').click();
                await expect(page.getByText('Você está jogando')).toBeVisible();

                // Confirmar outra borda guarda a escolha e recomeça o tabuleiro.
                await page.getByTestId('cobrinha-bordas').click();
                await page.getByTestId('cobrinha-bordas-modal-option-solid').click();
                await page.getByTestId('cobrinha-bordas-modal-confirm').click();
                await expect(page.getByText('Pronto para começar')).toBeVisible();
                await expect(page.getByText(/Bordas duras: bater na borda encerra a partida/)).toBeVisible();
                await expectBordersChip(page, 'duras');
        });

        test('a borda escolhida continua valendo ao fechar e voltar no jogo', async ({ page }) => {
                await page.goto('/cobrinha');

                await page.getByTestId('cobrinha-bordas').click();
                await page.getByTestId('cobrinha-bordas-modal-option-wrap').click();
                await page.getByTestId('cobrinha-bordas-modal-confirm').click();
                await expect(page.getByText(/Bordas atravessáveis/)).toBeVisible();

                // Recarregar joga fora o estado do React: só a preferência salva pode trazer a escolha de volta.
                await page.reload();
                await expect(page.getByText(/Bordas atravessáveis: sai de um lado e volta pelo outro/)).toBeVisible();
                await expectBordersChip(page, 'atravessáveis');

                await page.getByTestId('cobrinha-bordas').click();
                await expect(page.getByTestId('cobrinha-bordas-modal-option-wrap')).toHaveAttribute('aria-label', /escolhida/);
                await page.getByTestId('cobrinha-bordas-modal-option-solid').click();
                await page.getByTestId('cobrinha-bordas-modal-confirm').click();

                // A volta também é lembrada: nada de ficar preso na borda atravessável.
                await page.reload();
                await expect(page.getByText(/Bordas duras: bater na borda encerra a partida/)).toBeVisible();
                await expectBordersChip(page, 'duras');
        });

        test('com borda atravessável a cobra sai de um lado e volta pelo outro', async ({ page }) => {
                await page.goto('/cobrinha?mode=solo');

                await page.getByTestId('cobrinha-bordas').click();
                await page.getByTestId('cobrinha-bordas-modal-option-wrap').click();
                await page.getByTestId('cobrinha-bordas-modal-confirm').click();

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

        test('a sala da Cobrinha abre no portão e avisa que a rede é só no app', async ({ page }) => {
                await page.goto('/cobrinha/online');

                // No navegador não há transporte: o portão explica e não finge que conectou.
                await expect(page.getByText('Partida por Bluetooth só no app Android')).toBeVisible();
                await expect(page.getByRole('button', { name: 'Voltar para a home' })).toBeVisible();
                // O topo da sala é o mesmo das outras telas online: voltar e o hexágono do modo.
                await expect(page.getByRole('button', { name: 'Voltar', exact: true })).toBeVisible();
                await expect(page.getByRole('button', { name: /Modo de jogo/ })).toBeVisible();
        });
});
