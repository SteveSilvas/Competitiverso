import { GAMES_CATALOG } from '@/constants/games';
import type { NearbyPeer } from '@/net/nearbyTypes';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useRoom, type ReconnectStatus, type RoomSeat } from './roomContext';
import type { RoomTransportKind } from './roomTransport';
import type { RoomAbandonment, RoomParticipant } from './roomTypes';

/** O que a tela do jogo precisa saber antes de começar a partida. */
export type GameGate =
        | 'lobby'
        | 'too-few'
        | 'too-many'
        | 'invalid-count'
        | 'other-game'
        | 'waiting'
        | 'ready';

export interface RoomGameHandlers {
        /** `fromId` é o participante que mandou a mensagem (o anfitrião, no caso do convidado). */
        onMessage: (text: string, fromId: string | null) => void;
        onConnected: (peer: NearbyPeer, seat: RoomSeat) => void;
        /** Alguém caiu e voltou: a partida continua, nada de recomeçar. */
        onResumed?: () => void;
        onDisconnected: () => void;
}

export interface RoomGameApi {
        /** `WAITING` = sala montada, mas nem todos entraram no jogo ainda. */
        phase: 'IDLE' | 'HOSTING' | 'SEARCHING' | 'CONNECTING' | 'CONNECTED' | 'ERROR' | 'WAITING';
        seat: RoomSeat;
        peer: NearbyPeer | null;
        error: string | null;
        supported: boolean;
        transport: RoomTransportKind;
        gate: GameGate;
        /** "Sala do Steve" quando o anfitrião tem apelido. */
        title: string;
        /** Id do próprio participante na sala. */
        selfId: string;
        participants: RoomParticipant[];
        /** Ids de quem já abriu a tela do jogo. */
        entered: string[];
        /** Ids de quem caiu e ainda tem assento guardado. */
        offline: string[];
        /** W.O. da partida atual; a tela mostra o encerramento no lugar do jogo. */
        abandoned: RoomAbandonment | null;
        /** A conexão caiu: dá para voltar para a mesma sala e ao mesmo assento. */
        canReconnect: boolean;
        reconnectStatus: ReconnectStatus;
        reconnectAttempt: number;
        reconnect(): void;
        minPlayers: number;
        maxPlayers: number;
        /** Jogo que a sala está montando (pode ser outro). */
        roomGameId: string | null;
        send(text: string): void;
        sendTo(participantId: string, text: string): void;
        leave(): void;
        leaveGame(): void;
        openRoom(): void;
}

/**
 * Liga a tela do jogo à sala: entra no jogo ao abrir a tela, espera a sala
 * inteira entrar e só então entrega a partida (mesmo protocolo de antes).
 */
export function useRoomGame(gameId: string, handlers: RoomGameHandlers): RoomGameApi {
        const room = useRoom();
        const capacity = GAMES_CATALOG.find((game) => game.id === gameId)?.online ?? { min: 2, max: 2 };

        const { onGameMessage, onGameDisconnected, enterGame, leaveGame: leaveRoomGame } = room;

        const latest = useRef({ handlers, enterGame, leaveGame: leaveRoomGame });
        useEffect(() => {
                latest.current = { handlers, enterGame, leaveGame: leaveRoomGame };
        });

        const total = room.participants.length;
        const myId = room.selfId;
        const inRoom =
                room.phase === 'HOSTING' ||
                room.phase === 'SEARCHING' ||
                room.phase === 'CONNECTING' ||
                room.phase === 'CONNECTED';
        const allEntered =
                room.gameId === gameId &&
                total > 0 &&
                room.participants.every((participant) => room.entered.includes(participant.id));
        const invalidCount = Boolean(capacity.validCounts && !capacity.validCounts.includes(total));
        const ready =
                room.phase === 'CONNECTED' &&
                allEntered &&
                total >= capacity.min &&
                total <= capacity.max &&
                !invalidCount;

        const gate: GameGate = !inRoom
                ? 'lobby'
                : total < capacity.min
                        ? 'too-few'
                        : total > capacity.max
                                ? 'too-many'
                                : invalidCount
                                        ? 'invalid-count'
                                        : room.gameId && room.gameId !== gameId
                                        ? 'other-game'
                                        : allEntered
                                                ? 'ready'
                                                : 'waiting';

        const seat: RoomSeat = room.seat ?? 'GUEST';
        const peer = useMemo<NearbyPeer | null>(() => {
                const opponent = room.participants.find((participant) => participant.id !== myId);
                return opponent ? { peerId: opponent.id, name: opponent.name } : null;
        }, [room.participants, myId]);

        useEffect(
                () => onGameMessage(gameId, (data, fromId) => latest.current.handlers.onMessage(data, fromId)),
                [gameId, onGameMessage],
        );
        useEffect(() => onGameDisconnected(() => latest.current.handlers.onDisconnected()), [onGameDisconnected]);

        // Entra no jogo quando a sala existe; sai ao fechar a tela.
        const entered = room.entered.includes(myId);
        const freeToEnter = !room.gameId || room.gameId === gameId;
        useEffect(() => {
                if (!inRoom || entered || !freeToEnter) return;
                latest.current.enterGame(gameId);
        }, [inRoom, entered, freeToEnter, gameId]);

        useEffect(() => {
                return () => {
                        latest.current.leaveGame();
                };
        }, [gameId]);

        const readyRef = useRef(false);
        const matchKeyRef = useRef<string | null>(null);
        const matchKey = room.entered.slice().sort().join('|');
        useEffect(() => {
                if (!ready) {
                        readyRef.current = false;
                        return;
                }
                if (readyRef.current) return;
                readyRef.current = true;

                // Mesma turma de antes = alguém caiu e voltou: retoma em vez de recomeçar.
                if (matchKeyRef.current === matchKey) {
                        latest.current.handlers.onResumed?.();
                        return;
                }

                matchKeyRef.current = matchKey;
                latest.current.handlers.onConnected(peer ?? { peerId: 'peer', name: 'Oponente' }, seat);
        }, [ready, peer, seat, matchKey]);

        const send = useCallback((text: string) => room.sendGame(text), [room]);

        const leave = useCallback(() => {
                latest.current.leaveGame();
                router.replace('/');
        }, []);

        return {
                phase: ready ? 'CONNECTED' : inRoom ? 'WAITING' : room.phase,
                seat,
                peer,
                error: room.error,
                supported: room.supported,
                transport: room.transport,
                gate,
                title: room.title,
                selfId: room.selfId,
                participants: room.participants,
                entered: room.entered,
                offline: room.offline,
                abandoned: room.abandoned,
                canReconnect: room.canReconnect,
                reconnectStatus: room.reconnectStatus,
                reconnectAttempt: room.reconnectAttempt,
                reconnect: room.reconnect,
                minPlayers: capacity.min,
                maxPlayers: capacity.max,
                roomGameId: room.gameId,
                send,
                sendTo: room.sendGameTo,
                leave,
                leaveGame: () => latest.current.leaveGame(),
                openRoom: room.openModal,
        };
}
