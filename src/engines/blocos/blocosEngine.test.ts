import { LINE_CLEAR_MS } from '@/constants/lineClear';
import {
	BLOCOS_COLS,
	BLOCOS_KINDS,
	BLOCOS_ROWS,
	BlocosState,
	LINES_PER_LEVEL,
	LINE_POINTS,
	cellsOf,
	collides,
	createBlocosState,
	emptyBoard,
	ghostPiece,
	gravityMs,
	hardDropBlocos,
	levelFor,
	matrixOf,
	moveBlocos,
	rotateBlocos,
	softDropBlocos,
	startBlocos,
	stepBlocos,
	toggleBlocosPause,
} from './blocosEngine';

/** Gerador determinístico: o mesmo seed devolve sempre a mesma sequência. */
function seeded(seed: number): () => number {
	let value = seed;
	return () => {
		value = (value * 1664525 + 1013904223) % 4294967296;
		return value / 4294967296;
	};
}

/** Estado já rodando, com a peça que o teste precisa. */
function running(overrides: Partial<BlocosState> = {}): BlocosState {
	return {
		...createBlocosState(seeded(1)),
		status: 'running',
		piece: { kind: 'O', rotation: 0, row: 0, col: 4 },
		...overrides,
	};
}

/** Tabuleiro com as `count` linhas de baixo cheias, menos a coluna 0. */
function boardWithGapAtBottom(count: number): number[][] {
	const board = emptyBoard();
	for (let row = BLOCOS_ROWS - count; row < BLOCOS_ROWS; row += 1) {
		for (let col = 1; col < BLOCOS_COLS; col += 1) board[row][col] = 1;
	}
	return board;
}

describe('peças', () => {
	it('tem quatro células em todas as rotações', () => {
		for (const kind of BLOCOS_KINDS) {
			for (let rotation = 0; rotation < 4; rotation += 1) {
				expect(cellsOf({ kind, rotation, row: 0, col: 0 })).toHaveLength(4);
			}
		}
	});

	it('volta à forma original depois de quatro giros', () => {
		for (const kind of BLOCOS_KINDS) {
			expect(matrixOf({ kind, rotation: 4, row: 0, col: 0 })).toEqual(matrixOf({ kind, rotation: 0, row: 0, col: 0 }));
		}
		// I, O, S e Z são simétricos: girar 180° não muda o desenho deles.
		for (const kind of ['T', 'J', 'L'] as const) {
			expect(matrixOf({ kind, rotation: 2, row: 0, col: 0 })).not.toEqual(
				matrixOf({ kind, rotation: 0, row: 0, col: 0 })
			);
		}
	});
});

describe('createBlocosState', () => {
	it('começa parado, com o poço vazio e uma prévia da próxima peça', () => {
		const state = createBlocosState(seeded(7));

		expect(state.status).toBe('idle');
		expect(state.piece).toBeNull();
		expect(state.board).toHaveLength(BLOCOS_ROWS);
		expect(state.board.every((row) => row.length === BLOCOS_COLS)).toBe(true);
		expect(state.board.every((row) => row.every((cell) => cell === 0))).toBe(true);
		expect(BLOCOS_KINDS).toContain(state.next);
		expect(state.score).toBe(0);
		expect(state.level).toBe(1);
	});

	it('sorteia as sete peças antes de repetir qualquer uma', () => {
		let state = startBlocos(createBlocosState(seeded(3)), seeded(3));
		const drawn: string[] = [];

		for (let piece = 0; piece < 7; piece += 1) {
			expect(state.piece).not.toBeNull();
			drawn.push(state.piece!.kind);
			state = hardDropBlocos(state, seeded(3));
		}

		expect(new Set(drawn).size).toBe(7);
	});
});

describe('movimento', () => {
	it('para na parede esquerda e na direita', () => {
		let state = running({ piece: { kind: 'O', rotation: 0, row: 0, col: 0 } });
		for (let step = 0; step < 5; step += 1) state = moveBlocos(state, -1);
		expect(state.piece!.col).toBe(0);

		state = moveBlocos(state, 99);
		expect(state.piece!.col).toBe(BLOCOS_COLS - 2);
	});

	it('não anda com a partida parada', () => {
		const state = running({ status: 'paused' });
		expect(moveBlocos(state, 1)).toBe(state);
		expect(softDropBlocos(state)).toBe(state);
		expect(hardDropBlocos(state)).toBe(state);
	});

	it('desliza para o lado quando gira encostada na parede', () => {
		// T deitado de lado (3 linhas x 2 colunas) na última coluna: ao girar para
		// a forma de 3 colunas de largura, só cabe deslocando uma casa à esquerda.
		const state = running({ piece: { kind: 'T', rotation: 1, row: 0, col: BLOCOS_COLS - 2 } });
		const rotated = rotateBlocos(state);

		expect(rotated.piece!.rotation).toBe(2);
		expect(rotated.piece!.col).toBe(BLOCOS_COLS - 3);
		expect(collides(rotated.board, rotated.piece!)).toBe(false);
	});
});

