import {
	Carta,
	CartaCor,
	CartaTipo,
	CartasCoresPhase,
	CartasCoresState,
	canPlayCard,
	chooseColorAs,
	createCartasCoresState,
	drawAs,
	passAs,
	playCardAs,
	startNextHand,
	topCard,
} from '@/engines/cartas-e-cores/cartasCoresEngine';
import { Seat, slotForSeat } from './seatText';

export const PROTOCOL_VERSION = 1;
/** Nome do serviço anunciado/descoberto: os dois celulares precisam usar o mesmo. */
export const ROOM_SERVICE = 'competitiverso-cartas-e-cores';

export type CartasCoresMessage =
	| { v: 1; t: 'PLAY'; cardId: string }
	| { v: 1; t: 'COLOR'; color: CartaCor }
	| { v: 1; t: 'DRAW' }
	| { v: 1; t: 'PASS' }
	| { v: 1; t: 'NEXT_HAND' }
	| { v: 1; t: 'VIEW'; view: CartasCoresView }
	| { v: 1; t: 'RESTART' };

/** O que cada celular recebe: a própria mão e o que está na mesa. */
export interface CartasCoresView {
	myHand: Carta[];
	theirHandCount: number;
	deckCount: number;
	top: Carta;
	activeColor: CartaCor;
	turn: Seat;
	phase: CartasCoresPhase;
	/** Quem está escolhendo a cor do coringa, se alguém está. */
	choosing: Seat | null;
	drawnCardId: string | null;
	/** Cartas da mão que o host aceitaria agora; o convidado só habilita essas. */
	playableIds: string[];
	myHandsWon: number;
	theirHandsWon: number;
	handNumber: number;
	winner: Seat | null;
	matchWinner: Seat | null;
	lastAction: string;
}

const COLORS: CartaCor[] = ['CORAL', 'TURQUESA', 'AMBAR', 'INDIGO'];
const KINDS: CartaTipo[] = ['NUMERO', 'PULAR', 'ESPELHAR', 'COMPRAR_DOIS', 'CORINGA', 'CORINGA_MAIS_QUATRO'];

export function isCarta(value: unknown): value is Carta {
	if (!value || typeof value !== 'object') return false;
	const card = value as Carta;
	const colorOk = card.color === null || COLORS.includes(card.color);
	const valueOk = card.value === undefined || (Number.isInteger(card.value) && card.value >= 0 && card.value <= 9);
	return typeof card.id === 'string' && colorOk && KINDS.includes(card.kind) && valueOk;
}

export function buildView(state: CartasCoresState, seat: Seat): CartasCoresView {
	const slot = slotForSeat(seat);
	const other: Seat = seat === 'HOST' ? 'GUEST' : 'HOST';
	const theirs: Seat = other;
	const toSeat = (player: 'PLAYER' | 'BOT' | null): Seat | null =>
		player === null ? null : player === slot ? seat : theirs;

	return {
		myHand: state.hands[slot],
		theirHandCount: state.hands[slot === 'PLAYER' ? 'BOT' : 'PLAYER'].length,
		deckCount: state.deck.length,
		top: topCard(state),
		activeColor: state.activeColor,
		turn: state.turn === slot ? seat : other,
		phase: state.phase,
		choosing: toSeat(state.choosingPlayer),
		drawnCardId: state.drawnCardId,
		playableIds:
			state.phase === 'TURN' && state.turn === slot
				? state.hands[slot]
						.filter((card) => canPlayCard(state, card) && (!state.drawnCardId || state.drawnCardId === card.id))
						.map((card) => card.id)
				: [],
		myHandsWon: state.handsWon[slot],
		theirHandsWon: state.handsWon[slot === 'PLAYER' ? 'BOT' : 'PLAYER'],
		handNumber: state.handNumber,
		winner: toSeat(state.winner),
		matchWinner: toSeat(state.matchWinner),
		lastAction: state.lastAction,
	};
}

export function isCartasCoresView(value: unknown): value is CartasCoresView {
	if (!value || typeof value !== 'object') return false;
	const view = value as CartasCoresView;
	const phases: CartasCoresPhase[] = ['TURN', 'CHOOSING_COLOR', 'HAND_END', 'MATCH_END'];
	const seatOk = (candidate: unknown) => candidate === null || candidate === 'HOST' || candidate === 'GUEST';

	return (
		Array.isArray(view.myHand) &&
		view.myHand.every(isCarta) &&
		Number.isInteger(view.theirHandCount) &&
		Number.isInteger(view.deckCount) &&
		isCarta(view.top) &&
		COLORS.includes(view.activeColor) &&
		(view.turn === 'HOST' || view.turn === 'GUEST') &&
		phases.includes(view.phase) &&
		seatOk(view.choosing) &&
		(view.drawnCardId === null || typeof view.drawnCardId === 'string') &&
		Number.isInteger(view.myHandsWon) &&
		Number.isInteger(view.theirHandsWon) &&
		Number.isInteger(view.handNumber) &&
		seatOk(view.winner) &&
		seatOk(view.matchWinner) &&
		typeof view.lastAction === 'string'
	);
}

export function encodeMessage(message: CartasCoresMessage): string {
	return JSON.stringify(message);
}

/** Retorna `null` para qualquer payload inválido (versão errada, lixo, visão corrompida). */
export function decodeMessage(raw: string): CartasCoresMessage | null {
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
		case 'PLAY': {
			const { cardId } = parsed as { cardId?: unknown };
			return typeof cardId === 'string' && cardId.length > 0 ? { v: 1, t: 'PLAY', cardId } : null;
		}
		case 'COLOR': {
			const { color } = parsed as { color?: unknown };
			return COLORS.includes(color as CartaCor) ? { v: 1, t: 'COLOR', color: color as CartaCor } : null;
		}
		case 'DRAW':
			return { v: 1, t: 'DRAW' };
		case 'PASS':
			return { v: 1, t: 'PASS' };
		case 'NEXT_HAND':
			return { v: 1, t: 'NEXT_HAND' };
		case 'VIEW': {
			const { view } = parsed as { view?: unknown };
			return isCartasCoresView(view) ? { v: 1, t: 'VIEW', view } : null;
		}
		case 'RESTART':
			return { v: 1, t: 'RESTART' };
		default:
			return null;
	}
}

export function createMatch(): CartasCoresState {
	return createCartasCoresState();
}

/** Carta só entra se for da mão de quem pediu, se for a vez dele e se combinar com a mesa. */
export function applyRemotePlay(state: CartasCoresState, seat: Seat, cardId: string): CartasCoresState | null {
	const next = playCardAs(state, slotForSeat(seat), cardId);
	return next === state ? null : next;
}

export function applyRemoteColor(state: CartasCoresState, seat: Seat, color: CartaCor): CartasCoresState | null {
	const next = chooseColorAs(state, slotForSeat(seat), color);
	return next === state ? null : next;
}

export function applyRemoteDraw(state: CartasCoresState, seat: Seat): CartasCoresState | null {
	const next = drawAs(state, slotForSeat(seat));
	return next === state ? null : next;
}

export function applyRemotePass(state: CartasCoresState, seat: Seat): CartasCoresState | null {
	const next = passAs(state, slotForSeat(seat));
	return next === state ? null : next;
}

/** Abre a mão seguinte; só vale depois que a mão atual acabou. */
export function applyRemoteNextHand(state: CartasCoresState): CartasCoresState | null {
	if (state.phase !== 'HAND_END') return null;
	const next = startNextHand(state);
	return next === state ? null : next;
}
