import type { GameMode } from '@/constants/gameModes';

/**
 * Dados da sessão: apelido da sala e último modo de jogo escolhido. No navegador
 * fica no `sessionStorage`, que é por aba e some quando ela fecha. No nativo, ver
 * `session.native.ts`.
 */

export interface SessionData {
	nickname?: string;
	mode?: GameMode;
	/** Quem dispensou o pedido de apelido não vê o popup de novo nesta sessão. */
	nicknameAsked?: boolean;
}

const SESSION_KEY = 'competitiverso:sessao';

const MODES: GameMode[] = ['bot', 'solo', 'versus', 'bluetooth'];

interface StorageLike {
	getItem(key: string): string | null;
	setItem(key: string, value: string): void;
}

function sessionStore(): StorageLike | null {
	const candidate = (globalThis as { sessionStorage?: StorageLike }).sessionStorage;
	return candidate ?? null;
}

export async function readSession(): Promise<SessionData | null> {
	const store = sessionStore();
	if (!store) return null;

	try {
		const raw = store.getItem(SESSION_KEY);
		if (!raw) return null;

		const parsed = JSON.parse(raw) as Partial<SessionData>;
		const data: SessionData = {};
		if (typeof parsed.nickname === 'string') data.nickname = parsed.nickname;
		if (MODES.includes(parsed.mode as GameMode)) data.mode = parsed.mode;
		if (parsed.nicknameAsked === true) data.nicknameAsked = true;

		return Object.keys(data).length ? data : null;
	} catch {
		return null;
	}
}

/** Grava só os campos recebidos: apelido e modo não se apagam um ao outro. */
export async function writeSession(patch: Partial<SessionData>): Promise<void> {
	const store = sessionStore();
	if (!store) return;

	try {
		const current = (await readSession()) ?? {};
		store.setItem(SESSION_KEY, JSON.stringify({ ...current, ...patch }));
	} catch {
		// sessionStorage cheio ou bloqueado: os dados só não sobrevivem à sessão.
	}
}
