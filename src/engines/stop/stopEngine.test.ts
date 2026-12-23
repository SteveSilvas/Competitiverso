import {
	STOP_CATEGORIES,
	STOP_CATEGORIES_PER_ROUND,
	STOP_LETTERS,
	STOP_REPEATED_POINTS,
	STOP_ROUNDS,
	STOP_TURN_MS,
	STOP_UNIQUE_POINTS,
	StopState,
	beginStopTurn,
	createStopState,
	drawStopCategories,
	drawStopLetter,
	isStopAnswerValid,
	nextStopRound,
	normalizeStopAnswer,
	pressStop,
	revealStopRound,
	setStopAnswer,
	startStopMatch,
	stopRanking,
	stopRoundPoints,
	stopWinner,
	tickStop,
} from './stopEngine';

function seeded(seed: number): () => number {
	let value = seed;
	return () => {
		value = (value * 1664525 + 1013904223) % 4294967296;
		return value / 4294967296;
	};
}

function playing(playerCount = 2): StopState {
	return startStopMatch(createStopState(playerCount), seeded(11));
}

/** Preenche as cinco categorias do jogador da vez. */
function answer(state: StopState, values: string[]): StopState {
	return state.categories.reduce((current, category, index) => setStopAnswer(current, category, values[index] ?? ''), state);
}

describe('sorteio', () => {
	it('sorteia letras do alfabeto sem K, W e Y', () => {
		const random = seeded(4);
		for (let index = 0; index < 40; index += 1) {
			const letter = drawStopLetter('', random);
			expect(STOP_LETTERS).toContain(letter);
		}
		expect(STOP_LETTERS).not.toContain('K');
		expect(STOP_LETTERS).not.toContain('W');
		expect(STOP_LETTERS).not.toContain('Y');
	});

	it('não repete a letra da rodada anterior', () => {
		const random = seeded(9);
		for (let index = 0; index < 20; index += 1) {
			const first = drawStopLetter('', random);
			expect(drawStopLetter(first, random)).not.toBe(first);
		}
	});

	it('sorteia cinco categorias distintas', () => {
		const categories = drawStopCategories(seeded(6));

		expect(categories).toHaveLength(STOP_CATEGORIES_PER_ROUND);
		expect(new Set(categories).size).toBe(STOP_CATEGORIES_PER_ROUND);
		for (const category of categories) expect(STOP_CATEGORIES).toContain(category);
	});
});

describe('createStopState', () => {
	it('começa parado com os jogadores zerados', () => {
		const state = createStopState(3);

		expect(state.status).toBe('idle');
		expect(state.players.map((player) => player.name)).toEqual(['Jogador 1', 'Jogador 2', 'Jogador 3']);
		expect(state.players.every((player) => player.total === 0)).toBe(true);
		expect(state.remainingMs).toBe(STOP_TURN_MS);
	});

	it('no modo solo o único jogador é você', () => {
		expect(createStopState(1).players.map((player) => player.name)).toEqual(['Você']);
	});
});

describe('normalizeStopAnswer', () => {
	it('tira acento, caixa e pontuação', () => {
		expect(normalizeStopAnswer('  Açaí! ')).toBe('acai');
		expect(normalizeStopAnswer('São Paulo')).toBe('sao paulo');
	});

	it('só vale a resposta que começa com a letra da rodada', () => {
		expect(isStopAnswerValid('Abacaxi', 'A')).toBe(true);
		expect(isStopAnswerValid('açaí', 'A')).toBe(true);
		expect(isStopAnswerValid('Banana', 'A')).toBe(false);
		expect(isStopAnswerValid('   ', 'A')).toBe(false);
	});
});

describe('turnos', () => {
	it('guarda a resposta do jogador da vez e ignora categoria que não existe', () => {
		let state = playing(2);
		const [first] = state.categories;

		state = setStopAnswer(state, first, 'Abacaxi');
		state = setStopAnswer(state, 'Planeta', 'Marte');

		expect(state.players[0].answers[first]).toBe('Abacaxi');
		expect(state.players[1].answers[first]).toBeUndefined();
		expect(Object.keys(state.players[0].answers)).toHaveLength(1);
	});

	it('passa o aparelho para o próximo jogador e só então revela', () => {
		let state = playing(2);

		state = pressStop(state);
		expect(state.status).toBe('handoff');
		expect(state.turn).toBe(1);
		expect(state.lastAction).toContain('Jogador 2');
		expect(state.remainingMs).toBe(STOP_TURN_MS);

		state = beginStopTurn(state);
		expect(state.status).toBe('playing');

		state = pressStop(state);
		expect(state.status).toBe('reveal');
	});

	it('com um jogador só o Stop revela na hora', () => {
		const state = pressStop(playing(1));
		expect(state.status).toBe('reveal');
	});

	it('o tempo esgotado encerra o turno', () => {
		let state = playing(2);
		state = tickStop(state, STOP_TURN_MS - 1);
		expect(state.status).toBe('playing');
		expect(state.remainingMs).toBe(1);

		state = tickStop(state, 1);
		expect(state.status).toBe('handoff');
		expect(state.turn).toBe(1);
		expect(state.lastAction).toContain('acabou');
	});

	it('a resposta do jogador anterior não vaza para o próximo turno', () => {
		let state = playing(2);
		const [first] = state.categories;
		state = answer(state, ['Abacaxi', 'Ave', 'Anel', 'Abacate', 'Anil']);
		state = pressStop(state);
		state = setStopAnswer(beginStopTurn(state), first, 'Amora');

		expect(state.players[0].answers[first]).toBe('Abacaxi');
		expect(state.players[1].answers[first]).toBe('Amora');
	});
});

