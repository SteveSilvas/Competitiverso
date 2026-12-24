/**
 * Caixas: empilhamento com um construtor no chão. As caixas são todas iguais
 * (uma casa cada), caem em colunas sorteadas e descem uma casa por vez. O
 * construtor anda de lado e, com o botão de pegar, arrasta a caixa que está na
 * coluna dele — a caixa continua caindo, nunca sobe. Linha cheia some.
 *
 * O motor é puro: recebe o tempo do quadro e devolve o estado novo, sem React.
 */

export const CAIXAS_COLS = 8;
export const CAIXAS_ROWS = 13;

export type CaixasStatus = 'idle' | 'running' | 'paused' | 'over';

/** 0 é casa vazia; 1 é caixa empilhada. */
export type CaixasBoard = number[][];

/** A caixa que está caindo agora. */
export interface CaixasBox {
	row: number;
	col: number;
}

export interface CaixasState {
	status: CaixasStatus;
	board: CaixasBoard;
	box: CaixasBox | null;
	/** Coluna do construtor, no chão (0..CAIXAS_COLS-1). */
	builder: number;
	/** `true` enquanto o construtor está com a caixa na mão. */
	grabbed: boolean;
	score: number;
	lines: number;
	level: number;
	/** Tempo acumulado até a próxima queda automática. */
	dropTimer: number;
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

export function createCaixasState(): CaixasState {
	return {
		status: 'idle',
		board: emptyCaixasBoard(),
		box: null,
		builder: Math.floor(CAIXAS_COLS / 2),
		grabbed: false,
		score: 0,
		lines: 0,
		level: 1,
		dropTimer: 0,
		lastAction: 'Toque em Jogar: as caixas caem e o construtor as arrasta.',
	};
}

/** Sorteia uma coluna livre e solta uma caixa nova no topo dela. */
function spawnBox(state: CaixasState, random: () => number, action?: string): CaixasState {
	const columns = freeColumns(state.board);
	if (columns.length === 0) {
		return { ...state, status: 'over', box: null, grabbed: false, lastAction: 'A pilha chegou no teto.' };
	}

	const index = Math.min(columns.length - 1, Math.floor(random() * columns.length));
	const col = columns[index];
	return {
		...state,
		box: { row: 0, col },
		grabbed: false,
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
 * Anda uma coluna por passo. Com a caixa na mão ela vem junto, e o passo é
 * recusado quando a caixa não caberia na coluna de destino — o construtor não
 * atravessa a pilha arrastando a caixa.
 */
export function moveBuilder(state: CaixasState, dx: number): CaixasState {
	if (state.status !== 'running' || dx === 0) return state;

	const step = dx > 0 ? 1 : -1;
	let next = state;
	for (let index = 0; index < Math.abs(dx); index += 1) {
		const builder = next.builder + step;
		if (builder < 0 || builder >= CAIXAS_COLS) break;

		const box = next.box;
		if (next.grabbed && box && boxBlocked(next.board, box.row, builder)) break;

		next = {
			...next,
			builder,
			box: next.grabbed && box ? { ...box, col: builder } : box,
		};
	}
	return next;
}

/** Um passo na direção da coluna pedida: o toque na tela chama isto até chegar. */
export function moveBuilderTo(state: CaixasState, col: number): CaixasState {
	const target = Math.max(0, Math.min(CAIXAS_COLS - 1, Math.round(col)));
	if (target === state.builder) return state;
	return moveBuilder(state, target > state.builder ? 1 : -1);
}

/** Pega a caixa que está na coluna do construtor, ou solta a que está na mão. */
export function toggleGrab(state: CaixasState): CaixasState {
	if (state.status !== 'running' || !state.box) return state;
	if (state.grabbed) return { ...state, grabbed: false, lastAction: 'Caixa solta.' };
	if (state.box.col !== state.builder) {
		return { ...state, lastAction: 'Fique embaixo da caixa para pegá-la.' };
	}
	return { ...state, grabbed: true, lastAction: 'Caixa na mão: ande para arrastar.' };
}

/** Linha onde a caixa cai se ninguém mexer nela — desenhada como sombra. */
export function landingRow(state: CaixasState): number | null {
	if (!state.box) return null;
	let row = state.box.row;
	while (!boxBlocked(state.board, row + 1, state.box.col)) row += 1;
	return row;
}

/** Encaixa a caixa no tabuleiro, limpa as linhas cheias e chama a próxima. */
function lockBox(state: CaixasState, random: () => number): CaixasState {
	if (!state.box) return state;

	const board = state.board.map((row) => [...row]);
	board[state.box.row][state.box.col] = 1;

	const fullRows: number[] = [];
	for (let row = 0; row < CAIXAS_ROWS; row += 1) {
		if (board[row].every((cell) => cell !== 0)) fullRows.push(row);
	}

	const kept = board.filter((_, row) => !fullRows.includes(row));
	const cleaned = [
		...Array.from({ length: fullRows.length }, () => Array.from({ length: CAIXAS_COLS }, () => 0)),
		...kept,
	];

	const lines = state.lines + fullRows.length;
	const level = levelFor(lines);
	const score = state.score + CAIXAS_BOX_POINTS + fullRows.length * CAIXAS_LINE_POINTS * state.level;

	const cleared =
		fullRows.length === 0
			? 'Caixa encaixada.'
			: `${fullRows.length} linha${fullRows.length === 1 ? '' : 's'} limpa${fullRows.length === 1 ? '' : 's'}!`;

	const locked: CaixasState = {
		...state,
		board: cleaned,
		box: null,
		grabbed: false,
		score,
		lines,
		level,
		dropTimer: 0,
		lastAction: cleared,
	};

	// Caixa encaixada na primeira linha sem completá-la: a pilha chegou no teto.
	if (cleaned[0].some((cell) => cell !== 0)) {
		return { ...locked, status: 'over', lastAction: 'A pilha chegou no teto.' };
	}

	return spawnBox(locked, random, cleared);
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
		if (boxBlocked(next.board, box.row + 1, box.col)) {
			next = lockBox(next, random);
			break;
		}
		next = { ...next, box: { ...box, row: box.row + 1 } };
	}

	return next;
}
