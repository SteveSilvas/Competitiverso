import {
        DominoState,
        DominoTile,
        canPlayTile,
        createDeck,
        createInitialDominoState,
        drawFromBoneyard,
        getBotAction,
        hasAnyValidMove,
        passTurn,
        playTile,
} from './dominoEngine';

const tile = (id: string, left: number, right: number): DominoTile => ({ id, left, right });

/** Mesa já aberta com uma pedra, sem monte, para testar os encaixes. */
function openTable(overrides: Partial<DominoState> = {}): DominoState {
        return {
                ...createInitialDominoState(),
                playerHand: [],
                botHand: [],
                boneyard: [],
                board: [tile('1-3', 1, 3)],
                leftEnd: 1,
                rightEnd: 3,
                ...overrides,
        };
}

describe('dominoEngine', () => {
        describe('createDeck', () => {
                it('tem as 28 pedras de 0-0 a 6-6 sem repetir', () => {
                        const deck = createDeck();

                        expect(deck).toHaveLength(28);
                        expect(new Set(deck.map((item) => item.id)).size).toBe(28);
                        expect(deck.map((item) => item.id)).toEqual(
                                expect.arrayContaining(['0-0', '0-6', '3-4', '6-6'])
                        );
                        expect(deck.every((item) => item.id === `${item.left}-${item.right}`)).toBe(true);
                });
        });

        describe('createInitialDominoState', () => {
                it('distribui 7 pedras para cada lado e deixa o resto no monte', () => {
                        const state = createInitialDominoState();

                        expect(state.playerHand).toHaveLength(7);
                        expect(state.botHand).toHaveLength(7);
                        expect(state.boneyard).toHaveLength(14);
                        expect(state.turn).toBe('PLAYER');
                        expect(state.board).toEqual([]);
                        expect(state.leftEnd).toBeNull();
                        expect(state.rightEnd).toBeNull();
                        expect(state.winner).toBeNull();
                });
        });

        describe('canPlayTile', () => {
                it('aceita nos dois lados com a mesa vazia', () => {
                        expect(canPlayTile(tile('6-6', 6, 6), null, null)).toEqual({ canLeft: true, canRight: true });
                });

                it('compara com as pontas abertas', () => {
                        expect(canPlayTile(tile('3-5', 3, 5), 1, 3)).toEqual({ canLeft: false, canRight: true });
                        expect(canPlayTile(tile('1-2', 1, 2), 1, 3)).toEqual({ canLeft: true, canRight: false });
                        expect(canPlayTile(tile('5-6', 5, 6), 1, 3)).toEqual({ canLeft: false, canRight: false });
                        expect(canPlayTile(tile('3-3', 3, 3), 1, 3)).toEqual({ canLeft: false, canRight: true });
                });
        });

        describe('hasAnyValidMove', () => {
                it('encontra pelo menos uma pedra que encaixa', () => {
                        expect(hasAnyValidMove([tile('5-6', 5, 6)], 1, 3)).toBe(false);
                        expect(hasAnyValidMove([tile('5-6', 5, 6), tile('0-1', 0, 1)], 1, 3)).toBe(true);
                        expect(hasAnyValidMove([], 1, 3)).toBe(false);
                });
        });

        describe('playTile', () => {
                it('abre a mesa com a pedra escolhida', () => {
                        const state = openTable({ board: [], leftEnd: null, rightEnd: null, playerHand: [tile('2-5', 2, 5)] });
                        const played = playTile(state, 'PLAYER', '2-5', 'LEFT');

                        expect(played.board).toHaveLength(1);
                        expect(played.leftEnd).toBe(2);
                        expect(played.rightEnd).toBe(5);
                        expect(played.playerHand).toHaveLength(0);
                        expect(played.winner).toBe('PLAYER');
                });

                it('vira a pedra para encaixar na ponta esquerda', () => {
                        const state = openTable({ playerHand: [tile('1-5', 1, 5)] });
                        const played = playTile(state, 'PLAYER', '1-5', 'LEFT');

                        expect(played.board[0]).toEqual({ id: '1-5', left: 5, right: 1 });
                        expect(played.leftEnd).toBe(5);
                        expect(played.rightEnd).toBe(3);
                        expect(played.turn).toBe('BOT');
                        expect(state.board).toHaveLength(1);
                });

                it('mantém a pedra quando já encaixa na ponta direita', () => {
                        const state = openTable({ playerHand: [tile('3-6', 3, 6)] });
                        const played = playTile(state, 'PLAYER', '3-6', 'RIGHT');

                        expect(played.board[1]).toEqual({ id: '3-6', left: 3, right: 6 });
                        expect(played.rightEnd).toBe(6);
                        expect(played.leftEnd).toBe(1);
                });

                it('recusa jogada fora da vez, pedra que não está na mão e lado inválido', () => {
                        const state = openTable({ playerHand: [tile('5-6', 5, 6)] });

                        expect(playTile(state, 'BOT', '5-6', 'RIGHT')).toBe(state);
                        expect(playTile(state, 'PLAYER', '9-9', 'RIGHT')).toBe(state);
                        expect(playTile(state, 'PLAYER', '5-6', 'RIGHT')).toBe(state);
                        expect(playTile(state, 'PLAYER', '5-6', 'LEFT')).toBe(state);
                });

                it('não mexe em mesa encerrada', () => {
                        const state = openTable({
                                playerHand: [tile('1-2', 1, 2)],
                                winner: 'BOT',
                                winReason: 'acabou',
                        });

                        expect(playTile(state, 'PLAYER', '1-2', 'LEFT')).toBe(state);
                });

                it('anuncia a vitória de quem bate', () => {
                        const state = openTable({ playerHand: [tile('1-2', 1, 2)] });
                        const played = playTile(state, 'PLAYER', '1-2', 'LEFT');

                        expect(played.winner).toBe('PLAYER');
                        expect(played.winReason).toContain('bateu');
                });
        });

        describe('drawFromBoneyard', () => {
                it('compra a primeira pedra do monte', () => {
                        const state = openTable({ playerHand: [], boneyard: [tile('4-4', 4, 4), tile('2-2', 2, 2)] });
                        const drawn = drawFromBoneyard(state, 'PLAYER');

                        expect(drawn.playerHand).toEqual([tile('4-4', 4, 4)]);
                        expect(drawn.boneyard).toEqual([tile('2-2', 2, 2)]);
                        expect(drawn.turn).toBe('PLAYER');
                });

                it('recusa com monte vazio ou fora da vez', () => {
                        const empty = openTable({ boneyard: [] });
                        const withTile = openTable({ boneyard: [tile('4-4', 4, 4)] });

                        expect(drawFromBoneyard(empty, 'PLAYER')).toBe(empty);
                        expect(drawFromBoneyard(withTile, 'BOT')).toBe(withTile);
                });
        });

        describe('passTurn', () => {
                it('passa a vez quando o monte está vazio', () => {
                        const state = openTable({ playerHand: [tile('1-2', 1, 2)], botHand: [tile('5-6', 5, 6)] });
                        const passed = passTurn(state, 'PLAYER');

                        expect(passed.turn).toBe('BOT');
                        expect(passed.winner).toBeNull();
                        expect(state.turn).toBe('PLAYER');
                });

                it('recusa passe enquanto houver monte', () => {
                        const state = openTable({ boneyard: [tile('4-4', 4, 4)] });

                        expect(passTurn(state, 'PLAYER')).toBe(state);
                });

                it('fecha a mesa e decide nos pontos quando ninguém tem jogada', () => {
                        const state = openTable({
                                playerHand: [tile('0-0', 0, 0)],
                                botHand: [tile('2-2', 2, 2)],
                        });
                        const passed = passTurn(state, 'PLAYER');

                        expect(passed.winner).toBe('PLAYER');
                        expect(passed.winReason).toContain('0 x 4');
                });

                it('declara empate exato', () => {
                        const state = openTable({
                                playerHand: [tile('0-2', 0, 2)],
                                botHand: [tile('0-2b', 0, 2)],
                        });

                        expect(passTurn(state, 'PLAYER').winner).toBe('DRAW');
                });
        });

        describe('getBotAction', () => {
                it('joga a pedra de maior soma que encaixa', () => {
                        const state = openTable({
                                turn: 'BOT',
                                botHand: [tile('5-6', 5, 6), tile('1-2', 1, 2), tile('1-1', 1, 1)],
                        });

                        expect(getBotAction(state)).toEqual({ type: 'PLAY', tileId: '1-2', side: 'LEFT' });
                });

                it('compra quando não tem pedra e ainda há monte', () => {
                        const state = openTable({ turn: 'BOT', botHand: [tile('5-6', 5, 6)], boneyard: [tile('4-4', 4, 4)] });

                        expect(getBotAction(state)).toEqual({ type: 'DRAW' });
                });

                it('passa quando não tem pedra e o monte acabou', () => {
                        const state = openTable({ turn: 'BOT', botHand: [tile('5-6', 5, 6)], boneyard: [] });

                        expect(getBotAction(state)).toEqual({ type: 'PASS' });
                });
        });
});
