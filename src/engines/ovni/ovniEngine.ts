/**
 * Ovni: o disco sobe enquanto um dedo está na tela e cai quando todos
 * saem. A gravidade é lunar, mas o empuxo é forte o bastante para inverter a
 * queda em poucos quadros: apertar tem que levantar, não só frear.
 */

export type OvniStatus = 'idle' | 'running' | 'paused' | 'over';
export type OvniResult = 'crash' | 'clear' | null;

export interface OvniObstacle {
	id: number;
	x: number;
	width: number;
	gapCenter: number;
	gapSize: number;
	passed: boolean;
}

export interface OvniSparkle {
	id: number;
	x: number;
	y: number;
	vx: number;
	vy: number;
	size: number;
	color: string;
	life: number; // 1.0 (nasce) -> 0.0 (apaga)
	phase: number; // controla o piscar cintilante
}

export interface OvniPhase {
	id: number;
	name: string;
	goal: number;
	speed: number;
	spacing: number;
	gapStart: number;
	gapEnd: number;
}

export interface OvniState {
	phaseIndex: number;
	status: OvniStatus;
	y: number;
	vy: number;
	thrust: boolean;
	/** Distância horizontal percorrida na fase (em larguras de tela) para o parallax. */
	distance: number;
	obstacles: OvniObstacle[];
	sparkles: OvniSparkle[];
	nextId: number;
	spawnIn: number;
	passed: number;
	score: number;
	result: OvniResult;
	lastAction: string;
}

export const OVNI_PHASES: OvniPhase[] = [
	{ id: 1, name: 'Crateras', goal: 12, speed: 0.3, spacing: 2.0, gapStart: 0.42, gapEnd: 0.36 },
	{ id: 2, name: 'Planeta Vermelho', goal: 15, speed: 0.34, spacing: 1.85, gapStart: 0.4, gapEnd: 0.35 },
	{ id: 3, name: 'Lua do Futuro', goal: 18, speed: 0.38, spacing: 1.7, gapStart: 0.39, gapEnd: 0.34 },
	{ id: 4, name: 'Espaço em Chamas', goal: 20, speed: 0.42, spacing: 1.6, gapStart: 0.38, gapEnd: 0.33 },
	{ id: 5, name: 'Mundo de Gelo', goal: 22, speed: 0.46, spacing: 1.5, gapStart: 0.37, gapEnd: 0.32 },
	{ id: 6, name: 'Cinturão de Asteroides', goal: 25, speed: 0.5, spacing: 1.42, gapStart: 0.36, gapEnd: 0.32 },
	{ id: 7, name: 'Nebulosa Tóxica', goal: 28, speed: 0.54, spacing: 1.35, gapStart: 0.35, gapEnd: 0.31 },
	{ id: 8, name: 'Cidade Orbital', goal: 30, speed: 0.58, spacing: 1.28, gapStart: 0.34, gapEnd: 0.31 },
	{ id: 9, name: 'Buraco Negro', goal: 35, speed: 0.62, spacing: 1.22, gapStart: 0.33, gapEnd: 0.3 },
	{ id: 10, name: 'Núcleo Cósmico', goal: 40, speed: 0.66, spacing: 1.15, gapStart: 0.32, gapEnd: 0.3 },
];

export function nextOvniPhase(state: OvniState): OvniState {
	const nextIndex = (state.phaseIndex + 1) % OVNI_PHASES.length;
	const fresh = createOvniState(nextIndex);
	return {
		...fresh,
		score: state.score,
		lastAction: `Fase ${nextIndex + 1}: ${OVNI_PHASES[nextIndex].name}. Toque para decolar!`,
	};
}

export const OVNI_X = 0.24;
export const OVNI_HALF_W = 0.055;
export const OVNI_HALF_H = 0.032;
export const OVNI_POINTS_PER_GATE = 10;

const START_Y = 0.4;
const GRAVITY = 0.7;
const THRUST = 2.8;
const THRUST_KICK = 0.12;
const DRAG = 1.6;
const MAX_SPEED = 0.62;
const MAX_STEP = 0.05;
const GAP_MIN = 0.3;
const GAP_MAX = 0.7;

