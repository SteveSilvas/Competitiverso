/**
 * Regras do Uno para dois jogadores (você contra o bot): 108 cartas, jogue uma
 * carta da mesma cor ou do mesmo símbolo da mesa, use cartas de ação e curingas
 * e bata primeiro. Tudo aqui é função pura — a tela só desenha e dispara ações.
 */

export type UnoColor = 'RED' | 'YELLOW' | 'GREEN' | 'BLUE';
export type UnoKind = 'NUMBER' | 'SKIP' | 'REVERSE' | 'DRAW_TWO' | 'WILD' | 'WILD_DRAW_FOUR';
export type UnoPlayer = 'PLAYER' | 'BOT';

export interface UnoCard {
	id: string;
	/** `null` nos curingas, que valem qualquer cor. */
	color: UnoColor | null;
	kind: UnoKind;
	/** Só nas cartas de número (0–9). */
	value?: number;
}

export type UnoPhase = 'TURN' | 'CHOOSING_COLOR' | 'HAND_END' | 'MATCH_END';

export interface UnoState {
	deck: UnoCard[];
	discard: UnoCard[];
	hands: Record<UnoPlayer, UnoCard[]>;
	turn: UnoPlayer;
	phase: UnoPhase;
	/** Cor exigida na mesa; depois de um curinga vale a cor escolhida. */
	activeColor: UnoColor;
	choosingPlayer: UnoPlayer | null;
	pendingCardId: string | null;
	/** Carta comprada neste turno, que ainda pode ser jogada antes de passar. */
	drawnCardId: string | null;
	handsWon: Record<UnoPlayer, number>;
	handNumber: number;
	winner: UnoPlayer | null;
	matchWinner: UnoPlayer | null;
	lastAction: string;
}

export const UNO_HAND_SIZE = 7;
export const UNO_MATCH_HANDS = 3;

const COLORS: UnoColor[] = ['RED', 'YELLOW', 'GREEN', 'BLUE'];

const COLOR_NAME: Record<UnoColor, string> = {
	RED: 'vermelho',
	YELLOW: 'amarelo',
	GREEN: 'verde',
	BLUE: 'azul',
};

export function colorName(color: UnoColor): string {
	return COLOR_NAME[color];
}

export function cardLabel(card: UnoCard): string {
	switch (card.kind) {
		case 'NUMBER':
			return String(card.value ?? 0);
		case 'SKIP':
			return 'Pular';
		case 'REVERSE':
			return 'Inverter';
		case 'DRAW_TWO':
			return '+2';
		case 'WILD':
			return 'Coringa';
		case 'WILD_DRAW_FOUR':
			return '+4';
	}
}

export function isWild(card: UnoCard): boolean {
	return card.kind === 'WILD' || card.kind === 'WILD_DRAW_FOUR';
}

function shuffle<T>(items: T[]): T[] {
	const out = [...items];
	for (let i = out.length - 1; i > 0; i -= 1) {
		const j = Math.floor(Math.random() * (i + 1));
		[out[i], out[j]] = [out[j], out[i]];
	}
	return out;
}

export function createDeck(): UnoCard[] {
	const deck: UnoCard[] = [];
	let seq = 0;
	const push = (color: UnoColor | null, kind: UnoKind, value?: number) => {
		deck.push({ id: `u${seq}`, color, kind, value });
		seq += 1;
	};

	for (const color of COLORS) {
		push(color, 'NUMBER', 0);
		for (let value = 1; value <= 9; value += 1) {
			push(color, 'NUMBER', value);
			push(color, 'NUMBER', value);
		}
		for (const kind of ['SKIP', 'REVERSE', 'DRAW_TWO'] as UnoKind[]) {
			push(color, kind);
			push(color, kind);
		}
	}

	for (let i = 0; i < 4; i += 1) {
		push(null, 'WILD');
		push(null, 'WILD_DRAW_FOUR');
	}

	return shuffle(deck);
}

