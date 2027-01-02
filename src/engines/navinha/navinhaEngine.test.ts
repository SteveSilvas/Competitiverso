import {
	NAVINHA_ASTEROID_POINTS,
	NAVINHA_CLEAR_BONUS,
	NAVINHA_DRONE_POINTS,
	NAVINHA_INVULN_SECONDS,
	NAVINHA_MAX_LIVES,
	NAVINHA_SECTORS,
	NAVINHA_START_LIVES,
	NAVINHA_X,
	NavinhaEnemy,
	NavinhaState,
	createNavinhaState,
	currentSector,
	navinhaAim,
	navinhaEnemyY,
	navinhaFacing,
	navinhaShotAngle,
	nextNavinhaSector,
	setNavinhaThrust,
	startNavinha,
	stepNavinha,
	toggleNavinhaPause,
} from './navinhaEngine';

/** Sorteio determinístico para as simulações: o motor recebe o `random` por parâmetro. */
function seeded(seed = 1): () => number {
	let value = seed;
	return () => {
		value = (value * 1664525 + 1013904223) % 4294967296;
		return value / 4294967296;
	};
}

/** Partida em andamento, nave no meio e sem inimigo nem tiro chegando. */
function flying(overrides: Partial<NavinhaState> = {}): NavinhaState {
	return {
		...createNavinhaState(),
		status: 'running',
		y: 0.5,
		spawnIn: 99,
		fireIn: 99,
		...overrides,
	};
}

const drone = (overrides: Partial<NavinhaEnemy> = {}): NavinhaEnemy => ({
	id: 1,
	kind: 'drone',
	x: 0.6,
	baseY: 0.5,
	radius: 0.042,
	hp: 1,
	phase: 0,
	speed: 1,
	amplitude: 0,
	spin: 0,
	...overrides,
});

const asteroid = (overrides: Partial<NavinhaEnemy> = {}): NavinhaEnemy =>
	drone({ kind: 'asteroide', radius: 0.07, hp: 2, ...overrides });

const shot = (overrides: Partial<NavinhaState['shots'][number]> = {}) => ({
	id: 90,
	x: 0.56,
	y: 0.5,
	vx: 1.35,
	vy: 0,
	...overrides,
});

