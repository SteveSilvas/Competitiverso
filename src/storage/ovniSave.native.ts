import { File, Paths } from 'expo-file-system';

import { isResumableOvni, normalizeOvniSave, type OvniSave } from './ovniSaveTypes';

/**
 * Partida do Ovni no Android/iOS: um arquivo no diretório de documentos, ao lado
 * dos recordes. Não é cache — o sistema não pode apagar a partida sozinho.
 */

const SAVE_FILE = 'competitiverso-ovni.json';

function saveFile(): File {
        return new File(Paths.document, SAVE_FILE);
}

export async function readOvniSave(): Promise<OvniSave | null> {
        try {
                const file = saveFile();
                if (!file.exists) return null;

                const raw = await file.text();
                if (!raw) return null;

                return normalizeOvniSave(JSON.parse(raw));
        } catch {
                return null;
        }
}

/** Só grava partida que vale retomar: encerrada ou recém-criada não interessa. */
export async function writeOvniSave(save: OvniSave): Promise<void> {
        if (!isResumableOvni(save.state)) return;

        try {
                const file = saveFile();
                if (!file.exists) file.create({ intermediates: true, overwrite: true });
                await file.write(JSON.stringify(save));
        } catch {
                // Armazenamento indisponível: a partida só não é guardada.
        }
}

export async function clearOvniSave(): Promise<void> {
        try {
                const file = saveFile();
                if (file.exists) file.delete();
        } catch {
                // Sem arquivo não há o que apagar.
        }
}
