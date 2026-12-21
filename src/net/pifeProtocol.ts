import type { PifeCard, PifePhase } from '@/engines/pife/pifeEngine';
import {
        PIFE_SEATS,
        PifeMultiState,
        PifeSeatId,
        createPifeMultiState,
        discardCard,
        drawFromDeck,
        startNextPifeHand,
        takeFromDiscard,
} from '@/engines/pife/pifeMultiEngine';

export const PROTOCOL_VERSION = 1;

function isPifeCard(value: unknown): value is PifeCard {
        if (!value || typeof value !== 'object') return false;
        const card = value as PifeCard;
        return (
                typeof card.id === 'string' &&
                Number.isInteger(card.rank) &&
                card.rank >= 1 &&
                card.rank <= 13 &&
                (card.suit === 'OUROS' || card.suit === 'ESPADAS' || card.suit === 'COPAS' || card.suit === 'PAUS')
        );
}

export type PifeDrawSource = 'DECK' | 'DISCARD';

export type PifeMultiMessage =
        | { v: 1; t: 'DRAW'; source: PifeDrawSource }
        | { v: 1; t: 'DISCARD'; cardId: string }
        | { v: 1; t: 'NEXT_HAND' }
        | { v: 1; t: 'VIEW'; view: PifeMultiView };

export interface PifeSeatView {
        seat: PifeSeatId;
        name: string;
        wins: number;
        handCount: number;
}

/** Cada celular recebe só a própria mão e a contagem dos outros assentos. */
export interface PifeMultiView {
        mySeat: PifeSeatId;
        myHand: PifeCard[];
        seats: PifeSeatView[];
        deckCount: number;
        discardTop: PifeCard | null;
        discardCount: number;
        turn: PifeSeatId;
        phase: PifePhase;
        winner: PifeSeatId | 'DRAW' | null;
        winReason: string;
        lastAction: string;
        turns: number;
}

export function buildPifeMultiView(
        state: PifeMultiState,
        viewer: PifeSeatId,
        names: Partial<Record<PifeSeatId, string>>,
): PifeMultiView {
        const nameFor = (seat: PifeSeatId) =>
                seat === viewer ? 'Você' : (names[seat]?.trim() || 'Jogador');

        const lastAction = state.lastActor
                ? `${nameFor(state.lastActor)} ${state.lastAction}`
                : state.lastAction;

        const winReason =
                state.winner && state.winner !== 'DRAW'
                        ? `${nameFor(state.winner)} ${state.winReason}`
                        : state.winReason;

        return {
                mySeat: viewer,
                myHand: state.hands[viewer],
                seats: state.seats.map((seat) => ({
                        seat,
                        name: nameFor(seat),
                        wins: state.wins[seat],
                        handCount: state.hands[seat].length,
                })),
                deckCount: state.deck.length,
                discardTop: state.discard[state.discard.length - 1] ?? null,
                discardCount: state.discard.length,
                turn: state.turn,
                phase: state.phase,
                winner: state.winner,
                winReason,
                lastAction,
                turns: state.turns,
        };
}

function isSeat(value: unknown): value is PifeSeatId {
        return value === 'P0' || value === 'P1' || value === 'P2' || value === 'P3';
}

function isSeatView(value: unknown): value is PifeSeatView {
        if (!value || typeof value !== 'object') return false;
        const seat = value as PifeSeatView;
        return (
                isSeat(seat.seat) &&
                typeof seat.name === 'string' &&
                Number.isInteger(seat.wins) &&
                seat.wins >= 0 &&
                Number.isInteger(seat.handCount) &&
                seat.handCount >= 0
        );
}

export function isPifeMultiView(value: unknown): value is PifeMultiView {
        if (!value || typeof value !== 'object') return false;
        const view = value as PifeMultiView;

        return (
                isSeat(view.mySeat) &&
                Array.isArray(view.myHand) &&
                view.myHand.every(isPifeCard) &&
                Array.isArray(view.seats) &&
                view.seats.length >= 2 &&
                view.seats.length <= PIFE_SEATS.length &&
                view.seats.every(isSeatView) &&
                view.seats.some((seat) => seat.seat === view.mySeat) &&
                Number.isInteger(view.deckCount) &&
                (view.discardTop === null || isPifeCard(view.discardTop)) &&
                Number.isInteger(view.discardCount) &&
                isSeat(view.turn) &&
                (view.phase === 'DRAW' || view.phase === 'DISCARD') &&
                (view.winner === null || view.winner === 'DRAW' || isSeat(view.winner)) &&
                typeof view.winReason === 'string' &&
                typeof view.lastAction === 'string' &&
                Number.isInteger(view.turns)
        );
}

export function encodePifeMultiMessage(message: PifeMultiMessage): string {
        return JSON.stringify(message);
}

export function decodePifeMultiMessage(raw: string): PifeMultiMessage | null {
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
                        return source === 'DECK' || source === 'DISCARD'
                                ? { v: 1, t: 'DRAW', source }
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
                        return isPifeMultiView(view) ? { v: 1, t: 'VIEW', view } : null;
                }
                default:
                        return null;
        }
}

export function createPifeMultiMatch(playerCount: number): PifeMultiState {
        return createPifeMultiState(playerCount);
}

export function applyRemoteDraw(
        state: PifeMultiState,
        seat: PifeSeatId,
        source: PifeDrawSource,
): PifeMultiState | null {
        const next = source === 'DISCARD' ? takeFromDiscard(state, seat) : drawFromDeck(state, seat);
        return next === state ? null : next;
}

export function applyRemoteDiscard(
        state: PifeMultiState,
        seat: PifeSeatId,
        cardId: string,
): PifeMultiState | null {
        const next = discardCard(state, seat, cardId);
        return next === state ? null : next;
}

export function applyRemoteNextHand(state: PifeMultiState): PifeMultiState | null {
        if (!state.winner) return null;
        return startNextPifeHand(state);
}
