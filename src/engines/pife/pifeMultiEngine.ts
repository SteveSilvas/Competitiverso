import {
        PIFE_HAND_SIZE,
        PIFE_MAX_RECYCLES,
        PIFE_MAX_TURNS,
        PifeCard,
        PifePhase,
        cardLabel,
        createPifeDeck,
        isWinningHand,
} from './pifeEngine';

/** Assentos da sala: até quatro pessoas, sem bot. */
export type PifeSeatId = 'P0' | 'P1' | 'P2' | 'P3';

export const PIFE_SEATS: PifeSeatId[] = ['P0', 'P1', 'P2', 'P3'];

export interface PifeMultiState {
        seats: PifeSeatId[];
        hands: Record<PifeSeatId, PifeCard[]>;
        wins: Record<PifeSeatId, number>;
        deck: PifeCard[];
        discard: PifeCard[];
        turn: PifeSeatId;
        phase: PifePhase;
        winner: PifeSeatId | 'DRAW' | null;
        winReason: string;
        /** Frase sem sujeito: a visão de cada jogador prefixa o nome de `lastActor`. */
        lastAction: string;
        lastActor: PifeSeatId | null;
        recycles: number;
        turns: number;
}

function emptyHands(): Record<PifeSeatId, PifeCard[]> {
        return { P0: [], P1: [], P2: [], P3: [] };
}

function emptyWins(): Record<PifeSeatId, number> {
        return { P0: 0, P1: 0, P2: 0, P3: 0 };
}

function shuffle<T>(items: T[]): T[] {
        const copy = [...items];
        for (let i = copy.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
}

function seatCount(playerCount: number): 2 | 3 | 4 {
        return Math.min(4, Math.max(2, Math.round(playerCount))) as 2 | 3 | 4;
}

export function createPifeMultiState(playerCount: number): PifeMultiState {
        const seats = PIFE_SEATS.slice(0, seatCount(playerCount));
        const deck = createPifeDeck();
        const hands = emptyHands();
        let cursor = 0;

        for (const seat of seats) {
                hands[seat] = deck.slice(cursor, cursor + PIFE_HAND_SIZE);
                cursor += PIFE_HAND_SIZE;
        }

        return {
                seats,
                hands,
                wins: emptyWins(),
                deck: deck.slice(cursor + 1),
                discard: [deck[cursor]],
                turn: seats[0],
                phase: 'DRAW',
                winner: null,
                winReason: '',
                lastAction: 'Compre do monte ou pegue o descarte.',
                lastActor: null,
                recycles: 0,
                turns: 0,
        };
}

export function nextPifeSeat(state: PifeMultiState, seat: PifeSeatId): PifeSeatId {
        const index = state.seats.indexOf(seat);
        return state.seats[(index + 1) % state.seats.length];
}

function recycleDeck(state: PifeMultiState): PifeMultiState {
        if (state.deck.length > 0) return state;

        if (state.discard.length <= 1 || state.recycles >= PIFE_MAX_RECYCLES) {
                return {
                        ...state,
                        winner: 'DRAW',
                        winReason: 'O monte acabou duas vezes. Mão empatada! 🤝',
                };
        }

        const top = state.discard[state.discard.length - 1];
        return {
                ...state,
                deck: shuffle(state.discard.slice(0, -1)),
                discard: [top],
                recycles: state.recycles + 1,
                lastAction: 'O monte foi reciclado.',
                lastActor: null,
        };
}

export function drawFromDeck(state: PifeMultiState, seat: PifeSeatId): PifeMultiState {
        if (state.winner || state.turn !== seat || state.phase !== 'DRAW') return state;

        const ready = recycleDeck(state);
        if (ready.winner) return ready;
        if (ready.deck.length === 0) {
                return { ...ready, lastAction: 'Não há cartas para comprar.', lastActor: null };
        }

        const [drawn, ...deck] = ready.deck;
        return {
                ...ready,
                deck,
                hands: { ...ready.hands, [seat]: [...ready.hands[seat], drawn] },
                phase: 'DISCARD',
                lastAction: 'comprou do monte.',
                lastActor: seat,
        };
}

export function takeFromDiscard(state: PifeMultiState, seat: PifeSeatId): PifeMultiState {
        if (state.winner || state.turn !== seat || state.phase !== 'DRAW') return state;
        if (state.discard.length === 0) return state;

        const taken = state.discard[state.discard.length - 1];
        return {
                ...state,
                discard: state.discard.slice(0, -1),
                hands: { ...state.hands, [seat]: [...state.hands[seat], taken] },
                phase: 'DISCARD',
                lastAction: `pegou ${cardLabel(taken)} do descarte.`,
                lastActor: seat,
        };
}

export function discardCard(state: PifeMultiState, seat: PifeSeatId, cardId: string): PifeMultiState {
        if (state.winner || state.turn !== seat || state.phase !== 'DISCARD') return state;

        const hand = state.hands[seat];
        const card = hand.find((item) => item.id === cardId);
        if (!card) return state;

        const nextHand = hand.filter((item) => item.id !== cardId);
        const turns = state.turns + 1;
        const next: PifeMultiState = {
                ...state,
                hands: { ...state.hands, [seat]: nextHand },
                discard: [...state.discard, card],
                turn: nextPifeSeat(state, seat),
                phase: 'DRAW',
                lastAction: `descartou ${cardLabel(card)}.`,
                lastActor: seat,
                turns,
        };

        if (!isWinningHand(nextHand)) {
                if (turns >= PIFE_MAX_TURNS) {
                        return {
                                ...next,
                                winner: 'DRAW',
                                winReason: 'Limite de jogadas atingido. Mão empatada! 🤝',
                        };
                }
                return next;
        }

        return {
                ...next,
                winner: seat,
                wins: { ...state.wins, [seat]: state.wins[seat] + 1 },
                winReason: 'bateu com 3 combinações! 🎉',
        };
}

export function startNextPifeHand(state: PifeMultiState): PifeMultiState {
        const fresh = createPifeMultiState(state.seats.length);
        return { ...fresh, wins: state.wins };
}
