import {
	BOARD_SIZE,
	BoardData,
	CellState,
	FLEET_CONFIG,
	PlacedShip,
	countShipsRemaining,
	formatCoord,
	generateRandomBoard,
	processAttack,
} from '@/engines/batalha-naval/batalhaNavalEngine';

export const PROTOCOL_VERSION = 1;
/** Nome do serviço anunciado/descoberto: os dois celulares precisam usar o mesmo. */
export const ROOM_SERVICE = 'competitiverso-batalha';

export type Seat = 'HOST' | 'GUEST';

export type BatalhaMessage =
	| { v: 1; t: 'ATTACK'; row: number; col: number }
	| { v: 1; t: 'VIEW'; view: BatalhaView }
	| { v: 1; t: 'RESTART' };

/** Último tiro disparado, guardado sem texto: cada lado lê na sua perspectiva. */
export interface LastShot {
	by: Seat;
	row: number;
	col: number;
	hit: boolean;
	sunkName: string | null;
}

/** Estado completo da partida: fica só no anfitrião. */
export interface BatalhaMatch {
	boards: Record<Seat, BoardData>;
	turn: Seat;
	winner: Seat | null;
	lastShot: LastShot | null;
	shots: number;
}

/** O que cada celular recebe: a própria frota inteira e o radar do outro. */
export interface BatalhaView {
	myGrid: CellState[][];
	radar: CellState[][];
	myShips: PlacedShip[];
	theirShips: { id: string; name: string; size: number; sunk: boolean }[];
	turn: Seat;
	winner: Seat | null;
	lastAction: string;
	shots: number;
}

export function otherSeat(seat: Seat): Seat {
	return seat === 'HOST' ? 'GUEST' : 'HOST';
}

export function createMatch(): BatalhaMatch {
	return {
		boards: { HOST: generateRandomBoard(), GUEST: generateRandomBoard() },
		turn: 'HOST',
		winner: null,
		lastShot: null,
		shots: 0,
	};
}

/** Esconde os navios que ainda não foram atingidos no radar do adversário. */
function radarFor(board: BoardData): CellState[][] {
	return board.grid.map((row) => row.map((cell) => (cell === 'ship' ? 'empty' : cell)));
}

export function buildView(match: BatalhaMatch, seat: Seat): BatalhaView {
	const mine = match.boards[seat];
	const theirs = match.boards[otherSeat(seat)];

	return {
		myGrid: mine.grid,
		radar: radarFor(theirs),
		myShips: mine.ships,
		theirShips: theirs.ships.map((ship) => ({
			id: ship.id,
			name: ship.name,
			size: ship.size,
			sunk: ship.sunk,
		})),
		turn: match.turn,
		winner: match.winner,
		lastAction: describeShot(match, seat),
		shots: match.shots,
	};
}

/**
 * Aplica o tiro recebido de um celular. Só entra na vez daquele lado e em casa
 * ainda não atingida — o anfitrião nunca aceita um tiro inventado.
 */
export function applyRemoteAttack(match: BatalhaMatch, seat: Seat, row: number, col: number): BatalhaMatch | null {
	if (match.winner || match.turn !== seat) return null;
	if (!Number.isInteger(row) || !Number.isInteger(col)) return null;
	if (row < 0 || row >= BOARD_SIZE || col < 0 || col >= BOARD_SIZE) return null;

	const target = otherSeat(seat);
	const attack = processAttack(match.boards[target], row, col);
	if (!attack.result.valid) return null;

	const next: BatalhaMatch = {
		...match,
		boards: { ...match.boards, [target]: attack.updatedBoard },
		shots: match.shots + 1,
	};

	const lastShot: LastShot = {
		by: seat,
		row,
		col,
		hit: attack.result.hit,
		sunkName: attack.result.sunkShip?.name ?? null,
	};

	if (attack.result.gameOver) {
		return { ...next, winner: seat, lastShot };
	}

	return { ...next, turn: target, lastShot };
}

