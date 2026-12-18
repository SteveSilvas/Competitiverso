export type PifeSuit = 'OUROS' | 'ESPADAS' | 'COPAS' | 'PAUS';

export interface PifeCard {
	id: string;
	rank: number; // 1 = Ás, 11 = J, 12 = Q, 13 = K
	suit: PifeSuit;
}

export type PifePlayer = 'PLAYER' | 'BOT';
export type PifeWinner = PifePlayer | 'DRAW' | null;
export type PifePhase = 'DRAW' | 'DISCARD';

export const PIFE_HAND_SIZE = 9;
export const PIFE_COMBOS_REQUIRED = 3;
export const PIFE_MAX_RECYCLES = 1;
export const PIFE_MAX_TURNS = 60;

export const PIFE_RANK_LABEL: Record<number, string> = {
	1: 'A',
	11: 'J',
	12: 'Q',
	13: 'K',
};

export const PIFE_SUIT_SYMBOL: Record<PifeSuit, string> = {
	OUROS: '♦',
	ESPADAS: '♠',
	COPAS: '♥',
	PAUS: '♣',
};

export interface PifeState {
	deck: PifeCard[];
	discard: PifeCard[];
	playerHand: PifeCard[];
	botHand: PifeCard[];
	turn: PifePlayer;
	phase: PifePhase;
	playerWins: number;
	botWins: number;
	winner: PifeWinner;
	winReason: string;
	lastAction: string;
	// Carta recém-comprada: o bot nunca devolve essa carta ao descarte, senão
	// compra e descarta a mesma carta para sempre.
	lastDrawnId: string | null;
	// Quantas vezes o descarte já voltou para o monte nesta mão.
	recycles: number;
	// Jogadas completas nesta mão (limite evita partidas que não terminam).
	turns: number;
}

const SUITS: PifeSuit[] = ['OUROS', 'ESPADAS', 'COPAS', 'PAUS'];

function shuffle<T>(items: T[]): T[] {
	const copy = [...items];
	for (let i = copy.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[copy[i], copy[j]] = [copy[j], copy[i]];
	}
	return copy;
}

export function createPifeDeck(): PifeCard[] {
	const deck: PifeCard[] = [];
	for (const suit of SUITS) {
		for (let rank = 1; rank <= 13; rank++) {
			deck.push({ id: `${rank}-${suit}`, rank, suit });
		}
	}
	return shuffle(deck);
}

export function createInitialPifeState(): PifeState {
	const deck = createPifeDeck();
	const dealt = PIFE_HAND_SIZE * 2;

	return {
		deck: deck.slice(dealt + 1),
		discard: [deck[dealt]],
		playerHand: deck.slice(0, PIFE_HAND_SIZE),
		botHand: deck.slice(PIFE_HAND_SIZE, dealt),
		turn: 'PLAYER',
		phase: 'DRAW',
		playerWins: 0,
		botWins: 0,
		winner: null,
		winReason: '',
		lastAction: 'Sua vez: compre do monte ou pegue o descarte.',
		lastDrawnId: null,
		recycles: 0,
		turns: 0,
	};
}

export function cardLabel(card: PifeCard): string {
	return `${PIFE_RANK_LABEL[card.rank] ?? card.rank}${PIFE_SUIT_SYMBOL[card.suit]}`;
}

// Combinações que contêm a carta informada: trincas (3 do mesmo valor) e
// sequências de 3+ cartas do mesmo naipe em ordem.
function groupCandidates(hand: PifeCard[], card: PifeCard): PifeCard[][] {
	const groups: PifeCard[][] = [];

	const sameRank = hand.filter((c) => c.id !== card.id && c.rank === card.rank);
	for (let i = 0; i < sameRank.length; i++) {
		for (let j = i + 1; j < sameRank.length; j++) {
			groups.push([card, sameRank[i], sameRank[j]]);
		}
	}

	const bySuit = hand.filter((c) => c.suit === card.suit);
	const hasRank = (rank: number) => bySuit.some((c) => c.rank === rank);

	let low = card.rank;
	let high = card.rank;
	while (hasRank(low - 1)) low--;
	while (hasRank(high + 1)) high++;

	for (let start = low; start <= card.rank; start++) {
		for (let end = card.rank + 2; end <= high; end++) {
			const run: PifeCard[] = [];
			for (let rank = start; rank <= end; rank++) {
				const found = bySuit.find((c) => c.rank === rank);
				if (!found) {
					run.length = 0;
					break;
				}
				run.push(found);
			}
			if (run.length >= 3) groups.push(run);
		}
	}

	return groups;
}

