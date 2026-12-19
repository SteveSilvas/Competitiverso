/**
* Disputa de 21 para dois celulares: cada jogador joga a própria mão contra a
* mesma banca e quem fizer mais pontos na rodada leva. Tudo aqui é função pura.
*/

import {
	DEALER_STANDS_ON,
	VINTE_UM_MATCH_POINTS,
	VinteUmCard,
	cardLabel,
	createDeck,
	handTotal,
} from './vinteUmEngine';

export type DuelSeat = 'HOST' | 'GUEST';
export type SeatStatus = 'PLAYING' | 'STOOD' | 'BUSTED';
export type RoundResult = 'WIN' | 'LOSS' | 'PUSH';
export type DuelPhase = 'PLAYERS' | 'ROUND_END' | 'MATCH_END';

export interface DuelState {
	deck: VinteUmCard[];
	dealerHand: VinteUmCard[];
	hands: Record<DuelSeat, VinteUmCard[]>;
	status: Record<DuelSeat, SeatStatus>;
	/** Quem age agora; só faz sentido na fase `PLAYERS`. */
	turn: DuelSeat;
	scores: Record<DuelSeat, number>;
	roundResults: Record<DuelSeat, RoundResult | null>;
	round: number;
	phase: DuelPhase;
	matchWinner: DuelSeat | null;
	lastAction: string;
}

export function otherSeat(seat: DuelSeat): DuelSeat {
	return seat === 'HOST' ? 'GUEST' : 'HOST';
}

export function total(hand: VinteUmCard[]): number {
	return handTotal(hand).total;
}

function take(state: DuelState): { card: VinteUmCard | null; deck: VinteUmCard[] } {
	const [card, ...deck] = state.deck;
	return { card: card ?? null, deck };
}

function dealCards(state: DuelState, seat: DuelSeat, count: number): DuelState {
	let next = state;

	for (let i = 0; i < count; i += 1) {
		const { card, deck } = take(next);
		if (!card) break;
		next = { ...next, deck, hands: { ...next.hands, [seat]: [...next.hands[seat], card] } };
	}

	return next;
}

function dealDealer(state: DuelState, count: number): DuelState {
	let next = state;

	for (let i = 0; i < count; i += 1) {
		const { card, deck } = take(next);
		if (!card) break;
		next = { ...next, deck, dealerHand: [...next.dealerHand, card] };
	}

	return next;
}

function emptyHands(): Record<DuelSeat, VinteUmCard[]> {
	return { HOST: [], GUEST: [] };
}

function playingStatus(): Record<DuelSeat, SeatStatus> {
	return { HOST: 'PLAYING', GUEST: 'PLAYING' };
}

export function createDuelState(): DuelState {
	const base: DuelState = {
		deck: createDeck(),
		dealerHand: [],
		hands: emptyHands(),
		status: playingStatus(),
		turn: 'HOST',
		scores: { HOST: 0, GUEST: 0 },
		roundResults: { HOST: null, GUEST: null },
		round: 1,
		phase: 'PLAYERS',
		matchWinner: null,
		lastAction: 'Cartas na mesa: quem chegar mais perto de 21 leva a rodada.',
	};

	return dealDealer(dealCards(dealCards(base, 'HOST', 2), 'GUEST', 2), 2);
}

/** Quem ainda pode pedir carta depois de `seat`. */
function nextActive(state: DuelState, seat: DuelSeat): DuelSeat | null {
	const candidate = otherSeat(seat);
	return state.status[candidate] === 'PLAYING' ? candidate : null;
}

function matchWinnerFrom(scores: Record<DuelSeat, number>): DuelSeat | null {
	const host = scores.HOST >= VINTE_UM_MATCH_POINTS;
	const guest = scores.GUEST >= VINTE_UM_MATCH_POINTS;
	if (host && guest) return scores.HOST === scores.GUEST ? null : scores.HOST > scores.GUEST ? 'HOST' : 'GUEST';
	if (host) return 'HOST';
	if (guest) return 'GUEST';
	return null;
}

