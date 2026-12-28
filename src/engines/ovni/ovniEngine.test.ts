import {
        OVNI_HALF_H,
        OVNI_PHASES,
        OVNI_POINTS_PER_GATE,
        OVNI_X,
        OvniState,
        createOvniState,
        currentPhase,
        nextOvniPhase,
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

const gate = (overrides: Partial<OvniState['obstacles'][number]> = {}) => ({
        id: 1,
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
                it('avança mantendo os pontos e recomeça a contagem de crateras', () => {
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

                it('corta o passo em 50 ms para não atravessar cratera', () => {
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

                it('nasce cratera quando o tempo de espera acaba', () => {
                        const state = stepOvni(flying({ spawnIn: 0.01 }), 0.05, CENTER);

                        expect(state.obstacles).toHaveLength(1);
                        expect(state.obstacles[0].x).toBe(1.08);
                        expect(state.obstacles[0].gapCenter).toBeCloseTo(0.5, 6);
                        // O mesmo contador numera o rastro cintilante: só os obstáculos precisam ser únicos.
                        expect(state.obstacles[0].id).toBe(1);
                        expect(state.nextId).toBeGreaterThan(state.obstacles[0].id);
                        expect(state.spawnIn).toBeGreaterThan(0);
                });

                it('bate na cratera quando o disco não está na abertura', () => {
                        const state = stepOvni(
                                flying({ obstacles: [gate({ x: OVNI_X, gapCenter: 0.1 })] }),
                                0.05,
                                CENTER
                        );

                        expect(state.result).toBe('crash');
                        expect(state.lastAction).toContain('cratera');
                });

                it('passa pela abertura, soma pontos e avança a contagem', () => {
                        const state = stepOvni(flying({ obstacles: [gate({ x: 0.17 })] }), 0.05, CENTER);

                        expect(state.result).toBeNull();
                        expect(state.passed).toBe(1);
                        expect(state.score).toBe(OVNI_POINTS_PER_GATE);
                        expect(state.obstacles[0].passed).toBe(true);
                        expect(state.lastAction).toBe('1 de 12 crateras.');
                });

                it('não pontua duas vezes pela mesma cratera', () => {
                        const once = stepOvni(flying({ obstacles: [gate({ x: 0.17 })] }), 0.05, CENTER);
                        const again = stepOvni(once, 0.05, CENTER);

                        expect(again.passed).toBe(1);
                        expect(again.score).toBe(OVNI_POINTS_PER_GATE);
                });

                it('conclui a fase ao passar pela última cratera', () => {
                        const phase = currentPhase(createOvniState());
                        const state = stepOvni(
                                flying({ passed: phase.goal - 1, obstacles: [gate({ x: 0.17 })] }),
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

                it('descarta a cratera que já saiu da tela', () => {
                        const state = stepOvni(flying({ obstacles: [gate({ x: -0.2 })] }), 0.05, CENTER);

                        expect(state.obstacles).toEqual([]);
                });
        });
});
