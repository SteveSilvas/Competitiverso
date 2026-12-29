/**
 * Ovni: o disco sobe enquanto um dedo está na tela e cai quando todos
 * saem. A gravidade é lunar, mas o empuxo é forte o bastante para inverter a
 * queda em poucos quadros: apertar tem que levantar, não só frear.
 */

export type OvniStatus = 'idle' | 'running' | 'paused' | 'over';
export type OvniResult = 'crash' | 'clear' | null;

/**
 * Obstáculo é o gênero da barreira: hoje só a coluna existe, e asteroides e outros
 * objetos espaciais entram como novos `kind`, cada um com a sua geometria e batida.
 */
export type OvniObstacleKind = 'coluna';

interface OvniObstacleBase {
	id: number;
	kind: OvniObstacleKind;
	/** Centro e largura em frações do campo: é o que mede a passagem do disco. */
	x: number;
	width: number;
	passed: boolean;
}

/** Coluna: parede vertical de rocha com uma abertura no meio. */
export interface OvniColumn extends OvniObstacleBase {
	kind: 'coluna';
	/** Centro e tamanho da abertura, em frações da altura do campo. */
	gapCenter: number;
	gapSize: number;
}

export type OvniObstacle = OvniColumn;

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

/** Bônus que o disco recolhe no campo. */
export type OvniCollectibleKind = 'star' | 'bubble' | 'ring';

export interface OvniCollectible {
	id: number;
	kind: OvniCollectibleKind;
	/** Centro do item em frações do campo (0 = esquerda/topo, 1 = direita/chão). */
	x: number;
	y: number;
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
	collectibles: OvniCollectible[];
	nextId: number;
	spawnIn: number;
	/** Relógio da próxima argola: elas aparecem de tempos em tempos. */
	ringIn: number;
	passed: number;
	score: number;
	/** Estrelas de vida recolhidas: cada uma aguenta uma batida no lugar da partida. */
	lives: number;
	/** Argolas recolhidas, o número dourado do canto. */
	rings: number;
	/** Segundos restantes da bolha: disco translúcido atravessando as colunas. */
	bubbleSeconds: number;
	/** Segundos restantes de invulnerabilidade depois de perder uma vida. */
	invulnSeconds: number;
	/** A estrela e a bolha aparecem uma vez por fase. */
	starSpawned: boolean;
	bubbleSpawned: boolean;
	/** Bônus coletáveis ligados; desligado o campo é um voo limpo, sem bônus. */
	bonuses: boolean;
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
		// Estrelas de vida e argolas são do jogador, não da fase: seguem viagem.
		lives: state.lives,
		rings: state.rings,
		bonuses: state.bonuses,
		lastAction: `Fase ${nextIndex + 1}: ${OVNI_PHASES[nextIndex].name}. Toque para decolar!`,
	};
}

export const OVNI_X = 0.24;
export const OVNI_HALF_W = 0.055;
export const OVNI_HALF_H = 0.032;
export const OVNI_POINTS_PER_GATE = 10;
/** A bolha de sabão deixa o disco translúcido e atravessando colunas por 4 s. */
export const OVNI_BUBBLE_SECONDS = 4;
/** Depois de perder uma estrela de vida o disco fica intocável por um instante. */
export const OVNI_INVULN_SECONDS = 1.6;
/** Teto de estrelas na área do canto: o HUD desenha uma por vida. */
export const OVNI_MAX_LIVES = 5;
/** Uma estrela de vida por fase, liberada depois desta coluna. */
export const OVNI_STAR_AT_PASSED = 2;
/** Uma bolha por fase, mais adiante no caminho. */
export const OVNI_BUBBLE_AT_PASSED = 4;
/** Tempo entre argolas: o número do canto não para de crescer. */
export const OVNI_RING_SPACING = 1.4;

/** Meia largura/altura da área de coleta em volta do disco (frações do campo). */
const COLLECT_HALF_X = 0.06;
const COLLECT_HALF_Y = 0.055;
/** Coletáveis entram pela direita, como as colunas. */
const SPAWN_X = 1.08;
/** Folga entre o disco e a borda da abertura no bônus e na coluna seguinte. */
const BONUS_GAP_PAD = 0.02;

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
		collectibles: [],
		nextId: 1,
		spawnIn: 0.9,
		ringIn: 2.4,
		passed: 0,
		score: 0,
		lives: 0,
		rings: 0,
		bubbleSeconds: 0,
		invulnSeconds: 0,
		starSpawned: false,
		bubbleSpawned: false,
		bonuses: true,
		result: null,
		lastAction: 'Segure a tela para o disco subir.',
	};
}

