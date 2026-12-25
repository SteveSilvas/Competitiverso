/**
 * Cobrinha: duas cobras na mesma grade disputam a mesma maçã. Comer cresce e
 * soma pontos; bater na parede, no próprio corpo ou na outra cobra tira a
 * cobra da partida — menos na borda atravessável (`walls: 'wrap'`), onde ela
 * sai de um lado e volta pelo outro. Sobreviver vale mais que pontuar: quem fica viva vence, e
 * só quando as duas morrem (ou o tabuleiro enche) o placar decide.
 *
 * No modo solo (`createCobrinhaSoloState`) existe uma cobra só: a partida acaba
 * quando ela morre e os pontos das maçãs são o resultado.
 *
 * Tudo aqui é puro: a tela só dispara `turnCobrinha`/`stepCobrinha` e o bot
 * escolhe a direção por `chooseBotDirection`. O `random` é injetável para
 * simular partidas no Node.
 */

export type CobrinhaDirection = 'up' | 'down' | 'left' | 'right';
export type CobrinhaSeat = 0 | 1;
export type CobrinhaStatus = 'idle' | 'running' | 'paused' | 'over';
/** Borda sólida mata ao bater; a atravessável emenda um lado no outro. */
export type CobrinhaWalls = 'solid' | 'wrap';
export type CobrinhaWinner = CobrinhaSeat | 'DRAW' | null;

export interface CobrinhaSnake {
        /** Índices da grade com a cabeça primeiro. */
        cells: number[];
        /** Direção usada no último tique. */
        direction: CobrinhaDirection;
        /** Direção que vale no próximo tique. */
        pending: CobrinhaDirection;
        alive: boolean;
        score: number;
}

export interface CobrinhaState {
        cols: number;
        rows: number;
        snakes: [CobrinhaSnake, CobrinhaSnake];
        /** Índice da maçã na grade. */
        food: number;
        status: CobrinhaStatus;
        tick: number;
        winner: CobrinhaWinner;
        lastAction: string;
        /** Solo: uma cobra só, sem adversário, e a partida acaba quando ela morre. */
        solo: boolean;
        /** Borda escolhida antes da partida. */
        walls: CobrinhaWalls;
}

export interface CobrinhaOptions {
        cols?: number;
        rows?: number;
        walls?: CobrinhaWalls;
}

export const COBRINHA_COLS = 15;
export const COBRINHA_ROWS = 15;
export const COBRINHA_START_LENGTH = 3;
export const COBRINHA_FOOD_SCORE = 10;

/** Nome da cor de cada assento, usado nas mensagens do banner. */
export const COBRINHA_SEAT_LABELS: [string, string] = ['Coral', 'Sky'];

/** Intervalo da largada: uma casa a cada 250 ms, o ritmo de quem ainda está achando o caminho. */
const BASE_TICK_MS = 250;
/** Piso da aceleração: mesmo numa partida longa a cobra não passa de uma casa a cada 150 ms. */
const MIN_TICK_MS = 150;
/**
 * Tiques por milissegundo ganho. Com ~250 ms por tique, são ~7 s para encurtar
 * 1 ms: a velocidade dobra só depois de minutos, e a subida não aparece de um
 * tique para o outro.
 */
const TICKS_PER_STEP = 30;

const VECTORS: Record<CobrinhaDirection, { col: number; row: number }> = {
        up: { col: 0, row: -1 },
        down: { col: 0, row: 1 },
        left: { col: -1, row: 0 },
        right: { col: 1, row: 0 },
};

const OPPOSITE: Record<CobrinhaDirection, CobrinhaDirection> = {
        up: 'down',
        down: 'up',
        left: 'right',
        right: 'left',
};

const DIRECTIONS: CobrinhaDirection[] = ['up', 'down', 'left', 'right'];

function cellIndex(cols: number, col: number, row: number): number {
        return row * cols + col;
}

function cellCoords(cols: number, index: number): { col: number; row: number } {
        return { col: index % cols, row: Math.floor(index / cols) };
}

/**
 * Célula à frente. Devolve `null` ao sair da grade na borda sólida; na
 * atravessável o passo dá a volta e entra pelo lado oposto.
 */
function nextCell(state: CobrinhaState, index: number, direction: CobrinhaDirection): number | null {
        const { col, row } = cellCoords(state.cols, index);
        const vector = VECTORS[direction];
        const nextCol = col + vector.col;
        const nextRow = row + vector.row;
        if (state.walls === 'wrap') {
                return cellIndex(state.cols, (nextCol + state.cols) % state.cols, (nextRow + state.rows) % state.rows);
        }
        if (nextCol < 0 || nextCol >= state.cols || nextRow < 0 || nextRow >= state.rows) return null;
        return cellIndex(state.cols, nextCol, nextRow);
}

