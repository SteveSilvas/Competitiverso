/**
 * Navinha: a nave é vista de cima e atravessa o setor da esquerda para a
 * direita enquanto o cenário corre. Os controles são os do Ovni — um dedo na
 * tela liga o motor e soltar deixa a gravidade puxar —, mas o que ela faz é
 * atirar: uma rajada contínua sai do bico na direção em que a nave aponta,
 * então subir inclina os tiros para cima e cair inclina para baixo.
 */

export type NavinhaStatus = 'idle' | 'running' | 'paused' | 'over';
export type NavinhaResult = 'crash' | 'clear' | null;

/** Drone: caça pequeno que ondula; asteroide: pedra grande que aguenta dois tiros. */
export type NavinhaEnemyKind = 'drone' | 'asteroide';

export interface NavinhaEnemy {
	id: number;
	kind: NavinhaEnemyKind;
	/** Centro em frações do campo: `x` da largura, `y` da altura. */
	x: number;
	baseY: number;
	/** Raio de batida em fração da largura do campo. */
	radius: number;
	hp: number;
	/** Fase da ondulação do drone; o asteroide usa o mesmo campo para girar. */
	phase: number;
	/** Multiplicador da velocidade do setor. */
	speed: number;
	/** Altura da ondulação do drone, em fração da altura do campo. */
	amplitude: number;
	/** Giro do desenho do asteroide, em graus. */
	spin: number;
}

export interface NavinhaShot {
	id: number;
	x: number;
	y: number;
	vx: number;
	vy: number;
}

export interface NavinhaSparkle {
	id: number;
	x: number;
	y: number;
	vx: number;
	vy: number;
	size: number;
	color: string;
	life: number; // 1.0 (nasce) -> 0.0 (apaga)
	phase: number;
}

export interface NavinhaSector {
	id: number;
	name: string;
	/** Inimigos destruídos para limpar o setor. */
	goal: number;
	/** Velocidade do cenário e dos inimigos, em larguras de campo por segundo. */
	speed: number;
	/** Tempo entre inimigos, em segundos. */
	spacing: number;
	/** Chance de o inimigo sorteado ser asteroide (0 = só drones). */
	asteroidChance: number;
	/** Altura da ondulação dos drones. */
	droneAmplitude: number;
}

export interface NavinhaState {
	sectorIndex: number;
	status: NavinhaStatus;
	y: number;
	vy: number;
	thrust: boolean;
	/** Distância horizontal percorrida no setor, para o parallax. */
	distance: number;
	enemies: NavinhaEnemy[];
	shots: NavinhaShot[];
	sparkles: NavinhaSparkle[];
	nextId: number;
	/** Segundos até o próximo tiro da rajada. */
	fireIn: number;
	/** Segundos até o próximo inimigo. */
	spawnIn: number;
	destroyed: number;
	score: number;
	lives: number;
	/** Segundos restantes de invulnerabilidade depois de perder uma vida. */
	invulnSeconds: number;
	result: NavinhaResult;
	lastAction: string;
}

