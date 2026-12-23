import {
        BASE_YARD_COORDS,
        HOME_STRETCH_COORDS,
        LudoColor,
        LudoState,
        MAIN_TRACK_COORDS,
        SAFE_GLOBAL_INDICES,
        chooseBotPawn,
        createInitialLudoState,
        getGlobalTrackIndex,
        getMovablePawns,
        getPawnGridCoord,
        movePawn,
        rollDice,
} from './ludoEngine';

/** Estado com peões escolhidos a dedo; `pawns` recebe só as cores informadas. */
function stateWith(
        setup: Partial<Record<LudoColor, number[]>>,
        overrides: Partial<LudoState> = {}
): LudoState {
        const base = createInitialLudoState(4);
        const pawns = {
                CORAL: base.pawns.CORAL.map((pawn) => ({ ...pawn })),
                MINT: base.pawns.MINT.map((pawn) => ({ ...pawn })),
                SKY: base.pawns.SKY.map((pawn) => ({ ...pawn })),
                LAVENDER: base.pawns.LAVENDER.map((pawn) => ({ ...pawn })),
        };

        for (const color of Object.keys(pawns) as LudoColor[]) {
                const steps = setup[color] ?? [-1, -1, -1, -1];
                steps.forEach((value, index) => {
                        pawns[color][index].steps = value;
                });
        }

        return { ...base, pawns, ...overrides };
}

const rolled = (diceValue: number, turnIndex = 0) => ({ diceValue, hasRolled: true, currentTurnIndex: turnIndex });

