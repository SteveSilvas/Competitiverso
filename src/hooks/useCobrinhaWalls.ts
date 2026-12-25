import type { CobrinhaWalls } from '@/engines/cobrinha/cobrinhaEngine';
import { readPreferences, writePreferences } from '@/storage/preferences';
import { useSyncExternalStore } from 'react';

/**
 * Borda da Cobrinha lembrada entre visitas e entre aberturas do app. Fica num
 * store de módulo porque a tela precisa da escolha no primeiro render (a
 * leitura de `src/storage/preferences*` é síncrona por isso) e porque voltar
 * para o jogo não pode mostrar um quadro com a borda errada.
 */

let current: CobrinhaWalls | null = null;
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

export function getCobrinhaWalls(): CobrinhaWalls {
        if (current === null) current = readPreferences().cobrinhaWalls ?? 'solid';
        return current;
}

export function setCobrinhaWalls(walls: CobrinhaWalls): void {
        if (walls === getCobrinhaWalls()) return;
        current = walls;
        emit();
        void writePreferences({ cobrinhaWalls: walls });
}

export function useCobrinhaWalls(): CobrinhaWalls {
        return useSyncExternalStore(subscribe, getCobrinhaWalls, getCobrinhaWalls);
}
