export type TrancaSuit = '♠' | '♥' | '♦' | '♣' | 'JOKER';

export interface TrancaCard {
        id: string;
        suit: TrancaSuit;
        /** 1 = Ás, 11 = J, 12 = Q, 13 = K. Coringa usa 0. */
        rank: number;
        label: string;
        points: number;
        /** 2 e coringa entram em qualquer jogo no lugar de outra carta. */
        isWild: boolean;
}

export interface TrancaMeld {
        id: string;
        suit: TrancaSuit;
        cards: TrancaCard[];
        isClean: boolean;
        isCanastra: boolean;
}

export interface TrancaPlayerState {
        hand: TrancaCard[];
        melds: TrancaMeld[];
        /** Vermelhos 3 saem da mão automaticamente e valem 100 pontos cada. */
        redThrees: TrancaCard[];
        gotDead: boolean;
}

export type TrancaPlayer = 'PLAYER' | 'BOT';
export type TrancaWinner = TrancaPlayer | 'DRAW' | null;
export type TrancaPhase = 'DRAW' | 'PLAY' | 'GAMEOVER';
export type TrancaDrawSource = 'DECK' | 'DISCARD' | 'DEAD';

export const TRANCA_HAND_SIZE = 11;
export const TRANCA_DEAD_SIZE = 11;
export const TRANCA_CANASTRA_SIZE = 7;
export const TRANCA_MAX_TURNS = 120;
export const TRANCA_RED_THREE_POINTS = 100;
export const TRANCA_CLEAN_CANASTRA_BONUS = 200;
export const TRANCA_DIRTY_CANASTRA_BONUS = 100;

export interface TrancaState {
        deck: TrancaCard[];
        /** O lixo: quem compra leva todas as cartas do descarte. */
        discard: TrancaCard[];
        /** Monte de morto de cada slot: 0 = PLAYER, 1 = BOT. */
        deadPiles: TrancaCard[][];
        player: TrancaPlayerState;
        bot: TrancaPlayerState;
        turn: TrancaPlayer;
        phase: TrancaPhase;
        winner: TrancaWinner;
        winReason: string;
        lastAction: string;
        /** Carta recém-comprada: o bot não devolve essa carta ao lixo. */
        lastDrawnId: string | null;
        /** Jogadas completas nesta mão (limite evita partidas que não terminam). */
        turns: number;
        playerWins: number;
        botWins: number;
}

const SUITS: TrancaSuit[] = ['♠', '♥', '♦', '♣'];
const SUIT_ORDER: Record<TrancaSuit, number> = { '♠': 1, '♥': 2, '♣': 3, '♦': 4, JOKER: 5 };

const RANK_LABEL: Record<number, string> = {
        1: 'A',
        11: 'J',
        12: 'Q',
        13: 'K',
};

export const TRANCA_SUIT_SYMBOL: Record<TrancaSuit, string> = {
        '♠': '♠',
        '♥': '♥',
        '♦': '♦',
        '♣': '♣',
        JOKER: '★',
};

export function isRedThree(card: TrancaCard): boolean {
        return card.rank === 3 && (card.suit === '♥' || card.suit === '♦');
}

export function isBlackThree(card: TrancaCard): boolean {
        return card.rank === 3 && (card.suit === '♠' || card.suit === '♣');
}

export function cardLabel(card: TrancaCard): string {
        return card.suit === 'JOKER' ? '★' : `${card.label}${TRANCA_SUIT_SYMBOL[card.suit]}`;
}

function pointsFor(rank: number, suit: TrancaSuit): number {
        if (suit === 'JOKER') return 50;
        if (rank === 1) return 15;
        if (rank === 2) return 20;
        if (rank === 3 && (suit === '♥' || suit === '♦')) return 100;
        if (rank >= 4 && rank <= 7) return 5;
        return 10;
}

