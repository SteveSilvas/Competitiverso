/**
 * Caixas: empilhamento com um construtor dentro do poço. As caixas são todas
 * iguais (uma casa cada), caem em colunas sorteadas e descem uma casa por vez.
 * O construtor ocupa uma casa do poço, anda de lado — caindo quando sai da
 * pilha — e pula uma casa de altura para subir nas caixas: no ar ainda anda de
 * lado, mas não pula de novo, e a gravidade o traz de volta ao apoio quando o
 * pulo acaba. Ele empurra
 * com as mãos: a caixa da frente, caída ou empilhada, desliza uma coluna
 * quando há espaço e ele avança junto. Uma caixa por empurrão. Empurrada para
 * o vazio, a caixa não fica no ar: desce sozinha até encaixar. Caixa que cai na
 * casa dele explode — com animação na tela — e a partida acaba.
 *
 * O motor é puro: recebe o tempo do quadro e devolve o estado novo, sem React.
 * Quem não quer esperar a gravidade usa `softDropCaixas` (a seta para baixo):
 * a caixa desce uma casa na hora, com as mesmas regras da queda normal.
 */

import { LINE_CLEAR_MS } from '@/constants/lineClear';

export const CAIXAS_COLS = 8;
export const CAIXAS_ROWS = 13;
/** Tempo no ar do pulo: dá para um passo de lado e o pé volta no chão. */
export const CAIXAS_JUMP_MS = 400;
/** Última linha: é o chão, onde os pés do construtor param. */
export const CAIXAS_GROUND_ROW = CAIXAS_ROWS - 1;

export type CaixasStatus = 'idle' | 'running' | 'paused' | 'over';

/** 0 é casa vazia; 1 é caixa empilhada. */
export type CaixasBoard = number[][];

/** A caixa que está caindo agora. */
export interface CaixasBox {
	row: number;
	col: number;
}

/** Casa ocupada pelo construtor: os pés ficam no fundo da casa. */
export interface CaixasBuilder {
	row: number;
	col: number;
}

/**
 * Casa onde a caixa bateu no construtor. Guarda o canto para a animação de
 * explosão e é a marca de que a partida acabou assim, não no teto.
 */
export interface CaixasExplosion {
	row: number;
	col: number;
}

/**
 * Linhas cheias que acabaram de sair. O `board` e o `builder` são o quadro do
 * encaixe, antes de o tabuleiro cair: a tela anima o corte neles e só depois
 * troca pelo estado de verdade.
 */
export interface CaixasClear {
	rows: number[];
	board: CaixasBoard;
	builder: CaixasBuilder;
}

export interface CaixasState {
	status: CaixasStatus;
	board: CaixasBoard;
	box: CaixasBox | null;
	/** Caixa que ele empurrou para o vazio: desce sozinha até encaixar. */
	pushed: CaixasBox | null;
	builder: CaixasBuilder;
	/** Direção em que ele olha: é para lá que ele empurra a caixa da frente. */
	facing: 1 | -1;
	score: number;
	lines: number;
	level: number;
	/** Tempo acumulado até a próxima queda automática. */
	dropTimer: number;
	/** Tempo que falta para o pé voltar no chão depois do pulo; 0 quando ele está apoiado. */
	jumpTimer: number;
	/** Casa da explosão que encerrou a partida; `null` enquanto ninguém explodiu. */
	explosion: CaixasExplosion | null;
	/** Limpeza que acabou de acontecer, só para a animação; `null` no resto do tempo. */
	cleared: CaixasClear | null;
	/** Tempo que falta para a linha sair: enquanto é maior que zero, a obra está parada. */
	clearTimer: number;
	lastAction: string;
}

/** Pontos por caixa encaixada. */
export const CAIXAS_BOX_POINTS = 1;
/** Pontos por linha limpa, antes do multiplicador do nível. */
export const CAIXAS_LINE_POINTS = 10;
/** Linhas por nível. */
export const LINES_PER_LEVEL = 5;

