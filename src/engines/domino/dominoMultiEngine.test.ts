import { DominoTile } from './dominoEngine';
import {
        DominoMultiState,
        createDominoMultiState,
        dominoSeatsForTeam,
        dominoTeamForSeat,
        dominoTeamMode,
        drawFromDominoBoneyard,
        nextDominoSeat,
        passDominoTurn,
        playDominoTile,
} from './dominoMultiEngine';

const tile = (id: string, left: number, right: number): DominoTile => ({ id, left, right });

/** Mesa aberta com a pedra 1-3, sem monte, para testar encaixes e passes. */
function openTable(overrides: Partial<DominoMultiState> = {}): DominoMultiState {
        return {
                ...createDominoMultiState(2),
                hands: { D0: [], D1: [], D2: [], D3: [] },
                boneyard: [],
                board: [tile('1-3', 1, 3)],
                leftEnd: 1,
                rightEnd: 3,
                turn: 'D0',
                ...overrides,
        };
}

describe('dominoMultiEngine', () => {
        describe('createDominoMultiState', () => {
                it('distribui 7 pedras por assento e deixa o resto no monte', () => {
                        const duo = createDominoMultiState(2);

                        expect(duo.seats).toEqual(['D0', 'D1']);
                        expect(duo.hands.D0).toHaveLength(7);
                        expect(duo.hands.D1).toHaveLength(7);
                        expect(duo.hands.D2).toEqual([]);
                        expect(duo.boneyard).toHaveLength(14);
                        expect(duo.turn).toBe('D0');
                        expect(duo.winner).toBeNull();
                });

                it('com quatro assentos não sobra pedra no monte', () => {
                        const quartet = createDominoMultiState(4);

                        expect(quartet.seats).toEqual(['D0', 'D1', 'D2', 'D3']);
                        expect(quartet.boneyard).toEqual([]);
                        expect(quartet.hands.D3).toHaveLength(7);
                });

                it('limita a mesa entre dois e quatro jogadores', () => {
                        expect(createDominoMultiState(1).seats).toEqual(['D0', 'D1']);
                        expect(createDominoMultiState(9).seats).toHaveLength(4);
                        expect(createDominoMultiState(3).seats).toHaveLength(3);
                });
        });

        describe('duplas', () => {
                it('só existe dupla com quatro assentos', () => {
                        expect(dominoTeamMode(createDominoMultiState(4))).toBe(true);
                        expect(dominoTeamMode(createDominoMultiState(2))).toBe(false);
                        expect(dominoTeamMode(createDominoMultiState(3))).toBe(false);
                });

                it('alterna as duplas A e B e não define time com dois jogadores', () => {
                        const seats = ['D0', 'D1', 'D2', 'D3'] as const;

                        expect(dominoTeamForSeat('D0', [...seats])).toBe('A');
                        expect(dominoTeamForSeat('D1', [...seats])).toBe('B');
                        expect(dominoTeamForSeat('D2', [...seats])).toBe('A');
                        expect(dominoTeamForSeat('D3', [...seats])).toBe('B');
                        expect(dominoTeamForSeat('D0', ['D0', 'D1'])).toBeNull();
                });

                it('lista os assentos de cada dupla', () => {
                        const quartet = createDominoMultiState(4);

                        expect(dominoSeatsForTeam(quartet, 'A')).toEqual(['D0', 'D2']);
                        expect(dominoSeatsForTeam(quartet, 'B')).toEqual(['D1', 'D3']);
                });
        });

        describe('nextDominoSeat', () => {
                it('volta para o primeiro assento depois do último', () => {
                        const quartet = createDominoMultiState(4);

                        expect(nextDominoSeat(quartet, 'D0')).toBe('D1');
                        expect(nextDominoSeat(quartet, 'D3')).toBe('D0');
                        expect(nextDominoSeat(createDominoMultiState(2), 'D1')).toBe('D0');
                });
        });

        describe('playDominoTile', () => {
                it('abre a mesa e passa a vez para o próximo assento', () => {
                        const state = openTable({ board: [], leftEnd: null, rightEnd: null, hands: { D0: [tile('2-5', 2, 5)], D1: [], D2: [], D3: [] } });
                        const played = playDominoTile(state, 'D0', '2-5', 'LEFT');

                        expect(played.board).toEqual([tile('2-5', 2, 5)]);
                        expect(played.leftEnd).toBe(2);
                        expect(played.rightEnd).toBe(5);
                        expect(played.turn).toBe('D1');
                        expect(played.lastActor).toBe('D0');
                        expect(played.lastAction).toBe('jogou [2|5].');
                        expect(played.hands.D0).toEqual([]);
                });

                it('vira a pedra para encaixar e zera os passes seguidos', () => {
                        const state = openTable({
                                hands: { D0: [tile('1-5', 1, 5)], D1: [], D2: [], D3: [] },
                                consecutivePasses: 1,
                        });
                        const played = playDominoTile(state, 'D0', '1-5', 'LEFT');

                        expect(played.board[0]).toEqual({ id: '1-5', left: 5, right: 1 });
                        expect(played.leftEnd).toBe(5);
                        expect(played.consecutivePasses).toBe(0);
                });

                it('recusa fora da vez, pedra ausente e lado que não encaixa', () => {
                        const state = openTable({ hands: { D0: [tile('5-6', 5, 6)], D1: [], D2: [], D3: [] } });

                        expect(playDominoTile(state, 'D1', '5-6', 'RIGHT')).toBe(state);
                        expect(playDominoTile(state, 'D0', '9-9', 'RIGHT')).toBe(state);
                        expect(playDominoTile(state, 'D0', '5-6', 'RIGHT')).toBe(state);
                });

                it('declara vencedor o assento que bate com dois jogadores', () => {
                        const state = openTable({
                                hands: { D0: [tile('1-2', 1, 2)], D1: [tile('1-1', 1, 1)], D2: [], D3: [] },
                        });
                        const played = playDominoTile(state, 'D0', '1-2', 'LEFT');

                        expect(played.winner).toBe('D0');
                        expect(played.winReason).toContain('bateu');
                });

                it('declara a dupla quando um parceiro bate', () => {
                        const state = openTable({
                                seats: ['D0', 'D1', 'D2', 'D3'],
                                hands: { D0: [], D1: [tile('1-1', 1, 1)], D2: [tile('1-2', 1, 2)], D3: [] },
                                turn: 'D2',
                        });
                        const played = playDominoTile(state, 'D2', '1-2', 'LEFT');

                        expect(played.winner).toBe('A');
                });
        });

        describe('drawFromDominoBoneyard', () => {
                it('compra do monte e mantém a vez', () => {
                        const state = openTable({
                                hands: { D0: [], D1: [], D2: [], D3: [] },
                                boneyard: [tile('4-4', 4, 4)],
                        });
                        const drawn = drawFromDominoBoneyard(state, 'D0');

                        expect(drawn.hands.D0).toEqual([tile('4-4', 4, 4)]);
                        expect(drawn.boneyard).toEqual([]);
                        expect(drawn.turn).toBe('D0');
                });

                it('recusa com monte vazio ou fora da vez', () => {
                        const empty = openTable();
                        const withTile = openTable({ boneyard: [tile('4-4', 4, 4)] });

                        expect(drawFromDominoBoneyard(empty, 'D0')).toBe(empty);
                        expect(drawFromDominoBoneyard(withTile, 'D1')).toBe(withTile);
                });
        });

        describe('passDominoTurn', () => {
                it('recusa passe de quem ainda tem jogada', () => {
                        const state = openTable({ hands: { D0: [tile('1-2', 1, 2)], D1: [], D2: [], D3: [] } });

                        expect(passDominoTurn(state, 'D0')).toBe(state);
                });

                it('recusa passe enquanto houver monte', () => {
                        const state = openTable({
                                hands: { D0: [tile('0-0', 0, 0)], D1: [], D2: [], D3: [] },
                                boneyard: [tile('4-4', 4, 4)],
                        });

                        expect(passDominoTurn(state, 'D0')).toBe(state);
                });

                it('conta os passes e fecha a mesa depois de uma volta completa', () => {
                        const state = openTable({
                                hands: { D0: [tile('0-0', 0, 0)], D1: [tile('2-2', 2, 2)], D2: [], D3: [] },
                        });
                        const first = passDominoTurn(state, 'D0');

                        expect(first.consecutivePasses).toBe(1);
                        expect(first.turn).toBe('D1');
                        expect(first.winner).toBeNull();

                        const closed = passDominoTurn(first, 'D1');

                        expect(closed.consecutivePasses).toBe(2);
                        expect(closed.winner).toBe('D0');
                        expect(closed.winReason).toContain('0 pontos');
                });

                it('fecha empatado quando os pontos batem', () => {
                        const state = openTable({
                                hands: { D0: [tile('0-2', 0, 2)], D1: [tile('0-2b', 0, 2)], D2: [], D3: [] },
                        });

                        expect(passDominoTurn(passDominoTurn(state, 'D0'), 'D1').winner).toBe('DRAW');
                });
        });
});
