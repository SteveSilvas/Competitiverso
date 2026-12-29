import {
        OVNI_BUBBLE_SECONDS,
        OVNI_MAX_LIVES,
        createOvniState,
        stepOvni,
        type OvniState,
} from '@/engines/ovni/ovniEngine';
import {
        clearOvniSave,
        clearOvniSaveSync,
        readOvniSave,
        readOvniSaveSync,
        writeOvniSave,
        writeOvniSaveSync,
} from './ovniSave';
import {
        isResumableOvni,
        normalizeOvniSave,
        normalizeOvniState,
        pickNewestSave,
} from './ovniSaveTypes';

/** Estado no meio do voo, como a tela grava: é o ponto de partida dos testes. */
function emVoo(overrides: Partial<OvniState> = {}): OvniState {
        return {
                ...createOvniState(2),
                status: 'running',
                y: 0.42,
                vy: 0.05,
                thrust: true,
                distance: 12.5,
                obstacles: [{ id: 3, kind: 'coluna', x: 1.1, width: 0.15, gapCenter: 0.5, gapSize: 0.34, passed: false }],
                nextId: 4,
                spawnIn: 0.4,
                passed: 5,
                score: 50,
                ...overrides,
        };
}

describe('normalizeOvniState', () => {
        it('aceita a partida em voo e volta pausada, sem empuxo ligado', () => {
                const state = normalizeOvniState(emVoo());

                expect(state).not.toBeNull();
                expect(state?.status).toBe('paused');
                expect(state?.thrust).toBe(false);
                expect(state?.phaseIndex).toBe(2);
                expect(state?.score).toBe(50);
                expect(state?.passed).toBe(5);
                expect(state?.obstacles).toHaveLength(1);
        });

        it('recusa partida encerrada: o resultado já saiu', () => {
                expect(normalizeOvniState(emVoo({ status: 'over', result: 'crash' }))).toBeNull();
                expect(normalizeOvniState(emVoo({ status: 'over', result: 'clear' }))).toBeNull();
                expect(normalizeOvniState(emVoo({ result: 'crash' }))).toBeNull();
        });

        it('recusa fase fora do intervalo e contadores inválidos', () => {
                expect(normalizeOvniState(emVoo({ phaseIndex: 10 }))).toBeNull();
                expect(normalizeOvniState(emVoo({ phaseIndex: -1 }))).toBeNull();
                expect(normalizeOvniState({ ...emVoo(), score: 'muitos' })).toBeNull();
                expect(normalizeOvniState({ ...emVoo(), passed: Number.NaN })).toBeNull();
        });

        it('devolve nulo para dado que nem parece um estado', () => {
                expect(normalizeOvniState(null)).toBeNull();
                expect(normalizeOvniState('ovni')).toBeNull();
                expect(normalizeOvniState([])).toBeNull();
        });

        it('guarda as vidas, as argolas e a bolha em andamento', () => {
                const state = normalizeOvniState(
                        emVoo({
                                lives: 2,
                                rings: 9,
                                bubbleSeconds: 3.5,
                                invulnSeconds: 1,
                                starSpawned: true,
                                collectibles: [{ id: 7, kind: 'ring', x: 0.8, y: 0.4 }],
                        }),
                );

                expect(state?.lives).toBe(2);
                expect(state?.rings).toBe(9);
                expect(state?.bubbleSeconds).toBe(3.5);
                // A invulnerabilidade não viaja: quem abre a tela já está a salvo.
                expect(state?.invulnSeconds).toBe(0);
                expect(state?.starSpawned).toBe(true);
                expect(state?.collectibles).toHaveLength(1);
                expect(state?.collectibles[0].kind).toBe('ring');
        });

        it('joga fora bônus estragado e limita vidas e bolha', () => {
                const state = normalizeOvniState({
                        ...emVoo({ lives: 99, bubbleSeconds: 30 }),
                        collectibles: [
                                { id: 1, kind: 'star', x: 0.7, y: 0.3 },
                                { id: 2, kind: 'moeda', x: 0.7, y: 0.3 },
                                { kind: 'ring', x: 0.7, y: 0.3 },
                                'argola',
                        ],
                });

                expect(state?.lives).toBe(OVNI_MAX_LIVES);
                expect(state?.bubbleSeconds).toBe(OVNI_BUBBLE_SECONDS);
                expect(state?.collectibles).toHaveLength(1);
                expect(state?.collectibles[0].kind).toBe('star');
        });

        it('save sem a escolha volta com os bônus ligados', () => {
                const state = normalizeOvniState(emVoo({ lives: 1, rings: 3 }));

                expect(state?.bonuses).toBe(true);
                expect(state?.lives).toBe(1);
                expect(state?.rings).toBe(3);
        });

        it('voo limpo guardado volta sem bônus no campo nem nos contadores', () => {
                const state = normalizeOvniState({
                        ...emVoo({ lives: 2, rings: 9, bubbleSeconds: 3, starSpawned: true }),
                        bonuses: false,
                        collectibles: [{ id: 7, kind: 'star', x: 0.8, y: 0.4 }],
                });

                expect(state?.bonuses).toBe(false);
                expect(state?.lives).toBe(0);
                expect(state?.rings).toBe(0);
                expect(state?.bubbleSeconds).toBe(0);
                expect(state?.collectibles).toEqual([]);
        });

        it('save anterior às colunas volta com o obstáculo como coluna', () => {
                const state = normalizeOvniState({
                        ...emVoo({ obstacles: [] }),
                        obstacles: [{ id: 4, x: 0.9, width: 0.15, gapCenter: 0.5, gapSize: 0.34, passed: true }],
                });

                expect(state?.obstacles).toHaveLength(1);
                expect(state?.obstacles[0].kind).toBe('coluna');
                expect(state?.obstacles[0].id).toBe(4);
        });

        it('joga fora obstáculo de tipo que o jogo não desenha', () => {
                const state = normalizeOvniState({
                        ...emVoo({ obstacles: [] }),
                        obstacles: [
                                { id: 5, kind: 'asteroide', x: 0.9, width: 0.1, gapCenter: 0.5, gapSize: 0.3, passed: false },
                                { id: 6, kind: 'coluna', x: 0.7, width: 0.15, gapCenter: 0.5, gapSize: 0.3, passed: false },
                        ],
                });

                expect(state?.obstacles).toHaveLength(1);
                expect(state?.obstacles[0].id).toBe(6);
        });

        it('joga fora obstáculo estragado e segura a posição nos limites', () => {
                const state = normalizeOvniState({
                        ...emVoo({ y: 7, vy: -9 }),
                        obstacles: [
                                { id: 1, x: 0.9, width: 0.15, gapCenter: 0.4, gapSize: 0.3, passed: true },
                                { id: 2, x: 0.9, width: 0, gapCenter: 0.4, gapSize: 0.3, passed: false },
                                { id: 3, x: 0.9 },
                                'coluna solta',
                        ],
                });

                expect(state?.y).toBe(1);
                expect(state?.vy).toBe(-1);
                expect(state?.obstacles).toHaveLength(1);
                expect(state?.obstacles[0].id).toBe(1);
                expect(state?.obstacles[0].passed).toBe(true);
        });
});