export const NAVINHA_SECTORS: NavinhaSector[] = [
	{ id: 1, name: 'Órbita Baixa', goal: 10, speed: 0.3, spacing: 1.15, asteroidChance: 0, droneAmplitude: 0.05 },
	{ id: 2, name: 'Cinturão de Poeira', goal: 12, speed: 0.34, spacing: 1.05, asteroidChance: 0.25, droneAmplitude: 0.06 },
	{ id: 3, name: 'Estação Abandonada', goal: 14, speed: 0.38, spacing: 0.96, asteroidChance: 0.3, droneAmplitude: 0.06 },
	{ id: 4, name: 'Nebulosa Coral', goal: 16, speed: 0.42, spacing: 0.88, asteroidChance: 0.35, droneAmplitude: 0.07 },
	{ id: 5, name: 'Campo de Asteroides', goal: 18, speed: 0.46, spacing: 0.8, asteroidChance: 0.5, droneAmplitude: 0.07 },
	{ id: 6, name: 'Anel de Saturno', goal: 20, speed: 0.5, spacing: 0.74, asteroidChance: 0.45, droneAmplitude: 0.08 },
	{ id: 7, name: 'Nebulosa Violeta', goal: 22, speed: 0.54, spacing: 0.7, asteroidChance: 0.4, droneAmplitude: 0.08 },
	{ id: 8, name: 'Núcleo da Frota', goal: 25, speed: 0.58, spacing: 0.64, asteroidChance: 0.35, droneAmplitude: 0.09 },
	{ id: 9, name: 'Borda do Abismo', goal: 28, speed: 0.62, spacing: 0.6, asteroidChance: 0.3, droneAmplitude: 0.09 },
	{ id: 10, name: 'Vazio Estelar', goal: 30, speed: 0.66, spacing: 0.56, asteroidChance: 0.25, droneAmplitude: 0.1 },
];

/** Posição horizontal da nave: ela não anda para os lados, o cenário vem. */
export const NAVINHA_X = 0.22;
/** Raio de batida da nave, em fração da largura do campo. */
export const NAVINHA_SHIP_R = 0.052;
/** Meia altura da nave em fração da altura do campo (teto e chão). */
export const NAVINHA_HALF_H = 0.032;
/** Proporção do campo desenhado (altura / largura): converte y em larguras. */
export const NAVINHA_ASPECT = 1.55;
/** Velocidade do tiro, em larguras de campo por segundo. */
export const NAVINHA_SHOT_SPEED = 1.35;
/** Rajada: um tiro a cada tanto. */
export const NAVINHA_FIRE_INTERVAL = 0.17;
export const NAVINHA_START_LIVES = 3;
export const NAVINHA_MAX_LIVES = 5;
export const NAVINHA_INVULN_SECONDS = 1.4;
/** Bônus por limpar o setor. */
export const NAVINHA_CLEAR_BONUS = 100;
export const NAVINHA_DRONE_POINTS = 10;
export const NAVINHA_ASTEROID_POINTS = 25;

const SHOT_R = 0.014;
const SPAWN_X = 1.08;
const START_Y = 0.45;
const GRAVITY = 0.7;
const THRUST = 2.8;
const THRUST_KICK = 0.12;
const DRAG = 1.6;
const MAX_SPEED = 0.62;
const MAX_STEP = 0.05;
/** Ângulo máximo do bico, em graus: é o mesmo do desenho da nave. */
const MAX_TILT = 16;

const SPARKLE_COLORS = ['#FEF08A', '#FDE047', '#FBBF24', '#7DD3FC', '#F9A8D4', '#FFFFFF'];

export function createNavinhaState(sectorIndex = 0): NavinhaState {
	return {
		sectorIndex,
		status: 'idle',
		y: START_Y,
		vy: 0,
		thrust: false,
		distance: 0,
		enemies: [],
		shots: [],
		sparkles: [],
		nextId: 1,
		fireIn: 0,
		spawnIn: 1.1,
		destroyed: 0,
		score: 0,
		lives: NAVINHA_START_LIVES,
		invulnSeconds: 0,
		result: null,
		lastAction: 'Segure a tela para subir e a nave atira sozinha.',
	};
}

export function currentSector(state: NavinhaState): NavinhaSector {
	return NAVINHA_SECTORS[state.sectorIndex] ?? NAVINHA_SECTORS[0];
}

/** Altura do inimigo no campo: o drone ondula em volta da base, a pedra fica na linha. */
export function navinhaEnemyY(enemy: NavinhaEnemy): number {
	if (enemy.kind !== 'drone') return enemy.baseY;
	return enemy.baseY + Math.sin(enemy.phase) * enemy.amplitude;
}

/** Inclinação do bico em graus: subindo aponta para cima, caindo aponta para baixo. */
export function navinhaFacing(vy: number): number {
	return Math.max(-MAX_TILT, Math.min(MAX_TILT, vy * 18));
}

