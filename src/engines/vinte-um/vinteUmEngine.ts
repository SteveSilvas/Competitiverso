/**
 * Regras do 21: o jogador soma cartas tentando chegar perto de 21 sem passar,
 * e a banca joga sozinha depois que ele para. Tudo aqui é função pura — a tela
 * só desenha e dispara as ações.
 */

export type VinteUmSuit = 'OUROS' | 'ESPADAS' | 'COPAS' | 'PAUS';

export interface VinteUmCard {
	id: string;
	rank: string;
	suit: VinteUmSuit;
}

export type VinteUmPhase = 'PLAYER' | 'DEALER' | 'ROUND_END' | 'MATCH_END';
export type RoundResult = 'PLAYER' | 'DEALER' | 'DRAW';

export interface VinteUmState {
	deck: VinteUmCard[];
	playerHand: VinteUmCard[];
	dealerHand: VinteUmCard[];
	phase: VinteUmPhase;
	playerScore: number;
	dealerScore: number;
	draws: number;
	round: number;
	roundResult: RoundResult | null;
	matchWinner: 'PLAYER' | 'DEALER' | null;
	lastAction: string;
}

export const VINTE_UM_MATCH_POINTS = 5;
export const DEALER_STANDS_ON = 17;

const SUITS: VinteUmSuit[] = ['OUROS', 'ESPADAS', 'COPAS', 'PAUS'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

const SUIT_SYMBOL: Record<VinteUmSuit, string> = {
	OUROS: '♦',
	ESPADAS: '♠',
	COPAS: '♥',
	PAUS: '♣',
};

export function suitSymbol(suit: VinteUmSuit): string {
	return SUIT_SYMBOL[suit];
}

export function cardLabel(card: VinteUmCard): string {
	return `${card.rank}${SUIT_SYMBOL[card.suit]}`;
}

export function isRedSuit(suit: VinteUmSuit): boolean {
	return suit === 'COPAS' || suit === 'OUROS';
}

export function cardValue(card: VinteUmCard): number {
	if (card.rank === 'A') return 11;
	if (card.rank === 'J' || card.rank === 'Q' || card.rank === 'K') return 10;
	return Number(card.rank);
}

export function handTotal(hand: VinteUmCard[]): { total: number; soft: boolean } {
	let total = 0;
	let aces = 0;

	for (const card of hand) {
		total += cardValue(card);
		if (card.rank === 'A') aces += 1;
	}

	while (total > 21 && aces > 0) {
		total -= 10;
		aces -= 1;
	}

	return { total, soft: aces > 0 };
}

export function isNatural(hand: VinteUmCard[]): boolean {
	return hand.length === 2 && handTotal(hand).total === 21;
}

export function createDeck(): VinteUmCard[] {
	const deck: VinteUmCard[] = [];

	for (const suit of SUITS) {
		for (const rank of RANKS) {
			deck.push({ id: `${rank}-${suit}`, rank, suit });
		}
	}

	for (let i = deck.length - 1; i > 0; i -= 1) {
		const j = Math.floor(Math.random() * (i + 1));
		[deck[i], deck[j]] = [deck[j], deck[i]];
	}

	return deck;
}

function draw(state: VinteUmState, target: 'PLAYER' | 'DEALER'): VinteUmState {
	const deck = state.deck.length > 0 ? [...state.deck] : createDeck();
	const card = deck.pop() as VinteUmCard;

	return target === 'PLAYER'
		? { ...state, deck, playerHand: [...state.playerHand, card] }
		: { ...state, deck, dealerHand: [...state.dealerHand, card] };
}

function dealRound(state: VinteUmState): VinteUmState {
	let next: VinteUmState = { ...state, playerHand: [], dealerHand: [], roundResult: null };

	if (next.deck.length < 15) next = { ...next, deck: createDeck() };

	next = draw(next, 'PLAYER');
	next = draw(next, 'DEALER');
	next = draw(next, 'PLAYER');
	next = draw(next, 'DEALER');

	// 21 na mão não tem decisão a tomar: o jogador já para e a banca joga.
	if (isNatural(next.playerHand)) {
		return { ...next, phase: 'DEALER', lastAction: '21 na mão! Você parou automaticamente.' };
	}

	return { ...next, phase: 'PLAYER', lastAction: 'Sua vez: peça carta ou pare.' };
}

function resolveRound(state: VinteUmState, result: RoundResult, message: string): VinteUmState {
	const playerScore = state.playerScore + (result === 'PLAYER' ? 1 : 0);
	const dealerScore = state.dealerScore + (result === 'DEALER' ? 1 : 0);
	const draws = state.draws + (result === 'DRAW' ? 1 : 0);

	let matchWinner: 'PLAYER' | 'DEALER' | null = null;
	if (playerScore >= VINTE_UM_MATCH_POINTS) matchWinner = 'PLAYER';
	else if (dealerScore >= VINTE_UM_MATCH_POINTS) matchWinner = 'DEALER';

	return {
		...state,
		playerScore,
		dealerScore,
		draws,
		roundResult: result,
		matchWinner,
		phase: matchWinner ? 'MATCH_END' : 'ROUND_END',
		lastAction: message,
	};
}

export function createVinteUmState(): VinteUmState {
	const base: VinteUmState = {
		deck: createDeck(),
		playerHand: [],
		dealerHand: [],
		phase: 'PLAYER',
		playerScore: 0,
		dealerScore: 0,
		draws: 0,
		round: 1,
		roundResult: null,
		matchWinner: null,
		lastAction: '',
	};

	return dealRound(base);
}

export function playerHit(state: VinteUmState): VinteUmState {
	if (state.phase !== 'PLAYER') return state;

	const next = draw(state, 'PLAYER');
	const { total } = handTotal(next.playerHand);

	if (total > 21) {
		return resolveRound(
			next,
			'DEALER',
			`Você estourou com ${total}. A banca leva a rodada.`
		);
	}

	if (total === 21) {
		return { ...next, phase: 'DEALER', lastAction: 'Você chegou a 21 e parou automaticamente.' };
	}

	return { ...next, lastAction: `Você pediu carta e está com ${total}.` };
}

export function playerStand(state: VinteUmState): VinteUmState {
	if (state.phase !== 'PLAYER') return state;

	return { ...state, phase: 'DEALER', lastAction: 'Você parou. Vez da banca.' };
}

/** Uma jogada da banca: compra enquanto estiver abaixo de 17 e resolve ao chegar lá. */
export function dealerStep(state: VinteUmState): VinteUmState {
	if (state.phase !== 'DEALER') return state;

	const { total } = handTotal(state.dealerHand);

	if (total < DEALER_STANDS_ON) {
		const next = draw(state, 'DEALER');
		const after = handTotal(next.dealerHand).total;

		if (after > 21) {
			return resolveRound(next, 'PLAYER', `A banca estourou com ${after}. Você venceu!`);
		}

		return { ...next, lastAction: `A banca comprou e está com ${after}.` };
	}

	const playerTotal = handTotal(state.playerHand).total;

	if (total > playerTotal) {
		return resolveRound(state, 'DEALER', `Banca ${total} x ${playerTotal}. A banca venceu a rodada.`);
	}

	if (total < playerTotal) {
		return resolveRound(state, 'PLAYER', `Banca ${total} x ${playerTotal}. Você venceu a rodada!`);
	}

	return resolveRound(state, 'DRAW', `Empate em ${total}. A rodada foi anulada.`);
}

export function startNextRound(state: VinteUmState): VinteUmState {
	if (state.phase !== 'ROUND_END') return state;

	return dealRound({ ...state, round: state.round + 1, phase: 'PLAYER', roundResult: null });
}
