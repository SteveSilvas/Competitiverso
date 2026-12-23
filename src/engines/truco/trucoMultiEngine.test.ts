import { TrucoCard, TrucoRank, TrucoSuit } from './trucoEngine';
import {
        TRUCO_SEATS,
        TrucoSeatId,
        TrucoMultiState,
        callTrucoMulti,
        createTrucoMultiState,
        nextTrucoSeat,
        playTrucoCard,
        respondTrucoMulti,
        startNextTrucoHand,
        trucoSeatsForTeam,
        trucoTeamForSeat,
} from './trucoMultiEngine';

const card = (rank: TrucoRank, suit: TrucoSuit): TrucoCard => ({ id: `${rank}-${suit}`, rank, suit });

/** Mesa de dupla (T0+T2 contra T1+T3) com cartas escolhidas. */
function table(overrides: Partial<TrucoMultiState> = {}): TrucoMultiState {
        return {
                seats: ['T0', 'T1', 'T2', 'T3'],
                hands: {
                        T0: [card(3, 'OUROS'), card(5, 'OUROS')],
                        T1: [card(5, 'COPAS'), card(6, 'COPAS')],
                        T2: [card(3, 'ESPADAS'), card(6, 'OUROS')],
                        T3: [card(7, 'PAUS'), card(5, 'PAUS')],
                },
                table: { T0: null, T1: null, T2: null, T3: null },
                teamTricks: { A: 0, B: 0 },
                turn: 'T0',
                starter: 'T0',
                trickStarter: 'T0',
                stake: 1,
                pendingTruco: null,
                scores: { A: 0, B: 0 },
                handWinner: null,
                handWinnerSeat: null,
                matchWinner: null,
                lastAction: '',
                lastActor: null,
                ...overrides,
        };
}

