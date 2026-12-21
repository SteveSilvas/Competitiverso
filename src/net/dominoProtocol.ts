import type { DominoTile } from '@/engines/domino/dominoEngine';
import {
	DOMINO_SEATS,
	DominoMultiState,
	DominoSeatId,
	DominoTeam,
	DominoWinner,
	createDominoMultiState,
	dominoTeamForSeat,
	dominoTeamMode,
	drawFromDominoBoneyard,
	passDominoTurn,
	playDominoTile,
} from '@/engines/domino/dominoMultiEngine';

export const PROTOCOL_VERSION = 1;

export type DominoSide = 'LEFT' | 'RIGHT';

export type DominoMessage =
	| { v: 1; t: 'VIEW'; view: DominoMultiView }
	| { v: 1; t: 'PLAY'; tileId: string; side: DominoSide }
	| { v: 1; t: 'DRAW' }
	| { v: 1; t: 'PASS' }
	| { v: 1; t: 'RESTART' };

export interface DominoSeatView {
	seat: DominoSeatId;
	name: string;
	team: DominoTeam | null;
	handCount: number;
}

/** Cada celular recebe a própria mão e só a contagem das pedras dos outros. */
export interface DominoMultiView {
	mySeat: DominoSeatId;
	myHand: DominoTile[];
	seats: DominoSeatView[];
	boneyardCount: number;
	board: DominoTile[];
	leftEnd: number | null;
	rightEnd: number | null;
	turn: DominoSeatId;
	winner: DominoWinner;
	winReason: string;
	lastAction: string;
}

function isDominoSeat(value: unknown): value is DominoSeatId {
	return value === 'D0' || value === 'D1' || value === 'D2' || value === 'D3';
}

function isDominoTeam(value: unknown): value is DominoTeam {
	return value === 'A' || value === 'B';
}

function isTile(value: unknown): value is DominoTile {
	if (!value || typeof value !== 'object') return false;
	const tile = value as DominoTile;
	const pipOk = (pip: unknown) =>
		Number.isInteger(pip) && (pip as number) >= 0 && (pip as number) <= 6;
	return typeof tile.id === 'string' && pipOk(tile.left) && pipOk(tile.right);
}

function isEnd(value: unknown): boolean {
	return value === null || (Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 6);
}

function isSeatView(value: unknown): value is DominoSeatView {
	if (!value || typeof value !== 'object') return false;
	const seat = value as DominoSeatView;
	return (
		isDominoSeat(seat.seat) &&
		typeof seat.name === 'string' &&
		(seat.team === null || isDominoTeam(seat.team)) &&
		Number.isInteger(seat.handCount) &&
		seat.handCount >= 0
	);
}

export function isDominoMultiView(value: unknown): value is DominoMultiView {
	if (!value || typeof value !== 'object') return false;
	const view = value as DominoMultiView;

	return (
		isDominoSeat(view.mySeat) &&
		Array.isArray(view.myHand) &&
		view.myHand.every(isTile) &&
		Array.isArray(view.seats) &&
		view.seats.length >= 2 &&
		view.seats.length <= DOMINO_SEATS.length &&
		view.seats.every(isSeatView) &&
		view.seats.some((seat) => seat.seat === view.mySeat) &&
		Number.isInteger(view.boneyardCount) &&
		view.boneyardCount >= 0 &&
		Array.isArray(view.board) &&
		view.board.every(isTile) &&
		isEnd(view.leftEnd) &&
		isEnd(view.rightEnd) &&
		isDominoSeat(view.turn) &&
		(view.winner === null ||
			view.winner === 'DRAW' ||
			isDominoSeat(view.winner) ||
			isDominoTeam(view.winner)) &&
		typeof view.winReason === 'string' &&
		typeof view.lastAction === 'string'
	);
}

export function buildDominoMultiView(
	state: DominoMultiState,
	viewer: DominoSeatId,
	names: Partial<Record<DominoSeatId, string>>,
): DominoMultiView {
	const nameFor = (seat: DominoSeatId) =>
		seat === viewer ? 'Você' : names[seat]?.trim() || 'Jogador';

	const teamLabel = (team: DominoTeam) => {
		const members = state.seats.filter((seat) => dominoTeamForSeat(seat, state.seats) === team);
		const mine = dominoTeamForSeat(viewer, state.seats) === team;
		if (mine) {
			const partner = members.find((seat) => seat !== viewer);
			return partner ? `Sua dupla (Você e ${nameFor(partner)})` : 'Sua dupla';
		}
		return `Dupla de ${members.map(nameFor).join(' e ')}`;
	};

	const winnerLabel = (winner: Exclude<DominoWinner, null | 'DRAW'>) =>
		isDominoSeat(winner) ? nameFor(winner) : teamLabel(winner);

	const lastAction = state.lastActor
		? `${nameFor(state.lastActor)} ${state.lastAction}`
		: state.lastAction;

	const winReason =
		state.winner && state.winner !== 'DRAW'
			? `${winnerLabel(state.winner)} ${state.winReason}`
			: state.winReason;

	return {
		mySeat: viewer,
		myHand: state.hands[viewer],
		seats: state.seats.map((seat) => ({
			seat,
			name: nameFor(seat),
			team: dominoTeamForSeat(seat, state.seats),
			handCount: state.hands[seat].length,
		})),
		boneyardCount: state.boneyard.length,
		board: state.board,
		leftEnd: state.leftEnd,
		rightEnd: state.rightEnd,
		turn: state.turn,
		winner: state.winner,
		winReason,
		lastAction,
	};
}

export function encodeDominoMessage(message: DominoMessage): string {
	return JSON.stringify(message);
}

export function decodeDominoMessage(raw: string): DominoMessage | null {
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
			return isDominoMultiView(view) ? { v: 1, t: 'VIEW', view } : null;
		}
		case 'PLAY': {
			const { tileId, side } = parsed as { tileId?: unknown; side?: unknown };
			return typeof tileId === 'string' && (side === 'LEFT' || side === 'RIGHT')
				? { v: 1, t: 'PLAY', tileId, side }
				: null;
		}
		case 'DRAW':
			return { v: 1, t: 'DRAW' };
		case 'PASS':
			return { v: 1, t: 'PASS' };
		case 'RESTART':
			return { v: 1, t: 'RESTART' };
		default:
			return null;
	}
}

export function createDominoMultiMatch(playerCount: number): DominoMultiState {
	return createDominoMultiState(playerCount);
}

export function applyRemoteDominoPlay(
	state: DominoMultiState,
	seat: DominoSeatId,
	tileId: string,
	side: DominoSide,
): DominoMultiState | null {
	if (state.winner || state.turn !== seat) return null;
	if (!state.hands[seat].some((tile) => tile.id === tileId)) return null;

	const next = playDominoTile(state, seat, tileId, side);
	return next === state ? null : next;
}

export function applyRemoteDominoDraw(
	state: DominoMultiState,
	seat: DominoSeatId,
): DominoMultiState | null {
	const next = drawFromDominoBoneyard(state, seat);
	return next === state ? null : next;
}

export function applyRemoteDominoPass(
	state: DominoMultiState,
	seat: DominoSeatId,
): DominoMultiState | null {
	const next = passDominoTurn(state, seat);
	return next === state ? null : next;
}

export { dominoTeamMode };
