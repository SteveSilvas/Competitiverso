/**
 * Motor do jogo da memória: estado serializável e funções puras.
 *
 * Duas pessoas (ou você contra o bot) alternam jogadas. Abrir duas cartas iguais
 * mantém a vez e soma um par; errar fecha as cartas e passa a vez. Vence quem
 * tiver mais pares quando todas as cartas estiverem casadas.
 */

export type MemoriaSeat = 0 | 1;
export type Random = () => number;

export interface MemoriaCard {
	id: number;
	/** Índice em `MEMORIA_FACES`. */
	face: number;
	matched: boolean;
}

export interface MemoriaState {
	cards: MemoriaCard[];
	pairs: number;
	/** Ids abertos na jogada atual: 0, 1 ou 2. */
	open: number[];
	/** Dois abertos esperando o `resolveMemoria` (o tempo de olhar as cartas). */
	pending: boolean;
	turn: MemoriaSeat;
	/** Pares de cada jogador. */
	score: [number, number];
	moves: number;
	/** Último par encontrado, para destacar na tela. */
	lastPair: number[] | null;
}

/** Tamanhos oferecidos na tela: 12, 20 e 30 cartas. */
export const MEMORIA_PAIR_OPTIONS = [6, 10, 15] as const;

/** Chance de o bot esquecer uma posição que já viu. */
export const DEFAULT_FORGET_CHANCE = 0.25;

function shuffled<T>(items: T[], random: Random): T[] {
	const result = [...items];
	for (let i = result.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[result[i], result[j]] = [result[j], result[i]];
	}
	return result;
}

/**
 * Partida nova. `starter` é quem abre: a partida local começa no jogador 1 e a
 * sala sorteia a primeira; da segunda em diante quem começa é quem venceu a
 * anterior (`nextMemoriaStarter`).
 */
export function createMemoriaState(
	pairs: number,
	random: Random = Math.random,
	starter: MemoriaSeat = 0
): MemoriaState {
	const faces: number[] = [];
	for (let face = 0; face < pairs; face++) faces.push(face, face);

	return {
		cards: shuffled(faces, random).map((face, id) => ({ id, face, matched: false })),
		pairs,
		open: [],
		pending: false,
		turn: starter,
		score: [0, 0],
		moves: 0,
		lastPair: null,
	};
}

export function isMemoriaOver(state: MemoriaState): boolean {
	return state.cards.length > 0 && state.cards.every((card) => card.matched);
}

export function memoriaWinner(state: MemoriaState): MemoriaSeat | 'DRAW' | null {
	if (!isMemoriaOver(state)) return null;
	const [first, second] = state.score;
	if (first === second) return 'DRAW';
	return first > second ? 0 : 1;
}

export function canFlipCard(state: MemoriaState, id: number): boolean {
	const card = state.cards[id];
	return Boolean(card) && !card.matched && !state.open.includes(id) && !state.pending && !isMemoriaOver(state);
}

export function flipCard(state: MemoriaState, id: number): MemoriaState {
	if (!canFlipCard(state, id)) return state;
	const open = [...state.open, id];
	return { ...state, open, pending: open.length === 2 };
}

/** Fecha a jogada: par certo mantém a vez, par errado passa e as cartas voltam. */
export function resolveMemoria(state: MemoriaState): MemoriaState {
	if (!state.pending || state.open.length !== 2) return state;

	const [first, second] = state.open;
	const matched = state.cards[first].face === state.cards[second].face;
	const score: [number, number] = [...state.score] as [number, number];
	if (matched) score[state.turn] += 1;

	return {
		...state,
		cards: matched
			? state.cards.map((card) => (card.id === first || card.id === second ? { ...card, matched: true } : card))
			: state.cards,
		score,
		open: [],
		pending: false,
		moves: state.moves + 1,
		lastPair: matched ? [first, second] : null,
		turn: matched ? state.turn : state.turn === 0 ? 1 : 0,
	};
}

/**
 * Quem abre a primeira partida da sala: sorteado, senão o anfitrião começaria
 * todas. O `random` é injetável para o teste.
 */
export function pickMemoriaStarter(random: Random = Math.random): MemoriaSeat {
	return random() < 0.5 ? 0 : 1;
}

/**
 * Quem abre a partida seguinte: quem venceu esta. No empate ninguém ganhou a
 * vez, então começa quem não começou — o início alterna em vez de cair sempre
 * no mesmo jogador.
 */
export function nextMemoriaStarter(state: MemoriaState, starter: MemoriaSeat): MemoriaSeat {
	const winner = memoriaWinner(state);
	if (winner === 0 || winner === 1) return winner;
	return starter === 0 ? 1 : 0;
}

/** O que o bot guardou: face → ids onde ela já apareceu (no máximo dois). */
export type MemoriaMemory = Map<number, number[]>;

export interface BotOptions {
	random?: Random;
	/** 0 nunca esquece, 1 sempre esquece. */
	forgetChance?: number;
}

function remember(memory: MemoriaMemory, face: number, id: number): void {
	const seen = memory.get(face) ?? [];
	if (seen.includes(id)) return;
	memory.set(face, [...seen, id].slice(-2));
}

/** Alimenta a memória do bot com o que está aberto ou já casado no tabuleiro. */
export function rememberRevealed(memory: MemoriaMemory, state: MemoriaState): void {
	for (const id of state.open) {
		const card = state.cards[id];
		if (card) remember(memory, card.face, id);
	}
	for (const card of state.cards) {
		if (card.matched) remember(memory, card.face, card.id);
	}
}

function pick<T>(list: T[], random: Random): T {
	return list[Math.min(list.length - 1, Math.floor(random() * list.length))];
}

/**
 * Escolhe as duas cartas do bot usando só o que ele memorizou. Ele nunca olha a
 * face de uma carta que não viu, então não trapaceia.
 */
export function chooseMemoriaMove(
	state: MemoriaState,
	memory: ReadonlyMap<number, number[]>,
	{ random = Math.random, forgetChance = DEFAULT_FORGET_CHANCE }: BotOptions = {}
): [number, number] | null {
	const freeIds = state.cards
		.filter((card) => !card.matched && !state.open.includes(card.id))
		.map((card) => card.id);

	if (freeIds.length < 2) return null;

	const free = new Set(freeIds);
	const knownPairs: [number, number][] = [];
	const knownSingles: number[] = [];
	const knownIds = new Set<number>();

	for (const ids of memory.values()) {
		const live = ids.filter((id) => free.has(id));
		live.forEach((id) => knownIds.add(id));
		if (live.length >= 2) knownPairs.push([live[0], live[1]]);
		else if (live.length === 1) knownSingles.push(live[0]);
	}

	const forgot = random() < forgetChance;

	if (!forgot && knownPairs.length > 0) return pick(knownPairs, random);

	const unknown = freeIds.filter((id) => !knownIds.has(id));

	if (!forgot && knownSingles.length > 0) {
		const first = pick(knownSingles, random);
		const candidates = (unknown.length > 0 ? unknown : freeIds).filter((id) => id !== first);
		if (candidates.length > 0) return [first, pick(candidates, random)];
	}

	const first = pick(freeIds, random);
	const rest = freeIds.filter((id) => id !== first);
	return [first, pick(rest, random)];
}
