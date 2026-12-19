import { VinteUmCard, VinteUmSuit } from '@/engines/vinte-um/vinteUmEngine';
import {
	DuelPhase,
	DuelSeat,
	DuelState,
	RoundResult,
	SeatStatus,
	createDuelState,
	hit,
	otherSeat,
	stand,
	startNextRound,
	total,
} from '@/engines/vinte-um/vinteUmDuelEngine';

export const PROTOCOL_VERSION = 1;
/** Nome do serviço anunciado/descoberto: os dois celulares precisam usar o mesmo. */
export const ROOM_SERVICE = 'competitiverso-vinte-um';

export type VinteUmMessage =
	| { v: 1; t: 'HIT' }
	| { v: 1; t: 'STAND' }
	| { v: 1; t: 'NEXT_ROUND' }
	| { v: 1; t: 'VIEW'; view: VinteUmView }
	| { v: 1; t: 'RESTART' };

/** O que cada celular recebe: a própria mão e a banca (escondida até o fim). */
export interface VinteUmView {
	myHand: VinteUmCard[];
	myTotal: number;
	myStatus: SeatStatus;
	theirHandCount: number;
	/** Total do adversário só aparece quando a rodada fecha. */
	theirTotal: number | null;
	theirStatus: SeatStatus;
	dealerHand: VinteUmCard[];
	dealerTotal: number | null;
	turn: DuelSeat;
	scores: Record<DuelSeat, number>;
	roundResults: Record<DuelSeat, RoundResult | null>;
	round: number;
	phase: DuelPhase;
	matchWinner: DuelSeat | null;
	lastAction: string;
}

const SUITS: VinteUmSuit[] = ['OUROS', 'ESPADAS', 'COPAS', 'PAUS'];
const STATUSES: SeatStatus[] = ['PLAYING', 'STOOD', 'BUSTED'];
const PHASES: DuelPhase[] = ['PLAYERS', 'ROUND_END', 'MATCH_END'];

export function isVinteUmCard(value: unknown): value is VinteUmCard {
	if (!value || typeof value !== 'object') return false;
	const card = value as VinteUmCard;
	return typeof card.id === 'string' && typeof card.rank === 'string' && SUITS.includes(card.suit);
}

function isSeat(value: unknown): value is DuelSeat {
	return value === 'HOST' || value === 'GUEST';
}

export function buildView(state: DuelState, seat: DuelSeat): VinteUmView {
	const theirs = otherSeat(seat);
	const roundClosed = state.phase !== 'PLAYERS';

	return {
		myHand: state.hands[seat],
		myTotal: total(state.hands[seat]),
		myStatus: state.status[seat],
		theirHandCount: state.hands[theirs].length,
		theirTotal: roundClosed ? total(state.hands[theirs]) : null,
		theirStatus: state.status[theirs],
		// Durante a rodada só a primeira carta da banca fica à mostra.
		dealerHand: roundClosed ? state.dealerHand : state.dealerHand.slice(0, 1),
		dealerTotal: roundClosed ? total(state.dealerHand) : null,
		turn: state.turn,
		scores: state.scores,
		roundResults: state.roundResults,
		round: state.round,
		phase: state.phase,
		matchWinner: state.matchWinner,
		lastAction: state.lastAction,
	};
}

export function isVinteUmView(value: unknown): value is VinteUmView {
	if (!value || typeof value !== 'object') return false;
	const view = value as VinteUmView;
	const scoreOk = (scores: unknown) => {
		if (!scores || typeof scores !== 'object') return false;
		const record = scores as Record<string, unknown>;
		return Number.isInteger(record.HOST) && Number.isInteger(record.GUEST);
	};

	return (
		Array.isArray(view.myHand) &&
		view.myHand.every(isVinteUmCard) &&
		Number.isInteger(view.myTotal) &&
		STATUSES.includes(view.myStatus) &&
		Number.isInteger(view.theirHandCount) &&
		(view.theirTotal === null || Number.isInteger(view.theirTotal)) &&
		STATUSES.includes(view.theirStatus) &&
		Array.isArray(view.dealerHand) &&
		view.dealerHand.every(isVinteUmCard) &&
		(view.dealerTotal === null || Number.isInteger(view.dealerTotal)) &&
		isSeat(view.turn) &&
		scoreOk(view.scores) &&
		view.roundResults !== null &&
		typeof view.roundResults === 'object' &&
		Number.isInteger(view.round) &&
		PHASES.includes(view.phase) &&
		(view.matchWinner === null || isSeat(view.matchWinner)) &&
		typeof view.lastAction === 'string'
	);
}

export function encodeMessage(message: VinteUmMessage): string {
	return JSON.stringify(message);
}

/** Retorna `null` para qualquer payload inválido (versão errada, lixo, visão corrompida). */
export function decodeMessage(raw: string): VinteUmMessage | null {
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
		case 'HIT':
			return { v: 1, t: 'HIT' };
		case 'STAND':
			return { v: 1, t: 'STAND' };
		case 'NEXT_ROUND':
			return { v: 1, t: 'NEXT_ROUND' };
		case 'VIEW': {
			const { view } = parsed as { view?: unknown };
			return isVinteUmView(view) ? { v: 1, t: 'VIEW', view } : null;
		}
		case 'RESTART':
			return { v: 1, t: 'RESTART' };
		default:
			return null;
	}
}

export function createMatch(): DuelState {
	return createDuelState();
}

/** Pedir carta só entra na vez de quem pediu e com a mão aberta. */
export function applyRemoteHit(state: DuelState, seat: DuelSeat): DuelState | null {
	const next = hit(state, seat);
	return next === state ? null : next;
}

export function applyRemoteStand(state: DuelState, seat: DuelSeat): DuelState | null {
	const next = stand(state, seat);
	return next === state ? null : next;
}

export function applyRemoteNextRound(state: DuelState): DuelState | null {
	return startNextRound(state);
}
