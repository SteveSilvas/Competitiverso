import {
        TrancaCard,
        TrancaMeld,
        TrancaPhase,
        TrancaState,
        addToMeld,
        createInitialTrancaState,
        createMeld,
        discardCard,
        drawFromDeck,
        hasCanastra,
        startNextHand,
        takeDeadPile,
        takeDiscard,
} from '@/engines/tranca/trancaEngine';
import { Seat, slotForSeat } from './seatText';

export const PROTOCOL_VERSION = 1;
/** Nome do serviço anunciado/descoberto: os dois celulares precisam usar o mesmo. */
export const ROOM_SERVICE = 'competitiverso-tranca';

export type TrancaDrawSource = 'DECK' | 'DISCARD' | 'DEAD';

export type TrancaMessage =
        | { v: 1; t: 'DRAW'; source: TrancaDrawSource }
        | { v: 1; t: 'MELD'; cardIds: string[] }
        | { v: 1; t: 'ADD'; meldId: string; cardIds: string[] }
        | { v: 1; t: 'DISCARD'; cardId: string }
        | { v: 1; t: 'NEXT_HAND' }
        | { v: 1; t: 'VIEW'; view: TrancaView };

/** O que cada celular recebe: a própria mão, os jogos públicos e o que está na mesa. */
export interface TrancaView {
        myHand: TrancaCard[];
        myMelds: TrancaMeld[];
        myRedThrees: number;
        myGotDead: boolean;
        myWins: number;
        theirMelds: TrancaMeld[];
        theirHandCount: number;
        theirRedThrees: number;
        theirWins: number;
        deckCount: number;
        discardTop: TrancaCard | null;
        discardCount: number;
        deadCount: number;
        turn: Seat;
        phase: TrancaPhase;
        winner: Seat | 'DRAW' | null;
        winReason: string;
        lastAction: string;
        turns: number;
        canastra: boolean;
}

const SUITS: TrancaCard['suit'][] = ['♠', '♥', '♦', '♣', 'JOKER'];

export function isTrancaCard(value: unknown): value is TrancaCard {
        if (!value || typeof value !== 'object') return false;
        const card = value as TrancaCard;

        return (
                typeof card.id === 'string' &&
                card.id.length > 0 &&
                SUITS.includes(card.suit) &&
                Number.isInteger(card.rank) &&
                card.rank >= 0 &&
                card.rank <= 13 &&
                typeof card.label === 'string' &&
                typeof card.points === 'number' &&
                typeof card.isWild === 'boolean'
        );
}

export function isTrancaMeld(value: unknown): value is TrancaMeld {
        if (!value || typeof value !== 'object') return false;
        const meld = value as TrancaMeld;

        return (
                typeof meld.id === 'string' &&
                SUITS.includes(meld.suit) &&
                Array.isArray(meld.cards) &&
                meld.cards.length >= 3 &&
                meld.cards.every(isTrancaCard) &&
                typeof meld.isClean === 'boolean' &&
                typeof meld.isCanastra === 'boolean'
        );
}

function isSeat(value: unknown): value is Seat {
        return value === 'HOST' || value === 'GUEST';
}

function isPhase(value: unknown): value is TrancaPhase {
        return value === 'DRAW' || value === 'PLAY' || value === 'GAMEOVER';
}

export function buildView(state: TrancaState, seat: Seat): TrancaView {
        const slot = slotForSeat(seat);
        const otherSlot = slot === 'PLAYER' ? 'BOT' : 'PLAYER';
        const otherSeat: Seat = seat === 'HOST' ? 'GUEST' : 'HOST';
        const mine = slot === 'PLAYER' ? state.player : state.bot;
        const theirs = otherSlot === 'PLAYER' ? state.player : state.bot;
        const deadCount = state.deadPiles[slot === 'PLAYER' ? 0 : 1]?.length ?? 0;
        const winner: TrancaView['winner'] =
                state.winner === null
                        ? null
                        : state.winner === 'DRAW'
                                ? 'DRAW'
                                : state.winner === slot
                                        ? seat
                                        : otherSeat;

        return {
                myHand: mine.hand,
                myMelds: mine.melds,
                myRedThrees: mine.redThrees.length,
                myGotDead: mine.gotDead,
                myWins: slot === 'PLAYER' ? state.playerWins : state.botWins,
                theirMelds: theirs.melds,
                theirHandCount: theirs.hand.length,
                theirRedThrees: theirs.redThrees.length,
                theirWins: otherSlot === 'PLAYER' ? state.playerWins : state.botWins,
                deckCount: state.deck.length,
                discardTop: state.discard[state.discard.length - 1] ?? null,
                discardCount: state.discard.length,
                deadCount,
                turn: state.turn === slot ? seat : otherSeat,
                phase: state.phase,
                winner,
                winReason: state.winReason,
                lastAction: state.lastAction,
                turns: state.turns,
                canastra: hasCanastra(mine),
        };
}

