import {
        COBRINHA_FOOD_SCORE,
        COBRINHA_START_LENGTH,
        CobrinhaDirection,
        CobrinhaSnake,
        CobrinhaState,
        CobrinhaWalls,
        chooseBotDirection,
        cobrinhaSpeedLevel,
        cobrinhaTickMs,
        createCobrinhaSoloState,
        createCobrinhaState,
        pauseCobrinha,
        startCobrinha,
        stepCobrinha,
        turnCobrinha,
} from './cobrinhaEngine';

const COLS = 15;
const idx = (col: number, row: number) => row * COLS + col;
const CENTER = () => 0.5;

function snake(cells: number[], direction: CobrinhaDirection, score = 0): CobrinhaSnake {
        return { cells, direction, pending: direction, alive: true, score };
}

/** Estado sob medida: cobra 0 controlada e cobra 1 estacionada longe. */
function custom(
        first: CobrinhaSnake,
        options: {
                second?: CobrinhaSnake;
                food?: number;
                status?: CobrinhaState['status'];
                solo?: boolean;
                walls?: CobrinhaWalls;
        } = {}
): CobrinhaState {
        const base = createCobrinhaState(() => 0);

        return {
                ...base,
                status: options.status ?? 'running',
                solo: options.solo ?? false,
                walls: options.walls ?? 'solid',
                food: options.food ?? idx(0, 0),
                snakes: [first, options.second ?? snake([idx(7, 2), idx(6, 2), idx(5, 2)], 'right')],
        };
}

