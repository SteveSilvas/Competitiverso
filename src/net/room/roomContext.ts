import type { LanRoomInfo } from '@/net/lanDiscovery';
import type { NearbyPeer } from '@/net/nearbyTypes';
import { createContext, useContext } from 'react';
import type { RoomAbandonment, RoomParticipant, RoomSnapshot } from './roomTypes';
import type { RoomTransportKind } from './roomTransport';

export type RoomPhase = 'IDLE' | 'HOSTING' | 'SEARCHING' | 'CONNECTING' | 'CONNECTED' | 'ERROR';
export type RoomSeat = 'HOST' | 'GUEST';
export type ReconnectStatus = 'idle' | 'trying' | 'failed';

export interface RoomToast {
        id: number;
        text: string;
}

/**
 * Estado da sala que sobrevive à navegação: a conexão é aberta uma vez, na home,
 * e as telas de jogo só entram nela. O anfitrião guarda o snapshot e transmite.
 */
export interface RoomContextValue {
        phase: RoomPhase;
        seat: RoomSeat | null;
        code: string;
        snapshot: RoomSnapshot | null;
        participants: RoomParticipant[];
        /** Jogo que a sala está montando (definido por quem entrou primeiro). */
        gameId: string | null;
        /** Ids de quem já abriu a tela do jogo. */
        entered: string[];
        /** Ids de quem caiu e ainda tem assento guardado. */
        offline: string[];
        /** W.O. da partida atual; a tela deve sair do jogo quando existir. */
        abandoned: RoomAbandonment | null;
        /** Limite de aparelhos na sala (anfitrião + convidados). */
        maxParticipants: number;
        selfId: string;
        /** Apelido salvo na sessão do aparelho. */
        nickname: string;
        /** A leitura da sessão terminou: dá para saber se falta apelido. */
        nicknameReady: boolean;
        /** Já dispensou o pedido de apelido nesta sessão. */
        nicknameAsked: boolean;
        /** "Sala do Steve" quando o anfitrião tem apelido. */
        title: string;
        peers: NearbyPeer[];
        error: string | null;
        /** Dá para tentar voltar para a sala que caiu. */
        canReconnect: boolean;
        /** Estado da tentativa automática de reconexão. */
        reconnectStatus: ReconnectStatus;
        reconnectAttempt: number;
        toasts: RoomToast[];
        modalOpen: boolean;
        supported: boolean;
        /** Bluetooth (Nearby) ou Wi-Fi local (TCP). */
        transport: RoomTransportKind;
        /** IP:porta que o anfitrião precisa mostrar no modo por rede. */
        lanAddress: string | null;
        selectTransport(kind: RoomTransportKind): void;
        openModal(): void;
        closeModal(): void;
        dismissToast(id: number): void;
        setNickname(name: string): void;
        /** Apaga o apelido e marca o pedido como dispensado numa única gravação. */
        clearNickname(): void;
        /** Marca que o pedido de apelido foi dispensado nesta sessão. */
        skipNicknamePrompt(): void;
        createRoom(code?: string, transport?: RoomTransportKind): Promise<void>;
        joinRoom(code: string, address?: string): Promise<void>;
        /** Procura salas abertas no Wi-Fi; vazio no Bluetooth e no navegador. */
        scanRooms(): Promise<LanRoomInfo[]>;
        connectTo(peer: NearbyPeer): Promise<void>;
        reconnect(): Promise<void>;
        leaveRoom(): Promise<void>;
        enterGame(gameId: string): void;
        leaveGame(): void;
        sendGame(data: string): void;
        /** Envia um pacote só para o participante (visão privada de cartas). */
        sendGameTo(participantId: string, data: string): void;
        onGameMessage(gameId: string, handler: (data: string, fromId: string | null) => void): () => void;
        onGameDisconnected(handler: () => void): () => void;
}

export const RoomContext = createContext<RoomContextValue | null>(null);

export function useRoom(): RoomContextValue {
        const value = useContext(RoomContext);
        if (!value) throw new Error('useRoom precisa estar dentro de RoomProvider.');
        return value;
}
