import {
	CAIXAS_COLS,
	CAIXAS_LINE_POINTS,
	CAIXAS_ROWS,
	CaixasState,
	boxBlocked,
	createCaixasState,
	emptyCaixasBoard,
	fallMs,
	freeColumns,
	landingRow,
	levelFor,
	moveBuilder,
	moveBuilderTo,
	startCaixas,
	stepCaixas,
	toggleCaixasPause,
	toggleGrab,
} from './caixasEngine';

/** Gerador determinístico: o mesmo seed devolve sempre a mesma sequência. */
function seeded(seed: number): () => number {
	let value = seed;
	return () => {
		value = (value * 1664525 + 1013904223) % 4294967296;
		return value / 4294967296;
	};
}

/** Estado já rodando, com a caixa onde o teste precisa. */
function running(overrides: Partial<CaixasState> = {}): CaixasState {
	return {
		...createCaixasState(),
		status: 'running',
		box: { row: 0, col: 3 },
		...overrides,
	};
}

/** Tabuleiro com as `count` linhas de baixo cheias, menos a coluna `gap`. */
function boardWithGap(count: number, gap: number): number[][] {
	const board = emptyCaixasBoard();
	for (let row = CAIXAS_ROWS - count; row < CAIXAS_ROWS; row += 1) {
		for (let col = 0; col < CAIXAS_COLS; col += 1) {
			if (col !== gap) board[row][col] = 1;
		}
	}
	return board;
}

/** Roda o relógio até a caixa encaixar (ou até 60 passos, o que vier antes). */
function dropUntilLocked(state: CaixasState, random = seeded(7)): CaixasState {
	let next = state;
	for (let step = 0; step < 60; step += 1) {
		next = stepCaixas(next, fallMs(next.level), random);
		if (next.status !== 'running' || next.box?.row === 0) return next;
	}
	return next;
}