describe('cobrinhaEngine', () => {
        describe('createCobrinhaState', () => {
                it('põe duas cobras de três células na linha do meio, uma de frente para a outra', () => {
                        const state = createCobrinhaState(() => 0);

                        expect(state.snakes[0].cells).toHaveLength(COBRINHA_START_LENGTH);
                        expect(state.snakes[1].cells).toHaveLength(COBRINHA_START_LENGTH);
                        expect(state.snakes[0].direction).toBe('right');
                        expect(state.snakes[1].direction).toBe('left');
                        expect(state.snakes[0].alive && state.snakes[1].alive).toBe(true);
                        expect(state.status).toBe('idle');
                        expect(state.solo).toBe(false);
                });

                it('sorteia a maçã fora do corpo das cobras', () => {
                        for (const random of [() => 0, () => 0.5, () => 0.999]) {
                                const state = createCobrinhaState(random);
                                const occupied = state.snakes.flatMap((item) => item.cells);

                                expect(occupied).not.toContain(state.food);
                        }
                });

                it('nasce com a borda sólida e aceita a atravessável', () => {
                        expect(createCobrinhaState(() => 0).walls).toBe('solid');
                        expect(createCobrinhaSoloState(() => 0, { walls: 'wrap' }).walls).toBe('wrap');
                });
        });

        describe('createCobrinhaSoloState', () => {
                it('deixa só uma cobra viva e marca a partida como solo', () => {
                        const state = createCobrinhaSoloState(() => 0);

                        expect(state.solo).toBe(true);
                        expect(state.snakes[0].cells).toHaveLength(COBRINHA_START_LENGTH);
                        expect(state.snakes[1].cells).toEqual([]);
                        expect(state.snakes[1].alive).toBe(false);
                });
        });

        describe('turnCobrinha', () => {
                it('vira a cobra para uma direção nova', () => {
                        const state = turnCobrinha(custom(snake([idx(5, 7), idx(4, 7), idx(3, 7)], 'right')), 0, 'up');

                        expect(state.snakes[0].pending).toBe('up');
                        expect(state.snakes[0].direction).toBe('right');
                });

                it('recusa o retorno de 180° para a cobra não morder o pescoço', () => {
                        const state = custom(snake([idx(5, 7), idx(4, 7), idx(3, 7)], 'right'));

                        expect(turnCobrinha(state, 0, 'left')).toBe(state);
                });

                it('aceita o retorno quando a cobra ainda tem uma célula só', () => {
                        const state = turnCobrinha(custom(snake([idx(5, 7)], 'right')), 0, 'left');

                        expect(state.snakes[0].pending).toBe('left');
                });

                it('ignora direção repetida, cobra morta e partida encerrada', () => {
                        const alive = custom(snake([idx(5, 7), idx(4, 7), idx(3, 7)], 'right'));
                        const dead = custom({ ...snake([idx(5, 7), idx(4, 7), idx(3, 7)], 'right'), alive: false });
                        const over = custom(snake([idx(5, 7), idx(4, 7), idx(3, 7)], 'right'), { status: 'over' });

                        expect(turnCobrinha(alive, 0, 'right')).toBe(alive);
                        expect(turnCobrinha(dead, 0, 'up')).toBe(dead);
                        expect(turnCobrinha(over, 0, 'up')).toBe(over);
                });
        });

        describe('startCobrinha e pauseCobrinha', () => {
                it('começa a partida e alterna a pausa', () => {
                        const running = startCobrinha(createCobrinhaState(() => 0));

                        expect(running.status).toBe('running');
                        expect(pauseCobrinha(running).status).toBe('paused');
                        expect(pauseCobrinha(pauseCobrinha(running)).status).toBe('running');
                });

                it('não reinicia partida encerrada nem mexe na parada', () => {
                        const over = custom(snake([idx(5, 7)], 'right'), { status: 'over' });
                        const idle = createCobrinhaState(() => 0);

                        expect(startCobrinha(over)).toBe(over);
                        expect(pauseCobrinha(idle)).toBe(idle);
                });
        });

        describe('cobrinhaTickMs', () => {
                const at = (tick: number, score = 0) => ({
                        ...custom(snake([idx(5, 7)], 'right', score)),
                        tick,
                });

                it('começa devagar e encurta um passo a cada 30 tiques', () => {
                        expect(cobrinhaTickMs(at(0))).toBe(250);
                        expect(cobrinhaTickMs(at(29))).toBe(250);
                        expect(cobrinhaTickMs(at(30))).toBe(249);
                        expect(cobrinhaTickMs(at(600))).toBe(230);
                });

                it('a maçã não apressa a partida: quem acelera é o relógio', () => {
                        expect(cobrinhaTickMs(at(0, 300))).toBe(cobrinhaTickMs(at(0)));
                        expect(cobrinhaTickMs(at(90, 0))).toBe(cobrinhaTickMs(at(90, 200)));
                });

                it('trava no mínimo depois de muitos minutos', () => {
                        // 100 passos de 1 ms: o piso chega com ~2.500 tiques (~10 min).
                        expect(cobrinhaTickMs(at(30 * 100))).toBe(150);
                        expect(cobrinhaTickMs(at(30 * 5000))).toBe(150);
                });

                it('o nível de velocidade acompanha o relógio', () => {
                        expect(cobrinhaSpeedLevel(at(0))).toBe(1);
                        expect(cobrinhaSpeedLevel(at(30))).toBe(2);
                        expect(cobrinhaSpeedLevel(at(90))).toBe(4);
                        // O intervalo é 250 ms menos um por nível acima do primeiro.
                        expect(cobrinhaTickMs(at(90))).toBe(250 - (cobrinhaSpeedLevel(at(90)) - 1));
                });
        });

        describe('stepCobrinha', () => {
                it('não anda fora da partida em andamento', () => {
                        const idle = createCobrinhaState(() => 0);

                        expect(stepCobrinha(idle)).toBe(idle);
                });

                it('avança a cabeça e libera a cauda', () => {
                        const head = idx(5, 7);
                        const state = custom(snake([head, idx(4, 7), idx(3, 7)], 'right'));
                        const next = stepCobrinha(state, CENTER);

                        expect(next.snakes[0].cells).toEqual([idx(6, 7), idx(5, 7), idx(4, 7)]);
                        expect(next.snakes[0].cells).toHaveLength(3);
                        expect(next.tick).toBe(state.tick + 1);
                });

                it('come a maçã, cresce e soma pontos', () => {
                        const state = custom(snake([idx(5, 7), idx(4, 7), idx(3, 7)], 'right'), { food: idx(6, 7) });
                        const next = stepCobrinha(state, CENTER);

                        expect(next.snakes[0].score).toBe(COBRINHA_FOOD_SCORE);
                        expect(next.snakes[0].cells).toHaveLength(4);
                        expect(next.food).not.toBe(idx(6, 7));
                        expect(next.lastAction).toContain('comeu a maçã');
                });

                it('mata quem bate na parede e dá a vitória ao outro', () => {
                        const state = custom(snake([idx(14, 7), idx(13, 7), idx(12, 7)], 'right'));
                        const next = stepCobrinha(state, CENTER);

                        expect(next.status).toBe('over');
                        expect(next.winner).toBe(1);
                        expect(next.snakes[0].alive).toBe(false);
                        expect(next.lastAction).toBe('Coral bateu na parede.');
                });

                it('na borda atravessável sai de um lado e entra pelo outro', () => {
                        const state = custom(snake([idx(14, 7), idx(13, 7), idx(12, 7)], 'right'), { walls: 'wrap' });
                        const next = stepCobrinha(state, CENTER);

                        expect(next.status).toBe('running');
                        expect(next.snakes[0].alive).toBe(true);
                        expect(next.snakes[0].cells).toEqual([idx(0, 7), idx(14, 7), idx(13, 7)]);
                });

                it('na borda atravessável a volta vale nas quatro direções', () => {
                        const up = custom(snake([idx(4, 0), idx(4, 1), idx(4, 2)], 'up'), { walls: 'wrap' });
                        const left = custom(snake([idx(0, 9), idx(1, 9), idx(2, 9)], 'left'), { walls: 'wrap' });

                        expect(stepCobrinha(up, CENTER).snakes[0].cells[0]).toBe(idx(4, 14));
                        expect(stepCobrinha(left, CENTER).snakes[0].cells[0]).toBe(idx(14, 9));
                });

                it('a borda atravessável não perdoa morder o próprio corpo', () => {
                        const body = [idx(14, 7), idx(0, 7), idx(0, 8), idx(14, 8)];
                        const state = custom(snake(body, 'right'), { walls: 'wrap' });
                        const next = stepCobrinha(state, CENTER);

                        expect(next.status).toBe('over');
                        expect(next.lastAction).toContain('próprio corpo');
                });

                it('mata quem morde o próprio corpo', () => {
                        const body = [idx(5, 7), idx(4, 7), idx(4, 8), idx(5, 8), idx(6, 8)];
                        const state = custom(snake(body, 'down'));
                        const next = stepCobrinha(state, CENTER);

                        expect(next.status).toBe('over');
                        expect(next.lastAction).toContain('próprio corpo');
                });

                it('mata quem bate no corpo da outra cobra', () => {
                        const second = snake([idx(7, 7), idx(6, 7), idx(5, 6)], 'up');
                        const state = custom(snake([idx(5, 7), idx(4, 7), idx(3, 7)], 'right'), { second });
                        const next = stepCobrinha(state, CENTER);

                        expect(next.status).toBe('over');
                        expect(next.winner).toBe(1);
                        expect(next.lastAction).toBe('Coral bateu em Sky.');
                });

                it('mata as duas quando batem de frente e decide no placar', () => {
                        const first = snake([idx(7, 7), idx(6, 7), idx(5, 7)], 'right', 30);
                        const second = snake([idx(9, 7), idx(10, 7), idx(11, 7)], 'left', 10);
                        const next = stepCobrinha(custom(first, { second }), CENTER);

                        expect(next.status).toBe('over');
                        expect(next.snakes[0].alive).toBe(false);
                        expect(next.snakes[1].alive).toBe(false);
                        expect(next.winner).toBe(0);
                        expect(next.lastAction).toContain('bateram de frente');
                });

                it('empata quando as duas morrem com o mesmo placar', () => {
                        const first = snake([idx(7, 7), idx(6, 7), idx(5, 7)], 'right');
                        const second = snake([idx(9, 7), idx(10, 7), idx(11, 7)], 'left');
                        const next = stepCobrinha(custom(first, { second }), CENTER);

                        expect(next.winner).toBe('DRAW');
                });

                it('no solo, a morte encerra a partida sem adversário', () => {
                        const state = custom(snake([idx(14, 7), idx(13, 7), idx(12, 7)], 'right'), {
                                solo: true,
                        });
                        const solo = {
                                ...state,
                                snakes: [state.snakes[0], { ...state.snakes[1], cells: [], alive: false }] as [
                                        CobrinhaSnake,
                                        CobrinhaSnake,
                                ],
                        };
                        const next = stepCobrinha(solo, CENTER);

                        expect(next.status).toBe('over');
                        expect(next.winner).toBeNull();
                        expect(next.lastAction).toBe('Você bateu na parede.');
                });
        });

        describe('chooseBotDirection', () => {
                it('vai na direção da maçã', () => {
                        const state = custom(snake([idx(5, 7), idx(4, 7), idx(3, 7)], 'right'), { food: idx(5, 2) });
                        const direction = chooseBotDirection(state, 0, CENTER);

                        expect(direction).toBe('up');
                });

                it('não devolve o retorno de 180°', () => {
                        const state = custom(snake([idx(5, 7), idx(4, 7), idx(3, 7)], 'right'), { food: idx(0, 0) });

                        expect(chooseBotDirection(state, 0, CENTER)).not.toBe('left');
                });

                it('devolve a direção pendente fora da partida', () => {
                        const state = custom(snake([idx(5, 7), idx(4, 7), idx(3, 7)], 'up'), {
                                status: 'idle',
                                food: idx(0, 0),
                        });

                        expect(chooseBotDirection(state, 0, CENTER)).toBe('up');
                });

                it('foge para o lado com mais espaço quando não há caminho até a maçã', () => {
                        const wall = [idx(0, 0), idx(0, 1), idx(0, 2), idx(0, 3)];
                        const state = custom(snake([idx(0, 4), ...wall.slice(1)], 'down'), { food: idx(14, 14) });

                        const direction = chooseBotDirection(state, 0, CENTER);

                        expect(['up', 'left', 'right', 'down']).toContain(direction);
                        expect(direction).not.toBe('up');
                });
        });
});
