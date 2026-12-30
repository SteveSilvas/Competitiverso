import {
	MEMORIA_PAIR_OPTIONS,
	MemoriaSeat,
	MemoriaState,
	canFlipCard,
	flipCard,
	isMemoriaOver,
} from '@/engines/memoria/memoriaEngine';

export const PROTOCOL_VERSION = 1;
/** Nome do serviço anunciado/descoberto: os dois celulares precisam usar o mesmo. */
export const ROOM_SERVICE = 'competitiverso-memoria';

/** Tabuleiro da sala quando ninguém escolheu outro: o convidado recebe o tamanho no `VIEW`. */
export const ONLINE_PAIRS = 10;

/**
 * Os tamanhos do motor são os únicos que valem na sala: um `PAIRS` ou um `VIEW`
 * com outro número é payload inventado.
 */
export function isPairOption(value: unknown): value is number {
	return typeof value === 'number' && (MEMORIA_PAIR_OPTIONS as readonly number[]).includes(value);
}

export type Seat = 'HOST' | 'GUEST';

/** O que vai pela rede: a face só aparece depois que a carta é aberta ou casada. */
export interface MemoriaCardView {
	id: number;
	face: number | null;
	matched: boolean;
}

export interface MemoriaView {
	cards: MemoriaCardView[];
	open: number[];
	pending: boolean;
	turn: MemoriaSeat;
	score: [number, number];
	moves: number;
	pairs: number;
	lastPair: number[] | null;
	over: boolean;
}

export type MemoriaMessage =
	| { v: 1; t: 'FLIP'; id: number }
	| { v: 1; t: 'VIEW'; view: MemoriaView }
	| { v: 1; t: 'RESTART' }
	/** O convidado pede outro tamanho de tabuleiro; quem troca é o anfitrião. */
	| { v: 1; t: 'PAIRS'; pairs: number };

/** O anfitrião é o jogador 0 e o convidado o 1; quem começa vem no `turn` do `VIEW`. */
export function seatIndex(seat: Seat): MemoriaSeat {
	return seat === 'HOST' ? 0 : 1;
}

export function toView(state: MemoriaState): MemoriaView {
	return {
		cards: state.cards.map((card) => ({
			id: card.id,
			face: card.matched || state.open.includes(card.id) ? card.face : null,
			matched: card.matched,
		})),
		open: state.open,
		pending: state.pending,
		turn: state.turn,
		score: state.score,
		moves: state.moves,
		pairs: state.pairs,
		lastPair: state.lastPair,
		over: isMemoriaOver(state),
	};
}

export function viewWinner(view: MemoriaView): MemoriaSeat | 'DRAW' | null {
	if (!view.over) return null;
	const [first, second] = view.score;
	if (first === second) return 'DRAW';
	return first > second ? 0 : 1;
}

/**
 * Aplica a jogada de um celular. O anfitrião só aceita carta livre, na vez de
 * quem mandou — nada de lance inventado.
 */
export function applyRemoteFlip(state: MemoriaState, seat: MemoriaSeat, id: number): MemoriaState | null {
	if (state.turn !== seat) return null;
	if (!canFlipCard(state, id)) return null;
	return flipCard(state, id);
}

export function encodeMessage(message: MemoriaMessage): string {
	return JSON.stringify(message);
}

function isIndex(value: unknown, length: number): boolean {
	return Number.isInteger(value) && (value as number) >= 0 && (value as number) < length;
}

function isPair(value: unknown, length: number): boolean {
	return Array.isArray(value) && value.length === 2 && value.every((id) => isIndex(id, length));
}

export function isMemoriaView(value: unknown): value is MemoriaView {
	if (!value || typeof value !== 'object') return false;
	const view = value as MemoriaView;
	if (!Array.isArray(view.cards) || view.cards.length === 0 || view.cards.length % 2 !== 0) return false;

	const length = view.cards.length;
	const cardsOk = view.cards.every(
		(card, position) =>
			Boolean(card) &&
			typeof card === 'object' &&
			card.id === position &&
			(card.face === null || (Number.isInteger(card.face) && card.face >= 0 && card.face < length / 2)) &&
			typeof card.matched === 'boolean'
	);
	if (!cardsOk) return false;

	const openOk = Array.isArray(view.open) && view.open.length <= 2 && view.open.every((id) => isIndex(id, length));
	const scoreOk = Array.isArray(view.score) && view.score.length === 2 && view.score.every((count) => Number.isInteger(count) && count >= 0);
	const lastPairOk = view.lastPair === null || isPair(view.lastPair, length);
	const matchedPairs = view.cards.filter((card) => card.matched).length / 2;

	return (
		openOk &&
		scoreOk &&
		lastPairOk &&
		(view.turn === 0 || view.turn === 1) &&
		Number.isInteger(view.moves) &&
		view.moves >= 0 &&
		isPairOption(view.pairs) &&
		view.cards.length === view.pairs * 2 &&
		typeof view.pending === 'boolean' &&
		typeof view.over === 'boolean' &&
		view.over === (matchedPairs === view.pairs) &&
		matchedPairs === view.score[0] + view.score[1]
	);
}

/** Retorna `null` para qualquer payload inválido (versão errada, lixo, estado corrompido). */
export function decodeMessage(raw: string): MemoriaMessage | null {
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
		case 'FLIP': {
			const { id } = parsed as { id?: unknown };
			return Number.isInteger(id) && (id as number) >= 0 ? { v: 1, t: 'FLIP', id: id as number } : null;
		}
		case 'VIEW': {
			const { view } = parsed as { view?: unknown };
			return isMemoriaView(view) ? { v: 1, t: 'VIEW', view } : null;
		}
		case 'RESTART':
			return { v: 1, t: 'RESTART' };
		case 'PAIRS': {
			const { pairs } = parsed as { pairs?: unknown };
			return isPairOption(pairs) ? { v: 1, t: 'PAIRS', pairs } : null;
		}
		default:
			return null;
	}
}
