/**
 * Disco Voador: o disco sobe enquanto um dedo está na tela e cai quando todos
 * saem. A gravidade é lunar, mas o empuxo é forte o bastante para inverter a
 * queda em poucos quadros: apertar tem que levantar, não só frear.
 *
 * A fase é uma travessia: as crateras vêm da direita com uma abertura no meio e
 * o disco desvia subindo ou descendo. Passar por todas conclui a fase.
 *
 * Tudo aqui é puro: a tela chama `setOvniThrust` no toque e `stepOvni` a cada
 * quadro. O `random` é injetável para simular partidas no Node.
 */

export type OvniStatus = 'idle' | 'running' | 'paused' | 'over';
/** Como a partida terminou: batida ou fase concluída. */
export type OvniResult = 'crash' | 'clear' | null;

export interface OvniObstacle {
        id: number;
        /** Centro no eixo x: 0 é a borda esquerda do campo, 1 a direita. */
        x: number;
        /** Largura em fração da largura do campo. */
        width: number;
        /** Centro da abertura: 0 é o teto, 1 o chão. */
        gapCenter: number;
        /** Altura da abertura em fração da altura do campo. */
        gapSize: number;
        passed: boolean;
}

export interface OvniPhase {
        id: number;
        name: string;
        /** Obstáculos a passar para concluir a fase. */
        goal: number;
        /** Velocidade da paisagem, em telas por segundo. */
        speed: number;
        /** Tempo entre um obstáculo e o próximo, em segundos. */
        spacing: number;
        /** Abertura no começo e no fim da fase: ela fecha conforme o disco avança. */
        gapStart: number;
        gapEnd: number;
}

export interface OvniState {
        phaseIndex: number;
        status: OvniStatus;
        /** Altura do disco: 0 é o teto, 1 é o chão. */
        y: number;
        /** Velocidade vertical em telas por segundo; positiva desce. */
        vy: number;
        /** Dedo na tela. */
        thrust: boolean;
        obstacles: OvniObstacle[];
        nextId: number;
        /** Tempo até o próximo obstáculo nascer. */
        spawnIn: number;
        /** Obstáculos já ultrapassados. */
        passed: number;
        score: number;
        result: OvniResult;
        /** Frase curta do que acabou de acontecer, usada na faixa de status. */
        lastAction: string;
}

export const OVNI_PHASES: OvniPhase[] = [
        {
                id: 1,
                name: 'Crateras',
                goal: 12,
                speed: 0.3,
                spacing: 2,
                gapStart: 0.4,
                gapEnd: 0.32,
        },
];

/** Onde o disco fica no eixo x (fração da largura do campo). */
export const OVNI_X = 0.24;
/** Metade do disco, em fração da largura e da altura do campo. */
export const OVNI_HALF_W = 0.055;
export const OVNI_HALF_H = 0.032;
/** Pontos por obstáculo ultrapassado. */
export const OVNI_POINTS_PER_GATE = 10;

const START_Y = 0.4;
/** Gravidade lunar: a queda é lenta e constante, é o que dá o flutuar. */
const GRAVITY = 0.7;
/** Empuxo do motor enquanto o dedo está na tela: quatro vezes a gravidade. */
const THRUST = 2.8;
/**
 * Freio do primeiro quadro do toque: o dedo corta a queda na hora em vez de
 * esperar o arrasto virar a velocidade. Sem isso o disco continua descendo por
 * meio segundo depois do toque, que é o que parece "não responder".
 */
const THRUST_KICK = 0.12;
/** Arrasto do ar: é o atraso do comando — sem ele o disco responderia na hora. */
const DRAG = 1.6;
const MAX_SPEED = 0.62;
const MAX_STEP = 0.05;
const GAP_MIN = 0.3;
const GAP_MAX = 0.7;

export function createOvniState(phaseIndex = 0): OvniState {
        return {
                phaseIndex,
                status: 'idle',
                y: START_Y,
                vy: 0,
                thrust: false,
                obstacles: [],
                nextId: 1,
                spawnIn: 0.9,
                passed: 0,
                score: 0,
                result: null,
                lastAction: 'Segure a tela para o disco subir.',
        };
}

export function currentPhase(state: OvniState): OvniPhase {
        return OVNI_PHASES[state.phaseIndex] ?? OVNI_PHASES[0];
}

export function startOvni(state: OvniState): OvniState {
        if (state.status === 'running') return state;
        const fresh = state.status === 'over' ? createOvniState(state.phaseIndex) : state;
        return { ...fresh, status: 'running', vy: 0, lastAction: 'Segure para subir.' };
}

export function toggleOvniPause(state: OvniState): OvniState {
        if (state.status === 'running') {
                return { ...state, status: 'paused', thrust: false, lastAction: 'Partida pausada.' };
        }
        if (state.status === 'paused') {
                return { ...state, status: 'running', lastAction: 'De volta à travessia.' };
        }
        return startOvni(state);
}

