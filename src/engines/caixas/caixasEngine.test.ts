import { LINE_CLEAR_MS } from '@/constants/lineClear';
import {
	CAIXAS_COLS,
	CAIXAS_GROUND_ROW,
	CAIXAS_JUMP_MS,
	CAIXAS_LINE_POINTS,
	CAIXAS_ROWS,
	CaixasState,
	builderSupported,
	boxBlocked,
	jumpBuilder,
	createCaixasState,
	emptyCaixasBoard,
	fallMs,
	freeColumns,
	landingRow,
	levelFor,
	moveBuilder,
	moveBuilderTo,
	pushBox,
	pushableBox,
	softDropCaixas,
	startCaixas,
	stepCaixas,
	toggleCaixasPause,
} from './caixasEngine';

/** Gerador determinístico: o mesmo seed devolve sempre a mesma sequência. */
function seeded(seed: number): () => number {
	let value = seed;
	return () => {
		value = (value * 1664525 + 1013904223) % 4294967296;
		return value / 4294967296;
	};
}

/** Estado já rodando, com a caixa e o construtor onde o teste precisa. */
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

/** Tabuleiro com uma pilha de `height` caixas na coluna `col`. */
function boardWithStack(col: number, height: number): number[][] {
	const board = emptyCaixasBoard();
	for (let row = CAIXAS_ROWS - height; row < CAIXAS_ROWS; row += 1) {
		board[row][col] = 1;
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
	it('começa parado, com o construtor no chão do meio e sem caixa', () => {
		const state = createCaixasState();
		expect(state.status).toBe('idle');
		expect(state.box).toBeNull();
		expect(state.builder).toEqual({ row: CAIXAS_GROUND_ROW, col: Math.floor(CAIXAS_COLS / 2) });
		expect(builderSupported(state)).toBe(true);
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

	it('a seta para baixo desce a caixa uma casa sem esperar o relógio', () => {
		const state = running();
		const dropped = softDropCaixas(state, seeded(4));

		expect(dropped.box?.row).toBe(1);
		expect(dropped.status).toBe('running');
		// O relógio da gravidade não foi consumido: quem desceu foi o botão.
		expect(dropped.dropTimer).toBe(state.dropTimer);
	}	);

	it('a seta para baixo leva junto a caixa que ele empurrou', () => {
		const state = running({ pushed: { row: 2, col: 1 } });
		const dropped = softDropCaixas(state, seeded(4));

		expect(dropped.box?.row).toBe(1);
		expect(dropped.pushed).toEqual({ row: 3, col: 1 });
	});

	it('no chão a seta para baixo encaixa, pontua e chama a próxima', () => {
		const state = running({ box: { row: CAIXAS_ROWS - 1, col: 2 } });
		const locked = softDropCaixas(state, seeded(5));

		expect(locked.board[CAIXAS_ROWS - 1][2]).toBe(1);
		expect(locked.score).toBe(1);
		expect(locked.box?.row).toBe(0);
	});

	it('a seta para baixo na casa do construtor explode a partida', () => {
		const state = running({ box: { row: CAIXAS_GROUND_ROW - 1, col: 4 } });
		const next = softDropCaixas(state, seeded(3));

		expect(next.status).toBe('over');
		expect(next.explosion).toEqual({ row: CAIXAS_GROUND_ROW, col: 4 });
		expect(next.board[CAIXAS_GROUND_ROW][4]).toBe(0);
	});

	it('parada ou pausada, a seta para baixo não mexe em nada', () => {
		const idle = createCaixasState();
		expect(softDropCaixas(idle)).toBe(idle);

		const paused = running({ status: 'paused' });
		expect(softDropCaixas(paused)).toBe(paused);
	});

	it('no chão a caixa encaixa, pontua e a próxima entra no topo', () => {
		const state = running({ box: { row: CAIXAS_ROWS - 1, col: 2 } });
		const locked = stepCaixas(state, fallMs(state.level), seeded(5));

		expect(locked.board[CAIXAS_ROWS - 1][2]).toBe(1);
		expect(locked.score).toBe(1);
		expect(locked.box).toEqual({ row: 0, col: expect.any(Number) });
			});

	it('a caixa para em cima da pilha em vez de atravessar', () => {
		const board = emptyCaixasBoard();
		board[CAIXAS_ROWS - 1][5] = 1;
		const state = running({ board, box: { row: 0, col: 5 } });

		const locked = dropUntilLocked(state, seeded(9));
		expect(locked.board[CAIXAS_ROWS - 2][5]).toBe(1);
		expect(locked.board[CAIXAS_ROWS - 1][5]).toBe(1);
	});

	it('a caixa que cai na casa do construtor explode e encerra a partida', () => {
		const state = running({ box: { row: CAIXAS_GROUND_ROW - 1, col: 4 } });
		const next = stepCaixas(state, fallMs(state.level), seeded(3));

		expect(next.status).toBe('over');
		expect(next.box).toBeNull();
		expect(next.explosion).toEqual({ row: CAIXAS_GROUND_ROW, col: 4 });
		expect(next.lastAction).toBe('A caixa caiu em cima do construtor e explodiu.');
		// A caixa não encaixa nem pontua: ela some na explosão.
		expect(next.board[CAIXAS_GROUND_ROW][4]).toBe(0);
		expect(next.score).toBe(0);
	});

	it('explode também quando a caixa já está na casa dele', () => {
		const state = running({ box: { row: CAIXAS_GROUND_ROW, col: 4 } });
		const next = stepCaixas(state, fallMs(state.level), seeded(4));

		expect(next.status).toBe('over');
		expect(next.explosion).toEqual({ row: CAIXAS_GROUND_ROW, col: 4 });
	});

	it('não entra na casa da caixa que está no ar', () => {
		const board = emptyCaixasBoard();
		board[CAIXAS_GROUND_ROW][2] = 1;
		// Ele está em cima de uma caixa, na mesma altura da caixa que cai ao lado.
		const state = running({
			board,
			box: { row: CAIXAS_GROUND_ROW - 1, col: 3 },
			builder: { row: CAIXAS_GROUND_ROW - 1, col: 2 },
		});

		const stepped = moveBuilder(state, 1);

		// Passo recusado, como numa caixa empilhada: ele vira a cara e fica onde está.
		expect(stepped.builder).toEqual({ row: CAIXAS_GROUND_ROW - 1, col: 2 });
		expect(stepped.facing).toBe(1);
		// Sem a caixa na casa dele, o tique seguinte não explode nada.
		expect(stepCaixas(stepped, fallMs(stepped.level), seeded(3)).status).toBe('running');
	});

	it('passa por baixo da caixa que cai, que explode ao chegar na cabeça', () => {
		const state = running({ box: { row: CAIXAS_GROUND_ROW - 3, col: 4 }, builder: { row: CAIXAS_GROUND_ROW, col: 3 } });

		const under = moveBuilder(state, 1);
		expect(under.builder).toEqual({ row: CAIXAS_GROUND_ROW, col: 4 });

		// Duas descidas: a caixa chega na casa de cima dele e ainda não explodiu.
		let next = stepCaixas(under, fallMs(under.level), seeded(9));
		next = stepCaixas(next, fallMs(next.level), seeded(9));
		expect(next.status).toBe('running');

		// A terceira é a caixa entrando na casa dele.
		const hit = stepCaixas(next, fallMs(next.level), seeded(9));
		expect(hit.status).toBe('over');
		expect(hit.explosion).toEqual({ row: CAIXAS_GROUND_ROW, col: 4 });
	});

	it('em outra coluna a caixa cai normal', () => {
		const state = running({ box: { row: 0, col: 3 } });
		const next = stepCaixas(state, fallMs(state.level), seeded(4));

		expect(next.status).toBe('running');
		expect(next.explosion).toBeNull();
	});

	it('a sombra para na casa do construtor, que é onde a caixa bate nele', () => {
		expect(landingRow(running({ box: { row: 0, col: 4 } }))).toBe(CAIXAS_GROUND_ROW);
	});

	it('construtor em cima da pilha também é atingido', () => {
		const board = boardWithStack(4, 3);
		const state = running({ board, box: { row: 0, col: 4 }, builder: { row: CAIXAS_ROWS - 4, col: 4 } });
		const next = dropUntilLocked(state, seeded(2));

		expect(next.status).toBe('over');
		expect(next.explosion).toEqual({ row: CAIXAS_ROWS - 4, col: 4 });
	});

	it('partida nova não carrega a explosão da anterior', () => {
		const exploded = stepCaixas(running({ box: { row: CAIXAS_GROUND_ROW - 1, col: 4 } }), fallMs(1), seeded(6));
		expect(exploded.explosion).not.toBeNull();

		const fresh = startCaixas(createCaixasState(), seeded(8));
		expect(fresh.explosion).toBeNull();
		expect(fresh.status).toBe('running');
	});

	it('linha completa some, pontua e desce o que estava acima', () => {
		const board = boardWithGap(1, 5);
		const state = running({ board, box: { row: CAIXAS_ROWS - 1, col: 5 } });

		const locked = stepCaixas(state, fallMs(state.level), seeded(11));

		expect(locked.lines).toBe(1);
		expect(locked.score).toBe(1 + CAIXAS_LINE_POINTS);
		expect(locked.board[CAIXAS_ROWS - 1].every((cell) => cell === 0)).toBe(true);
	});

	it('guarda o quadro do encaixe com a linha ainda no lugar para a animação', () => {
		const board = boardWithGap(1, 5);
		const state = running({ board, box: { row: CAIXAS_ROWS - 1, col: 5 } });

		const locked = stepCaixas(state, fallMs(state.level), seeded(11));

		expect(locked.cleared?.rows).toEqual([CAIXAS_ROWS - 1]);
		expect(locked.cleared?.board[CAIXAS_ROWS - 1].every((cell) => cell !== 0)).toBe(true);
		expect(locked.cleared?.builder).toEqual(state.builder);
		expect(locked.clearTimer).toBe(LINE_CLEAR_MS);
	});

	it('a obra fica parada enquanto a linha sai e volta depois do corte', () => {
		const board = boardWithGap(1, 5);
		const state = running({ board, box: { row: CAIXAS_ROWS - 1, col: 5 } });
		const locked = stepCaixas(state, fallMs(state.level), seeded(11));

		const middle = stepCaixas(locked, LINE_CLEAR_MS / 2);
		expect(middle.cleared).not.toBeNull();
		// A caixa nova já nasceu no topo, mas não desce durante o corte.
		expect(middle.box).toEqual(locked.box);
		expect(middle.dropTimer).toBe(locked.dropTimer);

		const done = stepCaixas(middle, LINE_CLEAR_MS);
		expect(done.cleared).toBeNull();
		expect(done.clearTimer).toBe(0);
	});

	it('a linha sai mesmo quando a partida acaba no mesmo encaixe', () => {
		const board = boardWithGap(1, 5);
		const state = running({ board, box: { row: CAIXAS_ROWS - 1, col: 5 } });
		const locked = stepCaixas(state, fallMs(state.level), seeded(11));
		const over = { ...locked, status: 'over' as const };

		expect(stepCaixas(over, LINE_CLEAR_MS).cleared).toBeNull();
	});

	it('os controles não respondem durante o corte', () => {
		const board = boardWithGap(1, 5);
		const state = running({ board, box: { row: CAIXAS_ROWS - 1, col: 5 } });
		const locked = stepCaixas(state, fallMs(state.level), seeded(11));

		expect(moveBuilder(locked, 1)).toBe(locked);
		expect(jumpBuilder(locked)).toBe(locked);
		expect(pushBox(locked)).toBe(locked);
		expect(softDropCaixas(locked)).toBe(locked);
	});

	it('encaixe sem linha cheia não guarda corte', () => {
		const state = running({ box: { row: CAIXAS_ROWS - 1, col: 3 } });
		const locked = stepCaixas(state, fallMs(state.level), seeded(11));

		expect(locked.cleared).toBeNull();
		expect(locked.clearTimer).toBe(0);
	});

	it('o construtor anda uma coluna por passo e para nas beiradas', () => {
		const state = running({ builder: { row: CAIXAS_GROUND_ROW, col: 0 } });
		expect(moveBuilder(state, -1).builder.col).toBe(0);

		const right = moveBuilder(state, 3);
		expect(right.builder.col).toBe(3);

		const edge = moveBuilder(running({ builder: { row: CAIXAS_GROUND_ROW, col: CAIXAS_COLS - 1 } }), 1);
		expect(edge.builder.col).toBe(CAIXAS_COLS - 1);
	});

	it('o toque na tela leva o construtor na direção da coluna pedida', () => {
		const state = running({ builder: { row: CAIXAS_GROUND_ROW, col: 2 } });
		expect(moveBuilderTo(state, 5).builder.col).toBe(3);
		expect(moveBuilderTo(state, 0).builder.col).toBe(1);
		expect(moveBuilderTo(state, 99).builder.col).toBe(3);
		expect(moveBuilderTo(state, 2).builder.col).toBe(2);
	});

	it('o pulo sobe uma casa de altura e a gravidade o traz de volta', () => {
		const state = running({ builder: { row: CAIXAS_GROUND_ROW, col: 2 }, box: null });
		const jumped = jumpBuilder(state);

		expect(jumped.builder).toEqual({ row: CAIXAS_GROUND_ROW - 1, col: 2 });
		expect(jumped.jumpTimer).toBe(CAIXAS_JUMP_MS);
		expect(jumped.lastAction).toBe('Saltou uma casa.');

		// No ar ele não pula de novo.
		expect(jumpBuilder(jumped).builder).toEqual(jumped.builder);

		// No meio do pulo continua no ar, sem cair.
		const middle = stepCaixas(jumped, CAIXAS_JUMP_MS / 2, seeded(1));
		expect(middle.builder).toEqual(jumped.builder);
		expect(middle.jumpTimer).toBeGreaterThan(0);

		// No fim do pulo a gravidade devolve o pé ao chão.
		const landed = stepCaixas(middle, CAIXAS_JUMP_MS, seeded(1));
		expect(landed.jumpTimer).toBe(0);
		expect(landed.builder).toEqual({ row: CAIXAS_GROUND_ROW, col: 2 });
	});

	it('pula de lado para cima da caixa vizinha e fica em cima dela', () => {
		const board = emptyCaixasBoard();
		board[CAIXAS_GROUND_ROW][3] = 1;
		const state = running({ board, builder: { row: CAIXAS_GROUND_ROW, col: 2 }, box: null });

		// O passo de lado no ar é o que o põe na coluna da caixa.
		const beside = moveBuilder(jumpBuilder(state), 1);
		expect(beside.builder).toEqual({ row: CAIXAS_GROUND_ROW - 1, col: 3 });

		// O pulo acaba e ele fica em cima da caixa, apoiado nela.
		const landed = stepCaixas(beside, CAIXAS_JUMP_MS, seeded(3));
		expect(landed.builder).toEqual({ row: CAIXAS_GROUND_ROW - 1, col: 3 });
		expect(builderSupported(landed)).toBe(true);
	});

	it('com duas caixas de altura o pulo não alcança o topo', () => {
		const board = emptyCaixasBoard();
		board[CAIXAS_GROUND_ROW][3] = 1;
		board[CAIXAS_GROUND_ROW - 1][3] = 1;
		const state = running({ board, builder: { row: CAIXAS_GROUND_ROW, col: 2 }, box: null });

		// No ar o passo para a coluna da pilha é barrado: o topo dela está fora de alcance.
		const beside = moveBuilder(jumpBuilder(state), 1);
		expect(beside.builder).toEqual({ row: CAIXAS_GROUND_ROW - 1, col: 2 });

		// Sem pousar em nada, ele volta ao chão.
		expect(stepCaixas(beside, CAIXAS_JUMP_MS, seeded(4)).builder).toEqual({ row: CAIXAS_GROUND_ROW, col: 2 });
	});

	it('sem espaço em cima o pulo não acontece, e o teto é a beirada', () => {
		const board = emptyCaixasBoard();
		board[CAIXAS_GROUND_ROW - 2][2] = 1;
		const blocked = jumpBuilder(running({ board, builder: { row: CAIXAS_GROUND_ROW - 1, col: 2 } }));
		expect(blocked.builder).toEqual({ row: CAIXAS_GROUND_ROW - 1, col: 2 });
		expect(blocked.lastAction).toBe('Tem caixa em cima: o pulo não cabe.');

		const ceiling = jumpBuilder(running({ builder: { row: 0, col: 2 }, box: null }));
		expect(ceiling.builder.row).toBe(0);
		expect(ceiling.lastAction).toBe('Teto da obra.');
	});

	it('sem chão embaixo o construtor cai até apoiar', () => {
		const board = boardWithStack(4, 3);
		const onTop = running({ board, builder: { row: CAIXAS_ROWS - 4, col: 4 } });
		expect(builderSupported(onTop)).toBe(true);

		const off = moveBuilder(onTop, 1);
		expect(off.builder).toEqual({ row: CAIXAS_GROUND_ROW, col: 5 });
	});

	it('caixa empilhada barra o passo do construtor', () => {
		const board = boardWithStack(4, 2);
		const state = running({ board, builder: { row: CAIXAS_GROUND_ROW, col: 3 } });

		expect(moveBuilder(state, 1).builder.col).toBe(3);
	});

	it('empurra a caixa da frente uma coluna e avança junto', () => {
		const board = emptyCaixasBoard();
		board[CAIXAS_GROUND_ROW][4] = 1;

		const state = running({ board, builder: { row: CAIXAS_GROUND_ROW, col: 3 }, box: { row: 0, col: 0 } });
		const pushed = pushBox(state);

		expect(pushed.board[CAIXAS_GROUND_ROW][4]).toBe(0);
		expect(pushed.board[CAIXAS_GROUND_ROW][5]).toBe(1);
		expect(pushed.builder).toEqual({ row: CAIXAS_GROUND_ROW, col: 4 });
		expect(pushed.lastAction).toBe('Empurrou a caixa uma coluna.');
	});

	it('o empurrão vai para o lado em que ele olha', () => {
		const board = emptyCaixasBoard();
		board[CAIXAS_GROUND_ROW][2] = 1;

		const state = running({
			board,
			builder: { row: CAIXAS_GROUND_ROW, col: 3 },
			facing: -1,
			box: { row: 0, col: 0 },
		});
		const pushed = pushBox(state);

		expect(pushed.board[CAIXAS_GROUND_ROW][2]).toBe(0);
		expect(pushed.board[CAIXAS_GROUND_ROW][1]).toBe(1);
		expect(pushed.builder).toEqual({ row: CAIXAS_GROUND_ROW, col: 2 });
	});

	it('o passo recusado vira ele de frente para a caixa', () => {
		const board = emptyCaixasBoard();
		board[CAIXAS_GROUND_ROW][4] = 1;

		const state = running({ board, builder: { row: CAIXAS_GROUND_ROW, col: 3 }, box: { row: 0, col: 0 } });
		const turned = moveBuilder(state, 1);

		expect(turned.builder.col).toBe(3);
		expect(turned.facing).toBe(1);
		expect(pushableBox(turned)).toEqual({ row: CAIXAS_GROUND_ROW, col: 4, target: 5, kind: 'stack' });
	});

	it('empurra também a caixa que está caindo, na altura dele', () => {
		// Ele em cima da caixa da coluna 3 e a caixa que cai passando na altura dele.
		const board = emptyCaixasBoard();
		board[CAIXAS_GROUND_ROW][3] = 1;

		const state = running({
			board,
			builder: { row: CAIXAS_GROUND_ROW - 1, col: 3 },
			box: { row: CAIXAS_GROUND_ROW - 1, col: 4 },
		});
		const pushed = pushBox(state);

		expect(pushed.box).toEqual({ row: CAIXAS_GROUND_ROW - 1, col: 5 });
		expect(pushed.builder.col).toBe(4);
	});

	it('não empurra duas caixas de uma vez', () => {
		const board = emptyCaixasBoard();
		board[CAIXAS_GROUND_ROW][4] = 1;
		board[CAIXAS_GROUND_ROW][5] = 1;

		const state = running({ board, builder: { row: CAIXAS_GROUND_ROW, col: 3 }, box: { row: 0, col: 0 } });
		const pushed = pushBox(state);

		expect(pushed.board).toEqual(board);
		expect(pushed.builder.col).toBe(3);
		expect(pushed.lastAction).toBe('Não cabe: ele empurra uma caixa por vez.');
	});

	it('na beirada do poço não há para onde empurrar', () => {
		const board = emptyCaixasBoard();
		board[CAIXAS_GROUND_ROW][CAIXAS_COLS - 1] = 1;

		const state = running({ board, builder: { row: CAIXAS_GROUND_ROW, col: CAIXAS_COLS - 2 }, box: { row: 0, col: 0 } });
		const pushed = pushBox(state);

		expect(pushed.board).toEqual(board);
		expect(pushed.lastAction).toBe('Não cabe: ele empurra uma caixa por vez.');
	});

	it('sem caixa na frente ele só avisa', () => {
		const state = running({ builder: { row: CAIXAS_GROUND_ROW, col: 3 }, box: { row: 0, col: 0 } });
		const pushed = pushBox(state);

		expect(pushed.board).toEqual(state.board);
		expect(pushed.builder).toEqual(state.builder);
		expect(pushed.lastAction).toBe('Nada na frente dele para empurrar.');
	});

	it('só o topo da coluna é empurrado: caixa com caixa em cima não sai', () => {
		const board = boardWithStack(4, 2);
		const state = running({ board, builder: { row: CAIXAS_GROUND_ROW, col: 3 }, box: { row: 0, col: 0 } });
		const pushed = pushBox(state);

		expect(pushed.board).toEqual(board);
		expect(pushed.lastAction).toBe('Tire as caixas de cima antes de empurrar essa.');
	});

	it('caixa empurrada para o vazio sai do tabuleiro e fica caindo', () => {
		// Ele em cima da caixa da coluna 3 e a caixa da frente sem chão do outro lado.
		const board = emptyCaixasBoard();
		board[CAIXAS_ROWS - 1][3] = 1;
		board[CAIXAS_ROWS - 1][4] = 1;
		board[CAIXAS_ROWS - 2][4] = 1;

		const state = running({ board, builder: { row: CAIXAS_ROWS - 2, col: 3 }, box: null });
		const pushed = pushBox(state);

		expect(pushed.board[CAIXAS_ROWS - 2][4]).toBe(0);
		expect(pushed.board[CAIXAS_ROWS - 2][5]).toBe(0);
		expect(pushed.pushed).toEqual({ row: CAIXAS_ROWS - 2, col: 5 });
		expect(pushed.lastAction).toBe('Empurrou a caixa para o vazio: ela desce até encaixar.');
	});

	it('a caixa empurrada desce uma casa por tique e encaixa no chão', () => {
		const board = emptyCaixasBoard();
		board[CAIXAS_ROWS - 1][3] = 1;
		board[CAIXAS_ROWS - 1][4] = 1;
		board[CAIXAS_ROWS - 2][4] = 1;

		const state = running({ board, builder: { row: CAIXAS_ROWS - 2, col: 3 }, box: null });
		const pushed = pushBox(state);

		const falling = stepCaixas(pushed, fallMs(pushed.level), seeded(1));
		expect(falling.pushed).toEqual({ row: CAIXAS_ROWS - 1, col: 5 });
		expect(falling.board[CAIXAS_ROWS - 1][5]).toBe(0);

		const locked = stepCaixas(falling, fallMs(falling.level), seeded(1));
		expect(locked.pushed).toBeNull();
		expect(locked.board[CAIXAS_ROWS - 1][5]).toBe(1);
		expect(locked.score).toBe(1);
		expect(locked.lastAction).toBe('A caixa empurrada desceu e encaixou.');
	});

	it('a caixa empurrada encaixa em cima do que já está na coluna', () => {
		const board = emptyCaixasBoard();
		board[CAIXAS_ROWS - 1][3] = 1;
		board[CAIXAS_ROWS - 1][4] = 1;
		board[CAIXAS_ROWS - 2][4] = 1;
		board[CAIXAS_ROWS - 1][5] = 1;

		const state = running({ board, builder: { row: CAIXAS_ROWS - 2, col: 3 }, box: null });
		let next = pushBox(state);
		for (let step = 0; step < 6 && next.pushed; step += 1) next = stepCaixas(next, fallMs(next.level), seeded(1));

		expect(next.pushed).toBeNull();
		expect(next.board[CAIXAS_ROWS - 2][5]).toBe(1);
		expect(next.board[CAIXAS_ROWS - 1][5]).toBe(1);
	});

	it('a caixa empurrada completa a linha e limpa', () => {
		const board = emptyCaixasBoard();
		for (let col = 0; col < CAIXAS_COLS; col += 1) board[CAIXAS_GROUND_ROW][col] = 1;
		board[CAIXAS_GROUND_ROW][5] = 0;

		const state = running({ board, pushed: { row: CAIXAS_GROUND_ROW - 1, col: 5 }, box: null, builder: { row: 0, col: 0 } });
		// Dois tiques: um para descer a última casa, outro para encaixar.
		const next = stepCaixas(state, fallMs(state.level) * 2, seeded(2));

		expect(next.lines).toBe(1);
		expect(next.score).toBe(1 + CAIXAS_LINE_POINTS);
	});

	it('uma caixa empurrada por vez: a segunda espera a primeira cair', () => {
		const board = emptyCaixasBoard();
		board[CAIXAS_ROWS - 1][3] = 1;
		board[CAIXAS_ROWS - 1][4] = 1;
		board[CAIXAS_ROWS - 2][4] = 1;

		const state = running({
			board,
			builder: { row: CAIXAS_ROWS - 2, col: 3 },
			box: null,
			pushed: { row: 3, col: 7 },
		});
		const refused = pushBox(state);

		expect(refused.board).toEqual(board);
		expect(refused.pushed).toEqual({ row: 3, col: 7 });
		expect(refused.lastAction).toBe('Deixe a caixa que ele empurrou cair antes de empurrar outra.');
	});

	it('a caixa empurrada pode ser empurrada de novo enquanto desce', () => {
		const board = emptyCaixasBoard();
		board[CAIXAS_ROWS - 1][3] = 1;

		const state = running({ board, builder: { row: CAIXAS_ROWS - 1, col: 3 }, box: null, pushed: { row: CAIXAS_GROUND_ROW, col: 4 } });
		expect(pushableBox(state)).toEqual({ row: CAIXAS_GROUND_ROW, col: 4, target: 5, kind: 'pushed' });

		const pushed = pushBox(state);
		expect(pushed.pushed).toEqual({ row: CAIXAS_GROUND_ROW, col: 5 });
		expect(pushed.builder).toEqual({ row: CAIXAS_GROUND_ROW, col: 4 });
	});

	it('a caixa empurrada que cai na casa do construtor explode', () => {
		const state = running({ box: null, pushed: { row: 6, col: 4 }, builder: { row: 7, col: 4 } });
		const next = stepCaixas(state, fallMs(state.level), seeded(3));

		expect(next.status).toBe('over');
		expect(next.explosion).toEqual({ row: 7, col: 4 });
		expect(next.pushed).toBeNull();
	});

	it('a caixa empurrada não chama outra caixa: a do teto continua', () => {
		const board = emptyCaixasBoard();
		board[CAIXAS_GROUND_ROW][4] = 1;

		const state = running({
			board,
			box: { row: 0, col: 0 },
			pushed: { row: CAIXAS_GROUND_ROW - 1, col: 4 },
			builder: { row: CAIXAS_GROUND_ROW, col: 6 },
		});
		const next = stepCaixas(state, fallMs(state.level), seeded(4));

		expect(next.pushed).toBeNull();
		expect(next.board[CAIXAS_GROUND_ROW - 1][4]).toBe(1);
		expect(next.box).toEqual({ row: 1, col: 0 });
	});

	it('empurra no alto quando as duas colunas têm apoio', () => {
		const board = emptyCaixasBoard();
		for (let col = 3; col <= 5; col += 1) board[CAIXAS_ROWS - 1][col] = 1;
		board[CAIXAS_ROWS - 2][4] = 1;

		const state = running({ board, builder: { row: CAIXAS_ROWS - 2, col: 3 }, box: { row: 0, col: 0 } });
		const pushed = pushBox(state);

		expect(pushed.board[CAIXAS_ROWS - 2][4]).toBe(0);
		expect(pushed.board[CAIXAS_ROWS - 2][5]).toBe(1);
		expect(pushed.builder).toEqual({ row: CAIXAS_ROWS - 2, col: 4 });
		expect(pushed.score).toBe(0);
	});

	it('a sombra mostra a linha onde a caixa vai cair', () => {
		const board = emptyCaixasBoard();
		board[CAIXAS_ROWS - 1][2] = 1;
		board[CAIXAS_ROWS - 2][2] = 1;

		const state = running({ board, box: { row: 0, col: 2 } });
		expect(landingRow(state)).toBe(CAIXAS_ROWS - 3);
		expect(landingRow(running({ box: null }))).toBeNull();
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
