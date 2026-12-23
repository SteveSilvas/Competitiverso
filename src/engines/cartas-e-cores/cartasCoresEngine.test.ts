import {
        CARTAS_CORES_HAND_SIZE,
        CARTAS_CORES_MATCH_HANDS,
        Carta,
        CartaCor,
        CartaTipo,
        CartasCoresState,
        botTurn,
        canPlayCard,
        cardLabel,
        colorName,
        createCartasCoresState,
        createDeck,
        isWild,
        passAs,
        playableCards,
        playCardAs,
        chooseColorAs,
        drawAs,
        startNextHand,
        topCard,
} from './cartasCoresEngine';

let seq = 0;
function card(color: CartaCor | null, kind: CartaTipo, value?: number): Carta {
        seq += 1;
        return { id: `t${seq}`, color, kind, value };
}

const number = (color: CartaCor, value: number) => card(color, 'NUMERO', value);

function table(overrides: Partial<CartasCoresState> = {}): CartasCoresState {
        return {
                deck: [number('INDIGO', 9), number('TURQUESA', 2)],
                discard: [number('CORAL', 5)],
                hands: {
                        PLAYER: [number('CORAL', 1), number('AMBAR', 3)],
                        BOT: [number('CORAL', 7), number('INDIGO', 4)],
                },
                turn: 'PLAYER',
                phase: 'TURN',
                activeColor: 'CORAL',
                choosingPlayer: null,
                pendingCardId: null,
                drawnCardId: null,
                handsWon: { PLAYER: 0, BOT: 0 },
                handNumber: 1,
                winner: null,
                matchWinner: null,
                lastAction: '',
                ...overrides,
        };
}

