import {
	COLOR_LABELS,
	LudoColor,
	LudoState,
	Pawn,
	createInitialLudoState,
	getMovablePawns,
	movePawn,
	rollDice,
} from '@/engines/ludo/ludoEngine';

export const PROTOCOL_VERSION = 1;
/** Nome do serviço anunciado/descoberto: os dois celulares precisam usar o mesmo. */
export const ROOM_SERVICE = 'competitiverso-ludo';

export type Seat = 'HOST' | 'GUEST';

export type LudoMessage =
	| { v: 1; t: 'ROLL' }
	| { v: 1; t: 'MOVE'; pawnId: number }
	| { v: 1; t: 'STATE'; state: LudoState }
	| { v: 1; t: 'RESTART' };

/** Partida de dois: o anfitrião joga de Coral e o convidado de Celeste. */
export function colorForSeat(seat: Seat): LudoColor {
	return seat === 'HOST' ? 'CORAL' : 'SKY';
}

export function otherColor(color: LudoColor): LudoColor {
	return color === 'CORAL' ? 'SKY' : 'CORAL';
}

const COLORS: LudoColor[] = ['CORAL', 'MINT', 'SKY', 'LAVENDER'];

/**
 * O motor escreve "Você (Coral)" e "Bot Celeste". Na partida por Bluetooth os
 * dois são pessoas, então os rótulos viram o nome de quem está lendo a tela.
 */
export function localizeAction(action: string, seat: Seat, opponentName: string): string {
	const mine = COLOR_LABELS[colorForSeat(seat)];
	const theirs = COLOR_LABELS[otherColor(colorForSeat(seat))];

	// Primeiro o rótulo do adversário vira o nome dele, depois o seu vira "Você".
	return action.replaceAll(theirs, opponentName).replaceAll(mine, 'Você');
}

function isPawn(value: unknown): value is Pawn {
	if (!value || typeof value !== 'object') return false;
	const pawn = value as Pawn;
	return (
		Number.isInteger(pawn.id) &&
		pawn.id >= 0 &&
		pawn.id < 4 &&
		COLORS.includes(pawn.color) &&
		Number.isInteger(pawn.steps) &&
		pawn.steps >= -1 &&
		pawn.steps <= 56
	);
}

export function isLudoState(value: unknown): value is LudoState {
	if (!value || typeof value !== 'object') return false;
	const state = value as LudoState;
	const pawnsOk =
		state.pawns &&
		COLORS.every((color) => Array.isArray(state.pawns[color]) && state.pawns[color].length === 4 && state.pawns[color].every(isPawn));
	const diceOk = state.diceValue === null || (Number.isInteger(state.diceValue) && state.diceValue >= 1 && state.diceValue <= 6);

	return (
		Boolean(pawnsOk) &&
		Array.isArray(state.turnOrder) &&
		state.turnOrder.length >= 2 &&
		state.turnOrder.length <= 4 &&
		state.turnOrder.every((color) => COLORS.includes(color)) &&
		Number.isInteger(state.currentTurnIndex) &&
		state.currentTurnIndex >= 0 &&
		state.currentTurnIndex < state.turnOrder.length &&
		diceOk &&
		typeof state.hasRolled === 'boolean' &&
		Number.isInteger(state.consecutiveSixes) &&
		(state.winner === null || COLORS.includes(state.winner)) &&
		typeof state.lastAction === 'string'
	);
}

export function encodeMessage(message: LudoMessage): string {
	return JSON.stringify(message);
}

/** Retorna `null` para qualquer payload inválido (versão errada, lixo, estado corrompido). */
export function decodeMessage(raw: string): LudoMessage | null {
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
		case 'ROLL':
			return { v: 1, t: 'ROLL' };
		case 'MOVE': {
			const { pawnId } = parsed as { pawnId?: unknown };
			const valid = Number.isInteger(pawnId) && (pawnId as number) >= 0 && (pawnId as number) < 4;
			return valid ? { v: 1, t: 'MOVE', pawnId: pawnId as number } : null;
		}
		case 'STATE': {
			const { state } = parsed as { state?: unknown };
			return isLudoState(state) ? { v: 1, t: 'STATE', state } : null;
		}
		case 'RESTART':
			return { v: 1, t: 'RESTART' };
		default:
			return null;
	}
}

export function createMatch(): LudoState {
	return createInitialLudoState(2);
}

export function currentColor(state: LudoState): LudoColor {
	return state.turnOrder[state.currentTurnIndex];
}

/** Rolar o dado só vale na vez de quem pediu e antes de rolar. */
export function applyRemoteRoll(state: LudoState, seat: Seat): LudoState | null {
	if (state.winner || state.hasRolled) return null;
	if (currentColor(state) !== colorForSeat(seat)) return null;

	const next = rollDice(state);
	return next === state ? null : next;
}

/** Mover o peão só vale na vez de quem pediu e entre os peões que podem andar. */
export function applyRemoteMove(state: LudoState, seat: Seat, pawnId: number): LudoState | null {
	if (state.winner || !state.hasRolled) return null;
	if (currentColor(state) !== colorForSeat(seat)) return null;
	if (!getMovablePawns(state).some((pawn) => pawn.id === pawnId)) return null;

	const next = movePawn(state, pawnId);
	return next === state ? null : next;
}
