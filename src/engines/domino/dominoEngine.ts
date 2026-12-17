export interface DominoTile {
	id: string;
	left: number;
	right: number;
}

export interface DominoState {
	playerHand: DominoTile[];
	botHand: DominoTile[];
	boneyard: DominoTile[]; // Monte para comprar
	board: DominoTile[];    // Peças na mesa (da esquerda para a direita)
	leftEnd: number | null;
	rightEnd: number | null;
	turn: 'PLAYER' | 'BOT';
	winner: 'PLAYER' | 'BOT' | 'DRAW' | null;
	winReason: string;
	lastAction: string;
}

// Gera e embaralha as 28 peças (0-0 até 6-6)
export function createDeck(): DominoTile[] {
	const deck: DominoTile[] = [];
	for (let i = 0; i <= 6; i++) {
		for (let j = i; j <= 6; j++) {
			deck.push({ id: `${i}-${j}`, left: i, right: j });
		}
	}
	for (let i = deck.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[deck[i], deck[j]] = [deck[j], deck[i]];
	}
	return deck;
}

export function createInitialDominoState(): DominoState {
	const deck = createDeck();
	const playerHand = deck.slice(0, 7);
	const botHand = deck.slice(7, 14);
	const boneyard = deck.slice(14);

	return {
		playerHand,
		botHand,
		boneyard,
		board: [],
		leftEnd: null,
		rightEnd: null,
		turn: 'PLAYER',
		winner: null,
		winReason: '',
		lastAction: 'Sua vez! Escolha qualquer pedra para abrir a mesa.',
	};
}

export function canPlayTile(
	tile: DominoTile,
	leftEnd: number | null,
	rightEnd: number | null
): { canLeft: boolean; canRight: boolean } {
	if (leftEnd === null || rightEnd === null) {
		return { canLeft: true, canRight: true };
	}
	return {
		canLeft: tile.left === leftEnd || tile.right === leftEnd,
		canRight: tile.left === rightEnd || tile.right === rightEnd,
	};
}

export function hasAnyValidMove(
	hand: DominoTile[],
	leftEnd: number | null,
	rightEnd: number | null
): boolean {
	return hand.some((tile) => {
		const { canLeft, canRight } = canPlayTile(tile, leftEnd, rightEnd);
		return canLeft || canRight;
	});
}

function sumHandPoints(hand: DominoTile[]): number {
	return hand.reduce((acc, tile) => acc + tile.left + tile.right, 0);
}

// Verifica se alguém bateu ou se o jogo trancou
function evaluateEndGame(state: DominoState): DominoState {
	if (state.playerHand.length === 0) {
		return {
			...state,
			winner: 'PLAYER',
			winReason: 'Você bateu todas as suas pedras! 🎉',
		};
	}
	if (state.botHand.length === 0) {
		return {
			...state,
			winner: 'BOT',
			winReason: 'O Bot bateu todas as pedras! 🤖',
		};
	}

	// Jogo trancado: monte vazio e ninguém tem jogada válida
	const playerCanMove = hasAnyValidMove(state.playerHand, state.leftEnd, state.rightEnd);
	const botCanMove = hasAnyValidMove(state.botHand, state.leftEnd, state.rightEnd);

	if (state.boneyard.length === 0 && !playerCanMove && !botCanMove) {
		const playerPoints = sumHandPoints(state.playerHand);
		const botPoints = sumHandPoints(state.botHand);

		if (playerPoints < botPoints) {
			return {
				...state,
				winner: 'PLAYER',
				winReason: `Jogo fechado! Você venceu nos pontos (${playerPoints} x ${botPoints}).`,
			};
		}
		if (botPoints < playerPoints) {
			return {
				...state,
				winner: 'BOT',
				winReason: `Jogo fechado! Bot venceu nos pontos (${botPoints} x ${playerPoints}).`,
			};
		}
		return {
			...state,
			winner: 'DRAW',
			winReason: `Jogo fechado com empate exato em ${playerPoints} pontos!`,
		};
	}

	return state;
}

