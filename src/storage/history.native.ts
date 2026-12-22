import { File, Paths } from 'expo-file-system';

import { addMatch, normalizeHistory, type MatchHistory, type MatchRecord } from './historyTypes';

/**
 * Histórico local de partidas no Android/iOS. Fica no diretório de documentos,
 * não no cache: o sistema não deve apagar o histórico para liberar espaço.
 */

const HISTORY_FILE = 'competitiverso-historico.json';

function historyFile(): File {
        return new File(Paths.document, HISTORY_FILE);
}

export async function readHistory(): Promise<MatchHistory> {
        try {
                const file = historyFile();
                if (!file.exists) return { matches: [] };

                const raw = await file.text();
                if (!raw) return { matches: [] };
                return normalizeHistory(JSON.parse(raw));
        } catch {
                return { matches: [] };
        }
}

export async function writeHistory(history: MatchHistory): Promise<void> {
        try {
                const file = historyFile();
                if (!file.exists) file.create({ intermediates: true, overwrite: true });
                await file.write(JSON.stringify(normalizeHistory(history)));
        } catch {
                // Armazenamento indisponível: o histórico não é gravado.
        }
}

export async function recordMatch(input: Omit<MatchRecord, 'id'>): Promise<MatchHistory> {
        const next = addMatch(await readHistory(), input);
        await writeHistory(next);
        return next;
}

export async function clearHistory(): Promise<void> {
        await writeHistory({ matches: [] });
}