function resultFor(state: DuelState, seat: DuelSeat): RoundResult {
	if (state.status[seat] === 'BUSTED') return 'LOSS';

	const mine = total(state.hands[seat]);
	const dealer = total(state.dealerHand);
	if (dealer > 21) return 'WIN';
	if (mine > dealer) return 'WIN';
	if (mine === dealer) return 'PUSH';
	return 'LOSS';
}

/** Fecha a rodada: a banca compra até 17 e cada jogador é comparado com ela. */
function settle(state: DuelState): DuelState {
	let dealerHand = state.dealerHand;
	let deck = state.deck;

	while (total(dealerHand) < DEALER_STANDS_ON && deck.length > 0) {
		const [card, ...rest] = deck;
		dealerHand = [...dealerHand, card];
		deck = rest;
	}

	const closed: DuelState = { ...state, deck, dealerHand };

	const roundResults: Record<DuelSeat, RoundResult> = {
		HOST: resultFor(closed, 'HOST'),
		GUEST: resultFor(closed, 'GUEST'),
	};

	const scores: Record<DuelSeat, number> = {
		HOST: state.scores.HOST + (roundResults.HOST === 'WIN' ? 1 : 0),
		GUEST: state.scores.GUEST + (roundResults.GUEST === 'WIN' ? 1 : 0),
	};

	const matchWinner = matchWinnerFrom(scores);
	const dealer = total(dealerHand);

	return {
		...closed,
		scores,
		roundResults,
		phase: matchWinner ? 'MATCH_END' : 'ROUND_END',
		matchWinner,
		lastAction: `Banca fechou com ${dealer}.`,
	};
}

function afterAction(state: DuelState, action: string): DuelState {
	const next = nextActive(state, state.turn);
	if (next) return { ...state, turn: next, lastAction: action };

	const settled = settle(state);
	return { ...settled, lastAction: `${action} Banca fechou com ${total(settled.dealerHand)}.` };
}

export function canHit(state: DuelState, seat: DuelSeat): boolean {
	return state.phase === 'PLAYERS' && state.turn === seat && state.status[seat] === 'PLAYING';
}

/** Pede uma carta. Estourou em 21+? A rodada daquele jogador acabou. */
export function hit(state: DuelState, seat: DuelSeat): DuelState {
	if (!canHit(state, seat)) return state;

	const { card, deck } = take(state);
	if (!card) return state;

	const hand = [...state.hands[seat], card];
	const points = total(hand);
	const busted = points > 21;

	const next: DuelState = {
		...state,
		deck,
		hands: { ...state.hands, [seat]: hand },
		status: { ...state.status, [seat]: busted ? 'BUSTED' : points === 21 ? 'STOOD' : 'PLAYING' },
		lastAction: busted
			? `Estourou com ${points} ao comprar ${cardLabel(card)}.`
			: `Comprou ${cardLabel(card)} e está com ${points}.`,
	};

	if (points < 21) return next;
	return afterAction(next, next.lastAction);
}

/** Para de comprar e passa a vez. */
export function stand(state: DuelState, seat: DuelSeat): DuelState {
	if (!canHit(state, seat)) return state;

	const points = total(state.hands[seat]);
	const next: DuelState = {
		...state,
		status: { ...state.status, [seat]: 'STOOD' },
		lastAction: `Parou com ${points}.`,
	};

	return afterAction(next, next.lastAction);
}

/** Abre a rodada seguinte mantendo o placar. */
export function startNextRound(state: DuelState): DuelState | null {
	if (state.phase !== 'ROUND_END') return null;

	const base: DuelState = {
		deck: createDeck(),
		dealerHand: [],
		hands: emptyHands(),
		status: playingStatus(),
		turn: 'HOST',
		scores: state.scores,
		roundResults: { HOST: null, GUEST: null },
		round: state.round + 1,
		phase: 'PLAYERS',
		matchWinner: null,
		lastAction: `Rodada ${state.round + 1}: cartas novas na mesa.`,
	};

	return dealDealer(dealCards(dealCards(base, 'HOST', 2), 'GUEST', 2), 2);
}
