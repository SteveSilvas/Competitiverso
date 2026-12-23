import {
        TRANCA_CANASTRA_SIZE,
        TRANCA_DEAD_SIZE,
        TRANCA_HAND_SIZE,
        TRANCA_MAX_TURNS,
        TrancaCard,
        TrancaMeld,
        TrancaPlayerState,
        TrancaState,
        TrancaSuit,
        addToMeld,
        cardLabel,
        chooseBotDiscard,
        chooseBotDraw,
        createInitialTrancaState,
        createMeld,
        createTrancaDeck,
        discardCard,
        drawFromDeck,
        hasCanastra,
        isBlackThree,
        isDiscardLocked,
        isRedThree,
        meldPoints,
        playBotTurn,
        scoreOf,
        sortHand,
        startNextHand,
        takeDeadPile,
        takeDiscard,
        validateSequence,
} from './trancaEngine';

let seq = 0;
const RANKS: Record<number, string> = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };

function card(suit: TrancaSuit, rank: number, points = 5): TrancaCard {
        seq += 1;
        return {
                id: `${suit}-${rank}-${seq}`,
                suit,
                rank,
                label: suit === 'JOKER' ? '★' : (RANKS[rank] ?? String(rank)),
                points,
                isWild: rank === 2 || suit === 'JOKER',
        };
}

const wild = (suit: TrancaSuit = '♥') => card(suit, 2, 20);

function emptyPlayer(over: Partial<TrancaPlayerState> = {}): TrancaPlayerState {
        return { hand: [], melds: [], redThrees: [], gotDead: false, ...over };
}

function meld(cards: TrancaCard[], over: Partial<TrancaMeld> = {}): TrancaMeld {
        return {
                id: `meld-${seq}-${Math.random()}`,
                suit: cards[0].suit,
                cards,
                isClean: cards.every((item) => !item.isWild),
                isCanastra: cards.length >= TRANCA_CANASTRA_SIZE,
                ...over,
        };
}

function table(overrides: Partial<TrancaState> = {}): TrancaState {
        return {
                deck: [card('♣', 9), card('♣', 10)],
                discard: [card('♥', 5)],
                deadPiles: [[], []],
                player: emptyPlayer({ hand: [card('♠', 5), card('♠', 6), card('♠', 7)] }),
                bot: emptyPlayer({ hand: [card('♦', 5), card('♦', 6), card('♦', 7)] }),
                turn: 'PLAYER',
                phase: 'PLAY',
                winner: null,
                winReason: '',
                lastAction: '',
                lastDrawnId: null,
                turns: 0,
                playerWins: 0,
                botWins: 0,
                ...overrides,
        };
}

