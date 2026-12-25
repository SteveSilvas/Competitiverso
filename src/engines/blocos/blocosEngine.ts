/**
 * Blocos: o clássico empilhamento de tetraminós num poço de 10x20. O motor é
 * puro — recebe o tempo do quadro e devolve o estado novo, sem React e sem tela
 * — porque a queda, o encaixe e a limpeza de linha são a parte que precisa de
 * teste de verdade.
 */

import { LINE_CLEAR_MS } from '@/constants/lineClear';

export const BLOCOS_COLS = 10;
export const BLOCOS_ROWS = 20;

export const BLOCOS_KINDS = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'] as const;
export type BlocosKind = (typeof BLOCOS_KINDS)[number];

export type BlocosStatus = 'idle' | 'running' | 'paused' | 'over';

/** 0 é casa vazia; 1..7 é o índice da peça em `BLOCOS_KINDS` + 1. */
export type BlocosBoard = number[][];

export interface BlocosPiece {
	kind: BlocosKind;
	/** 0..3, girando no sentido horário. */
	rotation: number;
	/** Linha do canto superior esquerdo da matriz da peça; pode ser negativa no topo. */
	row: number;
	col: number;
}

export interface BlocosCell {
	row: number;
	col: number;
}

/**
 * Linhas cheias que acabaram de sair. O `board` é o quadro do encaixe, com as
 * linhas ainda no lugar: a tela desenha a animação de corte nele e só depois
 * troca pelo `board` de verdade, que já caiu.
 */
export interface BlocosClear {
	rows: number[];
	board: BlocosBoard;
}

export interface BlocosState {
	status: BlocosStatus;
	board: BlocosBoard;
	piece: BlocosPiece | null;
	/** Peça da vez seguinte, mostrada na prévia. */
	next: BlocosKind;
	/** Resto do sorteio 7-bag: cada peça sai uma vez antes de repetir. */
	bag: BlocosKind[];
	score: number;
	lines: number;
	level: number;
	/** Tempo acumulado até a próxima queda automática. */
	dropTimer: number;
	/** Limpeza que acabou de acontecer, só para a animação; `null` no resto do tempo. */
	cleared: BlocosClear | null;
	/** Tempo que falta para a linha sair: enquanto é maior que zero, o jogo está parado. */
	clearTimer: number;
	lastAction: string;
}

/** Pontos por linha limpa de uma vez, antes do multiplicador do nível. */
export const LINE_POINTS = [0, 100, 300, 500, 800];
export const SOFT_DROP_POINTS = 1;
export const HARD_DROP_POINTS = 2;
/** Linhas por nível. */
export const LINES_PER_LEVEL = 10;

const BASE_SHAPES: Record<BlocosKind, number[][]> = {
	I: [[1, 1, 1, 1]],
	O: [
		[1, 1],
		[1, 1],
	],
	T: [
		[0, 1, 0],
		[1, 1, 1],
	],
	S: [
		[0, 1, 1],
		[1, 1, 0],
	],
	Z: [
		[1, 1, 0],
		[0, 1, 1],
	],
	J: [
		[1, 0, 0],
		[1, 1, 1],
	],
	L: [
		[0, 0, 1],
		[1, 1, 1],
	],
};

/** Gira a matriz no sentido horário; matriz retangular troca altura por largura. */
function rotateMatrix(matrix: number[][]): number[][] {
	const rows = matrix.length;
	const cols = matrix[0].length;
	return Array.from({ length: cols }, (_, row) =>
		Array.from({ length: rows }, (__, col) => matrix[rows - 1 - col][row])
	);
}

/** As quatro rotações de cada peça, calculadas uma vez a partir da base. */
const ROTATIONS: Record<BlocosKind, number[][][]> = BLOCOS_KINDS.reduce(
	(acc, kind) => {
		const states = [BASE_SHAPES[kind]];
		for (let index = 1; index < 4; index += 1) states.push(rotateMatrix(states[index - 1]));
		acc[kind] = states;
		return acc;
	},
	{} as Record<BlocosKind, number[][][]>
);

export function matrixOf(piece: BlocosPiece): number[][] {
	const states = ROTATIONS[piece.kind];
	return states[((piece.rotation % 4) + 4) % 4];
}

/** Valor gravado no tabuleiro para esta peça (1..7). */
export function pieceValue(kind: BlocosKind): number {
	return BLOCOS_KINDS.indexOf(kind) + 1;
}

/** Células ocupadas pela peça, já em coordenadas do tabuleiro. */
export function cellsOf(piece: BlocosPiece): BlocosCell[] {
	const cells: BlocosCell[] = [];
	const matrix = matrixOf(piece);
	for (let row = 0; row < matrix.length; row += 1) {
		for (let col = 0; col < matrix[row].length; col += 1) {
			if (matrix[row][col]) cells.push({ row: piece.row + row, col: piece.col + col });
		}
	}
	return cells;
}

