export type PlayerSymbol = 'X' | 'O';
export type CellValue = PlayerSymbol | null;

export interface VelhaState {
	board: CellValue[];
	currentPlayer: PlayerSymbol;
	winner: PlayerSymbol | 'DRAW' | null;
	winningLine: number[] | null;
}

const WINNING_COMBINATIONS = [
	[0, 1, 2], // Linhas
	[3, 4, 5],
	[6, 7, 8],
	[0, 3, 6], // Colunas
	[1, 4, 7],
	[2, 5, 8],
	[0, 4, 8], // Diagonais
	[2, 4, 6],
];

export function createInitialVelhaState(): VelhaState {
	return {
		board: Array(9).fill(null),
		currentPlayer: 'X',
		winner: null,
		winningLine: null,
	};
}

export function checkWinner(board: CellValue[]): {
	winner: PlayerSymbol | 'DRAW' | null;
	winningLine: number[] | null;
} {
	for (const combo of WINNING_COMBINATIONS) {
		const [a, b, c] = combo;
		if (board[a] && board[a] === board[b] && board[a] === board[c]) {
			return { winner: board[a], winningLine: combo };
		}
	}

	if (board.every((cell) => cell !== null)) {
		return { winner: 'DRAW', winningLine: null };
	}

	return { winner: null, winningLine: null };
}

export function makeMove(state: VelhaState, index: number): VelhaState {
	if (state.winner || state.board[index] !== null) {
		return state;
	}

	const nextBoard = [...state.board];
	nextBoard[index] = state.currentPlayer;

	const { winner, winningLine } = checkWinner(nextBoard);

	return {
		board: nextBoard,
		currentPlayer: state.currentPlayer === 'X' ? 'O' : 'X',
		winner,
		winningLine,
	};
}

// Bot simples: tenta vencer, depois bloquear o adversário, ou escolhe uma casa livre
export function getBotMove(board: CellValue[], botSymbol: PlayerSymbol): number {
	const opponent: PlayerSymbol = botSymbol === 'X' ? 'O' : 'X';
	const emptyIndices = board
		.map((val, idx) => (val === null ? idx : -1))
		.filter((idx) => idx !== -1);

	if (emptyIndices.length === 0) return -1;

	// 1. Tenta vencer agora
	for (const idx of emptyIndices) {
		const testBoard = [...board];
		testBoard[idx] = botSymbol;
		if (checkWinner(testBoard).winner === botSymbol) return idx;
	}

	// 2. Tenta bloquear vitória do oponente
	for (const idx of emptyIndices) {
		const testBoard = [...board];
		testBoard[idx] = opponent;
		if (checkWinner(testBoard).winner === opponent) return idx;
	}

	// 3. Prioriza o centro, depois cantos
	if (emptyIndices.includes(4)) return 4;
	const corners = [0, 2, 6, 8].filter((idx) => emptyIndices.includes(idx));
	if (corners.length > 0) {
		return corners[Math.floor(Math.random() * corners.length)];
	}

	return emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
}