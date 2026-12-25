import { normalizePreferences, type Preferences } from './preferencesTypes';

export type { Preferences } from './preferencesTypes';

/**
 * Preferências do jogador. No navegador ficam no `localStorage` (e não no
 * `sessionStorage` como o apelido): a escolha da borda da Cobrinha tem que
 * sobreviver a fechar a aba. No nativo, ver `preferences.native.ts`.
 *
 * A leitura é síncrona de propósito: o store precisa da escolha já no primeiro
 * render, senão a tela abriria com a borda errada e corrigiria depois.
 */

const PREFERENCES_KEY = 'competitiverso:preferencias';

interface StorageLike {
        getItem(key: string): string | null;
        setItem(key: string, value: string): void;
}

function preferencesStore(): StorageLike | null {
        const candidate = (globalThis as { localStorage?: StorageLike }).localStorage;
        return candidate ?? null;
}

export function readPreferences(): Preferences {
        const store = preferencesStore();
        if (!store) return {};

        try {
                const raw = store.getItem(PREFERENCES_KEY);
                if (!raw) return {};
                return normalizePreferences(JSON.parse(raw));
        } catch {
                return {};
        }
}

/** Grava só os campos recebidos: uma preferência não apaga a outra. */
export async function writePreferences(patch: Preferences): Promise<void> {
        const store = preferencesStore();
        if (!store) return;

        try {
                store.setItem(PREFERENCES_KEY, JSON.stringify({ ...readPreferences(), ...patch }));
        } catch {
                // Armazenamento cheio ou bloqueado: a escolha só não é lembrada.
        }
}
