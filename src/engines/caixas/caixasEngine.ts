/**
 * Caixas: empilhamento com um construtor dentro do poço. As caixas são todas
 * iguais (uma casa cada), caem em colunas sorteadas e descem uma casa por vez.
 * O construtor ocupa uma casa do poço, anda de lado — caindo quando sai da
 * pilha — e sobe uma casa por vez para andar em cima das caixas. Ele empurra
 * com as mãos: a caixa da frente, caída ou empilhada, desliza uma coluna
 * quando há espaço e ele avança junto. Uma caixa por empurrão. Caixa que cai
 * na casa dele explode — com animação na tela — e a partida acaba.
 *
 * O motor é puro: recebe o tempo do quadro e devolve o estado novo, sem React.
 */

export const CAIXAS_COLS = 8;
export const CAIXAS_ROWS = 13;
/** Última linha: é o chão, onde os pés do construtor param. */
export const CAIXAS_GROUND_ROW = CAIXAS_ROWS - 1;

export type CaixasStatus = 'idle' | 'running' | 'paused' | 'over';

/** 0 é casa vazia; 1 é caixa empilhada. */
export type CaixasBoard = number[][];

/** A caixa que está caindo agora. */
export interface CaixasBox {
	row: number;
	col: number;
}

/** Casa ocupada pelo construtor: os pés ficam no fundo da casa. */
export interface CaixasBuilder {
	row: number;
	col: number;
}

/**
 * Casa onde a caixa bateu no construtor. Guarda o canto para a animação de
 * explosão e é a marca de que a partida acabou assim, não no teto.
 */
export interface CaixasExplosion {
	row: number;
	col: number;
}

export interface CaixasState {
	status: CaixasStatus;
	board: CaixasBoard;
	box: CaixasBox | null;
	builder: CaixasBuilder;
	/** Direção em que ele olha: é para lá que ele empurra a caixa da frente. */
	facing: 1 | -1;
	score: number;
	lines: number;
	level: number;
	/** Tempo acumulado até a próxima queda automática. */
	dropTimer: number;
	/** Casa da explosão que encerrou a partida; `null` enquanto ninguém explodiu. */
	explosion: CaixasExplosion | null;
	lastAction: string;
}

/** Pontos por caixa encaixada. */
export const CAIXAS_BOX_POINTS = 1;
/** Pontos por linha limpa, antes do multiplicador do nível. */
export const CAIXAS_LINE_POINTS = 10;
/** Linhas por nível. */
export const LINES_PER_LEVEL = 5;

export function emptyCaixasBoard(): CaixasBoard {
	return Array.from({ length: CAIXAS_ROWS }, () => Array.from({ length: CAIXAS_COLS }, () => 0));
}

/** Velocidade da queda: cada nível desce 45 ms mais rápido, com piso. */
export function fallMs(level: number): number {
	return Math.max(140, 520 - (Math.max(1, level) - 1) * 45);
}

export function levelFor(lines: number): number {
	return 1 + Math.floor(lines / LINES_PER_LEVEL);
}

/** Colunas com o topo livre — é de onde uma caixa nova pode entrar. */
export function freeColumns(board: CaixasBoard): number[] {
	const columns: number[] = [];
	for (let col = 0; col < CAIXAS_COLS; col += 1) {
		if (board[0][col] === 0) columns.push(col);
	}
	return columns;
}

/** Canto ocupado, fora do poço ou no chão? `row` acima do teto é espaço livre. */
export function boxBlocked(board: CaixasBoard, row: number, col: number): boolean {
	if (col < 0 || col >= CAIXAS_COLS) return true;
	if (row >= CAIXAS_ROWS) return true;
	if (row < 0) return false;
	return board[row][col] !== 0;
}

/** Casa livre para o construtor: dentro do poço e sem caixa empilhada. */
function freeForBuilder(board: CaixasBoard, row: number, col: number): boolean {
	if (row < 0 || row >= CAIXAS_ROWS) return false;
	if (col < 0 || col >= CAIXAS_COLS) return false;
	return board[row][col] === 0;
}

/** De pé? Chão embaixo dos pés ou caixa na casa de baixo. */
export function builderSupported(state: CaixasState): boolean {
	const { row, col } = state.builder;
	if (row >= CAIXAS_GROUND_ROW) return true;
	return state.board[row + 1][col] !== 0;
}

/** Deixa o construtor cair até apoiar: é assim que ele desce da pilha. */
function settleBuilder(state: CaixasState): CaixasState {
	let { row, col } = state.builder;
	let changed = false;
	while (row < CAIXAS_GROUND_ROW && freeForBuilder(state.board, row + 1, col)) {
		row += 1;
		changed = true;
	}
	return changed ? { ...state, builder: { row, col } } : state;
}