/**
 * Liga ou desliga os bônus coletáveis. Desligar é um voo limpo: os itens saem do
 * campo, as vidas e as argolas somem e a bolha em curso acaba na hora.
 */
export function setOvniBonuses(state: OvniState, enabled: boolean): OvniState {
	if (state.bonuses === enabled) return state;

	return {
		...state,
		bonuses: enabled,
		collectibles: enabled ? state.collectibles : [],
		lives: enabled ? state.lives : 0,
		rings: enabled ? state.rings : 0,
		bubbleSeconds: enabled ? state.bubbleSeconds : 0,
		invulnSeconds: enabled ? state.invulnSeconds : 0,
		// A fase ainda não entregou nada: religar libera outra estrela e outra bolha.
		starSpawned: enabled ? state.starSpawned : false,
		bubbleSpawned: enabled ? state.bubbleSpawned : false,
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

function spawnColumn(state: OvniState, phase: OvniPhase, random: () => number): OvniColumn {
	const gapSize = Math.max(GAP_MIN, gapSizeFor(state, phase));
	return {
		id: state.nextId,
		kind: 'coluna',
		x: SPAWN_X,
		width: 0.15,
		gapCenter: pickGapCenter(gapSize, random),
		gapSize,
		passed: false,
	};
}

/** Faixa de y em que o disco passa inteiro pela abertura da coluna. */
function gapBand(column: OvniColumn): { low: number; high: number } {
	return {
		low: column.gapCenter - column.gapSize / 2 + OVNI_HALF_H,
		high: column.gapCenter + column.gapSize / 2 - OVNI_HALF_H,
	};
}

/**
 * Altura do bônus no vão entre duas colunas: dentro da abertura das duas, com
 * folga para o disco passar inteiro. `null` quando as aberturas não se cruzam —
 * aí o bônus espera o próximo vão em vez de nascer em cima da rocha.
 */
function bonusHeight(previous: OvniColumn, next: OvniColumn, random: () => number): number | null {
	const low = Math.max(gapBand(previous).low, gapBand(next).low) + BONUS_GAP_PAD;
	const high = Math.min(gapBand(previous).high, gapBand(next).high) - BONUS_GAP_PAD;
	if (high <= low) return null;
	return low + random() * (high - low);
}

function crash(state: OvniState, reason: string): OvniState {
	return { ...state, status: 'over', result: 'crash', thrust: false, lastAction: reason };
}

/** O disco precisa encostar no bônus, não passar raspando pela borda do campo. */
function touches(y: number, item: OvniCollectible): boolean {
	return Math.abs(item.x - OVNI_X) < COLLECT_HALF_X && Math.abs(item.y - y) < COLLECT_HALF_Y;
}

export function stepOvni(state: OvniState, dt: number, random: () => number = Math.random): OvniState {
	if (state.status !== 'running') return state;
	const phase = currentPhase(state);
	const step = Math.min(Math.max(dt, 0), MAX_STEP);

	// Bônus com prazo: a bolha e a invulnerabilidade correm no relógio do jogo.
	let bubbleSeconds = Math.max(0, state.bubbleSeconds - step);
	let invulnSeconds = Math.max(0, state.invulnSeconds - step);
	let lives = state.lives;
	let rings = state.rings;
	let lastAction = state.lastAction;
	let collected = false;

	// Física: empuxo, gravidade e arrasto
	const accel = (state.thrust ? -THRUST : 0) + GRAVITY;
	let vy = (state.vy + accel * step) * Math.exp(-DRAG * step);
	vy = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, vy));
	let y = state.y + vy * step;

	if (y < OVNI_HALF_H) {
		y = OVNI_HALF_H;
		vy = Math.max(vy, 0);
	}

	// Chão: a estrela de vida devolve o disco ao ar; sem estrela, a partida acaba.
	if (y + OVNI_HALF_H >= 1) {
		if (lives === 0) {
			return crash({ ...state, y: 1 - OVNI_HALF_H, vy }, 'O disco raspou no solo lunar.');
		}
		lives -= 1;
		invulnSeconds = OVNI_INVULN_SECONDS;
		y = 0.5;
		vy = -THRUST_KICK;
		lastAction = 'O chão levou uma estrela de vida.';
	}

	// Avanço horizontal contínuo para o cenário, obstáculos e bônus
	const deltaX = phase.speed * step;
	const distance = state.distance + deltaX;
	let obstacles = state.obstacles.map((obstacle) => ({ ...obstacle, x: obstacle.x - deltaX }));

	// Bônus: a estrela e a bolha nascem uma vez por fase; as argolas, sem parar.
	// No voo limpo o campo não recebe bônus nenhum.
	let collectibles = state.bonuses
		? state.collectibles.map((item) => ({ ...item, x: item.x - deltaX }))
		: [];
	collectibles = collectibles.filter((item) => item.x > -0.08);

	let nextId = state.nextId;
	let spawnIn = state.spawnIn - step;
	let spawnedColumn: OvniColumn | null = null;
	let previousColumn: OvniColumn | undefined;
	if (spawnIn <= 0) {
		previousColumn = obstacles.length > 0 ? obstacles[obstacles.length - 1] : undefined;
		spawnedColumn = spawnColumn({ ...state, nextId }, phase, random);
		obstacles = [...obstacles, spawnedColumn];
		nextId += 1;
		spawnIn += phase.spacing;
	}
	obstacles = obstacles.filter((obstacle) => obstacle.x + obstacle.width / 2 > -0.05);

	let starSpawned = state.starSpawned;
	let bubbleSpawned = state.bubbleSpawned;
	let ringIn = state.bonuses ? state.ringIn - step : state.ringIn;

	// Um bônus por coluna, no meio do vão entre ela e a anterior e na altura em
	// que o disco passa pela abertura das duas: nunca nasce atrás da rocha.
	if (state.bonuses && spawnedColumn && previousColumn) {
		const y = bonusHeight(previousColumn, spawnedColumn, random);
		if (y != null) {
			const x = (previousColumn.x + spawnedColumn.x) / 2;
			if (!starSpawned && state.passed >= OVNI_STAR_AT_PASSED) {
				starSpawned = true;
				collectibles = [...collectibles, { id: nextId++, kind: 'star', x, y }];
			} else if (!bubbleSpawned && state.passed >= OVNI_BUBBLE_AT_PASSED) {
				bubbleSpawned = true;
				collectibles = [...collectibles, { id: nextId++, kind: 'bubble', x, y }];
			} else if (ringIn <= 0) {
				ringIn += OVNI_RING_SPACING;
				collectibles = [...collectibles, { id: nextId++, kind: 'ring', x, y }];
			}
		}
	}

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

	// Colisão com obstáculos: a bolha atravessa as colunas e a invulnerabilidade perdoa a batida.
	let crashed: string | null = null;
	for (const obstacle of obstacles) {
		const halfWidth = obstacle.width / 2 + OVNI_HALF_W;
		if (Math.abs(obstacle.x - OVNI_X) >= halfWidth) continue;
		if (bubbleSeconds > 0 || invulnSeconds > 0) continue;
		// O kind novo entra aqui com a sua própria batida; hoje só a coluna barra o disco.
		if (obstacle.kind !== 'coluna') continue;
		const top = obstacle.gapCenter - obstacle.gapSize / 2;
		const bottom = obstacle.gapCenter + obstacle.gapSize / 2;
		if (y - OVNI_HALF_H < top || y + OVNI_HALF_H > bottom) {
			if (lives === 0) {
				crashed = 'O disco bateu na coluna.';
				break;
			}
			lives -= 1;
			invulnSeconds = OVNI_INVULN_SECONDS;
			lastAction = 'A coluna levou uma estrela de vida.';
		}
	}

	// Coleta dos bônus: cada um faz o seu efeito na hora
	const remaining: OvniCollectible[] = [];
	for (const item of collectibles) {
		if (!touches(y, item)) {
			remaining.push(item);
			continue;
		}
		collected = true;
		if (item.kind === 'star') {
			lives = Math.min(OVNI_MAX_LIVES, lives + 1);
			lastAction = 'Estrela de vida! Uma batida a mais.';
		} else if (item.kind === 'bubble') {
			bubbleSeconds = OVNI_BUBBLE_SECONDS;
			lastAction = 'Bolha de sabão: atravessando as colunas.';
		} else {
			rings += 1;
			lastAction = rings === 1 ? '1 argola no bolso.' : `${rings} argolas no bolso.`;
		}
	}

	const advanced: OvniState = {
		...state,
		y,
		vy,
		distance,
		obstacles,
		collectibles: remaining,
		sparkles: updatedSparkles.slice(-75),
		spawnIn,
		ringIn,
		nextId,
		lives,
		rings,
		bubbleSeconds,
		invulnSeconds,
		starSpawned,
		bubbleSpawned,
		lastAction,
	};

	if (crashed) return crash(advanced, crashed);

	// Pontuação
	let passed = state.passed;
	let score = state.score;
	const scored = obstacles.map((obstacle) => {
		if (obstacle.passed || obstacle.x + obstacle.width / 2 > OVNI_X) return obstacle;
		passed += 1;
		score += OVNI_POINTS_PER_GATE;
		// A mensagem do bônus recém-recolhido vale mais que a contagem das colunas.
		if (!collected) lastAction = `${passed} de ${phase.goal} colunas.`;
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
