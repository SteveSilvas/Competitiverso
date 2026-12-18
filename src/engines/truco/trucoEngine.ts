export type TrucoSuit = 'PAUS' | 'COPAS' | 'ESPADAS' | 'OUROS';
export type TrucoRank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 10 | 11 | 12;

export interface TrucoCard {
	id: string;
	rank: TrucoRank;
	suit: TrucoSuit;
}

export type TrucoPlayer = 'PLAYER' | 'BOT';
export type TrucoWinner = TrucoPlayer | 'DRAW' | null;
export type TrucoStake = 1 | 3 | 6 | 9 | 12;

export const TRUCO_MATCH_POINTS = 12;
export const TRUCO_STAKES: TrucoStake[] = [1, 3, 6, 9, 12];
export const TRUCO_CARDS_PER_HAND = 3;

const SUITS: TrucoSuit[] = ['PAUS', 'COPAS', 'ESPADAS', 'OUROS'];
const RANKS: TrucoRank[] = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];

// Manilhas fixas (truco mineiro): todos os 4, na ordem paus > copas > espadas > ouros.
const MANILHA_RANK = 4;
const MANILHA_ORDER: Record<TrucoSuit, number> = { PAUS: 4, COPAS: 3, ESPADAS: 2, OUROS: 1 };
const RANK_STRENGTH: Record<number, number> = {
	3: 10,
	2: 9,
	1: 8,
	12: 7,
	11: 6,
	10: 5,
	7: 4,
	6: 3,
	5: 2,
};

export const TRUCO_RANK_LABEL: Record<number, string> = {
	1: 'A',
	10: 'Q',
	11: 'J',
	12: 'K',
};

export const TRUCO_SUIT_SYMBOL: Record<TrucoSuit, string> = {
	PAUS: '♣',
	COPAS: '♥',
	ESPADAS: '♠',
	OUROS: '♦',
};

export interface TrucoState {
	playerHand: TrucoCard[];
	botHand: TrucoCard[];
	tablePlayer: TrucoCard | null;
	tableBot: TrucoCard | null;
	playerTricks: number;
	botTricks: number;
	turn: TrucoPlayer;
	starter: TrucoPlayer;
	trickStarter: TrucoPlayer;
	stake: TrucoStake;
	pendingTruco: { caller: TrucoPlayer; value: TrucoStake } | null;
	playerScore: number;
	botScore: number;
	handWinner: TrucoWinner;
	matchWinner: TrucoPlayer | null;
	lastAction: string;
}

function shuffle<T>(items: T[]): T[] {
	const copy = [...items];
	for (let i = copy.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[copy[i], copy[j]] = [copy[j], copy[i]];
	}
	return copy;
}

export function createTrucoDeck(): TrucoCard[] {
	const deck: TrucoCard[] = [];
	for (const suit of SUITS) {
		for (const rank of RANKS) {
			deck.push({ id: `${rank}-${suit}`, rank, suit });
		}
	}
	return shuffle(deck);
}

export function cardStrength(card: TrucoCard): number {
	if (card.rank === MANILHA_RANK) return 100 + MANILHA_ORDER[card.suit];
	return RANK_STRENGTH[card.rank];
}

export function isManilha(card: TrucoCard): boolean {
	return card.rank === MANILHA_RANK;
}

export function cardLabel(card: TrucoCard): string {
	return `${TRUCO_RANK_LABEL[card.rank] ?? card.rank}${TRUCO_SUIT_SYMBOL[card.suit]}`;
}

function deal(starter: TrucoPlayer): Pick<
	TrucoState,
	'playerHand' | 'botHand' | 'tablePlayer' | 'tableBot' | 'playerTricks' | 'botTricks' | 'turn' | 'starter' | 'trickStarter' | 'stake' | 'pendingTruco' | 'handWinner'
