import { TrucoCard, TrucoStake, TRUCO_STAKES } from '@/engines/truco/trucoEngine';
import {
	TRUCO_SEATS,
	TrucoMultiState,
	TrucoMultiWinner,
	TrucoSeatId,
	TrucoTeam,
	callTrucoMulti,
	createTrucoMultiState,
	playTrucoCard,
	respondTrucoMulti,
	startNextTrucoHand,
	trucoTeamForSeat,
} from '@/engines/truco/trucoMultiEngine';

export const PROTOCOL_VERSION = 1;

export type TrucoMessage =
	| { v: 1; t: 'VIEW'; view: TrucoMultiView }
	| { v: 1; t: 'PLAY'; cardId: string }
	| { v: 1; t: 'TRUCO' }
	| { v: 1; t: 'ANSWER'; accept: boolean }
	| { v: 1; t: 'NEXT_HAND' }
	| { v: 1; t: 'RESTART' };

export interface TrucoSeatView {
	seat: TrucoSeatId;
	name: string;
	team: TrucoTeam | null;
	handCount: number;
}

/** Cada celular recebe a própria mão; as cartas na mesa são públicas. */
export interface TrucoMultiView {
	mySeat: TrucoSeatId;
	myHand: TrucoCard[];
	seats: TrucoSeatView[];
	table: Record<TrucoSeatId, TrucoCard | null>;
	teamTricks: Record<TrucoTeam, number>;
	turn: TrucoSeatId;
	stake: TrucoStake;
	pendingTruco: { caller: TrucoSeatId; value: TrucoStake } | null;
	scores: Record<TrucoTeam, number>;
	handWinner: TrucoMultiWinner;
	handWinnerSeat: TrucoSeatId | null;
	matchWinner: TrucoTeam | null;
	lastAction: string;
}

function isSeat(value: unknown): value is TrucoSeatId {
	return value === 'T0' || value === 'T1' || value === 'T2' || value === 'T3';
}

function isTeam(value: unknown): value is TrucoTeam {
	return value === 'A' || value === 'B';
}

function isCard(value: unknown): value is TrucoCard {
	if (!value || typeof value !== 'object') return false;
	const card = value as TrucoCard;
	const ranks = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];
	const suits = ['PAUS', 'COPAS', 'ESPADAS', 'OUROS'];
	return typeof card.id === 'string' && ranks.includes(card.rank as number) && suits.includes(card.suit as string);
}

function isStake(value: unknown): value is TrucoStake {
	return TRUCO_STAKES.includes(value as TrucoStake);
}

function isCount(value: unknown, max: number): boolean {
	return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max;
}

function isSeatView(value: unknown): value is TrucoSeatView {
	if (!value || typeof value !== 'object') return false;
	const seat = value as TrucoSeatView;
	return (
		isSeat(seat.seat) &&
		typeof seat.name === 'string' &&
		(seat.team === null || isTeam(seat.team)) &&
		isCount(seat.handCount, 3)
	);
}

export function isTrucoMultiView(value: unknown): value is TrucoMultiView {
	if (!value || typeof value !== 'object') return false;
	const view = value as TrucoMultiView;
	const pending = view.pendingTruco;
	const pendingOk =
		pending === null ||
		(Boolean(pending) &&
			typeof pending === 'object' &&
			isSeat((pending as { caller?: unknown }).caller) &&
			isStake((pending as { value?: unknown }).value));
	const table = view.table;

	return (
		isSeat(view.mySeat) &&
		Array.isArray(view.myHand) &&
		view.myHand.every(isCard) &&
		Array.isArray(view.seats) &&
		view.seats.length >= 2 &&
		view.seats.length <= TRUCO_SEATS.length &&
		view.seats.every(isSeatView) &&
		view.seats.some((seat) => seat.seat === view.mySeat) &&
		Boolean(table) &&
		typeof table === 'object' &&
		view.seats.every((seat) => table[seat.seat] === null || isCard(table[seat.seat])) &&
		Boolean(view.teamTricks) &&
		isCount(view.teamTricks.A, 2) &&
		isCount(view.teamTricks.B, 2) &&
		isSeat(view.turn) &&
		isStake(view.stake) &&
		pendingOk &&
		Boolean(view.scores) &&
		isCount(view.scores.A, 999) &&
		isCount(view.scores.B, 999) &&
		(view.handWinner === null || view.handWinner === 'DRAW' || isTeam(view.handWinner)) &&
		(view.handWinnerSeat === null || isSeat(view.handWinnerSeat)) &&
		(view.matchWinner === null || isTeam(view.matchWinner)) &&
		typeof view.lastAction === 'string'
	);
}