export function createCaixasState(): CaixasState {
	return {
		status: 'idle',
		board: emptyCaixasBoard(),
		box: null,
		builder: { row: CAIXAS_GROUND_ROW, col: Math.floor(CAIXAS_COLS / 2) },
		facing: 1,
		score: 0,
		lines: 0,
		level: 1,
		dropTimer: 0,
		explosion: null,
		lastAction: 'Toque em Jogar: ande, suba e empurre as caixas da frente.',
	};
}

/** Sorteia uma coluna livre e solta uma caixa nova no topo dela. */
function spawnBox(state: CaixasState, random: () => number, action?: string): CaixasState {
	const columns = freeColumns(state.board);
	if (columns.length === 0) {
		return { ...state, status: 'over', box: null, lastAction: 'A pilha chegou no teto.' };
	}

	const index = Math.min(columns.length - 1, Math.floor(random() * columns.length));
	const col = columns[index];
	return {
		...state,
		box: { row: 0, col },
		dropTimer: 0,
		lastAction: action ?? `Caixa nova na coluna ${col + 1}.`,
	};
}

export function startCaixas(state: CaixasState, random: () => number = Math.random): CaixasState {
	if (state.status === 'running') return state;
	if (state.status === 'paused') return { ...state, status: 'running', lastAction: 'De volta à obra.' };
	return spawnBox({ ...createCaixasState(), status: 'running' }, random);
}

export function toggleCaixasPause(state: CaixasState): CaixasState {
	if (state.status === 'running') return { ...state, status: 'paused', lastAction: 'Obra pausada.' };
	if (state.status === 'paused') return { ...state, status: 'running', lastAction: 'De volta à obra.' };
	return state;
}

/**
 * Anda uma coluna por passo e vira a cara para o lado do passo. Passo recusado:
 * caixa empilhada na casa de destino ou beirada do poço — e, mesmo parado, ele
 * fica de frente para ela, que é como se prepara o empurrão. Depois de andar
 * ele cai até apoiar.
 */
export function moveBuilder(state: CaixasState, dx: number): CaixasState {
	if (state.status !== 'running' || dx === 0) return state;

	const step = dx > 0 ? 1 : -1;
	let next = state;
	for (let index = 0; index < Math.abs(dx); index += 1) {
		const { row, col } = next.builder;
		const target = col + step;
		if (!freeForBuilder(next.board, row, target)) {
			if (next.facing !== step) next = { ...next, facing: step };
			break;
		}
		next = settleBuilder({ ...next, facing: step, builder: { row, col: target } });
	}
	return next;
}

/** Um passo na direção da coluna pedida: o toque na tela chama isto até chegar. */
export function moveBuilderTo(state: CaixasState, col: number): CaixasState {
	const target = Math.max(0, Math.min(CAIXAS_COLS - 1, Math.round(col)));
	if (target === state.builder.col) return state;
	return moveBuilder(state, target > state.builder.col ? 1 : -1);
}

/**
 * Sobe uma casa: é o pulo dele para o topo da pilha. No ar ele não sobe de
 * novo — o apoio vem do passo que dá em cima da caixa.
 */
export function climbBuilder(state: CaixasState): CaixasState {
	if (state.status !== 'running') return state;

	const { row, col } = state.builder;
	if (row <= 0) return { ...state, lastAction: 'Teto da obra.' };
	if (!freeForBuilder(state.board, row - 1, col)) return { ...state, lastAction: 'Tem caixa em cima.' };

	return { ...state, builder: { row: row - 1, col }, lastAction: 'Subiu uma casa.' };
}

/**
 * A caixa que ele empurraria agora: a casa dela, a casa de destino e se ela é a
 * caixa que está caindo. `null` quando não há caixa na frente dele.
 */
export interface CaixasPush {
	row: number;
	col: number;
	target: number;
	falling: boolean;
}

/**
 * Caixa da frente: a que está caindo ou a empilhada — esta só se for o topo da
 * coluna dela, senão sairia voando com as de cima.
 */
export function pushableBox(state: CaixasState): CaixasPush | null {
	const { row, col } = state.builder;
	const source = col + state.facing;
	if (source < 0 || source >= CAIXAS_COLS) return null;

	const falling = state.box !== null && state.box.row === row && state.box.col === source;
	if (!falling && state.board[row][source] === 0) return null;
	if (!falling && boxBlocked(state.board, row - 1, source)) return null;

	return { row, col: source, target: source + state.facing, falling };
}

/**
 * Empurra a caixa da frente uma coluna e avança junto, como quem empurra um
 * caixote no chão. Uma por vez: com caixa na casa seguinte o empurrão não
 * acontece. Caixa empilhada pede apoio na coluna da frente — sem ele ela cairia
 * e o poço só tem lugar para uma caixa caindo por vez.
 */
