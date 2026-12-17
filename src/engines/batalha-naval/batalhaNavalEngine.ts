export const BOARD_SIZE = 8;

export const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export type CellState = 'empty' | 'ship' | 'hit' | 'miss';
export type Orientation = 'H' | 'V';
export type GamePhase = 'playing' | 'victory' | 'defeat';

export interface Coord {
	r: number;
	c: number;
}

export interface ShipConfig {
	id: string;
	name: string;
	size: number;
}

export interface PlacedShip extends ShipConfig {
	coords: Coord[];
	hits: number;
	sunk: boolean;
}

export interface BoardData {
	grid: CellState[][];
	ships: PlacedShip[];
}

export interface AttackResult {
	valid: boolean;
	hit: boolean;
	sunkShip: PlacedShip | null;
	gameOver: boolean;
}

export const FLEET_CONFIG: ShipConfig[] = [
	{ id: 'carrier', name: 'Porta-Aviões', size: 4 },
	{ id: 'cruiser', name: 'Cruzador', size: 3 },
	{ id: 'destroyer', name: 'Contratorpedeiro', size: 2 },
	{ id: 'submarine', name: 'Submarino', size: 2 },
];

export function createEmptyGrid(): CellState[][] {
	return Array.from({ length: BOARD_SIZE }, () =>
		Array.from({ length: BOARD_SIZE }, () => 'empty' as CellState)
	);
}

export function canPlaceShip(
	grid: CellState[][],
	row: number,
	col: number,
	size: number,
	orientation: Orientation
): boolean {
	for (let i = 0; i < size; i++) {
		const r = orientation === 'V' ? row + i : row;
		const c = orientation === 'H' ? col + i : col;

		if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) return false;
		if (grid[r][c] !== 'empty') return false;
	}

	return true;
}

export function generateRandomBoard(): BoardData {
	const grid = createEmptyGrid();
	const ships: PlacedShip[] = [];

	for (const config of FLEET_CONFIG) {
		let placed = false;
		let attempts = 0;

		while (!placed && attempts < 200) {
			attempts++;
			const orientation: Orientation = Math.random() > 0.5 ? 'H' : 'V';
			const row = Math.floor(Math.random() * BOARD_SIZE);
			const col = Math.floor(Math.random() * BOARD_SIZE);

			if (!canPlaceShip(grid, row, col, config.size, orientation)) continue;

			const coords: Coord[] = [];

			for (let i = 0; i < config.size; i++) {
				const r = orientation === 'V' ? row + i : row;
				const c = orientation === 'H' ? col + i : col;
				grid[r][c] = 'ship';
				coords.push({ r, c });
			}

			ships.push({ ...config, coords, hits: 0, sunk: false });
			placed = true;
		}
	}

	return { grid, ships };
}

export function processAttack(
	board: BoardData,
	row: number,
	col: number
): { updatedBoard: BoardData; result: AttackResult } {
	const currentCell = board.grid[row][col];

	if (currentCell === 'hit' || currentCell === 'miss') {
		return {
			updatedBoard: board,
			result: { valid: false, hit: false, sunkShip: null, gameOver: false },
		};
	}

	const grid = board.grid.map((line) => [...line]);
	const isHit = currentCell === 'ship';
	grid[row][col] = isHit ? 'hit' : 'miss';

	const ships = board.ships.map((ship) => ({ ...ship }));
	let sunkShip: PlacedShip | null = null;

	if (isHit) {
		const target = ships.find((ship) =>
			ship.coords.some((pos) => pos.r === row && pos.c === col)
		);

		if (target) {
			target.hits += 1;
			target.sunk = target.hits >= target.size;
			if (target.sunk) sunkShip = target;
		}
	}

	return {
		updatedBoard: { grid, ships },
		result: {
			valid: true,
			hit: isHit,
			sunkShip,
			gameOver: ships.every((ship) => ship.sunk),
		},
	};
}

const NEIGHBOURS: Coord[] = [
	{ r: -1, c: 0 },
	{ r: 1, c: 0 },
	{ r: 0, c: -1 },
	{ r: 0, c: 1 },
];

function isTargetable(cell: CellState): boolean {
	return cell === 'empty' || cell === 'ship';
}

/**
 * IA em dois modos: "caça" (alvo aleatório) e "abate" (atira nos vizinhos de um
 * acerto cujo navio ainda não afundou).
 */
export function chooseBotTarget(board: BoardData): Coord {
	const validTargets: Coord[] = [];
	const priorityTargets: Coord[] = [];

	for (let r = 0; r < BOARD_SIZE; r++) {
		for (let c = 0; c < BOARD_SIZE; c++) {
			const cell = board.grid[r][c];

			if (isTargetable(cell)) validTargets.push({ r, c });
			if (cell !== 'hit') continue;

			const belongsToFloatingShip = board.ships.some(
				(ship) => !ship.sunk && ship.coords.some((pos) => pos.r === r && pos.c === c)
			);
			if (!belongsToFloatingShip) continue;

			for (const { r: dr, c: dc } of NEIGHBOURS) {
				const nr = r + dr;
				const nc = c + dc;
				if (nr < 0 || nr >= BOARD_SIZE || nc < 0 || nc >= BOARD_SIZE) continue;
				if (!isTargetable(board.grid[nr][nc])) continue;

				const repeated = priorityTargets.some((pos) => pos.r === nr && pos.c === nc);
				if (!repeated) priorityTargets.push({ r: nr, c: nc });
			}
		}
	}

	const pool = priorityTargets.length > 0 ? priorityTargets : validTargets;
	return pool[Math.floor(Math.random() * pool.length)];
}

export function formatCoord(row: number, col: number): string {
	return `${COL_LABELS[col]}${row + 1}`;
}

export function countShipsRemaining(board: BoardData): number {
	return board.ships.filter((ship) => !ship.sunk).length;
}
