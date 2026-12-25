import { isResumableOvni, normalizeOvniSave, type OvniSave } from './ovniSaveTypes';

export type { OvniSave } from './ovniSaveTypes';

/**
 * Partida do Ovni guardada para continuar depois. No navegador fica no
 * `localStorage`, então sobrevive a fechar a aba; no nativo, ver
 * `ovniSave.native.ts`.
 */

const SAVE_KEY = 'competitiverso:ovni';

interface StorageLike {
        getItem(key: string): string | null;
        setItem(key: string, value: string): void;
        removeItem(key: string): void;
}

function saveStore(): StorageLike | null {
        const candidate = (globalThis as { localStorage?: StorageLike }).localStorage;
        return candidate ?? null;
}

export async function readOvniSave(): Promise<OvniSave | null> {
        const store = saveStore();
        if (!store) return null;

        try {
                const raw = store.getItem(SAVE_KEY);
                if (!raw) return null;
                return normalizeOvniSave(JSON.parse(raw));
        } catch {
                return null;
        }
}

/** Só grava partida que vale retomar: encerrada ou recém-criada não interessa. */
export async function writeOvniSave(save: OvniSave): Promise<void> {
        if (!isResumableOvni(save.state)) return;

        const store = saveStore();
        if (!store) return;

        try {
                store.setItem(SAVE_KEY, JSON.stringify(save));
        } catch {
                // Armazenamento cheio ou bloqueado: a partida só não é guardada.
        }
}

export async function clearOvniSave(): Promise<void> {
        const store = saveStore();
        if (!store) return;

        try {
                store.removeItem(SAVE_KEY);
        } catch {
                // Sem nada gravado não há o que apagar.
        }
}
