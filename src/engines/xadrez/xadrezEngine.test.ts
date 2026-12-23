import {
        Color,
        GameState,
        Move,
        Piece,
        PieceType,
        Pos,
        chooseBotMove,
        cloneBoard,
        createInitialChessState,
        evaluateBoard,
        getAllLegalMoves,
        getGameStatus,
        getLegalMoves,
        inBounds,
        isGameOver,
        isInsufficientMaterial,
        isKingInCheck,
        isSquareAttacked,
        makeMove,
        materialScore,
        squareName,
        undoLastMove,
} from './xadrezEngine';

const piece = (type: PieceType, color: Color): Piece => ({ type, color });

function emptyBoard(): (Piece | null)[][] {
        return Array.from({ length: 8 }, () => Array<Piece | null>(8).fill(null));
}

function boardWith(pieces: { pos: Pos; piece: Piece }[]): (Piece | null)[][] {
        const board = emptyBoard();
        for (const { pos, piece: item } of pieces) board[pos.r][pos.c] = item;
        return board;
}

function stateWith(
        board: (Piece | null)[][] = emptyBoard(),
        overrides: Partial<GameState> = {}
): GameState {
        return {
                board,
                turn: 'w',
                castling: { wK: false, wQ: false, bK: false, bQ: false },
                enPassant: null,
                status: 'playing',
                winner: null,
                drawReason: null,
                lastMove: null,
                halfmoveClock: 0,
                positionHistory: [],
                moveHistory: [],
                ...overrides,
        };
}

const has = (moves: Move[], to: Pos) => moves.some((move) => move.to.r === to.r && move.to.c === to.c);