// Decompõe a mão em exatamente `groups` combinações. Devolve as combinações ou
// `null` se não houver partição possível.
export function findCombos(
	hand: PifeCard[],
	groups: number = PIFE_COMBOS_REQUIRED
): PifeCard[][] | null {
	if (hand.length === 0) return groups === 0 ? [] : null;
	if (groups <= 0) return null;

	const [first, ...rest] = hand;

	for (const group of groupCandidates(hand, first)) {
		const used = new Set(group.map((c) => c.id));
		const remaining = rest.filter((c) => !used.has(c.id));
		const solved = findCombos(remaining, groups - 1);
		if (solved) return [group, ...solved];
	}

	return null;
}

export function isWinningHand(hand: PifeCard[]): boolean {
	if (hand.length !== PIFE_HAND_SIZE) return false;
	return findCombos(hand) !== null;
}

// Quanto a carta ajuda a formar combinações com o resto da mão
function cardValue(card: PifeCard, hand: PifeCard[]): number {
	let value = 0;

	for (const other of hand) {
		if (other.id === card.id) continue;
		if (other.rank === card.rank) value += 3;
		else if (other.suit === card.suit) {
			const gap = Math.abs(other.rank - card.rank);
			if (gap === 1) value += 2;
			else if (gap === 2) value += 1;
		}
	}

	return value;
}

export function handValue(hand: PifeCard[]): number {
	return hand.reduce((total, card) => total + cardValue(card, hand), 0);
}

// Sequência de 3 cartas dentro do maior run de um naipe. Runs maiores são
// cortados em 3 porque uma combinação vale 3 cartas: sobra espaço na mão para
// completar as outras combinações.
function longestSuitRun(hand: PifeCard[]): PifeCard[] | null {
	let best: PifeCard[] = [];

	for (const suit of SUITS) {
		const cards = hand.filter((c) => c.suit === suit).sort((a, b) => a.rank - b.rank);
		let run: PifeCard[] = [];

		for (const card of cards) {
			const previous = run[run.length - 1];
			run = previous && card.rank === previous.rank + 1 ? [...run, card] : [card];
			if (run.length > best.length) best = run;
		}
	}

	return best.length >= 3 ? best.slice(0, 3) : null;
}

// Separa a mão em grupos já completos (trinca ou sequência de 3+) e o que
// sobrou. O que sobra é o que o bot deve descartar.
function splitCompleteGroups(hand: PifeCard[]): PifeCard[] {
	let remaining = [...hand];

	for (;;) {
		const byRank = new Map<number, PifeCard[]>();
		for (const card of remaining) {
			byRank.set(card.rank, [...(byRank.get(card.rank) ?? []), card]);
		}

		const trinca = [...byRank.values()].find((cards) => cards.length >= 3);
		if (trinca) {
			const group = trinca.slice(0, 3);
			remaining = remaining.filter((card) => !group.includes(card));
			continue;
		}

		const run = longestSuitRun(remaining);
		if (run) {
			remaining = remaining.filter((card) => !run.includes(card));
			continue;
		}

		return remaining;
	}
}

// Monte vazio: o descarte volta para o monte (mantendo a carta do topo
// visível). Depois do limite de reciclagens a mão acaba empatada, senão a
// partida poderia rodar para sempre.
function recycleDeck(state: PifeState): PifeState {
	if (state.deck.length > 0) return state;

	if (state.discard.length <= 1 || state.recycles >= PIFE_MAX_RECYCLES) {
		return {
			...state,
			winner: 'DRAW',
			winReason: 'O monte acabou duas vezes. Mão empatada! 🤝',
		};
	}

	const top = state.discard[state.discard.length - 1];
	return {
		...state,
		deck: shuffle(state.discard.slice(0, -1)),
		discard: [top],
		recycles: state.recycles + 1,
	};
}

export function drawFromDeck(state: PifeState, who: PifePlayer): PifeState {
	if (state.winner || state.turn !== who || state.phase !== 'DRAW') return state;

	const ready = recycleDeck(state);
	if (ready.winner) return ready;
	if (ready.deck.length === 0) {
		return { ...ready, lastAction: 'Não há cartas para comprar.' };
	}

	const [drawn, ...deck] = ready.deck;

	return {
		...ready,
		deck,
		playerHand: who === 'PLAYER' ? [...ready.playerHand, drawn] : ready.playerHand,
		botHand: who === 'BOT' ? [...ready.botHand, drawn] : ready.botHand,
		phase: 'DISCARD',
		lastAction:
			who === 'PLAYER'
				? 'Você comprou do monte. Escolha uma carta para descartar.'
				: 'Bot comprou do monte.',
		lastDrawnId: drawn.id,
	};
}

