import {
	TrucoCard,
	TrucoStake,
	TRUCO_CARDS_PER_HAND,
	TRUCO_MATCH_POINTS,
	TRUCO_STAKES,
	cardLabel,
	cardStrength,
	createTrucoDeck,
	nextStake,
} from './trucoEngine';

/** No truco em quartetos, T0+T2 jogam contra T1+T3. */
export type TrucoSeatId = 'T0' | 'T1' | 'T2' | 'T3';
export type TrucoTeam = 'A' | 'B';
export type TrucoMultiWinner = TrucoTeam | 'DRAW' | null;

export const TRUCO_SEATS: TrucoSeatId[] = ['T0', 'T1', 'T2', 'T3'];

export interface TrucoMultiState {
	seats: TrucoSeatId[];
	hands: Record<TrucoSeatId, TrucoCard[]>;
	table: Record<TrucoSeatId, TrucoCard | null>;
	teamTricks: Record<TrucoTeam, number>;
	turn: TrucoSeatId;
	starter: TrucoSeatId;
	trickStarter: TrucoSeatId;
	stake: TrucoStake;
	pendingTruco: { caller: TrucoSeatId; value: TrucoStake } | null;
	scores: Record<TrucoTeam, number>;
	handWinner: TrucoMultiWinner;
	handWinnerSeat: TrucoSeatId | null;
	matchWinner: TrucoTeam | null;
	/** Frase sem sujeito: a visão prefixa o nome de `lastActor`. */
	lastAction: string;
	lastActor: TrucoSeatId | null;
}

function emptyHands(): Record<TrucoSeatId, TrucoCard[]> {
	return { T0: [], T1: [], T2: [], T3: [] };
}

function emptyTable(): Record<TrucoSeatId, TrucoCard | null> {
	return { T0: null, T1: null, T2: null, T3: null };
}

function seatsFor(playerCount: number): TrucoSeatId[] {
	return playerCount >= 4 ? TRUCO_SEATS : TRUCO_SEATS.slice(0, 2);
}

export function trucoTeamForSeat(seat: TrucoSeatId, seats: TrucoSeatId[]): TrucoTeam | null {
	const index = seats.indexOf(seat);
	if (index < 0) return null;
	return index % 2 === 0 ? 'A' : 'B';
}

export function trucoSeatsForTeam(state: TrucoMultiState, team: TrucoTeam): TrucoSeatId[] {
	return state.seats.filter((seat) => trucoTeamForSeat(seat, state.seats) === team);
}

export function nextTrucoSeat(state: TrucoMultiState, seat: TrucoSeatId): TrucoSeatId {
	const index = state.seats.indexOf(seat);
	return state.seats[(index + 1) % state.seats.length];
}

function nextOpponentSeat(state: TrucoMultiState, seat: TrucoSeatId): TrucoSeatId {
	let next = nextTrucoSeat(state, seat);
	while (trucoTeamForSeat(next, state.seats) === trucoTeamForSeat(seat, state.seats)) {
		next = nextTrucoSeat(state, next);
	}
	return next;
}

function deal(state: TrucoMultiState, starter: TrucoSeatId): TrucoMultiState {
	const deck = createTrucoDeck();
	const hands = emptyHands();
	let cursor = 0;
	for (const seat of state.seats) {
		hands[seat] = deck.slice(cursor, cursor + TRUCO_CARDS_PER_HAND);
		cursor += TRUCO_CARDS_PER_HAND;
	}

	return {
		...state,
		hands,
		table: emptyTable(),
		teamTricks: { A: 0, B: 0 },
		turn: starter,
		starter,
		trickStarter: starter,
		stake: 1,
		pendingTruco: null,
		handWinner: null,
		handWinnerSeat: null,
		lastAction: 'Jogue uma carta.',
		lastActor: null,
	};
}

export function createTrucoMultiState(playerCount: number): TrucoMultiState {
	const seats = seatsFor(playerCount);
	const base: TrucoMultiState = {
		seats,
		hands: emptyHands(),
		table: emptyTable(),
		teamTricks: { A: 0, B: 0 },
		turn: seats[0],
		starter: seats[0],
		trickStarter: seats[0],
		stake: 1,
		pendingTruco: null,
		scores: { A: 0, B: 0 },
		handWinner: null,
		handWinnerSeat: null,
		matchWinner: null,
		lastAction: 'Jogue uma carta.',
		lastActor: null,
	};
	return deal(base, seats[0]);
}

function finishHand(state: TrucoMultiState, winner: TrucoMultiWinner, winnerSeat: TrucoSeatId | null): TrucoMultiState {
	const points = winner === 'DRAW' ? 0 : state.stake;
	const scores: Record<TrucoTeam, number> = {
		A: state.scores.A + (winner === 'A' ? points : 0),
		B: state.scores.B + (winner === 'B' ? points : 0),
	};
	const matchWinner: TrucoTeam | null =
		scores.A >= TRUCO_MATCH_POINTS ? 'A' : scores.B >= TRUCO_MATCH_POINTS ? 'B' : null;

	return {
		...state,
		scores,
		handWinner: winner,
		handWinnerSeat: winnerSeat,
		matchWinner,
	};
}