function shuffle<T>(items: T[], random: () => number): T[] {
        const copy = [...items];
        for (let i = copy.length - 1; i > 0; i--) {
                const j = Math.floor(random() * (i + 1));
                [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
}

export function createTrancaDeck(random: () => number = Math.random): TrancaCard[] {
        const deck: TrancaCard[] = [];

        for (let d = 0; d < 2; d++) {
                for (const suit of SUITS) {
                        for (let rank = 1; rank <= 13; rank++) {
                                deck.push({
                                        id: `${d}-${suit}-${rank}`,
                                        suit,
                                        rank,
                                        label: RANK_LABEL[rank] ?? String(rank),
                                        points: pointsFor(rank, suit),
                                        isWild: rank === 2,
                                });
                        }
                }
                for (let j = 0; j < 2; j++) {
                        deck.push({
                                id: `${d}-JOKER-${j}`,
                                suit: 'JOKER',
                                rank: 0,
                                label: '★',
                                points: pointsFor(0, 'JOKER'),
                                isWild: true,
                        });
                }
        }

        return shuffle(deck, random);
}

export function sortHand(hand: TrancaCard[]): TrancaCard[] {
        return [...hand].sort((a, b) => {
                if (a.suit !== b.suit) return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
                return a.rank - b.rank;
        });
}

/**
 * Os vermelhos 3 saem da mão e são repostos pelo monte. Função pura: devolve a
 * mão, a pilha de vermelhos 3 e o monte já sem as cartas de reposição.
 */
function extractRedThrees(
        hand: TrancaCard[],
        redThrees: TrancaCard[],
        deck: TrancaCard[]
): { hand: TrancaCard[]; redThrees: TrancaCard[]; deck: TrancaCard[] } {
        const nextHand = [...hand];
        const nextRed = [...redThrees];
        const nextDeck = [...deck];

        for (let i = 0; i < nextHand.length; i++) {
                if (!isRedThree(nextHand[i])) continue;
                const [red] = nextHand.splice(i, 1);
                nextRed.push(red);
                i--;
                const replacement = nextDeck.pop();
                if (replacement) nextHand.push(replacement);
        }

        return { hand: sortHand(nextHand), redThrees: nextRed, deck: nextDeck };
}

export function createInitialTrancaState(random: () => number = Math.random): TrancaState {
        const deck = createTrancaDeck(random);
        const deadPiles = [deck.splice(0, TRANCA_DEAD_SIZE), deck.splice(0, TRANCA_DEAD_SIZE)];

        const playerDeal = extractRedThrees(deck.splice(0, TRANCA_HAND_SIZE), [], deck);
        const botDeal = extractRedThrees(deck.splice(0, TRANCA_HAND_SIZE), [], playerDeal.deck);

        const discard: TrancaCard[] = [];
        while (botDeal.deck.length > 0) {
                const top = botDeal.deck.pop()!;
                if (!isRedThree(top)) {
                        discard.push(top);
                        break;
                }
        }

        return {
                deck: botDeal.deck,
                discard,
                deadPiles,
                player: { hand: playerDeal.hand, melds: [], redThrees: playerDeal.redThrees, gotDead: false },
                bot: { hand: botDeal.hand, melds: [], redThrees: botDeal.redThrees, gotDead: false },
                turn: 'PLAYER',
                phase: 'DRAW',
                winner: null,
                winReason: '',
                lastAction: 'Compre do monte, pegue o lixo ou o seu morto.',
                lastDrawnId: null,
                turns: 0,
                playerWins: 0,
                botWins: 0,
        };
}

function slot(state: TrancaState, who: TrancaPlayer): TrancaPlayerState {
        return who === 'PLAYER' ? state.player : state.bot;
}

function setSlot(state: TrancaState, who: TrancaPlayer, player: TrancaPlayerState): TrancaState {
        return who === 'PLAYER' ? { ...state, player } : { ...state, bot: player };
}

function other(who: TrancaPlayer): TrancaPlayer {
        return who === 'PLAYER' ? 'BOT' : 'PLAYER';
}

export function hasCanastra(player: TrancaPlayerState): boolean {
        return player.melds.some((meld) => meld.isCanastra);
}

export function meldPoints(meld: TrancaMeld): number {
        const cards = meld.cards.reduce((total, card) => total + card.points, 0);
        if (!meld.isCanastra) return cards;
        return cards + (meld.isClean ? TRANCA_CLEAN_CANASTRA_BONUS : TRANCA_DIRTY_CANASTRA_BONUS);
}

export function handPoints(player: TrancaPlayerState): number {
        return player.hand.reduce((total, card) => total + card.points, 0);
}

/** Pontuação da mão: jogos na mesa + vermelhos 3, menos as cartas que ficaram na mão. */
export function scoreOf(player: TrancaPlayerState): number {
        const melds = player.melds.reduce((total, meld) => total + meldPoints(meld), 0);
        return melds + player.redThrees.length * TRANCA_RED_THREE_POINTS - handPoints(player);
}

export interface SequenceCheck {
        valid: boolean;
        suit: TrancaSuit;
        sortedCards: TrancaCard[];
        isClean: boolean;
}

const INVALID_SEQUENCE: SequenceCheck = { valid: false, suit: '♠', sortedCards: [], isClean: false };

function arrangeSequence(
        naturals: TrancaCard[],
        ranks: number[],
        wild: TrancaCard | undefined
): TrancaCard[] | null {
        const highAce = ranks.includes(14);
        const entries = naturals
                .map((card) => ({ rank: card.rank === 1 && highAce ? 14 : card.rank, card }))
                .sort((a, b) => a.rank - b.rank);
        const sortedRanks = entries.map((entry) => entry.rank);

        let gapIndex = -1;
        for (let i = 1; i < sortedRanks.length; i++) {
                const diff = sortedRanks[i] - sortedRanks[i - 1];
                if (diff === 1) continue;
                if (diff === 2 && gapIndex === -1) {
                        gapIndex = i;
                        continue;
                }
                return null;
        }

        const cards = entries.map((entry) => entry.card);

        if (gapIndex >= 0) {
                if (!wild) return null;
                // O 3 é carta de tranca e não entra em jogo nem como curinga.
                if (sortedRanks[gapIndex] - 1 === 3) return null;
                return [...cards.slice(0, gapIndex), wild, ...cards.slice(gapIndex)];
        }

        if (!wild) return cards;

        const max = sortedRanks[sortedRanks.length - 1];
        if (max < 14) {
                if (max + 1 === 3) return null;
                return [...cards, wild];
        }

        if (sortedRanks[0] - 1 === 3) return null;
        return [wild, ...cards];
}

/**
 * Valida um jogo (tranca/canastra): 3+ cartas do mesmo naipe em sequência, com
 * no máximo um curinga (2 ou coringa) e sem cartas 3. O Ás vale antes do 2 ou
 * depois do Rei.
 */
export function validateSequence(cards: TrancaCard[]): SequenceCheck {
        const invalid = { ...INVALID_SEQUENCE, sortedCards: cards };
        if (cards.length < 3) return invalid;

        const naturals = cards.filter((card) => !card.isWild);
        const wilds = cards.filter((card) => card.isWild);

        if (naturals.length < 2 || wilds.length > 1) return invalid;
        if (naturals.some((card) => card.rank === 3)) return invalid;

        const suit = naturals[0].suit;
        if (!naturals.every((card) => card.suit === suit)) return invalid;

        const baseRanks = naturals.map((card) => card.rank).sort((a, b) => a - b);
        if (new Set(baseRanks).size !== baseRanks.length) return invalid;

        const variants = [baseRanks];
        if (baseRanks.includes(1)) {
                variants.push(baseRanks.map((rank) => (rank === 1 ? 14 : rank)).sort((a, b) => a - b));
        }

        for (const ranks of variants) {
                const arranged = arrangeSequence(naturals, ranks, wilds[0]);
                if (arranged) {
                        return { valid: true, suit, sortedCards: arranged, isClean: wilds.length === 0 };
                }
        }

        return invalid;
}

export function isDiscardLocked(discard: TrancaCard[]): boolean {
        if (discard.length === 0) return true;
        const top = discard[discard.length - 1];
        return isBlackThree(top) || top.isWild;
}

function finishGame(state: TrancaState, winner: TrancaWinner, reason: string): TrancaState {
        if (state.winner) return state;

        return {
                ...state,
                phase: 'GAMEOVER',
                winner,
                winReason: reason,
                lastAction: reason,
                playerWins: state.playerWins + (winner === 'PLAYER' ? 1 : 0),
                botWins: state.botWins + (winner === 'BOT' ? 1 : 0),
        };
}

/** Fim por monte esgotado ou limite de jogadas: vence quem tiver mais pontos. */
function finishByScore(state: TrancaState, reason: string): TrancaState {
        const playerScore = scoreOf(state.player);
        const botScore = scoreOf(state.bot);
        const winner: TrancaWinner = playerScore > botScore ? 'PLAYER' : botScore > playerScore ? 'BOT' : 'DRAW';
        const reasonWithScore = `${reason} Placar da mão: ${playerScore} × ${botScore}.`;

        return finishGame(state, winner, reasonWithScore);
}

function goOut(state: TrancaState, who: TrancaPlayer): TrancaState {
        const playerScore = scoreOf(state.player);
        const botScore = scoreOf(state.bot);
        const score = `Placar da mão: ${playerScore} × ${botScore}.`;
        const reason = who === 'PLAYER' ? `Você bateu! ${score}` : `O bot bateu primeiro. ${score}`;

        return finishGame(state, who, reason);
}

export function drawFromDeck(state: TrancaState, who: TrancaPlayer): TrancaState {
        if (state.winner || state.turn !== who || state.phase !== 'DRAW') return state;
        if (state.deck.length === 0) return finishByScore(state, 'O monte acabou.');

        const deck = [...state.deck];
        const drawn = deck.pop()!;
        const active = slot(state, who);
        const extracted = extractRedThrees([...active.hand, drawn], active.redThrees, deck);
        const keptDrawn = extracted.hand.some((card) => card.id === drawn.id);

        const next = setSlot(state, who, {
                ...active,
                hand: extracted.hand,
                redThrees: extracted.redThrees,
        });

        // Monte vazio e vermelho 3 sem reposição: sem canastra a mão não pode ir a zero.
        if (extracted.deck.length === 0 && extracted.hand.length < 2 && !hasCanastra(slot(next, who))) {
                return finishByScore({ ...next, deck: extracted.deck }, 'O monte acabou.');
        }

        return {
                ...next,
                deck: extracted.deck,
                phase: 'PLAY',
                lastDrawnId: keptDrawn ? drawn.id : extracted.hand[extracted.hand.length - 1]?.id ?? null,
                lastAction:
                        who === 'PLAYER'
                                ? 'Você comprou do monte. Baixe jogos e descarte uma carta.'
                                : 'O bot comprou do monte.',
        };
}

export function takeDiscard(state: TrancaState, who: TrancaPlayer): TrancaState {
        if (state.winner || state.turn !== who || state.phase !== 'DRAW') return state;
        if (state.discard.length === 0 || isDiscardLocked(state.discard)) return state;

        const active = slot(state, who);
        const taken = state.discard;
        const extracted = extractRedThrees([...active.hand, ...taken], active.redThrees, state.deck);

        const next = setSlot(state, who, {
                ...active,
                hand: extracted.hand,
                redThrees: extracted.redThrees,
        });

        return {
                ...next,
                deck: extracted.deck,
                discard: [],
                phase: 'PLAY',
                lastDrawnId: null,
                lastAction:
                        who === 'PLAYER'
                                ? `Você pegou o lixo (${taken.length} cartas). Baixe jogos e descarte uma.`
                                : `O bot pegou o lixo (${taken.length} cartas).`,
        };
}

export function takeDeadPile(state: TrancaState, who: TrancaPlayer): TrancaState {
        if (state.winner || state.turn !== who || state.phase !== 'DRAW') return state;

        const index = who === 'PLAYER' ? 0 : 1;
        const dead = state.deadPiles[index] ?? [];
        const active = slot(state, who);
        if (active.gotDead || dead.length === 0 || !hasCanastra(active)) return state;

        const extracted = extractRedThrees([...active.hand, ...dead], active.redThrees, state.deck);
        const deadPiles = state.deadPiles.map((pile, pileIndex) => (pileIndex === index ? [] : pile));

        const next = setSlot(state, who, {
                ...active,
                hand: extracted.hand,
                redThrees: extracted.redThrees,
                gotDead: true,
        });

        return {
                ...next,
                deck: extracted.deck,
                deadPiles,
                phase: 'PLAY',
                lastDrawnId: null,
                lastAction:
                        who === 'PLAYER'
                                ? `Você pegou o morto (${dead.length} cartas). Baixe jogos e descarte uma.`
                                : `O bot pegou o morto (${dead.length} cartas).`,
        };
}

function nextMeldId(state: TrancaState, who: TrancaPlayer): string {
        return `meld-${who}-${state.turns}-${slot(state, who).melds.length}`;
}

export function createMeld(state: TrancaState, who: TrancaPlayer, cardIds: string[]): TrancaState {
        if (state.winner || state.turn !== who || state.phase !== 'PLAY') return state;

        const active = slot(state, who);
        const unique = [...new Set(cardIds)];
        const selected = unique
                .map((id) => active.hand.find((card) => card.id === id))
                .filter((card): card is TrancaCard => Boolean(card));

        if (selected.length !== unique.length) return state;

        const check = validateSequence(selected);
        if (!check.valid) {
                return { ...state, lastAction: 'Jogo inválido: 3+ cartas seguidas do mesmo naipe e no máximo 1 curinga.' };
        }

        const remaining = active.hand.filter((card) => !unique.includes(card.id));
        const canastra = active.melds.some((meld) => meld.isCanastra) || check.sortedCards.length >= TRANCA_CANASTRA_SIZE;

        // Sem canastra é preciso guardar uma carta para descartar, senão a mão trava.
        if (remaining.length < 2 && !canastra) {
                return { ...state, lastAction: 'Para bater você precisa de uma canastra (7+ cartas).' };
        }

        const meld: TrancaMeld = {
                id: nextMeldId(state, who),
                suit: check.suit,
                cards: check.sortedCards,
                isClean: check.isClean,
                isCanastra: check.sortedCards.length >= TRANCA_CANASTRA_SIZE,
        };

        const next = setSlot(state, who, { ...active, hand: sortHand(remaining), melds: [...active.melds, meld] });
        const label = who === 'PLAYER' ? 'Você baixou' : 'O bot baixou';
        const message = `${label} um jogo de ${meld.cards.length} cartas${meld.isCanastra ? ' — canastra!' : '.'}`;

        if (remaining.length === 0) {
                return goOut({ ...next, lastAction: message }, who);
        }

        return { ...next, lastAction: message };
}

export function addToMeld(
        state: TrancaState,
        who: TrancaPlayer,
        meldId: string,
        cardIds: string[]
): TrancaState {
        if (state.winner || state.turn !== who || state.phase !== 'PLAY') return state;

        const active = slot(state, who);
        const meldIndex = active.melds.findIndex((meld) => meld.id === meldId);
        if (meldIndex === -1) return state;

        const meld = active.melds[meldIndex];
        const unique = [...new Set(cardIds)];
        const selected = unique
                .map((id) => active.hand.find((card) => card.id === id))
                .filter((card): card is TrancaCard => Boolean(card));
        if (selected.length === 0 || selected.length !== unique.length) return state;

        const check = validateSequence([...meld.cards, ...selected]);
        if (!check.valid || check.suit !== meld.suit) {
                return { ...state, lastAction: 'Essas cartas não continuam esse jogo.' };
        }

        const remaining = active.hand.filter((card) => !unique.includes(card.id));
        const melds = [...active.melds];
        melds[meldIndex] = {
                ...meld,
                cards: check.sortedCards,
                isClean: check.isClean,
                isCanastra: check.sortedCards.length >= TRANCA_CANASTRA_SIZE,
        };

        const next = setSlot(state, who, { ...active, hand: sortHand(remaining), melds });
        const message =
                who === 'PLAYER'
                        ? `Você acrescentou ${selected.length} carta(s) ao jogo.`
                        : `O bot acrescentou ${selected.length} carta(s) ao jogo.`;
        const canastra = hasCanastra(slot(next, who));

        if (remaining.length < 2 && !canastra) {
                return { ...state, lastAction: 'Para bater você precisa de uma canastra.' };
        }

        if (remaining.length === 0) {
                return goOut({ ...next, lastAction: message }, who);
        }

        return { ...next, lastAction: message };
}

export function discardCard(state: TrancaState, who: TrancaPlayer, cardId: string): TrancaState {
        if (state.winner || state.turn !== who || state.phase !== 'PLAY') return state;

        const active = slot(state, who);
        const card = active.hand.find((item) => item.id === cardId);
        if (!card) return state;

        const remaining = active.hand.filter((item) => item.id !== cardId);
        const discard = [...state.discard, card];
        const next = setSlot(state, who, { ...active, hand: sortHand(remaining) });
        const locked = isBlackThree(card) || card.isWild;

        if (remaining.length === 0) {
                if (!hasCanastra(active)) {
                        return finishByScore({ ...next, discard }, 'Sem canastra para bater, a mão foi encerrada.');
                }
                return goOut(
                        { ...next, discard, lastAction: `Você descartou ${cardLabel(card)} e bateu! 🎉` },
                        who
                );
        }

        const turns = state.turns + 1;
        const message =
                who === 'PLAYER'
                        ? `Você descartou ${cardLabel(card)}.${locked ? ' Lixo trancado!' : ''}`
                        : `O bot descartou ${cardLabel(card)}.${locked ? ' Lixo trancado!' : ''}`;

        const played: TrancaState = {
                ...next,
                discard,
                turn: other(who),
                phase: 'DRAW',
                turns,
                lastDrawnId: null,
                lastAction: message,
        };

        if (turns >= TRANCA_MAX_TURNS) {
                return finishByScore(played, 'Limite de jogadas atingido.');
        }

        return played;
}

export function startNextHand(state: TrancaState): TrancaState {
        const fresh = createInitialTrancaState();
        return { ...fresh, playerWins: state.playerWins, botWins: state.botWins };
}

function extendsMeld(meld: TrancaMeld, card: TrancaCard): boolean {
        return validateSequence([...meld.cards, card]).valid;
}

/** O bot pega o lixo quando a carta do topo já serve em um jogo ou forma um. */
function topDiscardUseful(state: TrancaState): boolean {
        if (state.discard.length === 0 || isDiscardLocked(state.discard)) return false;

        const top = state.discard[state.discard.length - 1];
        const bot = state.bot;

        if (bot.melds.some((meld) => extendsMeld(meld, top))) return true;

        const naturals = bot.hand.filter(
                (card) => !card.isWild && card.suit === top.suit && card.rank !== 3
        );
        const wilds = bot.hand.filter((card) => card.isWild);

        for (let i = 0; i < naturals.length; i++) {
                for (let j = i + 1; j < naturals.length; j++) {
                        if (validateSequence([top, naturals[i], naturals[j]]).valid) return true;
                }
                if (wilds.length > 0 && validateSequence([top, naturals[i], wilds[0]]).valid) return true;
        }

        return false;
}

export function chooseBotDraw(state: TrancaState): TrancaDrawSource {
        const bot = state.bot;
        if (hasCanastra(bot) && !bot.gotDead && (state.deadPiles[1]?.length ?? 0) > 0) return 'DEAD';
        if (topDiscardUseful(state)) return 'DISCARD';
        return 'DECK';
}

interface SequenceCandidate {
        cards: TrancaCard[];
        naturals: number;
}

function sequenceCandidates(hand: TrancaCard[]): SequenceCandidate[] {
        const wilds = hand.filter((card) => card.isWild);
        const candidates: SequenceCandidate[] = [];

        for (const suit of SUITS) {
                const naturals = hand
                        .filter((card) => !card.isWild && card.suit === suit && card.rank !== 3)
                        .sort((a, b) => a.rank - b.rank);

                const runs: TrancaCard[][] = [];
                let run: TrancaCard[] = [];
                for (const card of naturals) {
                        const previous = run[run.length - 1];
                        run = previous && card.rank === previous.rank + 1 ? [...run, card] : [card];
                        if (run.length >= 2) runs.push(run);
                }

                for (const cards of runs) {
                        if (cards.length >= 3) candidates.push({ cards, naturals: cards.length });
                        else if (cards.length === 2 && wilds.length > 0) {
                                candidates.push({ cards: [...cards, wilds[0]], naturals: 2 });
                        }
                }

                if (wilds.length > 0) {
                        for (let i = 0; i < naturals.length; i++) {
                                for (let j = i + 1; j < naturals.length; j++) {
                                        if (naturals[j].rank - naturals[i].rank === 2) {
                                                candidates.push({ cards: [naturals[i], wilds[0], naturals[j]], naturals: 2 });
                                        }
                                }
                        }
                }

                const ace = naturals.find((card) => card.rank === 1);
                const queen = naturals.find((card) => card.rank === 12);
                const king = naturals.find((card) => card.rank === 13);
                if (ace && queen && king) candidates.push({ cards: [queen, king, ace], naturals: 3 });
        }

        return candidates;
}

function chooseBotMeld(state: TrancaState): TrancaCard[] | null {
        const bot = state.bot;
        const candidates = sequenceCandidates(bot.hand).sort(
                (a, b) => b.naturals - a.naturals || b.cards.length - a.cards.length
        );

        for (const candidate of candidates) {
                if (candidate.cards.length > bot.hand.length) continue;
                if (candidate.cards.length === bot.hand.length) {
                        const canastra = candidate.cards.length >= TRANCA_CANASTRA_SIZE || hasCanastra(bot);
                        if (!canastra) continue;
                }
                return candidate.cards;
        }

        return null;
}

/** Estende um jogo já baixado com uma carta da mão, se a sequência continuar válida. */
function tryBotExtend(state: TrancaState): TrancaState | null {
        const bot = state.bot;

        for (const meld of bot.melds) {
                for (const card of bot.hand) {
                        if (!extendsMeld(meld, card)) continue;
                        const next = addToMeld(state, 'BOT', meld.id, [card.id]);
                        if (next !== state && next.bot.hand.length < state.bot.hand.length) return next;
                }
        }

        return null;
}

function cardUsefulness(card: TrancaCard, hand: TrancaCard[], melds: TrancaMeld[]): number {
        if (card.isWild) return 1000;

        let value = 0;
        for (const otherCard of hand) {
                if (otherCard.id === card.id) continue;
                if (otherCard.rank === card.rank) value += 2;
                if (otherCard.suit !== card.suit) continue;
                const gap = Math.abs(otherCard.rank - card.rank);
                if (gap === 1) value += 6;
                else if (gap === 2) value += 3;
        }

        if (melds.some((meld) => extendsMeld(meld, card))) value += 30;

        return value;
}

export function chooseBotDiscard(state: TrancaState): string {
        const bot = state.bot;
        const withoutDrawn = bot.hand.filter((card) => card.id !== state.lastDrawnId);
        const pool = withoutDrawn.length > 0 ? withoutDrawn : bot.hand;

        let worst = pool[0];
        let worstValue = Number.POSITIVE_INFINITY;

        for (const card of pool) {
                const value = cardUsefulness(card, bot.hand, bot.melds);
                if (value < worstValue) {
                        worst = card;
                        worstValue = value;
                }
        }

        return worst.id;
}

/** Turno completo do bot: compra, baixa o que der e descarta uma carta. */
export function playBotTurn(state: TrancaState): TrancaState {
        if (state.winner || state.turn !== 'BOT' || state.phase !== 'DRAW') return state;

        const source = chooseBotDraw(state);
        let next =
                source === 'DEAD'
                        ? takeDeadPile(state, 'BOT')
                        : source === 'DISCARD'
                                ? takeDiscard(state, 'BOT')
                                : drawFromDeck(state, 'BOT');

        if (next === state || next.winner || next.phase !== 'PLAY') return next;

        for (let guard = 0; guard < 40; guard++) {
                if (next.winner || next.phase !== 'PLAY') return next;

                const extended = tryBotExtend(next);
                if (extended) {
                        next = extended;
                        continue;
                }

                const meld = chooseBotMeld(next);
                if (!meld) break;

                const created = createMeld(
                        next,
                        'BOT',
                        meld.map((card) => card.id)
                );
                if (created.bot.melds.length <= next.bot.melds.length) break;
                next = created;
        }

        if (next.winner || next.phase !== 'PLAY') return next;

        return discardCard(next, 'BOT', chooseBotDiscard(next));
}