export function emptyBoard(): BlocosBoard {
	return Array.from({ length: BLOCOS_ROWS }, () => Array.from({ length: BLOCOS_COLS }, () => 0));
}

function shuffle(kinds: BlocosKind[], random: () => number): BlocosKind[] {
	const pool = [...kinds];
	for (let index = pool.length - 1; index > 0; index -= 1) {
		const swap = Math.floor(random() * (index + 1));
		[pool[index], pool[swap]] = [pool[swap], pool[index]];
	}
	return pool;
}

/** Tira a próxima peça do saco; saco vazio é reembaralhado com as sete. */
function drawKind(bag: BlocosKind[], random: () => number): { kind: BlocosKind; bag: BlocosKind[] } {
	const pool = bag.length > 0 ? bag : shuffle([...BLOCOS_KINDS], random);
	return { kind: pool[0], bag: pool.slice(1) };
}

function spawnPiece(state: BlocosState, random: () => number): BlocosState {
	const width = matrixOf({ kind: state.next, rotation: 0, row: 0, col: 0 })[0].length;
	const piece: BlocosPiece = {
		kind: state.next,
		rotation: 0,
		row: 0,
		col: Math.floor((BLOCOS_COLS - width) / 2),
	};
	const following = drawKind(state.bag, random);

	if (collides(state.board, piece)) {
		return {
			...state,
			piece: null,
			status: 'over',
			next: following.kind,
			bag: following.bag,
			lastAction: 'A pilha chegou no topo.',
		};
	}

	return {
		...state,
		piece,
		next: following.kind,
		bag: following.bag,
		dropTimer: 0,
		lastAction: `Peça ${piece.kind} na área.`,
	};
}

export function createBlocosState(random: () => number = Math.random): BlocosState {
	const first = drawKind([], random);
	const second = drawKind(first.bag, random);
	return {
		status: 'idle',
		board: emptyBoard(),
		piece: null,
		next: second.kind,
		bag: second.bag,
		score: 0,
		lines: 0,
		level: 1,
		dropTimer: 0,
		cleared: null,
		clearTimer: 0,
		lastAction: 'Toque em Jogar para começar a empilhar.',
	};
}

/** Velocidade da queda automática: cada nível desce 70 ms mais rápido, com piso. */
export function gravityMs(level: number): number {
	return Math.max(80, 800 - (Math.max(1, level) - 1) * 70);
}

export function levelFor(lines: number): number {
	return 1 + Math.floor(lines / LINES_PER_LEVEL);
}

export function collides(board: BlocosBoard, piece: BlocosPiece): boolean {
	return cellsOf(piece).some(({ row, col }) => {
		if (col < 0 || col >= BLOCOS_COLS) return true;
		if (row >= BLOCOS_ROWS) return true;
		// Acima do teto é espaço livre: a peça nasce parcialmente fora do poço.
		if (row < 0) return false;
		return board[row][col] !== 0;
	});
}

export function startBlocos(state: BlocosState, random: () => number = Math.random): BlocosState {
	if (state.status === 'running') return state;
	if (state.status === 'paused') return { ...state, status: 'running', lastAction: 'De volta ao poço.' };
	return spawnPiece({ ...createBlocosState(random), status: 'running' }, random);
}

export function toggleBlocosPause(state: BlocosState): BlocosState {
	if (state.status === 'running') return { ...state, status: 'paused', lastAction: 'Partida pausada.' };
	if (state.status === 'paused') return { ...state, status: 'running', lastAction: 'De volta ao poço.' };
	return state;
}

export function moveBlocos(state: BlocosState, dx: number): BlocosState {
	if (state.status !== 'running' || !state.piece || dx === 0 || state.cleared) return state;

	// Anda casa por casa: o arrasto grande para na parede em vez de ser recusado.
	const direction = dx > 0 ? 1 : -1;
	let piece = state.piece;
	let moved = false;
	for (let step = 0; step < Math.abs(dx); step += 1) {
		const candidate = { ...piece, col: piece.col + direction };
		if (collides(state.board, candidate)) break;
		piece = candidate;
		moved = true;
	}
	return moved ? { ...state, piece } : state;
}

/**
 * Gira a peça. Encostada na parede ou no chão, a rotação tenta deslizar para o
 * lado (o "wall kick"): sem isso a peça ficaria travada virada para o lado.
 */
export function rotateBlocos(state: BlocosState, direction: 1 | -1 = 1): BlocosState {
	if (state.status !== 'running' || !state.piece || state.cleared) return state;
	const rotation = (state.piece.rotation + (direction === 1 ? 1 : 3)) % 4;

	for (const offset of [0, 1, -1, 2, -2]) {
		const candidate = { ...state.piece, rotation, col: state.piece.col + offset };
		if (!collides(state.board, candidate)) return { ...state, piece: candidate };
	}
	// Sem encaixe nem deslizando: a peça continua como estava.
	return state;
}