export function topCard(state: UnoState): UnoCard {
	return state.discard[state.discard.length - 1];
}

/** O +4 só vale quando a mão não tem nenhuma carta da cor da mesa. */
export function canPlayCard(state: UnoState, card: UnoCard): boolean {
	if (state.phase !== 'TURN') return false;

	if (card.kind === 'WILD') return true;
	if (card.kind === 'WILD_DRAW_FOUR') {
		return !state.hands[state.turn].some((held) => held.color === state.activeColor);
	}
	if (card.color === state.activeColor) return true;

	const top = topCard(state);
	if (!top) return true;
	if (card.kind === 'NUMBER') return top.kind === 'NUMBER' && card.value === top.value;
	return top.kind === card.kind;
}

export function playableCards(state: UnoState): UnoCard[] {
	return state.hands[state.turn].filter((card) => canPlayCard(state, card));
}

function nextPlayer(player: UnoPlayer): UnoPlayer {
	return player === 'PLAYER' ? 'BOT' : 'PLAYER';
}

function playerName(player: UnoPlayer): string {
	return player === 'PLAYER' ? 'Você' : 'O bot';
}

function drawCards(state: UnoState, player: UnoPlayer, count: number): UnoState {
	let next = state;

	for (let i = 0; i < count; i += 1) {
		let deck = next.deck;
		let discard = next.discard;

		if (deck.length === 0) {
			const top = discard[discard.length - 1];
			const rest = discard.slice(0, -1);
			if (rest.length === 0) return next;
			deck = shuffle(rest);
			discard = top ? [top] : [];
		}

		const card = deck[deck.length - 1];
		next = {
			...next,
			deck: deck.slice(0, -1),
			discard,
			hands: { ...next.hands, [player]: [...next.hands[player], card] },
		};
	}

	return next;
}

function endHand(state: UnoState, winner: UnoPlayer, reason: string): UnoState {
	const handsWon = { ...state.handsWon, [winner]: state.handsWon[winner] + 1 };
	const matchWinner = handsWon[winner] >= UNO_MATCH_HANDS ? winner : null;

	return {
		...state,
		handsWon,
		winner,
		matchWinner,
		phase: matchWinner ? 'MATCH_END' : 'HAND_END',
		choosingPlayer: null,
		pendingCardId: null,
		drawnCardId: null,
		lastAction: reason,
	};
}

function resolvePlay(state: UnoState, player: UnoPlayer, card: UnoCard, chosenColor?: UnoColor): UnoState {
	const hand = state.hands[player].filter((held) => held.id !== card.id);
	const hands = { ...state.hands, [player]: hand };
	const activeColor = card.color ?? chosenColor ?? state.activeColor;
	const who = playerName(player);
	const uno = hand.length === 1 ? ' UNO!' : '';

	const next: UnoState = {
		...state,
		discard: [...state.discard, card],
		hands,
		activeColor,
		phase: 'TURN',
		turn: nextPlayer(player),
		choosingPlayer: null,
		pendingCardId: null,
		drawnCardId: null,
		lastAction: `${who} jogou ${cardLabel(card)}.${uno}`,
	};

	if (hand.length === 0) {
		return endHand(next, player, `${who} bateu primeiro e levou a mão!`);
	}

	switch (card.kind) {
		case 'SKIP':
		case 'REVERSE':
			return {
				...next,
				turn: player,
				lastAction: `${who} jogou ${cardLabel(card)} — o adversário perde a vez.${uno}`,
			};
		case 'DRAW_TWO':
			return {
				...drawCards(next, nextPlayer(player), 2),
				turn: player,
				lastAction: `${who} jogou +2 — o adversário compra duas e perde a vez.${uno}`,
			};
		case 'WILD_DRAW_FOUR':
			return {
				...drawCards(next, nextPlayer(player), 4),
				turn: player,
				lastAction: `${who} jogou +4 e pediu ${colorName(activeColor)} — o adversário compra quatro.${uno}`,
			};
		case 'WILD':
			return { ...next, lastAction: `${who} jogou coringa e pediu ${colorName(activeColor)}.${uno}` };
		default:
			return next;
	}
}