describe('normalizeOvniSave', () => {
        it('guarda estado, nave e data do save', () => {
                const save = normalizeOvniSave({ state: emVoo(), shipId: 'neon', at: 1_700 });

                expect(save).toEqual({ state: expect.objectContaining({ score: 50 }), shipId: 'neon', at: 1_700 });
        });

        it('devolve nulo sem estado válido', () => {
                expect(normalizeOvniSave(null)).toBeNull();
                expect(normalizeOvniSave({ shipId: 'neon', at: 1 })).toBeNull();
                expect(normalizeOvniSave({ state: emVoo({ status: 'over' }), shipId: 'neon', at: 1 })).toBeNull();
        });
});

describe('isResumableOvni', () => {
        it('só vale retomar o que decolou e não terminou', () => {
                expect(isResumableOvni(createOvniState())).toBe(false);
                expect(isResumableOvni(emVoo())).toBe(true);
                expect(isResumableOvni(emVoo({ status: 'paused', distance: 0 }))).toBe(true);
                expect(isResumableOvni(emVoo({ distance: 0, passed: 0, score: 0 }))).toBe(false);
        });

        it('partida encerrada não se retoma', () => {
                expect(isResumableOvni(emVoo({ status: 'over', result: 'crash' }))).toBe(false);
                expect(isResumableOvni(emVoo({ status: 'over', result: 'clear' }))).toBe(false);
        });

        it('o estado do motor passa pela gravação depois de alguns quadros', () => {
                let state = createOvniState();
                state = { ...state, status: 'running' };
                for (let frame = 0; frame < 5; frame += 1) state = stepOvni(state, 0.033, () => 0.5);

                expect(isResumableOvni(state)).toBe(true);
                expect(normalizeOvniState(state)).toMatchObject({ status: 'paused', thrust: false });
        });
});

