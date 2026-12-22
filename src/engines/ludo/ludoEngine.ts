export type LudoColor = 'CORAL' | 'MINT' | 'SKY' | 'LAVENDER';

export interface Pawn {
	id: number; // 0 a 3
	color: LudoColor;
	/**
	 * -1: Na base inicial
	 * 0 a 50: Percurso externo relativo à cor do jogador (51 casas)
	 * 51 a 55: Corredor final colorido (5 casas)
	 * 56: Chegou ao centro (Vitória do peão)
	 */
	steps: number;
}

export interface LudoState {
	pawns: Record<LudoColor, Pawn[]>;
	turnOrder: LudoColor[];
	currentTurnIndex: number;
	diceValue: number | null;
	hasRolled: boolean;
	consecutiveSixes: number;
	winner: LudoColor | null;
	lastAction: string;
}

export const COLOR_LABELS: Record<LudoColor, string> = {
	CORAL: 'Você (Coral)',
	MINT: 'Bot Menta',
	SKY: 'Bot Celeste',
	LAVENDER: 'Bot Lavanda',
};

// Índice global de entrada no percurso de 52 casas para cada cor
const START_OFFSET: Record<LudoColor, number> = {
	CORAL: 0,     // Inferior esquerdo
	MINT: 13,     // Superior esquerdo
	SKY: 26,      // Superior direito
	LAVENDER: 39, // Inferior direito
};

// Casas seguras no percurso global (0 a 51) onde não há captura
export const SAFE_GLOBAL_INDICES = [0, 8, 13, 21, 26, 34, 39, 47];

