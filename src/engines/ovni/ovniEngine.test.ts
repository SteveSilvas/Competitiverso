import {
        OVNI_BUBBLE_AT_PASSED,
        OVNI_BUBBLE_SECONDS,
        OVNI_HALF_H,
        OVNI_MAX_LIVES,
        OVNI_PHASES,
        OVNI_POINTS_PER_GATE,
        OVNI_STAR_AT_PASSED,
        OVNI_X,
        OvniCollectible,
        OvniState,
        createOvniState,
        currentPhase,
        nextOvniPhase,
        setOvniBonuses,
        setOvniThrust,
        startOvni,
        stepOvni,
        toggleOvniPause,
} from './ovniEngine';

const CENTER = () => 0.5;

/** Partida em andamento com o disco no meio e sem obstáculo por perto. */
function flying(overrides: Partial<OvniState> = {}): OvniState {
        return {
                ...createOvniState(),
                status: 'running',
                y: 0.5,
                spawnIn: 99,
                ...overrides,
        };
}

const column = (overrides: Partial<OvniState['obstacles'][number]> = {}) => ({
        id: 1,
        kind: 'coluna' as const,
        x: 0.5,
        width: 0.15,
        gapCenter: 0.5,
        gapSize: 0.6,
        passed: false,
        ...overrides,
});

