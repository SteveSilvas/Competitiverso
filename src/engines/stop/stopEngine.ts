/**
 * Stop (adedonha): sorteia uma letra e cinco categorias, e cada jogador
 * preenche uma palavra por categoria antes do tempo acabar. O motor cuida do
 * sorteio, do relógio, da conferência das respostas e dos pontos — a tela só
 * desenha. No mesmo aparelho os jogadores se revezam, então o telefone passa de
 * mão em mão entre um turno e outro.
 */

export const STOP_ROUNDS = 5;
export const STOP_CATEGORIES_PER_ROUND = 5;
/** Tempo de cada jogador para preencher as cinco categorias. */
export const STOP_TURN_MS = 45_000;
export const STOP_MAX_ANSWER = 24;
export const STOP_UNIQUE_POINTS = 10;
export const STOP_REPEATED_POINTS = 5;

export const STOP_CATEGORIES = [
	'Nome',
	'Cidade',
	'Animal',
	'Fruta',
	'Objeto',
	'Cor',
	'Profissão',
	'Marca',
	'Time',
	'Filme',
	'Bebida',
	'Lugar',
];

/** Sem K, W e Y: quase não há palavra em português começando por elas. */
export const STOP_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'Z'];

export type StopStatus = 'idle' | 'playing' | 'handoff' | 'reveal' | 'over';

export interface StopPlayer {
	id: number;
	name: string;
	/** Resposta por categoria, na rodada atual. */
	answers: Record<string, string>;
	/** Pontos por categoria da última rodada revelada. */
	roundPoints: Record<string, number>;
	total: number;
}

export interface StopState {
	status: StopStatus;
	/** Rodada atual, começando em 1. */
	round: number;
	letter: string;
	categories: string[];
	players: StopPlayer[];
	/** Índice do jogador que está com o aparelho. */
	turn: number;
	remainingMs: number;
	lastAction: string;
}

export function stopPlayerNames(count: number): string[] {
	if (count <= 1) return ['Você'];
	return Array.from({ length: count }, (_, index) => `Jogador ${index + 1}`);
}

function emptyPoints(categories: string[]): Record<string, number> {
	return Object.fromEntries(categories.map((category) => [category, 0]));
}

function clearAnswers(players: StopPlayer[]): StopPlayer[] {
	return players.map((player) => ({ ...player, answers: {}, roundPoints: {} }));
}

/** Letra sorteada; a anterior é evitada para não repetir duas rodadas seguidas. */
export function drawStopLetter(previous: string, random: () => number = Math.random): string {
	const index = Math.min(STOP_LETTERS.length - 1, Math.floor(random() * STOP_LETTERS.length));
	const letter = STOP_LETTERS[index];
	if (letter !== previous) return letter;
	return STOP_LETTERS[(index + 1) % STOP_LETTERS.length];
}

/** Cinco categorias distintas sorteadas do catálogo. */
export function drawStopCategories(random: () => number = Math.random): string[] {
	const pool = [...STOP_CATEGORIES];
	const picked: string[] = [];
	for (let index = 0; index < STOP_CATEGORIES_PER_ROUND && pool.length > 0; index += 1) {
		const position = Math.min(pool.length - 1, Math.floor(random() * pool.length));
		picked.push(pool.splice(position, 1)[0]);
	}
	return picked;
}

export function createStopState(playerCount = 2): StopState {
	const names = stopPlayerNames(playerCount);
	return {
		status: 'idle',
		round: 0,
		letter: '',
		categories: [],
		players: names.map((name, index) => ({ id: index, name, answers: {}, roundPoints: {}, total: 0 })),
		turn: 0,
		remainingMs: STOP_TURN_MS,
		lastAction: 'Escolha quantos vão jogar e comece a primeira rodada.',
	};
}

export function startStopMatch(state: StopState, random: () => number = Math.random): StopState {
	const letter = drawStopLetter(state.letter, random);
	const categories = drawStopCategories(random);
	return {
		...state,
		status: 'playing',
		round: 1,
		letter,
		categories,
		players: clearAnswers(state.players).map((player) => ({ ...player, total: 0, roundPoints: emptyPoints(categories) })),
		turn: 0,
		remainingMs: STOP_TURN_MS,
		lastAction: `Letra ${letter}. Preencha as cinco categorias.`,
	};
}

/** Minúsculas, sem acento e sem pontuação: é esta forma que vale na conferência. */
export function normalizeStopAnswer(value: string): string {
	return value
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9\s]/g, '')
		.trim()
		.replace(/\s+/g, ' ');
}

