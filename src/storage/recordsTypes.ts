/**
 * Recordes do modo solo por jogo (`cobrinha: 120`). O valor é sempre a
 * pontuação final de uma partida solo; a tela só grava quando bate o recorde.
 */

export interface SoloRecords {
        [gameId: string]: number;
}

/** Teto de sanidade: qualquer coisa acima disso é dado corrompido. */
export const MAX_SOLO_SCORE = 1_000_000;

function cleanScore(value: unknown): number | null {
        if (typeof value !== 'number' || !Number.isFinite(value)) return null;
        const score = Math.floor(value);
        if (score <= 0 || score > MAX_SOLO_SCORE) return null;
        return score;
}

/** Aceita apenas inteiros positivos; dados antigos ou corrompidos são descartados. */
export function normalizeRecords(value: unknown): SoloRecords {
        if (!value || typeof value !== 'object') return {};

        const records: SoloRecords = {};
        for (const [gameId, score] of Object.entries(value as Record<string, unknown>)) {
                const clean = cleanScore(score);
                if (!gameId || clean === null) continue;
                records[gameId] = clean;
        }
        return records;
}

export function bestSoloScore(records: SoloRecords, gameId: string): number {
        return records[gameId] ?? 0;
}

/** Só atualiza quando o placar bate o recorde: devolve o recorde e se houve batida. */
export function withSoloScore(
        records: SoloRecords,
        gameId: string,
        score: number
): { records: SoloRecords; best: number; isNew: boolean } {
        const current = bestSoloScore(records, gameId);
        const clean = cleanScore(score) ?? 0;
        if (clean <= current) return { records, best: current, isNew: false };
        return { records: { ...records, [gameId]: clean }, best: clean, isNew: true };
}
