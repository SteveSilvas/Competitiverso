export type CheckersPlayer = 'CORAL' | 'MINT';

export interface CheckersPiece {
	player: CheckersPlayer;
	isKing: boolean;
}

export type CheckersBoard = (CheckersPiece | null)[][];

export interface Position {
	row: number;
	col: number;
}

export interface CheckersMove {
	from: Position;
	to: Position;
	captured?: Position;
}

export interface CheckersState {
	board: CheckersBoard;
	turn: CheckersPlayer;
	mustContinueFrom: Position | null; // Trava a peça durante captura múltipla
	winner: CheckersPlayer | 'DRAW' | null;
	lastAction: string;
}

export function createInitialCheckersState(): CheckersState {
	const board: CheckersBoard = Array.from({ length: 8 }, () =>
		Array(8).fill(null)
	);

	// Peças do Bot (MINT) nas 3 linhas superiores
	for (let row = 0; row < 3; row++) {
		for (let col = 0; col < 8; col++) {
			if ((row + col) % 2 === 1) {
				board[row][col] = { player: 'MINT', isKing: false };
			}
		}
	}

	// Peças do Jogador (CORAL) nas 3 linhas inferiores
	for (let row = 5; row < 8; row++) {
		for (let col = 0; col < 8; col++) {
			if ((row + col) % 2 === 1) {
				board[row][col] = { player: 'CORAL', isKing: false };
			}
		}
	}

	return {
		board,
		turn: 'CORAL',
		mustContinueFrom: null,
		winner: null,
		lastAction: 'Sua vez! Selecione uma peça Coral para mover.',
	};
}

function isInside(row: number, col: number): boolean {
	return row >= 0 && row < 8 && col >= 0 && col < 8;
}

// Retorna todas as capturas possíveis para uma peça específica
export function getCapturesForPiece(
	board: CheckersBoard,
	pos: Position
): CheckersMove[] {
	const piece = board[pos.row][pos.col];
	if (!piece) return [];

	const captures: CheckersMove[] = [];
	const directions = [
		[-1, -1],
		[-1, 1],
		[1, -1],
		[1, 1],
	];

	if (!piece.isKing) {
		// Pedra comum captura 1 casa adiante (para frente ou para trás)
		for (const [dr, dc] of directions) {
			const midR = pos.row + dr;
			const midC = pos.col + dc;
			const landR = pos.row + dr * 2;
			const landC = pos.col + dc * 2;

			if (isInside(landR, landC)) {
				const midPiece = board[midR][midC];
				if (
					midPiece &&
					midPiece.player !== piece.player &&
					board[landR][landC] === null
				) {
					captures.push({
						from: pos,
						to: { row: landR, col: landC },
						captured: { row: midR, col: midC },
					});
				}
			}
		}
	} else {
		// Dama voa pela diagonal e pode pousar em qualquer casa livre após a peça capturada
		for (const [dr, dc] of directions) {
			let r = pos.row + dr;
			let c = pos.col + dc;
			let enemyPos: Position | null = null;

			while (isInside(r, c)) {
				const current = board[r][c];
				if (!enemyPos) {
					if (current === null) {
						r += dr;
						c += dc;
						continue;
					}
					if (current.player === piece.player) break; // Bloqueado por aliado
					enemyPos = { row: r, col: c }; // Encontrou adversário
				} else {
					if (current !== null) break; // Bloqueado após adversário
					captures.push({
						from: pos,
						to: { row: r, col: c },
						captured: enemyPos,
					});
				}
				r += dr;
				c += dc;
			}
		}
	}

	return captures;
}

// Retorna movimentos simples (sem captura) para uma peça
function getSimpleMovesForPiece(
	board: CheckersBoard,
	pos: Position
): CheckersMove[] {
	const piece = board[pos.row][pos.col];
	if (!piece) return [];

	const moves: CheckersMove[] = [];

	if (!piece.isKing) {
		const forwardDir = piece.player === 'CORAL' ? -1 : 1;
		for (const dc of [-1, 1]) {
			const nr = pos.row + forwardDir;
			const nc = pos.col + dc;
			if (isInside(nr, nc) && board[nr][nc] === null) {
				moves.push({ from: pos, to: { row: nr, col: nc } });
			}
		}
	} else {
		const directions = [
			[-1, -1],
			[-1, 1],
			[1, -1],
			[1, 1],
		];
		for (const [dr, dc] of directions) {
			let r = pos.row + dr;
			let c = pos.col + dc;
			while (isInside(r, c) && board[r][c] === null) {
				moves.push({ from: pos, to: { row: r, col: c } });
				r += dr;
				c += dc;
			}
		}
	}

	return moves;
}