function allHandsEmpty(state: TrucoMultiState): boolean {
	return state.seats.every((seat) => state.hands[seat].length === 0);
}

function resolveTrick(state: TrucoMultiState): TrucoMultiState {
	const entries = state.seats.map((seat) => ({
		seat,
		card: state.table[seat] as TrucoCard,
	}));
	const best = Math.max(...entries.map((entry) => cardStrength(entry.card)));
	const winners = entries.filter((entry) => cardStrength(entry.card) === best);
	const cleared: TrucoMultiState = { ...state, table: emptyTable() };

	if (winners.length !== 1) {
		if (allHandsEmpty(cleared)) {
			return {
				...finishHand(cleared, 'DRAW', null),
				lastAction: 'Mão empatada: ninguém pontuou.',
				lastActor: null,
			};
		}
		return {
			...cleared,
			turn: state.trickStarter,
			trickStarter: state.trickStarter,
			lastAction: 'Vaza empatada: ninguém pontuou.',
			lastActor: null,
		};
	}

	const winner = winners[0];
	const team = trucoTeamForSeat(winner.seat, state.seats);
	if (!team) return state;

	const teamTricks = {
		...cleared.teamTricks,
		[team]: cleared.teamTricks[team] + 1,
	};
	const next: TrucoMultiState = {
		...cleared,
		teamTricks,
		lastAction: `${cardLabel(winner.card)} fez a vaza.`,
		lastActor: winner.seat,
	};

	if (teamTricks[team] >= 2) {
		return {
			...finishHand(next, team, winner.seat),
			lastAction: `${cardLabel(winner.card)} fez a vaza e fechou a mão.`,
		};
	}
	if (allHandsEmpty(next)) {
		return {
			...finishHand(next, 'DRAW', null),
			lastAction: 'Mão empatada: ninguém pontuou.',
			lastActor: null,
		};
	}

	return { ...next, turn: winner.seat, trickStarter: winner.seat };
}

export function playTrucoCard(state: TrucoMultiState, seat: TrucoSeatId, cardId: string): TrucoMultiState {
	if (state.matchWinner || state.handWinner || state.pendingTruco || state.turn !== seat) return state;

	const hand = state.hands[seat];
	const card = hand.find((item) => item.id === cardId);
	if (!card) return state;

	const firstCard = state.seats.every((item) => state.table[item] === null);
	const next: TrucoMultiState = {
		...state,
		hands: {
			...state.hands,
			[seat]: hand.filter((item) => item.id !== cardId),
		},
		table: { ...state.table, [seat]: card },
		trickStarter: firstCard ? seat : state.trickStarter,
		turn: nextTrucoSeat(state, seat),
		lastAction: `jogou ${cardLabel(card)}.`,
		lastActor: seat,
	};

	if (state.seats.every((item) => next.table[item] !== null)) return resolveTrick(next);
	return next;
}

export function callTrucoMulti(state: TrucoMultiState, seat: TrucoSeatId): TrucoMultiState {
	if (state.matchWinner || state.handWinner || state.pendingTruco || state.turn !== seat) return state;

	const value = nextStake(state.stake);
	if (!value) return state;

	return {
		...state,
		pendingTruco: { caller: seat, value },
		turn: nextOpponentSeat(state, seat),
		lastAction: `pediu truco! Vale ${value}.`,
		lastActor: seat,
	};
}

export function respondTrucoMulti(state: TrucoMultiState, seat: TrucoSeatId, accept: boolean): TrucoMultiState {
	const pending = state.pendingTruco;
	if (!pending || trucoTeamForSeat(seat, state.seats) === trucoTeamForSeat(pending.caller, state.seats)) {
		return state;
	}

	if (!accept) {
		const callerTeam = trucoTeamForSeat(pending.caller, state.seats);
		if (!callerTeam) return state;
		return {
			...finishHand(state, callerTeam, pending.caller),
			pendingTruco: null,
			turn: pending.caller,
			lastAction: 'correu do truco; a mão ficou com a dupla que pediu.',
			lastActor: seat,
		};
	}

	return {
		...state,
		stake: pending.value,
		pendingTruco: null,
		turn: pending.caller,
		lastAction: `aceitou o truco! A mão agora vale ${pending.value}.`,
		lastActor: seat,
	};
}

export function startNextTrucoHand(state: TrucoMultiState): TrucoMultiState {
	if (state.matchWinner) return state;
	const starter = state.handWinnerSeat ?? state.starter;
	return deal(state, starter);
}

export { TRUCO_STAKES };
