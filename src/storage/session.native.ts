import { File, Paths } from 'expo-file-system';

import type { GameMode } from '@/constants/gameModes';
import type { SessionData } from './session';

/**
 * No Android e no iOS não existe `sessionStorage`: o equivalente é um arquivo
 * no diretório de cache do app, que o sistema pode apagar quando precisar de
 * espaço — o mesmo espírito de "vale para esta sessão".
 */

const SESSION_FILE = 'competitiverso-sessao.json';

const MODES: GameMode[] = ['bot', 'solo', 'versus', 'bluetooth'];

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
	try {
		const current = (await readSession()) ?? {};
		const file = sessionFile();
		if (!file.exists) file.create({ intermediates: true, overwrite: true });
		await file.write(JSON.stringify({ ...current, ...patch }));
	} catch {
		// Cache indisponível: os dados só não sobrevivem à sessão.
	}
}
