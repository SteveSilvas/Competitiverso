import {
	CastlingRights,
	Color,
	DrawReason,
	GameState,
	GameStatus,
	Move,
	PROMOTION_CHOICES,
	Piece,
	PieceType,
	Pos,
	createInitialChessState,
	getLegalMoves,
	isGameOver,
	makeMove,
} from '@/engines/xadrez/xadrezEngine';

export const PROTOCOL_VERSION = 1;
/** Nome do serviço anunciado/descoberto: os dois celulares precisam usar o mesmo. */
export const ROOM_SERVICE = 'competitiverso-xadrez';

export type Seat = 'HOST' | 'GUEST';

export type XadrezMessage =
	| { v: 1; t: 'MOVE'; move: Move }
	| { v: 1; t: 'STATE'; state: GameState }
	| { v: 1; t: 'RESTART' };

/** O anfitrião joga com as brancas e o convidado com as pretas. */
export function colorForSeat(seat: Seat): Color {
	return seat === 'HOST' ? 'w' : 'b';
}

const PIECE_TYPES: PieceType[] = ['p', 'n', 'b', 'r', 'q', 'k'];
const STATUSES: GameStatus[] = ['playing', 'check', 'checkmate', 'stalemate', 'draw'];
const DRAW_REASONS: DrawReason[] = ['material', 'fifty-moves', 'repetition'];

function isPos(value: unknown): value is Pos {
	if (!value || typeof value !== 'object') return false;
	const { r, c } = value as Pos;
	return Number.isInteger(r) && Number.isInteger(c) && r >= 0 && r < 8 && c >= 0 && c < 8;
}

function isColor(value: unknown): value is Color {
	return value === 'w' || value === 'b';
}

function isPiece(value: unknown): boolean {
	if (value === null) return true;
	if (!value || typeof value !== 'object') return false;
	const piece = value as Piece;
	return isColor(piece.color) && PIECE_TYPES.includes(piece.type);
}

function isBoard(value: unknown): boolean {
	if (!Array.isArray(value) || value.length !== 8) return false;
	return value.every((row) => Array.isArray(row) && row.length === 8 && row.every(isPiece));
}

function isCastling(value: unknown): value is CastlingRights {
	if (!value || typeof value !== 'object') return false;
	const rights = value as CastlingRights;
	return [rights.wK, rights.wQ, rights.bK, rights.bQ].every((flag) => typeof flag === 'boolean');
}

function isMove(value: unknown): value is Move {
	if (!value || typeof value !== 'object') return false;
	const move = value as Move;
	if (!isPos(move.from) || !isPos(move.to)) return false;
	if (move.promotion != null && !PROMOTION_CHOICES.includes(move.promotion)) return false;
	if (move.isEnPassant != null && typeof move.isEnPassant !== 'boolean') return false;
	if (move.isCastle != null && move.isCastle !== 'kingside' && move.isCastle !== 'queenside') return false;
	return true;
}

export function isGameState(value: unknown): value is GameState {
	if (!value || typeof value !== 'object') return false;
	const state = value as GameState;
	const winnerOk = state.winner === null || isColor(state.winner);
	const drawOk = state.drawReason === null || DRAW_REASONS.includes(state.drawReason);

	return (
		isBoard(state.board) &&
		isColor(state.turn) &&
		isCastling(state.castling) &&
		(state.enPassant === null || isPos(state.enPassant)) &&
		STATUSES.includes(state.status) &&
		winnerOk &&
		drawOk &&
		(state.lastMove === null || isMove(state.lastMove)) &&
		Number.isInteger(state.halfmoveClock) &&
		state.halfmoveClock >= 0 &&
		Array.isArray(state.positionHistory) &&
		state.positionHistory.every((entry) => typeof entry === 'string') &&
		Array.isArray(state.moveHistory) &&
		state.moveHistory.every(isMove)
	);
}

export function encodeMessage(message: XadrezMessage): string {
	return JSON.stringify(message);
}

/** Retorna `null` para qualquer payload inválido (versão errada, lixo, estado corrompido). */
export function decodeMessage(raw: string): XadrezMessage | null {
	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return null;
	}

	if (!parsed || typeof parsed !== 'object') return null;
	const message = parsed as { v?: unknown; t?: unknown };

	if (message.v !== PROTOCOL_VERSION) return null;

	switch (message.t) {
		case 'MOVE': {
			const { move } = parsed as { move?: unknown };
			return isMove(move) ? { v: 1, t: 'MOVE', move } : null;
		}
		case 'STATE': {
			const { state } = parsed as { state?: unknown };
			return isGameState(state) ? { v: 1, t: 'STATE', state } : null;
		}
		case 'RESTART':
			return { v: 1, t: 'RESTART' };
		default:
			return null;
	}
}

export function sameMove(a: Move, b: Move): boolean {
	return (
		a.from.r === b.from.r &&
		a.from.c === b.from.c &&
		a.to.r === b.to.r &&
		a.to.c === b.to.c &&
		(a.promotion ?? null) === (b.promotion ?? null)
	);
}

/**
 * Aplica o lance recebido de um celular. Só entra se for a vez daquele lado e
 * se o lance existir na lista de lances legais — o host nunca aceita um
 * movimento inventado pelo convidado.
 */
export function applyRemoteMove(state: GameState, seat: Seat, move: Move): GameState | null {
	if (isGameOver(state)) return null;
	if (state.turn !== colorForSeat(seat)) return null;

	const legal = getLegalMoves(state, move.from).find((candidate) => sameMove(candidate, move));
	if (!legal) return null;

	const next = makeMove(state, legal);
	return next === state ? null : next;
}

export function createMatchState(): GameState {
	return createInitialChessState();
}
