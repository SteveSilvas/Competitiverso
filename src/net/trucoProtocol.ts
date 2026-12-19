import {
	TrucoCard,
	TrucoPlayer,
	TrucoStake,
	TrucoState,
	TRUCO_STAKES,
	callTruco,
	createInitialTrucoState,
	nextStake,
	playCard,
	respondTruco,
	startNextHand,
} from '@/engines/truco/trucoEngine';
import { Seat, Slot, seatForSlot, slotForSeat } from './seatText';

export const PROTOCOL_VERSION = 1;
/** Nome do serviço anunciado/descoberto: os dois celulares precisam usar o mesmo. */
export const ROOM_SERVICE = 'competitiverso-truco';

export type { Seat, Slot };

/**
 * O que um jogador precisa ver. Truco é de informação escondida: a mão do
 * outro vira contagem, então o estado completo nunca sai do anfitrião.
 */
export interface TrucoView {
	hand: TrucoCard[];
	opponentCount: number;
	tableMine: TrucoCard | null;
	tableTheirs: TrucoCard | null;
	myTricks: number;
	theirTricks: number;
	turn: Seat;
	stake: TrucoStake;
	pendingTruco: { caller: Seat; value: TrucoStake } | null;
	myScore: number;
	theirScore: number;
	handWinner: Seat | 'DRAW' | null;
	matchWinner: Seat | null;
	lastAction: string;
}

export type TrucoMessage =
	| { v: 1; t: 'VIEW'; view: TrucoView }
	| { v: 1; t: 'PLAY'; cardId: string }
	| { v: 1; t: 'TRUCO' }
	| { v: 1; t: 'ANSWER'; accept: boolean }
	| { v: 1; t: 'NEXT_HAND' }
	| { v: 1; t: 'RESTART' };

function handFor(state: TrucoState, slot: Slot): TrucoCard[] {
	return slot === 'PLAYER' ? state.playerHand : state.botHand;
}

function tableFor(state: TrucoState, slot: Slot): TrucoCard | null {
	return slot === 'PLAYER' ? state.tablePlayer : state.tableBot;
}

function tricksFor(state: TrucoState, slot: Slot): number {
	return slot === 'PLAYER' ? state.playerTricks : state.botTricks;
}

function scoreFor(state: TrucoState, slot: Slot): number {
	return slot === 'PLAYER' ? state.playerScore : state.botScore;
}

function seatOf(value: TrucoPlayer | 'DRAW' | null): Seat | 'DRAW' | null {
	return value === null || value === 'DRAW' ? value : seatForSlot(value);
}

export function buildView(state: TrucoState, viewer: Seat): TrucoView {
	const slot = slotForSeat(viewer);
	const other: Slot = slot === 'PLAYER' ? 'BOT' : 'PLAYER';

	return {
		hand: handFor(state, slot),
		opponentCount: handFor(state, other).length,
		tableMine: tableFor(state, slot),
		tableTheirs: tableFor(state, other),
		myTricks: tricksFor(state, slot),
		theirTricks: tricksFor(state, other),
		turn: seatForSlot(state.turn),
		stake: state.stake,
		pendingTruco: state.pendingTruco
			? { caller: seatForSlot(state.pendingTruco.caller), value: state.pendingTruco.value }
			: null,
		myScore: scoreFor(state, slot),
		theirScore: scoreFor(state, other),
		handWinner: seatOf(state.handWinner),
		matchWinner: seatOf(state.matchWinner) as Seat | null,
		lastAction: state.lastAction,
	};
}

const RANKS = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];
const SUITS = ['PAUS', 'COPAS', 'ESPADAS', 'OUROS'];

function isCard(value: unknown): value is TrucoCard {
	if (!value || typeof value !== 'object') return false;
	const card = value as TrucoCard;
	return (
		typeof card.id === 'string' &&
		RANKS.includes(card.rank as number) &&
		SUITS.includes(card.suit as string)
	);
}

function isStake(value: unknown): value is TrucoStake {
	return TRUCO_STAKES.includes(value as TrucoStake);
}

function isSeat(value: unknown): value is Seat {
	return value === 'HOST' || value === 'GUEST';
}