/** Texto do último tiro do ponto de vista de quem está lendo a tela. */
export function describeShot(match: BatalhaMatch, seat: Seat): string {
	const shot = match.lastShot;
	const theirs = otherSeat(seat);

	if (!shot) {
		return match.turn === seat ? 'Sua vez de atirar no radar inimigo.' : 'Esperando o tiro do oponente.';
	}

	const who = shot.by === seat ? 'Você' : 'O oponente';
	const where = formatCoord(shot.row, shot.col);
	const verb = shot.sunkName ? `afundou o ${shot.sunkName}` : shot.hit ? 'acertou um navio' : 'atirou na água';

	if (match.winner) {
		return match.winner === seat
			? `${who} ${verb} em ${where}. Frota inimiga destruída!`
			: `${who} ${verb} em ${where}. Sua frota foi destruída.`;
	}

	if (shot.by === seat) {
		return `${who} ${verb} em ${where}. ${match.turn === theirs ? 'Vez do oponente.' : 'Você joga de novo.'}`;
	}

	return `${who} ${verb} em ${where}. ${match.turn === seat ? 'Sua vez.' : 'Vez do oponente.'}`;
}

function isCell(value: unknown): value is CellState {
	return value === 'empty' || value === 'ship' || value === 'hit' || value === 'miss';
}

export function isGrid(value: unknown): value is CellState[][] {
	return (
		Array.isArray(value) &&
		value.length === BOARD_SIZE &&
		value.every(
			(row) => Array.isArray(row) && row.length === BOARD_SIZE && row.every(isCell)
		)
	);
}

function isCoord(value: unknown): boolean {
	if (!value || typeof value !== 'object') return false;
	const { r, c } = value as { r?: unknown; c?: unknown };
	return Number.isInteger(r) && Number.isInteger(c) && (r as number) >= 0 && (r as number) < BOARD_SIZE && (c as number) >= 0 && (c as number) < BOARD_SIZE;
}

function isPlacedShip(value: unknown): value is PlacedShip {
	if (!value || typeof value !== 'object') return false;
	const ship = value as PlacedShip;
	return (
		typeof ship.id === 'string' &&
		typeof ship.name === 'string' &&
		Number.isInteger(ship.size) &&
		Array.isArray(ship.coords) &&
		ship.coords.every(isCoord) &&
		Number.isInteger(ship.hits) &&
		typeof ship.sunk === 'boolean'
	);
}

export function isBatalhaView(value: unknown): value is BatalhaView {
	if (!value || typeof value !== 'object') return false;
	const view = value as BatalhaView;

	return (
		isGrid(view.myGrid) &&
		isGrid(view.radar) &&
		Array.isArray(view.myShips) &&
		view.myShips.every(isPlacedShip) &&
		Array.isArray(view.theirShips) &&
		view.theirShips.every(
			(ship) =>
				Boolean(ship) &&
				typeof ship.id === 'string' &&
				typeof ship.name === 'string' &&
				Number.isInteger(ship.size) &&
				typeof ship.sunk === 'boolean'
		) &&
		(view.turn === 'HOST' || view.turn === 'GUEST') &&
		(view.winner === null || view.winner === 'HOST' || view.winner === 'GUEST') &&
		typeof view.lastAction === 'string' &&
		Number.isInteger(view.shots)
	);
}

export function encodeMessage(message: BatalhaMessage): string {
	return JSON.stringify(message);
}

/** Retorna `null` para qualquer payload inválido (versão errada, lixo, visão corrompida). */
export function decodeMessage(raw: string): BatalhaMessage | null {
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
		case 'ATTACK': {
			const { row, col } = parsed as { row?: unknown; col?: unknown };
			const valid =
				Number.isInteger(row) &&
				Number.isInteger(col) &&
				(row as number) >= 0 &&
				(row as number) < BOARD_SIZE &&
				(col as number) >= 0 &&
				(col as number) < BOARD_SIZE;
			return valid ? { v: 1, t: 'ATTACK', row: row as number, col: col as number } : null;
		}
		case 'VIEW': {
			const { view } = parsed as { view?: unknown };
			return isBatalhaView(view) ? { v: 1, t: 'VIEW', view } : null;
		}
		case 'RESTART':
			return { v: 1, t: 'RESTART' };
		default:
			return null;
	}
}

/** Nomes dos navios que ainda faltam afundar, na ordem da frota. */
export function shipsLeft(ships: { sunk: boolean }[]): number {
	return ships.filter((ship) => !ship.sunk).length;
}

export { FLEET_CONFIG, countShipsRemaining, formatCoord };
