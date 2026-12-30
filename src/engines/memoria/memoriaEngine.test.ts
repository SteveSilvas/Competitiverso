import {
        MemoriaMemory,
        MemoriaState,
        canFlipCard,
        chooseMemoriaMove,
        createMemoriaState,
        flipCard,
        isMemoriaOver,
        memoriaWinner,
        nextMemoriaStarter,
        pickMemoriaStarter,
        rememberRevealed,
        resolveMemoria,
} from './memoriaEngine';

/** Ids das duas cartas com a mesma face. */
function idsOfPair(state: MemoriaState, face: number): [number, number] {
        const ids = state.cards.filter((card) => card.face === face).map((card) => card.id);
        return [ids[0], ids[1]];
}

/** Turno do jogador 0 abrindo o par inteiro. */
function openPair(state: MemoriaState, face: number): MemoriaState {
        const [first, second] = idsOfPair(state, face);
        return flipCard(flipCard(state, first), second);
}

describe('memoriaEngine', () => {
        describe('createMemoriaState', () => {
                it('monta duas cartas de cada face', () => {
                        const state = createMemoriaState(6);

                        expect(state.cards).toHaveLength(12);
                        for (let face = 0; face < 6; face++) {
                                expect(state.cards.filter((card) => card.face === face)).toHaveLength(2);
                        }
                        expect(state.open).toEqual([]);
                        expect(state.score).toEqual([0, 0]);
                        expect(state.moves).toBe(0);
                });

                it('começa no jogador 1 e aceita quem abre a partida', () => {
                        expect(createMemoriaState(6).turn).toBe(0);
                        expect(createMemoriaState(6, () => 0.5, 1).turn).toBe(1);
                });

                it('embaralha com o random recebido', () => {
                        const first = createMemoriaState(6, () => 0.1);
                        const second = createMemoriaState(6, () => 0.9);

                        expect(first.cards.map((card) => card.face)).not.toEqual(second.cards.map((card) => card.face));
                });
        });

        describe('canFlipCard', () => {
                it('aceita carta livre e recusa a que já está aberta', () => {
                        const state = createMemoriaState(3);
                        const opened = flipCard(state, 0);

                        expect(canFlipCard(state, 0)).toBe(true);
                        expect(canFlipCard(opened, 0)).toBe(false);
                        expect(canFlipCard(opened, 1)).toBe(true);
                });

                it('recusa com duas cartas na mesa esperando o resolve', () => {
                        const state = openPair(createMemoriaState(3), 0);

                        expect(state.pending).toBe(true);
                        expect(canFlipCard(state, 5)).toBe(false);
                });

                it('recusa carta já casada e id inexistente', () => {
                        const state = resolveMemoria(openPair(createMemoriaState(2), 0));
                        const [matched] = idsOfPair(state, 0);

                        expect(state.cards[matched].matched).toBe(true);
                        expect(canFlipCard(state, matched)).toBe(false);
                        expect(canFlipCard(state, 99)).toBe(false);
                });
        });

        describe('flipCard', () => {
                it('abre a carta e só liga o pending na segunda', () => {
                        const state = createMemoriaState(3);
                        const first = flipCard(state, 1);

                        expect(first.open).toEqual([1]);
                        expect(first.pending).toBe(false);

                        const second = flipCard(first, 2);
                        expect(second.open).toEqual([1, 2]);
                        expect(second.pending).toBe(true);
                });

                it('devolve o mesmo estado quando a carta não pode ser aberta', () => {
                        const state = flipCard(createMemoriaState(3), 1);

                        expect(flipCard(state, 1)).toBe(state);
                });
        });

        describe('resolveMemoria', () => {
                it('mantém a vez e conta o par quando acerta', () => {
                        const state = resolveMemoria(openPair(createMemoriaState(3), 0));

                        expect(state.score).toEqual([1, 0]);
                        expect(state.turn).toBe(0);
                        expect(state.moves).toBe(1);
                        expect(state.cards.filter((card) => card.matched)).toHaveLength(2);
                        expect(state.lastPair).toHaveLength(2);
                        expect(state.open).toEqual([]);
                        expect(state.pending).toBe(false);
                });

                it('passa a vez e vira as cartas quando erra', () => {
                        const state = createMemoriaState(3);
                        const wrong = flipCard(flipCard(state, idsOfPair(state, 0)[0]), idsOfPair(state, 1)[0]);
                        const resolved = resolveMemoria(wrong);

                        expect(resolved.score).toEqual([0, 0]);
                        expect(resolved.turn).toBe(1);
                        expect(resolved.moves).toBe(1);
                        expect(resolved.cards.some((card) => card.matched)).toBe(false);
                        expect(resolved.open).toEqual([]);
                        expect(resolved.lastPair).toBeNull();
                });

                it('não faz nada sem duas cartas abertas', () => {
                        const state = createMemoriaState(3);
                        const oneOpen = flipCard(state, 0);

                        expect(resolveMemoria(state)).toBe(state);
                        expect(resolveMemoria(oneOpen)).toBe(oneOpen);
                });
        });

        describe('fim de partida', () => {
                const finished = (score: [number, number]) => {
                        let state = createMemoriaState(1);
                        state = resolveMemoria(openPair(state, 0));
                        return { ...state, score };
                };

                it('só termina com todas as cartas casadas', () => {
                        const state = createMemoriaState(3);

                        expect(isMemoriaOver(state)).toBe(false);
                        expect(memoriaWinner(state)).toBeNull();
                        expect(isMemoriaOver(finished([1, 0]))).toBe(true);
                });

                it('aponta o vencedor ou o empate', () => {
                        expect(memoriaWinner(finished([2, 1]))).toBe(0);
                        expect(memoriaWinner(finished([1, 3]))).toBe(1);
                        expect(memoriaWinner(finished([2, 2]))).toBe('DRAW');
                });
        });

        describe('chooseMemoriaMove', () => {
                it('devolve null quando sobra menos de duas cartas', () => {
                        let state = createMemoriaState(1);
                        state = resolveMemoria(openPair(state, 0));

                        expect(chooseMemoriaMove(state, new Map())).toBeNull();
                });

                it('usa um par que memorizou quando não esquece', () => {
                        const state = createMemoriaState(4);
                        const pair = idsOfPair(state, 2);
                        const memory: MemoriaMemory = new Map([[2, pair]]);

                        expect(chooseMemoriaMove(state, memory, { random: () => 0, forgetChance: 0 })).toEqual(pair);
                });

                it('não usa a memória quando esquece', () => {
                        const state = createMemoriaState(4);
                        const pair = idsOfPair(state, 2);
                        const memory: MemoriaMemory = new Map([[2, pair]]);

                        const move = chooseMemoriaMove(state, memory, { random: () => 0, forgetChance: 1 });

                        expect(move).not.toEqual(pair);
                        expect(move).toHaveLength(2);
                        expect(new Set(move).size).toBe(2);
                });

                it('devolve sempre duas cartas livres e distintas', () => {
                        const state = flipCard(createMemoriaState(5), 3);
                        const move = chooseMemoriaMove(state, new Map(), { random: () => 0.42 })!;

                        expect(move).toHaveLength(2);
                        expect(move[0]).not.toBe(move[1]);
                        expect(move).not.toContain(3);
                        expect(state.cards[move[0]].matched).toBe(false);
                        expect(state.cards[move[1]].matched).toBe(false);
                });

                it('rememberRevealed guarda as cartas abertas e as casadas', () => {
                        const opened = flipCard(createMemoriaState(3), 0);
                        const memory: MemoriaMemory = new Map();
                        rememberRevealed(memory, opened);

                        expect(memory.get(opened.cards[0].face)).toEqual([0]);

                        const matched = resolveMemoria(openPair(createMemoriaState(3), 1));
                        rememberRevealed(memory, matched);
                        expect(memory.get(1)).toEqual(idsOfPair(matched, 1));
                });
        });

        describe('quem começa a próxima partida', () => {
                /** Partida com todas as cartas casadas e o placar dado. */
                function terminada(score: [number, number]): MemoriaState {
                        const state = createMemoriaState(2, () => 0.5);
                        return { ...state, cards: state.cards.map((card) => ({ ...card, matched: true })), score };
                }

                it('a sala sorteia o primeiro a jogar', () => {
                        expect(pickMemoriaStarter(() => 0.2)).toBe(0);
                        expect(pickMemoriaStarter(() => 0.8)).toBe(1);
                });

                it('quem venceu abre a seguinte', () => {
                        expect(nextMemoriaStarter(terminada([2, 0]), 1)).toBe(0);
                        expect(nextMemoriaStarter(terminada([0, 2]), 0)).toBe(1);
                });

                it('no empate começa quem não começou', () => {
                        expect(nextMemoriaStarter(terminada([1, 1]), 0)).toBe(1);
                        expect(nextMemoriaStarter(terminada([1, 1]), 1)).toBe(0);
                });
        });

});
