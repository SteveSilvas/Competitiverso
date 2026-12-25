import { readPreferences, writePreferences } from './preferences';
import { normalizePreferences } from './preferencesTypes';

describe('normalizePreferences', () => {
        it('aceita as bordas conhecidas e descarta o resto', () => {
                expect(normalizePreferences({ cobrinhaWalls: 'wrap' })).toEqual({ cobrinhaWalls: 'wrap' });
                expect(normalizePreferences({ cobrinhaWalls: 'solid' })).toEqual({ cobrinhaWalls: 'solid' });
                expect(normalizePreferences({ cobrinhaWalls: 'elastica' })).toEqual({});
                expect(normalizePreferences({ cobrinhaWalls: 7 })).toEqual({});
        });

        it('devolve vazio para dado corrompido', () => {
                expect(normalizePreferences(null)).toEqual({});
                expect(normalizePreferences('wrap')).toEqual({});
                expect(normalizePreferences([])).toEqual({});
                expect(normalizePreferences({})).toEqual({});
        });
});

describe('preferências no navegador', () => {
        const store = new Map<string, string>();

        beforeAll(() => {
                (globalThis as { localStorage?: unknown }).localStorage = {
                        getItem: (key: string) => store.get(key) ?? null,
                        setItem: (key: string, value: string) => {
                                store.set(key, value);
                        },
                };
        });

        beforeEach(() => {
                store.clear();
        });

        it('lê a borda gravada e sobrevive ao que não reconhece', async () => {
                expect(readPreferences()).toEqual({});

                await writePreferences({ cobrinhaWalls: 'wrap' });
                expect(readPreferences()).toEqual({ cobrinhaWalls: 'wrap' });

                store.set('competitiverso:preferencias', '{"cobrinhaWalls":"elastica"}');
                expect(readPreferences()).toEqual({});

                store.set('competitiverso:preferencias', 'não é json');
                expect(readPreferences()).toEqual({});
        });

        it('grava só os campos recebidos, sem apagar os outros', async () => {
                await writePreferences({ cobrinhaWalls: 'wrap' });
                await writePreferences({});
                expect(readPreferences()).toEqual({ cobrinhaWalls: 'wrap' });

                await writePreferences({ cobrinhaWalls: 'solid' });
                expect(readPreferences()).toEqual({ cobrinhaWalls: 'solid' });
        });
});