/** Cor mais frequente na mão de quem escolhe; empate fica com a primeira da ordem. */
function pickColor(state: UnoState, player: UnoPlayer): UnoColor {
	const counts: Record<UnoColor, number> = { RED: 0, YELLOW: 0, GREEN: 0, BLUE: 0 };
	for (const card of state.hands[player]) {
		if (card.color) counts[card.color] += 1;
	}

	let best: UnoColor = COLORS[Math.floor(Math.random() * COLORS.length)];
	let bestCount = 0;
	for (const color of COLORS) {
		if (counts[color] > bestCount) {
			best = color;
			bestCount = counts[color];
		}
	}

	return best;
}

function chooseBotCard(state: UnoState, options: UnoCard[]): UnoCard {
	const attack =
		options.find((card) => card.kind === 'DRAW_TWO') ?? options.find((card) => card.kind === 'WILD_DRAW_FOUR');
	const numbers = options.filter((card) => card.kind === 'NUMBER');
	const actions = options.filter((card) => card.kind === 'SKIP' || card.kind === 'REVERSE');
	const wilds = options.filter(isWild);

	// Com o adversário perto de bater, atacar vale mais que guardar a carta.
	if (state.hands.PLAYER.length <= 2 && attack) return attack;

	return numbers[0] ?? actions[0] ?? attack ?? wilds[0] ?? options[0];
}

function deal(state: UnoState, starter: UnoPlayer): UnoState {
	const deck = createDeck();
	let cursor = deck.length;
	const take = () => {
		cursor -= 1;
		return deck[cursor];
	};

	const hands: Record<UnoPlayer, UnoCard[]> = { PLAYER: [], BOT: [] };
	for (let i = 0; i < UNO_HAND_SIZE; i += 1) {
		hands.PLAYER.push(take());
		hands.BOT.push(take());
	}

	// A mesa abre com uma carta de cor; curingas voltam para o fim do monte.
	let opening = take();
	const setAside: UnoCard[] = [];
	while (opening && isWild(opening)) {
		setAside.push(opening);
		opening = take();
	}

	const remaining = shuffle([...setAside, ...deck.slice(0, cursor)]);

	return {
		...state,
		deck: remaining,
		discard: [opening],
		hands,
		turn: starter,
		phase: 'TURN',
		activeColor: opening.color ?? 'RED',
		choosingPlayer: null,
		pendingCardId: null,
		drawnCardId: null,
		winner: null,
		lastAction:
			starter === 'PLAYER'
				? 'Combine a cor ou o símbolo da mesa.'
				: 'O bot começa a mão.',
	};
}

export function createUnoState(): UnoState {
	return deal(
		{
			deck: [],
			discard: [],
			hands: { PLAYER: [], BOT: [] },
			turn: 'PLAYER',
			phase: 'TURN',
			activeColor: 'RED',
			choosingPlayer: null,
			pendingCardId: null,
			drawnCardId: null,
			handsWon: { PLAYER: 0, BOT: 0 },
			handNumber: 1,
			winner: null,
			matchWinner: null,
			lastAction: '',
		},
		'PLAYER'
	);
}

export function playerPlayCard(state: UnoState, cardId: string): UnoState {
	return playCardAs(state, 'PLAYER', cardId);
}

/** Jogada de qualquer um dos dois lados, usada também na partida por Bluetooth. */
export function playCardAs(state: UnoState, who: UnoPlayer, cardId: string): UnoState {
	if (state.phase !== 'TURN' || state.turn !== who) return state;

	const card = state.hands[who].find((held) => held.id === cardId);
	if (!card || !canPlayCard(state, card)) return state;
	// Depois de comprar, só a carta comprada pode ser jogada neste turno.
	if (state.drawnCardId && state.drawnCardId !== card.id) return state;

	if (isWild(card)) {
		return {
			...state,
			phase: 'CHOOSING_COLOR',
			choosingPlayer: who,
			pendingCardId: card.id,
			lastAction: `${who === 'PLAYER' ? 'Escolha' : 'O bot escolhe'} a cor do ${cardLabel(card)}.`,
		};
	}

	return resolvePlay(state, who, card);
}