describe('cartasCoresEngine', () => {
        describe('baralho', () => {
                it('monta as 108 cartas sem repetir id', () => {
                        const deck = createDeck();

                        expect(deck).toHaveLength(108);
                        expect(new Set(deck.map((item) => item.id)).size).toBe(108);
                        expect(deck.filter(isWild)).toHaveLength(8);
                        expect(deck.filter((item) => item.color === 'CORAL')).toHaveLength(25);
                });

                it('nomeia as cartas e as cores', () => {
                        expect(cardLabel(number('CORAL', 7))).toBe('7');
                        expect(cardLabel(card('CORAL', 'PULAR'))).toBe('Pular');
                        expect(cardLabel(card('CORAL', 'ESPELHAR'))).toBe('Espelhar');
                        expect(cardLabel(card('CORAL', 'COMPRAR_DOIS'))).toBe('+2');
                        expect(cardLabel(card(null, 'CORINGA'))).toBe('Coringa');
                        expect(cardLabel(card(null, 'CORINGA_MAIS_QUATRO'))).toBe('+4');
                        expect(colorName('AMBAR')).toBe('âmbar');
                });

                it('reconhece os curingas', () => {
                        expect(isWild(card(null, 'CORINGA'))).toBe(true);
                        expect(isWild(card(null, 'CORINGA_MAIS_QUATRO'))).toBe(true);
                        expect(isWild(number('CORAL', 1))).toBe(false);
                });
        });

        describe('createCartasCoresState', () => {
                it('distribui 7 cartas e abre a mesa com carta de cor', () => {
                        const state = createCartasCoresState();

                        expect(state.hands.PLAYER).toHaveLength(CARTAS_CORES_HAND_SIZE);
                        expect(state.hands.BOT).toHaveLength(CARTAS_CORES_HAND_SIZE);
                        expect(state.discard).toHaveLength(1);
                        expect(isWild(topCard(state))).toBe(false);
                        expect(state.deck).toHaveLength(108 - CARTAS_CORES_HAND_SIZE * 2 - 1);
                        expect(state.turn).toBe('PLAYER');
                });
        });

        describe('canPlayCard', () => {
                it('aceita carta da cor da mesa ou do mesmo número', () => {
                        const state = table();

                        expect(canPlayCard(state, number('CORAL', 9))).toBe(true);
                        expect(canPlayCard(state, number('INDIGO', 5))).toBe(true);
                        expect(canPlayCard(state, number('INDIGO', 6))).toBe(false);
                });

                it('aceita carta de ação igual à da mesa', () => {
                        const state = table({ discard: [card('CORAL', 'PULAR')] });

                        expect(canPlayCard(state, card('INDIGO', 'PULAR'))).toBe(true);
                        expect(canPlayCard(state, card('INDIGO', 'ESPELHAR'))).toBe(false);
                });

                it('coringa vale sempre e o +4 só sem carta da cor', () => {
                        const comCor = table();
                        const semCor = table({ hands: { PLAYER: [number('AMBAR', 3)], BOT: [] } });

                        expect(canPlayCard(comCor, card(null, 'CORINGA'))).toBe(true);
                        expect(canPlayCard(comCor, card(null, 'CORINGA_MAIS_QUATRO'))).toBe(false);
                        expect(canPlayCard(semCor, card(null, 'CORINGA_MAIS_QUATRO'))).toBe(true);
                });

                it('filtra as cartas jogáveis da mão', () => {
                        const state = table();

                        expect(playableCards(state)).toEqual([state.hands.PLAYER[0]]);
                });
        });

        describe('jogadas', () => {
                it('descarta a carta e passa a vez', () => {
                        const state = table();
                        const played = playCardAs(state, 'PLAYER', state.hands.PLAYER[0].id);

                        expect(played.discard).toHaveLength(2);
                        expect(played.hands.PLAYER).toHaveLength(1);
                        expect(played.turn).toBe('BOT');
                        expect(played.lastAction).toContain('Você jogou 1');
                });

                it('recusa carta que não combina e jogada fora da vez', () => {
                        const state = table();
                        const offColor = state.hands.PLAYER[1].id;

                        expect(playCardAs(state, 'PLAYER', offColor)).toBe(state);
                        expect(playCardAs(state, 'BOT', state.hands.BOT[0].id)).toBe(state);
                });

                it('espelhar e pular mantêm a vez de quem jogou', () => {
                        const jogar = card('CORAL', 'PULAR');
                        const state = table({ hands: { PLAYER: [jogar, number('CORAL', 2)], BOT: [] } });
                        const played = playCardAs(state, 'PLAYER', jogar.id);

                        expect(played.turn).toBe('PLAYER');
                        expect(played.lastAction).toContain('perde a vez');
                });

                it('+2 faz o adversário comprar duas e perde a vez dele', () => {
                        const dois = card('CORAL', 'COMPRAR_DOIS');
                        const state = table({ hands: { PLAYER: [dois, number('CORAL', 2)], BOT: [] } });
                        const played = playCardAs(state, 'PLAYER', dois.id);

                        expect(played.hands.BOT).toHaveLength(2);
                        expect(played.deck).toHaveLength(0);
                        expect(played.turn).toBe('PLAYER');
                        expect(played.lastAction).toContain('+2');
                });

                it('coringa abre a escolha de cor e o +4 faz comprar quatro', () => {
                        const coringa = card(null, 'CORINGA');
                        const state = table({ hands: { PLAYER: [coringa, number('CORAL', 2)], BOT: [] } });
                        const choosing = playCardAs(state, 'PLAYER', coringa.id);

                        expect(choosing.phase).toBe('CHOOSING_COLOR');
                        expect(choosing.pendingCardId).toBe(coringa.id);

                        const played = chooseColorAs(choosing, 'PLAYER', 'TURQUESA');

                        expect(played.activeColor).toBe('TURQUESA');
                        expect(played.turn).toBe('BOT');
                        expect(played.lastAction).toContain('turquesa');
                });

                it('+4 compra quatro para o adversário', () => {
                        const quatro = card(null, 'CORINGA_MAIS_QUATRO');
                        const state = table({
                                hands: { PLAYER: [quatro, number('AMBAR', 2)], BOT: [] },
                                deck: [number('INDIGO', 1), number('INDIGO', 2), number('INDIGO', 3), number('INDIGO', 4)],
                        });
                        const choosing = playCardAs(state, 'PLAYER', quatro.id);
                        const played = chooseColorAs(choosing, 'PLAYER', 'CORAL');

                        expect(played.hands.BOT).toHaveLength(4);
                        expect(played.turn).toBe('PLAYER');
                });

                it('não deixa o adversário escolher a cor do curinga', () => {
                        const coringa = card(null, 'CORINGA');
                        const choosing = playCardAs(
                                table({ hands: { PLAYER: [coringa], BOT: [] } }),
                                'PLAYER',
                                coringa.id
                        );

                        expect(chooseColorAs(choosing, 'BOT', 'CORAL')).toBe(choosing);
                });
        });

        describe('compra e passe', () => {
                it('compra carta jogável e pode escolher entre jogar ou passar', () => {
                        const state = table({ deck: [number('CORAL', 8)] });
                        const drawn = drawAs(state, 'PLAYER');

                        expect(drawn.hands.PLAYER).toHaveLength(3);
                        expect(drawn.drawnCardId).toBe(drawn.hands.PLAYER[2].id);
                        expect(drawn.turn).toBe('PLAYER');

                        expect(passAs(drawn, 'PLAYER').turn).toBe('BOT');
                        expect(passAs(drawn, 'PLAYER').drawnCardId).toBeNull();
                });

                it('compra carta que não serve e passa a vez na hora', () => {
                        const state = table({ discard: [card('CORAL', 'PULAR')], deck: [number('INDIGO', 8)] });
                        const drawn = drawAs(state, 'PLAYER');

                        expect(drawn.drawnCardId).toBeNull();
                        expect(drawn.turn).toBe('BOT');
                        expect(drawn.lastAction).toContain('passou a vez');
                });

                it('não compra duas vezes no mesmo turno nem sem ser a vez', () => {
                        const state = table({ deck: [number('CORAL', 8)] });
                        const drawn = drawAs(state, 'PLAYER');
                        const notMyTurn = table({ turn: 'BOT' });

                        expect(drawAs(drawn, 'PLAYER')).toBe(drawn);
                        expect(drawAs(notMyTurn, 'PLAYER')).toBe(notMyTurn);
                });

                it('só passa depois de comprar', () => {
                        const state = table();

                        expect(passAs(state, 'PLAYER')).toBe(state);
                });

                it('avisa quando o monte acabou', () => {
                        const state = table({ deck: [], discard: [number('CORAL', 5)], hands: { PLAYER: [], BOT: [] } });
                        const drawn = drawAs(state, 'PLAYER');

                        expect(drawn.turn).toBe('BOT');
                        expect(drawn.lastAction).toContain('monte acabou');
                });
        });

        describe('fim de mão e de partida', () => {
                it('bater a mão soma uma vitória e abre o intervalo', () => {
                        const ultima = number('CORAL', 3);
                        const state = table({ hands: { PLAYER: [ultima], BOT: [number('CORAL', 9)] } });
                        const played = playCardAs(state, 'PLAYER', ultima.id);

                        expect(played.winner).toBe('PLAYER');
                        expect(played.handsWon.PLAYER).toBe(1);
                        expect(played.phase).toBe('HAND_END');
                        expect(played.lastAction).toContain('bateu');
                });

                it('a mão final decide a partida', () => {
                        const ultima = number('CORAL', 3);
                        const state = table({
                                hands: { PLAYER: [ultima], BOT: [number('CORAL', 9)] },
                                handsWon: { PLAYER: CARTAS_CORES_MATCH_HANDS - 1, BOT: 0 },
                        });
                        const played = playCardAs(state, 'PLAYER', ultima.id);

                        expect(played.matchWinner).toBe('PLAYER');
                        expect(played.phase).toBe('MATCH_END');
                });

                it('quem perdeu a mão abre a seguinte', () => {
                        const state = table({ phase: 'HAND_END', winner: 'PLAYER', handNumber: 1 });
                        const next = startNextHand(state);

                        expect(next.handNumber).toBe(2);
                        expect(next.turn).toBe('BOT');
                        expect(next.hands.PLAYER).toHaveLength(CARTAS_CORES_HAND_SIZE);
                        expect(next.handsWon.PLAYER).toBe(0);
                });

                it('não distribui fora do intervalo entre mãos', () => {
                        const state = table();

                        expect(startNextHand(state)).toBe(state);
                });
        });

        describe('bot', () => {
                it('joga a carta quando tem jogada', () => {
                        const state = table({ turn: 'BOT' });
                        const played = botTurn(state);

                        expect(played.turn).toBe('PLAYER');
                        expect(played.discard).toHaveLength(2);
                        expect(played.lastAction).toContain('O bot jogou');
                });

                it('ataca quando o adversário está perto de bater', () => {
                        const dois = card('CORAL', 'COMPRAR_DOIS');
                        const state = table({
                                turn: 'BOT',
                                hands: {
                                        PLAYER: [number('CORAL', 2)],
                                        BOT: [number('CORAL', 9), dois],
                                },
                        });
                        const played = botTurn(state);

                        expect(played.lastAction).toContain('+2');
                        expect(played.hands.PLAYER).toHaveLength(3);
                });

                it('compra quando não tem jogada e passa se a carta não servir', () => {
                        const state = table({
                                turn: 'BOT',
                                activeColor: 'TURQUESA',
                                discard: [card('TURQUESA', 'PULAR')],
                                hands: { PLAYER: [], BOT: [number('CORAL', 9)] },
                                deck: [number('INDIGO', 2)],
                        });
                        const played = botTurn(state);

                        expect(played.hands.BOT).toHaveLength(2);
                        expect(played.turn).toBe('PLAYER');
                });

                it('não age fora da vez', () => {
                        const state = table();

                        expect(botTurn(state)).toBe(state);
                });
        });
});
