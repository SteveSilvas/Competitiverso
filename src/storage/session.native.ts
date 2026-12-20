import { File, Paths } from 'expo-file-system';

import type { SessionData } from './session';

/**
 * No Android e no iOS não existe `sessionStorage`: o equivalente é um arquivo
 * no diretório de cache do app, que o sistema pode apagar quando precisar de
 * espaço — o mesmo espírito de "vale para esta sessão".
 */

const SESSION_FILE = 'competitiverso-sessao.json';

function sessionFile(): File {
	return new File(Paths.cache, SESSION_FILE);
}

export async function readSession(): Promise<SessionData | null> {
	try {
		const file = sessionFile();
		if (!file.exists) return null;

		const raw = await file.text();
		if (!raw) return null;

		const parsed = JSON.parse(raw) as Partial<SessionData>;
		return typeof parsed.nickname === 'string' ? { nickname: parsed.nickname } : null;
	} catch {
		return null;
	}
}

export async function writeSession(data: SessionData): Promise<void> {
	try {
		const file = sessionFile();
		if (!file.exists) file.create({ intermediates: true, overwrite: true });
		await file.write(JSON.stringify({ nickname: data.nickname }));
	} catch {
		// Cache indisponível: o apelido só não sobrevive à sessão.
	}
}