export function buildTrucoMultiView(
	state: TrucoMultiState,
	viewer: TrucoSeatId,
	names: Partial<Record<TrucoSeatId, string>>,
): TrucoMultiView {
	const nameFor = (seat: TrucoSeatId) => (seat === viewer ? 'Você' : names[seat]?.trim() || 'Jogador');

	const lastAction = state.lastActor ? `${nameFor(state.lastActor)} ${state.lastAction}` : state.lastAction;

	return {
		mySeat: viewer,
		myHand: state.hands[viewer],
		seats: state.seats.map((seat) => ({
			seat,
			name: nameFor(seat),
			team: trucoTeamForSeat(seat, state.seats),
			handCount: state.hands[seat].length,
		})),
		table: state.table,
		teamTricks: state.teamTricks,
		turn: state.turn,
		stake: state.stake,
		pendingTruco: state.pendingTruco,
		scores: state.scores,
		handWinner: state.handWinner,
		handWinnerSeat: state.handWinnerSeat,
		matchWinner: state.matchWinner,
		lastAction,
	};
}

export function encodeTrucoMessage(message: TrucoMessage): string {
	return JSON.stringify(message);
}

export function decodeTrucoMessage(raw: string): TrucoMessage | null {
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
			return isTrucoMultiView(view) ? { v: 1, t: 'VIEW', view } : null;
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

export function createTrucoMultiMatch(playerCount: number): TrucoMultiState {
	return createTrucoMultiState(playerCount);
}

export function applyRemoteTrucoPlay(
	state: TrucoMultiState,
	seat: TrucoSeatId,
	cardId: string,
): TrucoMultiState | null {
	if (state.matchWinner || state.handWinner || state.pendingTruco) return null;
	if (state.turn !== seat) return null;
	if (!state.hands[seat].some((card) => card.id === cardId)) return null;

	const next = playTrucoCard(state, seat, cardId);
	return next === state ? null : next;
}

export function applyRemoteTrucoCall(state: TrucoMultiState, seat: TrucoSeatId): TrucoMultiState | null {
	if (state.matchWinner || state.handWinner || state.pendingTruco) return null;
	if (state.turn !== seat) return null;

	const next = callTrucoMulti(state, seat);
	return next === state ? null : next;
}

export function applyRemoteTrucoAnswer(
	state: TrucoMultiState,
	seat: TrucoSeatId,
	accept: boolean,
): TrucoMultiState | null {
	const pending = state.pendingTruco;
	if (!pending) return null;
	if (trucoTeamForSeat(seat, state.seats) === trucoTeamForSeat(pending.caller, state.seats)) {
		return null;
	}

	const next = respondTrucoMulti(state, seat, accept);
	return next === state ? null : next;
}

export function applyRemoteTrucoNextHand(state: TrucoMultiState, seat: TrucoSeatId): TrucoMultiState | null {
	void seat;
	if (!state.handWinner || state.matchWinner) return null;
	const next = startNextTrucoHand(state);
	return next === state ? null : next;
}

export function applyRemoteTrucoRestart(playerCount: number): TrucoMultiState {
	return createTrucoMultiState(playerCount);
}
