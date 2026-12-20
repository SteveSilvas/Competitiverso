/** Mensagens da sala. O anfitrião é a autoridade: ele mantém o snapshot e transmite. */

export const ROOM_SERVICE_PREFIX = 'COMPETITIVERSO_SALA_';
export const HOST_ID = 'host';

export interface RoomParticipant {
        id: string;
        name: string;
}

export interface RoomSnapshot {
        code: string;
        /** Jogo que a sala está montando; definido pelo primeiro que entra. */
        gameId: string | null;
        /** Ids de quem já abriu a tela do jogo. */
        entered: string[];
        participants: RoomParticipant[];
}

export type RoomEnvelope =
        | { t: 'HELLO'; id: string }
        | { t: 'STATE'; snapshot: RoomSnapshot }
        | { t: 'TOAST'; text: string }
        | { t: 'ENTER'; gameId: string }
        | { t: 'LEAVE_GAME' }
        | { t: 'GAME'; gameId: string; data: string };

export function serviceName(code: string): string {
        return `${ROOM_SERVICE_PREFIX}${code}`;
}

export function randomRoomCode(): string {
        return String(Math.floor(1000 + Math.random() * 9000));
}

export function encodeEnvelope(envelope: RoomEnvelope): string {
        return JSON.stringify(envelope);
}

export function decodeEnvelope(text: string): RoomEnvelope | null {
        try {
                const parsed = JSON.parse(text) as RoomEnvelope;
                return typeof parsed?.t === 'string' ? parsed : null;
        } catch {
                return null;
        }
}

export function withParticipant(snapshot: RoomSnapshot, participant: RoomParticipant): RoomSnapshot {
        if (snapshot.participants.some((item) => item.id === participant.id)) return snapshot;
        return { ...snapshot, participants: [...snapshot.participants, participant] };
}

export function withoutParticipant(snapshot: RoomSnapshot, id: string): RoomSnapshot {
        return {
                ...snapshot,
                participants: snapshot.participants.filter((item) => item.id !== id),
                entered: snapshot.entered.filter((item) => item !== id),
        };
}

/** Primeiro que entra define o jogo; quem entra em outro jogo é recusado. */
export function enterGame(
        snapshot: RoomSnapshot,
        id: string,
        gameId: string,
): { snapshot: RoomSnapshot; accepted: boolean } {
        if (snapshot.gameId && snapshot.gameId !== gameId) return { snapshot, accepted: false };
        if (snapshot.entered.includes(id)) return { snapshot, accepted: true };
        return { snapshot: { ...snapshot, gameId, entered: [...snapshot.entered, id] }, accepted: true };
}

export function leaveGame(snapshot: RoomSnapshot, id: string): RoomSnapshot {
        const entered = snapshot.entered.filter((item) => item !== id);
        // Sala vazia volta a aceitar qualquer jogo.
        return { ...snapshot, entered, gameId: entered.length === 0 ? null : snapshot.gameId };
}

export function nameOf(snapshot: RoomSnapshot, id: string): string {
        return snapshot.participants.find((item) => item.id === id)?.name ?? 'Alguém';
}

export function participantCount(snapshot: RoomSnapshot | null): number {
        return snapshot?.participants.length ?? 0;
}
