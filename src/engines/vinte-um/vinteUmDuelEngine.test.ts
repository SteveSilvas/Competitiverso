import { VINTE_UM_MATCH_POINTS, VinteUmCard } from './vinteUmEngine';
import { DuelSeat, DuelState, canHit, createDuelState, hit, otherSeat, stand, startNextRound, total } from './vinteUmDuelEngine';

const card = (rank: string, suit: VinteUmCard['suit'] = 'COPAS'): VinteUmCard => ({
        id: `${rank}-${suit}`,
        rank,
        suit,
});

/** Mesa controlada; o próximo a comprar é o primeiro item do monte. */
function table(overrides: Partial<DuelState> = {}): DuelState {
        return {
                deck: [],
                dealerHand: [],
                hands: { HOST: [], GUEST: [] },
                status: { HOST: 'PLAYING', GUEST: 'PLAYING' },
                turn: 'HOST',
                scores: { HOST: 0, GUEST: 0 },
                roundResults: { HOST: null, GUEST: null },
                round: 1,
                phase: 'PLAYERS',
                matchWinner: null,
                lastAction: '',
                ...overrides,
        };
}

describe('vinteUmDuelEngine', () => {
        describe('createDuelState', () => {
                it('dá duas cartas para cada jogador e duas para a banca', () => {
                        const state = createDuelState();

                        expect(state.hands.HOST).toHaveLength(2);
                        expect(state.hands.GUEST).toHaveLength(2);
                        expect(state.dealerHand).toHaveLength(2);
                        expect(state.deck).toHaveLength(46);
                        expect(state.turn).toBe('HOST');
                        expect(state.phase).toBe('PLAYERS');
                });
        });

        describe('otherSeat e total', () => {
                it('troca o assento', () => {
                        const seats: DuelSeat[] = ['HOST', 'GUEST'];

                        expect(seats.map(otherSeat)).toEqual(['GUEST', 'HOST']);
                });

                it('soma a mão com o ás flexível', () => {
                        expect(total([card('A'), card('K')])).toBe(21);
                        expect(total([card('A'), card('A'), card('9')])).toBe(21);
                });
        });

        describe('canHit', () => {
                it('só deixa pedir carta na própria vez e jogando', () => {
                        const state = table();

                        expect(canHit(state, 'HOST')).toBe(true);
                        expect(canHit(state, 'GUEST')).toBe(false);
                        expect(canHit(table({ status: { HOST: 'STOOD', GUEST: 'PLAYING' } }), 'HOST')).toBe(false);
                        expect(canHit(table({ phase: 'ROUND_END' }), 'HOST')).toBe(false);
                });
        });

        describe('hit', () => {
                it('compra e mantém a vez enquanto a mão segue viva', () => {
                        const state = table({
                                hands: { HOST: [card('10'), card('5')], GUEST: [card('9'), card('9')] },
                                deck: [card('2')],
                        });
                        const next = hit(state, 'HOST');

                        expect(total(next.hands.HOST)).toBe(17);
                        expect(next.status.HOST).toBe('PLAYING');
                        expect(next.turn).toBe('HOST');
                        expect(next.deck).toHaveLength(0);
                });

                it('estourou: o assento sai da rodada e a vez passa', () => {
                        const state = table({
                                hands: { HOST: [card('10'), card('5')], GUEST: [card('9'), card('9')] },
                                deck: [card('K')],
                        });
                        const next = hit(state, 'HOST');

                        expect(next.status.HOST).toBe('BUSTED');
                        expect(next.turn).toBe('GUEST');
                        expect(next.phase).toBe('PLAYERS');
                        expect(next.lastAction).toContain('Estourou');
                });

                it('fechando 21 o assento para automaticamente', () => {
                        const state = table({
                                hands: { HOST: [card('10'), card('5')], GUEST: [card('9'), card('9')] },
                                deck: [card('6')],
                        });
                        const next = hit(state, 'HOST');

                        expect(next.status.HOST).toBe('STOOD');
                        expect(next.turn).toBe('GUEST');
                });

                it('recusa compra fora da vez ou com o monte vazio', () => {
                        const outOfTurn = table({ hands: { HOST: [card('10')], GUEST: [card('10')] }, deck: [card('2')] });
                        const emptyDeck = table({ hands: { HOST: [card('10')], GUEST: [card('10')] } });

                        expect(hit(outOfTurn, 'GUEST')).toBe(outOfTurn);
                        expect(hit(emptyDeck, 'HOST')).toBe(emptyDeck);
                });
        });

        describe('stand', () => {
                it('fecha a rodada quando os dois param e a banca passa de 21', () => {
                        const state = table({
                                hands: { HOST: [card('10'), card('8')], GUEST: [card('10'), card('7')] },
                                dealerHand: [card('10'), card('5')],
                                deck: [card('K')],
                        });
                        const afterHost = stand(state, 'HOST');

                        expect(afterHost.status.HOST).toBe('STOOD');
                        expect(afterHost.turn).toBe('GUEST');
                        expect(afterHost.phase).toBe('PLAYERS');

                        const closed = stand(afterHost, 'GUEST');

                        expect(closed.phase).toBe('ROUND_END');
                        expect(closed.roundResults).toEqual({ HOST: 'WIN', GUEST: 'WIN' });
                        expect(closed.scores).toEqual({ HOST: 1, GUEST: 1 });
                        expect(total(closed.dealerHand)).toBeGreaterThan(21);
                });

                it('compara cada mão com a banca parada em 17', () => {
                        const state = table({
                                hands: { HOST: [card('10'), card('9')], GUEST: [card('10'), card('2')] },
                                dealerHand: [card('10'), card('7')],
                                status: { HOST: 'STOOD', GUEST: 'PLAYING' },
                                turn: 'GUEST',
                        });
                        const closed = stand(state, 'GUEST');

                        expect(closed.roundResults).toEqual({ HOST: 'WIN', GUEST: 'LOSS' });
                        expect(closed.scores).toEqual({ HOST: 1, GUEST: 0 });
                });

                it('empata com a mesma pontuação da banca', () => {
                        const state = table({
                                hands: { HOST: [card('10'), card('7')], GUEST: [card('9'), card('8')] },
                                dealerHand: [card('10'), card('7')],
                                status: { HOST: 'STOOD', GUEST: 'PLAYING' },
                                turn: 'GUEST',
                        });
                        const closed = stand(state, 'GUEST');

                        expect(closed.roundResults).toEqual({ HOST: 'PUSH', GUEST: 'PUSH' });
                });

                it('quem estourou perde mesmo com a banca estourando', () => {
                        const state = table({
                                hands: { HOST: [card('10'), card('5'), card('K')], GUEST: [card('2'), card('3')] },
                                dealerHand: [card('10'), card('5')],
                                deck: [card('K')],
                                status: { HOST: 'BUSTED', GUEST: 'PLAYING' },
                                turn: 'GUEST',
                        });
                        const closed = stand(state, 'GUEST');

                        expect(closed.roundResults).toEqual({ HOST: 'LOSS', GUEST: 'WIN' });
                });

                it('fecha a partida em 5 pontos', () => {
                        const state = table({
                                hands: { HOST: [card('10'), card('9')], GUEST: [card('10'), card('2')] },
                                dealerHand: [card('10'), card('7')],
                                scores: { HOST: VINTE_UM_MATCH_POINTS - 1, GUEST: 0 },
                                status: { HOST: 'STOOD', GUEST: 'PLAYING' },
                                turn: 'GUEST',
                        });
                        const closed = stand(state, 'GUEST');

                        expect(closed.matchWinner).toBe('HOST');
                        expect(closed.phase).toBe('MATCH_END');
                });
        });

        describe('startNextRound', () => {
                it('distribui cartas novas mantendo o placar', () => {
                        const state = table({
                                phase: 'ROUND_END',
                                round: 2,
                                scores: { HOST: 2, GUEST: 1 },
                                hands: { HOST: [card('2')], GUEST: [card('3')] },
                        });
                        const next = startNextRound(state)!;

                        expect(next.round).toBe(3);
                        expect(next.scores).toEqual({ HOST: 2, GUEST: 1 });
                        expect(next.hands.HOST).toHaveLength(2);
                        expect(next.dealerHand).toHaveLength(2);
                        expect(next.status).toEqual({ HOST: 'PLAYING', GUEST: 'PLAYING' });
                        expect(next.roundResults).toEqual({ HOST: null, GUEST: null });
                });

                it('devolve null fora do fim de rodada', () => {
                        expect(startNextRound(table())).toBeNull();
                });
        });
});
