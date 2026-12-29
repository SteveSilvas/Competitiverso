import { isResumableOvni, normalizeOvniSave, pickNewestSave, type OvniSave } from './ovniSaveTypes';

export type { OvniSave } from './ovniSaveTypes';

/**
 * Partida do Ovni guardada para continuar depois. No navegador fica no
 * `localStorage`, então sobrevive a fechar a aba; no nativo, ver
 * `ovniSave.native.ts`.
 *
 * A gravação anterior vira cópia de segurança: se a última escrita for
 * interrompida, a partida volta do save de antes em vez de sumir.
 */

const SAVE_KEY = 'competitiverso:ovni';
const BACKUP_KEY = 'competitiverso:ovni:bak';

interface StorageLike {
        getItem(key: string): string | null;
        setItem(key: string, value: string): void;
        removeItem(key: string): void;
}

function saveStore(): StorageLike | null {
        const candidate = (globalThis as { localStorage?: StorageLike }).localStorage;
        return candidate ?? null;
}

function parseSave(store: StorageLike, key: string): OvniSave | null {
        try {
                const raw = store.getItem(key);
                if (!raw) return null;
                return normalizeOvniSave(JSON.parse(raw));
        } catch {
                return null;
        }
}

/**
 * Leitura síncrona de propósito: o modal de entrada precisa saber se há partida
 * guardada já no primeiro render, senão abre sem o "Continuar" e troca a
 * partida por baixo de quem confirmou a nave.
 */
export function readOvniSaveSync(): OvniSave | null {
        const store = saveStore();
        if (!store) return null;
        return pickNewestSave(parseSave(store, SAVE_KEY), parseSave(store, BACKUP_KEY));
}

/** Só grava partida que vale retomar: encerrada ou recém-criada não interessa. */
export function writeOvniSaveSync(save: OvniSave): void {
        if (!isResumableOvni(save.state)) return;

        const store = saveStore();
        if (!store) return;

        try {
                // Só vira cópia de segurança o save que ainda se lê: um truncado
                // apagaria a última partida boa.
                const current = parseSave(store, SAVE_KEY);
                const raw = current ? store.getItem(SAVE_KEY) : null;
                if (raw) store.setItem(BACKUP_KEY, raw);
                store.setItem(SAVE_KEY, JSON.stringify(save));
        } catch {
                // Armazenamento cheio ou bloqueado: a partida só não é guardada.
        }
}

export function clearOvniSaveSync(): void {
        const store = saveStore();
        if (!store) return;

        try {
                store.removeItem(SAVE_KEY);
                store.removeItem(BACKUP_KEY);
        } catch {
                // Sem nada gravado não há o que apagar.
        }
}

export async function readOvniSave(): Promise<OvniSave | null> {
        return readOvniSaveSync();
}

export async function writeOvniSave(save: OvniSave): Promise<void> {
        writeOvniSaveSync(save);
}

export async function clearOvniSave(): Promise<void> {
        clearOvniSaveSync();
}