export function isTrancaView(value: unknown): value is TrancaView {
        if (!value || typeof value !== 'object') return false;
        const view = value as TrancaView;

        return (
                Array.isArray(view.myHand) &&
                view.myHand.every(isTrancaCard) &&
                Array.isArray(view.myMelds) &&
                view.myMelds.every(isTrancaMeld) &&
                Number.isInteger(view.myRedThrees) &&
                typeof view.myGotDead === 'boolean' &&
                Number.isInteger(view.myWins) &&
                Array.isArray(view.theirMelds) &&
                view.theirMelds.every(isTrancaMeld) &&
                Number.isInteger(view.theirHandCount) &&
                Number.isInteger(view.theirRedThrees) &&
                Number.isInteger(view.theirWins) &&
                Number.isInteger(view.deckCount) &&
                (view.discardTop === null || isTrancaCard(view.discardTop)) &&
                Number.isInteger(view.discardCount) &&
                Number.isInteger(view.deadCount) &&
                isSeat(view.turn) &&
                isPhase(view.phase) &&
                (view.winner === null || view.winner === 'DRAW' || isSeat(view.winner)) &&
                typeof view.winReason === 'string' &&
                typeof view.lastAction === 'string' &&
                Number.isInteger(view.turns) &&
                typeof view.canastra === 'boolean'
        );
}

export function encodeMessage(message: TrancaMessage): string {
        return JSON.stringify(message);
}

function isCardIdList(value: unknown): value is string[] {
        return (
                Array.isArray(value) &&
                value.length > 0 &&
                value.length <= 30 &&
                value.every((id) => typeof id === 'string' && id.length > 0)
        );
}

/** Retorna `null` para qualquer payload inválido (versão errada, lixo, visão corrompida). */
export function decodeMessage(raw: string): TrancaMessage | null {
        let parsed: unknown;
        try {
                parsed = JSON.parse(raw);
        } catch {
                return null;
        }

        if (!parsed || typeof parsed !== 'object') return null;
        const message = parsed as { v?: unknown; t?: unknown };

        if (message.v !== PROTOCOL_VERSION) return null;

        switch (message.t) {
                case 'DRAW': {
                        const { source } = parsed as { source?: unknown };
                        return source === 'DECK' || source === 'DISCARD' || source === 'DEAD'
                                ? { v: 1, t: 'DRAW', source }
                                : null;
                }
                case 'MELD': {
                        const { cardIds } = parsed as { cardIds?: unknown };
                        return isCardIdList(cardIds) ? { v: 1, t: 'MELD', cardIds } : null;
                }
                case 'ADD': {
                        const { meldId, cardIds } = parsed as { meldId?: unknown; cardIds?: unknown };
                        return typeof meldId === 'string' && meldId.length > 0 && isCardIdList(cardIds)
                                ? { v: 1, t: 'ADD', meldId, cardIds }
                                : null;
                }
                case 'DISCARD': {
                        const { cardId } = parsed as { cardId?: unknown };
                        return typeof cardId === 'string' && cardId.length > 0
                                ? { v: 1, t: 'DISCARD', cardId }
                                : null;
                }
                case 'NEXT_HAND':
                        return { v: 1, t: 'NEXT_HAND' };
                case 'VIEW': {
                        const { view } = parsed as { view?: unknown };
                        return isTrancaView(view) ? { v: 1, t: 'VIEW', view } : null;
                }
                default:
                        return null;
        }
}

export function createMatch(): TrancaState {
        return createInitialTrancaState();
}

function slotOf(state: TrancaState, seat: Seat) {
        return slotForSeat(seat) === 'PLAYER' ? state.player : state.bot;
}

/** Comprar só entra na vez de quem pediu e na fase de compra. */
export function applyRemoteDraw(
        state: TrancaState,
        seat: Seat,
        source: TrancaDrawSource
): TrancaState | null {
        const slot = slotForSeat(seat);
        const next =
                source === 'DEAD'
                        ? takeDeadPile(state, slot)
                        : source === 'DISCARD'
                                ? takeDiscard(state, slot)
                                : drawFromDeck(state, slot);
        return next === state ? null : next;
}

/** Baixar um jogo novo só entra na vez de quem pediu e na fase de jogar. */
export function applyRemoteMeld(state: TrancaState, seat: Seat, cardIds: string[]): TrancaState | null {
        const before = slotOf(state, seat).melds.length;
        const next = createMeld(state, slotForSeat(seat), cardIds);
        return slotOf(next, seat).melds.length > before ? next : null;
}

/** Acrescentar cartas só entra em um jogo do próprio assento. */
export function applyRemoteAdd(
        state: TrancaState,
        seat: Seat,
        meldId: string,
        cardIds: string[]
): TrancaState | null {
        const before = slotOf(state, seat).melds.find((meld) => meld.id === meldId)?.cards.length ?? 0;
        const next = addToMeld(state, slotForSeat(seat), meldId, cardIds);
        const after = slotOf(next, seat).melds.find((meld) => meld.id === meldId)?.cards.length ?? 0;
        return after > before ? next : null;
}

/** Descartar só entra na vez de quem pediu, na fase de jogar e com carta da própria mão. */
export function applyRemoteDiscard(state: TrancaState, seat: Seat, cardId: string): TrancaState | null {
        const next = discardCard(state, slotForSeat(seat), cardId);
        return next === state ? null : next;
}

/** Só abre a mão seguinte depois que a mão atual acabou. */
export function applyRemoteNextHand(state: TrancaState): TrancaState | null {
        if (!state.winner) return null;
        return startNextHand(state);
}