> {
	const deck = createTrucoDeck();

	return {
		playerHand: deck.slice(0, TRUCO_CARDS_PER_HAND),
		botHand: deck.slice(TRUCO_CARDS_PER_HAND, TRUCO_CARDS_PER_HAND * 2),
		tablePlayer: null,
		tableBot: null,
		playerTricks: 0,
		botTricks: 0,
		turn: starter,
		starter,
		trickStarter: starter,
		stake: 1,
		pendingTruco: null,
		handWinner: null,
	};
}

export function createInitialTrucoState(): TrucoState {
	return {
		...deal('PLAYER'),
		playerScore: 0,
		botScore: 0,
		matchWinner: null,
		lastAction: 'Sua vez de jogar uma carta.',
	};
}

function nextStake(stake: TrucoStake): TrucoStake | null {
	const index = TRUCO_STAKES.indexOf(stake);
	return index >= 0 && index < TRUCO_STAKES.length - 1 ? TRUCO_STAKES[index + 1] : null;
}

function finishHand(state: TrucoState, winner: TrucoWinner, reason?: string): TrucoState {
	const points = winner === 'DRAW' ? 0 : state.stake;
	const playerScore = state.playerScore + (winner === 'PLAYER' ? points : 0);
	const botScore = state.botScore + (winner === 'BOT' ? points : 0);

	let matchWinner: TrucoPlayer | null = null;
	if (playerScore >= TRUCO_MATCH_POINTS) matchWinner = 'PLAYER';
	else if (botScore >= TRUCO_MATCH_POINTS) matchWinner = 'BOT';

	return {
		...state,
		playerScore,
		botScore,
		handWinner: winner,
		matchWinner,
		lastAction:
			reason ??
			(winner === 'DRAW'
				? 'Mão empatada: ninguém pontuou.'
				: `${winner === 'PLAYER' ? 'Você fez a mão' : 'O bot fez a mão'} e levou ${points} ponto(s).`),
	};
}

function resolveTrick(state: TrucoState): TrucoState {
	const playerCard = state.tablePlayer as TrucoCard;
	const botCard = state.tableBot as TrucoCard;

	const playerStrength = cardStrength(playerCard);
	const botStrength = cardStrength(botCard);
	const trickWinner: TrucoWinner =
		playerStrength > botStrength ? 'PLAYER' : botStrength > playerStrength ? 'BOT' : null;

	const playerTricks = state.playerTricks + (trickWinner === 'PLAYER' ? 1 : 0);
	const botTricks = state.botTricks + (trickWinner === 'BOT' ? 1 : 0);

	const message =
		trickWinner === 'PLAYER'
			? `Vaza sua: ${cardLabel(playerCard)} bate ${cardLabel(botCard)}.`
			: trickWinner === 'BOT'
				? `Vaza do bot: ${cardLabel(botCard)} bate ${cardLabel(playerCard)}.`
				: `Vaza empatada: ${cardLabel(playerCard)} x ${cardLabel(botCard)}.`;

	const base: TrucoState = {
		...state,
		playerTricks,
		botTricks,
		tablePlayer: null,
		tableBot: null,
		lastAction: message,
	};

	if (playerTricks === 2) return finishHand(base, 'PLAYER');
	if (botTricks === 2) return finishHand(base, 'BOT');
	if (base.playerHand.length === 0) return finishHand(base, 'DRAW');

	const leader = trickWinner ?? state.trickStarter;
	return { ...base, turn: leader, trickStarter: leader };
}