/** Paleta multicolorida inspirada no cursor de glitter. */
const SPARKLE_COLORS = [
	'#FFFFFF',
	'#FEF08A',
	'#FDE047',
	'#F472B6',
	'#E879F9',
	'#C084FC',
	'#67E8F9',
	'#5EEAD4',
	'#FDA4AF',
];

export function createOvniState(phaseIndex = 0): OvniState {
	return {
		phaseIndex,
		status: 'idle',
		y: START_Y,
		vy: 0,
		thrust: false,
		distance: 0,
		obstacles: [],
		sparkles: [],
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

export function stepOvni(state: OvniState, dt: number, random: () => number = Math.random): OvniState {
	if (state.status !== 'running') return state;
	const phase = currentPhase(state);
	const step = Math.min(Math.max(dt, 0), MAX_STEP);

	// Física: empuxo, gravidade e arrasto
	const accel = (state.thrust ? -THRUST : 0) + GRAVITY;
	let vy = (state.vy + accel * step) * Math.exp(-DRAG * step);
	vy = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, vy));
	let y = state.y + vy * step;

	if (y < OVNI_HALF_H) {
		y = OVNI_HALF_H;
		vy = Math.max(vy, 0);
	}

	// Avanço horizontal contínuo para o cenário e obstáculos
	const deltaX = phase.speed * step;
	const distance = state.distance + deltaX;
	let obstacles = state.obstacles.map((obstacle) => ({ ...obstacle, x: obstacle.x - deltaX }));

	let nextId = state.nextId;
	let spawnIn = state.spawnIn - step;
	if (spawnIn <= 0) {
		obstacles = [...obstacles, spawnObstacle({ ...state, nextId }, phase, random)];
		nextId += 1;
		spawnIn += phase.spacing;
	}
	obstacles = obstacles.filter((obstacle) => obstacle.x + obstacle.width / 2 > -0.05);

	// Atualiza partículas existentes do rastro cintilante (acompanham o fluxo do cenário + dispersão)
	const updatedSparkles: OvniSparkle[] = [];
	for (const s of state.sparkles) {
		const life = s.life - step * 1.45;
		if (life <= 0) continue;
		updatedSparkles.push({
			...s,
			x: s.x - deltaX * 0.92 + s.vx * step,
			y: s.y + s.vy * step,
			life,
			phase: s.phase + step * 22,
		});
	}

	// Emite novas partículas cintilantes atrás do disco voador (mais denso ao acelerar)
	const spawnCount = state.thrust ? 4 : 2;
	for (let i = 0; i < spawnCount; i++) {
		const spreadX = (random() - 0.5) * OVNI_HALF_W * 1.1;
		const spreadY = (random() - 0.5) * OVNI_HALF_H * 1.1;
		updatedSparkles.push({
			id: nextId++,
			x: OVNI_X - OVNI_HALF_W * 0.5 + spreadX,
			y: y + spreadY,
			vx: (random() - 0.5) * 0.045,
			vy: (random() - 0.5) * 0.055 + (state.thrust ? 0.025 : 0),
			size: 2.2 + random() * 3.4,
			color: SPARKLE_COLORS[Math.floor(random() * SPARKLE_COLORS.length)],
			life: 0.75 + random() * 0.25,
			phase: random() * Math.PI * 2,
		});
	}

	const advanced: OvniState = {
		...state,
		y,
		vy,
		distance,
		obstacles,
		sparkles: updatedSparkles.slice(-75),
		spawnIn,
		nextId,
	};

	if (y + OVNI_HALF_H >= 1) {
		return crash({ ...advanced, y: 1 - OVNI_HALF_H }, 'O disco raspou no solo lunar.');
	}

	// Colisão com obstáculos
	for (const obstacle of obstacles) {
		const halfWidth = obstacle.width / 2 + OVNI_HALF_W;
		if (Math.abs(obstacle.x - OVNI_X) >= halfWidth) continue;
		const top = obstacle.gapCenter - obstacle.gapSize / 2;
		const bottom = obstacle.gapCenter + obstacle.gapSize / 2;
		if (y - OVNI_HALF_H < top || y + OVNI_HALF_H > bottom) {
			return crash(advanced, 'O disco bateu na cratera.');
		}
	}

	// Pontuação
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