export function takeFromDiscard(state: PifeState, who: PifePlayer): PifeState {
	if (state.winner || state.turn !== who || state.phase !== 'DRAW') return state;
	if (state.discard.length === 0) return state;

	const taken = state.discard[state.discard.length - 1];

	return {
		...state,
		discard: state.discard.slice(0, -1),
		playerHand: who === 'PLAYER' ? [...state.playerHand, taken] : state.playerHand,
		botHand: who === 'BOT' ? [...state.botHand, taken] : state.botHand,
		phase: 'DISCARD',
		lastAction:
			who === 'PLAYER'
				? `Você pegou ${cardLabel(taken)} do descarte. Escolha uma carta para descartar.`
				: `Bot pegou ${cardLabel(taken)} do descarte.`,
		lastDrawnId: taken.id,
	};
}

export function discardCard(state: PifeState, who: PifePlayer, cardId: string): PifeState {
	if (state.winner || state.turn !== who || state.phase !== 'DISCARD') return state;

	const hand = who === 'PLAYER' ? state.playerHand : state.botHand;
	const card = hand.find((c) => c.id === cardId);
	if (!card) return state;

	const nextHand = hand.filter((c) => c.id !== cardId);
	const turns = state.turns + 1;
	const nextState: PifeState = {
		...state,
		playerHand: who === 'PLAYER' ? nextHand : state.playerHand,
		botHand: who === 'BOT' ? nextHand : state.botHand,
		discard: [...state.discard, card],
		turn: who === 'PLAYER' ? 'BOT' : 'PLAYER',
		phase: 'DRAW',
		lastAction:
			who === 'PLAYER' ? `Você descartou ${cardLabel(card)}.` : `Bot descartou ${cardLabel(card)}.`,
		lastDrawnId: null,
		turns,
	};

	if (!isWinningHand(nextHand)) {
		if (turns >= PIFE_MAX_TURNS) {
			return {
				...nextState,
				winner: 'DRAW',
				winReason: 'Limite de jogadas atingido. Mão empatada! 🤝',
			};
		}
		return nextState;
	}

	return {
		...nextState,
		winner: who,
		playerWins: who === 'PLAYER' ? state.playerWins + 1 : state.playerWins,
		botWins: who === 'BOT' ? state.botWins + 1 : state.botWins,
		winReason:
			who === 'PLAYER'
				? 'Você bateu com 3 combinações! 🎉'
				: 'O Bot bateu primeiro. Tente de novo! 🤖',
	};
}

export function startNextHand(state: PifeState): PifeState {
	const fresh = createInitialPifeState();
	return { ...fresh, playerWins: state.playerWins, botWins: state.botWins };
}

// O bot pega o descarte só quando ele encaixa de verdade (mesmo valor ou
// vizinho imediato no naipe). Carta fraca não vale o turno: melhor comprar do
// monte, o que também evita os dois jogadores trocarem as mesmas cartas para
// sempre.
export function chooseBotDraw(state: PifeState): 'DECK' | 'DISCARD' {
	const top = state.discard[state.discard.length - 1];
	if (!top) return 'DECK';

	const gain = handValue([...state.botHand, top]) - handValue(state.botHand);
	return gain >= 3 ? 'DISCARD' : 'DECK';
}

// Descarta a carta que menos contribui para combinações, nunca a que acabou de
// comprar e preferindo cartas que não fazem parte de nenhum grupo.
export function chooseBotDiscard(state: PifeState): string {
	const withoutDrawn = state.botHand.filter((card) => card.id !== state.lastDrawnId);
	const pool = withoutDrawn.length > 0 ? withoutDrawn : state.botHand;

	const loose = splitCompleteGroups(pool);
	const candidates = loose.length > 0 ? loose : pool;

	let worst = candidates[0];
	let worstValue = Number.POSITIVE_INFINITY;

	for (const card of candidates) {
		const value = cardValue(card, state.botHand);
		if (value < worstValue) {
			worst = card;
			worstValue = value;
		}
	}

	return worst.id;
}