describe('xadrezEngine', () => {
        describe('utilidades de tabuleiro', () => {
                it('valida coordenadas e nomeia casas', () => {
                        expect(inBounds(0, 0)).toBe(true);
                        expect(inBounds(7, 7)).toBe(true);
                        expect(inBounds(-1, 0)).toBe(false);
                        expect(inBounds(8, 0)).toBe(false);
                        expect(squareName({ r: 7, c: 0 })).toBe('a1');
                        expect(squareName({ r: 0, c: 4 })).toBe('e8');
                });

                it('clona o tabuleiro sem compartilhar peças', () => {
                        const board = boardWith([{ pos: { r: 0, c: 0 }, piece: piece('r', 'b') }]);
                        const clone = cloneBoard(board);

                        expect(clone).not.toBe(board);
                        expect(clone[0][0]).not.toBe(board[0][0]);
                        expect(clone[0][0]).toEqual({ type: 'r', color: 'b' });
                });
        });

        describe('createInitialChessState', () => {
                it('monta as 32 peças com as brancas na vez', () => {
                        const state = createInitialChessState();
                        const pieces = state.board.flat().filter(Boolean);

                        expect(pieces).toHaveLength(32);
                        expect(state.turn).toBe('w');
                        expect(state.status).toBe('playing');
                        expect(state.castling).toEqual({ wK: true, wQ: true, bK: true, bQ: true });
                        expect(state.board[7][4]).toEqual({ type: 'k', color: 'w' });
                        expect(state.board[0][3]).toEqual({ type: 'q', color: 'b' });
                        expect(state.positionHistory).toHaveLength(1);
                });

                it('deixa o peão de e2 com dois passos e o cavalo de b1 com dois saltos', () => {
                        const state = createInitialChessState();

                        expect(getLegalMoves(state, { r: 6, c: 4 })).toHaveLength(2);
                        expect(getLegalMoves(state, { r: 7, c: 1 })).toHaveLength(2);
                        expect(getLegalMoves(state, { r: 6, c: 0 })).toHaveLength(2);
                        expect(getAllLegalMoves(state, 'w')).toHaveLength(20);
                });
        });

        describe('movimentos', () => {
                it('leva o peão adiante e passa a vez', () => {
                        const state = makeMove(createInitialChessState(), {
                                from: { r: 6, c: 4 },
                                to: { r: 4, c: 4 },
                        });

                        expect(state.turn).toBe('b');
                        expect(state.board[4][4]).toEqual({ type: 'p', color: 'w' });
                        expect(state.board[6][4]).toBeNull();
                        expect(state.enPassant).toEqual({ r: 5, c: 4 });
                        expect(state.moveHistory).toHaveLength(1);
                });

                it('recusa mexer peça do adversário', () => {
                        const state = createInitialChessState();

                        expect(makeMove(state, { from: { r: 1, c: 0 }, to: { r: 3, c: 0 } })).toBe(state);
                });

                it('oferece roque quando o caminho está livre', () => {
                        const state = stateWith(
                                boardWith([
                                        { pos: { r: 7, c: 4 }, piece: piece('k', 'w') },
                                        { pos: { r: 7, c: 7 }, piece: piece('r', 'w') },
                                        { pos: { r: 0, c: 4 }, piece: piece('k', 'b') },
                                ]),
                                { castling: { wK: true, wQ: false, bK: false, bQ: false } }
                        );
                        const moves = getLegalMoves(state, { r: 7, c: 4 });
                        const castle = moves.find((move) => move.isCastle === 'kingside');

                        expect(castle).toBeDefined();
                        expect(castle?.to).toEqual({ r: 7, c: 6 });
                });

                it('não deixa rocar com peça no meio', () => {
                        const state = stateWith(
                                boardWith([
                                        { pos: { r: 7, c: 4 }, piece: piece('k', 'w') },
                                        { pos: { r: 7, c: 7 }, piece: piece('r', 'w') },
                                        { pos: { r: 7, c: 5 }, piece: piece('b', 'w') },
                                        { pos: { r: 0, c: 4 }, piece: piece('k', 'b') },
                                ]),
                                { castling: { wK: true, wQ: false, bK: false, bQ: false } }
                        );

                        expect(getLegalMoves(state, { r: 7, c: 4 }).some((move) => move.isCastle)).toBe(false);
                });

                it('captura en passant quando o peão adversário acabou de passar', () => {
                        const state = stateWith(
                                boardWith([
                                        { pos: { r: 3, c: 4 }, piece: piece('p', 'w') },
                                        { pos: { r: 3, c: 3 }, piece: piece('p', 'b') },
                                        { pos: { r: 7, c: 4 }, piece: piece('k', 'w') },
                                        { pos: { r: 0, c: 4 }, piece: piece('k', 'b') },
                                ]),
                                { enPassant: { r: 2, c: 3 } }
                        );
                        const move = getLegalMoves(state, { r: 3, c: 4 }).find((item) => item.isEnPassant);

                        expect(move).toBeDefined();

                        const after = makeMove(state, move!);
                        expect(after.board[3][3]).toBeNull();
                        expect(after.board[2][3]).toEqual({ type: 'p', color: 'w' });
                });

                it('promove o peão que chega à última linha', () => {
                        const state = stateWith(
                                boardWith([
                                        { pos: { r: 1, c: 0 }, piece: piece('p', 'w') },
                                        { pos: { r: 7, c: 4 }, piece: piece('k', 'w') },
                                        { pos: { r: 0, c: 4 }, piece: piece('k', 'b') },
                                ])
                        );
                        const moves = getLegalMoves(state, { r: 1, c: 0 });

                        expect(moves.map((move) => move.promotion)).toEqual(['q', 'r', 'b', 'n']);

                        const promoted = makeMove(state, moves[0]);
                        expect(promoted.board[0][0]).toEqual({ type: 'q', color: 'w' });
                });
        });

        describe('xeque e fim de jogo', () => {
                it('detecta xeque e casa atacada', () => {
                        const board = boardWith([
                                { pos: { r: 0, c: 4 }, piece: piece('k', 'b') },
                                { pos: { r: 2, c: 4 }, piece: piece('r', 'w') },
                                { pos: { r: 7, c: 4 }, piece: piece('k', 'w') },
                        ]);

                        expect(isKingInCheck(board, 'b')).toBe(true);
                        expect(isSquareAttacked(board, { r: 0, c: 4 }, 'w')).toBe(true);
                        expect(isSquareAttacked(board, { r: 7, c: 4 }, 'b')).toBe(false);
                });

                it('não deixa o rei entrar em casa atacada', () => {
                        const state = stateWith(
                                boardWith([
                                        { pos: { r: 0, c: 4 }, piece: piece('k', 'b') },
                                        { pos: { r: 2, c: 4 }, piece: piece('r', 'w') },
                                        { pos: { r: 7, c: 4 }, piece: piece('k', 'w') },
                                ]),
                                { turn: 'b' }
                        );

                        const moves = getLegalMoves(state, { r: 0, c: 4 });

                        expect(getGameStatus(state).status).toBe('check');
                        expect(has(moves, { r: 1, c: 4 })).toBe(false);
                        expect(has(moves, { r: 1, c: 5 })).toBe(true);
                });

                it('reconhece xeque-mate', () => {
                        const state = stateWith(
                                boardWith([
                                        { pos: { r: 0, c: 7 }, piece: piece('k', 'b') },
                                        { pos: { r: 1, c: 6 }, piece: piece('q', 'w') },
                                        { pos: { r: 2, c: 5 }, piece: piece('k', 'w') },
                                ]),
                                { turn: 'b' }
                        );

                        expect(getGameStatus(state).status).toBe('checkmate');
                });

                it('reconhece afogamento', () => {
                        const state = stateWith(
                                boardWith([
                                        { pos: { r: 0, c: 7 }, piece: piece('k', 'b') },
                                        { pos: { r: 2, c: 6 }, piece: piece('q', 'w') },
                                        { pos: { r: 2, c: 5 }, piece: piece('k', 'w') },
                                ]),
                                { turn: 'b' }
                        );

                        expect(isKingInCheck(state.board, 'b')).toBe(false);
                        expect(getGameStatus(state).status).toBe('stalemate');
                });

                it('marca a vitória de quem deu o mate', () => {
                        const state = makeMove(
                                stateWith(
                                        boardWith([
                                                { pos: { r: 0, c: 7 }, piece: piece('k', 'b') },
                                                { pos: { r: 2, c: 6 }, piece: piece('q', 'w') },
                                                { pos: { r: 2, c: 5 }, piece: piece('k', 'w') },
                                        ])
                                ),
                                { from: { r: 2, c: 6 }, to: { r: 1, c: 6 } }
                        );

                        expect(state.status).toBe('checkmate');
                        expect(state.winner).toBe('w');
                        expect(isGameOver(state)).toBe(true);
                });
        });

        describe('empates', () => {
                it('empata por material insuficiente', () => {
                        const kings = boardWith([
                                { pos: { r: 0, c: 4 }, piece: piece('k', 'b') },
                                { pos: { r: 7, c: 4 }, piece: piece('k', 'w') },
                        ]);
                        const bishop = boardWith([
                                { pos: { r: 0, c: 4 }, piece: piece('k', 'b') },
                                { pos: { r: 7, c: 4 }, piece: piece('k', 'w') },
                                { pos: { r: 5, c: 2 }, piece: piece('b', 'w') },
                        ]);
                        const bishopsSameColor = boardWith([
                                { pos: { r: 0, c: 4 }, piece: piece('k', 'b') },
                                { pos: { r: 7, c: 4 }, piece: piece('k', 'w') },
                                { pos: { r: 5, c: 2 }, piece: piece('b', 'w') },
                                { pos: { r: 2, c: 5 }, piece: piece('b', 'b') },
                        ]);
                        const rooks = boardWith([
                                { pos: { r: 0, c: 4 }, piece: piece('k', 'b') },
                                { pos: { r: 7, c: 4 }, piece: piece('k', 'w') },
                                { pos: { r: 5, c: 2 }, piece: piece('r', 'w') },
                        ]);

                        expect(isInsufficientMaterial(kings)).toBe(true);
                        expect(isInsufficientMaterial(bishop)).toBe(true);
                        expect(isInsufficientMaterial(bishopsSameColor)).toBe(true);
                        expect(isInsufficientMaterial(rooks)).toBe(false);
                });

                it('empata pela regra dos 50 lances', () => {
                        const state = stateWith(
                                boardWith([
                                        { pos: { r: 0, c: 4 }, piece: piece('k', 'b') },
                                        { pos: { r: 7, c: 4 }, piece: piece('k', 'w') },
                                        { pos: { r: 5, c: 2 }, piece: piece('r', 'w') },
                                        { pos: { r: 2, c: 5 }, piece: piece('r', 'b') },
                                ]),
                                { halfmoveClock: 100 }
                        );

                        expect(getGameStatus(state)).toEqual({ status: 'draw', drawReason: 'fifty-moves' });
                });

                it('empata por repetição de posição', () => {
                        let state = createInitialChessState();
                        const plies: Move[] = [
                                { from: { r: 7, c: 6 }, to: { r: 5, c: 5 } },
                                { from: { r: 0, c: 6 }, to: { r: 2, c: 5 } },
                                { from: { r: 5, c: 5 }, to: { r: 7, c: 6 } },
                                { from: { r: 2, c: 5 }, to: { r: 0, c: 6 } },
                                { from: { r: 7, c: 6 }, to: { r: 5, c: 5 } },
                                { from: { r: 0, c: 6 }, to: { r: 2, c: 5 } },
                                { from: { r: 5, c: 5 }, to: { r: 7, c: 6 } },
                                { from: { r: 2, c: 5 }, to: { r: 0, c: 6 } },
                        ];

                        for (const ply of plies) state = makeMove(state, ply);

                        expect(state.status).toBe('draw');
                        expect(state.drawReason).toBe('repetition');
                });
        });

        describe('avaliação', () => {
                it('conta o material das duas cores', () => {
                        const board = boardWith([
                                { pos: { r: 0, c: 4 }, piece: piece('k', 'b') },
                                { pos: { r: 7, c: 4 }, piece: piece('k', 'w') },
                                { pos: { r: 5, c: 2 }, piece: piece('q', 'w') },
                        ]);

                        expect(materialScore(board, 'w')).toBe(900);
                        expect(materialScore(board, 'b')).toBe(0);
                        expect(evaluateBoard(board, 'w')).toBeGreaterThan(0);
                        expect(evaluateBoard(board, 'b')).toBeLessThan(0);
                });

                it('vê a posição inicial como equilibrada', () => {
                        const state = createInitialChessState();

                        expect(evaluateBoard(state.board, 'w')).toBe(-evaluateBoard(state.board, 'b'));
                        expect(Math.abs(evaluateBoard(state.board, 'w'))).toBeLessThan(50);
                });

                it('o bot escolhe uma jogada legal e devolve null sem jogadas', () => {
                        jest.spyOn(Math, 'random').mockReturnValue(0);
                        const opening = chooseBotMove(createInitialChessState(), 1);
                        jest.restoreAllMocks();

                        const legal = getAllLegalMoves(createInitialChessState(), 'w');
                        expect(legal.some((move) => move.from.r === opening?.from.r && move.from.c === opening?.from.c)).toBe(true);

                        const mate = stateWith(
                                boardWith([
                                        { pos: { r: 0, c: 7 }, piece: piece('k', 'b') },
                                        { pos: { r: 1, c: 6 }, piece: piece('q', 'w') },
                                        { pos: { r: 2, c: 5 }, piece: piece('k', 'w') },
                                ]),
                                { turn: 'b' }
                        );
                        expect(chooseBotMove(mate, 1)).toBeNull();
                });
        });

        describe('undoLastMove', () => {
                it('desfaz o lance voltando à posição inicial', () => {
                        const played = makeMove(createInitialChessState(), {
                                from: { r: 6, c: 4 },
                                to: { r: 4, c: 4 },
                        });
                        const undone = undoLastMove(played);

                        expect(undone.turn).toBe('w');
                        expect(undone.board[6][4]).toEqual({ type: 'p', color: 'w' });
                        expect(undone.board[4][4]).toBeNull();
                        expect(undone.moveHistory).toEqual([]);
                });
        });
});