describe('trancaEngine', () => {
        describe('baralho', () => {
                it('monta dois baralhos com quatro coringas', () => {
                        const deck = createTrancaDeck();

                        expect(deck).toHaveLength(108);
                        expect(new Set(deck.map((item) => item.id)).size).toBe(108);
                        expect(deck.filter((item) => item.suit === 'JOKER')).toHaveLength(4);
                        expect(deck.every((item) => item.isWild === (item.rank === 2 || item.suit === 'JOKER'))).toBe(true);
                });

                it('pontua o vermelho 3, o coringa e o ás', () => {
                        const deck = createTrancaDeck();

                        expect(deck.find((item) => item.rank === 3 && item.suit === '♥')?.points).toBe(100);
                        expect(deck.find((item) => item.rank === 3 && item.suit === '♠')?.points).toBe(10);
                        expect(deck.find((item) => item.rank === 2)?.points).toBe(20);
                        expect(deck.find((item) => item.suit === 'JOKER')?.points).toBe(50);
                });

                it('nomeia as cartas e ordena a mão por naipe e valor', () => {
                        expect(cardLabel(card('♠', 1))).toBe('A♠');
                        expect(cardLabel(card('JOKER', 0))).toBe('★');

                        const hand = [card('♦', 5), card('♠', 3), card('♥', 1)];
                        expect(sortHand(hand).map((item) => item.suit)).toEqual(['♠', '♥', '♦']);
                });

                it('reconhece os vermelhos 3 e os pretos 3', () => {
                        expect(isRedThree(card('♥', 3))).toBe(true);
                        expect(isRedThree(card('♦', 3))).toBe(true);
                        expect(isRedThree(card('♠', 3))).toBe(false);
                        expect(isBlackThree(card('♣', 3))).toBe(true);
                        expect(isBlackThree(card('♥', 3))).toBe(false);
                });
        });

        describe('createInitialTrancaState', () => {
                it('dá 11 cartas para cada lado, dois mortos e um lixo', () => {
                        const state = createInitialTrancaState();

                        expect(state.player.hand).toHaveLength(TRANCA_HAND_SIZE);
                        expect(state.bot.hand).toHaveLength(TRANCA_HAND_SIZE);
                        expect(state.deadPiles[0]).toHaveLength(TRANCA_DEAD_SIZE);
                        expect(state.deadPiles[1]).toHaveLength(TRANCA_DEAD_SIZE);
                        expect(state.discard).toHaveLength(1);
                        expect(isRedThree(state.discard[0])).toBe(false);
                        expect(state.turn).toBe('PLAYER');
                        expect(state.phase).toBe('DRAW');
                });

                it('tira os vermelhos 3 da mão', () => {
                        const state = createInitialTrancaState();

                        expect(state.player.hand.some(isRedThree)).toBe(false);
                        expect(state.bot.hand.some(isRedThree)).toBe(false);
                });
        });

        describe('validateSequence', () => {
                it('aceita três cartas seguidas do mesmo naipe', () => {
                        const check = validateSequence([card('♠', 7), card('♠', 5), card('♠', 6)]);

                        expect(check.valid).toBe(true);
                        expect(check.isClean).toBe(true);
                        expect(check.sortedCards.map((item) => item.rank)).toEqual([5, 6, 7]);
                });

                it('usa um curinga para fechar buraco e marca o jogo como sujo', () => {
                        const check = validateSequence([card('♠', 5), wild('♠'), card('♠', 7)]);

                        expect(check.valid).toBe(true);
                        expect(check.isClean).toBe(false);
                        expect(check.sortedCards[1].isWild).toBe(true);
                });

                it('recusa o 3, dois curingas, naipes diferentes e menos de três cartas', () => {
                        expect(validateSequence([card('♠', 3), card('♠', 4), card('♠', 5)]).valid).toBe(false);
                        expect(validateSequence([card('♠', 5), wild('♥'), wild('♦')]).valid).toBe(false);
                        expect(validateSequence([card('♠', 5), card('♠', 6), card('♥', 7)]).valid).toBe(false);
                        expect(validateSequence([card('♠', 5), card('♠', 6)]).valid).toBe(false);
                        expect(validateSequence([card('♠', 5), wild('♥')]).valid).toBe(false);
                });

                it('aceita Ás no fim da sequência', () => {
                        const check = validateSequence([card('♠', 12), card('♠', 13), card('♠', 1)]);

                        expect(check.valid).toBe(true);
                });

                it('põe o curinga no fim da sequência quando não há buraco', () => {
                        const check = validateSequence([card('♠', 5), card('♠', 6), wild('♥')]);

                        expect(check.valid).toBe(true);
                        expect(check.sortedCards[2].isWild).toBe(true);
                });
        });

        describe('pontuação', () => {
                it('soma jogos, vermelhos 3 e desconta a mão', () => {
                        const clean = meld([card('♠', 5), card('♠', 6), card('♠', 7)]);
                        const canastra = meld(Array.from({ length: 7 }, (_, index) => card('♥', index + 4, 5)), {
                                isCanastra: true,
                                isClean: true,
                        });

                        expect(meldPoints(clean)).toBe(15);
                        expect(meldPoints(canastra)).toBe(7 * 5 + 200);
                        expect(meldPoints({ ...canastra, isClean: false })).toBe(7 * 5 + 100);

                        const player = emptyPlayer({
                                melds: [clean],
                                redThrees: [card('♦', 3, 100)],
                                hand: [card('♣', 9, 10)],
                        });
                        expect(scoreOf(player)).toBe(15 + 100 - 10);
                });

                it('detecta canastra na mesa', () => {
                        const cards = Array.from({ length: 7 }, (_, index) => card('♠', index + 4));
                        expect(hasCanastra(emptyPlayer({ melds: [meld(cards)] }))).toBe(true);
                        expect(hasCanastra(emptyPlayer({ melds: [meld(cards.slice(0, 3))] }))).toBe(false);
                });
        });

        describe('lixo trancado', () => {
                it('trava com 3 preto, curinga ou lixo vazio', () => {
                        expect(isDiscardLocked([])).toBe(true);
                        expect(isDiscardLocked([card('♠', 3)])).toBe(true);
                        expect(isDiscardLocked([wild()])).toBe(true);
                        expect(isDiscardLocked([card('♥', 3)])).toBe(false);
                        expect(isDiscardLocked([card('♦', 7)])).toBe(false);
                });
        });

        describe('compras', () => {
                it('compra do monte e entra na fase de jogar', () => {
                        const state = drawFromDeck(table({ phase: 'DRAW' }), 'PLAYER');

                        expect(state.phase).toBe('PLAY');
                        expect(state.player.hand).toHaveLength(4);
                        expect(state.deck).toHaveLength(1);
                        expect(state.lastDrawnId).not.toBeNull();
                });

                it('recusa compra fora da vez', () => {
                        const state = table({ phase: 'DRAW' });

                        expect(drawFromDeck(state, 'BOT')).toBe(state);
                });

                it('pega o lixo inteiro quando ele está liberado', () => {
                        const state = takeDiscard(
                                table({ phase: 'DRAW', discard: [card('♥', 5), card('♦', 8)] }),
                                'PLAYER'
                        );

                        expect(state.player.hand).toHaveLength(5);
                        expect(state.discard).toEqual([]);
                        expect(state.phase).toBe('PLAY');
                });

                it('recusa o lixo trancado e o que está vazio', () => {
                        const locked = table({ phase: 'DRAW', discard: [card('♠', 3)] });
                        const empty = table({ phase: 'DRAW', discard: [] });

                        expect(takeDiscard(locked, 'PLAYER')).toBe(locked);
                        expect(takeDiscard(empty, 'PLAYER')).toBe(empty);
                });

                it('só pega o morto depois de baixar canastra', () => {
                        const dead = [card('♣', 4), card('♣', 5)];
                        const semCanastra = table({ phase: 'DRAW', deadPiles: [dead, []] });
                        const canastraCards = Array.from({ length: 7 }, (_, index) => card('♠', index + 4));
                        const comCanastra = table({
                                phase: 'DRAW',
                                deadPiles: [dead, []],
                                player: emptyPlayer({ melds: [meld(canastraCards)] }),
                        });

                        expect(takeDeadPile(semCanastra, 'PLAYER')).toBe(semCanastra);

                        const taken = takeDeadPile(comCanastra, 'PLAYER');
                        expect(taken.player.hand).toHaveLength(2);
                        expect(taken.player.gotDead).toBe(true);
                        expect(taken.deadPiles[0]).toEqual([]);
                });
        });

        describe('jogos na mesa', () => {
                it('baixa um jogo válido e mantém a sobra na mão', () => {
                        const state = table();
                        const played = createMeld(state, 'PLAYER', state.player.hand.map((item) => item.id));

                        expect(played.lastAction).toContain('Para bater você precisa de uma canastra');
                        expect(played.player.melds).toEqual([]);
                });

                it('baixa três cartas deixando sobra na mão', () => {
                        const state = table({
                                player: emptyPlayer({
                                        hand: [card('♠', 5), card('♠', 6), card('♠', 7), card('♥', 9), card('♥', 10)],
                                }),
                        });
                        const played = createMeld(state, 'PLAYER', state.player.hand.slice(0, 3).map((item) => item.id));

                        expect(played.player.melds).toHaveLength(1);
                        expect(played.player.melds[0].cards).toHaveLength(3);
                        expect(played.player.hand).toHaveLength(2);
                        expect(played.lastAction).toContain('Você baixou');
                });

                it('recusa jogo inválido sem alterar a mesa', () => {
                        const state = table({
                                player: emptyPlayer({ hand: [card('♠', 5), card('♥', 6), card('♦', 7), card('♣', 9)] }),
                        });
                        const played = createMeld(state, 'PLAYER', state.player.hand.slice(0, 3).map((item) => item.id));

                        expect(played.player.melds).toEqual([]);
                        expect(played.lastAction).toContain('Jogo inválido');
                });

                it('bate ao baixar canastra com a mão toda', () => {
                        const hand = Array.from({ length: 7 }, (_, index) => card('♠', index + 4));
                        const state = table({ player: emptyPlayer({ hand }) });
                        const played = createMeld(state, 'PLAYER', hand.map((item) => item.id));

                        expect(played.phase).toBe('GAMEOVER');
                        expect(played.winner).toBe('PLAYER');
                        expect(played.playerWins).toBe(1);
                        expect(played.player.melds[0].isCanastra).toBe(true);
                });

                it('acrescenta carta a um jogo já baixado', () => {
                        const base = [card('♠', 5), card('♠', 6), card('♠', 7)];
                        const extra = card('♠', 8);
                        const state = table({
                                player: emptyPlayer({ hand: [extra, card('♥', 9), card('♥', 10)], melds: [meld(base)] }),
                        });
                        const played = addToMeld(state, 'PLAYER', state.player.melds[0].id, [extra.id]);

                        expect(played.player.melds[0].cards).toHaveLength(4);
                        expect(played.player.hand).toHaveLength(2);
                        expect(played.lastAction).toContain('acrescentou');
                });

                it('não aceita carta que fura a sequência', () => {
                        const base = [card('♠', 5), card('♠', 6), card('♠', 7)];
                        const extra = card('♥', 9);
                        const state = table({
                                player: emptyPlayer({ hand: [extra, card('♥', 10), card('♥', 11)], melds: [meld(base)] }),
                        });
                        const played = addToMeld(state, 'PLAYER', state.player.melds[0].id, [extra.id]);

                        expect(played.lastAction).toContain('não continuam esse jogo');
                        expect(played.player.melds[0].cards).toHaveLength(3);
                });
        });

        describe('descarte', () => {
                it('descarta, passa a vez e conta a jogada', () => {
                        const state = table({
                                player: emptyPlayer({ hand: [card('♥', 9), card('♥', 10), card('♦', 4)] }),
                        });
                        const played = discardCard(state, 'PLAYER', state.player.hand[0].id);

                        expect(played.player.hand).toHaveLength(2);
                        expect(played.discard).toHaveLength(2);
                        expect(played.turn).toBe('BOT');
                        expect(played.phase).toBe('DRAW');
                        expect(played.turns).toBe(1);
                });

                it('avisa quando o lixo fica trancado', () => {
                        const state = table({
                                player: emptyPlayer({ hand: [wild('♥'), card('♥', 10), card('♦', 4)] }),
                        });
                        const played = discardCard(state, 'PLAYER', state.player.hand[0].id);

                        expect(played.lastAction).toContain('Lixo trancado');
                });

                it('bate ao descartar a última carta com canastra na mesa', () => {
                        const canastraCards = Array.from({ length: 7 }, (_, index) => card('♠', index + 4));
                        const last = card('♦', 4);
                        const state = table({
                                player: emptyPlayer({ hand: [last], melds: [meld(canastraCards)] }),
                        });
                        const played = discardCard(state, 'PLAYER', last.id);

                        expect(played.phase).toBe('GAMEOVER');
                        expect(played.winner).toBe('PLAYER');
                });

                it('encerra por pontos quando bate sem canastra', () => {
                        const last = card('♦', 4);
                        const state = table({ player: emptyPlayer({ hand: [last] }) });
                        const played = discardCard(state, 'PLAYER', last.id);

                        expect(played.phase).toBe('GAMEOVER');
                        expect(played.winReason).toContain('Sem canastra');
                });

                it('encerra por pontos no limite de jogadas', () => {
                        const state = table({
                                turns: TRANCA_MAX_TURNS - 1,
                                player: emptyPlayer({ hand: [card('♥', 9), card('♥', 10)] }),
                        });
                        const played = discardCard(state, 'PLAYER', state.player.hand[0].id);

                        expect(played.phase).toBe('GAMEOVER');
                        expect(played.winReason).toContain('Limite de jogadas');
                });
        });

        describe('fim de mão', () => {
                it('distribui cartas novas mantendo o placar', () => {
                        const next = startNextHand({ ...table(), playerWins: 2, botWins: 1 });

                        expect(next.playerWins).toBe(2);
                        expect(next.botWins).toBe(1);
                        expect(next.player.hand).toHaveLength(TRANCA_HAND_SIZE);
                        expect(next.phase).toBe('DRAW');
                        expect(next.winner).toBeNull();
                });
        });

        describe('bot', () => {
                it('pega o morto quando já tem canastra', () => {
                        const canastraCards = Array.from({ length: 7 }, (_, index) => card('♦', index + 4));
                        const state = table({
                                phase: 'DRAW',
                                turn: 'BOT',
                                deadPiles: [[], [card('♣', 4)]],
                                bot: emptyPlayer({ melds: [meld(canastraCards)] }),
                        });

                        expect(chooseBotDraw(state)).toBe('DEAD');
                });

                it('pega o lixo quando o topo serve num jogo', () => {
                        const base = [card('♦', 5), card('♦', 6), card('♦', 7)];
                        const state = table({
                                phase: 'DRAW',
                                discard: [card('♦', 8)],
                                bot: emptyPlayer({ hand: [card('♣', 9)], melds: [meld(base)] }),
                        });

                        expect(chooseBotDraw(state)).toBe('DISCARD');
                });

                it('compra do monte quando nada ajuda', () => {
                        const state = table({
                                phase: 'DRAW',
                                discard: [card('♦', 13)],
                                bot: emptyPlayer({ hand: [card('♣', 9), card('♣', 4)] }),
                        });

                        expect(chooseBotDraw(state)).toBe('DECK');
                });

                it('não descarta a carta recém-comprada', () => {
                        const drawn = card('♦', 4);
                        const state = table({
                                turn: 'BOT',
                                lastDrawnId: drawn.id,
                                bot: emptyPlayer({ hand: [drawn, card('♣', 9), card('♣', 4)] }),
                        });

                        expect(chooseBotDiscard(state)).not.toBe(drawn.id);
                });

                it('joga o turno completo: compra, baixa o jogo e descarta', () => {
                        const state = table({
                                phase: 'DRAW',
                                turn: 'BOT',
                                deck: [card('♣', 13), card('♣', 12)],
                                discard: [card('♥', 13)],
                                bot: emptyPlayer({
                                        hand: [card('♦', 5), card('♦', 6), card('♦', 7), card('♠', 13), card('♠', 12)],
                                }),
                        });
                        const played = playBotTurn(state);

                        expect(played.bot.melds).toHaveLength(1);
                        expect(played.bot.hand.length).toBeLessThan(6);
                        expect(played.turn).toBe('PLAYER');
                        expect(played.phase).toBe('DRAW');
                });

                it('não age fora da vez do bot nem fora da fase de compra', () => {
                        const state = table({ phase: 'DRAW', turn: 'PLAYER' });
                        const playing = table({ turn: 'BOT', phase: 'PLAY' });

                        expect(playBotTurn(state)).toBe(state);
                        expect(playBotTurn(playing)).toBe(playing);
                });

                it('descarta a carta menos útil da mão', () => {
                        const loose = card('♣', 13);
                        const state = table({
                                turn: 'BOT',
                                bot: emptyPlayer({ hand: [card('♦', 5), card('♦', 6), card('♦', 7), loose] }),
                        });

                        expect(chooseBotDiscard(state)).toBe(loose.id);
                });
        });
});