describe('quedas', () => {
	it('a queda suave rende um ponto por linha', () => {
		const state = running();
		const dropped = softDropBlocos(state);

		expect(dropped.piece!.row).toBe(1);
		expect(dropped.score).toBe(1);
	});

	it('a queda instantânea pontua por linha e encaixa a peça', () => {
		const state = running();
		const dropped = hardDropBlocos(state);

		// O (2x2) do topo até o fundo: 18 linhas, 36 pontos.
		expect(dropped.score).toBe(18 * 2);
		expect(dropped.board[BLOCOS_ROWS - 1][4]).not.toBe(0);
		expect(dropped.piece).not.toBeNull();
		expect(dropped.piece!.row).toBe(0);
	});

	it('encaixa no fundo do poço sem atravessar', () => {
		const state = running({ piece: { kind: 'O', rotation: 0, row: BLOCOS_ROWS - 2, col: 4 } });
		const dropped = softDropBlocos(state);

		expect(dropped.board[BLOCOS_ROWS - 1][5]).not.toBe(0);
		expect(dropped.piece!.row).toBe(0);
	});

	it('a peça fantasma mostra onde a peça vai cair', () => {
		const state = running();
		const ghost = ghostPiece(state)!;

		expect(ghost.row).toBe(BLOCOS_ROWS - 2);
		expect(collides(state.board, ghost)).toBe(false);
		expect(collides(state.board, { ...ghost, row: ghost.row + 1 })).toBe(true);
	});
});

