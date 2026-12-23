import {
        BOARD_SIZE,
        BoardData,
        canPlaceShip,
        chooseBotTarget,
        countShipsRemaining,
        createEmptyGrid,
        FLEET_CONFIG,
        formatCoord,
        generateRandomBoard,
        processAttack,
} from './batalhaNavalEngine';

/** Tabuleiro com um navio na horizontal a partir de (0,0). */
function boardWith(size: number): BoardData {
        const grid = createEmptyGrid();
        const coords = Array.from({ length: size }, (_, index) => ({ r: 0, c: index }));
        coords.forEach(({ r, c }) => {
                grid[r][c] = 'ship';
        });

        return {
                grid,
                ships: [{ id: 'test', name: 'Teste', size, coords, hits: 0, sunk: false }],
        };
}

describe('batalhaNavalEngine', () => {
        describe('createEmptyGrid', () => {
                it('monta a grade 8x8 toda vazia e sem linhas compartilhadas', () => {
                        const grid = createEmptyGrid();

                        expect(grid).toHaveLength(BOARD_SIZE);
                        expect(grid.every((line) => line.length === BOARD_SIZE)).toBe(true);
                        expect(grid.flat().every((cell) => cell === 'empty')).toBe(true);

                        grid[0][0] = 'ship';
                        expect(grid[1][0]).toBe('empty');
                });
        });

        describe('canPlaceShip', () => {
                it('aceita navio que cabe na grade', () => {
                        const grid = createEmptyGrid();

                        expect(canPlaceShip(grid, 0, 0, 4, 'H')).toBe(true);
                        expect(canPlaceShip(grid, 3, 7, 4, 'V')).toBe(true);
                        expect(canPlaceShip(grid, 4, 4, 4, 'H')).toBe(true);
                });

                it('recusa navio que passa da borda', () => {
                        const grid = createEmptyGrid();

                        expect(canPlaceShip(grid, 0, 5, 4, 'H')).toBe(false);
                        expect(canPlaceShip(grid, 5, 0, 4, 'V')).toBe(false);
                        expect(canPlaceShip(grid, -1, 0, 2, 'H')).toBe(false);
                });

                it('recusa casa ocupada', () => {
                        const grid = createEmptyGrid();
                        grid[0][2] = 'ship';

                        expect(canPlaceShip(grid, 0, 0, 4, 'H')).toBe(false);
                        expect(canPlaceShip(grid, 0, 0, 2, 'V')).toBe(true);
                });
        });

        describe('generateRandomBoard', () => {
                it('posiciona a frota inteira sem sobreposição', () => {
                        const board = generateRandomBoard();

                        expect(board.ships).toHaveLength(FLEET_CONFIG.length);
                        expect(board.ships.map((ship) => ship.size)).toEqual([4, 3, 2, 2]);

                        const cells = board.ships.flatMap((ship) => ship.coords);
                        expect(cells).toHaveLength(11);
                        expect(new Set(cells.map(({ r, c }) => `${r}:${c}`)).size).toBe(11);

                        for (const { r, c } of cells) {
                                expect(r).toBeGreaterThanOrEqual(0);
                                expect(r).toBeLessThan(BOARD_SIZE);
                                expect(c).toBeGreaterThanOrEqual(0);
                                expect(c).toBeLessThan(BOARD_SIZE);
                                expect(board.grid[r][c]).toBe('ship');
                        }
                });
        });

        describe('processAttack', () => {
                it('marca água e não altera o tabuleiro recebido', () => {
                        const board = boardWith(2);
                        const { updatedBoard, result } = processAttack(board, 4, 4);

                        expect(result).toEqual({ valid: true, hit: false, sunkShip: null, gameOver: false });
                        expect(updatedBoard.grid[4][4]).toBe('miss');
                        expect(board.grid[4][4]).toBe('empty');
                });

                it('conta o acerto no navio', () => {
                        const board = boardWith(2);
                        const { updatedBoard, result } = processAttack(board, 0, 0);

                        expect(result.hit).toBe(true);
                        expect(result.sunkShip).toBeNull();
                        expect(updatedBoard.grid[0][0]).toBe('hit');
                        expect(updatedBoard.ships[0].hits).toBe(1);
                        expect(board.ships[0].hits).toBe(0);
                });

                it('afunda o navio no último acerto e só então encerra o jogo', () => {
                        const board = boardWith(2);
                        const first = processAttack(board, 0, 0);

                        expect(first.result.gameOver).toBe(false);

                        const second = processAttack(first.updatedBoard, 0, 1);

                        expect(second.result.sunkShip?.id).toBe('test');
                        expect(second.updatedBoard.ships[0].sunk).toBe(true);
                        expect(second.result.gameOver).toBe(true);
                        expect(countShipsRemaining(second.updatedBoard)).toBe(0);
                });

                it('recusa tiro repetido no mesmo lugar', () => {
                        const board = boardWith(2);
                        const first = processAttack(board, 0, 0);
                        const again = processAttack(first.updatedBoard, 0, 0);

                        expect(again.result.valid).toBe(false);
                        expect(again.updatedBoard).toBe(first.updatedBoard);
                        expect(again.updatedBoard.ships[0].hits).toBe(1);
                });
        });

        describe('countShipsRemaining', () => {
                it('conta só os navios não afundados', () => {
                        const board = generateRandomBoard();

                        expect(countShipsRemaining(board)).toBe(4);

                        const withSunk = {
                                ...board,
                                ships: board.ships.map((ship, index) => (index === 0 ? { ...ship, sunk: true } : ship)),
                        };

                        expect(countShipsRemaining(withSunk)).toBe(3);
                });
        });

        describe('chooseBotTarget', () => {
                it('atira em casa que ainda não foi atingida', () => {
                        const board = generateRandomBoard();
                        const target = chooseBotTarget(board);

                        expect(['empty', 'ship']).toContain(board.grid[target.r][target.c]);
                });

                it('mira nos vizinhos de um acerto quando o navio ainda está de pé', () => {
                        const board = boardWith(3);
                        board.grid[0][0] = 'hit';
                        board.grid[1][0] = 'miss';
                        board.ships[0].hits = 1;

                        jest.spyOn(Math, 'random').mockReturnValue(0);
                        expect(chooseBotTarget(board)).toEqual({ r: 0, c: 1 });
                        jest.restoreAllMocks();
                });

                it('volta a caçar quando o navio atingido já afundou', () => {
                        const board = boardWith(2);
                        board.grid[0][0] = 'hit';
                        board.grid[0][1] = 'hit';
                        board.ships[0].hits = 2;
                        board.ships[0].sunk = true;

                        const target = chooseBotTarget(board);

                        expect(board.grid[target.r][target.c]).not.toBe('hit');
                });
        });

        describe('formatCoord', () => {
                it('usa letra da coluna e linha a partir de 1', () => {
                        expect(formatCoord(0, 0)).toBe('A1');
                        expect(formatCoord(7, 7)).toBe('H8');
                        expect(formatCoord(2, 3)).toBe('D3');
                });
        });
});
