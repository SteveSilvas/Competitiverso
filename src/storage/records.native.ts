import { File, Paths } from 'expo-file-system';

import { normalizeRecords, withSoloScore, type SoloRecords } from './recordsTypes';

/**
 * Recordes do modo solo no Android/iOS. Ficam no diretório de documentos, ao
 * lado do histórico: não são cache e o sistema não deve apagá-los sozinho.
 */

const RECORDS_FILE = 'competitiverso-recordes.json';

function recordsFile(): File {
        return new File(Paths.document, RECORDS_FILE);
}

export async function readRecords(): Promise<SoloRecords> {
        try {
                const file = recordsFile();
                if (!file.exists) return {};

                const raw = await file.text();
                if (!raw) return {};
                return normalizeRecords(JSON.parse(raw));
        } catch {
                return {};
        }
}

export async function writeRecords(records: SoloRecords): Promise<void> {
        try {
                const file = recordsFile();
                if (!file.exists) file.create({ intermediates: true, overwrite: true });
                await file.write(JSON.stringify(normalizeRecords(records)));
        } catch {
                // Armazenamento indisponível: o recorde não é gravado.
        }
}

/** Grava o placar só se ele bater o recorde do jogo. */
export async function recordSoloScore(
        gameId: string,
        score: number
): Promise<{ best: number; isNew: boolean }> {
        const { records, best, isNew } = withSoloScore(await readRecords(), gameId, score);
        if (isNew) await writeRecords(records);
        return { best, isNew };
}

export async function clearRecords(): Promise<void> {
        await writeRecords({});
}