describe('trucoMultiEngine', () => {
        describe('createTrucoMultiState', () => {
                it('distribui três cartas por assento em dupla', () => {
                        const state = createTrucoMultiState(4);

                        expect(state.seats).toEqual(TRUCO_SEATS);
                        for (const seat of TRUCO_SEATS) expect(state.hands[seat]).toHaveLength(3);
                        expect(state.turn).toBe('T0');
                        expect(state.scores).toEqual({ A: 0, B: 0 });
                });

                it('com dois jogadores a mesa fica em dois assentos', () => {
                        const state = createTrucoMultiState(2);

                        expect(state.seats).toEqual(['T0', 'T1']);
                        expect(state.hands.T0).toHaveLength(3);
                        expect(state.hands.T2).toEqual([]);
                });
        });

        describe('duplas e ordem', () => {
                it('alterna as duplas pelo assento', () => {
                        expect(trucoTeamForSeat('T0', TRUCO_SEATS)).toBe('A');
                        expect(trucoTeamForSeat('T1', TRUCO_SEATS)).toBe('B');
                        expect(trucoTeamForSeat('T2', TRUCO_SEATS)).toBe('A');
                        expect(trucoTeamForSeat('T3', TRUCO_SEATS)).toBe('B');
                        expect(trucoTeamForSeat('T9' as TrucoSeatId, TRUCO_SEATS)).toBeNull();
                });

                it('lista os assentos de cada dupla', () => {
                        const state = createTrucoMultiState(4);

                        expect(trucoSeatsForTeam(state, 'A')).toEqual(['T0', 'T2']);
                        expect(trucoSeatsForTeam(state, 'B')).toEqual(['T1', 'T3']);
                });

                it('passa a vez e volta ao primeiro assento', () => {
                        const state = createTrucoMultiState(4);

                        expect(nextTrucoSeat(state, 'T0')).toBe('T1');
                        expect(nextTrucoSeat(state, 'T3')).toBe('T0');
                });
        });

        describe('playTrucoCard', () => {
                it('põe a carta na mesa e passa para o próximo assento', () => {
                        const state = playTrucoCard(table(), 'T0', '3-OUROS');

                        expect(state.table.T0).toEqual(card(3, 'OUROS'));
                        expect(state.hands.T0).toHaveLength(1);
                        expect(state.turn).toBe('T1');
                        expect(state.lastAction).toBe('jogou 3♦.');
                });

                it('resolve a vaza quando todos jogaram e conta para a dupla', () => {
                        const played = playTrucoCard(
                                playTrucoCard(playTrucoCard(playTrucoCard(table(), 'T0', '3-OUROS'), 'T1', '5-COPAS'), 'T2', '6-OUROS'),
                                'T3',
                                '7-PAUS'
                        );

                        expect(played.teamTricks).toEqual({ A: 1, B: 0 });
                        expect(played.table).toEqual({ T0: null, T1: null, T2: null, T3: null });
                        expect(played.turn).toBe('T0');
                        expect(played.lastActor).toBe('T0');
                });

                it('duas vazas da mesma dupla fecham a mão e somam o valor', () => {
                        const state = table({
                                teamTricks: { A: 1, B: 0 },
                                hands: {
                                        T0: [card(5, 'OUROS')],
                                        T1: [card(5, 'COPAS')],
                                        T2: [card(4, 'OUROS')],
                                        T3: [card(7, 'PAUS')],
                                },
                                stake: 3,
                        });
                        const played = playTrucoCard(
                                playTrucoCard(playTrucoCard(playTrucoCard(state, 'T0', '5-OUROS'), 'T1', '5-COPAS'), 'T2', '4-OUROS'),
                                'T3',
                                '7-PAUS'
                        );

                        expect(played.handWinner).toBe('A');
                        expect(played.handWinnerSeat).toBe('T2');
                        expect(played.scores.A).toBe(3);
                });

                it('vaza empatada não pontua e volta para quem abriu', () => {
                        const state = table({
                                hands: {
                                        T0: [card(3, 'OUROS'), card(5, 'OUROS')],
                                        T1: [card(3, 'COPAS'), card(6, 'COPAS')],
                                        T2: [card(3, 'ESPADAS'), card(6, 'OUROS')],
                                        T3: [card(7, 'PAUS'), card(5, 'PAUS')],
                                },
                        });
                        const played = playTrucoCard(
                                playTrucoCard(playTrucoCard(playTrucoCard(state, 'T0', '3-OUROS'), 'T1', '3-COPAS'), 'T2', '3-ESPADAS'),
                                'T3',
                                '5-PAUS'
                        );

                        expect(played.teamTricks).toEqual({ A: 0, B: 0 });
                        expect(played.turn).toBe('T0');
                        expect(played.lastAction).toContain('empatada');
                });

                it('recusa fora da vez, carta ausente e truco pendente', () => {
                        const base = table();
                        const pending = table({ pendingTruco: { caller: 'T1', value: 3 } });

                        expect(playTrucoCard(base, 'T1', '5-COPAS')).toBe(base);
                        expect(playTrucoCard(base, 'T0', '9-PAUS')).toBe(base);
                        expect(playTrucoCard(pending, 'T0', '3-OUROS')).toBe(pending);
                });
        });

        describe('truco', () => {
                it('pede truco e passa a decisão para o adversário', () => {
                        const state = callTrucoMulti(table(), 'T0');

                        expect(state.pendingTruco).toEqual({ caller: 'T0', value: 3 });
                        expect(state.turn).toBe('T1');
                        expect(state.lastAction).toBe('pediu truco! Vale 3.');
                });

                it('aceitar sobe o valor e devolve a vez a quem pediu', () => {
                        const state = respondTrucoMulti(callTrucoMulti(table(), 'T0'), 'T1', true);

                        expect(state.stake).toBe(3);
                        expect(state.pendingTruco).toBeNull();
                        expect(state.turn).toBe('T0');
                });

                it('correr entrega a mão à dupla que pediu', () => {
                        const state = respondTrucoMulti(callTrucoMulti(table({ stake: 3 }), 'T0'), 'T1', false);

                        expect(state.pendingTruco).toBeNull();
                        expect(state.scores.A).toBe(3);
                        expect(state.lastAction).toContain('correu');
                });

                it('nenhum parceiro responde pelo time nem pede fora da vez', () => {
                        const asked = callTrucoMulti(table(), 'T0');
                        const someoneElsesTurn = table({ turn: 'T1' });

                        expect(respondTrucoMulti(asked, 'T2', true)).toBe(asked);
                        expect(callTrucoMulti(someoneElsesTurn, 'T0')).toBe(someoneElsesTurn);
                });

                it('não pede truco no valor máximo', () => {
                        const maxed = table({ stake: 12 });

                        expect(callTrucoMulti(maxed, 'T0')).toBe(maxed);
                });
        });

        describe('startNextTrucoHand', () => {
                it('distribui cartas novas mantendo o placar', () => {
                        const next = startNextTrucoHand({
                                ...table(),
                                scores: { A: 6, B: 3 },
                                handWinner: 'A',
                                handWinnerSeat: 'T2',
                        });

                        expect(next.scores).toEqual({ A: 6, B: 3 });
                        expect(next.hands.T0).toHaveLength(3);
                        expect(next.stake).toBe(1);
                        expect(next.handWinner).toBeNull();
                        expect(next.turn).toBe('T2');
                });
        });
});