describe('ovniEngine', () => {
        describe('createOvniState', () => {
                it('começa parado no meio da tela', () => {
                        const state = createOvniState();

                        expect(state.status).toBe('idle');
                        expect(state.y).toBe(0.4);
                        expect(state.vy).toBe(0);
                        expect(state.obstacles).toEqual([]);
                        expect(state.passed).toBe(0);
                        expect(state.score).toBe(0);
                        expect(state.result).toBeNull();
                });
        });

        describe('currentPhase', () => {
                it('devolve a fase atual e cai para a primeira se o índice estourar', () => {
                        expect(currentPhase(createOvniState()).name).toBe('Crateras');
                        expect(currentPhase({ ...createOvniState(), phaseIndex: 99 }).id).toBe(1);
                });

                it('tem dez fases, cada uma mais rápida que a anterior', () => {
                        expect(OVNI_PHASES).toHaveLength(10);
                        expect(currentPhase(createOvniState(9)).name).toBe('Núcleo Cósmico');

                        const speeds = OVNI_PHASES.map((phase) => phase.speed);
                        expect(speeds).toEqual([...speeds].sort((a, b) => a - b));
                });
        });

        describe('nextOvniPhase', () => {
                it('avança mantendo os pontos e recomeça a contagem de colunas', () => {
                        const next = nextOvniPhase({ ...flying(), phaseIndex: 0, score: 70, passed: 7 });

                        expect(next.phaseIndex).toBe(1);
                        expect(next.status).toBe('idle');
                        expect(next.score).toBe(70);
                        expect(next.passed).toBe(0);
                        expect(next.lastAction).toContain('Planeta Vermelho');
                });

                it('volta para a primeira fase depois da última', () => {
                        expect(nextOvniPhase(createOvniState(9)).phaseIndex).toBe(0);
                });
        });

        describe('startOvni', () => {
                it('liga a partida e não reinicia quem já está correndo', () => {
                        const running = startOvni(createOvniState());

                        expect(running.status).toBe('running');
                        expect(running.lastAction).toContain('Segure');
                        expect(startOvni(running)).toBe(running);
                });

                it('zera o placar ao recomeçar depois de uma batida', () => {
                        const over = { ...flying(), status: 'over' as const, y: 0.9, passed: 5, score: 50 };
                        const restarted = startOvni(over);

                        expect(restarted.status).toBe('running');
                        expect(restarted.passed).toBe(0);
                        expect(restarted.score).toBe(0);
                        expect(restarted.y).toBe(0.4);
                });
        });

        describe('toggleOvniPause', () => {
                it('pausa, retoma e sai da pausa sem empuxo ligado', () => {
                        const paused = toggleOvniPause({ ...flying(), thrust: true });

                        expect(paused.status).toBe('paused');
                        expect(paused.thrust).toBe(false);

                        const resumed = toggleOvniPause(paused);
                        expect(resumed.status).toBe('running');
                });

                it('inicia a partida quando ela ainda não começou', () => {
                        expect(toggleOvniPause(createOvniState()).status).toBe('running');
                });
        });

        describe('setOvniThrust', () => {
                it('liga o empuxo e começa a partida no primeiro toque', () => {
                        const pressed = setOvniThrust(createOvniState(), true);

                        expect(pressed.status).toBe('running');
                        expect(pressed.thrust).toBe(true);
                        expect(pressed.lastAction).toBe('Subindo com o empuxo.');
                });

                it('desliga ao soltar e ignora toque repetido', () => {
                        const pressed = setOvniThrust(flying(), true);
                        const released = setOvniThrust(pressed, false);

                        expect(released.thrust).toBe(false);
                        expect(released.lastAction).toBe('Caindo devagar.');
                        expect(setOvniThrust(pressed, true)).toBe(pressed);
                });

                it('corta a queda no primeiro toque', () => {
                        const falling = { ...flying({ y: 0.3 }), vy: 0.6 };
                        const pressed = setOvniThrust(falling, true);

                        expect(pressed.vy).toBeLessThan(falling.vy);
                        expect(pressed.vy).toBeLessThanOrEqual(0.12);
                });

                it('inverte a queda em poucos quadros com o dedo na tela', () => {
                        let state = { ...flying({ y: 0.2 }), vy: 0.6 };
                        state = setOvniThrust(state, true);

                        const start = state.y;
                        for (let frame = 0; frame < 6; frame += 1) {
                                state = stepOvni(state, 0.033, CENTER);
                        }

                        expect(state.vy).toBeLessThan(0);
                        expect(state.y).toBeLessThan(start);
                });

                it('não liga o motor com a partida pausada nem encerrada', () => {
                        const paused = toggleOvniPause(flying());
                        const over = { ...flying(), status: 'over' as const };

                        expect(setOvniThrust(paused, true)).toBe(paused);
                        expect(setOvniThrust(over, true)).toBe(over);
                });
        });

        describe('stepOvni', () => {
                it('não avança fora da partida em andamento', () => {
                        const idle = createOvniState();

                        expect(stepOvni(idle, 0.05)).toBe(idle);
                });

                it('cai com a gravidade e sobe com o empuxo', () => {
                        const falling = stepOvni(flying(), 0.05);
                        const rising = stepOvni(flying({ thrust: true }), 0.05);

                        expect(falling.y).toBeGreaterThan(0.5);
                        expect(falling.vy).toBeGreaterThan(0);
                        expect(rising.y).toBeLessThan(0.5);
                        expect(rising.vy).toBeLessThan(0);
                });

                it('corta o passo em 50 ms para não atravessar coluna', () => {
                        const long = stepOvni(flying(), 1);
                        const short = stepOvni(flying(), 0.05);

                        expect(long.y).toBeCloseTo(short.y, 10);
                });

                it('ignora passo negativo', () => {
                        expect(stepOvni(flying(), -1).y).toBe(0.5);
                });

                it('encosta no teto sem explodir', () => {
                        const state = stepOvni(flying({ y: 0.02, vy: -0.5 }), 0.05);

                        expect(state.y).toBe(OVNI_HALF_H);
                        expect(state.vy).toBe(0);
                        expect(state.status).toBe('running');
                });

                it('bate no solo e encerra como batida', () => {
                        const state = stepOvni(flying({ y: 0.99 }), 0.05);

                        expect(state.status).toBe('over');
                        expect(state.result).toBe('crash');
                        expect(state.y).toBe(1 - OVNI_HALF_H);
                        expect(state.thrust).toBe(false);
                });

                it('nasce coluna quando o tempo de espera acaba', () => {
                        const state = stepOvni(flying({ spawnIn: 0.01 }), 0.05, CENTER);

                        expect(state.obstacles).toHaveLength(1);
                        expect(state.obstacles[0].x).toBe(1.08);
                        expect(state.obstacles[0].gapCenter).toBeCloseTo(0.5, 6);
                        // O mesmo contador numera o rastro cintilante: só os obstáculos precisam ser únicos.
                        expect(state.obstacles[0].id).toBe(1);
                        expect(state.obstacles[0].kind).toBe('coluna');
                        expect(state.nextId).toBeGreaterThan(state.obstacles[0].id);
                        expect(state.spawnIn).toBeGreaterThan(0);
                });

                it('bate na coluna quando o disco não está na abertura', () => {
                        const state = stepOvni(
                                flying({ obstacles: [column({ x: OVNI_X, gapCenter: 0.1 })] }),
                                0.05,
                                CENTER
                        );

                        expect(state.result).toBe('crash');
                        expect(state.lastAction).toContain('coluna');
                });

                it('passa pela abertura, soma pontos e avança a contagem', () => {
                        const state = stepOvni(flying({ obstacles: [column({ x: 0.17 })] }), 0.05, CENTER);

                        expect(state.result).toBeNull();
                        expect(state.passed).toBe(1);
                        expect(state.score).toBe(OVNI_POINTS_PER_GATE);
                        expect(state.obstacles[0].passed).toBe(true);
                        expect(state.lastAction).toBe('1 de 12 colunas.');
                });

                it('não pontua duas vezes pela mesma coluna', () => {
                        const once = stepOvni(flying({ obstacles: [column({ x: 0.17 })] }), 0.05, CENTER);
                        const again = stepOvni(once, 0.05, CENTER);

                        expect(again.passed).toBe(1);
                        expect(again.score).toBe(OVNI_POINTS_PER_GATE);
                });

                it('conclui a fase ao passar pela última coluna', () => {
                        const phase = currentPhase(createOvniState());
                        const state = stepOvni(
                                flying({ passed: phase.goal - 1, obstacles: [column({ x: 0.17 })] }),
                                0.05,
                                CENTER
                        );

                        expect(state.status).toBe('over');
                        expect(state.result).toBe('clear');
                        expect(state.lastAction).toContain('concluída');
                        expect(state.passed).toBe(phase.goal);
                });

                it('fecha a fase com um piloto que mira a abertura', () => {
                        let state = startOvni(createOvniState());

                        for (let frame = 0; frame < 60 * 90 && state.status === 'running'; frame += 1) {
                                const next = state.obstacles
                                        .filter((obstacle) => obstacle.x + obstacle.width / 2 > OVNI_X - 0.2)
                                        .sort((a, b) => a.x - b.x)[0];
                                const target = next ? next.gapCenter : 0.5;
                                const pressing = state.y > target || state.vy > 0.05;

                                state = stepOvni(setOvniThrust(state, pressing), 0.033, CENTER);
                        }

                        expect(state.status).toBe('over');
                        expect(state.result).toBe('clear');
                        expect(state.passed).toBe(currentPhase(state).goal);
                });

                it('descarta a coluna que já saiu da tela', () => {
                        const state = stepOvni(flying({ obstacles: [column({ x: -0.2 })] }), 0.05, CENTER);

                        expect(state.obstacles).toEqual([]);
                });
        });

        describe('bônus coletáveis', () => {
                const collectible = (
                        kind: OvniCollectible['kind'],
                        overrides: Partial<OvniCollectible> = {},
                ): OvniCollectible => ({ id: 40, kind, x: OVNI_X, y: 0.5, ...overrides });

                it('começa a partida sem vidas, sem argolas e sem bônus na tela', () => {
                        const state = createOvniState();

                        expect(state.lives).toBe(0);
                        expect(state.rings).toBe(0);
                        expect(state.bubbleSeconds).toBe(0);
                        expect(state.collectibles).toEqual([]);
                        expect(state.starSpawned).toBe(false);
                        expect(state.bubbleSpawned).toBe(false);
                });

                it('recolhe a estrela de vida e o item sai do campo', () => {
                        const state = stepOvni(flying({ collectibles: [collectible('star')] }), 0.033, CENTER);

                        expect(state.lives).toBe(1);
                        expect(state.collectibles).toEqual([]);
                        expect(state.lastAction).toContain('Estrela');
                });

                it('não passa do teto de estrelas', () => {
                        const state = stepOvni(
                                flying({ lives: OVNI_MAX_LIVES, collectibles: [collectible('star')] }),
                                0.033,
                                CENTER,
                        );

                        expect(state.lives).toBe(OVNI_MAX_LIVES);
                });

                it('a estrela segura a batida na coluna e devolve o disco ao voo', () => {
                        const state = stepOvni(
                                flying({ lives: 1, obstacles: [column({ x: OVNI_X, gapCenter: 0.1 })] }),
                                0.033,
                                CENTER,
                        );

                        expect(state.status).toBe('running');
                        expect(state.result).toBeNull();
                        expect(state.lives).toBe(0);
                        expect(state.invulnSeconds).toBeGreaterThan(0);
                        expect(state.lastAction).toContain('estrela de vida');
                });

                it('a invulnerabilidade perdoa a batida logo depois', () => {
                        const state = stepOvni(
                                flying({ invulnSeconds: 1, obstacles: [column({ x: OVNI_X, gapCenter: 0.1 })] }),
                                0.033,
                                CENTER,
                        );

                        expect(state.status).toBe('running');
                        expect(state.result).toBeNull();
                });

                it('a estrela também salva o disco do chão', () => {
                        const state = stepOvni(flying({ y: 0.99, lives: 1 }), 0.033, CENTER);

                        expect(state.status).toBe('running');
                        expect(state.lives).toBe(0);
                        expect(state.y).toBe(0.5);
                });

                it('a bolha deixa o disco atravessar a coluna', () => {
                        const comBolha = stepOvni(flying({ collectibles: [collectible('bubble')] }), 0.033, CENTER);
                        expect(comBolha.bubbleSeconds).toBe(OVNI_BUBBLE_SECONDS);

                        const atravessando = stepOvni(
                                { ...comBolha, obstacles: [column({ x: OVNI_X, gapCenter: 0.1 })] },
                                0.033,
                                CENTER,
                        );

                        expect(atravessando.status).toBe('running');
                        expect(atravessando.result).toBeNull();
                });

                it('a bolha dura os 4 segundos de jogo', () => {
                        let state = flying({ bubbleSeconds: OVNI_BUBBLE_SECONDS, thrust: true });

                        for (let frame = 0; frame < 140 && state.bubbleSeconds > 0; frame += 1) {
                                state = stepOvni(state, 0.033, CENTER);
                        }

                        expect(state.bubbleSeconds).toBe(0);
                });

                it('recolhe a argola e soma no contador', () => {
                        const state = stepOvni(flying({ collectibles: [collectible('ring')] }), 0.033, CENTER);

                        expect(state.rings).toBe(1);
                        expect(state.lastAction).toContain('1 argola');
                });

                it('não recolhe o bônus que passa longe do disco', () => {
                        const state = stepOvni(flying({ collectibles: [collectible('ring', { y: 0.9 })] }), 0.033, CENTER);

                        expect(state.rings).toBe(0);
                        expect(state.collectibles).toHaveLength(1);
                });

                it('a estrela aparece uma vez por fase, depois das primeiras colunas', () => {
                        let state = stepOvni(flying({
                                        obstacles: [column({ x: 0.6 })],
                                        passed: OVNI_STAR_AT_PASSED,
                                        spawnIn: 0.01,
                                        ringIn: 99,
                                }), 0.033, CENTER);

                        expect(state.starSpawned).toBe(true);
                        expect(state.collectibles.filter((item) => item.kind === 'star')).toHaveLength(1);

                        state = stepOvni({ ...state, passed: OVNI_STAR_AT_PASSED + 3 }, 0.033, CENTER);
                        expect(state.collectibles.filter((item) => item.kind === 'star')).toHaveLength(1);
                });

                it('a bolha também nasce uma vez por fase', () => {
                        const state = stepOvni(flying({
                                        obstacles: [column({ x: 0.6 })],
                                        passed: OVNI_BUBBLE_AT_PASSED,
                                        starSpawned: true,
                                        spawnIn: 0.01,
                                        ringIn: 99,
                                }), 0.033, CENTER);

                        expect(state.bubbleSpawned).toBe(true);
                        expect(state.collectibles.filter((item) => item.kind === 'bubble')).toHaveLength(1);
                });

                it('a argola entra no campo de tempos em tempos', () => {
                        const state = stepOvni(flying({ obstacles: [column({ x: 0.6 })], ringIn: 0.01, spawnIn: 0.01 }), 0.033, CENTER);

                        expect(state.collectibles.filter((item) => item.kind === 'ring')).toHaveLength(1);
                        expect(state.ringIn).toBeGreaterThan(0);
                });

                it('o bônus nasce no vão entre duas colunas, na altura da abertura das duas', () => {
                        const previous = column({ id: 1, x: 0.6, gapCenter: 0.5, gapSize: 0.4 });
                        const state = stepOvni(
                                flying({ obstacles: [previous], passed: OVNI_STAR_AT_PASSED, spawnIn: 0.01, ringIn: 99 }),
                                0.033,
                                CENTER,
                        );
                        const star = state.collectibles.find((item) => item.kind === 'star');
                        const next = state.obstacles[state.obstacles.length - 1];

                        expect(star).toBeDefined();
                        expect(star!.x).toBeGreaterThan(previous.x + previous.width / 2);
                        expect(star!.x).toBeLessThan(next.x - next.width / 2);
                        for (const around of [previous, next]) {
                                expect(star!.y).toBeGreaterThan(around.gapCenter - around.gapSize / 2 + OVNI_HALF_H);
                                expect(star!.y).toBeLessThan(around.gapCenter + around.gapSize / 2 - OVNI_HALF_H);
                        }
                });

                it('bônus espera o vão em que as aberturas se cruzam', () => {
                        const previous = column({ id: 1, x: 0.6, gapCenter: 0.1, gapSize: 0.3 });
                        const state = stepOvni(
                                flying({
                                        obstacles: [previous],
                                        passed: OVNI_STAR_AT_PASSED,
                                        spawnIn: 0.01,
                                        ringIn: 99,
                                }),
                                0.033,
                                () => 1,
                        );

                        expect(state.collectibles).toEqual([]);
                        expect(state.starSpawned).toBe(false);
                });

                it('nenhum bônus fica fora da abertura das colunas que o cercam', () => {
                        const seeded = (seed: number) => {
                                let value = seed;
                                return () => {
                                        value = (value * 1103515245 + 12345) % 2147483648;
                                        return value / 2147483648;
                                };
                        };

                        let checked = 0;
                        for (const seed of [3, 11, 29]) {
                                const random = seeded(seed);
                                let state = startOvni(createOvniState());
                                for (let frame = 0; frame < 60 * 90 && state.status === 'running'; frame += 1) {
                                        const targetGap = state.obstacles
                                                .filter((obstacle) => obstacle.x + obstacle.width / 2 > OVNI_X - 0.2)
                                                .sort((a, b) => a.x - b.x)[0];
                                        const target = targetGap ? targetGap.gapCenter : 0.5;
                                        const pressing = state.y > target || state.vy > 0.05;
                                        state = stepOvni(setOvniThrust(state, pressing), 0.033, random);

                                        for (const item of state.collectibles) {
                                                const left = state.obstacles.filter((obstacle) => obstacle.x < item.x).pop();
                                                const right = state.obstacles.find((obstacle) => obstacle.x > item.x);
                                                if (!left || !right) continue;
                                                for (const around of [left, right]) {
                                                        const top = around.gapCenter - around.gapSize / 2 + OVNI_HALF_H;
                                                        const bottom = around.gapCenter + around.gapSize / 2 - OVNI_HALF_H;
                                                        expect(item.y).toBeGreaterThanOrEqual(top - 0.001);
                                                        expect(item.y).toBeLessThanOrEqual(bottom + 0.001);
                                                        checked += 1;
                                                }
                                        }
                                }
                        }

                        expect(checked).toBeGreaterThan(20);
                });


                it('a fase nova mantém vidas e argolas e libera outra estrela', () => {
                        const next = nextOvniPhase(
                                flying({ lives: 2, rings: 7, starSpawned: true, bubbleSpawned: true }),
                        );

                        expect(next.lives).toBe(2);
                        expect(next.rings).toBe(7);
                        expect(next.starSpawned).toBe(false);
                        expect(next.bubbleSpawned).toBe(false);
                        expect(next.collectibles).toEqual([]);
                });

                it('desligar os bônus limpa o campo e zera vidas, argolas e bolha', () => {
                        const state = setOvniBonuses(
                                flying({
                                        lives: 2,
                                        rings: 9,
                                        bubbleSeconds: 3,
                                        invulnSeconds: 1,
                                        starSpawned: true,
                                        bubbleSpawned: true,
                                        collectibles: [collectible('star', { x: 0.6 }), collectible('ring', { id: 41 })],
                                }),
                                false,
                        );

                        expect(state.bonuses).toBe(false);
                        expect(state.collectibles).toEqual([]);
                        expect(state.lives).toBe(0);
                        expect(state.rings).toBe(0);
                        expect(state.bubbleSeconds).toBe(0);
                        expect(state.invulnSeconds).toBe(0);
                        // Religar libera outra estrela e outra bolha nesta fase.
                        expect(state.starSpawned).toBe(false);
                        expect(state.bubbleSpawned).toBe(false);
                });

                it('religar os bônus não devolve o que foi zerado', () => {
                        const off = setOvniBonuses(flying({ lives: 1, rings: 4 }), false);
                        const on = setOvniBonuses(off, true);

                        expect(on.bonuses).toBe(true);
                        expect(on.lives).toBe(0);
                        expect(on.rings).toBe(0);
                });

                it('no voo limpo o campo não recebe estrela, bolha nem argola', () => {
                        let state = setOvniBonuses(
                                flying({ passed: OVNI_BUBBLE_AT_PASSED + 5, ringIn: 0, starSpawned: false, bubbleSpawned: false }),
                                false,
                        );

                        for (let i = 0; i < 200; i += 1) {
                                state = stepOvni({ ...state, y: 0.5, vy: 0, thrust: true }, 0.033, CENTER);
                        }

                        expect(state.collectibles).toEqual([]);
                        expect(state.starSpawned).toBe(false);
                        expect(state.bubbleSpawned).toBe(false);
                        expect(state.rings).toBe(0);
                        expect(state.lives).toBe(0);
                });

                it('a fase nova mantém a escolha do voo limpo', () => {
                        const next = nextOvniPhase(setOvniBonuses(flying(), false));

                        expect(next.bonuses).toBe(false);
                });

                it('sem bônus a batida na coluna encerra a partida, como antes', () => {
                        const state = stepOvni(
                                setOvniBonuses(
                                        flying({ obstacles: [column({ x: OVNI_X, gapCenter: 0.1 })] }),
                                        false,
                                ),
                                0.033,
                                CENTER,
                        );

                        expect(state.status).toBe('over');
                        expect(state.result).toBe('crash');
                });
        });
});