/** Posição da queda se a peça caísse agora — desenhada como fantasma. */
export function ghostPiece(state: BlocosState): BlocosPiece | null {
	if (!state.piece) return null;
	let ghost = state.piece;
	while (!collides(state.board, { ...ghost, row: ghost.row + 1 })) {
		ghost = { ...ghost, row: ghost.row + 1 };
	}
	return ghost;
}

/** Grava a peça no tabuleiro, limpa as linhas cheias e chama a próxima. */
function lockPiece(state: BlocosState, random: () => number): BlocosState {
	if (!state.piece) return state;

	const value = pieceValue(state.piece.kind);
	const board = state.board.map((row) => [...row]);
	for (const { row, col } of cellsOf(state.piece)) {
		if (row >= 0 && row < BLOCOS_ROWS) board[row][col] = value;
	}

	const fullRows: number[] = [];
	for (let row = 0; row < BLOCOS_ROWS; row += 1) {
		if (board[row].every((cell) => cell !== 0)) fullRows.push(row);
	}

	const kept = board.filter((_, row) => !fullRows.includes(row));
	const cleaned = [
		...Array.from({ length: fullRows.length }, () => Array.from({ length: BLOCOS_COLS }, () => 0)),
		...kept,
	];

	const lines = state.lines + fullRows.length;
	const score = state.score + LINE_POINTS[fullRows.length] * state.level;
	const level = levelFor(lines);
	const action =
		fullRows.length === 0
			? 'Peça encaixada.'
			: fullRows.length === 4
				? 'Quatro linhas de uma vez!'
				: `${fullRows.length} linha${fullRows.length === 1 ? '' : 's'} limpa${fullRows.length === 1 ? '' : 's'}.`;

	return spawnPiece(
		{
			...state,
			board: cleaned,
			piece: null,
			lines,
			score,
			level,
			// O quadro do encaixe fica guardado: é nele que a tela anima o corte.
			cleared: fullRows.length > 0 ? { rows: fullRows, board } : null,
			clearTimer: fullRows.length > 0 ? LINE_CLEAR_MS : 0,
			lastAction: action,
		},
		random
	);
}

/** Desce uma linha; sem espaço, a peça encaixa. */
export function softDropBlocos(state: BlocosState, random: () => number = Math.random): BlocosState {
	if (state.status !== 'running' || !state.piece || state.cleared) return state;
	const dropped = { ...state.piece, row: state.piece.row + 1 };
	if (collides(state.board, dropped)) return lockPiece(state, random);
	return { ...state, piece: dropped, score: state.score + SOFT_DROP_POINTS };
}

/** Queda instantânea até o fundo, com pontos por linha percorrida. */
export function hardDropBlocos(state: BlocosState, random: () => number = Math.random): BlocosState {
	if (state.status !== 'running' || !state.piece || state.cleared) return state;
	let piece = state.piece;
	let distance = 0;
	while (!collides(state.board, { ...piece, row: piece.row + 1 })) {
		piece = { ...piece, row: piece.row + 1 };
		distance += 1;
	}
	return lockPiece({ ...state, piece, score: state.score + distance * HARD_DROP_POINTS }, random);
}

/**
 * Relógio do jogo: acumula o tempo do quadro e desce uma linha a cada
 * `gravityMs(level)`. Um quadro longo (aba em segundo plano) não atravessa o
 * poço inteiro de uma vez: processa no máximo 40 passos por chamada.
 *
 * Enquanto uma linha está saindo, o relógio só gasta o tempo do corte: é o
 * intervalo em que o jogo fica parado, com a linha piscando na tela.
 */
export function stepBlocos(state: BlocosState, dtMs: number, random: () => number = Math.random): BlocosState {
	// O corte termina mesmo sem partida rodando: a peça nova pode não caber
	// justamente no encaixe que limpou linha, e a tela ficaria presa na animação.
	if (state.cleared) {
		const left = state.clearTimer - Math.max(0, dtMs);
		return left > 0 ? { ...state, clearTimer: left } : { ...state, clearTimer: 0, cleared: null };
	}

	if (state.status !== 'running') return state;
	if (!state.piece) return state;

	let next: BlocosState = { ...state, dropTimer: state.dropTimer + Math.max(0, dtMs) };
	const interval = gravityMs(next.level);

	for (let step = 0; step < 40; step += 1) {
		if (next.dropTimer < interval) break;
		next = { ...next, dropTimer: next.dropTimer - interval };

		const piece = next.piece;
		if (!piece) break;
		if (collides(next.board, { ...piece, row: piece.row + 1 })) {
			next = lockPiece(next, random);
			break;
		}
		next = { ...next, piece: { ...piece, row: piece.row + 1 } };
	}

	return next;
}
