export type MatchMode = 'bot' | 'online';
export type MatchOutcome = 'win' | 'loss' | 'draw';

export interface MatchRecord {
        id: string;
        gameId: string;
        gameTitle: string;
        outcome: MatchOutcome;
        mode: MatchMode;
        at: number;
}

export interface MatchHistory {
        matches: MatchRecord[];
}

export const MAX_HISTORY = 60;

const MODES: MatchMode[] = ['bot', 'online'];
const OUTCOMES: MatchOutcome[] = ['win', 'loss', 'draw'];

function cleanText(value: unknown): string | null {
        if (typeof value !== 'string') return null;
        const text = value.trim();
        return text || null;
}

/** Aceita apenas o formato atual; dados antigos ou corrompidos são descartados. */
export function normalizeHistory(value: unknown): MatchHistory {
        if (!value || typeof value !== 'object') return { matches: [] };

        const raw = (value as { matches?: unknown }).matches;
        if (!Array.isArray(raw)) return { matches: [] };

        const seen = new Set<string>();
        const matches: MatchRecord[] = [];

        for (const item of raw) {
                if (!item || typeof item !== 'object') continue;

                const candidate = item as Partial<MatchRecord>;
                const gameId = cleanText(candidate.gameId);
                const gameTitle = cleanText(candidate.gameTitle);
                const outcome = candidate.outcome;
                const mode = candidate.mode;
                const at = candidate.at;

                if (
                        !gameId ||
                        !gameTitle ||
                        !OUTCOMES.includes(outcome as MatchOutcome) ||
                        !MODES.includes(mode as MatchMode) ||
                        typeof at !== 'number' ||
                        !Number.isFinite(at)
                ) {
                        continue;
                }

                const id = cleanText(candidate.id) ?? `${at}-${matches.length}`;
                if (seen.has(id)) continue;
                seen.add(id);
                matches.push({ id, gameId, gameTitle, outcome: outcome as MatchOutcome, mode: mode as MatchMode, at });
        }

        return {
                matches: matches.sort((a, b) => b.at - a.at).slice(0, MAX_HISTORY),
        };
}

export function addMatch(history: MatchHistory, input: Omit<MatchRecord, 'id'>): MatchHistory {
        const at = Number.isFinite(input.at) ? input.at : Date.now();
        const record: MatchRecord = {
                ...input,
                at,
                id: `${at}-${Math.random().toString(36).slice(2, 8)}`,
        };
        return normalizeHistory({ matches: [record, ...history.matches] });
}
