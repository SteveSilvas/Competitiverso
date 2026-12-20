/**
 * Dados da sessão (hoje só o apelido). No navegador fica no `sessionStorage`,
 * que é por aba e some quando ela fecha. No nativo, ver `session.native.ts`.
 */

export interface SessionData {
	nickname: string;
}

const SESSION_KEY = 'competitiverso:sessao';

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
		return typeof parsed.nickname === 'string' ? { nickname: parsed.nickname } : null;
	} catch {
		return null;
	}
}

export async function writeSession(data: SessionData): Promise<void> {
	const store = sessionStore();
	if (!store) return;

	try {
		store.setItem(SESSION_KEY, JSON.stringify({ nickname: data.nickname }));
	} catch {
		// sessionStorage cheio ou bloqueado: o apelido só não sobrevive à sessão.
	}
}