/** Todas as células com corpo agora. É o que a maçã não pode ocupar. */
function occupiedCells(state: CobrinhaState): Set<number> {
        const occupied = new Set<number>();
        for (const snake of state.snakes) {
                for (const cell of snake.cells) occupied.add(cell);
        }
        return occupied;
}

/**
 * Células que bloqueiam o próximo passo. A cauda que vai sair do lugar deixa
 * de bloquear, menos nas cobras que comem neste tique (aí ela fica e cresce).
 */
function blockedCells(state: CobrinhaState, willEat: [boolean, boolean] = [false, false]): Set<number> {
        const blocked = occupiedCells(state);
        state.snakes.forEach((snake, seat) => {
                if (!snake.alive || willEat[seat]) return;
                const tail = snake.cells[snake.cells.length - 1];
                if (tail !== undefined) blocked.delete(tail);
        });
        return blocked;
}

function spawnFood(state: CobrinhaState, random: () => number): number | null {
        const blocked = occupiedCells(state);
        const free: number[] = [];
        for (let index = 0; index < state.cols * state.rows; index += 1) {
                if (!blocked.has(index)) free.push(index);
        }
        if (free.length === 0) return null;
        return free[Math.min(free.length - 1, Math.floor(random() * free.length))];
}

function createSnake(cells: number[], direction: CobrinhaDirection): CobrinhaSnake {
        return { cells, direction, pending: direction, alive: true, score: 0 };
}

export function createCobrinhaState(random: () => number = Math.random, options: CobrinhaOptions = {}): CobrinhaState {
        const cols = options.cols ?? COBRINHA_COLS;
        const rows = options.rows ?? COBRINHA_ROWS;
        const middle = Math.floor(rows / 2);
        const startCol = Math.max(1, Math.floor(cols * 0.2));
        const endCol = Math.min(cols - 2, Math.ceil(cols * 0.8));

        const first: number[] = [];
        for (let offset = 0; offset < COBRINHA_START_LENGTH; offset += 1) {
                first.push(cellIndex(cols, Math.max(0, startCol - offset), middle));
        }

        const second: number[] = [];
        for (let offset = 0; offset < COBRINHA_START_LENGTH; offset += 1) {
                second.push(cellIndex(cols, Math.min(cols - 1, endCol + offset), middle));
        }

        const state: CobrinhaState = {
                cols,
                rows,
                snakes: [createSnake(first, 'right'), createSnake(second, 'left')],
                food: 0,
                status: 'idle',
                tick: 0,
                winner: null,
                lastAction: 'Toque em Jogar e vire com o direcional.',
                solo: false,
                walls: options.walls ?? 'solid',
        };

        state.food = spawnFood(state, random) ?? 0;
        return state;
}

/** Solo: a segunda cobra nasce morta e sem corpo, então só a do jogador anda. */
export function createCobrinhaSoloState(random: () => number = Math.random, options: CobrinhaOptions = {}): CobrinhaState {
        const state = createCobrinhaState(random, options);
        return {
                ...state,
                snakes: [state.snakes[0], { ...state.snakes[1], cells: [], alive: false }],
                solo: true,
        };
}

function withSnake(state: CobrinhaState, seat: CobrinhaSeat, snake: CobrinhaSnake): [CobrinhaSnake, CobrinhaSnake] {
        return seat === 0 ? [snake, state.snakes[1]] : [state.snakes[0], snake];
}

/** Vira a cobra. O retorno de 180° é recusado, senão ela morde o próprio pescoço. */
export function turnCobrinha(state: CobrinhaState, seat: CobrinhaSeat, direction: CobrinhaDirection): CobrinhaState {
        const snake = state.snakes[seat];
        if (!snake.alive || state.status === 'over') return state;
        if (direction === snake.pending) return state;
        if (snake.cells.length > 1 && OPPOSITE[snake.direction] === direction) return state;
        return { ...state, snakes: withSnake(state, seat, { ...snake, pending: direction }) };
}

export function startCobrinha(state: CobrinhaState): CobrinhaState {
        if (state.status === 'over') return state;
        return { ...state, status: 'running' };
}

export function pauseCobrinha(state: CobrinhaState): CobrinhaState {
        if (state.status === 'running') return { ...state, status: 'paused' };
        if (state.status === 'paused') return { ...state, status: 'running' };
        return state;
}