export function emptyCaixasBoard(): CaixasBoard {
	return Array.from({ length: CAIXAS_ROWS }, () => Array.from({ length: CAIXAS_COLS }, () => 0));
}

/** Velocidade da queda: cada nível desce 45 ms mais rápido, com piso. */
export function fallMs(level: number): number {
	return Math.max(140, 520 - (Math.max(1, level) - 1) * 45);
}

export function levelFor(lines: number): number {
	return 1 + Math.floor(lines / LINES_PER_LEVEL);
}

/** Colunas com o topo livre — é de onde uma caixa nova pode entrar. */
export function freeColumns(board: CaixasBoard): number[] {
	const columns: number[] = [];
	for (let col = 0; col < CAIXAS_COLS; col += 1) {
		if (board[0][col] === 0) columns.push(col);
	}
	return columns;
}

/** Canto ocupado, fora do poço ou no chão? `row` acima do teto é espaço livre. */
export function boxBlocked(board: CaixasBoard, row: number, col: number): boolean {
	if (col < 0 || col >= CAIXAS_COLS) return true;
	if (row >= CAIXAS_ROWS) return true;
	if (row < 0) return false;
	return board[row][col] !== 0;
}

/** Casa livre para o construtor: dentro do poço e sem caixa empilhada. */
function freeForBuilder(board: CaixasBoard, row: number, col: number): boolean {
	if (row < 0 || row >= CAIXAS_ROWS) return false;
	if (col < 0 || col >= CAIXAS_COLS) return false;
	return board[row][col] === 0;
}

/**
 * Casa onde ele pode entrar: livre no tabuleiro e sem caixa no ar. Caixa caindo
 * não é parede — ele pode passar por baixo dela —, mas ele não entra **dentro**
 * dela: quem entra fica na casa da caixa, sem ter caído nada na cabeça, e a
 * caixa explodiria em cima dele no tique seguinte.
 */
function canStepInto(state: CaixasState, row: number, col: number): boolean {
	if (!freeForBuilder(state.board, row, col)) return false;
	return !airBoxAt(state, row, col);
}

/**
 * A caixa está na cabeça dele? Vale a casa dele (caixa que nasceu em cima) e a
 * de cima (a que desce e vai entrar). Caixa na mesma coluna mas abaixo dele não
 * é ameaça: ela vai encaixar no que tem embaixo.
 */
function boxOnBuilder(state: CaixasState, box: CaixasBox | null): boolean {
	if (!box) return false;
	return box.col === state.builder.col && box.row >= state.builder.row - 1 && box.row <= state.builder.row;
}

/** De pé? Chão embaixo dos pés ou caixa na casa de baixo. */
export function builderSupported(state: CaixasState): boolean {
	const { row, col } = state.builder;
	if (row >= CAIXAS_GROUND_ROW) return true;
	return state.board[row + 1][col] !== 0;
}

/** Deixa o construtor cair até apoiar: é assim que ele desce da pilha. */
function settleBuilder(state: CaixasState): CaixasState {
	let { row, col } = state.builder;
	let changed = false;
	while (row < CAIXAS_GROUND_ROW && freeForBuilder(state.board, row + 1, col)) {
		row += 1;
		changed = true;
	}
	return changed ? { ...state, builder: { row, col } } : state;
}

export function createCaixasState(): CaixasState {
	return {
		status: 'idle',
		board: emptyCaixasBoard(),
		box: null,
		pushed: null,
		builder: { row: CAIXAS_GROUND_ROW, col: Math.floor(CAIXAS_COLS / 2) },
		facing: 1,
		score: 0,
		lines: 0,
		level: 1,
		dropTimer: 0,
		jumpTimer: 0,
		explosion: null,
		cleared: null,
		clearTimer: 0,
		lastAction: 'Toque em Jogar: ande, pule e empurre as caixas da frente.',
	};
}

