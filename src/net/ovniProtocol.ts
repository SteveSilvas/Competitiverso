import { OvniStatus } from '@/engines/ovni/ovniEngine';

export const PROTOCOL_VERSION = 1;
/** Nome do serviço anunciado/descoberto: os dois celulares precisam usar o mesmo. */
export const ROOM_SERVICE = 'competitiverso-ovni';

export type OvniSeat = 'HOST' | 'GUEST';

/**
 * A sala do Ovni é uma corrida, não um campo compartilhado: cada aparelho voa a
 * própria travessia (o empuxo no dedo precisa ser local, sem atraso de rede) e
 * os dois trocam só o placar. Quem passa mais colunas vence; completar a fase é
 * a linha de chegada.
 */
export interface OvniRun {
	passed: number;
	score: number;
}

export type OvniMessage =
	/** O anfitrião abre a corrida: o convidado zera a travessia dele. */
	| { v: 1; t: 'START' }
	/** Colunas passadas voando: é o número que o rival vê subir. */
	| { v: 1; t: 'PROGRESS'; passed: number }
	/** A corrida deste lado acabou (bateu ou completou a fase). */
	| { v: 1; t: 'DONE'; run: OvniRun }
	/** O convidado pede revanche; o anfitrião responde com `START`. */
	| { v: 1; t: 'RESTART' };

const MAX_PASSED = 999;
const MAX_SCORE = 999999;

function isCount(value: unknown, max: number): value is number {
	return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max;
}

function isRun(value: unknown): value is OvniRun {
	if (!value || typeof value !== 'object') return false;
	const run = value as Record<string, unknown>;
	return isCount(run.passed, MAX_PASSED) && isCount(run.score, MAX_SCORE);
}

export function encodeMessage(message: OvniMessage): string {
	return JSON.stringify(message);
}

/** Retorna `null` para qualquer payload inválido (versão errada, lixo, placar impossível). */
export function decodeMessage(raw: string): OvniMessage | null {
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
		case 'START':
			return { v: 1, t: 'START' };
		case 'PROGRESS': {
			const { passed } = parsed as { passed?: unknown };
			return isCount(passed, MAX_PASSED) ? { v: 1, t: 'PROGRESS', passed } : null;
		}
		case 'DONE': {
			const { run } = parsed as { run?: unknown };
			return isRun(run) ? { v: 1, t: 'DONE', run } : null;
		}
		case 'RESTART':
			return { v: 1, t: 'RESTART' };
		default:
			return null;
	}
}

export type OvniDuelWinner = OvniSeat | 'DRAW';

/**
 * Resultado do duelo a partir das duas corridas. Os dois lados recebem o mesmo
 * par (a sua e a do outro) e chegam à mesma resposta, então o anfitrião não
 * precisa arbitrar nada.
 */
export function ovniDuelWinner(host: OvniRun, guest: OvniRun): OvniDuelWinner {
	if (host.passed !== guest.passed) return host.passed > guest.passed ? 'HOST' : 'GUEST';
	if (host.score !== guest.score) return host.score > guest.score ? 'HOST' : 'GUEST';
	return 'DRAW';
}

/** A corrida acabou: o disco bateu ou a fase foi completada. */
export function ovniRunFromState(state: { passed: number; score: number; status: OvniStatus }): OvniRun | null {
	if (state.status !== 'over') return null;
	return { passed: state.passed, score: state.score };
}