export function playTile(
	state: DominoState,
	who: 'PLAYER' | 'BOT',
	tileId: string,
	side: 'LEFT' | 'RIGHT'
): DominoState {
	if (state.winner || state.turn !== who) return state;

	const hand = who === 'PLAYER' ? state.playerHand : state.botHand;
	const tileIndex = hand.findIndex((t) => t.id === tileId);
	if (tileIndex === -1) return state;

	const tile = hand[tileIndex];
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
		// O lado direito da nova pedra precisa encostar no leftEnd da mesa
		if (orientedTile.right !== state.leftEnd) {
			orientedTile = { ...orientedTile, left: tile.right, right: tile.left };
		}
		newBoard = [orientedTile, ...newBoard];
		newLeftEnd = orientedTile.left;
	} else {
		// O lado esquerdo da nova pedra precisa encostar no rightEnd da mesa
		if (orientedTile.left !== state.rightEnd) {
			orientedTile = { ...orientedTile, left: tile.right, right: tile.left };
		}
		newBoard = [...newBoard, orientedTile];
		newRightEnd = orientedTile.right;
	}

	const nextHand = hand.filter((t) => t.id !== tileId);
	const nextState: DominoState = {
		...state,
		playerHand: who === 'PLAYER' ? nextHand : state.playerHand,
		botHand: who === 'BOT' ? nextHand : state.botHand,
		board: newBoard,
		leftEnd: newLeftEnd,
		rightEnd: newRightEnd,
		turn: who === 'PLAYER' ? 'BOT' : 'PLAYER',
		lastAction:
			who === 'PLAYER'
				? `Você jogou [${tile.left}|${tile.right}].`
				: `Bot jogou [${tile.left}|${tile.right}].`,
	};

	return evaluateEndGame(nextState);
}

export function drawFromBoneyard(state: DominoState, who: 'PLAYER' | 'BOT'): DominoState {
	if (state.winner || state.turn !== who || state.boneyard.length === 0) return state;

	const [drawnTile, ...remainingBoneyard] = state.boneyard;
	const nextState: DominoState = {
		...state,
		playerHand: who === 'PLAYER' ? [...state.playerHand, drawnTile] : state.playerHand,
		botHand: who === 'BOT' ? [...state.botHand, drawnTile] : state.botHand,
		boneyard: remainingBoneyard,
		lastAction: who === 'PLAYER' ? 'Você comprou uma pedra do monte.' : 'Bot comprou do monte.',
	};

	return evaluateEndGame(nextState);
}

export function passTurn(state: DominoState, who: 'PLAYER' | 'BOT'): DominoState {
	if (state.winner || state.turn !== who || state.boneyard.length > 0) return state;

	const nextState: DominoState = {
		...state,
		turn: who === 'PLAYER' ? 'BOT' : 'PLAYER',
		lastAction: who === 'PLAYER' ? 'Você passou a vez.' : 'Bot passou a vez.',
	};

	return evaluateEndGame(nextState);
}

// Escolhe a melhor jogada para o Bot (prioriza pedras com maior soma de pontos)
export function getBotAction(
	state: DominoState
): { type: 'PLAY'; tileId: string; side: 'LEFT' | 'RIGHT' } | { type: 'DRAW' } | { type: 'PASS' } {
	const playable = state.botHand
		.map((tile) => ({
			tile,
			...canPlayTile(tile, state.leftEnd, state.rightEnd),
			weight: tile.left + tile.right,
		}))
		.filter((item) => item.canLeft || item.canRight)
		.sort((a, b) => b.weight - a.weight);

	if (playable.length > 0) {
		const best = playable[0];
		return {
			type: 'PLAY',
			tileId: best.tile.id,
			side: best.canLeft ? 'LEFT' : 'RIGHT',
		};
	}

	if (state.boneyard.length > 0) {
		return { type: 'DRAW' };
	}

	return { type: 'PASS' };
}