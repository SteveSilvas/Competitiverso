import { expect, test } from '@playwright/test';
import { centerOf } from './helpers';

/** Distância do disco até o topo do campo, em pixels. */
async function saucerTop(page: import('@playwright/test').Page) {
        const box = await page.getByTestId('ovni-disco').boundingBox();
        if (!box) throw new Error('disco sem caixa na tela');
        return box.y;
}

/**
 * Entra no Ovni travando a nave do modal que abre antes de decolar. Toda partida
 * começa por aqui: o modal fica por cima da tela e engoliria os cliques.
 */
async function abrirOvni(page: import('@playwright/test').Page) {
        await page.goto('/ovni');
        await page.getByTestId('ovni-setup-confirm').click();
        await expect(page.getByTestId('ovni-setup')).toBeHidden();
}

/**
 * Partida guardada no formato em que a tela grava, para testar a retomada sem
 * depender de passar por colunas na mão.
 */
const PARTIDA_SALVA = {
        state: {
                phaseIndex: 2,
                status: 'running',
                y: 0.42,
                vy: 0.05,
                thrust: true,
                distance: 12.5,
                obstacles: [{ id: 3, x: 1.1, width: 0.15, gapCenter: 0.5, gapSize: 0.34, passed: false }],
                nextId: 4,
                spawnIn: 0.4,
                passed: 5,
                score: 50,
                result: null,
                lastAction: 'Segure para subir.',
        },
        shipId: 'neon',
        at: Date.now(),
};

/** Partida guardada com os três bônus no campo, para conferir o HUD sem esperar o sorteio. */
const PARTIDA_COM_BONUS = {
        state: {
                ...PARTIDA_SALVA.state,
                lives: 2,
                rings: 7,
                bubbleSeconds: 3,
                // Duas colunas abertas na mesma altura: os bônus ficam no vão entre elas,
                // como o motor sorteia.
                obstacles: [
                        { id: 21, kind: 'coluna', x: 0.62, width: 0.15, gapCenter: 0.5, gapSize: 0.4, passed: false },
                        { id: 22, kind: 'coluna', x: 0.95, width: 0.15, gapCenter: 0.5, gapSize: 0.4, passed: false },
                ],
                spawnIn: 5,
                // A fase já entregou os dois bônus de fase: sem isso o motor sorteia outros.
                starSpawned: true,
                bubbleSpawned: true,
                collectibles: [
                        { id: 50, kind: 'star', x: 0.75, y: 0.42 },
                        { id: 51, kind: 'bubble', x: 0.82, y: 0.55 },
                        { id: 52, kind: 'ring', x: 0.68, y: 0.6 },
                ],
        },
        shipId: 'neon',
        at: Date.now(),
};

/** Deixa a partida da constante no `localStorage` antes do app carregar. */
async function guardarPartida(page: import('@playwright/test').Page) {
        await page.addInitScript((save) => {
                localStorage.setItem('competitiverso:ovni', JSON.stringify(save));
        }, PARTIDA_SALVA);
}

