import {
	DominoState,
	DominoTile,
	drawFromBoneyard,
	passTurn,
	playTile,
} from '@/engines/domino/dominoEngine';

export const PROTOCOL_VERSION = 1;
/** Nome do serviço anunciado/descoberto: os dois celulares precisam usar o mesmo. */
export const ROOM_SERVICE = 'competitiverso-domino';

export type Seat = 'HOST' | 'GUEST';
/** Slots do motor: o host ocupa `PLAYER` e o convidado ocupa `BOT`. */
export type Slot = 'PLAYER' | 'BOT';

/**
 * O que um jogador precisa ver. A mão do outro vira só a contagem — o estado
 * completo nunca vai para o convidado, senão ele poderia ler as peças alheias.
 */
export interface DominoView {
	hand: DominoTile[];
	opponentCount: number;
	boneyardCount: number;
	board: DominoTile[];
	leftEnd: number | null;
	rightEnd: number | null;
	turn: Seat;
	winner: Seat | 'DRAW' | null;
	winReason: string;
	lastAction: string;
}

export type DominoMessage =
	| { v: 1; t: 'VIEW'; view: DominoView }
	| { v: 1; t: 'PLAY'; tileId: string; side: 'LEFT' | 'RIGHT' }
	| { v: 1; t: 'DRAW' }
	| { v: 1; t: 'PASS' }
	| { v: 1; t: 'RESTART' };

export function slotForSeat(seat: Seat): Slot {
	return seat === 'HOST' ? 'PLAYER' : 'BOT';
}

export function seatForSlot(slot: Slot): Seat {
	return slot === 'PLAYER' ? 'HOST' : 'GUEST';
}

/**
 * Os motores escrevem "Você" para o slot `PLAYER` e "Bot" para o `BOT`.
 * Aqui esses rótulos viram o nome de quem está lendo a tela.
 */
export function personalize(text: string, viewer: Seat, opponentName: string): string {
	// O motor chama o slot do host de "Você" e o do convidado de "Bot"
	const playerLabel = viewer === 'HOST' ? 'Você' : opponentName;
	const botLabel = viewer === 'HOST' ? opponentName : 'Você';

	const personalized = text
		.replace(/^Você/, playerLabel)
		.replace(/\bO Bot\b/g, botLabel)
		.replace(/\bBot\b/g, botLabel)
		.replace(/🤖/g, viewer === 'HOST' ? '' : '🎉');

	return personalized.replace(/\s+([!.,])/g, '$1').replace(/\s{2,}/g, ' ').trim();
}

function handFor(state: DominoState, slot: Slot): DominoTile[] {
	return slot === 'PLAYER' ? state.playerHand : state.botHand;
}

export function buildView(state: DominoState, viewer: Seat): DominoView {
	const slot = slotForSeat(viewer);
	const other: Slot = slot === 'PLAYER' ? 'BOT' : 'PLAYER';

	return {
		hand: handFor(state, slot),
		opponentCount: handFor(state, other).length,
		boneyardCount: state.boneyard.length,
		board: state.board,
		leftEnd: state.leftEnd,
		rightEnd: state.rightEnd,
		turn: seatForSlot(state.turn),
		winner:
			state.winner === null || state.winner === 'DRAW' ? state.winner : seatForSlot(state.winner),
		winReason: state.winReason,
		lastAction: state.lastAction,
	};
}

function isTile(value: unknown): value is DominoTile {
	if (!value || typeof value !== 'object') return false;
	const tile = value as DominoTile;
	const pipOk = (pip: unknown) => Number.isInteger(pip) && (pip as number) >= 0 && (pip as number) <= 6;
	return typeof tile.id === 'string' && pipOk(tile.left) && pipOk(tile.right);
}

function isEnd(value: unknown): boolean {
	return value === null || (Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 6);
}

export function isDominoView(value: unknown): value is DominoView {
	if (!value || typeof value !== 'object') return false;
	const view = value as DominoView;
	const seatOk = (seat: unknown) => seat === 'HOST' || seat === 'GUEST';

	return (
		Array.isArray(view.hand) &&
		view.hand.every(isTile) &&
		Array.isArray(view.board) &&
		view.board.every(isTile) &&
		Number.isInteger(view.opponentCount) &&
		Number.isInteger(view.boneyardCount) &&
		isEnd(view.leftEnd) &&
		isEnd(view.rightEnd) &&
		seatOk(view.turn) &&
		(view.winner === null || view.winner === 'DRAW' || seatOk(view.winner)) &&
		typeof view.winReason === 'string' &&
		typeof view.lastAction === 'string'
	);
}

export function encodeMessage(message: DominoMessage): string {
	return JSON.stringify(message);
}

/** Retorna `null` para qualquer payload inválido (versão errada, lixo, estado corrompido). */
export function decodeMessage(raw: string): DominoMessage | null {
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
			return isDominoView(view) ? { v: 1, t: 'VIEW', view } : null;
		}
		case 'PLAY': {
			const { tileId, side } = parsed as { tileId?: unknown; side?: unknown };
			const sideOk = side === 'LEFT' || side === 'RIGHT';
			return typeof tileId === 'string' && sideOk
				? { v: 1, t: 'PLAY', tileId, side: side as 'LEFT' | 'RIGHT' }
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

/**
 * Aplica a jogada recebida de um celular. O motor só devolve um estado novo
 * quando a peça é da mão daquele lado, é a vez dele e a ponta aceita a pedra —
 * então um cliente alterado não consegue inventar movimento.
 */
export function applyRemotePlay(
	state: DominoState,
	seat: Seat,
	tileId: string,
	side: 'LEFT' | 'RIGHT'
): DominoState | null {
	const slot = slotForSeat(seat);
	if (state.winner || state.turn !== slot) return null;
	if (!handFor(state, slot).some((tile) => tile.id === tileId)) return null;

	const next = playTile(state, slot, tileId, side);
	return next === state ? null : next;
}

export function applyRemoteDraw(state: DominoState, seat: Seat): DominoState | null {
	const slot = slotForSeat(seat);
	if (state.winner || state.turn !== slot) return null;

	const next = drawFromBoneyard(state, slot);
	return next === state ? null : next;
}

export function applyRemotePass(state: DominoState, seat: Seat): DominoState | null {
	const slot = slotForSeat(seat);
	if (state.winner || state.turn !== slot) return null;

	const next = passTurn(state, slot);
	return next === state ? null : next;
}
