import { addMatch, normalizeHistory, type MatchHistory, type MatchRecord } from './historyTypes';

export type { MatchHistory, MatchMode, MatchOutcome, MatchRecord } from './historyTypes';

/**
 * Histórico local de partidas. No navegador fica no `localStorage`, então
 * sobrevive ao fechamento da aba. No nativo, ver `history.native.ts`.
 */

const HISTORY_KEY = 'competitiverso:historico';

interface StorageLike {
        getItem(key: string): string | null;
        setItem(key: string, value: string): void;
}

function historyStore(): StorageLike | null {
        const candidate = (globalThis as { localStorage?: StorageLike }).localStorage;
        return candidate ?? null;
}

export async function readHistory(): Promise<MatchHistory> {
        const store = historyStore();
        if (!store) return { matches: [] };

        try {
                const raw = store.getItem(HISTORY_KEY);
                if (!raw) return { matches: [] };
                return normalizeHistory(JSON.parse(raw));
        } catch {
                return { matches: [] };
        }
}

export async function writeHistory(history: MatchHistory): Promise<void> {
        const store = historyStore();
        if (!store) return;

        try {
                store.setItem(HISTORY_KEY, JSON.stringify(normalizeHistory(history)));
        } catch {
                // Armazenamento cheio ou bloqueado: o histórico não é gravado.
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