// Retorna todas as jogadas legais do turno (aplica lei da maioria/captura obrigatória)
export function getValidMoves(state: CheckersState): CheckersMove[] {
	if (state.winner) return [];

	// Se estiver no meio de uma captura múltipla, só pode continuar com aquela peça
	if (state.mustContinueFrom) {
		return getCapturesForPiece(state.board, state.mustContinueFrom);
	}

	const allCaptures: CheckersMove[] = [];
	const allSimple: CheckersMove[] = [];

	for (let r = 0; r < 8; r++) {
		for (let c = 0; c < 8; c++) {
			const piece = state.board[r][c];
			if (piece && piece.player === state.turn) {
				const pos = { row: r, col: c };
				allCaptures.push(...getCapturesForPiece(state.board, pos));
				allSimple.push(...getSimpleMovesForPiece(state.board, pos));
			}
		}
	}

	// Captura é obrigatória sempre que existir
	return allCaptures.length > 0 ? allCaptures : allSimple;
}

export function applyCheckersMove(
	state: CheckersState,
	move: CheckersMove
): CheckersState {
	if (state.winner) return state;

	const nextBoard = state.board.map((row) =>
		row.map((cell) => (cell ? { ...cell } : null))
	);

	const piece = nextBoard[move.from.row][move.from.col];
	if (!piece) return state;

	nextBoard[move.from.row][move.from.col] = null;
	if (move.captured) {
		nextBoard[move.captured.row][move.captured.col] = null;
	}

	nextBoard[move.to.row][move.to.col] = piece;

	// Verifica se há nova captura encadeada com a mesma peça
	if (move.captured) {
		const followUpCaptures = getCapturesForPiece(nextBoard, move.to);
		if (followUpCaptures.length > 0) {
			return {
				...state,
				board: nextBoard,
				mustContinueFrom: move.to,
				lastAction:
					state.turn === 'CORAL'
						? 'Captura dupla disponível! Continue saltando.'
						: 'Bot realizando captura em cadeia...',
			};
		}
	}

	// Promove a Dama apenas ao encerrar o movimento na última linha
	let promoted = false;
	if (!piece.isKing) {
		if (
			(piece.player === 'CORAL' && move.to.row === 0) ||
			(piece.player === 'MINT' && move.to.row === 7)
		) {
			piece.isKing = true;
			promoted = true;
		}
	}

	const nextTurn: CheckersPlayer = state.turn === 'CORAL' ? 'MINT' : 'CORAL';
	const nextState: CheckersState = {
		board: nextBoard,
		turn: nextTurn,
		mustContinueFrom: null,
		winner: null,
		lastAction: promoted
			? `${state.turn === 'CORAL' ? 'Você' : 'Bot'} coroou uma Dama 👑!`
			: nextTurn === 'CORAL'
				? 'Sua vez! Escolha uma peça.'
				: 'Vez do Bot pensando...',
	};

	// Verifica se o próximo jogador ficou sem peças ou sem movimentos válidos
	const opponentMoves = getValidMoves(nextState);
	if (opponentMoves.length === 0) {
		return {
			...nextState,
			winner: state.turn,
			lastAction:
				state.turn === 'CORAL'
					? '🏆 Vitória! Você dominou o tabuleiro.'
					: '🤖 O Bot venceu a partida!',
		};
	}

	return nextState;
}

// IA do Bot: prioriza capturas e promoção a Dama
export function chooseBotMove(state: CheckersState): CheckersMove | null {
	const validMoves = getValidMoves(state);
	if (validMoves.length === 0) return null;

	const scored = validMoves.map((move) => {
		let score = Math.random() * 2;
		if (move.captured) score += 10;
		if (move.to.row === 7) score += 6; // Vira Dama
		if (move.to.col === 0 || move.to.col === 7) score += 1.5; // Protege nas bordas
		return { move, score };
	});

	scored.sort((a, b) => b.score - a.score);
	return scored[0].move;
}