describe('pontuação', () => {
	it('resposta única vale 10 e repetida vale 5', () => {
		let state = playing(2);
		const [first, second] = state.categories;

		// Rodada de teste: as duas respostas começam com a letra sorteada.
		const letter = state.letter;
		state = answer(state, [`${letter}abacaxi`, `${letter}ve`, `${letter}nel`, `${letter}bacate`, `${letter}nil`]);
		state = pressStop(state);
		state = answer(beginStopTurn(state), [`${letter}abacaxi`, `${letter}ro`, `${letter}nimal`, `${letter}zeitona`, `${letter}zul`]);

		const points = stopRoundPoints(state.players, state.categories, letter);

		expect(points[0][first]).toBe(STOP_REPEATED_POINTS);
		expect(points[0][second]).toBe(STOP_UNIQUE_POINTS);
		expect(points[1][first]).toBe(STOP_REPEATED_POINTS);
		expect(points[1][second]).toBe(STOP_UNIQUE_POINTS);
	});

	it('categoria vazia ou fora da letra não pontua', () => {
		let state = playing(1);
		const letter = state.letter;
		const other = letter === 'A' ? 'B' : 'A';
		state = answer(state, [`${other}zebra`, '', `${other}anana`, '  ', `${letter}bacaxi`]);

		const points = stopRoundPoints(state.players, state.categories, state.letter);
		const values = Object.values(points[0]);

		// Só a resposta que começa com a letra sorteada pontua.
		expect(values.filter((value) => value > 0)).toHaveLength(1);
		expect(values.filter((value) => value === 0)).toHaveLength(4);
	});

	it('revelar soma os pontos no total', () => {
		let state = playing(1);
		const letter = state.letter;
		state = answer(state, Array.from({ length: 5 }, (_, index) => `${letter}ebra${index}`));
		state = revealStopRound(state);

		expect(state.status).toBe('reveal');
		expect(Object.values(state.players[0].roundPoints)).toEqual(Array.from({ length: 5 }, () => STOP_UNIQUE_POINTS));
		expect(state.players[0].total).toBe(5 * STOP_UNIQUE_POINTS);
	});
});

describe('rodadas', () => {
	it('avança de rodada zerando as respostas e mantendo o total', () => {
		let state = revealStopRound(playing(1));
		const total = state.players[0].total;

		state = nextStopRound(state, seeded(2));

		expect(state.status).toBe('playing');
		expect(state.round).toBe(2);
		expect(state.players[0].total).toBe(total);
		expect(state.players[0].answers).toEqual({});
		expect(state.turn).toBe(0);
		expect(state.remainingMs).toBe(STOP_TURN_MS);
	});

	it('termina depois da última rodada', () => {
		let state = playing(1);
		for (let round = 1; round < STOP_ROUNDS; round += 1) {
			state = nextStopRound(revealStopRound(state), seeded(round));
		}
		expect(state.round).toBe(STOP_ROUNDS);

		state = nextStopRound(revealStopRound(state), seeded(99));
		expect(state.status).toBe('over');
	});
});

describe('resultado', () => {
	it('ordena pelo placar e aponta o vencedor', () => {
		let state = playing(2);
		state = {
			...state,
			players: [
				{ ...state.players[0], total: 30 },
				{ ...state.players[1], total: 50 },
			],
		};

		expect(stopRanking(state).map((player) => player.id)).toEqual([1, 0]);
		expect(stopWinner(state)).toBe(1);
	});

	it('empate não tem vencedor', () => {
		const state = playing(2);
		const tied: StopState = {
			...state,
			players: [
				{ ...state.players[0], total: 40 },
				{ ...state.players[1], total: 40 },
			],
		};

		expect(stopWinner(tied)).toBeNull();
	});
});