/** Sorteia uma coluna livre e solta uma caixa nova no topo dela. */
function spawnBox(state: CaixasState, random: () => number, action?: string): CaixasState {
	const columns = freeColumns(state.board);
	if (columns.length === 0) {
		return { ...state, status: 'over', box: null, lastAction: 'A pilha chegou no teto.' };
	}

	const index = Math.min(columns.length - 1, Math.floor(random() * columns.length));
	const col = columns[index];
	return {
		...state,
		box: { row: 0, col },
		dropTimer: 0,
		lastAction: action ?? `Caixa nova na coluna ${col + 1}.`,
	};
}

export function startCaixas(state: CaixasState, random: () => number = Math.random): CaixasState {
	if (state.status === 'running') return state;
	if (state.status === 'paused') return { ...state, status: 'running', lastAction: 'De volta à obra.' };
	return spawnBox({ ...createCaixasState(), status: 'running' }, random);
}

export function toggleCaixasPause(state: CaixasState): CaixasState {
	if (state.status === 'running') return { ...state, status: 'paused', lastAction: 'Obra pausada.' };
	if (state.status === 'paused') return { ...state, status: 'running', lastAction: 'De volta à obra.' };
	return state;
}

/**
 * Anda uma coluna por passo e vira a cara para o lado do passo. Passo recusado:
 * caixa empilhada na casa de destino ou beirada do poço — e, mesmo parado, ele
 * fica de frente para ela, que é como se prepara o empurrão. Depois de andar
 * ele cai até apoiar — menos no ar do pulo, onde o passo é o que o leva para
 * cima da caixa e a gravidade só volta quando o pulo acaba.
 */
export function moveBuilder(state: CaixasState, dx: number): CaixasState {
	if (state.status !== 'running' || dx === 0 || state.cleared) return state;

	const step = dx > 0 ? 1 : -1;
	let next = state;
	for (let index = 0; index < Math.abs(dx); index += 1) {
		const { row, col } = next.builder;
		const target = col + step;
		if (!canStepInto(next, row, target)) {
			if (next.facing !== step) next = { ...next, facing: step };
			break;
		}
		const moved: CaixasState = { ...next, facing: step, builder: { row, col: target } };
		next = moved.jumpTimer > 0 ? moved : settleBuilder(moved);
	}
	return next;
}

/** Um passo na direção da coluna pedida: o toque na tela chama isto até chegar. */
export function moveBuilderTo(state: CaixasState, col: number): CaixasState {
	const target = Math.max(0, Math.min(CAIXAS_COLS - 1, Math.round(col)));
	if (target === state.builder.col) return state;
	return moveBuilder(state, target > state.builder.col ? 1 : -1);
}

/**
 * Pulo: uma casa de altura, do chão e com a casa de cima livre. Não sobe mais
 * que isso — e no ar não pula de novo. O tempo de ar (`CAIXAS_JUMP_MS`) é o que
 * deixa ele andar de lado e cair em cima da caixa vizinha; quando acaba, a
 * gravidade traz o pé para o apoio de baixo.
 */
export function jumpBuilder(state: CaixasState): CaixasState {
	if (state.status !== 'running' || state.cleared) return state;
	if (state.jumpTimer > 0) return { ...state, lastAction: 'No ar: espere o pé voltar no chão.' };

	const { row, col } = state.builder;
	if (row <= 0) return { ...state, lastAction: 'Teto da obra.' };
	if (!canStepInto(state, row - 1, col)) return { ...state, lastAction: 'Tem caixa em cima: o pulo não cabe.' };

	return { ...state, builder: { row: row - 1, col }, jumpTimer: CAIXAS_JUMP_MS, lastAction: 'Saltou uma casa.' };
}

/** Gasta o tempo do pulo e, no fim dele, devolve o construtor ao apoio de baixo. */
function landFromJump(state: CaixasState, dtMs: number): CaixasState {
	if (state.jumpTimer === 0) return state;
	const left = state.jumpTimer - Math.max(0, dtMs);
	return left > 0 ? { ...state, jumpTimer: left } : settleBuilder({ ...state, jumpTimer: 0 });
}

