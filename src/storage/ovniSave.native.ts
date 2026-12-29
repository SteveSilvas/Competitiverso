import { File, Paths } from 'expo-file-system';

import { isResumableOvni, normalizeOvniSave, pickNewestSave, type OvniSave } from './ovniSaveTypes';

/**
 * Partida do Ovni no Android/iOS: um arquivo no diretório de documentos, ao lado
 * dos recordes. Não é cache — o sistema não pode apagar a partida sozinho.
 *
 * Tudo aqui é síncrono e a troca de arquivo é atômica de propósito. O Android
 * mata o processo assim que o app sai da lista de recentes, e a escrita
 * assíncrona disparada no `AppState` morria no meio: o arquivo ficava truncado,
 * a leitura recusava e a partida inteira se perdia. Agora a gravação vai para um
 * `.tmp` e é renomeada por cima do arquivo bom; o anterior vira `.bak`, que a
 * leitura usa se o principal estiver estragado.
 */

const SAVE_FILE = 'competitiverso-ovni.json';
const BACKUP_FILE = 'competitiverso-ovni.bak.json';
const TMP_FILE = 'competitiverso-ovni.tmp.json';

function fileAt(name: string): File {
        return new File(Paths.document, name);
}

function parseFile(name: string): OvniSave | null {
        try {
                const file = fileAt(name);
                if (!file.exists) return null;

                const raw = file.textSync();
                if (!raw) return null;

                return normalizeOvniSave(JSON.parse(raw));
        } catch {
                return null;
        }
}

/** Leitura síncrona: o modal de entrada precisa do save já no primeiro render. */
export function readOvniSaveSync(): OvniSave | null {
        return pickNewestSave(parseFile(SAVE_FILE), parseFile(BACKUP_FILE));
}

/** Só grava partida que vale retomar: encerrada ou recém-criada não interessa. */
export function writeOvniSaveSync(save: OvniSave): void {
        if (!isResumableOvni(save.state)) return;

        try {
                const tmp = fileAt(TMP_FILE);
                if (tmp.exists) tmp.delete();
                tmp.create({ intermediates: true });
                tmp.writeSync(JSON.stringify(save));

                const main = fileAt(SAVE_FILE);
                const backup = fileAt(BACKUP_FILE);
                if (main.exists) {
                        if (backup.exists) backup.delete();
                        // Só vira cópia de segurança o arquivo que ainda se lê: um
                        // truncado apagaria a última partida boa.
                        if (parseFile(SAVE_FILE)) main.moveSync(backup);
                        else main.delete();
                }
                tmp.moveSync(main);
        } catch {
                // Armazenamento indisponível: a partida só não é guardada.
        }
}

export function clearOvniSaveSync(): void {
        for (const name of [SAVE_FILE, BACKUP_FILE, TMP_FILE]) {
                try {
                        const file = fileAt(name);
                        if (file.exists) file.delete();
                } catch {
                        // Sem arquivo não há o que apagar.
                }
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
