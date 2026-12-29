import {
	CobrinhaDirection,
	CobrinhaSeat,
	CobrinhaState,
	turnCobrinha,
} from '@/engines/cobrinha/cobrinhaEngine';

export const PROTOCOL_VERSION = 1;
/** Nome do serviço anunciado/descoberto: os dois celulares precisam usar o mesmo. */
export const ROOM_SERVICE = 'competitiverso-cobrinha';

export type Seat = 'HOST' | 'GUEST';

/**
 * O convidado pede a virada e o anfitrião devolve o estado inteiro a cada
 * tique — a Cobrinha não tem informação escondida, então não existe `VIEW`.
 */
export type CobrinhaMessage =
	| { v: 1; t: 'TURN'; direction: CobrinhaDirection }
	| { v: 1; t: 'STATE'; state: CobrinhaState }
	| { v: 1; t: 'RESTART' };

const DIRECTIONS: CobrinhaDirection[] = ['up', 'down', 'left', 'right'];
const STATUSES: CobrinhaState['status'][] = ['idle', 'running', 'paused', 'over'];

/** O anfitrião joga com a cobra coral (assento 0) e o convidado com a azul (assento 1). */
export function seatForRoomSeat(seat: Seat): CobrinhaSeat {
	return seat === 'HOST' ? 0 : 1;
}

function isDirection(value: unknown): value is CobrinhaDirection {
	return DIRECTIONS.includes(value as CobrinhaDirection);
}

function isCell(value: unknown, total: number): boolean {
	return Number.isInteger(value) && (value as number) >= 0 && (value as number) < total;
}

function isSnake(value: unknown, total: number): boolean {
	if (!value || typeof value !== 'object') return false;
	const snake = value as Record<string, unknown>;
	return (
		Array.isArray(snake.cells) &&
		snake.cells.every((cell) => isCell(cell, total)) &&
		isDirection(snake.direction) &&
		isDirection(snake.pending) &&
		typeof snake.alive === 'boolean' &&
		Number.isInteger(snake.score) &&
		(snake.score as number) >= 0
	);
}

/** Estado inteiro da partida, do jeito que o anfitrião transmite. */
export function isCobrinhaState(value: unknown): value is CobrinhaState {
	if (!value || typeof value !== 'object') return false;
	const state = value as Record<string, unknown>;
	if (!Number.isInteger(state.cols) || !Number.isInteger(state.rows)) return false;
	const total = (state.cols as number) * (state.rows as number);
	if (total <= 0) return false;

	const snakes = state.snakes;
	if (!Array.isArray(snakes) || snakes.length !== 2) return false;
	if (!snakes.every((snake) => isSnake(snake, total))) return false;

	const winnerOk = state.winner === null || state.winner === 0 || state.winner === 1 || state.winner === 'DRAW';
	return (
		winnerOk &&
		isCell(state.food, total) &&
		STATUSES.includes(state.status as CobrinhaState['status']) &&
		Number.isInteger(state.tick) &&
		(state.tick as number) >= 0 &&
		typeof state.lastAction === 'string' &&
		typeof state.solo === 'boolean' &&
		(state.walls === 'solid' || state.walls === 'wrap')
	);
}

export function encodeMessage(message: CobrinhaMessage): string {
	return JSON.stringify(message);
}

/** Retorna `null` para qualquer payload inválido (versão errada, lixo, estado corrompido). */
export function decodeMessage(raw: string): CobrinhaMessage | null {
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
		case 'TURN': {
			const { direction } = parsed as { direction?: unknown };
			return isDirection(direction) ? { v: 1, t: 'TURN', direction } : null;
		}
		case 'STATE': {
			const { state } = parsed as { state?: unknown };
			return isCobrinhaState(state) ? { v: 1, t: 'STATE', state } : null;
		}
		case 'RESTART':
			return { v: 1, t: 'RESTART' };
		default:
			return null;
	}
}

/**
 * Aplica a virada pedida por um assento. Devolve `null` quando ela não muda
 * nada — partida parada, cobra morta ou retorno de 180°, que o motor recusa.
 */
export function applyRemoteTurn(
	state: CobrinhaState,
	seat: CobrinhaSeat,
	direction: CobrinhaDirection,
): CobrinhaState | null {
	if (state.status !== 'running' || !state.snakes[seat].alive) return null;
	const next = turnCobrinha(state, seat, direction);
	return next === state ? null : next;
}