test.describe('Ovni', () => {
        test('a configuração abre antes de decolar com as naves no carrossel', async ({ page }) => {
                await page.goto('/ovni');

                await expect(page.getByTestId('ovni-setup')).toBeVisible();
                await expect(page.getByText('Escolha a sua nave')).toBeVisible();
                for (const id of ['prata', 'branco', 'neon', 'vermelho']) {
                        await expect(page.getByTestId(`ovni-setup-option-${id}`)).toBeVisible();
                }
                await expect(page.getByTestId('ovni-setup-option-prata')).toHaveAttribute('aria-label', 'Prata — escolhida');

                // As setas andam pelo carrossel e a escolha acompanha.
                await page.getByTestId('ovni-setup-next').click();
                await expect(page.getByTestId('ovni-setup-option-branco')).toHaveAttribute('aria-label', 'Branco — escolhida');
                await expect(page.getByTestId('ovni-setup-option-prata')).toHaveAttribute('aria-label', 'Prata');
        });

        test('trava a nave escolhida e o campo passa a usar a arte dela', async ({ page }) => {
                await page.goto('/ovni');
                const arte = () => page.getByTestId('ovni-disco').evaluate((el) => el.outerHTML);
                const prata = await arte();

                await page.getByTestId('ovni-setup-option-neon').click();
                await page.getByTestId('ovni-setup-confirm').click();

                await expect(page.getByTestId('ovni-setup')).toBeHidden();
                await expect(page.getByTestId('ovni-nave')).toContainText('Neon');
                await expect.poll(async () => (await arte()) !== prata).toBe(true);
        });

        test('dá para jogar com a nave atual sem escolher outra', async ({ page }) => {
                await page.goto('/ovni');
                await page.getByTestId('ovni-setup-dismiss').click();

                await expect(page.getByTestId('ovni-setup')).toBeHidden();
                await expect(page.getByRole('button', { name: 'Decolar' })).toBeVisible();
                await expect(page.getByTestId('ovni-nave')).toContainText('Prata');
        });

        test('trocar a nave no meio da partida pausa e devolve o voo ao confirmar', async ({ page }) => {
                await abrirOvni(page);
                await page.getByRole('button', { name: 'Decolar' }).click();
                await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();

                await page.getByTestId('ovni-nave').click();
                await expect(page.getByTestId('ovni-setup')).toBeVisible();
                await expect(page.getByRole('button', { name: 'Continuar' })).toBeVisible();

                await page.getByTestId('ovni-setup-confirm').click();
                await expect(page.getByTestId('ovni-setup')).toBeHidden();
                await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();
        });

        test('começa na fase 1 e cai sozinho quando ninguém segura', async ({ page }) => {
                await abrirOvni(page);

                await expect(page.getByRole('button', { name: 'Decolar' })).toBeVisible();
                await expect(page.getByText(/^FASE 1$/)).toBeVisible();
                await page.getByRole('button', { name: 'Decolar' }).click();

                await expect(page.getByText('Bateu a nave!').first()).toBeVisible({ timeout: 20_000 });
                await expect(page.getByRole('button', { name: /Tentar de Novo/ })).toBeVisible();
        });

        test('o resultado oferece recomeçar e o campo volta ao repouso', async ({ page }) => {
                await abrirOvni(page);
                await page.getByRole('button', { name: 'Decolar' }).click();

                const again = page.getByRole('button', { name: /Tentar de Novo/ });
                await expect(again).toBeVisible({ timeout: 20_000 });
                await expect(page.getByText('Bateu a nave!')).toBeVisible();

                await again.click();

                await expect(again).toBeHidden();
                await expect(page.getByRole('button', { name: 'Decolar' })).toBeVisible();
        });

        test('segurar a tela sobe o disco e soltar o derruba', async ({ page }) => {
                await abrirOvni(page);
                await page.getByRole('button', { name: 'Decolar' }).click();
                await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();

                const { x, y } = await centerOf(page, 'ovni-campo');
                await page.mouse.move(x, y);
                await page.mouse.down();

                // Só o disco subindo prova o motor: a tela não tem mais o rótulo do estado.
                const before = await saucerTop(page);
                await page.waitForTimeout(600);
                const held = await saucerTop(page);
                expect(held).toBeLessThan(before - 20);

                await page.mouse.up();

                // Solto, ele ainda sobe um instante (o motor tem um mínimo de empuxo) e então cai.
                await expect.poll(() => saucerTop(page), { timeout: 4_000 }).toBeGreaterThan(held + 20);
        });

        test('toque fora do campo também liga o motor', async ({ page }) => {
                await abrirOvni(page);
                await page.getByRole('button', { name: 'Decolar' }).click();
                await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();

                // A dica fica embaixo do campo: é o "qualquer lugar da tela".
                const box = await page.getByText(/^Qualquer toque sobe/).boundingBox();
                if (!box) throw new Error('dica sem caixa na tela');

                const antes = await saucerTop(page);
                await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
                await page.mouse.down();
                await page.waitForTimeout(500);
                const segurando = await saucerTop(page);
                expect(segurando).toBeLessThan(antes - 20);

                await page.mouse.up();

                // O mesmo vale soltando fora do campo: sobe um instante e volta a cair.
                await expect.poll(() => saucerTop(page), { timeout: 4_000 }).toBeGreaterThan(segurando + 20);
        });

        test('guarda o voo e oferece continuar quando a tela abre de novo', async ({ page }) => {
                await abrirOvni(page);
                await page.getByRole('button', { name: 'Decolar' }).click();
                await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();

                // Sobe um pouco e pausa: pausado o estado fica parado e a gravação acontece.
                const { x, y } = await centerOf(page, 'ovni-campo');
                await page.mouse.move(x, y);
                await page.mouse.down();
                await page.waitForTimeout(700);
                await page.mouse.up();
                await page.getByRole('button', { name: 'Pausar' }).click();
                await expect(page.getByRole('button', { name: 'Continuar' })).toBeVisible();

                await page.waitForTimeout(2_500);
                expect(await page.evaluate(() => localStorage.getItem('competitiverso:ovni'))).not.toBeNull();

                await page.reload();
                await expect(page.getByText('Continuar de onde parou?')).toBeVisible();
                await expect(page.getByTestId('ovni-continuar')).toBeVisible();

                await page.getByTestId('ovni-continuar').click();

                await expect(page.getByTestId('ovni-setup')).toBeHidden();
                // Continuar devolve o voo: o disco volta a cair sozinho.
                await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible();
        });

        test('continuar retoma a fase, os obstáculos e a nave da partida guardada', async ({ page }) => {
                await guardarPartida(page);
                await page.goto('/ovni');

                await expect(page.getByText('Continuar de onde parou?')).toBeVisible();
                await expect(page.getByText(/Fase 3 · Lua do Futuro · 50 pontos/)).toBeVisible();

                await page.getByTestId('ovni-continuar').click();

                await expect(page.getByTestId('ovni-setup')).toBeHidden();
                await expect(page.getByText(/^FASE 3$/)).toBeVisible();
                await expect(page.getByTestId('ovni-colunas')).toContainText('5/18');
                await expect(page.getByTestId('ovni-nave')).toContainText('Neon');
        });

        test('continuar depois deixa a partida guardada parada na tela', async ({ page }) => {
                await guardarPartida(page);
                await page.goto('/ovni');

                await page.getByTestId('ovni-setup-dismiss').click();

                await expect(page.getByTestId('ovni-setup')).toBeHidden();
                await expect(page.getByRole('button', { name: 'Continuar' })).toBeVisible();
                // O voo guardado também volta nos contadores do topo.
                await expect(page.getByTestId('ovni-colunas')).toContainText('5/18');
        });

        test('o modal deixa escolher entre bônus e voo limpo', async ({ page }) => {
                await page.goto('/ovni');

                const bonus = page.getByTestId('ovni-setup-bonus');
                await expect(bonus).toHaveAttribute('aria-label', 'Bônus coletáveis: Ligado · estrela, bolha e argolas');
                await expect(page.getByTestId('ovni-setup-rastro')).toBeVisible();

                await bonus.click();
                await expect(bonus).toHaveAttribute('aria-label', 'Bônus coletáveis: Desligado · voo limpo');

                await page.getByTestId('ovni-setup-confirm').click();
                await expect(page.getByTestId('ovni-setup')).toBeHidden();

                // Sem bônus o campo não tem HUD nos cantos nem item para recolher.
                await expect(page.getByTestId('ovni-hud-argolas')).toHaveCount(0);
                await expect(page.getByTestId('ovni-hud-estrelas')).toHaveCount(0);
                await expect(page.getByTestId('ovni-coletavel-star')).toHaveCount(0);

                // E a escolha sobrevive ao Reiniciar, sem voltar a ligar os bônus.
                await page.getByRole('button', { name: 'Reiniciar' }).click();
                await expect(page.getByTestId('ovni-hud-argolas')).toHaveCount(0);

                // Reabrir a configuração mostra o voo limpo marcado e religa ao confirmar.
                await page.getByTestId('ovni-nave').click();
                await expect(page.getByTestId('ovni-setup')).toBeVisible();
                await expect(page.getByTestId('ovni-setup-bonus')).toHaveAttribute(
                        'aria-label',
                        'Bônus coletáveis: Desligado · voo limpo',
                );
                await page.getByTestId('ovni-setup-bonus').click();
                await page.getByTestId('ovni-setup-confirm').click();
                await expect(page.getByTestId('ovni-hud-argolas')).toBeVisible();
        });

        test('os bônus ficam no campo com os contadores nos cantos', async ({ page }) => {
                await page.addInitScript((save) => {
                        localStorage.setItem('competitiverso:ovni', JSON.stringify(save));
                }, PARTIDA_COM_BONUS);
                await page.goto('/ovni');

                // Continuar devolve o voo; pausar logo em seguida congela os bônus no lugar.
                await page.getByTestId('ovni-continuar').click();
                await page.getByRole('button', { name: 'Pausar' }).click();

                await expect(page.getByTestId('ovni-coletavel-star')).toBeVisible();
                await expect(page.getByTestId('ovni-coletavel-bubble')).toBeVisible();
                await expect(page.getByTestId('ovni-coletavel-ring')).toBeVisible();

                await expect(page.getByTestId('ovni-hud-argolas')).toContainText('7');
                await expect(page.getByTestId('ovni-hud-estrelas').locator('svg')).toHaveCount(2);
                // A bolha ativa deixa o disco translúcido com a bolha de sabão em volta.
                await expect(page.getByTestId('ovni-bolha-escudo')).toBeVisible();
                });

        test('a partida guardada já chega lida no primeiro quadro, com a nave marcada', async ({ page }) => {
                await guardarPartida(page);
                await page.goto('/ovni');

                // Leitura síncrona: o modal de entrada já nasce sabendo do save, sem
                // janela em que dê para confirmar a nave antes de ele chegar.
                await expect(page.getByText('Continuar de onde parou?')).toBeVisible();

                // Começar novo jogo mantém a nave da partida salva marcada no carrossel.
                await page.getByTestId('ovni-setup-confirm').click();
                await expect(page.getByTestId('ovni-nave')).toContainText('Neon');
                await expect(page.getByRole('button', { name: 'Decolar' })).toBeVisible();
        });

        test('começar novo jogo descarta a partida guardada', async ({ page }) => {
                await guardarPartida(page);
                await page.goto('/ovni');

                await page.getByTestId('ovni-setup-confirm').click();

                await expect(page.getByTestId('ovni-setup')).toBeHidden();
                await expect(page.getByRole('button', { name: 'Decolar' })).toBeVisible();
                await expect(page.getByText(/^FASE 1$/)).toBeVisible();
                await expect(page.getByTestId('ovni-colunas')).toContainText('0/12');
                await expect.poll(() => page.evaluate(() => localStorage.getItem('competitiverso:ovni'))).toBeNull();
        });

        test('as colunas ficam em hexágono ao lado do Voltar, sem a caixa de pontos', async ({ page }) => {
                await abrirOvni(page);

                // O retângulo de pontos saiu da tela.
                await expect(page.getByText('PONTOS')).toHaveCount(0);

                const voltar = page.getByRole('button', { name: 'Voltar' });
                const colunas = page.getByTestId('ovni-colunas');

                // Hexágono: um polígono, sem fundo, borda ou canto de retângulo por trás.
                const forma = colunas.locator('svg polygon');
                await expect(forma).toHaveCount(1);
                const caixa = await colunas.evaluate((el) => {
                        const style = getComputedStyle(el);
                        return { raio: style.borderTopLeftRadius, fundo: style.backgroundColor, borda: style.borderTopWidth };
                });
                expect(caixa).toEqual({ raio: '0px', fundo: 'rgba(0, 0, 0, 0)', borda: '0px' });

                // Na primeira linha, à direita do Voltar.
                const caixaVoltar = await voltar.boundingBox();
                const caixaHex = await colunas.boundingBox();
                if (!caixaVoltar || !caixaHex) throw new Error('topo sem caixa na tela');
                // Mesma linha: os centros batem (o hexágono é mais alto por causa do nome embaixo).
                const meioVoltar = caixaVoltar.y + caixaVoltar.height / 2;
                const meioHex = caixaHex.y + caixaHex.height / 2;
                expect(Math.abs(meioVoltar - meioHex)).toBeLessThan(8);
                expect(caixaHex.x).toBeGreaterThan(caixaVoltar.x + caixaVoltar.width);

                // Só a contagem dentro da forma, o nome embaixo.
                const dentro = await colunas.getByText('0/12').boundingBox();
                const poligono = await forma.boundingBox();
                const nome = await colunas.getByText('Colunas').boundingBox();
                if (!dentro || !poligono || !nome) throw new Error('hexágono sem caixa na tela');
                expect(dentro.x).toBeGreaterThanOrEqual(poligono.x - 2);
                expect(dentro.x + dentro.width).toBeLessThanOrEqual(poligono.x + poligono.width + 2);
                expect(dentro.y).toBeGreaterThanOrEqual(poligono.y - 2);
                expect(dentro.y + dentro.height).toBeLessThanOrEqual(poligono.y + poligono.height + 2);
                expect(nome.y).toBeGreaterThan(poligono.y + poligono.height - 2);
        });

        test('o topo é modo + nave em hexágonos lado a lado, com o nome embaixo e sem título', async ({ page }) => {
                await abrirOvni(page);

                // O nome do jogo saiu da tela: o topo agora é só controle.
                await expect(page.getByText('Ovni', { exact: true })).toHaveCount(0);

                const modo = page.getByRole('button', { name: /Modo de jogo/ });
                const nave = page.getByTestId('ovni-nave');

                // Os dois são hexágonos: nada de retângulo (fundo, borda ou canto) por trás.
                for (const botao of [modo, nave]) {
                        const caixa = await botao.evaluate((el) => {
                                const style = getComputedStyle(el);
                                return { raio: style.borderTopLeftRadius, fundo: style.backgroundColor, borda: style.borderTopWidth };
                        });
                        expect(caixa).toEqual({ raio: '0px', fundo: 'rgba(0, 0, 0, 0)', borda: '0px' });
                        await expect(botao.locator('svg polygon')).toHaveCount(1);
                }

                // Lado a lado: mesma linha, a nave à direita do modo.
                const caixaModo = await modo.boundingBox();
                const caixaNave = await nave.boundingBox();
                if (!caixaModo || !caixaNave) throw new Error('botões sem caixa na tela');
                expect(Math.abs(caixaModo.y - caixaNave.y)).toBeLessThan(8);
                expect(caixaNave.x).toBeGreaterThan(caixaModo.x + caixaModo.width - 6);

                // O nome da opção fica abaixo da forma, não dentro dela.
                const forma = await nave.locator('svg polygon').boundingBox();
                const nome = await nave.getByText('Prata').boundingBox();
                if (!forma || !nome) throw new Error('hexágono da nave sem caixa na tela');
                expect(nome.y).toBeGreaterThan(forma.y + forma.height - 2);
        });

        test('a situação da nave não tem mais caixa: o campo vem colado no placar', async ({ page }) => {
                await abrirOvni(page);

                // Pronto / Em voo saíram da tela: quem diz o estado é o botão do rodapé.
                for (const texto of ['Pronto para decolar', 'Motor ligado', 'Caindo devagar']) {
                        await expect(page.getByText(texto)).toHaveCount(0);
                }

                const topo = await page.getByTestId('ovni-topo').boundingBox();
                const campo = await page.getByTestId('ovni-campo').boundingBox();
                if (!topo || !campo) throw new Error('topo ou campo sem caixa na tela');
                // Abaixo do topo só ficam a fase e o espaço dela: um banner deixaria mais de 100 px de vão.
                expect(campo.y - (topo.y + topo.height)).toBeLessThan(100);
        });

        test('a chama do motor segue a cor da nave, menos na prata', async ({ page }) => {
                // A prata queima no azul de gás; as outras, na própria cor.
                const chamas = {
                        prata: { solto: 'rgb(2, 132, 199)', aceso: 'rgb(56, 189, 248)' },
                        branco: { solto: 'rgb(148, 163, 184)', aceso: 'rgb(241, 245, 249)' },
                        neon: { solto: 'rgb(168, 85, 247)', aceso: 'rgb(232, 121, 249)' },
                        vermelho: { solto: 'rgb(185, 28, 28)', aceso: 'rgb(248, 113, 113)' },
                        rosa: { solto: 'rgba(244, 114, 182, 0.12)', aceso: 'rgba(244, 114, 182, 0.35)' },
                };

                // Partida guardada de outro teste deixaria o modal de retomada na frente.
                await page.addInitScript(() => localStorage.removeItem('competitiverso:ovni'));

                const chama = page.getByTestId('ovni-chama');
                for (const [id, esperado] of Object.entries(chamas)) {
                        await page.goto('/ovni');
                        await page.getByTestId(`ovni-setup-option-${id}`).click();
                        await page.getByTestId('ovni-setup-confirm').click();
                        await expect(page.getByTestId('ovni-setup')).toBeHidden();

                        // Motor solto: só o halo apagado, sem pluma.
                        await expect(chama).toHaveCSS('background-color', esperado.solto);
                        await expect(page.getByTestId('ovni-pluma')).toHaveCount(0);

                        // Segurando, o halo acende na cor da nave e a pluma aparece.
                        const { x, y } = await centerOf(page, 'ovni-campo');
                        await page.mouse.move(x, y);
                        await page.mouse.down();
                        await expect(chama).toHaveCSS('background-color', esperado.aceso);
                        await expect(page.getByTestId('ovni-pluma')).toBeVisible();
                        await page.mouse.up();
                }
        });

        test('o seletor avisa que o jogo é só contra o bot', async ({ page }) => {
                await abrirOvni(page);

                await page.getByRole('button', { name: /Modo de jogo/ }).click();

                await expect(
                        page.getByRole('button', { name: /^Versus\. Este jogo ainda não tem esse modo\.$/ })
                ).toBeVisible();
        });

        test('a sala do Ovni abre no portão e avisa que a rede é só no app', async ({ page }) => {
                await page.goto('/ovni/online');

                // No navegador não há transporte: o portão explica em vez de fingir conexão.
                await expect(page.getByText('Partida por Bluetooth só no app Android')).toBeVisible();
                await expect(page.getByRole('button', { name: 'Voltar para a home' })).toBeVisible();
                await expect(page.getByRole('button', { name: 'Voltar', exact: true })).toBeVisible();
                await expect(page.getByRole('button', { name: /Modo de jogo/ })).toBeVisible();
        });
});
