import { GameMode, supportsMode } from '@/constants/gameModes';
import { readSession, writeSession } from '@/storage/session';
import { useEffect, useSyncExternalStore } from 'react';

/**
 * Modo escolhido no seletor geral da home. Fica num store de módulo porque a
 * home, as partidas e o topo das telas online precisam do mesmo valor mesmo
 * quando a tela é remontada (o `BackButton` substitui a home por `/` quando não
 * há histórico) e sobrevive à sessão via `sessionStorage`/cache do app.
 */

const MODES: GameMode[] = ['bot', 'versus', 'bluetooth', 'lan'];
/** Modos de rede não são lembrados: sem sala aberta a home abriria pedindo uma. */
const PERSISTED: GameMode[] = ['bot', 'versus'];

let preferred: GameMode = 'bot';
let hydrated = false;
const listeners = new Set<() => void>();

function emit(): void {
        for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
        listeners.add(listener);
        return () => {
                listeners.delete(listener);
        };
}

export function getPreferredMode(): GameMode {
        return preferred;
}

export function setPreferredMode(mode: GameMode): void {
        if (mode === preferred) return;
        preferred = mode;
        emit();
        if (PERSISTED.includes(mode)) void writeSession({ mode });
}

export function parseGameMode(value?: string | string[]): GameMode | null {
        const single = Array.isArray(value) ? value[0] : value;
        return MODES.find((mode) => mode === single) ?? null;
}

/** Modo de uma tela local (`/damas`, `/velha`, `/xadrez`): só bot ou versus. */
export function resolveLocalMode(
        gameId: string,
        param: string | string[] | undefined,
        fallback: GameMode
): GameMode {
        const wanted = parseGameMode(param) ?? fallback;
        return wanted === 'versus' && supportsMode(gameId, 'versus') ? 'versus' : 'bot';
}

export function useGameModePreference(): GameMode {
        const mode = useSyncExternalStore(subscribe, getPreferredMode, getPreferredMode);

        useEffect(() => {
                if (hydrated) return;
                hydrated = true;

                void readSession().then((data) => {
                        if (!data?.mode || !PERSISTED.includes(data.mode) || data.mode === preferred) return;
                        preferred = data.mode;
                        emit();
                });
        }, []);

        return mode;
}
