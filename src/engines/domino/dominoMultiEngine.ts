import { DominoTile, canPlayTile, createDeck, hasAnyValidMove } from './dominoEngine';

/** Assentos da sala; no dominó em dupla, D0+D2 jogam contra D1+D3. */
export type DominoSeatId = 'D0' | 'D1' | 'D2' | 'D3';
export type DominoTeam = 'A' | 'B';
export type DominoWinner = DominoSeatId | DominoTeam | 'DRAW' | null;

export const DOMINO_SEATS: DominoSeatId[] = ['D0', 'D1', 'D2', 'D3'];
export const DOMINO_HAND_SIZE = 7;

export interface DominoMultiState {
	seats: DominoSeatId[];
	hands: Record<DominoSeatId, DominoTile[]>;
	boneyard: DominoTile[];
	board: DominoTile[];
	leftEnd: number | null;
	rightEnd: number | null;
	turn: DominoSeatId;
	winner: DominoWinner;
	/** Frase sem sujeito: a visão de cada jogador prefixa o nome de `lastActor`. */
	lastAction: string;
	lastActor: DominoSeatId | null;
	winReason: string;
	/** Passes seguidos; quatro (ou dois, no duelo) fecham a mesa. */
	consecutivePasses: number;
}

function emptyHands(): Record<DominoSeatId, DominoTile[]> {
	return { D0: [], D1: [], D2: [], D3: [] };
}

function seatCount(playerCount: number): 2 | 3 | 4 {
	return Math.min(4, Math.max(2, Math.round(playerCount))) as 2 | 3 | 4;
}

/** Quatro assentos jogam em duplas; dois ou três jogam cada um por si. */
export function dominoTeamMode(state: DominoMultiState): boolean {
	return state.seats.length === 4;
}

export function dominoTeamForSeat(seat: DominoSeatId, seats: DominoSeatId[]): DominoTeam | null {
	if (seats.length !== 4) return null;
	const index = seats.indexOf(seat);
	if (index < 0) return null;
	return index % 2 === 0 ? 'A' : 'B';
}

export function dominoSeatsForTeam(state: DominoMultiState, team: DominoTeam): DominoSeatId[] {
	return state.seats.filter((seat) => dominoTeamForSeat(seat, state.seats) === team);
}

export function createDominoMultiState(playerCount: number): DominoMultiState {
	const seats = DOMINO_SEATS.slice(0, seatCount(playerCount));
	const deck = createDeck();
	const hands = emptyHands();
	let cursor = 0;

	for (const seat of seats) {
		hands[seat] = deck.slice(cursor, cursor + DOMINO_HAND_SIZE);
		cursor += DOMINO_HAND_SIZE;
	}

	return {
		seats,
		hands,
		boneyard: deck.slice(cursor),
		board: [],
		leftEnd: null,
		rightEnd: null,
		turn: seats[0],
		winner: null,
		lastAction: 'Escolha qualquer pedra para abrir a mesa.',
		lastActor: null,
		winReason: '',
		consecutivePasses: 0,
	};
}

export function nextDominoSeat(state: DominoMultiState, seat: DominoSeatId): DominoSeatId {
	const index = state.seats.indexOf(seat);
	return state.seats[(index + 1) % state.seats.length];
}

function sumHandPoints(hand: DominoTile[]): number {
	return hand.reduce((total, tile) => total + tile.left + tile.right, 0);
}

function teamPoints(state: DominoMultiState, team: DominoTeam): number {
	return dominoSeatsForTeam(state, team).reduce((total, seat) => total + sumHandPoints(state.hands[seat]), 0);
}