/**
 * De onde vem a caixa empurrada: `stack` é a que está no tabuleiro, `falling` a
 * que desce do teto e `pushed` a que ele já empurrou e está caindo.
 */
export type CaixasPushKind = 'stack' | 'falling' | 'pushed';

/**
 * A caixa que ele empurraria agora: a casa dela, a casa de destino e de onde
 * ela vem. `null` quando não há caixa na frente dele.
 */
export interface CaixasPush {
	row: number;
	col: number;
	target: number;
	kind: CaixasPushKind;
}

/**
 * Caixa da frente: a que está caindo, a que ele empurrou e ainda desce, ou a
 * empilhada — esta só se for o topo da coluna dela, senão sairia voando com as
 * de cima.
 */
export function pushableBox(state: CaixasState): CaixasPush | null {
	const { row, col } = state.builder;
	const source = col + state.facing;
	if (source < 0 || source >= CAIXAS_COLS) return null;

	const target = source + state.facing;
	if (state.box !== null && state.box.row === row && state.box.col === source) {
		return { row, col: source, target, kind: 'falling' };
	}
	if (state.pushed !== null && state.pushed.row === row && state.pushed.col === source) {
		return { row, col: source, target, kind: 'pushed' };
	}
	if (state.board[row][source] === 0) return null;
	if (boxBlocked(state.board, row - 1, source)) return null;

	return { row, col: source, target, kind: 'stack' };
}

/** Alguma caixa no ar (a do teto ou a empurrada) está nesta casa? */
function airBoxAt(state: CaixasState, row: number, col: number): boolean {
	return [state.box, state.pushed].some((box) => box !== null && box.row === row && box.col === col);
}

/**
 * Empurra a caixa da frente uma coluna e avança junto, como quem empurra um
 * caixote. Uma por vez: com caixa na casa seguinte o empurrão não acontece.
 * Caixa empilhada empurrada para uma coluna sem apoio embaixo não fica no ar:
 * ela sai do tabuleiro e cai em `pushed`, encaixando onde parar — uma dessas
 * por vez, como a que desce do teto.
 */
export function pushBox(state: CaixasState): CaixasState {
	if (state.status !== 'running' || state.cleared) return state;

	const push = pushableBox(state);
	if (!push) {
		const ahead = state.builder.col + state.facing;
		if (ahead < 0 || ahead >= CAIXAS_COLS) return { ...state, lastAction: 'É a beirada do poço: não há caixa na frente.' };
		if (state.board[state.builder.row][ahead] !== 0) return { ...state, lastAction: 'Tire as caixas de cima antes de empurrar essa.' };
		return { ...state, lastAction: 'Nada na frente dele para empurrar.' };
	}

	if (boxBlocked(state.board, push.row, push.target) || airBoxAt(state, push.row, push.target)) {
		return { ...state, lastAction: 'Não cabe: ele empurra uma caixa por vez.' };
	}

	const board = state.board.map((cells) => [...cells]);
	let box = state.box;
	let pushed = state.pushed;
	let dropped = false;

	if (push.kind === 'stack') {
		const supported = push.row >= CAIXAS_GROUND_ROW || board[push.row + 1][push.target] !== 0;
		if (!supported && state.pushed) {
			return { ...state, lastAction: 'Deixe a caixa que ele empurrou cair antes de empurrar outra.' };
		}
		board[push.row][push.col] = 0;
		if (supported) {
			board[push.row][push.target] = 1;
		} else {
			dropped = true;
			pushed = { row: push.row, col: push.target };
		}
	} else if (push.kind === 'falling') {
		box = { row: push.row, col: push.target };
	} else {
		pushed = { row: push.row, col: push.target };
	}

	return settleBuilder({
		...state,
		board,
		box,
		pushed,
		builder: { row: push.row, col: push.col },
		lastAction: dropped ? 'Empurrou a caixa para o vazio: ela desce até encaixar.' : 'Empurrou a caixa uma coluna.',
	});
}

