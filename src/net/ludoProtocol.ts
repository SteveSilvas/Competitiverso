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

/**
 * Assentos são cores: o anfitrião é o assento 0 e os convidados entram na
 * ordem em que chegaram. Partida de 2 usa o tabuleiro de 2 cores; de 3 ou 4,
 * o de 4 cores — e na de 3 o último assento é do bot, jogado pelo anfitrião.
 */
export const SEAT_COLORS: LudoColor[] = ['CORAL', 'MINT', 'SKY', 'LAVENDER'];

export type LudoMessage =
	| { v: 1; t: 'ROLL' }
	| { v: 1; t: 'MOVE'; pawnId: number }
	| { v: 1; t: 'STATE'; state: LudoState }
	| { v: 1; t: 'SEATS'; seats: Record<string, LudoColor> }
	| { v: 1; t: 'RESTART' };

/** 2 humanos jogam no tabuleiro de 2 cores; 3 ou 4 precisam do de 4. */
export function playerCountFor(humans: number): 2 | 4 {
	return humans <= 2 ? 2 : 4;
}

/** Cor do assento `index` (0 = anfitrião, depois a ordem de entrada na sala). */
export function colorForSeatIndex(index: number, playerCount: 2 | 4): LudoColor {
	if (playerCount === 2) return index === 0 ? 'CORAL' : 'SKY';
	return SEAT_COLORS[Math.min(Math.max(index, 0), SEAT_COLORS.length - 1)];
}

/** Na sala de 3 o quarto assento é do bot; o anfitrião roda esses turnos. */
export function botColorFor(humans: number, playerCount: 2 | 4): LudoColor | null {
	return playerCount === 4 && humans === 3 ? SEAT_COLORS[3] : null;
}

const COLORS: LudoColor[] = SEAT_COLORS;

/**
 * O motor escreve "Você (Coral)" e "Bot Celeste". Na partida por Bluetooth os
 * dois são pessoas, então os rótulos viram o nome de quem está lendo a tela.
 */
export function localizeAction(
	myColor: LudoColor,
	names: Partial<Record<LudoColor, string>>,
	action: string,
): string {
	let text = action;
	// Cada rótulo do motor ("Você (Coral)", "Bot Menta"...) vira o nome do assento.
	for (const color of SEAT_COLORS) {
		const target = color === myColor ? 'Você' : (names[color] ?? COLOR_LABELS[color]);
		text = text.replaceAll(COLOR_LABELS[color], target);
	}
	return text;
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
		case 'SEATS': {
			const { seats } = parsed as { seats?: unknown };
			if (!seats || typeof seats !== 'object') return null;
			const entries = Object.entries(seats as Record<string, unknown>).filter(([id, color]) =>
				Boolean(id) && COLORS.includes(color as LudoColor),
			);
			if (entries.length === 0) return null;
			return { v: 1, t: 'SEATS', seats: Object.fromEntries(entries) as Record<string, LudoColor> };
		}
		case 'RESTART':
			return { v: 1, t: 'RESTART' };
		default:
			return null;
	}
}

export function createMatch(playerCount: 2 | 4 = 2): LudoState {
	return createInitialLudoState(playerCount);
}

export function currentColor(state: LudoState): LudoColor {
	return state.turnOrder[state.currentTurnIndex];
}

/** Rolar o dado só vale na vez de quem pediu e antes de rolar. */
export function applyRemoteRoll(state: LudoState, color: LudoColor): LudoState | null {
	if (state.winner || state.hasRolled) return null;
	if (currentColor(state) !== color) return null;

	const next = rollDice(state);
	return next === state ? null : next;
}

/** Mover o peão só vale na vez de quem pediu e entre os peões que podem andar. */
export function applyRemoteMove(state: LudoState, color: LudoColor, pawnId: number): LudoState | null {
	if (state.winner || !state.hasRolled) return null;
	if (currentColor(state) !== color) return null;
	if (!getMovablePawns(state).some((pawn) => pawn.id === pawnId)) return null;

	const next = movePawn(state, pawnId);
	return next === state ? null : next;
}