describe('ludoEngine', () => {
        describe('createInitialLudoState', () => {
                it('começa com todos os peões na base', () => {
                        const state = createInitialLudoState(4);

                        expect(state.turnOrder).toEqual(['CORAL', 'MINT', 'SKY', 'LAVENDER']);
                        for (const color of state.turnOrder) {
                                expect(state.pawns[color].map((pawn) => pawn.steps)).toEqual([-1, -1, -1, -1]);
                        }
                        expect(state.currentTurnIndex).toBe(0);
                        expect(state.diceValue).toBeNull();
                        expect(state.hasRolled).toBe(false);
                        expect(state.winner).toBeNull();
                });

                it('no 1x1 só entram Coral e Celeste', () => {
                        expect(createInitialLudoState(2).turnOrder).toEqual(['CORAL', 'SKY']);
                });
        });

        describe('getPawnGridCoord e getGlobalTrackIndex', () => {
                it('usa o pátio da base enquanto o peão não saiu', () => {
                        const pawn = { id: 2, color: 'CORAL' as const, steps: -1 };

                        expect(getPawnGridCoord(pawn)).toEqual(BASE_YARD_COORDS.CORAL[2]);
                        expect(getGlobalTrackIndex(pawn)).toBeNull();
                });

                it('anda no circuito externo com o deslocamento da cor', () => {
                        const coral = { id: 0, color: 'CORAL' as const, steps: 3 };
                        const sky = { id: 0, color: 'SKY' as const, steps: 3 };

                        expect(getGlobalTrackIndex(coral)).toBe(3);
                        expect(getGlobalTrackIndex(sky)).toBe(29);
                        expect(getPawnGridCoord(coral)).toEqual(MAIN_TRACK_COORDS[3]);
                });

                it('entra no corredor final e depois no centro', () => {
                        expect(getPawnGridCoord({ id: 0, color: 'CORAL', steps: 51 })).toEqual(HOME_STRETCH_COORDS.CORAL[0]);
                        expect(getPawnGridCoord({ id: 0, color: 'CORAL', steps: 55 })).toEqual(HOME_STRETCH_COORDS.CORAL[4]);
                        expect(getPawnGridCoord({ id: 0, color: 'CORAL', steps: 56 })).toEqual(HOME_STRETCH_COORDS.CORAL[5]);
                        expect(getGlobalTrackIndex({ id: 0, color: 'CORAL', steps: 51 })).toBeNull();
                });
        });

        describe('getMovablePawns', () => {
                it('só libera o peão da base com 6', () => {
                        const state = stateWith({ CORAL: [-1, 0, 10, 54] }, rolled(5));
                        const withSix = stateWith({ CORAL: [-1, 0, 10, 54] }, rolled(6));

                        expect(getMovablePawns(state).map((pawn) => pawn.id)).toEqual([1, 2]);
                        expect(getMovablePawns(withSix).map((pawn) => pawn.id)).toEqual([0, 1, 2]);
                });

                it('não deixa passar do centro nem move peão que já chegou', () => {
                        const state = stateWith({ CORAL: [54, 55, 56, 0] }, rolled(5));

                        expect(getMovablePawns(state).map((pawn) => pawn.id)).toEqual([3]);
                });

                it('exige dado rolado', () => {
                        const state = stateWith({ CORAL: [0, 0, 0, 0] }, { diceValue: 3, hasRolled: false });

                        expect(getMovablePawns(state)).toEqual([]);
                });
        });

        describe('rollDice', () => {
                it('guarda o valor forçado e deixa o peão da base jogável com 6', () => {
                        const state = rollDice(createInitialLudoState(4), 6);

                        expect(state.diceValue).toBe(6);
                        expect(state.hasRolled).toBe(true);
                        expect(state.consecutiveSixes).toBe(1);
                        expect(getMovablePawns(state)).toHaveLength(4);
                });

                it('passa a vez quando o valor não move ninguém', () => {
                        const state = rollDice(stateWith({ CORAL: [-1, -1, -1, -1] }), 3);

                        expect(state.hasRolled).toBe(false);
                        expect(state.diceValue).toBeNull();
                        expect(state.currentTurnIndex).toBe(1);
                        expect(state.lastAction).toContain('não tem jogadas');
                });

                it('perde a vez com três 6 seguidos', () => {
                        const state = rollDice({ ...createInitialLudoState(4), consecutiveSixes: 2 }, 6);

                        expect(state.currentTurnIndex).toBe(1);
                        expect(state.consecutiveSixes).toBe(0);
                        expect(state.lastAction).toContain('três 6');
                });

                it('recusa rolar de novo antes de mover', () => {
                        const state = stateWith({ CORAL: [0, 0, 0, 0] }, rolled(4));

                        expect(rollDice(state, 2)).toBe(state);
                });
        });

        describe('movePawn', () => {
                it('tira o peão da base com 6 e mantém a vez', () => {
                        const state = stateWith({ CORAL: [-1, 0, 0, 0] }, rolled(6));
                        const next = movePawn(state, 0);

                        expect(next.pawns.CORAL[0].steps).toBe(0);
                        expect(next.currentTurnIndex).toBe(0);
                        expect(next.hasRolled).toBe(false);
                        expect(next.lastAction).toContain('joga novamente');
                });

                it('avança o peão e passa a vez', () => {
                        const state = stateWith({ CORAL: [5, -1, -1, -1] }, rolled(3));
                        const next = movePawn(state, 0);

                        expect(next.pawns.CORAL[0].steps).toBe(8);
                        expect(next.currentTurnIndex).toBe(1);
                        expect(next.hasRolled).toBe(false);
                });

                it('manda o peão adversário de volta para a base fora das casas seguras', () => {
                        const state = stateWith({ CORAL: [1, -1, -1, -1], SKY: [30, -1, -1, -1] }, rolled(3));
                        const next = movePawn(state, 0);

                        expect(SAFE_GLOBAL_INDICES).not.toContain(4);
                        expect(next.pawns.SKY[0].steps).toBe(-1);
                        expect(next.currentTurnIndex).toBe(0);
                        expect(next.lastAction).toContain('capturou');
                });

                it('não captura em casa segura', () => {
                        const state = stateWith({ CORAL: [5, -1, -1, -1], SKY: [34, -1, -1, -1] }, rolled(3));
                        const next = movePawn(state, 0);

                        expect(next.pawns.SKY[0].steps).toBe(34);
                        expect(next.currentTurnIndex).toBe(1);
                });

                it('vence quando fecha os quatro peões no centro', () => {
                        const state = stateWith({ CORAL: [56, 56, 56, 52] }, rolled(4));
                        const next = movePawn(state, 3);

                        expect(next.pawns.CORAL[3].steps).toBe(56);
                        expect(next.winner).toBe('CORAL');
                        expect(next.lastAction).toContain('venceu');
                });

                it('recusa peão imóvel ou jogada sem dado', () => {
                        const state = stateWith({ CORAL: [54, -1, -1, -1] }, rolled(5));
                        const notRolled = stateWith({ CORAL: [0, 0, 0, 0] }, { diceValue: 3, hasRolled: false });

                        expect(movePawn(state, 0)).toBe(state);
                        expect(movePawn(notRolled, 0)).toBe(notRolled);
                });
        });

        describe('chooseBotPawn', () => {
                it('devolve -1 sem peão jogável e o único peão quando só um pode', () => {
                        expect(chooseBotPawn(stateWith({ CORAL: [54, 56, 56, 56] }, rolled(5)))).toBe(-1);

                        const single = stateWith({ CORAL: [54, -1, -1, -1] }, rolled(2));
                        expect(chooseBotPawn(single)).toBe(0);
                });

                it('prioriza a captura', () => {
                        const state = stateWith(
                                { CORAL: [1, 20, -1, -1], SKY: [30, -1, -1, -1] },
                                rolled(3)
                        );

                        expect(chooseBotPawn(state)).toBe(0);
                });

                it('prioriza sair da base antes de avançar o mais adiantado', () => {
                        const state = stateWith({ CORAL: [5, -1, -1, -1] }, rolled(6));

                        expect(chooseBotPawn(state)).toBe(1);
                });

                it('avança o peão mais adiantado quando não há nada melhor', () => {
                        const state = stateWith({ CORAL: [5, 10, -1, -1] }, rolled(2));

                        expect(chooseBotPawn(state)).toBe(1);
                });

                it('o bot easy às vezes deixa a captura passar', () => {
                        const state = stateWith(
                                { CORAL: [1, 20, -1, -1], SKY: [30, -1, -1, -1] },
                                rolled(3)
                        );

                        expect(chooseBotPawn(state, 'easy', () => 0.9)).not.toBe(0);
                        expect(chooseBotPawn(state, 'easy', () => 0.1)).toBe(0);
                });
        });
});
