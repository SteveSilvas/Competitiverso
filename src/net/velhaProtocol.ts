import {
	CellValue,
	PlayerSymbol,
	VelhaState,
	checkWinner,
	makeMove,
} from '@/engines/velha/velhaEngine';

export const PROTOCOL_VERSION = 1;
/** Nome do serviço anunciado/descoberto: os dois celulares precisam usar o mesmo. */
export const ROOM_SERVICE = 'competitiverso-velha';

export type Seat = 'HOST' | 'GUEST';

export interface VelhaScore {
	X: number;
	O: number;
	draws: number;
}

export type VelhaMessage =
	| { v: 1; t: 'MOVE'; index: number }
	| { v: 1; t: 'STATE'; state: VelhaState; score: VelhaScore }
	| { v: 1; t: 'RESTART' };

/** O anfitrião joga com X (começa) e o convidado com O. */
export function symbolForSeat(seat: Seat): PlayerSymbol {
	return seat === 'HOST' ? 'X' : 'O';
}

export function otherSymbol(symbol: PlayerSymbol): PlayerSymbol {
	return symbol === 'X' ? 'O' : 'X';
}

export function createScore(): VelhaScore {
	return { X: 0, O: 0, draws: 0 };
}

/** Soma o resultado da rodada ao placar. `null` quando a rodada ainda não acabou. */
export function addResult(score: VelhaScore, winner: VelhaState['winner']): VelhaScore {
	if (winner === null) return score;
	if (winner === 'DRAW') return { ...score, draws: score.draws + 1 };
	return winner === 'X' ? { ...score, X: score.X + 1 } : { ...score, O: score.O + 1 };
}

function isCell(value: unknown): value is CellValue {
	return value === null || value === 'X' || value === 'O';
}

function isWinningLine(value: unknown): boolean {
	if (value === null) return true;
	return Array.isArray(value) && value.length === 3 && value.every((index) => Number.isInteger(index) && index >= 0 && index < 9);
}

export function isVelhaState(value: unknown): value is VelhaState {
	if (!value || typeof value !== 'object') return false;
	const state = value as VelhaState;
	const winnerOk =
		state.winner === null || state.winner === 'DRAW' || state.winner === 'X' || state.winner === 'O';

	return (
		Array.isArray(state.board) &&
		state.board.length === 9 &&
		state.board.every(isCell) &&
		(state.currentPlayer === 'X' || state.currentPlayer === 'O') &&
		winnerOk &&
		isWinningLine(state.winningLine)
	);
}

export function isVelhaScore(value: unknown): value is VelhaScore {
	if (!value || typeof value !== 'object') return false;
	const score = value as VelhaScore;
	return [score.X, score.O, score.draws].every((count) => Number.isInteger(count) && count >= 0);
}

export function encodeMessage(message: VelhaMessage): string {
	return JSON.stringify(message);
}

/** Retorna `null` para qualquer payload inválido (versão errada, lixo, estado corrompido). */
export function decodeMessage(raw: string): VelhaMessage | null {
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
			const { index } = parsed as { index?: unknown };
			return Number.isInteger(index) && (index as number) >= 0 && (index as number) < 9
				? { v: 1, t: 'MOVE', index: index as number }
				: null;
		}
		case 'STATE': {
			const { state, score } = parsed as { state?: unknown; score?: unknown };
			return isVelhaState(state) && isVelhaScore(score) ? { v: 1, t: 'STATE', state, score } : null;
		}
		case 'RESTART':
			return { v: 1, t: 'RESTART' };
		default:
			return null;
	}
}

/**
 * Aplica a jogada recebida de um celular. Só entra se for a vez daquele
 * símbolo e se a casa estiver livre — o host nunca aceita lance inventado.
 */
export function applyRemoteMove(
	state: VelhaState,
	symbol: PlayerSymbol,
	index: number
): VelhaState | null {
	if (state.winner || state.currentPlayer !== symbol) return null;
	if (index < 0 || index > 8 || state.board[index] !== null) return null;
	return makeMove(state, index);
}

/** Confere se o estado recebido é coerente com as regras (defesa contra cliente alterado). */
export function isConsistent(state: VelhaState): boolean {
	const expected = checkWinner(state.board);
	return expected.winner === state.winner;
}