/** Um dedo na tela liga o empuxo; soltar (ou tirar o último dedo) desliga. */
export function setOvniThrust(state: OvniState, pressed: boolean): OvniState {
        if (state.status === 'over') return state;
        const running = state.status === 'idle' ? startOvni(state) : state;
        if (running.status !== 'running') return running;
        if (running.thrust === pressed) return running;
        return {
                ...running,
                thrust: pressed,
                vy: pressed ? Math.min(running.vy, THRUST_KICK) : running.vy,
                lastAction: pressed ? 'Subindo com o empuxo.' : 'Caindo devagar.',
        };
}

/** Sorteia o centro da abertura mantendo folga nas bordas do campo. */
function pickGapCenter(gapSize: number, random: () => number): number {
        const low = Math.max(GAP_MIN, gapSize / 2 + 0.05);
        const high = Math.min(GAP_MAX, 1 - gapSize / 2 - 0.05);
        return low + random() * Math.max(0, high - low);
}

function gapSizeFor(state: OvniState, phase: OvniPhase): number {
        const progress = Math.min(1, state.passed / Math.max(1, phase.goal));
        return phase.gapStart + (phase.gapEnd - phase.gapStart) * progress;
}

function spawnObstacle(state: OvniState, phase: OvniPhase, random: () => number): OvniObstacle {
        const gapSize = Math.max(GAP_MIN, gapSizeFor(state, phase));
        return {
                id: state.nextId,
                x: 1.08,
                width: 0.15,
                gapCenter: pickGapCenter(gapSize, random),
                gapSize,
                passed: false,
        };
}

function crash(state: OvniState, reason: string): OvniState {
        return { ...state, status: 'over', result: 'crash', thrust: false, lastAction: reason };
}

/**
 * Avança a partida em `dt` segundos. Passos maiores que 50 ms são cortados para
 * o disco não atravessar uma cratera quando o app volta do segundo plano.
 */
export function stepOvni(state: OvniState, dt: number, random: () => number = Math.random): OvniState {
        if (state.status !== 'running') return state;
        const phase = currentPhase(state);
        const step = Math.min(Math.max(dt, 0), MAX_STEP);

        // Física: empuxo, gravidade e arrasto, nesta ordem
        const accel = (state.thrust ? -THRUST : 0) + GRAVITY;
        let vy = (state.vy + accel * step) * Math.exp(-DRAG * step);
        vy = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, vy));
        let y = state.y + vy * step;

        // O teto é aberto: o disco encosta e para em vez de explodir
        if (y < OVNI_HALF_H) {
                y = OVNI_HALF_H;
                vy = Math.max(vy, 0);
        }

        let obstacles = state.obstacles.map((obstacle) => ({ ...obstacle, x: obstacle.x - phase.speed * step }));

        let spawnIn = state.spawnIn - step;
        if (spawnIn <= 0) {
                obstacles = [...obstacles, spawnObstacle(state, phase, random)];
                spawnIn += phase.spacing;
        }
        obstacles = obstacles.filter((obstacle) => obstacle.x + obstacle.width / 2 > -0.05);

        const advanced: OvniState = { ...state, y, vy, obstacles, spawnIn, nextId: state.nextId + 1 };

        if (y + OVNI_HALF_H >= 1) {
                return crash({ ...advanced, y: 1 - OVNI_HALF_H }, 'O disco raspou no solo lunar.');
        }

        // Crateras: a abertura é o único caminho
        for (const obstacle of obstacles) {
                const halfWidth = obstacle.width / 2 + OVNI_HALF_W;
                if (Math.abs(obstacle.x - OVNI_X) >= halfWidth) continue;
                const top = obstacle.gapCenter - obstacle.gapSize / 2;
                const bottom = obstacle.gapCenter + obstacle.gapSize / 2;
                if (y - OVNI_HALF_H < top || y + OVNI_HALF_H > bottom) {
                        return crash(advanced, 'O disco bateu na cratera.');
                }
        }

        // Pontuação: quem passa pela cratera soma pontos
        let passed = state.passed;
        let score = state.score;
        let lastAction = state.lastAction;
        const scored = obstacles.map((obstacle) => {
                if (obstacle.passed || obstacle.x + obstacle.width / 2 > OVNI_X) return obstacle;
                passed += 1;
                score += OVNI_POINTS_PER_GATE;
                lastAction = `${passed} de ${phase.goal} crateras.`;
                return { ...obstacle, passed: true };
        });

        if (passed >= phase.goal) {
                return {
                        ...advanced,
                        obstacles: scored,
                        passed,
                        score,
                        status: 'over',
                        result: 'clear',
                        thrust: false,
                        lastAction: `Fase ${phase.id} concluída!`,
                };
        }

        return { ...advanced, obstacles: scored, passed, score, result: null, lastAction };
}