function evaluateEnd(state: DominoMultiState): DominoMultiState {
	const emptySeat = state.seats.find((seat) => state.hands[seat].length === 0);
	if (emptySeat) {
		if (dominoTeamMode(state)) {
			const team = dominoTeamForSeat(emptySeat, state.seats);
			if (team) return { ...state, winner: team, winReason: 'bateu todas as pedras!' };
		}
		return { ...state, winner: emptySeat, winReason: 'bateu todas as pedras!' };
	}

	if (state.boneyard.length > 0 || state.consecutivePasses < state.seats.length) return state;

	if (dominoTeamMode(state)) {
		const a = teamPoints(state, 'A');
		const b = teamPoints(state, 'B');
		if (a === b) {
			return { ...state, winner: 'DRAW', winReason: `Jogo fechado com empate em ${a} pontos.` };
		}
		const winner: DominoTeam = a < b ? 'A' : 'B';
		return {
			...state,
			winner,
			winReason: `fez menos pontos no jogo fechado (${a} x ${b}).`,
		};
	}

	const points = state.seats.map((seat) => ({ seat, points: sumHandPoints(state.hands[seat]) }));
	const lowest = Math.min(...points.map((item) => item.points));
	const tied = points.filter((item) => item.points === lowest);
	if (tied.length !== 1) {
		return {
			...state,
			winner: 'DRAW',
			winReason: `Jogo fechado com empate em ${lowest} pontos.`,
		};
	}
	return {
		...state,
		winner: tied[0].seat,
		winReason: `fez menos pontos no jogo fechado (${lowest} pontos).`,
	};
}

export function playDominoTile(
	state: DominoMultiState,
	seat: DominoSeatId,
	tileId: string,
	side: 'LEFT' | 'RIGHT',
): DominoMultiState {
	if (state.winner || state.turn !== seat) return state;

	const hand = state.hands[seat];
	const tile = hand.find((item) => item.id === tileId);
	if (!tile) return state;

	const { canLeft, canRight } = canPlayTile(tile, state.leftEnd, state.rightEnd);
	if (side === 'LEFT' && !canLeft) return state;
	if (side === 'RIGHT' && !canRight) return state;

	let orientedTile: DominoTile = { ...tile };
	let newLeftEnd = state.leftEnd;
	let newRightEnd = state.rightEnd;
	let newBoard = [...state.board];

	if (state.board.length === 0) {
		newBoard = [orientedTile];
		newLeftEnd = orientedTile.left;
		newRightEnd = orientedTile.right;
	} else if (side === 'LEFT') {
		if (orientedTile.right !== state.leftEnd) {
			orientedTile = { ...orientedTile, left: tile.right, right: tile.left };
		}
		newBoard = [orientedTile, ...newBoard];
		newLeftEnd = orientedTile.left;
	} else {
		if (orientedTile.left !== state.rightEnd) {
			orientedTile = { ...orientedTile, left: tile.right, right: tile.left };
		}
		newBoard = [...newBoard, orientedTile];
		newRightEnd = orientedTile.right;
	}

	const next: DominoMultiState = {
		...state,
		hands: { ...state.hands, [seat]: hand.filter((item) => item.id !== tileId) },
		board: newBoard,
		leftEnd: newLeftEnd,
		rightEnd: newRightEnd,
		turn: nextDominoSeat(state, seat),
		lastAction: `jogou [${tile.left}|${tile.right}].`,
		lastActor: seat,
		consecutivePasses: 0,
	};

	return evaluateEnd(next);
}

export function drawFromDominoBoneyard(state: DominoMultiState, seat: DominoSeatId): DominoMultiState {
	if (state.winner || state.turn !== seat || state.boneyard.length === 0) return state;

	const [drawn, ...boneyard] = state.boneyard;
	return {
		...state,
		boneyard,
		hands: { ...state.hands, [seat]: [...state.hands[seat], drawn] },
		lastAction: 'comprou uma pedra do monte.',
		lastActor: seat,
	};
}

export function passDominoTurn(state: DominoMultiState, seat: DominoSeatId): DominoMultiState {
	if (state.winner || state.turn !== seat || state.boneyard.length > 0) return state;
	if (hasAnyValidMove(state.hands[seat], state.leftEnd, state.rightEnd)) return state;

	const passes = state.consecutivePasses + 1;
	const next: DominoMultiState = {
		...state,
		turn: nextDominoSeat(state, seat),
		lastAction: 'passou a vez.',
		lastActor: seat,
		consecutivePasses: passes,
	};

	return evaluateEnd(next);
}