describe('pickNewestSave', () => {
        const antigo = { state: emVoo({ score: 10 }), shipId: 'prata', at: 1_000 };
        const novo = { state: emVoo({ score: 90 }), shipId: 'neon', at: 2_000 };

        it('vale o save mais recente dos dois arquivos', () => {
                expect(pickNewestSave(antigo, novo)?.at).toBe(2_000);
                expect(pickNewestSave(novo, antigo)?.at).toBe(2_000);
        });

        it('com um lado só, é ele que vale', () => {
                expect(pickNewestSave(antigo, null)?.at).toBe(1_000);
                expect(pickNewestSave(null, novo)?.at).toBe(2_000);
                expect(pickNewestSave(null, null)).toBeNull();
        });

        it('empate fica com o principal', () => {
                expect(pickNewestSave(novo, { ...novo, shipId: 'prata' })?.shipId).toBe('neon');
        });
});

describe('partida do Ovni no navegador', () => {
        const store = new Map<string, string>();

        beforeAll(() => {
                (globalThis as { localStorage?: unknown }).localStorage = {
                        getItem: (key: string) => store.get(key) ?? null,
                        setItem: (key: string, value: string) => {
                                store.set(key, value);
                        },
                        removeItem: (key: string) => {
                                store.delete(key);
                        },
                };
        });

        beforeEach(() => store.clear());

        it('grava, lê de volta e apaga', async () => {
                await writeOvniSave({ state: emVoo(), shipId: 'neon', at: 1_700 });

                const save = await readOvniSave();
                expect(save?.shipId).toBe('neon');
                expect(save?.state.score).toBe(50);
                expect(save?.state.status).toBe('paused');

                await clearOvniSave();
                expect(await readOvniSave()).toBeNull();
        });

        it('não grava partida que não vale retomar', async () => {
                await writeOvniSave({ state: createOvniState(), shipId: 'prata', at: 1 });
                expect(store.size).toBe(0);

                await writeOvniSave({ state: emVoo({ status: 'over', result: 'crash' }), shipId: 'prata', at: 1 });
                expect(store.size).toBe(0);
        });

        it('a cópia de segurança segura a partida quando a última gravação estraga', () => {
                writeOvniSaveSync({ state: emVoo({ score: 10 }), shipId: 'prata', at: 1_000 });
                writeOvniSaveSync({ state: emVoo({ score: 90 }), shipId: 'neon', at: 2_000 });
                expect(readOvniSaveSync()?.state.score).toBe(90);

                // Gravação interrompida no meio: o principal fica truncado.
                store.set('competitiverso:ovni', '{"state":{"phaseIn');
                expect(readOvniSaveSync()?.state.score).toBe(10);
                expect(readOvniSaveSync()?.shipId).toBe('prata');
        });

        it('apagar a partida leva a cópia de segurança junto', () => {
                writeOvniSaveSync({ state: emVoo({ score: 10 }), shipId: 'prata', at: 1_000 });
                writeOvniSaveSync({ state: emVoo({ score: 90 }), shipId: 'neon', at: 2_000 });
                expect(store.size).toBe(2);

                clearOvniSaveSync();
                expect(store.size).toBe(0);
                expect(readOvniSaveSync()).toBeNull();
        });

        it('lê como vazio o arquivo corrompido', async () => {
                store.set('competitiverso:ovni', '{isso não é json');
                expect(await readOvniSave()).toBeNull();

                store.set('competitiverso:ovni', JSON.stringify({ state: { fase: 1 } }));
                expect(await readOvniSave()).toBeNull();
        });
});
