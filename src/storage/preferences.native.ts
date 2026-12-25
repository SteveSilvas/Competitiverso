import { File, Paths } from 'expo-file-system';

import { normalizePreferences, type Preferences } from './preferencesTypes';

/**
 * Preferências no Android/iOS. Ficam no diretório de documentos, ao lado dos
 * recordes: a escolha tem que sobreviver a fechar o app, então não é cache.
 *
 * A leitura é síncrona de propósito: o store precisa da escolha já no primeiro
 * render, senão a tela abriria com a borda errada e corrigiria depois.
 */

const PREFERENCES_FILE = 'competitiverso-preferencias.json';

function preferencesFile(): File {
        return new File(Paths.document, PREFERENCES_FILE);
}

export function readPreferences(): Preferences {
        try {
                const file = preferencesFile();
                if (!file.exists) return {};

                const raw = file.textSync();
                if (!raw) return {};
                return normalizePreferences(JSON.parse(raw));
        } catch {
                return {};
        }
}

/** Grava só os campos recebidos: uma preferência não apaga a outra. */
export async function writePreferences(patch: Preferences): Promise<void> {
        try {
                const file = preferencesFile();
                if (!file.exists) file.create({ intermediates: true, overwrite: true });
                await file.write(JSON.stringify({ ...readPreferences(), ...patch }));
        } catch {
                // Armazenamento indisponível: a escolha só não é lembrada.
        }
}