export function pushBox(state: CaixasState): CaixasState {
	if (state.status !== 'running') return state;

	const push = pushableBox(state);
	if (!push) {
		const ahead = state.builder.col + state.facing;
		if (ahead < 0 || ahead >= CAIXAS_COLS) return { ...state, lastAction: 'É a beirada do poço: não há caixa na frente.' };
		if (state.board[state.builder.row][ahead] !== 0) return { ...state, lastAction: 'Tire as caixas de cima antes de empurrar essa.' };
		return { ...state, lastAction: 'Nada na frente dele para empurrar.' };
	}

	if (boxBlocked(state.board, push.row, push.target)) {
		return { ...state, lastAction: 'Não cabe: ele empurra uma caixa por vez.' };
	}
	if (!push.falling && push.row < CAIXAS_GROUND_ROW && state.board[push.row + 1][push.target] === 0) {
		return { ...state, lastAction: 'Sem apoio na coluna da frente: a caixa cairia.' };
	}

	const board = state.board.map((cells) => [...cells]);
	if (!push.falling) {
		board[push.row][push.col] = 0;
		board[push.row][push.target] = 1;
	}
	const box = push.falling && state.box ? { row: push.row, col: push.target } : state.box;

	return settleBuilder({
		...state,
		board,
		box,
		builder: { row: push.row, col: push.col },
		lastAction: 'Empurrou a caixa uma coluna.',
	});
}

/**
 * Linha onde a caixa cai se ninguém mexer nela — desenhada como sombra. Na
 * coluna do construtor ela para na casa dele: é ali que a caixa explode.
 */
export function landingRow(state: CaixasState): number | null {
	if (!state.box) return null;
	let row = state.box.row;
	while (!boxBlocked(state.board, row + 1, state.box.col)) {
		row += 1;
		if (state.box.col === state.builder.col && row >= state.builder.row) break;
	}
	return row;
}

/** Some com as linhas cheias, pontua e sobe o nível quando dá. */
function clearLines(state: CaixasState): CaixasState {
	const fullRows: number[] = [];
	for (let row = 0; row < CAIXAS_ROWS; row += 1) {
		if (state.board[row].every((cell) => cell !== 0)) fullRows.push(row);
	}
	if (fullRows.length === 0) return state;

	const kept = state.board.filter((_, row) => !fullRows.includes(row));
	const board = [
		...Array.from({ length: fullRows.length }, () => Array.from({ length: CAIXAS_COLS }, () => 0)),
		...kept,
	];
	const lines = state.lines + fullRows.length;
	const plural = fullRows.length === 1 ? '' : 's';

	return {
		...state,
		board,
		lines,
		level: levelFor(lines),
		score: state.score + fullRows.length * CAIXAS_LINE_POINTS * state.level,
		lastAction: `${fullRows.length} linha${plural} limpa${plural}!`,
	};
}

/**
 * Encaixa a caixa no tabuleiro, limpa as linhas cheias e chama a próxima.
 * Caixa encaixada na primeira linha sem completá-la: a pilha chegou no teto.
 */
function lockBox(state: CaixasState, random: () => number): CaixasState {
	if (!state.box) return state;

	const board = state.board.map((row) => [...row]);
	board[state.box.row][state.box.col] = 1;

	const locked = settleBuilder(
		clearLines({
			...state,
			board,
			box: null,
			score: state.score + CAIXAS_BOX_POINTS,
			dropTimer: 0,
			lastAction: 'Caixa encaixada.',
		}),
	);

	if (locked.board[0].some((cell) => cell !== 0)) {
		return { ...locked, status: 'over', lastAction: 'A pilha chegou no teto.' };
	}

	return spawnBox(locked, random, locked.lastAction);
}

/**
 * Relógio do jogo: acumula o tempo do quadro e desce uma casa a cada
 * `fallMs(level)`. Um quadro longo processa no máximo 40 passos.
 */
export function stepCaixas(state: CaixasState, dtMs: number, random: () => number = Math.random): CaixasState {
	if (state.status !== 'running' || !state.box) return state;

	let next: CaixasState = { ...state, dropTimer: state.dropTimer + Math.max(0, dtMs) };
	const interval = fallMs(next.level);

	for (let step = 0; step < 40; step += 1) {
		if (next.dropTimer < interval) break;
		next = { ...next, dropTimer: next.dropTimer - interval };

		const box = next.box;
		if (!box) break;
		// A caixa entra na casa do construtor: explode e a obra acaba.
		if (box.col === next.builder.col && box.row + 1 >= next.builder.row) {
			return {
				...next,
				box: null,
				status: 'over',
				explosion: { row: next.builder.row, col: box.col },
				lastAction: 'A caixa caiu em cima do construtor e explodiu.',
			};
		}
		if (boxBlocked(next.board, box.row + 1, box.col)) {
			next = lockBox(next, random);
			break;
		}
		next = { ...next, box: { ...box, row: box.row + 1 } };
	}

	return next;
}
