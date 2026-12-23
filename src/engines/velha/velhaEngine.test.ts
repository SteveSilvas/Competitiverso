import {
        CellValue,
        checkWinner,
        createInitialVelhaState,
        getBotMove,
        makeMove,
} from './velhaEngine';

const boardOf = (...cells: CellValue[]): CellValue[] => cells;

/** Joga a sequência de casas a partir do estado inicial. */
function play(sequence: number[]) {
        return sequence.reduce((state, index) => makeMove(state, index), createInitialVelhaState());
}

describe('velhaEngine', () => {
        describe('createInitialVelhaState', () => {
                it('começa com o tabuleiro vazio e a vez do X', () => {
                        const state = createInitialVelhaState();

                        expect(state.board).toEqual(Array(9).fill(null));
                        expect(state.currentPlayer).toBe('X');
                        expect(state.winner).toBeNull();
                        expect(state.winningLine).toBeNull();
                });
        });

        describe('checkWinner', () => {
                it('encontra vitória em linha, coluna e diagonal com a linha vencedora', () => {
                        expect(checkWinner(boardOf('X', 'X', 'X', null, 'O', null, 'O', null, null))).toEqual({
                                winner: 'X',
                                winningLine: [0, 1, 2],
                        });
                        expect(checkWinner(boardOf('O', 'X', 'X', 'O', null, null, 'O', 'X', null))).toEqual({
                                winner: 'O',
                                winningLine: [0, 3, 6],
                        });
                        expect(checkWinner(boardOf('X', 'O', 'O', null, 'X', null, null, null, 'X'))).toEqual({
                                winner: 'X',
                                winningLine: [0, 4, 8],
                        });
                        expect(checkWinner(boardOf('X', 'X', 'O', null, 'O', null, 'O', 'X', null))).toEqual({
                                winner: 'O',
                                winningLine: [2, 4, 6],
                        });
                });

                it('não confunde três casas vazias com vitória', () => {
                        expect(checkWinner(boardOf(null, null, null, null, null, null, null, null, null))).toEqual({
                                winner: null,
                                winningLine: null,
                        });
                });

                it('devolve empate quando o tabuleiro enche sem ninguém vencer', () => {
                        expect(checkWinner(boardOf('X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'))).toEqual({
                                winner: 'DRAW',
                                winningLine: null,
                        });
                });

                it('devolve null enquanto a partida pode continuar', () => {
                        expect(checkWinner(boardOf('X', null, null, null, 'O', null, null, null, null)).winner).toBeNull();
                });
        });

        describe('makeMove', () => {
                it('marca a casa e passa a vez', () => {
                        const state = makeMove(createInitialVelhaState(), 4);

                        expect(state.board[4]).toBe('X');
                        expect(state.currentPlayer).toBe('O');
                        expect(state.winner).toBeNull();
                });

                it('não sobrescreve casa ocupada', () => {
                        const first = play([4]);
                        const second = makeMove(first, 4);

                        expect(second).toBe(first);
                        expect(second.board.filter((cell) => cell === 'X')).toHaveLength(1);
                });

                it('não aceita jogada depois do fim da partida', () => {
                        const won = play([0, 3, 1, 4, 2]);

                        expect(won.winner).toBe('X');
                        expect(won.winningLine).toEqual([0, 1, 2]);
                        expect(makeMove(won, 5)).toBe(won);
                });

                it('fecha em empate quando a última casa é jogada', () => {
                        const draws = play([0, 1, 2, 4, 3, 5, 7, 6, 8]);

                        expect(draws.winner).toBe('DRAW');
                        expect(draws.board.every((cell) => cell !== null)).toBe(true);
                });

                it('não muda o estado recebido', () => {
                        const state = createInitialVelhaState();
                        makeMove(state, 0);

                        expect(state.board).toEqual(Array(9).fill(null));
                });
        });

        describe('getBotMove', () => {
                it('fecha a vitória quando tem a chance', () => {
                        expect(getBotMove(boardOf('X', 'X', null, 'O', 'O', null, null, null, null), 'X')).toBe(2);
                });

                it('bloqueia a vitória do adversário', () => {
                        expect(getBotMove(boardOf('O', 'O', null, 'X', null, null, null, null, null), 'X')).toBe(2);
                });

                it('prefere o centro quando ninguém ameaça', () => {
                        expect(getBotMove(boardOf('X', null, null, null, null, null, null, null, null), 'O')).toBe(4);
                });

                it('escolhe um canto livre quando o centro está tomado', () => {
                        const move = getBotMove(boardOf('X', null, null, null, 'O', null, null, null, null), 'O');

                        expect([0, 2, 6, 8]).toContain(move);
                });

                it('devolve -1 com o tabuleiro cheio', () => {
                        expect(getBotMove(boardOf('X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'), 'X')).toBe(-1);
                });

                it('nunca escolhe casa ocupada', () => {
                        const board = boardOf('X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', null);
                        const move = getBotMove(board, 'O');

                        expect(move).toBe(8);
                        expect(board[move]).toBeNull();
                });
        });
});