/**
 * Linha onde a caixa cai se ninguém mexer nela — desenhada como sombra. Na
 * coluna do construtor ela para na casa dele: é ali que a caixa explode.
 */
export function landingRow(state: CaixasState): number | null {
	if (!state.box) return null;
	let row = state.box.row;
	while (!boxBlocked(state.board, row + 1, state.box.col)) {
		row += 1;
		if (state.box.col === state.builder.col && row >= state.builder.row) break;
	}
	return row;
}

/** Some com as linhas cheias, pontua e sobe o nível quando dá. */
function clearLines(state: CaixasState): CaixasState {
	const fullRows: number[] = [];
	for (let row = 0; row < CAIXAS_ROWS; row += 1) {
		if (state.board[row].every((cell) => cell !== 0)) fullRows.push(row);
	}
	if (fullRows.length === 0) return state;

	const kept = state.board.filter((_, row) => !fullRows.includes(row));
	const board = [
		...Array.from({ length: fullRows.length }, () => Array.from({ length: CAIXAS_COLS }, () => 0)),
		...kept,
	];
	const lines = state.lines + fullRows.length;
	const plural = fullRows.length === 1 ? '' : 's';

	return {
		...state,
		board,
		lines,
		level: levelFor(lines),
		score: state.score + fullRows.length * CAIXAS_LINE_POINTS * state.level,
		// O quadro do encaixe fica guardado: é nele que a tela anima o corte.
		cleared: { rows: fullRows, board: state.board, builder: state.builder },
		clearTimer: LINE_CLEAR_MS,
		lastAction: `${fullRows.length} linha${plural} limpa${plural}!`,
	};
}

/** Encaixa uma caixa no tabuleiro, pontua, limpa as linhas cheias e assenta o construtor. */
function lockIntoBoard(state: CaixasState, box: CaixasBox): CaixasState {
	const board = state.board.map((row) => [...row]);
	board[box.row][box.col] = 1;

	return settleBuilder(
		clearLines({
			...state,
			board,
			cleared: null,
			score: state.score + CAIXAS_BOX_POINTS,
			lastAction: 'Caixa encaixada.',
		}),
	);
}

/**
 * Encaixa a caixa que desceu do teto, limpa as linhas cheias e chama a próxima.
 * Caixa encaixada na primeira linha sem completá-la: a pilha chegou no teto.
 */
function lockBox(state: CaixasState, random: () => number): CaixasState {
	if (!state.box) return state;

	const locked = lockIntoBoard({ ...state, box: null, dropTimer: 0 }, state.box);
	if (locked.board[0].some((cell) => cell !== 0)) {
		return { ...locked, status: 'over', lastAction: 'A pilha chegou no teto.' };
	}

	return spawnBox(locked, random, locked.lastAction);
}

/**
 * Encaixa a caixa que ele empurrou: ela não chama outra, porque a do teto
 * continua descendo.
 */
function lockPushed(state: CaixasState): CaixasState {
	if (!state.pushed) return state;

	const locked = lockIntoBoard({ ...state, pushed: null }, state.pushed);
	if (locked.board[0].some((cell) => cell !== 0)) {
		return { ...locked, status: 'over', lastAction: 'A pilha chegou no teto.' };
	}

	const cleared = locked.lines > state.lines;
	return { ...locked, lastAction: cleared ? locked.lastAction : 'A caixa empurrada desceu e encaixou.' };
}

/**
 * A caixa empurrada desce uma casa por tique, como a do teto, e encaixa quando
 * bate. Na casa do construtor ela explode; sobre a outra caixa em queda, espera.
 */