describe('navinhaEngine', () => {
	describe('createNavinhaState', () => {
		it('começa parada, com três vidas e o setor 1', () => {
			const state = createNavinhaState();

			expect(state.status).toBe('idle');
			expect(state.sectorIndex).toBe(0);
			expect(state.lives).toBe(NAVINHA_START_LIVES);
			expect(state.enemies).toEqual([]);
			expect(state.shots).toEqual([]);
			expect(state.destroyed).toBe(0);
			expect(state.score).toBe(0);
			expect(state.result).toBeNull();
			expect(currentSector(state)).toBe(NAVINHA_SECTORS[0]);
		});
	});

	describe('controles iguais aos do Ovni', () => {
		it('o toque tira a nave do repouso e sobe', () => {
			let state = setNavinhaThrust(createNavinhaState(), true);
			expect(state.status).toBe('running');
			expect(state.thrust).toBe(true);

			const before = state.y;
			for (let index = 0; index < 10; index++) {
				state = stepNavinha(state, 0.05, seeded(index));
			}

			expect(state.y).toBeLessThan(before);
			expect(state.vy).toBeLessThan(0);
		});

		it('soltar o dedo devolve a nave à gravidade', () => {
			let state = setNavinhaThrust(flying({ y: 0.5 }), false);
			state = { ...state, vy: 0 };
			const before = state.y;

			for (let index = 0; index < 10; index++) {
				state = stepNavinha(state, 0.05, seeded(index));
			}

			expect(state.y).toBeGreaterThan(before);
			expect(state.vy).toBeGreaterThan(0);
		});

		it('pausar congela a partida e retomar devolve o voo', () => {
			const running = flying();
			const paused = toggleNavinhaPause(running);

			expect(paused.status).toBe('paused');
			expect(paused.thrust).toBe(false);
			expect(stepNavinha(paused, 0.05)).toBe(paused);
			expect(toggleNavinhaPause(paused).status).toBe('running');
		});

		it('partida encerrada não aceita mais empuxo', () => {
			const over = { ...flying(), status: 'over' as const };

			expect(setNavinhaThrust(over, true)).toBe(over);
		});
	});

	describe('rajada', () => {
		it('atira sozinha, para a direita, a partir do bico', () => {
			let state = startNavinha(flying({ fireIn: 0, y: 0.5 }));

			state = stepNavinha(state, 0.05, seeded(1));

			expect(state.shots.length).toBeGreaterThan(0);
			const [first] = state.shots;
			expect(first.vx).toBeGreaterThan(0);
			expect(first.x).toBeGreaterThan(NAVINHA_X);
			expect(Math.abs(first.y - state.y)).toBeLessThan(0.001);
		});

		it('sobe o tiro quando a nave está subindo e abaixa quando ela cai', () => {
			expect(navinhaAim(-0.5).vy).toBeLessThan(0);
			expect(navinhaAim(0.5).vy).toBeGreaterThan(0);
			expect(navinhaAim(0).vy).toBeCloseTo(0);
			expect(navinhaFacing(-0.5)).toBeLessThan(0);
			expect(navinhaFacing(0.5)).toBeGreaterThan(0);
			expect(navinhaShotAngle({ id: 1, x: 0, y: 0, vx: 1, vy: 0 })).toBeCloseTo(0);
		});

		it('o tiro que sai do campo some', () => {
			const state = flying({ shots: [shot({ x: 1.06 })] });
			const next = stepNavinha(state, 0.05, seeded(1));

			expect(next.shots).toEqual([]);
		});
	});

	describe('inimigos', () => {
		it('um tiro derruba o drone e vale os pontos dele', () => {
			const state = flying({ enemies: [drone()], shots: [shot()] });
			const next = stepNavinha(state, 0.05, seeded(3));

			expect(next.enemies).toEqual([]);
			expect(next.destroyed).toBe(1);
			expect(next.score).toBe(NAVINHA_DRONE_POINTS);
		});

		it('o asteroide aguenta o primeiro tiro e cai no segundo', () => {
			const first = stepNavinha(
				flying({ enemies: [asteroid()], shots: [shot()] }),
				0.05,
				seeded(5)
			);

			expect(first.enemies).toHaveLength(1);
			expect(first.enemies[0].hp).toBe(1);
			expect(first.destroyed).toBe(0);
			expect(first.score).toBe(0);

			const second = stepNavinha(
				{ ...first, shots: [shot({ x: first.enemies[0].x - 0.03 })] },
				0.05,
				seeded(6)
			);

			expect(second.enemies).toEqual([]);
			expect(second.destroyed).toBe(1);
			expect(second.score).toBe(NAVINHA_ASTEROID_POINTS);
		});

		it('inimigo que encosta na nave custa uma vida e some', () => {
			const state = flying({ enemies: [drone({ x: NAVINHA_X, baseY: 0.5 })] });
			const next = stepNavinha(state, 0.05, seeded(7));

			expect(next.lives).toBe(NAVINHA_START_LIVES - 1);
			expect(next.enemies).toEqual([]);
			expect(next.invulnSeconds).toBeCloseTo(NAVINHA_INVULN_SECONDS);
			expect(next.status).toBe('running');
		});

		it('a invulnerabilidade perdoa a batida seguinte', () => {
			const state = flying({
				enemies: [drone({ x: NAVINHA_X, baseY: 0.5 })],
				invulnSeconds: 1,
			});
			const next = stepNavinha(state, 0.05, seeded(8));

			expect(next.lives).toBe(NAVINHA_START_LIVES);
			expect(next.enemies).toHaveLength(1);
			expect(next.status).toBe('running');
		});

		it('sem vidas, a batida encerra a partida', () => {
			const state = flying({ enemies: [drone({ x: NAVINHA_X, baseY: 0.5 })], lives: 0 });
			const next = stepNavinha(state, 0.05, seeded(9));

			expect(next.status).toBe('over');
			expect(next.result).toBe('crash');
			expect(next.lastAction).toBe('Um inimigo derrubou a nave.');
		});

		it('o drone ondula em volta da base, o asteroide não', () => {
			expect(navinhaEnemyY(drone({ phase: Math.PI / 2, amplitude: 0.06, baseY: 0.4 }))).toBeCloseTo(0.46);
			expect(navinhaEnemyY(asteroid({ phase: Math.PI / 2, baseY: 0.4 }))).toBeCloseTo(0.4);
		});
	});

	describe('chão e fim de partida', () => {
		it('o chão custa uma vida e devolve a nave ao meio do campo', () => {
			const state = flying({ y: 0.99, vy: 0.5 });
			const next = stepNavinha(state, 0.05, seeded(11));

			expect(next.lives).toBe(NAVINHA_START_LIVES - 1);
			expect(next.y).toBe(0.5);
			expect(next.invulnSeconds).toBeCloseTo(NAVINHA_INVULN_SECONDS);
		});

		it('sem vidas, raspar no chão encerra a partida', () => {
			const next = stepNavinha(flying({ y: 0.99, vy: 0.5, lives: 0 }), 0.05, seeded(12));

			expect(next.status).toBe('over');
			expect(next.result).toBe('crash');
			expect(next.lastAction).toBe('A nave raspou no chão do setor.');
		});

		it('o teto só encosta: a nave não quebra nele', () => {
			const next = stepNavinha(flying({ y: 0.01, vy: -0.5 }), 0.05, seeded(13));

			expect(next.status).toBe('running');
			expect(next.vy).toBeGreaterThanOrEqual(0);
		});

		it('destruir o último inimigo do setor fecha a partida em vitória', () => {
			const goal = NAVINHA_SECTORS[0].goal;
			const state = flying({
				destroyed: goal - 1,
				enemies: [drone()],
				shots: [shot()],
			});
			const next = stepNavinha(state, 0.05, seeded(14));

			expect(next.status).toBe('over');
			expect(next.result).toBe('clear');
			expect(next.destroyed).toBe(goal);
			expect(next.score).toBe(NAVINHA_DRONE_POINTS + NAVINHA_CLEAR_BONUS);
			expect(next.lastAction).toContain('limpo');
		});

		it('o setor seguinte leva a pontuação e as vidas, sem repetir inimigos', () => {
			const next = nextNavinhaSector(
				flying({ score: 320, lives: 2, destroyed: 10, enemies: [drone()], shots: [shot()] })
			);

			expect(next.sectorIndex).toBe(1);
			expect(next.status).toBe('idle');
			expect(next.score).toBe(320);
			expect(next.lives).toBe(2);
			expect(next.destroyed).toBe(0);
			expect(next.enemies).toEqual([]);
			expect(next.shots).toEqual([]);
		});

		it('as vidas nunca passam do teto ao trocar de setor', () => {
			const next = nextNavinhaSector(flying({ lives: 9 }));

			expect(next.lives).toBe(NAVINHA_MAX_LIVES);
		});
	});

	describe('simulação', () => {
		it('sem empuxo, a partida termina e o estado nunca sai do campo', () => {
			const random = seeded(21);
			let state = startNavinha(createNavinhaState());
			let fired = 0;

			for (let index = 0; index < 4000 && state.status === 'running'; index++) {
				state = stepNavinha(state, 0.033, random);

				expect(Number.isFinite(state.y)).toBe(true);
				expect(state.y).toBeGreaterThanOrEqual(0);
				expect(state.y).toBeLessThanOrEqual(1);
				expect(state.score).toBeGreaterThanOrEqual(0);
				expect(state.shots.length).toBeLessThanOrEqual(40);
				expect(state.sparkles.length).toBeLessThanOrEqual(90);
				expect(state.enemies.every((enemy) => Number.isFinite(navinhaEnemyY(enemy)))).toBe(true);
				fired = Math.max(fired, state.shots.length);
			}

			expect(state.status).toBe('over');
			expect(state.result).toBe('crash');
			expect(state.lives).toBe(0);
			expect(fired).toBeGreaterThan(0);
		});

		it('voando baixo e atirando, o setor avança sem travar', () => {
			const random = seeded(33);
			let state = startNavinha(createNavinhaState());
			let best = 0;

			for (let index = 0; index < 3000 && state.status === 'running'; index++) {
				// Piloto simples: segura quando está baixo, solta quando está alto.
				state = setNavinhaThrust(state, state.y > 0.55);
				state = stepNavinha(state, 0.033, random);
				best = Math.max(best, state.destroyed);
			}

			expect(best).toBeGreaterThan(0);
			expect(Number.isFinite(state.score)).toBe(true);
			expect(state.destroyed).toBeLessThanOrEqual(NAVINHA_SECTORS[0].goal);
		});
	});
});
