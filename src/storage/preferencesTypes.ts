import type { CobrinhaWalls } from '@/engines/cobrinha/cobrinhaEngine';

/**
 * Preferências que sobrevivem a fechar o app: não são da sessão (como o apelido)
 * nem placar (como os recordes). Hoje só a borda da Cobrinha mora aqui.
 */
export interface Preferences {
        cobrinhaWalls?: CobrinhaWalls;
}

const WALLS: CobrinhaWalls[] = ['solid', 'wrap'];

/** Descarta o que não reconhece: dado antigo ou corrompido volta ao padrão. */
export function normalizePreferences(value: unknown): Preferences {
        if (!value || typeof value !== 'object') return {};

        const parsed = value as Partial<Preferences>;
        const preferences: Preferences = {};
        if (WALLS.includes(parsed.cobrinhaWalls as CobrinhaWalls)) preferences.cobrinhaWalls = parsed.cobrinhaWalls;

        return preferences;
}
