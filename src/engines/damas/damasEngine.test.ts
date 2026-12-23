import {
        CheckersBoard,
        CheckersPlayer,
        CheckersState,
        applyCheckersMove,
        chooseBotMove,
        createInitialCheckersState,
        getCapturesForPiece,
        getValidMoves,
} from './damasEngine';

function emptyBoard(): CheckersBoard {
        return Array.from({ length: 8 }, () => Array(8).fill(null));
}

function boardWith(pieces: [number, number, CheckersPlayer, boolean?][]): CheckersBoard {
        const board = emptyBoard();
        for (const [row, col, player, isKing] of pieces) {
                board[row][col] = { player, isKing: Boolean(isKing) };
        }
        return board;
}

function stateWith(
        board: CheckersBoard,
        overrides: Partial<Pick<CheckersState, 'turn' | 'mustContinueFrom'>> = {}
): CheckersState {
        return {
                board,
                turn: overrides.turn ?? 'CORAL',
                mustContinueFrom: overrides.mustContinueFrom ?? null,
                winner: null,
                lastAction: '',
        };
}

describe('damasEngine', () => {
        describe('createInitialCheckersState', () => {
                it('monta 12 peças de cada lado nas três linhas externas', () => {
                        const state = createInitialCheckersState();
                        const pieces = state.board.flat().filter(Boolean);

                        expect(pieces).toHaveLength(24);
                        expect(pieces.filter((piece) => piece?.player === 'CORAL')).toHaveLength(12);
                        expect(pieces.filter((piece) => piece?.player === 'MINT')).toHaveLength(12);
                        expect(state.board[0][1]).toEqual({ player: 'MINT', isKing: false });
                        expect(state.board[7][0]).toEqual({ player: 'CORAL', isKing: false });
                        expect(state.board[3][1]).toBeNull();
                        expect(state.turn).toBe('CORAL');
                        expect(state.winner).toBeNull();
                });
        });

        describe('getCapturesForPiece', () => {
                it('captura para frente e para trás pulando o adversário', () => {
                        const board = boardWith([
                                [5, 2, 'CORAL'],
                                [4, 3, 'MINT'],
                                [6, 3, 'MINT'],
                        ]);
                        const captures = getCapturesForPiece(board, { row: 5, col: 2 });

                        expect(captures).toEqual([
                                { from: { row: 5, col: 2 }, to: { row: 3, col: 4 }, captured: { row: 4, col: 3 } },
                                { from: { row: 5, col: 2 }, to: { row: 7, col: 4 }, captured: { row: 6, col: 3 } },
                        ]);
                });

                it('não captura sem casa livre atrás nem peça da mesma cor', () => {
                        const blocked = boardWith([
                                [5, 2, 'CORAL'],
                                [4, 3, 'MINT'],
                                [3, 4, 'CORAL'],
                        ]);
                        const ally = boardWith([
                                [5, 2, 'CORAL'],
                                [4, 3, 'CORAL'],
                        ]);

                        expect(getCapturesForPiece(blocked, { row: 5, col: 2 })).toEqual([]);
                        expect(getCapturesForPiece(ally, { row: 5, col: 2 })).toEqual([]);
                });

                it('a dama captura à distância e pousa em qualquer casa livre depois', () => {
                        const board = boardWith([
                                [5, 2, 'CORAL', true],
                                [3, 4, 'MINT'],
                        ]);
                        const captures = getCapturesForPiece(board, { row: 5, col: 2 });

                        expect(captures.map((move) => move.to)).toEqual([
                                { row: 2, col: 5 },
                                { row: 1, col: 6 },
                                { row: 0, col: 7 },
                        ]);
                });

                it('a dama para quando outro peça interrompe o caminho', () => {
                        const board = boardWith([
                                [5, 2, 'CORAL', true],
                                [3, 4, 'MINT'],
                                [1, 6, 'CORAL'],
                        ]);

                        expect(getCapturesForPiece(board, { row: 5, col: 2 })).toEqual([
                                { from: { row: 5, col: 2 }, to: { row: 2, col: 5 }, captured: { row: 3, col: 4 } },
                        ]);
                });
        });

        describe('getValidMoves', () => {
                it('só anda para frente e na diagonal', () => {
                        const state = stateWith(boardWith([[5, 2, 'CORAL']]));
                        const moves = getValidMoves(state);

                        expect(moves).toEqual([
                                { from: { row: 5, col: 2 }, to: { row: 4, col: 1 } },
                                { from: { row: 5, col: 2 }, to: { row: 4, col: 3 } },
                        ]);
                });

                it('a dama percorre a diagonal inteira', () => {
                        const state = stateWith(boardWith([[4, 4, 'CORAL', true]]));

                        expect(getValidMoves(state)).toHaveLength(13);
                });

                it('obriga a capturar quando existe captura', () => {
                        const state = stateWith(
                                boardWith([
                                        [5, 2, 'CORAL'],
                                        [4, 3, 'MINT'],
                                        [7, 6, 'CORAL'],
                                ])
                        );
                        const moves = getValidMoves(state);

                        expect(moves).toHaveLength(1);
                        expect(moves[0].captured).toEqual({ row: 4, col: 3 });
                });

                it('no meio da captura em cadeia só a peça travada pode continuar', () => {
                        const state = stateWith(
                                boardWith([
                                        [3, 2, 'CORAL'],
                                        [2, 3, 'MINT'],
                                        [7, 6, 'CORAL'],
                                ]),
                                { mustContinueFrom: { row: 3, col: 2 } }
                        );

                        expect(getValidMoves(state)).toEqual([
                                { from: { row: 3, col: 2 }, to: { row: 1, col: 4 }, captured: { row: 2, col: 3 } },
                        ]);
                });

                it('devolve lista vazia com a partida decidida', () => {
                        const state = { ...stateWith(boardWith([[5, 2, 'CORAL']])), winner: 'CORAL' as const };

                        expect(getValidMoves(state)).toEqual([]);
                });
        });

        describe('applyCheckersMove', () => {
                it('move a peça, passa a vez e não altera o tabuleiro anterior', () => {
                        const state = stateWith(
                                boardWith([
                                        [5, 2, 'CORAL'],
                                        [7, 1, 'MINT'],
                                ])
                        );
                        const next = applyCheckersMove(state, { from: { row: 5, col: 2 }, to: { row: 4, col: 3 } });

                        expect(next.board[4][3]).toEqual({ player: 'CORAL', isKing: false });
                        expect(next.board[5][2]).toBeNull();
                        expect(next.turn).toBe('MINT');
                        expect(state.board[5][2]).not.toBeNull();
                });

                it('remove a peça capturada', () => {
                        const state = stateWith(
                                boardWith([
                                        [5, 2, 'CORAL'],
                                        [4, 3, 'MINT'],
                                        [7, 1, 'MINT'],
                                ])
                        );
                        const next = applyCheckersMove(state, {
                                from: { row: 5, col: 2 },
                                to: { row: 3, col: 4 },
                                captured: { row: 4, col: 3 },
                        });

                        expect(next.board[4][3]).toBeNull();
                        expect(next.board[3][4]).toEqual({ player: 'CORAL', isKing: false });
                });

                it('promove a dama ao parar na última linha', () => {
                        const state = stateWith(
                                boardWith([
                                        [1, 4, 'CORAL'],
                                        [0, 7, 'MINT'],
                                ])
                        );
                        const next = applyCheckersMove(state, { from: { row: 1, col: 4 }, to: { row: 0, col: 3 } });

                        expect(next.board[0][3]).toEqual({ player: 'CORAL', isKing: true });
                        expect(next.lastAction).toContain('Dama');
                });

                it('trava a peça quando ainda há captura em cadeia', () => {
                        const state = stateWith(
                                boardWith([
                                        [5, 0, 'CORAL'],
                                        [4, 1, 'MINT'],
                                        [2, 3, 'MINT'],
                                ])
                        );
                        const next = applyCheckersMove(state, {
                                from: { row: 5, col: 0 },
                                to: { row: 3, col: 2 },
                                captured: { row: 4, col: 1 },
                        });

                        expect(next.mustContinueFrom).toEqual({ row: 3, col: 2 });
                        expect(next.turn).toBe('CORAL');
                        expect(next.board[4][1]).toBeNull();
                        expect(next.lastAction).toContain('Captura dupla');
                });

                it('encerra a partida quando o adversário fica sem peças', () => {
                        const state = stateWith(
                                boardWith([
                                        [5, 2, 'CORAL'],
                                        [4, 3, 'MINT'],
                                ])
                        );
                        const next = applyCheckersMove(state, {
                                from: { row: 5, col: 2 },
                                to: { row: 3, col: 4 },
                                captured: { row: 4, col: 3 },
                        });

                        expect(next.winner).toBe('CORAL');
                        expect(next.lastAction).toContain('Vitória');
                });

                it('ignora jogada com partida já decidida', () => {
                        const state = { ...stateWith(boardWith([[5, 2, 'CORAL']])), winner: 'MINT' as const };

                        expect(applyCheckersMove(state, { from: { row: 5, col: 2 }, to: { row: 4, col: 3 } })).toBe(state);
                });
        });

        describe('chooseBotMove', () => {
                it('prefere a captura à jogada simples', () => {
                        const state = stateWith(
                                boardWith([
                                        [2, 3, 'MINT'],
                                        [3, 4, 'CORAL'],
                                        [2, 5, 'MINT'],
                                ]),
                                { turn: 'MINT' }
                        );

                        jest.spyOn(Math, 'random').mockReturnValue(0);
                        const move = chooseBotMove(state);
                        jest.restoreAllMocks();

                        expect(move?.captured).toEqual({ row: 3, col: 4 });
                });

                it('devolve null sem jogada legal', () => {
                        const state = stateWith(boardWith([[7, 7, 'MINT']]), { turn: 'MINT' });

                        expect(chooseBotMove(state)).toBeNull();
                });
        });
});