function isHandWinner(value: unknown): value is Seat | 'DRAW' | null {
	return value === null || value === 'DRAW' || isSeat(value);
}

function isCount(value: unknown, max: number): boolean {
	return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max;
}

export function isTrucoView(value: unknown): value is TrucoView {
	if (!value || typeof value !== 'object') return false;
	const view = value as TrucoView;
	const pending = view.pendingTruco;
	const pendingOk =
		pending === null ||
		(Boolean(pending) &&
			typeof pending === 'object' &&
			isSeat((pending as { caller?: unknown }).caller) &&
			isStake((pending as { value?: unknown }).value));

	return (
		Array.isArray(view.hand) &&
		view.hand.every(isCard) &&
		isCount(view.opponentCount, 3) &&
		(view.tableMine === null || isCard(view.tableMine)) &&
		(view.tableTheirs === null || isCard(view.tableTheirs)) &&
		isCount(view.myTricks, 2) &&
		isCount(view.theirTricks, 2) &&
		isSeat(view.turn) &&
		isStake(view.stake) &&
		pendingOk &&
		isCount(view.myScore, 999) &&
		isCount(view.theirScore, 999) &&
		isHandWinner(view.handWinner) &&
		(view.matchWinner === null || isSeat(view.matchWinner)) &&
		typeof view.lastAction === 'string'
	);
}

export function encodeMessage(message: TrucoMessage): string {
	return JSON.stringify(message);
}

/** Retorna `null` para qualquer payload inválido (versão errada, lixo, estado corrompido). */
export function decodeMessage(raw: string): TrucoMessage | null {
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
		case 'VIEW': {
			const { view } = parsed as { view?: unknown };
			return isTrucoView(view) ? { v: 1, t: 'VIEW', view } : null;
		}
		case 'PLAY': {
			const { cardId } = parsed as { cardId?: unknown };
			return typeof cardId === 'string' ? { v: 1, t: 'PLAY', cardId } : null;
		}
		case 'TRUCO':
			return { v: 1, t: 'TRUCO' };
		case 'ANSWER': {
			const { accept } = parsed as { accept?: unknown };
			return typeof accept === 'boolean' ? { v: 1, t: 'ANSWER', accept } : null;
		}
		case 'NEXT_HAND':
			return { v: 1, t: 'NEXT_HAND' };
		case 'RESTART':
			return { v: 1, t: 'RESTART' };
		default:
			return null;
	}
}

/**
 * Aplica a carta recebida de um celular. O motor só devolve um estado novo se
 * for a vez daquele lado, a carta estiver na mão dele e não houver truco
 * pendente — então um cliente alterado não consegue inventar jogada.
 */
export function applyRemotePlay(state: TrucoState, seat: Seat, cardId: string): TrucoState | null {
	const slot = slotForSeat(seat);
	if (state.matchWinner || state.handWinner || state.pendingTruco) return null;
	if (state.turn !== slot) return null;
	if (!handFor(state, slot).some((card) => card.id === cardId)) return null;

	const next = playCard(state, slot, cardId);
	return next === state ? null : next;
}

export function applyRemoteTruco(state: TrucoState, seat: Seat): TrucoState | null {
	const slot = slotForSeat(seat);
	if (state.matchWinner || state.handWinner || state.pendingTruco) return null;
	if (state.turn !== slot) return null;
	if (!nextStake(state.stake)) return null;

	const next = callTruco(state, slot);
	return next === state ? null : next;
}

export function applyRemoteAnswer(state: TrucoState, seat: Seat, accept: boolean): TrucoState | null {
	const slot = slotForSeat(seat);
	if (!state.pendingTruco || state.pendingTruco.caller === slot) return null;

	const next = respondTruco(state, slot, accept);
	return next === state ? null : next;
}

/** Só faz sentido com a mão fechada e a partida em aberto. */
export function applyRemoteNextHand(state: TrucoState, seat: Seat): TrucoState | null {
	void seat;
	if (!state.handWinner || state.matchWinner) return null;

	const next = startNextHand(state);
	return next === state ? null : next;
}

export function applyRemoteRestart(seat: Seat): TrucoState {
	void seat;
	return createInitialTrucoState();
}