/** Resposta válida é a que começa com a letra da rodada. */
export function isStopAnswerValid(answer: string, letter: string): boolean {
	const clean = normalizeStopAnswer(answer);
	return clean.length > 0 && clean.startsWith(letter.toLowerCase());
}

export function setStopAnswer(state: StopState, category: string, value: string): StopState {
	if (state.status !== 'playing') return state;
	if (!state.categories.includes(category)) return state;

	const answer = value.slice(0, STOP_MAX_ANSWER);
	const players = state.players.map((player, index) =>
		index === state.turn ? { ...player, answers: { ...player.answers, [category]: answer } } : player
	);
	return { ...state, players };
}

/** Marca os pontos de cada categoria nas respostas atuais. */
export function stopRoundPoints(players: StopPlayer[], categories: string[], letter: string): Record<string, number>[] {
	return players.map((player) => {
		const points: Record<string, number> = {};
		for (const category of categories) {
			const clean = normalizeStopAnswer(player.answers[category] ?? '');
			if (!clean || !isStopAnswerValid(clean, letter)) {
				points[category] = 0;
				continue;
			}
			const repeated = players.some(
				(other) => other.id !== player.id && normalizeStopAnswer(other.answers[category] ?? '') === clean
			);
			points[category] = repeated ? STOP_REPEATED_POINTS : STOP_UNIQUE_POINTS;
		}
		return points;
	});
}

export function revealStopRound(state: StopState): StopState {
	const points = stopRoundPoints(state.players, state.categories, state.letter);
	const players = state.players.map((player, index) => {
		const total = Object.values(points[index]).reduce((sum, value) => sum + value, 0);
		return { ...player, roundPoints: points[index], total: player.total + total };
	});
	return {
		...state,
		status: 'reveal',
		players,
		lastAction: `Rodada ${state.round} conferida.`,
	};
}

function endTurn(state: StopState, reason?: string): StopState {
	const nextTurn = state.turn + 1;
	if (nextTurn < state.players.length) {
		const handoff = `Passe o aparelho para ${state.players[nextTurn].name}.`;
		return {
			...state,
			status: 'handoff',
			turn: nextTurn,
			remainingMs: STOP_TURN_MS,
			lastAction: reason ? `${reason} ${handoff}` : handoff,
		};
	}
	const revealed = revealStopRound(state);
	return reason ? { ...revealed, lastAction: reason } : revealed;
}

/** O jogador da vez terminou (ou o tempo acabou). */
export function pressStop(state: StopState): StopState {
	if (state.status !== 'playing') return state;
	return endTurn(state);
}

export function beginStopTurn(state: StopState): StopState {
	if (state.status !== 'handoff') return state;
	return { ...state, status: 'playing', lastAction: `Vez de ${state.players[state.turn].name}.` };
}

/**
 * Relógio do turno. Tempo esgotado encerra o turno como se o jogador tivesse
 * apertado Stop — é o que impede alguém de segurar o aparelho para sempre.
 */
export function tickStop(state: StopState, dtMs: number): StopState {
	if (state.status !== 'playing') return state;
	const remainingMs = state.remainingMs - Math.max(0, dtMs);
	if (remainingMs > 0) return { ...state, remainingMs };
	return endTurn({ ...state, remainingMs: 0 }, `O tempo de ${state.players[state.turn].name} acabou.`);
}

export function nextStopRound(state: StopState, random: () => number = Math.random): StopState {
	if (state.status !== 'reveal') return state;

	if (state.round >= STOP_ROUNDS) {
		return { ...state, status: 'over', lastAction: 'Fim das rodadas.' };
	}

	const round = state.round + 1;
	const letter = drawStopLetter(state.letter, random);
	const categories = drawStopCategories(random);
	return {
		...state,
		status: 'playing',
		round,
		letter,
		categories,
		players: clearAnswers(state.players).map((player) => ({
			...player,
			roundPoints: emptyPoints(categories),
		})),
		turn: 0,
		remainingMs: STOP_TURN_MS,
		lastAction: `Rodada ${round}: letra ${letter}.`,
	};
}

/** Jogadores do maior placar para o menor. */
export function stopRanking(state: StopState): StopPlayer[] {
	return [...state.players].sort((a, b) => b.total - a.total || a.id - b.id);
}

/** Índice do vencedor, ou `null` quando o placar empata. */
export function stopWinner(state: StopState): number | null {
	const ranking = stopRanking(state);
	if (ranking.length === 0) return null;
	if (ranking.length > 1 && ranking[0].total === ranking[1].total) return null;
	return ranking[0].id;
}