/** Ângulo do tiro no desenho, em graus (a altura do campo é maior que a largura). */
export function navinhaShotAngle(shot: NavinhaShot): number {
	return (Math.atan2(shot.vy * NAVINHA_ASPECT, shot.vx) * 180) / Math.PI;
}

/** Direção do tiro a partir da velocidade vertical: é a direção em que a nave aponta. */
export function navinhaAim(vy: number): { vx: number; vy: number } {
	const angle = (navinhaFacing(vy) * Math.PI) / 180;
	return {
		vx: Math.cos(angle) * NAVINHA_SHOT_SPEED,
		vy: (Math.sin(angle) * NAVINHA_SHOT_SPEED) / NAVINHA_ASPECT,
	};
}

export function startNavinha(state: NavinhaState): NavinhaState {
	if (state.status === 'running') return state;
	const fresh = state.status === 'over' ? createNavinhaState(state.sectorIndex) : state;
	return { ...fresh, status: 'running', vy: 0, fireIn: 0, lastAction: 'Rajada liberada: segure para subir.' };
}

export function toggleNavinhaPause(state: NavinhaState): NavinhaState {
	if (state.status === 'running') {
		return { ...state, status: 'paused', thrust: false, lastAction: 'Partida pausada.' };
	}
	if (state.status === 'paused') {
		return { ...state, status: 'running', lastAction: 'De volta ao setor.' };
	}
	return startNavinha(state);
}

export function setNavinhaThrust(state: NavinhaState, pressed: boolean): NavinhaState {
	if (state.status === 'over') return state;
	const running = state.status === 'idle' ? startNavinha(state) : state;
	if (running.status !== 'running') return running;
	if (running.thrust === pressed) return running;
	return {
		...running,
		thrust: pressed,
		vy: pressed ? Math.min(running.vy, THRUST_KICK) : running.vy,
		lastAction: pressed ? 'Subindo com o empuxo.' : 'Caindo: os tiros apontam para baixo.',
	};
}

/** Próximo setor: a pontuação e as vidas são da nave, não do setor. */
export function nextNavinhaSector(state: NavinhaState): NavinhaState {
	const nextIndex = (state.sectorIndex + 1) % NAVINHA_SECTORS.length;
	const fresh = createNavinhaState(nextIndex);
	return {
		...fresh,
		score: state.score,
		lives: Math.max(1, Math.min(NAVINHA_MAX_LIVES, state.lives)),
		lastAction: `Setor ${nextIndex + 1}: ${NAVINHA_SECTORS[nextIndex].name}. Segure para subir!`,
	};
}

function spawnEnemy(state: NavinhaState, sector: NavinhaSector, random: () => number): NavinhaEnemy {
	const asteroid = sector.asteroidChance > 0 && random() < sector.asteroidChance;
	return {
		id: state.nextId,
		kind: asteroid ? 'asteroide' : 'drone',
		x: SPAWN_X,
		baseY: 0.16 + random() * 0.68,
		radius: asteroid ? 0.07 : 0.042,
		hp: asteroid ? 2 : 1,
		phase: random() * Math.PI * 2,
		speed: asteroid ? 0.85 : 1,
		amplitude: asteroid ? 0 : sector.droneAmplitude,
		spin: random() * 360,
	};
}

/** Distância entre dois pontos do campo, medida em larguras (y vira largura). */
function fieldDistance(ax: number, ay: number, bx: number, by: number): number {
	return Math.hypot(ax - bx, (ay - by) * NAVINHA_ASPECT);
}

function crash(state: NavinhaState, reason: string): NavinhaState {
	return { ...state, status: 'over', result: 'crash', thrust: false, lastAction: reason };
}