describe('linhas, pontos e nível', () => {
	it('limpa uma linha e soma o valor do nível', () => {
		const state = running({
			board: boardWithGapAtBottom(1),
			// O na coluna 0 fecha a linha de baixo.
			piece: { kind: 'O', rotation: 0, row: BLOCOS_ROWS - 2, col: 0 },
			level: 1,
		});
		const dropped = hardDropBlocos(state);

		expect(dropped.lines).toBe(1);
		expect(dropped.score).toBe(LINE_POINTS[1]);
		// A linha cheia sai e a metade de cima da peça (linha 18) desce para o fundo.
		expect(dropped.board[BLOCOS_ROWS - 1][1]).toBe(2);
		expect(dropped.board[BLOCOS_ROWS - 1][2]).toBe(0);
	});

	it('guarda o quadro do encaixe com a linha ainda no lugar para a animação', () => {
		const state = running({
			board: boardWithGapAtBottom(1),
			piece: { kind: 'O', rotation: 0, row: BLOCOS_ROWS - 2, col: 0 },
		});
		const dropped = hardDropBlocos(state);

		expect(dropped.cleared).not.toBeNull();
		expect(dropped.cleared?.rows).toEqual([BLOCOS_ROWS - 1]);
		// No quadro guardado a linha cheia continua inteira; no de verdade ela já saiu.
		expect(dropped.cleared?.board[BLOCOS_ROWS - 1].every((cell) => cell !== 0)).toBe(true);
		expect(dropped.board[BLOCOS_ROWS - 1][1]).toBe(2);
		expect(dropped.clearTimer).toBe(LINE_CLEAR_MS);
	});

	it('fica parado enquanto a linha sai e volta a cair depois do corte', () => {
		const state = running({
			board: boardWithGapAtBottom(1),
			piece: { kind: 'O', rotation: 0, row: BLOCOS_ROWS - 2, col: 0 },
		});
		const dropped = hardDropBlocos(state);

		// Meio do corte: nada anda, nem a peça nova que já nasceu.
		const middle = stepBlocos(dropped, LINE_CLEAR_MS / 2);
		expect(middle.cleared).not.toBeNull();
		expect(middle.piece).toEqual(dropped.piece);
		expect(middle.dropTimer).toBe(dropped.dropTimer);

		// Fim do corte: a linha sai do estado e o relógio volta a correr.
		const done = stepBlocos(middle, LINE_CLEAR_MS);
		expect(done.cleared).toBeNull();
		expect(done.clearTimer).toBe(0);
	});

	it('a linha sai mesmo quando a partida acaba no mesmo encaixe', () => {
		const state = running({
			board: boardWithGapAtBottom(1),
			piece: { kind: 'O', rotation: 0, row: BLOCOS_ROWS - 2, col: 0 },
		});
		const dropped = hardDropBlocos(state);
		// A peça nova pode não caber justo no encaixe que limpou linha: o corte
		// não pode ficar preso na tela por causa disso.
		const over = { ...dropped, status: 'over' as const };

		expect(stepBlocos(over, LINE_CLEAR_MS).cleared).toBeNull();
	});

	it('os controles não respondem durante o corte', () => {
		const state = running({
			board: boardWithGapAtBottom(1),
			piece: { kind: 'O', rotation: 0, row: BLOCOS_ROWS - 2, col: 0 },
		});
		const dropped = hardDropBlocos(state);

		expect(moveBlocos(dropped, -1)).toBe(dropped);
		expect(rotateBlocos(dropped)).toBe(dropped);
		expect(softDropBlocos(dropped)).toBe(dropped);
		expect(hardDropBlocos(dropped)).toBe(dropped);
	});

	it('encaixe sem linha cheia não guarda corte', () => {
		const state = running({ piece: { kind: 'O', rotation: 0, row: BLOCOS_ROWS - 2, col: 4 } });
		const dropped = hardDropBlocos(state);

		expect(dropped.cleared).toBeNull();
		expect(dropped.clearTimer).toBe(0);
	});

	it('quatro linhas de uma vez valem o teto da tabela', () => {
		const state = running({
			board: boardWithGapAtBottom(4),
			piece: { kind: 'I', rotation: 1, row: BLOCOS_ROWS - 4, col: 0 },
			level: 1,
		});
		const dropped = hardDropBlocos(state);

		expect(dropped.lines).toBe(4);
		expect(dropped.score).toBe(LINE_POINTS[4]);
		expect(dropped.board.every((row) => row.every((cell) => cell === 0))).toBe(true);
	});

	it('a limpeza multiplica pelo nível', () => {
		const state = running({
			board: boardWithGapAtBottom(1),
			piece: { kind: 'O', rotation: 0, row: BLOCOS_ROWS - 2, col: 0 },
			level: 3,
		});
		expect(hardDropBlocos(state).score).toBe(LINE_POINTS[1] * 3);
	});

	it('sobe de nível a cada dez linhas e acelera a queda', () => {
		const state = running({
			board: boardWithGapAtBottom(1),
			piece: { kind: 'O', rotation: 0, row: BLOCOS_ROWS - 2, col: 0 },
			lines: LINES_PER_LEVEL - 1,
			level: 1,
		});
		const dropped = hardDropBlocos(state);

		expect(dropped.lines).toBe(LINES_PER_LEVEL);
		expect(dropped.level).toBe(2);
		expect(levelFor(19)).toBe(2);
		expect(levelFor(20)).toBe(3);
		expect(gravityMs(2)).toBeLessThan(gravityMs(1));
		expect(gravityMs(99)).toBe(80);
	});
});

describe('relógio', () => {
	it('só desce quando o intervalo do nível passa', () => {
		const state = running();
		const almost = stepBlocos(state, gravityMs(1) - 1);
		expect(almost.piece!.row).toBe(0);

		const dropped = stepBlocos(almost, 1);
		expect(dropped.piece!.row).toBe(1);
	});

	it('a pausa congela a queda', () => {
		const paused = toggleBlocosPause(running());
		expect(paused.status).toBe('paused');
		expect(stepBlocos(paused, 5_000)).toBe(paused);
	});
});

describe('fim de partida', () => {
	it('termina quando a peça nova não cabe no topo', () => {
		// Topo ocupado até a penúltima coluna: bloqueia a peça nova sem virar
		// linha cheia (linha cheia sairia do tabuleiro na limpeza).
		const board = emptyBoard();
		for (let col = 0; col < BLOCOS_COLS - 1; col += 1) {
			board[0][col] = 1;
			board[1][col] = 1;
		}
		const state = running({
			board,
			piece: { kind: 'O', rotation: 0, row: BLOCOS_ROWS - 2, col: 4 },
		});
		const over = hardDropBlocos(state);

		expect(over.status).toBe('over');
		expect(over.piece).toBeNull();
		expect(over.lastAction).toContain('topo');
	});

	it('startBlocos zera o poço e devolve a peça da vez', () => {
		const over = running({ status: 'over', piece: null, score: 500, lines: 12 });
		const started = startBlocos(over, seeded(5));

		expect(started.status).toBe('running');
		expect(started.score).toBe(0);
		expect(started.lines).toBe(0);
		expect(started.piece).not.toBeNull();
		expect(started.board.every((row) => row.every((cell) => cell === 0))).toBe(true);
	});
});
