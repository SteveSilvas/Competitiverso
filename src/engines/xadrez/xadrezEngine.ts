export type Color = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type GameStatus = 'playing' | 'check' | 'checkmate' | 'stalemate' | 'draw';
export type DrawReason = 'material' | 'fifty-moves' | 'repetition';

export interface Piece {
	type: PieceType;
	color: Color;
}

export interface Pos {
	r: number;
	c: number;
}

export interface Move {
	from: Pos;
	to: Pos;
	isEnPassant?: boolean;
	isCastle?: 'kingside' | 'queenside';
	promotion?: PieceType;
}

export interface CastlingRights {
	wK: boolean;
	wQ: boolean;
	bK: boolean;
	bQ: boolean;
}

export interface GameState {
	board: (Piece | null)[][];
	turn: Color;
	castling: CastlingRights;
	enPassant: Pos | null;
	status: GameStatus;
	winner: Color | null;
	drawReason: DrawReason | null;
	lastMove: Move | null;
	halfmoveClock: number;
	positionHistory: string[];
	moveHistory: Move[];
}

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
export const PROMOTION_CHOICES: PieceType[] = ['q', 'r', 'b', 'n'];

const PIECE_VALUES: Record<PieceType, number> = {
	p: 100,
	n: 320,
	b: 330,
	r: 500,
	q: 900,
	k: 0,
};

const MATE_SCORE = 100000;

const KNIGHT_JUMPS: Pos[] = [
	{ r: -2, c: -1 },
	{ r: -2, c: 1 },
	{ r: -1, c: -2 },
	{ r: -1, c: 2 },
	{ r: 1, c: -2 },
	{ r: 1, c: 2 },
	{ r: 2, c: -1 },
	{ r: 2, c: 1 },
];

const KING_STEPS: Pos[] = [
	{ r: -1, c: -1 },
	{ r: -1, c: 0 },
	{ r: -1, c: 1 },
	{ r: 0, c: -1 },
	{ r: 0, c: 1 },
	{ r: 1, c: -1 },
	{ r: 1, c: 0 },
	{ r: 1, c: 1 },
];

const ROOK_DIRS: Pos[] = [
	{ r: -1, c: 0 },
	{ r: 1, c: 0 },
	{ r: 0, c: -1 },
	{ r: 0, c: 1 },
];

const BISHOP_DIRS: Pos[] = [
	{ r: -1, c: -1 },
	{ r: -1, c: 1 },
	{ r: 1, c: -1 },
	{ r: 1, c: 1 },
];

export function inBounds(r: number, c: number): boolean {
	return r >= 0 && r < 8 && c >= 0 && c < 8;
}