describe('caixasEngine', () => {
	it('começa parado, com o construtor no meio e sem caixa', () => {
		const state = createCaixasState();
		expect(state.status).toBe('idle');
		expect(state.box).toBeNull();
		expect(state.builder).toBe(Math.floor(CAIXAS_COLS / 2));
		expect(state.board.every((row) => row.every((cell) => cell === 0))).toBe(true);
	});

	it('o Jogar solta a primeira caixa numa coluna livre', () => {
		const state = startCaixas(createCaixasState(), seeded(3));
		expect(state.status).toBe('running');
		expect(state.box).toEqual({ row: 0, col: expect.any(Number) });
		expect(freeColumns(state.board)).toContain(state.box?.col);
	});

	it('a caixa desce uma casa por intervalo, e não antes', () => {
		const state = running();
		const interval = fallMs(state.level);

		const before = stepCaixas(state, interval - 10);
		expect(before.box?.row).toBe(0);

		const after = stepCaixas(state, interval + 10);
		expect(after.box?.row).toBe(1);
	});

	it('no chão a caixa encaixa, pontua e a próxima entra no topo', () => {
		const state = running({ box: { row: CAIXAS_ROWS - 1, col: 2 } });
		const locked = stepCaixas(state, fallMs(state.level), seeded(5));

		expect(locked.board[CAIXAS_ROWS - 1][2]).toBe(1);
		expect(locked.score).toBe(1);
		expect(locked.box).toEqual({ row: 0, col: expect.any(Number) });
		expect(locked.grabbed).toBe(false);
	});

	it('a caixa para em cima da pilha em vez de atravessar', () => {
		const board = emptyCaixasBoard();
		board[CAIXAS_ROWS - 1][4] = 1;
		const state = running({ board, box: { row: 0, col: 4 } });

		const locked = dropUntilLocked(state, seeded(9));
		expect(locked.board[CAIXAS_ROWS - 2][4]).toBe(1);
		expect(locked.board[CAIXAS_ROWS - 1][4]).toBe(1);
	});

	it('linha completa some, pontua e desce o que estava acima', () => {
		const board = boardWithGap(1, 5);
		const state = running({ board, box: { row: CAIXAS_ROWS - 1, col: 5 } });

		const locked = stepCaixas(state, fallMs(state.level), seeded(11));

		expect(locked.lines).toBe(1);
		expect(locked.score).toBe(1 + CAIXAS_LINE_POINTS);
		expect(locked.board[CAIXAS_ROWS - 1].every((cell) => cell === 0)).toBe(true);
	});

	it('o construtor anda uma coluna por passo e para nas beiradas', () => {
		const state = running({ builder: 0 });
		expect(moveBuilder(state, -1).builder).toBe(0);

		const right = moveBuilder(state, 3);
		expect(right.builder).toBe(3);

		const edge = moveBuilder(running({ builder: CAIXAS_COLS - 1 }), 1);
		expect(edge.builder).toBe(CAIXAS_COLS - 1);
	});

	it('o toque na tela leva o construtor na direção da coluna pedida', () => {
		const state = running({ builder: 2 });
		expect(moveBuilderTo(state, 5).builder).toBe(3);
		expect(moveBuilderTo(state, 0).builder).toBe(1);
		expect(moveBuilderTo(state, 99).builder).toBe(3);
		expect(moveBuilderTo(state, 2).builder).toBe(2);
	});

	it('só pega a caixa que está na coluna do construtor', () => {
		const longe = toggleGrab(running({ builder: 1, box: { row: 2, col: 5 } }));
		expect(longe.grabbed).toBe(false);

		const perto = toggleGrab(running({ builder: 5, box: { row: 2, col: 5 } }));
		expect(perto.grabbed).toBe(true);

		expect(toggleGrab(perto).grabbed).toBe(false);
	});

	it('com a caixa na mão, o construtor a arrasta na horizontal', () => {
		const grabbed = toggleGrab(running({ builder: 3, box: { row: 4, col: 3 } }));
		const dragged = moveBuilder(grabbed, 2);

		expect(dragged.builder).toBe(5);
		expect(dragged.box).toEqual({ row: 4, col: 5 });
	});

	it('o arrasto para no obstáculo e a caixa não muda de linha', () => {
		const board = emptyCaixasBoard();
		board[4][5] = 1;
		const grabbed = toggleGrab(running({ board, builder: 3, box: { row: 4, col: 3 } }));

		// A coluna 4 está livre: anda um passo e trava antes da coluna 5.
		const partial = moveBuilder(grabbed, 2);
		expect(partial.builder).toBe(4);
		expect(partial.box).toEqual({ row: 4, col: 4 });

		// Obstáculo colado: o construtor não sai do lugar.
		const stuck = moveBuilder(partial, 1);
		expect(stuck.builder).toBe(4);
		expect(stuck.box).toEqual({ row: 4, col: 4 });
	});

	it('a caixa arrastada continua caindo', () => {
		const grabbed = toggleGrab(running({ builder: 3, box: { row: 0, col: 3 } }));
		const fallen = stepCaixas(grabbed, fallMs(grabbed.level), seeded(13));

		expect(fallen.box?.row).toBe(1);
		expect(fallen.grabbed).toBe(true);
	});

	it('ao encaixar, a caixa sai da mão', () => {
		const grabbed = toggleGrab(running({ builder: 3, box: { row: CAIXAS_ROWS - 1, col: 3 } }));
		const locked = stepCaixas(grabbed, fallMs(grabbed.level), seeded(17));

		expect(locked.grabbed).toBe(false);
		expect(locked.board[CAIXAS_ROWS - 1][3]).toBe(1);
	});

	it('a sombra aponta a linha onde a caixa vai parar', () => {
		const board = emptyCaixasBoard();
		board[CAIXAS_ROWS - 1][2] = 1;
		board[CAIXAS_ROWS - 2][2] = 1;

		const state = running({ board, box: { row: 0, col: 2 } });
		expect(landingRow(state)).toBe(CAIXAS_ROWS - 3);
		expect(landingRow(running({ box: null }))).toBeNull();
	});

	it('a partida acaba quando a pilha chega no teto', () => {
		// Topo ocupado da coluna 2 para a direita e a coluna 1 travada embaixo:
		// a caixa encaixa na primeira linha sem completá-la.
		const board = emptyCaixasBoard();
		for (let col = 2; col < CAIXAS_COLS; col += 1) board[0][col] = 1;
		board[1][1] = 1;

		const state = running({ board, box: { row: 0, col: 1 } });
		const locked = stepCaixas(state, fallMs(state.level), seeded(19));

		expect(locked.status).toBe('over');
		expect(locked.lastAction).toBe('A pilha chegou no teto.');
		expect(locked.box).toBeNull();
	});

	it('o nível sobe a cada cinco linhas e a queda acelera', () => {
		expect(levelFor(0)).toBe(1);
		expect(levelFor(4)).toBe(1);
		expect(levelFor(5)).toBe(2);
		expect(fallMs(2)).toBeLessThan(fallMs(1));
		expect(fallMs(50)).toBe(140);
	});

	it('pausa congela o relógio e continuar retoma', () => {
		const paused = toggleCaixasPause(running());
		expect(paused.status).toBe('paused');
		expect(stepCaixas(paused, 10_000)).toBe(paused);

		const resumed = toggleCaixasPause(paused);
		expect(resumed.status).toBe('running');
		expect(stepCaixas(resumed, fallMs(resumed.level)).box?.row).toBe(1);
	});

	it('caixa acima do teto não bloqueia, chão e parede bloqueiam', () => {
		const board = emptyCaixasBoard();
		expect(boxBlocked(board, -1, 3)).toBe(false);
		expect(boxBlocked(board, CAIXAS_ROWS, 3)).toBe(true);
		expect(boxBlocked(board, 0, -1)).toBe(true);
		expect(boxBlocked(board, 0, CAIXAS_COLS)).toBe(true);
	});

	it('o relógio longo não atravessa a pilha de uma vez', () => {
		const state = running({ box: { row: 0, col: 1 } });
		const fast = stepCaixas(state, 60_000, seeded(23));

		expect(fast.board[CAIXAS_ROWS - 1][1]).toBe(1);
	});
});