function stepPushed(state: CaixasState): CaixasState {
	const pushed = state.pushed;
	if (!pushed) return state;

	if (boxOnBuilder(state, pushed)) {
		return {
			...state,
			box: null,
			pushed: null,
			status: 'over',
			explosion: { row: state.builder.row, col: pushed.col },
			lastAction: 'A caixa caiu em cima do construtor e explodiu.',
		};
	}
	if (boxBlocked(state.board, pushed.row + 1, pushed.col)) return lockPushed(state);
	if (state.box !== null && state.box.row === pushed.row + 1 && state.box.col === pushed.col) return state;

	return { ...state, pushed: { ...pushed, row: pushed.row + 1 } };
}

/**
 * Um passo de queda: a caixa empurrada desce primeiro e depois a do teto.
 * `again` diz se o compasso pode repetir no mesmo quadro — a caixa que encaixou
 * chama outra, que nasce no topo e não pode descer de novo no mesmo tique.
 */
function dropStep(state: CaixasState, random: () => number): { state: CaixasState; again: boolean } {
	const pushed = stepPushed(state);
	if (pushed.status !== 'running') return { state: pushed, again: false };

	const box = pushed.box;
	// Sem caixa do teto, a empurrada continua descendo no próximo tique.
	if (!box) return { state: pushed, again: true };
	// A caixa entra na casa do construtor: explode e a obra acaba.
	if (boxOnBuilder(pushed, box)) {
		return {
			state: {
				...pushed,
				box: null,
				pushed: null,
				status: 'over',
				explosion: { row: pushed.builder.row, col: box.col },
				lastAction: 'A caixa caiu em cima do construtor e explodiu.',
			},
			again: false,
		};
	}
	if (boxBlocked(pushed.board, box.row + 1, box.col)) return { state: lockBox(pushed, random), again: false };
	// A empurrada está na casa de baixo: espera ela descer ou encaixar.
	if (pushed.pushed !== null && pushed.pushed.row === box.row + 1 && pushed.pushed.col === box.col) {
		return { state: pushed, again: true };
	}
	return { state: { ...pushed, box: { ...box, row: box.row + 1 } }, again: true };
}

/**
 * Relógio do jogo: acumula o tempo do quadro e desce uma casa a cada
 * `fallMs(level)` — a caixa do teto e a que ele empurrou, no mesmo compasso.
 * Um quadro longo processa no máximo 40 passos.
 */
export function stepCaixas(state: CaixasState, dtMs: number, random: () => number = Math.random): CaixasState {
	// Linha saindo: o relógio só gasta o tempo do corte, com a obra parada.
	// Vale também sem partida rodando: a caixa nova pode não caber no encaixe
	// que limpou linha, e a tela ficaria presa na animação.
	if (state.cleared) {
		const left = state.clearTimer - Math.max(0, dtMs);
		return left > 0 ? { ...state, clearTimer: left } : { ...state, clearTimer: 0, cleared: null };
	}

	if (state.status !== 'running') return state;

	// O ar do pulo gasta sozinho: fica sem caixa descendo também.
	const landed = landFromJump(state, dtMs);
	if (!landed.box && !landed.pushed) return landed;

	let next: CaixasState = { ...landed, dropTimer: landed.dropTimer + Math.max(0, dtMs) };
	const interval = fallMs(next.level);

	for (let step = 0; step < 40; step += 1) {
		if (next.dropTimer < interval) break;
		next = { ...next, dropTimer: next.dropTimer - interval };

		const dropped = dropStep(next, random);
		next = dropped.state;
		if (!dropped.again) break;
	}

	return next;
}

/**
 * Seta para baixo: a caixa do teto desce uma casa na hora, sem esperar o
 * relógio (segurar o botão repete o passo). Bateu no chão ou na pilha, encaixa e
 * a próxima entra como na queda normal; na casa do construtor ela explode. A
 * caixa empurrada desce junto, no mesmo passo.
 */
export function softDropCaixas(state: CaixasState, random: () => number = Math.random): CaixasState {
	if (state.status !== 'running' || state.cleared || (!state.box && !state.pushed)) return state;
	return dropStep(state, random).state;
}