export function cloneBoard(board: (Piece | null)[][]): (Piece | null)[][] {
	return board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

export function squareName(pos: Pos): string {
	return `${FILES[pos.c]}${8 - pos.r}`;
}

function pieceAt(board: (Piece | null)[][], r: number, c: number): Piece | null {
	return inBounds(r, c) ? board[r][c] : null;
}

export function createInitialChessState(): GameState {
	const backRank = (color: Color): (Piece | null)[] =>
		(['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'] as PieceType[]).map((type) => ({
			type,
			color,
		}));

	const pawnRow = (color: Color): (Piece | null)[] =>
		Array.from({ length: 8 }, () => ({ type: 'p' as PieceType, color }));

	const board: (Piece | null)[][] = [
		backRank('b'),
		pawnRow('b'),
		Array(8).fill(null),
		Array(8).fill(null),
		Array(8).fill(null),
		Array(8).fill(null),
		pawnRow('w'),
		backRank('w'),
	];

	const state: GameState = {
		board,
		turn: 'w',
		castling: { wK: true, wQ: true, bK: true, bQ: true },
		enPassant: null,
		status: 'playing',
		winner: null,
		drawReason: null,
		lastMove: null,
		halfmoveClock: 0,
		positionHistory: [],
		moveHistory: [],
	};

	return { ...state, positionHistory: [positionKey(state)] };
}

function positionKey(state: GameState): string {
	const rows = state.board
		.map((row) =>
			row
				.map((piece) =>
					piece ? (piece.color === 'w' ? piece.type.toUpperCase() : piece.type) : '.'
				)
				.join('')
		)
		.join('/');
	const { wK, wQ, bK, bQ } = state.castling;
	const castling = `${wK ? 'K' : ''}${wQ ? 'Q' : ''}${bK ? 'k' : ''}${bQ ? 'q' : ''}` || '-';
	const enPassant = state.enPassant ? squareName(state.enPassant) : '-';

	return `${rows} ${state.turn} ${castling} ${enPassant}`;
}

/**
 * Checa ataque direto na casa: olha de dentro para fora (peões, cavalos, rei e
 * as quatro direções de torre/bispo) em vez de gerar os movimentos de todas as
 * peças do tabuleiro.
 */
export function isSquareAttacked(
	board: (Piece | null)[][],
	target: Pos,
	by: Color
): boolean {
	const { r, c } = target;

	const pawnRow = by === 'w' ? r + 1 : r - 1;
	for (const dc of [-1, 1]) {
		const piece = pieceAt(board, pawnRow, c + dc);
		if (piece && piece.color === by && piece.type === 'p') return true;
	}

	for (const jump of KNIGHT_JUMPS) {
		const piece = pieceAt(board, r + jump.r, c + jump.c);
		if (piece && piece.color === by && piece.type === 'n') return true;
	}

	for (const step of KING_STEPS) {
		const piece = pieceAt(board, r + step.r, c + step.c);
		if (piece && piece.color === by && piece.type === 'k') return true;
	}

	for (const dir of ROOK_DIRS) {
		let nr = r + dir.r;
		let nc = c + dir.c;
		while (inBounds(nr, nc)) {
			const piece = board[nr][nc];
			if (piece) {
				if (piece.color === by && (piece.type === 'r' || piece.type === 'q')) return true;
				break;
			}
			nr += dir.r;
			nc += dir.c;
		}
	}

	for (const dir of BISHOP_DIRS) {
		let nr = r + dir.r;
		let nc = c + dir.c;
		while (inBounds(nr, nc)) {
			const piece = board[nr][nc];
			if (piece) {
				if (piece.color === by && (piece.type === 'b' || piece.type === 'q')) return true;
				break;
			}
			nr += dir.r;
			nc += dir.c;
		}
	}

	return false;
}

export function findKing(board: (Piece | null)[][], color: Color): Pos | null {
	for (let r = 0; r < 8; r++) {
		for (let c = 0; c < 8; c++) {
			const piece = board[r][c];
			if (piece && piece.type === 'k' && piece.color === color) return { r, c };
		}
	}
	return null;
}

export function isKingInCheck(board: (Piece | null)[][], color: Color): boolean {
	const king = findKing(board, color);
	if (!king) return false;
	return isSquareAttacked(board, king, color === 'w' ? 'b' : 'w');
}

function pseudoMoves(state: GameState, pos: Pos): Move[] {
	const piece = state.board[pos.r][pos.c];
	if (!piece) return [];

	const moves: Move[] = [];
	const { r, c } = pos;
	const { color, type } = piece;
	const enemy: Color = color === 'w' ? 'b' : 'w';

	const push = (nr: number, nc: number, extra?: Partial<Move>) => {
		moves.push({ from: pos, to: { r: nr, c: nc }, ...extra });
	};

	const addSlideMoves = (dirs: Pos[]) => {
		for (const dir of dirs) {
			let nr = r + dir.r;
			let nc = c + dir.c;
			while (inBounds(nr, nc)) {
				const target = state.board[nr][nc];
				if (!target) {
					push(nr, nc);
				} else {
					if (target.color === enemy) push(nr, nc);
					break;
				}
				nr += dir.r;
				nc += dir.c;
			}
		}
	};

	if (type === 'p') {
		const dir = color === 'w' ? -1 : 1;
		const startRow = color === 'w' ? 6 : 1;
		const promoRow = color === 'w' ? 0 : 7;

		const addPawnMove = (nr: number, nc: number, extra?: Partial<Move>) => {
			if (nr === promoRow) {
				for (const promotion of PROMOTION_CHOICES) push(nr, nc, { ...extra, promotion });
			} else {
				push(nr, nc, extra);
			}
		};

		if (inBounds(r + dir, c) && !state.board[r + dir][c]) {
			addPawnMove(r + dir, c);
			if (r === startRow && !state.board[r + dir * 2][c]) {
				push(r + dir * 2, c);
			}
		}

		for (const dc of [-1, 1]) {
			const nr = r + dir;
			const nc = c + dc;
			if (!inBounds(nr, nc)) continue;

			const target = state.board[nr][nc];
			if (target && target.color === enemy) {
				addPawnMove(nr, nc);
			} else if (
				!target &&
				state.enPassant &&
				state.enPassant.r === nr &&
				state.enPassant.c === nc
			) {
				push(nr, nc, { isEnPassant: true });
			}
		}
	}

	if (type === 'n') {
		for (const jump of KNIGHT_JUMPS) {
			const nr = r + jump.r;
			const nc = c + jump.c;
			if (!inBounds(nr, nc)) continue;
			const target = state.board[nr][nc];
			if (!target || target.color === enemy) push(nr, nc);
		}
	}

	if (type === 'b' || type === 'q') addSlideMoves(BISHOP_DIRS);
	if (type === 'r' || type === 'q') addSlideMoves(ROOK_DIRS);

	if (type === 'k') {
		for (const step of KING_STEPS) {
			const nr = r + step.r;
			const nc = c + step.c;
			if (!inBounds(nr, nc)) continue;
			const target = state.board[nr][nc];
			if (!target || target.color === enemy) push(nr, nc);
		}

		const row = color === 'w' ? 7 : 0;
		const kingSide = color === 'w' ? state.castling.wK : state.castling.bK;
		const queenSide = color === 'w' ? state.castling.wQ : state.castling.bQ;
		if (r !== row || c !== 4 || isKingInCheck(state.board, color)) return moves;

		const hasRook = (col: number) => {
			const rook = state.board[row][col];
			return Boolean(rook && rook.type === 'r' && rook.color === color);
		};

		if (
			kingSide &&
			hasRook(7) &&
			!state.board[row][5] &&
			!state.board[row][6] &&
			!isSquareAttacked(state.board, { r: row, c: 5 }, enemy) &&
			!isSquareAttacked(state.board, { r: row, c: 6 }, enemy)
		) {
			push(row, 6, { isCastle: 'kingside' });
		}

		if (
			queenSide &&
			hasRook(0) &&
			!state.board[row][1] &&
			!state.board[row][2] &&
			!state.board[row][3] &&
			!isSquareAttacked(state.board, { r: row, c: 3 }, enemy) &&
			!isSquareAttacked(state.board, { r: row, c: 2 }, enemy)
		) {
			push(row, 2, { isCastle: 'queenside' });
		}
	}

	return moves;
}

function applyMoveRaw(state: GameState, move: Move): GameState {
	const board = cloneBoard(state.board);
	const piece = board[move.from.r][move.from.c];
	if (!piece) return state;

	board[move.from.r][move.from.c] = null;

	if (move.isEnPassant) {
		board[move.from.r][move.to.c] = null;
	}

	if (move.isCastle === 'kingside') {
		board[move.from.r][5] = board[move.from.r][7];
		board[move.from.r][7] = null;
	} else if (move.isCastle === 'queenside') {
		board[move.from.r][3] = board[move.from.r][0];
		board[move.from.r][0] = null;
	}

	const captured = board[move.to.r][move.to.c];

	board[move.to.r][move.to.c] = move.promotion
		? { type: move.promotion, color: piece.color }
		: piece;

	const castling: CastlingRights = { ...state.castling };
	if (piece.type === 'k') {
		if (piece.color === 'w') {
			castling.wK = false;
			castling.wQ = false;
		} else {
			castling.bK = false;
			castling.bQ = false;
		}
	}
	// O direito de roque também cai quando a torre sai da casa ou é capturada nela.
	const corners: Record<string, keyof CastlingRights> = {
		'7:0': 'wQ',
		'7:7': 'wK',
		'0:0': 'bQ',
		'0:7': 'bK',
	};
	for (const pos of [move.from, move.to]) {
		const right = corners[`${pos.r}:${pos.c}`];
		if (right) castling[right] = false;
	}

	let enPassant: Pos | null = null;
	if (piece.type === 'p' && Math.abs(move.to.r - move.from.r) === 2) {
		enPassant = { r: (move.from.r + move.to.r) / 2, c: move.from.c };
	}

	const isCapture = Boolean(captured) || Boolean(move.isEnPassant);
	const halfmoveClock = piece.type === 'p' || isCapture ? 0 : state.halfmoveClock + 1;

	return {
		...state,
		board,
		turn: piece.color === 'w' ? 'b' : 'w',
		castling,
		enPassant,
		lastMove: move,
		halfmoveClock,
		moveHistory: [...state.moveHistory, move],
	};
}

export function getLegalMoves(state: GameState, pos: Pos): Move[] {
	const piece = state.board[pos.r][pos.c];
	if (!piece) return [];

	return pseudoMoves(state, pos).filter((move) => {
		const next = applyMoveRaw(state, move);
		return !isKingInCheck(next.board, piece.color);
	});
}

export function getAllLegalMoves(state: GameState, color: Color = state.turn): Move[] {
	const moves: Move[] = [];

	for (let r = 0; r < 8; r++) {
		for (let c = 0; c < 8; c++) {
			const piece = state.board[r][c];
			if (!piece || piece.color !== color) continue;

			for (const move of pseudoMoves(state, { r, c })) {
				const next = applyMoveRaw(state, move);
				if (!isKingInCheck(next.board, color)) moves.push(move);
			}
		}
	}

	return moves;
}

export function isInsufficientMaterial(board: (Piece | null)[][]): boolean {
	const pieces: { piece: Piece; r: number; c: number }[] = [];

	for (let r = 0; r < 8; r++) {
		for (let c = 0; c < 8; c++) {
			const piece = board[r][c];
			if (piece && piece.type !== 'k') pieces.push({ piece, r, c });
		}
	}

	if (pieces.length === 0) return true;
	if (pieces.length === 1 && (pieces[0].piece.type === 'b' || pieces[0].piece.type === 'n')) {
		return true;
	}
	if (
		pieces.length === 2 &&
		pieces.every((entry) => entry.piece.type === 'b') &&
		pieces[0].piece.color !== pieces[1].piece.color
	) {
		return (pieces[0].r + pieces[0].c) % 2 === (pieces[1].r + pieces[1].c) % 2;
	}

	return false;
}

export function getGameStatus(state: GameState): {
	status: GameStatus;
	drawReason: DrawReason | null;
} {
	const inCheck = isKingInCheck(state.board, state.turn);
	const hasMoves = getAllLegalMoves(state, state.turn).length > 0;

	if (!hasMoves) {
		return { status: inCheck ? 'checkmate' : 'stalemate', drawReason: null };
	}
	if (isInsufficientMaterial(state.board)) {
		return { status: 'draw', drawReason: 'material' };
	}
	if (state.halfmoveClock >= 100) {
		return { status: 'draw', drawReason: 'fifty-moves' };
	}

	return { status: inCheck ? 'check' : 'playing', drawReason: null };
}

export function makeMove(state: GameState, move: Move): GameState {
	const piece = state.board[move.from.r][move.from.c];
	if (!piece || piece.color !== state.turn) return state;

	const next = applyMoveRaw(state, move);
	const { status, drawReason } = getGameStatus(next);

	const key = positionKey(next);
	const positionHistory = [...next.positionHistory, key];
	const repetitions = positionHistory.filter((entry) => entry === key).length;
	const repeated = repetitions >= 3 && (status === 'playing' || status === 'check');
	const finalStatus: GameStatus = repeated ? 'draw' : status;

	return {
		...next,
		status: finalStatus,
		winner: finalStatus === 'checkmate' ? piece.color : null,
		drawReason: finalStatus === 'draw' ? (repeated ? 'repetition' : drawReason) : null,
		positionHistory,
	};
}

export function undoLastMove(state: GameState): GameState {
	const history = state.moveHistory.slice(0, -1);
	let next = createInitialChessState();

	for (const move of history) {
		next = makeMove(next, move);
	}

	return next;
}

export function isGameOver(state: GameState): boolean {
	return state.status === 'checkmate' || state.status === 'stalemate' || state.status === 'draw';
}

/** Soma de material (sem o rei) — usada para mostrar a vantagem na tela. */
export function materialScore(board: (Piece | null)[][], color: Color): number {
	let score = 0;

	for (const row of board) {
		for (const piece of row) {
			if (!piece || piece.color !== color) continue;
			score += PIECE_VALUES[piece.type];
		}
	}

	return score;
}

function centerBonus(r: number, c: number): number {
	const distance = Math.max(Math.abs(r - 3.5), Math.abs(c - 3.5));
	return Math.round((3.5 - distance) * 4);
}

/** Avaliação material + bônus de centro, do ponto de vista de `color`. */
export function evaluateBoard(board: (Piece | null)[][], color: Color): number {
	let score = 0;

	for (let r = 0; r < 8; r++) {
		for (let c = 0; c < 8; c++) {
			const piece = board[r][c];
			if (!piece) continue;

			const sign = piece.color === 'w' ? 1 : -1;
			let value = PIECE_VALUES[piece.type];

			if (piece.type === 'n' || piece.type === 'b') value += centerBonus(r, c);
			if (piece.type === 'p') {
				const advance = piece.color === 'w' ? 6 - r : r - 1;
				value += advance * 6;
			}

			score += sign * value;
		}
	}

	return color === 'w' ? score : -score;
}

function orderMoves(state: GameState, moves: Move[]): Move[] {
	const score = (move: Move) => {
		const target = state.board[move.to.r][move.to.c];
		const attacker = state.board[move.from.r][move.from.c];
		let value = 0;

		if (target) value += PIECE_VALUES[target.type] * 10 - PIECE_VALUES[attacker?.type ?? 'p'];
		if (move.isEnPassant) value += PIECE_VALUES.p * 10;
		if (move.promotion) value += PIECE_VALUES[move.promotion];

		return value;
	};

	return [...moves].sort((a, b) => score(b) - score(a));
}

function negamax(
	state: GameState,
	depth: number,
	alpha: number,
	beta: number,
	perspective: Color
): number {
	const moves = getAllLegalMoves(state, state.turn);

	if (moves.length === 0) {
		return isKingInCheck(state.board, state.turn) ? -MATE_SCORE - depth : 0;
	}
	if (depth === 0) {
		return evaluateBoard(state.board, perspective);
	}

	let best = -Infinity;
	let localAlpha = alpha;

	for (const move of orderMoves(state, moves)) {
		const next = applyMoveRaw(state, move);
		const score = -negamax(
			next,
			depth - 1,
			-beta,
			-localAlpha,
			perspective === 'w' ? 'b' : 'w'
		);
		if (score > best) best = score;
		if (best > localAlpha) localAlpha = best;
		if (localAlpha >= beta) break;
	}

	return best;
}

/**
 * Bot com busca negamax (2 lances por padrão) e poda alpha-beta. Empates de
 * avaliação são desempatados aleatoriamente para as partidas não repetirem a
 * mesma abertura.
 */
export function chooseBotMove(state: GameState, depth = 2): Move | null {
	const moves = getAllLegalMoves(state, state.turn);
	if (moves.length === 0) return null;

	const perspective = state.turn;
	const opponent: Color = perspective === 'w' ? 'b' : 'w';
	const scored: { move: Move; score: number }[] = [];

	for (const move of orderMoves(state, moves)) {
		const next = applyMoveRaw(state, move);
		const score = -negamax(next, depth - 1, -Infinity, Infinity, opponent);
		scored.push({ move, score });
	}

	const bestScore = Math.max(...scored.map((entry) => entry.score));
	const candidates = scored.filter((entry) => entry.score >= bestScore - 10);

	return candidates[Math.floor(Math.random() * candidates.length)].move;
}