export function playCard(state: TrucoState, who: TrucoPlayer, cardId: string): TrucoState {
	if (state.matchWinner || state.handWinner || state.pendingTruco) return state;
	if (state.turn !== who) return state;

	const hand = who === 'PLAYER' ? state.playerHand : state.botHand;
	const card = hand.find((c) => c.id === cardId);
	if (!card) return state;

	const isFirstCard = state.tablePlayer === null && state.tableBot === null;

	const next: TrucoState = {
		...state,
		playerHand: who === 'PLAYER' ? hand.filter((c) => c.id !== cardId) : state.playerHand,
		botHand: who === 'BOT' ? hand.filter((c) => c.id !== cardId) : state.botHand,
		tablePlayer: who === 'PLAYER' ? card : state.tablePlayer,
		tableBot: who === 'BOT' ? card : state.tableBot,
		trickStarter: isFirstCard ? who : state.trickStarter,
		turn: who === 'PLAYER' ? 'BOT' : 'PLAYER',
		lastAction: `${who === 'PLAYER' ? 'Você jogou' : 'O bot jogou'} ${cardLabel(card)}.`,
	};

	if (next.tablePlayer && next.tableBot) return resolveTrick(next);

	return next;
}

export function callTruco(state: TrucoState, who: TrucoPlayer): TrucoState {
	if (state.matchWinner || state.handWinner || state.pendingTruco) return state;
	if (state.turn !== who) return state;

	const value = nextStake(state.stake);
	if (!value) return state;

	return {
		...state,
		pendingTruco: { caller: who, value },
		turn: who === 'PLAYER' ? 'BOT' : 'PLAYER',
		lastAction: `${who === 'PLAYER' ? 'Você pediu' : 'O bot pediu'} truco! Vale ${value}.`,
	};
}

export function respondTruco(state: TrucoState, who: TrucoPlayer, accept: boolean): TrucoState {
	const pending = state.pendingTruco;
	if (!pending || pending.caller === who) return state;

	if (!accept) {
		const folded: TrucoState = { ...state, pendingTruco: null, turn: pending.caller };
		const reason =
			who === 'PLAYER'
				? `Você correu do truco: o bot levou ${state.stake} ponto(s).`
				: `O bot correu do truco: você levou ${state.stake} ponto(s). 🎉`;

		return finishHand(folded, pending.caller, reason);
	}

	return {
		...state,
		stake: pending.value,
		pendingTruco: null,
		turn: pending.caller,
		lastAction: `${who === 'PLAYER' ? 'Você aceitou' : 'O bot aceitou'}! A mão agora vale ${pending.value}.`,
	};
}

export function startNextHand(state: TrucoState): TrucoState {
	if (state.matchWinner) return state;

	const starter: TrucoPlayer =
		state.handWinner === 'PLAYER' || state.handWinner === 'BOT' ? state.handWinner : state.starter;

	return {
		...state,
		...deal(starter),
		lastAction: starter === 'PLAYER' ? 'Sua vez de jogar uma carta.' : 'O bot começa a mão.',
	};
}

// Quanto a mão do bot é forte: manilhas valem mais, depois 3, 2 e Ás.
export function handStrength(hand: TrucoCard[]): number {
	return hand.reduce((total, card) => {
		if (isManilha(card)) return total + 3;
		if (card.rank === 3) return total + 2;
		if (card.rank === 2) return total + 1.5;
		if (card.rank === 1) return total + 1;
		return total;
	}, 0);
}

export function botWantsTruco(state: TrucoState): boolean {
	if (state.pendingTruco || state.handWinner || !nextStake(state.stake)) return false;

	const strength = handStrength(state.botHand);
	const chance = strength >= 4 ? 0.5 : strength >= 2.5 ? 0.25 : 0.05;

	return Math.random() < chance;
}

export function botAcceptsTruco(state: TrucoState): boolean {
	const strength = handStrength(state.botHand);
	return strength >= 2.5 || Math.random() < 0.2;
}

// Responde com a menor carta que vence a vaza; se não vence, descarta a menor.
export function chooseBotCard(state: TrucoState): string {
	const hand = [...state.botHand].sort((a, b) => cardStrength(a) - cardStrength(b));
	const playerCard = state.tablePlayer;

	if (playerCard) {
		const beating = hand.find((card) => cardStrength(card) > cardStrength(playerCard));
		if (beating) return beating.id;
	}

	return hand[0].id;
}
