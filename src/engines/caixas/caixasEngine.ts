/**
 * Caixas: empilhamento com um construtor dentro do poço. As caixas são todas
 * iguais (uma casa cada), caem em colunas sorteadas e descem uma casa por vez.
 * O construtor ocupa uma casa do poço, anda de lado — caindo quando sai da
 * pilha — e sobe uma casa por vez para andar em cima das caixas. Ele pega a
 * caixa que está acima dele e a carrega na cabeça, uma por vez; ao largar, a
 * caixa cai na frente dele (ou atrás, quando na frente não cabe).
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

export interface CaixasState {
	status: CaixasStatus;
	board: CaixasBoard;
	box: CaixasBox | null;
	builder: CaixasBuilder;
	/** Direção em que ele olha: a caixa largada cai na frente, ou atrás sem espaço. */
	facing: 1 | -1;
	/** `true` enquanto a caixa está na cabeça do construtor. */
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
		grabbed: false,
		score: 0,
		lines: 0,
		level: 1,
		dropTimer: 0,
		lastAction: 'Toque em Jogar: ande, suba e pegue a caixa que vem por cima.',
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
 * Anda uma coluna por passo, virando a cara para o lado do passo — é para lá
 * que a caixa na cabeça cai quando ele larga. Passo recusado: caixa empilhada
 * na casa de destino, beirada do poço ou — carregando — caixa sem espaço na
 * cabeça depois do passo. Depois de andar ele cai até apoiar.
 */
export function moveBuilder(state: CaixasState, dx: number): CaixasState {
	if (state.status !== 'running' || dx === 0) return state;

	const step = dx > 0 ? 1 : -1;
	let next = state;
	for (let index = 0; index < Math.abs(dx); index += 1) {
		const { row, col } = next.builder;
		const target = col + step;
		if (!freeForBuilder(next.board, row, target)) break;
		if (next.grabbed && !freeForBuilder(next.board, row - 1, target)) break;

		next = settleBuilder({
			...next,
			facing: step,
			builder: { row, col: target },
			box: next.grabbed ? { row, col: target } : next.box,
		});
		// Com a caixa na cabeça ela desce junto quando ele cai do degrau.
		if (next.grabbed && next.box) next = { ...next, box: { row: next.builder.row - 1, col: target } };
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
 * novo — o apoio vem do passo que dá em cima da caixa —, e com a caixa na
 * cabeça o pulo é recusado (caixa não sobe).
 */
export function climbBuilder(state: CaixasState): CaixasState {
	if (state.status !== 'running') return state;
	if (state.grabbed) return { ...state, lastAction: 'Largue a caixa para subir.' };

	const { row, col } = state.builder;
	if (row <= 0) return { ...state, lastAction: 'Teto da obra.' };
	if (!freeForBuilder(state.board, row - 1, col)) return { ...state, lastAction: 'Tem caixa em cima.' };

	return { ...state, builder: { row: row - 1, col }, lastAction: 'Subiu uma casa.' };
}

/**
 * Coluna em que a caixa cai ao ser largada: na frente dele. Sem espaço na
 * cabeça ali, atrás; sem espaço nos dois lados, `null`.
 */
export function releaseColumn(state: CaixasState): number | null {
	const { row, col } = state.builder;
	const head = row - 1;
	if (freeForBuilder(state.board, head, col + state.facing)) return col + state.facing;
	if (freeForBuilder(state.board, head, col - state.facing)) return col - state.facing;
	return null;
}

/** Larga a caixa da cabeça: ela cai na frente dele, ou atrás quando não cabe. */
export function releaseBox(state: CaixasState): CaixasState {
	if (state.status !== 'running' || !state.box || !state.grabbed) return state;

	const column = releaseColumn(state);
	if (column === null) return { ...state, lastAction: 'Sem espaço para largar a caixa.' };

	const behind = column !== state.builder.col + state.facing;
	return {
		...state,
		box: { row: state.builder.row - 1, col: column },
		grabbed: false,
		dropTimer: 0,
		lastAction: behind ? 'Caixa largada atrás: na frente não cabia.' : 'Caixa largada na frente.',
	};
}

/**
 * Pega a caixa que está acima dele na própria coluna — ela vai para a cabeça —
 * ou larga a que está lá. Ele carrega uma caixa por vez.
 */
export function toggleGrab(state: CaixasState): CaixasState {
	if (state.status !== 'running' || !state.box) return state;
	if (state.grabbed) return releaseBox(state);

	if (state.box.col !== state.builder.col || state.box.row >= state.builder.row) {
		return { ...state, lastAction: 'Fique embaixo da caixa, na coluna dela, para pegá-la.' };
	}
	return {
		...state,
		box: { row: state.builder.row - 1, col: state.builder.col },
		grabbed: true,
		dropTimer: 0,
		lastAction: 'Caixa na cabeça: ande e largue na frente dele.',
	};
}

/** Linha onde a caixa cai se ninguém mexer nela — desenhada como sombra. */
export function landingRow(state: CaixasState): number | null {
	if (!state.box) return null;
	let row = state.box.row;
	while (!boxBlocked(state.board, row + 1, state.box.col)) row += 1;
	return row;
}

/**
 * Casa da sombra: a queda da caixa livre ou, com a caixa na cabeça, onde ela
 * para depois de largada.
 */
export function shadowTarget(state: CaixasState): { row: number; col: number } | null {
	if (!state.box) return null;

	if (!state.grabbed) {
		const row = landingRow(state);
		return row === null ? null : { row, col: state.box.col };
	}

	const col = releaseColumn(state);
	if (col === null) return null;
	let row = state.builder.row - 1;
	while (!boxBlocked(state.board, row + 1, col)) row += 1;
	return { row, col };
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

	const locked: CaixasState = settleBuilder({
		...state,
		board: cleaned,
		box: null,
		grabbed: false,
		score,
		lines,
		level,
		dropTimer: 0,
		lastAction: cleared,
	});

	// Caixa encaixada na primeira linha sem completá-la: a pilha chegou no teto.
	if (cleaned[0].some((cell) => cell !== 0)) {
		return { ...locked, status: 'over', lastAction: 'A pilha chegou no teto.' };
	}

	return spawnBox(locked, random, cleared);
}

/**
 * Relógio do jogo: acumula o tempo do quadro e desce uma casa a cada
 * `fallMs(level)`. Com a caixa na cabeça o relógio não mexe nela — ela só cai
 * quando ele larga. Um quadro longo processa no máximo 40 passos.
 */
export function stepCaixas(state: CaixasState, dtMs: number, random: () => number = Math.random): CaixasState {
	if (state.status !== 'running' || !state.box || state.grabbed) return state;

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