export function playerChooseColor(state: UnoState, color: UnoColor): UnoState {
	return chooseColorAs(state, 'PLAYER', color);
}

/** Cor do coringa escolhida por quem jogou, também na partida por Bluetooth. */
export function chooseColorAs(state: UnoState, who: UnoPlayer, color: UnoColor): UnoState {
	if (state.phase !== 'CHOOSING_COLOR' || state.choosingPlayer !== who || !state.pendingCardId) return state;

	const card = state.hands[who].find((held) => held.id === state.pendingCardId);
	if (!card) return state;

	return resolvePlay(state, who, card, color);
}

export function playerDraw(state: UnoState): UnoState {
	return drawAs(state, 'PLAYER');
}

/** Compra do monte de qualquer um dos dois lados, também na partida por Bluetooth. */
export function drawAs(state: UnoState, who: UnoPlayer): UnoState {
	if (state.phase !== 'TURN' || state.turn !== who || state.drawnCardId) return state;

	const next = drawCards(state, who, 1);
	const drawn = next.hands[who][next.hands[who].length - 1];
	if (!drawn) {
		return {
			...next,
			turn: nextPlayer(who),
			lastAction: who === 'PLAYER' ? 'O monte acabou. Vez do bot.' : 'O monte acabou. Sua vez.',
		};
	}

	if (canPlayCard(next, drawn)) {
		return {
			...next,
			drawnCardId: drawn.id,
			lastAction: `${who === 'PLAYER' ? 'Você comprou' : 'O bot comprou'} ${cardLabel(drawn)}. Pode jogar ou passar.`,
		};
	}

	return {
		...next,
		turn: nextPlayer(who),
		lastAction: `${who === 'PLAYER' ? 'Você comprou' : 'O bot comprou'} ${cardLabel(drawn)} e passou a vez.`,
	};
}

export function playerPass(state: UnoState): UnoState {
	return passAs(state, 'PLAYER');
}

/** Passar a vez depois de comprar, também na partida por Bluetooth. */
export function passAs(state: UnoState, who: UnoPlayer): UnoState {
	if (state.phase !== 'TURN' || state.turn !== who || !state.drawnCardId) return state;

	return {
		...state,
		turn: nextPlayer(who),
		drawnCardId: null,
		lastAction: who === 'PLAYER' ? 'Você passou a vez.' : 'O bot passou a vez.',
	};
}

/** Uma jogada do bot: escolhe a melhor carta, compra ou passa. */
export function botTurn(state: UnoState): UnoState {
	if (state.phase !== 'TURN' || state.turn !== 'BOT') return state;

	const options = playableCards(state);

	if (options.length === 0) {
		const next = drawCards(state, 'BOT', 1);
		const drawn = next.hands.BOT[next.hands.BOT.length - 1];
		if (!drawn) return { ...next, turn: 'PLAYER', lastAction: 'O monte acabou. Sua vez.' };

		if (canPlayCard(next, drawn)) {
			return resolvePlay(next, 'BOT', drawn, drawn.color ?? pickColor(next, 'BOT'));
		}

		return { ...next, turn: 'PLAYER', lastAction: 'O bot comprou e passou a vez.' };
	}

	const card = chooseBotCard(state, options);
	return resolvePlay(state, 'BOT', card, card.color ?? pickColor(state, 'BOT'));
}

export function startNextHand(state: UnoState): UnoState {
	if (state.phase !== 'HAND_END') return state;

	// Quem perdeu a mão abre a próxima.
	const starter: UnoPlayer = state.winner === 'PLAYER' ? 'BOT' : 'PLAYER';

	return deal({ ...state, handNumber: state.handNumber + 1 }, starter);
}
