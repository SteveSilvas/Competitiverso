import {
        TRUCO_CARDS_PER_HAND,
        TRUCO_MATCH_POINTS,
        TRUCO_STAKES,
        TrucoCard,
        TrucoState,
        TrucoRank,
        TrucoSuit,
        botAcceptsTruco,
        botWantsTruco,
        callTruco,
        cardLabel,
        cardStrength,
        chooseBotCard,
        createInitialTrucoState,
        createTrucoDeck,
        handStrength,
        isManilha,
        nextStake,
        playCard,
        respondTruco,
        startNextHand,
} from './trucoEngine';

const card = (rank: TrucoRank, suit: TrucoSuit): TrucoCard => ({ id: `${rank}-${suit}`, rank, suit });

function table(overrides: Partial<TrucoState> = {}): TrucoState {
        return {
                playerHand: [card(3, 'OUROS')],
                botHand: [card(5, 'OUROS')],
                tablePlayer: null,
                tableBot: null,
                playerTricks: 0,
                botTricks: 0,
                turn: 'PLAYER',
                starter: 'PLAYER',
                trickStarter: 'PLAYER',
                stake: 1,
                pendingTruco: null,
                playerScore: 0,
                botScore: 0,
                handWinner: null,
                matchWinner: null,
                lastAction: '',
                ...overrides,
        };
}

