/** Mensagens da sala. O anfitrião é a autoridade: ele mantém o snapshot e transmite. */

export const ROOM_SERVICE_PREFIX = 'COMPETITIVERSO_SALA_';
export const HOST_ID = 'host';
export const DEFAULT_HOST_NAME = 'Anfitrião';
/** Quanto tempo o assento de quem caiu fica guardado esperando reconexão. */
export const RECONNECT_GRACE_MS = 90_000;
/** Limite conservador da sala: 1 anfitrião + 3 convidados (o maior jogo tem 4 assentos). */
export const ROOM_MAX_PARTICIPANTS = 4;

/** Tentativas automáticas antes de pedir o toque em Reconectar. */
export const AUTO_RECONNECT_ATTEMPTS = 3;
export const AUTO_RECONNECT_DELAY_MS = 2_500;
export const AUTO_RECONNECT_SCAN_MS = 6_000;
export const MAX_NAME_LENGTH = 24;

export interface RoomParticipant {
        id: string;
        name: string;
}

export type RoomAbandonmentReason = 'left' | 'timeout';

/** Partida encerrada por W.O. quando alguém sai ou não volta dentro do prazo. */
export interface RoomAbandonment {
        gameId: string;
        byId: string;
        byName: string;
        reason: RoomAbandonmentReason;
        at: number;
}

export interface RoomSnapshot {
        code: string;
        /** Jogo que a sala está montando; definido pelo primeiro que entra. */
        gameId: string | null;
        /** Ids de quem já abriu a tela do jogo. */
        entered: string[];
        /** Ids de quem caiu: o assento fica guardado até reconectar ou expirar. */
        offline: string[];
        participants: RoomParticipant[];
        /** W.O. da partida atual; some quando alguém começa outra partida. */
        abandoned?: RoomAbandonment | null;
}

export type RoomEnvelope =
        | { t: 'HELLO'; id: string; name?: string }
        | { t: 'STATE'; snapshot: RoomSnapshot }
        | { t: 'TOAST'; text: string }
        | { t: 'ENTER'; gameId: string }
        | { t: 'LEAVE_GAME' }
        | { t: 'ROOM_FULL'; max: number }
        | { t: 'GAME'; gameId: string; data: string };

export function serviceName(code: string): string {
        return `${ROOM_SERVICE_PREFIX}${code}`;
}

/** O nome anunciado é o único filtro de sala que o Nearby expõe no Android. */
export function isPeerForRoom(peerName: string, code: string): boolean {
        return peerName === serviceName(code);
}

/** Caminho de volta de `serviceName`: o anfitrião da rede local responde com o código. */
export function roomCodeFromService(peerName: string): string | null {
        if (!peerName.startsWith(ROOM_SERVICE_PREFIX)) return null;
        const code = peerName.slice(ROOM_SERVICE_PREFIX.length).trim();
        return /^\d{4}$/.test(code) ? code : null;
}

export function randomRoomCode(): string {
        return String(Math.floor(1000 + Math.random() * 9000));
}

export function cleanName(raw: unknown): string | undefined {
        if (typeof raw !== 'string') return undefined;
        const trimmed = raw.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME_LENGTH);
        return trimmed || undefined;
}

export function encodeEnvelope(envelope: RoomEnvelope): string {
        return JSON.stringify(envelope);
}

export function decodeEnvelope(text: string): RoomEnvelope | null {
        try {
                const parsed = JSON.parse(text) as RoomEnvelope;
                if (!parsed || typeof parsed.t !== 'string') return null;
                if (parsed.t === 'HELLO') {
                        return { t: 'HELLO', id: String(parsed.id ?? ''), name: cleanName(parsed.name) };
                }
                return parsed;
        } catch {
                return null;
        }
}

export function createSnapshot(code: string, host: RoomParticipant): RoomSnapshot {
        return { code, gameId: null, entered: [], offline: [], participants: [host], abandoned: null };
}