/**
 * Nível de velocidade: 1 na largada e sobe a cada `TICKS_PER_STEP` tiques.
 * A conta é a mesma do `cobrinhaTickMs`, para os dois nunca divergirem.
 */
export function cobrinhaSpeedLevel(state: CobrinhaState): number {
        return 1 + Math.floor(state.tick / TICKS_PER_STEP);
}

/**
 * Intervalo entre tiques: começa lento e encurta **com o tempo de partida**, não
 * com a pontuação — a maçã já vale pontos, e acelerar por comida premiava quem
 * tivesse sorte com o sorteio. `state.tick` é o relógio do jogo (cada passo soma
 * um), então pausar a partida também para a aceleração.
 */
export function cobrinhaTickMs(state: CobrinhaState): number {
        return Math.max(MIN_TICK_MS, BASE_TICK_MS - (cobrinhaSpeedLevel(state) - 1));
}

function deathMessage(seat: CobrinhaSeat, reason: 'wall' | 'self' | 'other' | 'head-on'): string {
        const label = COBRINHA_SEAT_LABELS[seat];
        const other = COBRINHA_SEAT_LABELS[seat === 0 ? 1 : 0];
        if (reason === 'wall') return `${label} bateu na parede.`;
        if (reason === 'self') return `${label} mordeu o próprio corpo.`;
        if (reason === 'other') return `${label} bateu em ${other}.`;
        return `${label} e ${other} bateram de frente.`;
}

function soloDeathMessage(reason: 'wall' | 'self' | 'other' | 'head-on'): string {
        if (reason === 'wall') return 'Você bateu na parede.';
        if (reason === 'self') return 'Você mordeu o próprio corpo.';
        return 'Fim de jogo.';
}

function finish(state: CobrinhaState, winner: CobrinhaWinner, lastAction: string): CobrinhaState {
        return { ...state, status: 'over', winner, lastAction };
}

function byScore(state: CobrinhaState): CobrinhaWinner {
        const [first, second] = state.snakes;
        if (first.score === second.score) return 'DRAW';
        return first.score > second.score ? 0 : 1;
}

/** Um tique: as duas cobras andam juntas e as colisões são resolvidas no fim. */
export function stepCobrinha(state: CobrinhaState, random: () => number = Math.random): CobrinhaState {
        if (state.status !== 'running') return state;

        const moved: [CobrinhaSnake, CobrinhaSnake] = [
                { ...state.snakes[0], direction: state.snakes[0].pending },
                { ...state.snakes[1], direction: state.snakes[1].pending },
        ];
        const heads = moved.map((snake) =>
                snake.alive ? nextCell(state, snake.cells[0], snake.direction) : null
        ) as [number | null, number | null];
        const willEat = heads.map((head) => head !== null && head === state.food) as [boolean, boolean];
        const blocked = blockedCells({ ...state, snakes: moved }, willEat);

        const reasons: ('wall' | 'self' | 'other')[] = ['wall', 'wall'];
        const dead: [boolean, boolean] = [false, false];

        moved.forEach((snake, seat) => {
                if (!snake.alive) return;
                const head = heads[seat];
                if (head === null) {
                        dead[seat] = true;
                        reasons[seat] = 'wall';
                        return;
                }
                if (!blocked.has(head)) return;
                dead[seat] = true;
                reasons[seat] = snake.cells.slice(0, -1).includes(head) ? 'self' : 'other';
        });

        const headOn = heads[0] !== null && heads[0] === heads[1];
        if (headOn) {
                dead[0] = true;
                dead[1] = true;
        }

        if (dead[0] || dead[1]) {
                const snakes: [CobrinhaSnake, CobrinhaSnake] = [
                        { ...moved[0], alive: moved[0].alive && !dead[0] },
                        { ...moved[1], alive: moved[1].alive && !dead[1] },
                ];
                const over: CobrinhaState = { ...state, snakes, tick: state.tick + 1 };

                if (state.solo) {
                        const loser: CobrinhaSeat = dead[0] ? 0 : 1;
                        return finish(over, null, soloDeathMessage(reasons[loser]));
                }

                if (dead[0] && dead[1]) {
                        const message = headOn
                                ? deathMessage(0, 'head-on')
                                : `${deathMessage(0, reasons[0])} ${deathMessage(1, reasons[1])}`;
                        return finish(over, byScore(over), message);
                }

                const loser: CobrinhaSeat = dead[0] ? 0 : 1;
                return finish(over, loser === 0 ? 1 : 0, deathMessage(loser, reasons[loser]));
        }

        let ate: CobrinhaSeat | null = null;
        const advanced = moved.map((snake, seat) => {
                if (!snake.alive) return snake;
                const head = heads[seat] as number;
                const cells = [head, ...snake.cells];
                if (willEat[seat]) {
                        ate = seat as CobrinhaSeat;
                        return { ...snake, cells, score: snake.score + COBRINHA_FOOD_SCORE };
                }
                cells.pop();
                return { ...snake, cells };
        }) as [CobrinhaSnake, CobrinhaSnake];

        const next: CobrinhaState = { ...state, snakes: advanced, tick: state.tick + 1 };

        if (ate === null) return next;

        const spawned = spawnFood(next, random);
        if (spawned === null) {
                return state.solo
                        ? finish(next, null, 'O tabuleiro encheu: você fechou o jogo!')
                        : finish(next, byScore(next), 'O tabuleiro encheu: o placar decide.');
        }

        return {
                ...next,
                food: spawned,
                lastAction: `${state.solo ? 'Você' : COBRINHA_SEAT_LABELS[ate]} comeu a maçã!`,
        };
}