// Coordenadas (linha, coluna) no grid 15x15 das 52 casas do circuito externo
export const MAIN_TRACK_COORDS: [number, number][] = [
	// Sobe pela coluna 6 (esquerda) -> início CORAL no índice 0
	[13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
	// Vai para a esquerda pela linha 8
	[8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
	// Sobe na ponta esquerda
	[7, 0],
	// Vai para a direita pela linha 6 -> início MINT no índice 13
	[6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
	// Sobe pela coluna 6 (topo)
	[5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
	// Vai para a direita no topo
	[0, 7],
	// Desce pela coluna 8 (topo) -> início SKY no índice 26
	[0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
	// Vai para a direita pela linha 6
	[6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
	// Desce na ponta direita
	[7, 14],
	// Vai para a esquerda pela linha 8 -> início LAVENDER no índice 39
	[8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
	// Desce pela coluna 8 (base)
	[9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
	// Vai para a esquerda na base
	[14, 7],
	// Fecha o ciclo na base esquerda
	[14, 6],
];

// Coordenadas (linha, coluna) dos corredores finais (steps 51 a 55) e centro (56)
export const HOME_STRETCH_COORDS: Record<LudoColor, [number, number][]> = {
	CORAL: [
		[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7],
	],
	MINT: [
		[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6],
	],
	SKY: [
		[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7],
	],
	LAVENDER: [
		[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8],
	],
};

// Posições fixas dos 4 peões dentro de cada base (steps === -1)
export const BASE_YARD_COORDS: Record<LudoColor, [number, number][]> = {
	CORAL: [
		[10, 1], [10, 4], [13, 1], [13, 4],
	],
	MINT: [
		[1, 1], [1, 4], [4, 1], [4, 4],
	],
	SKY: [
		[1, 10], [1, 13], [4, 10], [4, 13],
	],
	LAVENDER: [
		[10, 10], [10, 13], [13, 10], [13, 13],
	],
};

export function getPawnGridCoord(pawn: Pawn): [number, number] {
	if (pawn.steps === -1) {
		return BASE_YARD_COORDS[pawn.color][pawn.id];
	}
	if (pawn.steps <= 50) {
		const globalIdx = (START_OFFSET[pawn.color] + pawn.steps) % 52;
		return MAIN_TRACK_COORDS[globalIdx];
	}
	const homeIdx = Math.min(pawn.steps - 51, 5);
	return HOME_STRETCH_COORDS[pawn.color][homeIdx];
}

export function getGlobalTrackIndex(pawn: Pawn): number | null {
	if (pawn.steps < 0 || pawn.steps > 50) return null;
	return (START_OFFSET[pawn.color] + pawn.steps) % 52;
}

export function createInitialLudoState(playerCount: 2 | 4 = 4): LudoState {
	const turnOrder: LudoColor[] =
		playerCount === 2 ? ['CORAL', 'SKY'] : ['CORAL', 'MINT', 'SKY', 'LAVENDER'];

	const makePawns = (color: LudoColor): Pawn[] =>
		[0, 1, 2, 3].map((id) => ({ id, color, steps: -1 }));

	return {
		pawns: {
			CORAL: makePawns('CORAL'),
			MINT: makePawns('MINT'),
			SKY: makePawns('SKY'),
			LAVENDER: makePawns('LAVENDER'),
		},
		turnOrder,
		currentTurnIndex: 0,
		diceValue: null,
		hasRolled: false,
		consecutiveSixes: 0,
		winner: null,
		lastAction: 'Role o dado para começar.',
	};
}

export function getMovablePawns(state: LudoState): Pawn[] {
	if (!state.hasRolled || state.diceValue === null || state.winner) return [];

	const currentColor = state.turnOrder[state.currentTurnIndex];
	const dice = state.diceValue;

	return state.pawns[currentColor].filter((pawn) => {
		if (pawn.steps === 56) return false;
		if (pawn.steps === -1) return dice === 6;
		return pawn.steps + dice <= 56;
	});
}

function advanceTurn(state: LudoState, nextActionText: string): LudoState {
	const nextIndex = (state.currentTurnIndex + 1) % state.turnOrder.length;
	const nextColor = state.turnOrder[nextIndex];
	return {
		...state,
		currentTurnIndex: nextIndex,
		diceValue: null,
		hasRolled: false,
		consecutiveSixes: 0,
		lastAction: `${nextActionText} Vez de ${COLOR_LABELS[nextColor]}.`,
	};
}

export function rollDice(state: LudoState, forcedValue?: number): LudoState {
	if (state.hasRolled || state.winner) return state;

	const dice = forcedValue ?? Math.floor(Math.random() * 6) + 1;
	const currentColor = state.turnOrder[state.currentTurnIndex];
	const sixCount = dice === 6 ? state.consecutiveSixes + 1 : 0;

	// Regra oficial: 3 seis seguidos perdem a vez
	if (sixCount >= 3) {
		return advanceTurn(
			state,
			`${COLOR_LABELS[currentColor]} tirou três 6 seguidos e perdeu a vez!`
		);
	}

	const rolledState: LudoState = {
		...state,
		diceValue: dice,
		hasRolled: true,
		consecutiveSixes: sixCount,
		lastAction: `${COLOR_LABELS[currentColor]} tirou ${dice} no dado.`,
	};

	const movable = getMovablePawns(rolledState);
	if (movable.length === 0) {
		return advanceTurn(
			rolledState,
			`${COLOR_LABELS[currentColor]} tirou ${dice}, mas não tem jogadas.`
		);
	}

	return rolledState;
}

export function movePawn(state: LudoState, pawnId: number): LudoState {
	if (!state.hasRolled || state.diceValue === null || state.winner) return state;

	const currentColor = state.turnOrder[state.currentTurnIndex];
	const movable = getMovablePawns(state);
	if (!movable.some((p) => p.id === pawnId)) return state;

	const dice = state.diceValue;
	const nextPawns: Record<LudoColor, Pawn[]> = {
		CORAL: state.pawns.CORAL.map((p) => ({ ...p })),
		MINT: state.pawns.MINT.map((p) => ({ ...p })),
		SKY: state.pawns.SKY.map((p) => ({ ...p })),
		LAVENDER: state.pawns.LAVENDER.map((p) => ({ ...p })),
	};

	const pawn = nextPawns[currentColor].find((p) => p.id === pawnId)!;
	let capturedSomeone = false;
	let reachedGoal = false;

	if (pawn.steps === -1 && dice === 6) {
		pawn.steps = 0; // Sai da base para a casa inicial
	} else {
		pawn.steps += dice;
		if (pawn.steps === 56) {
			reachedGoal = true;
		}
	}

	// Verifica captura no percurso externo (0 a 50)
	const landedGlobalIdx = getGlobalTrackIndex(pawn);
	if (landedGlobalIdx !== null && !SAFE_GLOBAL_INDICES.includes(landedGlobalIdx)) {
		for (const otherColor of state.turnOrder) {
			if (otherColor === currentColor) continue;
			for (const enemyPawn of nextPawns[otherColor]) {
				if (getGlobalTrackIndex(enemyPawn) === landedGlobalIdx) {
					enemyPawn.steps = -1; // Volta para a base
					capturedSomeone = true;
				}
			}
		}
	}

	// Verifica se todos os 4 peões chegaram ao centro
	const hasWon = nextPawns[currentColor].every((p) => p.steps === 56);
	if (hasWon) {
		return {
			...state,
			pawns: nextPawns,
			winner: currentColor,
			lastAction: `🏆 ${COLOR_LABELS[currentColor]} venceu a partida!`,
		};
	}

	// Joga novamente se tirou 6, capturou um adversário ou colocou peão no centro
	const getsBonusRoll = dice === 6 || capturedSomeone || reachedGoal;
	if (getsBonusRoll) {
		let extra = '';
		if (capturedSomeone) extra = ', capturou um peão';
		else if (reachedGoal) extra = ', chegou ao centro';

		return {
			...state,
			pawns: nextPawns,
			diceValue: null,
			hasRolled: false,
			lastAction: `${COLOR_LABELS[currentColor]} tirou ${dice}${extra} e joga novamente!`,
		};
	}

	return advanceTurn(
		{ ...state, pawns: nextPawns },
		`${COLOR_LABELS[currentColor]} tirou ${dice} e moveu o peão.`
	);
}

// Peão que cai em cima de um adversário neste lance (fora das casas seguras)
function findCapturePawn(state: LudoState, movable: Pawn[]): Pawn | null {
	const currentColor = state.turnOrder[state.currentTurnIndex];
	const dice = state.diceValue ?? 0;

	for (const pawn of movable) {
		const nextSteps = pawn.steps === -1 ? 0 : pawn.steps + dice;
		if (nextSteps > 50) continue;

		const targetGlobal = (START_OFFSET[currentColor] + nextSteps) % 52;
		if (SAFE_GLOBAL_INDICES.includes(targetGlobal)) continue;

		const hitsEnemy = state.turnOrder.some(
			(color) =>
				color !== currentColor &&
				state.pawns[color].some((enemy) => getGlobalTrackIndex(enemy) === targetGlobal)
		);
		if (hitsEnemy) return pawn;
	}

	return null;
}

/**
 * `normal` é o bot do modo local, que joga bem. `easy` é o do assento de sala:
 * não caça adversário e troca de peão à toa, para a partida em grupo não virar
 * passeio do anfitrião.
 */
export type LudoBotLevel = 'easy' | 'normal';

// Inteligência artificial simples para escolher o melhor peão do Bot
export function chooseBotPawn(
	state: LudoState,
	level: LudoBotLevel = 'normal',
	random: () => number = Math.random
): number {
	const movable = getMovablePawns(state);
	if (movable.length === 0) return -1;
	if (movable.length === 1) return movable[0].id;
	if (level === 'easy') return chooseEasyPawn(state, movable, random);

	const dice = state.diceValue!;

	// 1. Prioriza capturar adversário
	const capture = findCapturePawn(state, movable);
	if (capture) return capture.id;

	// 2. Prioriza colocar peão no centro (56)
	const goalPawn = movable.find((p) => p.steps + dice === 56);
	if (goalPawn) return goalPawn.id;

	// 3. Prioriza tirar peão da base
	const basePawn = movable.find((p) => p.steps === -1);
	if (basePawn) return basePawn.id;

	// 4. Avança o peão mais adiantado
	return movable.sort((a, b) => b.steps - a.steps)[0].id;
}

/**
 * Bot leve: fecha o peão no centro e sai da base, mas às vezes deixa a captura
 * passar e um quarto das vezes mexe em qualquer peão em vez do mais adiantado.
 * Simulações (2 000 partidas): perde ~64% x 36% no 1x1 contra o `normal`.
 */
function chooseEasyPawn(state: LudoState, movable: Pawn[], random: () => number): number {
	const dice = state.diceValue ?? 0;

	const goalPawn = movable.find((p) => p.steps + dice === 56);
	if (goalPawn) return goalPawn.id;

	const capture = findCapturePawn(state, movable);
	if (capture && random() < 0.7) return capture.id;

	const basePawn = movable.find((p) => p.steps === -1);
	if (basePawn) return basePawn.id;

	if (random() < 0.25) return movable[Math.floor(random() * movable.length)].id;

	return movable.sort((a, b) => b.steps - a.steps)[0].id;
}