describe('trucoEngine', () => {
        describe('cartas', () => {
                it('monta o baralho de 40 cartas', () => {
                        const deck = createTrucoDeck();

                        expect(deck).toHaveLength(40);
                        expect(new Set(deck.map((item) => item.id)).size).toBe(40);
                        expect(deck.some((item) => (item.rank as number) === 8)).toBe(false);
                        expect(deck.some((item) => (item.rank as number) === 9)).toBe(false);
                });

                it('ordena as manilhas de paus para ouros', () => {
                        expect(cardStrength(card(4, 'PAUS'))).toBeGreaterThan(cardStrength(card(4, 'COPAS')));
                        expect(cardStrength(card(4, 'COPAS'))).toBeGreaterThan(cardStrength(card(4, 'ESPADAS')));
                        expect(cardStrength(card(4, 'ESPADAS'))).toBeGreaterThan(cardStrength(card(4, 'OUROS')));
                        expect(cardStrength(card(4, 'OUROS'))).toBeGreaterThan(cardStrength(card(3, 'PAUS')));
                });

                it('ordena as cartas comuns na regra do truco', () => {
                        const order = ([3, 2, 1, 12, 11, 10, 7, 6, 5] as TrucoRank[]).map((rank) =>
                                cardStrength(card(rank, 'OUROS'))
                        );

                        expect(order).toEqual([...order].sort((a, b) => b - a));
                });

                it('reconhece e nomeia a manilha', () => {
                        expect(isManilha(card(4, 'PAUS'))).toBe(true);
                        expect(isManilha(card(3, 'PAUS'))).toBe(false);
                        expect(cardLabel(card(1, 'COPAS'))).toBe('A♥');
                        expect(cardLabel(card(10, 'PAUS'))).toBe('Q♣');
                        expect(cardLabel(card(12, 'ESPADAS'))).toBe('K♠');
                        expect(cardLabel(card(4, 'OUROS'))).toBe('4♦');
                });
        });

        describe('createInitialTrucoState', () => {
                it('distribui três cartas e abre a mão valendo um ponto', () => {
                        const state = createInitialTrucoState();

                        expect(state.playerHand).toHaveLength(TRUCO_CARDS_PER_HAND);
                        expect(state.botHand).toHaveLength(TRUCO_CARDS_PER_HAND);
                        expect(state.turn).toBe('PLAYER');
                        expect(state.stake).toBe(1);
                        expect(state.playerScore).toBe(0);
                        expect(state.matchWinner).toBeNull();
                });
        });

        describe('nextStake', () => {
                it('sobe de um em um até doze e para', () => {
                        expect(TRUCO_STAKES).toEqual([1, 3, 6, 9, 12]);
                        expect(nextStake(1)).toBe(3);
                        expect(nextStake(3)).toBe(6);
                        expect(nextStake(9)).toBe(12);
                        expect(nextStake(12)).toBeNull();
                });
        });

        describe('playCard', () => {
                it('põe a carta na mesa e passa a vez', () => {
                        const state = playCard(table(), 'PLAYER', '3-OUROS');

                        expect(state.tablePlayer).toEqual(card(3, 'OUROS'));
                        expect(state.playerHand).toHaveLength(0);
                        expect(state.turn).toBe('BOT');
                        expect(state.lastAction).toContain('Você jogou');
                });

                it('resolve a vaza quando as duas cartas estão na mesa', () => {
                        const state = table({
                                playerHand: [card(3, 'OUROS'), card(5, 'COPAS')],
                                botHand: [card(5, 'OUROS'), card(6, 'COPAS')],
                        });
                        const afterPlayer = playCard(state, 'PLAYER', '3-OUROS');
                        const resolved = playCard(afterPlayer, 'BOT', '5-OUROS');

                        expect(resolved.playerTricks).toBe(1);
                        expect(resolved.botTricks).toBe(0);
                        expect(resolved.tablePlayer).toBeNull();
                        expect(resolved.tableBot).toBeNull();
                        expect(resolved.lastAction).toContain('Vaza sua');
                });

                it('manilha vence 3', () => {
                        const state = table({
                                playerHand: [card(3, 'COPAS')],
                                botHand: [card(4, 'OUROS')],
                        });
                        const resolved = playCard(playCard(state, 'PLAYER', '3-COPAS'), 'BOT', '4-OUROS');

                        expect(resolved.botTricks).toBe(1);
                });

                it('vaza empatada não pontua e mantém quem começou', () => {
                        const state = table({
                                playerHand: [card(3, 'OUROS')],
                                botHand: [card(3, 'COPAS')],
                        });
                        const resolved = playCard(playCard(state, 'PLAYER', '3-OUROS'), 'BOT', '3-COPAS');

                        expect(resolved.playerTricks).toBe(0);
                        expect(resolved.botTricks).toBe(0);
                        expect(resolved.turn).toBe('PLAYER');
                        expect(resolved.lastAction).toContain('empatada');
                });

                it('duas vazas fecham a mão e somam o valor apostado', () => {
                        const state = table({
                                playerTricks: 1,
                                playerHand: [card(3, 'OUROS')],
                                botHand: [card(5, 'COPAS')],
                                stake: 3,
                        });
                        const resolved = playCard(playCard(state, 'PLAYER', '3-OUROS'), 'BOT', '5-COPAS');

                        expect(resolved.handWinner).toBe('PLAYER');
                        expect(resolved.playerScore).toBe(3);
                        expect(resolved.botScore).toBe(0);
                });

                it('empata a mão quando as cartas acabam sem duas vazas', () => {
                        const state = table({
                                playerTricks: 1,
                                botTricks: 1,
                                playerHand: [card(3, 'OUROS')],
                                botHand: [card(3, 'COPAS')],
                        });
                        const resolved = playCard(playCard(state, 'PLAYER', '3-OUROS'), 'BOT', '3-COPAS');

                        expect(resolved.handWinner).toBe('DRAW');
                        expect(resolved.playerScore).toBe(0);
                        expect(resolved.botScore).toBe(0);
                });

                it('fecha a partida ao chegar em 12 pontos', () => {
                        const state = table({
                                playerTricks: 1,
                                playerScore: TRUCO_MATCH_POINTS - 1,
                                playerHand: [card(3, 'OUROS')],
                                botHand: [card(5, 'COPAS')],
                        });
                        const resolved = playCard(playCard(state, 'PLAYER', '3-OUROS'), 'BOT', '5-COPAS');

                        expect(resolved.matchWinner).toBe('PLAYER');
                });

                it('recusa carta fora da mão, fora da vez ou com truco pendente', () => {
                        const base = table();
                        const pending = table({ pendingTruco: { caller: 'BOT', value: 3 } });

                        expect(playCard(base, 'PLAYER', '9-OUROS')).toBe(base);
                        expect(playCard(base, 'BOT', '5-OUROS')).toBe(base);
                        expect(playCard(pending, 'PLAYER', '3-OUROS')).toBe(pending);
                });
        });

        describe('truco', () => {
                it('pede truco e passa a decisão para o adversário', () => {
                        const state = callTruco(table(), 'PLAYER');

                        expect(state.pendingTruco).toEqual({ caller: 'PLAYER', value: 3 });
                        expect(state.turn).toBe('BOT');
                        expect(state.lastAction).toContain('pediu truco');
                });

                it('aceitar sobe o valor da mão e devolve a vez', () => {
                        const state = respondTruco(callTruco(table(), 'PLAYER'), 'BOT', true);

                        expect(state.stake).toBe(3);
                        expect(state.pendingTruco).toBeNull();
                        expect(state.turn).toBe('PLAYER');
                });

                it('correr entrega a mão ao adversário pelo valor antigo', () => {
                        const state = respondTruco(callTruco(table({ stake: 3 }), 'PLAYER'), 'BOT', false);

                        expect(state.handWinner).toBe('PLAYER');
                        expect(state.playerScore).toBe(3);
                        expect(state.lastAction).toContain('correu');
                });

                it('não pede truco no valor máximo nem sem ser a vez', () => {
                        const maxed = table({ stake: 12 });
                        const wrongTurn = table({ turn: 'BOT' });

                        expect(callTruco(maxed, 'PLAYER')).toBe(maxed);
                        expect(callTruco(wrongTurn, 'PLAYER')).toBe(wrongTurn);
                });

                it('ninguém responde o próprio pedido', () => {
                        const state = callTruco(table(), 'PLAYER');

                        expect(respondTruco(state, 'PLAYER', true)).toBe(state);
                });
        });

        describe('startNextHand', () => {
                it('distribui cartas novas mantendo o placar', () => {
                        const state = startNextHand({ ...table(), playerScore: 6, botScore: 3, handWinner: 'PLAYER' });

                        expect(state.playerScore).toBe(6);
                        expect(state.botScore).toBe(3);
                        expect(state.playerHand).toHaveLength(TRUCO_CARDS_PER_HAND);
                        expect(state.stake).toBe(1);
                        expect(state.handWinner).toBeNull();
                        expect(state.turn).toBe('PLAYER');
                });
        });

        describe('bot', () => {
                it('mede a força da mão pelas manilhas e cartas altas', () => {
                        expect(handStrength([card(5, 'OUROS'), card(6, 'OUROS')])).toBe(0);
                        expect(handStrength([card(3, 'OUROS'), card(2, 'PAUS')])).toBe(3.5);
                        expect(handStrength([card(4, 'OUROS'), card(4, 'PAUS')])).toBe(6);
                });

                it('joga a menor carta que vence a vaza', () => {
                        const state = table({
                                botHand: [card(5, 'OUROS'), card(2, 'PAUS'), card(3, 'OUROS')],
                                tablePlayer: card(1, 'COPAS'),
                                turn: 'BOT',
                        });

                        expect(chooseBotCard(state)).toBe('2-PAUS');
                });

                it('sem carta que vence, descarta a mais fraca', () => {
                        const state = table({
                                botHand: [card(5, 'OUROS'), card(7, 'PAUS')],
                                tablePlayer: card(4, 'PAUS'),
                                turn: 'BOT',
                        });

                        expect(chooseBotCard(state)).toBe('5-OUROS');
                });

                it('respeita a mão forte e o truco sem pendência', () => {
                        const strong = table({ botHand: [card(4, 'PAUS'), card(3, 'PAUS'), card(2, 'PAUS')] });
                        const pending = { ...strong, pendingTruco: { caller: 'PLAYER' as const, value: 3 as const } };

                        jest.spyOn(Math, 'random').mockReturnValue(0);
                        expect(botWantsTruco(strong)).toBe(true);
                        expect(botWantsTruco(pending)).toBe(false);
                        expect(botAcceptsTruco(strong)).toBe(true);
                        jest.restoreAllMocks();
                });

                it('mão fraca recusa o truco na maioria das vezes', () => {
                        const weak = table({ botHand: [card(5, 'OUROS'), card(6, 'OUROS'), card(7, 'COPAS')] });

                        jest.spyOn(Math, 'random').mockReturnValue(0.9);
                        expect(botAcceptsTruco(weak)).toBe(false);
                        jest.restoreAllMocks();
                });
        });
});
