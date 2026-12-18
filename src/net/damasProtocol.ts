import {
	applyCheckersMove,
	CheckersBoard,
	CheckersMove,
	CheckersPlayer,
	CheckersState,
	Position,
	getValidMoves,
} from '@/engines/damas/damasEngine';

export const PROTOCOL_VERSION = 1;
/** Nome do serviço anunciado/descoberto: os dois celulares precisam usar o mesmo. */
export const ROOM_SERVICE = 'competitiverso-damas';

export type DamasMessage =
	| { v: 1; t: 'MOVE'; move: CheckersMove }
	| { v: 1; t: 'STATE'; state: CheckersState }
	| { v: 1; t: 'RESTART' };

export type Seat = 'HOST' | 'GUEST';

/** O anfitrião joga com as peças Coral; o convidado com as Menta. */
export function sideForSeat(seat: Seat): CheckersPlayer {
	return seat === 'HOST' ? 'CORAL' : 'MINT';
}

export function otherSide(side: CheckersPlayer): CheckersPlayer {
	return side === 'CORAL' ? 'MINT' : 'CORAL';
}

function isPosition(value: unknown): value is Position {
	if (!value || typeof value !== 'object') return false;
	const { row, col } = value as Position;
	return Number.isInteger(row) && Number.isInteger(col) && row >= 0 && row < 8 && col >= 0 && col < 8;
}

function isPiece(value: unknown): boolean {
	if (value === null) return true;
	if (!value || typeof value !== 'object') return false;
	const piece = value as { player?: unknown; isKing?: unknown };
	return (piece.player === 'CORAL' || piece.player === 'MINT') && typeof piece.isKing === 'boolean';
}

function isBoard(value: unknown): value is CheckersBoard {
	if (!Array.isArray(value) || value.length !== 8) return false;
	return value.every((row) => Array.isArray(row) && row.length === 8 && row.every(isPiece));
}

function isMove(value: unknown): value is CheckersMove {
	if (!value || typeof value !== 'object') return false;
	const move = value as CheckersMove;
	if (!isPosition(move.from) || !isPosition(move.to)) return false;
	return move.captured == null || isPosition(move.captured);
}

export function isCheckersState(value: unknown): value is CheckersState {
	if (!value || typeof value !== 'object') return false;
	const state = value as CheckersState;
	const winnerOk =
		state.winner === null || state.winner === 'DRAW' || state.winner === 'CORAL' || state.winner === 'MINT';
	const continueOk = state.mustContinueFrom === null || isPosition(state.mustContinueFrom);

	return (
		isBoard(state.board) &&
		(state.turn === 'CORAL' || state.turn === 'MINT') &&
		winnerOk &&
		continueOk &&
		typeof state.lastAction === 'string'
	);
}

export function encodeMessage(message: DamasMessage): string {
	return JSON.stringify(message);
}

/** Retorna `null` para qualquer payload inválido (versão errada, lixo, estado corrompido). */
export function decodeMessage(raw: string): DamasMessage | null {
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
			return isCheckersState(state) ? { v: 1, t: 'STATE', state } : null;
		}
		case 'RESTART':
			return { v: 1, t: 'RESTART' };
		default:
			return null;
	}
}

function samePosition(a: Position | undefined, b: Position | undefined): boolean {
	if (!a || !b) return a === b;
	return a.row === b.row && a.col === b.col;
}

function sameMove(a: CheckersMove, b: CheckersMove): boolean {
	return samePosition(a.from, b.from) && samePosition(a.to, b.to) && samePosition(a.captured, b.captured);
}

/**
 * Aplica a jogada recebida de um celular. A jogada só entra se for a vez
 * daquele lado e se existir uma jogada legal equivalente na mesa — assim o
 * host nunca aceita um movimento inventado pelo convidado.
 */
export function applyRemoteMove(
	state: CheckersState,
	side: CheckersPlayer,
	move: CheckersMove
): CheckersState | null {
	if (state.winner || state.turn !== side) return null;

	const legal = getValidMoves(state).find((candidate) => sameMove(candidate, move));
	return legal ? applyCheckersMove(state, legal) : null;
}
