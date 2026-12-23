import { normalizeRecords, withSoloScore, type SoloRecords } from './recordsTypes';

export type { SoloRecords } from './recordsTypes';

/**
 * Recordes do modo solo. No navegador ficam no `localStorage`, então sobrevivem
 * ao fechamento da aba. No nativo, ver `records.native.ts`.
 */

const RECORDS_KEY = 'competitiverso:recordes';

interface StorageLike {
        getItem(key: string): string | null;
        setItem(key: string, value: string): void;
}

function recordsStore(): StorageLike | null {
        const candidate = (globalThis as { localStorage?: StorageLike }).localStorage;
        return candidate ?? null;
}

export async function readRecords(): Promise<SoloRecords> {
        const store = recordsStore();
        if (!store) return {};

        try {
                const raw = store.getItem(RECORDS_KEY);
                if (!raw) return {};
                return normalizeRecords(JSON.parse(raw));
        } catch {
                return {};
        }
}

export async function writeRecords(records: SoloRecords): Promise<void> {
        const store = recordsStore();
        if (!store) return;

        try {
                store.setItem(RECORDS_KEY, JSON.stringify(normalizeRecords(records)));
        } catch {
                // Armazenamento cheio ou bloqueado: o recorde não é gravado.
        }
}

/** Grava o placar só se ele bater o recorde do jogo. */
export async function recordSoloScore(
        gameId: string,
        score: number
): Promise<{ best: number; isNew: boolean }> {
        const { records, best, isNew } = withSoloScore(await readRecords(), gameId, score);
        if (isNew) await writeRecords(records);
        return { best, isNew };
}

export async function clearRecords(): Promise<void> {
        await writeRecords({});
}