/** Adiciona o participante ou atualiza o nome de quem voltou (o id é o mesmo). */
export function withParticipant(snapshot: RoomSnapshot, participant: RoomParticipant): RoomSnapshot {
        const known = snapshot.participants.some((item) => item.id === participant.id);
        const participants = known
                ? snapshot.participants.map((item) =>
                          item.id === participant.id ? { ...item, name: participant.name } : item,
                  )
                : [...snapshot.participants, participant];

        return {
                ...snapshot,
                participants,
                offline: snapshot.offline.filter((id) => id !== participant.id),
        };
}

export function markOffline(snapshot: RoomSnapshot, id: string): RoomSnapshot {
        if (snapshot.offline.includes(id)) return snapshot;
        return { ...snapshot, offline: [...snapshot.offline, id] };
}

export function isOffline(snapshot: RoomSnapshot | null, id: string): boolean {
        return snapshot?.offline.includes(id) ?? false;
}

export function withoutParticipant(snapshot: RoomSnapshot, id: string): RoomSnapshot {
        return {
                ...snapshot,
                participants: snapshot.participants.filter((item) => item.id !== id),
                entered: snapshot.entered.filter((item) => item !== id),
                offline: snapshot.offline.filter((item) => item !== id),
        };
}

/** Primeiro que entra define o jogo; quem entra em outro jogo é recusado. */
export function enterGame(
        snapshot: RoomSnapshot,
        id: string,
        gameId: string,
): { snapshot: RoomSnapshot; accepted: boolean } {
        if (snapshot.gameId && snapshot.gameId !== gameId) return { snapshot, accepted: false };
        if (snapshot.entered.includes(id)) {
                return { snapshot: snapshot.abandoned ? { ...snapshot, abandoned: null } : snapshot, accepted: true };
        }
        return {
                snapshot: { ...snapshot, gameId, entered: [...snapshot.entered, id], abandoned: null },
                accepted: true,
        };
}

export function leaveGame(snapshot: RoomSnapshot, id: string): RoomSnapshot {
        const entered = snapshot.entered.filter((item) => item !== id);
        // Sala vazia volta a aceitar qualquer jogo; sem jogadores, não há W.O. para mostrar.
        return {
                ...snapshot,
                entered,
                gameId: entered.length === 0 ? null : snapshot.gameId,
                abandoned: entered.length === 0 ? null : (snapshot.abandoned ?? null),
        };
}

/** Marca W.O. só se o participante estava de fato na partida atual. */
export function abandonGame(
        snapshot: RoomSnapshot,
        id: string,
        reason: RoomAbandonmentReason,
        now = Date.now(),
): RoomSnapshot {
        if (!snapshot.gameId || !snapshot.entered.includes(id) || snapshot.abandoned) return snapshot;
        return {
                ...snapshot,
                abandoned: {
                        gameId: snapshot.gameId,
                        byId: id,
                        byName: nameOf(snapshot, id),
                        reason,
                        at: now,
                },
        };
}

export function nameOf(snapshot: RoomSnapshot, id: string): string {
        return snapshot.participants.find((item) => item.id === id)?.name ?? 'Alguém';
}

export function participantCount(snapshot: RoomSnapshot | null): number {
        return snapshot?.participants.length ?? 0;
}

export function isRoomFull(snapshot: RoomSnapshot | null): boolean {
        return participantCount(snapshot) >= ROOM_MAX_PARTICIPANTS;
}

/** Quem já tem assento pode voltar mesmo com a sala cheia; só barra gente nova. */
export function canJoinRoom(snapshot: RoomSnapshot, id: string): boolean {
        return snapshot.participants.some((item) => item.id === id) || !isRoomFull(snapshot);
}

/** "Sala do Steve" quando o anfitrião tem apelido; senão, o código. */
export function roomTitle(snapshot: RoomSnapshot | null): string {
        const host = snapshot?.participants.find((item) => item.id === HOST_ID);
        const name = host?.name && host.name !== DEFAULT_HOST_NAME ? host.name : null;
        if (name) return `Sala do ${name}`;
        return snapshot?.code ? `Sala ${snapshot.code}` : 'Sala';
}