/** BFS até a maçã: -1 quando não há caminho livre. */
function distanceToFood(state: CobrinhaState, start: number, blocked: Set<number>): number {
        if (start === state.food) return 0;
        const seen = new Set<number>([start]);
        let frontier = [start];
        let depth = 0;

        while (frontier.length > 0) {
                depth += 1;
                const next: number[] = [];
                for (const cell of frontier) {
                        for (const direction of DIRECTIONS) {
                                const candidate = nextCell(state, cell, direction);
                                if (candidate === null || seen.has(candidate) || blocked.has(candidate)) continue;
                                if (candidate === state.food) return depth;
                                seen.add(candidate);
                                next.push(candidate);
                        }
                }
                frontier = next;
        }

        return -1;
}

/** Área alcançável a partir de uma célula: desempate para não se encurralar. */
function freeSpace(state: CobrinhaState, start: number, blocked: Set<number>): number {
        const seen = new Set<number>([start]);
        const queue = [start];
        let count = 0;

        while (queue.length > 0) {
                const cell = queue.shift() as number;
                count += 1;
                for (const direction of DIRECTIONS) {
                        const candidate = nextCell(state, cell, direction);
                        if (candidate === null || seen.has(candidate) || blocked.has(candidate)) continue;
                        seen.add(candidate);
                        queue.push(candidate);
                }
        }

        return count;
}

interface BotChoice {
        direction: CobrinhaDirection;
        distance: number;
        space: number;
        risky: boolean;
}

/**
 * Direção do bot: caminho mais curto até a maçã, evitando as células coladas na
 * cabeça adversária (briga de frente quase sempre acaba em morte dupla). Sem
 * caminho até a maçã, ele foge para o lado com mais espaço livre.
 */
export function chooseBotDirection(
        state: CobrinhaState,
        seat: CobrinhaSeat,
        random: () => number = Math.random
): CobrinhaDirection {
        const snake = state.snakes[seat];
        if (!snake.alive || state.status !== 'running') return snake.pending;

        const opponent = state.snakes[seat === 0 ? 1 : 0];
        const opponentHead = opponent.alive ? opponent.cells[0] : null;
        const blocked = blockedCells(state);
        const choices: BotChoice[] = [];

        for (const direction of DIRECTIONS) {
                if (OPPOSITE[snake.direction] === direction) continue;
                const head = nextCell(state, snake.cells[0], direction);
                if (head === null || blocked.has(head)) continue;

                const risky =
                        opponentHead !== null &&
                        Math.abs(cellCoords(state.cols, head).col - cellCoords(state.cols, opponentHead).col) +
                                Math.abs(cellCoords(state.cols, head).row - cellCoords(state.cols, opponentHead).row) <=
                                1;

                choices.push({
                        direction,
                        distance: distanceToFood(state, head, blocked),
                        space: freeSpace(state, head, blocked),
                        risky,
                });
        }

        if (choices.length === 0) return snake.direction;

        const safe = choices.filter((choice) => choice.distance >= 0);
        const pool = safe.length > 0 ? safe : choices;
        pool.sort((a, b) => {
                const distanceA = a.distance < 0 ? Number.MAX_SAFE_INTEGER : a.distance;
                const distanceB = b.distance < 0 ? Number.MAX_SAFE_INTEGER : b.distance;
                if (distanceA !== distanceB) return distanceA - distanceB;
                if (a.risky !== b.risky) return a.risky ? 1 : -1;
                if (a.space !== b.space) return b.space - a.space;
                return random() < 0.5 ? -1 : 1;
        });

        return pool[0].direction;
}