function burst(enemy: NavinhaEnemy, y: number, nextId: number, random: () => number): NavinhaSparkle[] {
	const pieces = enemy.kind === 'asteroide' ? 12 : 8;
	return Array.from({ length: pieces }, (_, index) => ({
		id: nextId + index,
		x: enemy.x,
		y,
		vx: (random() - 0.5) * 0.5,
		vy: (random() - 0.5) * 0.5,
		size: 2 + random() * (enemy.kind === 'asteroide' ? 4 : 3),
		color:
			enemy.kind === 'asteroide'
				? SPARKLE_COLORS[Math.floor(random() * 3)]
				: SPARKLE_COLORS[3 + Math.floor(random() * 3)],
		life: 0.7 + random() * 0.3,
		phase: random() * Math.PI * 2,
	}));
}

export function stepNavinha(state: NavinhaState, dt: number, random: () => number = Math.random): NavinhaState {
	if (state.status !== 'running') return state;
	const sector = currentSector(state);
	const step = Math.min(Math.max(dt, 0), MAX_STEP);

	let invulnSeconds = Math.max(0, state.invulnSeconds - step);
	let lives = state.lives;
	let lastAction = state.lastAction;

	// Física igual à do Ovni: empuxo, gravidade e arrasto.
	const accel = (state.thrust ? -THRUST : 0) + GRAVITY;
	let vy = (state.vy + accel * step) * Math.exp(-DRAG * step);
	vy = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, vy));
	let y = state.y + vy * step;

	if (y < NAVINHA_HALF_H) {
		y = NAVINHA_HALF_H;
		vy = Math.max(vy, 0);
	}

	if (y + NAVINHA_HALF_H >= 1) {
		if (lives === 0) {
			return crash({ ...state, y: 1 - NAVINHA_HALF_H, vy }, 'A nave raspou no chão do setor.');
		}
		lives -= 1;
		invulnSeconds = NAVINHA_INVULN_SECONDS;
		y = 0.5;
		vy = -THRUST_KICK;
		lastAction = 'O chão custou uma vida.';
	}

	// Cenário e inimigos correndo para a esquerda.
	const deltaX = sector.speed * step;
	const distance = state.distance + deltaX;
	let nextId = state.nextId;

	let enemies = state.enemies.map((enemy) => ({
		...enemy,
		x: enemy.x - deltaX * enemy.speed,
		phase: enemy.phase + step * (enemy.kind === 'drone' ? 2.4 : 0.9),
		spin: enemy.spin + step * 24 * enemy.speed,
	}));
	enemies = enemies.filter((enemy) => enemy.x > -0.12);

	let spawnIn = state.spawnIn - step;
	if (spawnIn <= 0) {
		enemies = [...enemies, spawnEnemy({ ...state, nextId }, sector, random)];
		nextId += 1;
		spawnIn += sector.spacing * (0.85 + random() * 0.3);
	}

	// Rajada: sai do bico, na direção em que a nave aponta.
	const aim = navinhaAim(vy);
	let shots = state.shots
		.map((shot) => ({ ...shot, x: shot.x + shot.vx * step, y: shot.y + shot.vy * step }))
		.filter((shot) => shot.x < 1.08 && shot.y > -0.05 && shot.y < 1.05);

	let fireIn = state.fireIn - step;
	while (fireIn <= 0) {
		fireIn += NAVINHA_FIRE_INTERVAL;
		shots.push({
			id: nextId++,
			x: NAVINHA_X + NAVINHA_SHIP_R * 0.9,
			y,
			vx: aim.vx,
			vy: aim.vy,
		});
	}
	// Teto de segurança: o campo nunca desenha uma parede de tiros.
	if (shots.length > 40) shots = shots.slice(-40);

	// Tiro que encosta no inimigo: o asteroide aguenta dois, o drone cai no primeiro.
	const damage = new Map<number, number>();
	const survivingShots: NavinhaShot[] = [];
	for (const shot of shots) {
		const target = enemies.find(
			(enemy) =>
				enemy.hp - (damage.get(enemy.id) ?? 0) > 0 &&
				fieldDistance(shot.x, shot.y, enemy.x, navinhaEnemyY(enemy)) < enemy.radius + SHOT_R
		);
		if (!target) {
			survivingShots.push(shot);
			continue;
		}
		damage.set(target.id, (damage.get(target.id) ?? 0) + 1);
	}

	let destroyed = state.destroyed;
	let score = state.score;
	const sparks: NavinhaSparkle[] = [];
	const alive: NavinhaEnemy[] = [];
	for (const enemy of enemies) {
		const hp = enemy.hp - (damage.get(enemy.id) ?? 0);
		if (hp > 0) {
			alive.push({ ...enemy, hp });
			continue;
		}
		destroyed += 1;
		score += enemy.kind === 'asteroide' ? NAVINHA_ASTEROID_POINTS : NAVINHA_DRONE_POINTS;
		sparks.push(...burst(enemy, navinhaEnemyY(enemy), nextId, random));
		nextId += enemy.kind === 'asteroide' ? 12 : 8;
		if (destroyed < sector.goal) {
			lastAction = `${destroyed} de ${sector.goal} inimigos no setor.`;
		}
	}

	// Inimigo que bate na nave: custa uma vida (e some na batida).
	let hitShip = false;
	const remaining: NavinhaEnemy[] = [];
	for (const enemy of alive) {
		if (
			invulnSeconds <= 0 &&
			fieldDistance(NAVINHA_X, y, enemy.x, navinhaEnemyY(enemy)) < enemy.radius + NAVINHA_SHIP_R
		) {
			hitShip = true;
			continue;
		}
		remaining.push(enemy);
	}

	if (hitShip) {
		if (lives === 0) {
			return crash(
				{
					...state,
					y,
					vy,
					enemies: remaining,
					shots: survivingShots,
					sparkles: sparks,
					nextId,
					lives,
					invulnSeconds,
					destroyed,
					score,
				},
				'Um inimigo derrubou a nave.'
			);
		}
		lives -= 1;
		invulnSeconds = NAVINHA_INVULN_SECONDS;
		lastAction = 'A batida custou uma vida.';
	}

	// Rastro do motor e faíscas das explosões: vivem no cenário, não presos à nave.
	const updatedSparkles: NavinhaSparkle[] = [];
	for (const sparkle of [...state.sparkles, ...sparks]) {
		const life = sparkle.life - step * 1.6;
		if (life <= 0) continue;
		updatedSparkles.push({
			...sparkle,
			x: sparkle.x - deltaX * 0.85 + sparkle.vx * step,
			y: sparkle.y + sparkle.vy * step,
			life,
			phase: sparkle.phase + step * 22,
		});
	}

	const exhaust = state.thrust ? 3 : 1;
	for (let index = 0; index < exhaust; index++) {
		updatedSparkles.push({
			id: nextId++,
			x: NAVINHA_X - NAVINHA_SHIP_R * 0.85 + (random() - 0.5) * 0.02,
			y: y + (random() - 0.5) * NAVINHA_HALF_H,
			vx: -(0.05 + random() * 0.1),
			vy: (random() - 0.5) * 0.05,
			size: 1.8 + random() * 2.6,
			color: state.thrust ? '#7DD3FC' : '#38BDF8',
			life: 0.5 + random() * 0.3,
			phase: random() * Math.PI * 2,
		});
	}

	const advanced: NavinhaState = {
		...state,
		y,
		vy,
		distance,
		enemies: remaining,
		shots: survivingShots,
		sparkles: updatedSparkles.slice(-90),
		nextId,
		fireIn,
		spawnIn,
		destroyed,
		score,
		lives,
		invulnSeconds,
		lastAction,
	};

	if (destroyed >= sector.goal) {
		return {
			...advanced,
			status: 'over',
			result: 'clear',
			thrust: false,
			score: score + NAVINHA_CLEAR_BONUS,
			lastAction: `Setor ${sector.id} limpo! +${NAVINHA_CLEAR_BONUS} pontos.`,
		};
	}

	return { ...advanced, result: null };
}
