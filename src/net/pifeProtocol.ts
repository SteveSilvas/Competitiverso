import {
	PifeCard,
	PifePhase,
	PifeState,
	PifeSuit,
	createInitialPifeState,
	discardCard,
	drawFromDeck,
	startNextHand,
	takeFromDiscard,
} from '@/engines/pife/pifeEngine';
import { Seat, slotForSeat } from './seatText';

export const PROTOCOL_VERSION = 1;
/** Nome do serviço anunciado/descoberto: os dois celulares precisam usar o mesmo. */
export const ROOM_SERVICE = 'competitiverso-pife';

export type DrawSource = 'DECK' | 'DISCARD';

export type PifeMessage =
	| { v: 1; t: 'DRAW'; source: DrawSource }
	| { v: 1; t: 'DISCARD'; cardId: string }
	| { v: 1; t: 'NEXT_HAND' }
	| { v: 1; t: 'VIEW'; view: PifeView };

/** O que cada celular recebe: a própria mão e o que está na mesa. */
export interface PifeView {
	myHand: PifeCard[];
	myWins: number;
	theirWins: number;
	deckCount: number;
	discardTop: PifeCard | null;
	discardCount: number;
	turn: Seat;
	phase: PifePhase;
	winner: Seat | 'DRAW' | null;
	winReason: string;
	lastAction: string;
	turns: number;
}

const SUITS: PifeSuit[] = ['OUROS', 'ESPADAS', 'COPAS', 'PAUS'];

export function isPifeCard(value: unknown): value is PifeCard {
	if (!value || typeof value !== 'object') return false;
	const card = value as PifeCard;
	return (
		typeof card.id === 'string' &&
		Number.isInteger(card.rank) &&
		card.rank >= 1 &&
		card.rank <= 13 &&
		SUITS.includes(card.suit)
	);
}

export function buildView(state: PifeState, seat: Seat): PifeView {
	const slot = slotForSeat(seat);
	const other: Seat = seat === 'HOST' ? 'GUEST' : 'HOST';
	const mine = slot === 'PLAYER' ? state.playerHand : state.botHand;
	const winner: PifeView['winner'] =
		state.winner === null ? null : state.winner === 'DRAW' ? 'DRAW' : state.winner === slot ? seat : other;

	return {
		myHand: mine,
		myWins: slot === 'PLAYER' ? state.playerWins : state.botWins,
		theirWins: slot === 'PLAYER' ? state.botWins : state.playerWins,
		deckCount: state.deck.length,
		discardTop: state.discard[state.discard.length - 1] ?? null,
		discardCount: state.discard.length,
		turn: state.turn === slot ? seat : other,
		phase: state.phase,
		winner,
		winReason: state.winReason,
		lastAction: state.lastAction,
		turns: state.turns,
	};
}

export function isPifeView(value: unknown): value is PifeView {
	if (!value || typeof value !== 'object') return false;
	const view = value as PifeView;

	return (
		Array.isArray(view.myHand) &&
		view.myHand.every(isPifeCard) &&
		Number.isInteger(view.myWins) &&
		Number.isInteger(view.theirWins) &&
		Number.isInteger(view.deckCount) &&
		(view.discardTop === null || isPifeCard(view.discardTop)) &&
		Number.isInteger(view.discardCount) &&
		(view.turn === 'HOST' || view.turn === 'GUEST') &&
		(view.phase === 'DRAW' || view.phase === 'DISCARD') &&
		(view.winner === null || view.winner === 'HOST' || view.winner === 'GUEST' || view.winner === 'DRAW') &&
		typeof view.winReason === 'string' &&
		typeof view.lastAction === 'string' &&
		Number.isInteger(view.turns)
	);
}

export function encodeMessage(message: PifeMessage): string {
	return JSON.stringify(message);
}

/** Retorna `null` para qualquer payload inválido (versão errada, lixo, visão corrompida). */
export function decodeMessage(raw: string): PifeMessage | null {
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
		case 'DRAW': {
			const { source } = parsed as { source?: unknown };
			return source === 'DECK' || source === 'DISCARD' ? { v: 1, t: 'DRAW', source } : null;
		}
		case 'DISCARD': {
			const { cardId } = parsed as { cardId?: unknown };
			return typeof cardId === 'string' && cardId.length > 0 ? { v: 1, t: 'DISCARD', cardId } : null;
		}
		case 'NEXT_HAND':
			return { v: 1, t: 'NEXT_HAND' };
		case 'VIEW': {
			const { view } = parsed as { view?: unknown };
			return isPifeView(view) ? { v: 1, t: 'VIEW', view } : null;
		}
		default:
			return null;
	}
}

export function createMatch(): PifeState {
	return createInitialPifeState();
}

/** Comprar só entra na vez de quem pediu e na fase de compra. */
export function applyRemoteDraw(state: PifeState, seat: Seat, source: DrawSource): PifeState | null {
	const slot = slotForSeat(seat);
	const next = source === 'DISCARD' ? takeFromDiscard(state, slot) : drawFromDeck(state, slot);
	return next === state ? null : next;
}

/** Descartar só entra na vez de quem pediu, na fase de descarte e com carta da própria mão. */
export function applyRemoteDiscard(state: PifeState, seat: Seat, cardId: string): PifeState | null {
	const next = discardCard(state, slotForSeat(seat), cardId);
	return next === state ? null : next;
}

/** Só abre a mão seguinte depois que a mão atual acabou. */
export function applyRemoteNextHand(state: PifeState): PifeState | null {
	if (!state.winner) return null;
	return startNextHand(state);
}
