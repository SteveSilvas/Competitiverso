import { RoomModal } from '@/components/RoomModal';
import { RoomToasts } from '@/components/RoomToasts';
import { GAMES_CATALOG } from '@/constants/games';
import { nearby } from '@/net/nearby';
import type { NearbyPeer } from '@/net/nearbyTypes';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { RoomContext, type RoomContextValue, type RoomPhase, type RoomSeat, type RoomToast } from './roomContext';
import {
        HOST_ID,
        type RoomEnvelope,
        type RoomSnapshot,
        decodeEnvelope,
        encodeEnvelope,
        enterGame,
        leaveGame,
        nameOf,
        randomRoomCode,
        serviceName,
        withParticipant,
        withoutParticipant,
} from './roomTypes';

function gameTitle(gameId: string | null): string {
        return GAMES_CATALOG.find((game) => game.id === gameId)?.title ?? 'outro jogo';
}

export function RoomProvider({ children }: { children: ReactNode }) {
        const [phase, setPhase] = useState<RoomPhase>('IDLE');
        const [seat, setSeat] = useState<RoomSeat | null>(null);
        const [code, setCode] = useState('');
        const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
        const [peers, setPeers] = useState<NearbyPeer[]>([]);
        const [error, setError] = useState<string | null>(null);
        const [toasts, setToasts] = useState<RoomToast[]>([]);
        const [modalOpen, setModalOpen] = useState(false);
        const [selfId, setSelfId] = useState(HOST_ID);

        const seatRef = useRef<RoomSeat | null>(null);
        /** Ignora o `onDisconnected` de quem saiu de propósito. */
        const leavingRef = useRef(false);
        const snapshotRef = useRef<RoomSnapshot | null>(null);
        const selfIdRef = useRef(HOST_ID);
        const hostPeerIdRef = useRef<string | null>(null);
        const peerIdsRef = useRef<Map<string, string>>(new Map());
        const gameHandlersRef = useRef<Map<string, (data: string, fromId: string | null) => void>>(new Map());
        const gameDisconnectedRef = useRef<Set<() => void>>(new Set());
        const toastSeqRef = useRef(0);
        const handlersRef = useRef<{
                host: (peerId: string, envelope: RoomEnvelope) => void;
                guest: (envelope: RoomEnvelope) => void;
        } | null>(null);

        const pushToast = useCallback((text: string) => {
                const id = ++toastSeqRef.current;
                setToasts((prev) => [...prev.slice(-2), { id, text }]);
                setTimeout(() => setToasts((prev) => prev.filter((item) => item.id !== id)), 4500);
        }, []);

        const applySnapshot = useCallback((next: RoomSnapshot | null) => {
                snapshotRef.current = next;
                setSnapshot(next);
        }, []);

        const participantForPeer = useCallback((peerId: string): string | null => {
                for (const [id, mapped] of peerIdsRef.current.entries()) {
                        if (mapped === peerId) return id;
                }
                return null;
        }, []);

        const deliverGame = useCallback((gameId: string, data: string, fromId: string | null = null) => {
                gameHandlersRef.current.get(gameId)?.(data, fromId);
        }, []);

        const sendTo = useCallback((peerId: string, envelope: RoomEnvelope) => {
                nearby.send(peerId, encodeEnvelope(envelope)).catch(() => {});
        }, []);

        const broadcast = useCallback((envelope: RoomEnvelope, exceptId?: string) => {
                const text = encodeEnvelope(envelope);
                peerIdsRef.current.forEach((peerId, id) => {
                        if (id !== exceptId) nearby.send(peerId, text).catch(() => {});
                });
        }, []);

        const broadcastState = useCallback(() => {
                const current = snapshotRef.current;
                if (!current) return;
                broadcast({ t: 'STATE', snapshot: current });
        }, [broadcast]);

        const hostHandle = useCallback(
                (peerId: string, envelope: RoomEnvelope) => {
                        const current = snapshotRef.current;
                        if (!current) return;

                        switch (envelope.t) {
                                case 'HELLO': {
                                        peerIdsRef.current.set(envelope.id, peerId);
                                        const name = `Jogador ${current.participants.length + 1}`;
                                        const next = withParticipant(current, { id: envelope.id, name });
                                        applySnapshot(next);
                                        broadcastState();
                                        pushToast(`${name} entrou na sala`);
                                        break;
                                }
                                case 'ENTER': {
                                        const id = participantForPeer(peerId);
                                        if (!id) return;
                                        const result = enterGame(current, id, envelope.gameId);
                                        if (!result.accepted) {
                                                sendTo(peerId, {
                                                        t: 'TOAST',
                                                        text: `A sala já está em ${gameTitle(current.gameId)}.`,
                                                });
                                                return;
                                        }
                                        applySnapshot(result.snapshot);
                                        const text = `${nameOf(result.snapshot, id)} entrou em ${gameTitle(envelope.gameId)}`;
                                        pushToast(text);
                                        broadcast({ t: 'TOAST', text }, id);
                                        broadcastState();
                                        break;
                                }
                                case 'LEAVE_GAME': {
                                        const id = participantForPeer(peerId);
                                        if (!id) return;
                                        applySnapshot(leaveGame(current, id));
                                        broadcastState();
                                        break;
                                }
                                case 'GAME': {
                                        const from = participantForPeer(peerId);
                                        broadcast(envelope, from ?? undefined);
                                        deliverGame(envelope.gameId, envelope.data, from);
                                        break;
                                }
                                default:
                                        break;
                        }
                },
                [applySnapshot, broadcast, broadcastState, deliverGame, participantForPeer, pushToast, sendTo],
        );

        const guestHandle = useCallback(
                (envelope: RoomEnvelope) => {
                        switch (envelope.t) {
                                case 'STATE':
                                        applySnapshot(envelope.snapshot);
                                        setPhase('CONNECTED');
                                        break;
                                case 'TOAST':
                                        pushToast(envelope.text);
                                        break;
                                case 'GAME':
                                        deliverGame(envelope.gameId, envelope.data, HOST_ID);
                                        break;
                                default:
                                        break;
                        }
                },
                [applySnapshot, deliverGame, pushToast],
        );

        useEffect(() => {
                handlersRef.current = { host: hostHandle, guest: guestHandle };
        });

        useEffect(() => {
                const unsubscribe = nearby.subscribe({
                        onPeerFound: (found) =>
                                setPeers((prev) => (prev.some((item) => item.peerId === found.peerId) ? prev : [...prev, found])),
                        onPeerLost: (peerId) => setPeers((prev) => prev.filter((item) => item.peerId !== peerId)),
                        onInvitation: (invitation) => {
                                nearby.accept(invitation.peerId).catch(() => setError('Não foi possível aceitar a conexão.'));
                        },
                        onConnected: (peer) => {
                                setPhase('CONNECTED');
                                setPeers([]);
                                if (seatRef.current === 'GUEST') {
                                        hostPeerIdRef.current = peer.peerId;
                                        sendTo(peer.peerId, { t: 'HELLO', id: selfIdRef.current });
                                }
                        },
                        onDisconnected: (peerId) => {
                                if (leavingRef.current) return;

                                if (seatRef.current === 'HOST') {
                                        const id = participantForPeer(peerId);
                                        const current = snapshotRef.current;
                                        if (!id || !current) return;
                                        const next = withoutParticipant(current, id);
                                        peerIdsRef.current.delete(id);
                                        applySnapshot(next);
                                        broadcastState();
                                        pushToast(`${nameOf(current, id)} saiu da sala`);
                                        if (next.participants.length <= 1) setPhase('HOSTING');
                                        gameDisconnectedRef.current.forEach((handler) => handler());
                                        return;
                                }

                                hostPeerIdRef.current = null;
                                applySnapshot(null);
                                setPhase('IDLE');
                                setError('A sala foi encerrada.');
                                gameDisconnectedRef.current.forEach((handler) => handler());
                        },
                        onText: (peerId, text) => {
                                const envelope = decodeEnvelope(text);
                                if (!envelope) return;
                                if (seatRef.current === 'HOST') handlersRef.current?.host(peerId, envelope);
                                else handlersRef.current?.guest(envelope);
                        },
                });

                return () => {
                        unsubscribe();
                        nearby.stop();
                        nearby.disconnect();
                };
        }, [applySnapshot, broadcastState, participantForPeer, pushToast, sendTo]);

        const prepare = useCallback(async () => {
                setError(null);
                if (!nearby.supported) {
                        setError('Jogar por Bluetooth só funciona no app Android.');
                        return false;
                }
                if (!(await nearby.requestPermissions())) {
                        setError('Permissões de Bluetooth e localização são necessárias.');
                        return false;
                }
                if (!(await nearby.isAvailable())) {
                        setError('Google Play Services não está disponível neste aparelho.');
                        return false;
                }
                return true;
        }, []);

        const createRoom = useCallback(
                async (customCode?: string) => {
                        if (!(await prepare())) {
                                setPhase('ERROR');
                                return;
                        }
                        const roomCode = (customCode ?? '').trim() || randomRoomCode();
                        leavingRef.current = false;
                        seatRef.current = 'HOST';
                        selfIdRef.current = HOST_ID;
                        setSelfId(HOST_ID);
                        peerIdsRef.current.clear();
                        setSeat('HOST');
                        setCode(roomCode);
                        setPeers([]);
                        setPhase('HOSTING');
                        applySnapshot({
                                code: roomCode,
                                gameId: null,
                                entered: [],
                                participants: [{ id: HOST_ID, name: 'Anfitrião' }],
                        });
                        try {
                                await nearby.advertise(serviceName(roomCode));
                        } catch {
                                setError('Não foi possível abrir a sala. Verifique o Bluetooth.');
                                setPhase('ERROR');
                        }
                },
                [applySnapshot, prepare],
        );

        const joinRoom = useCallback(
                async (roomCode: string) => {
                        if (!(await prepare())) {
                                setPhase('ERROR');
                                return;
                        }
                        const trimmed = roomCode.trim();
                        leavingRef.current = false;
                        seatRef.current = 'GUEST';
                        const guestId = `guest-${Math.random().toString(36).slice(2, 8)}`;
                        selfIdRef.current = guestId;
                        setSelfId(guestId);
                        hostPeerIdRef.current = null;
                        setSeat('GUEST');
                        setCode(trimmed);
                        setPeers([]);
                        setPhase('SEARCHING');
                        applySnapshot(null);
                        try {
                                await nearby.discover(serviceName(trimmed));
                        } catch {
                                setError('Não foi possível procurar salas. Verifique o Bluetooth.');
                                setPhase('ERROR');
                        }
                },
                [applySnapshot, prepare],
        );

        const connectTo = useCallback(async (peer: NearbyPeer) => {
                setError(null);
                setPhase('CONNECTING');
                try {
                        await nearby.connect(peer.peerId);
                } catch {
                        setError('A conexão falhou. Tente novamente.');
                        setPhase('SEARCHING');
                }
        }, []);

        const leaveRoom = useCallback(async () => {
                leavingRef.current = true;
                try {
                        await nearby.disconnect();
                        await nearby.stop();
                } finally {
                        seatRef.current = null;
                        hostPeerIdRef.current = null;
                        peerIdsRef.current.clear();
                        setSeat(null);
                        setPhase('IDLE');
                        setCode('');
                        setPeers([]);
                        setError(null);
                        applySnapshot(null);
                }
        }, [applySnapshot]);

        const enterGameAction = useCallback(
                (gameId: string) => {
                        const current = snapshotRef.current;
                        if (!current) return;

                        if (seatRef.current === 'HOST') {
                                const result = enterGame(current, HOST_ID, gameId);
                                if (!result.accepted) {
                                        pushToast(`A sala já está em ${gameTitle(current.gameId)}.`);
                                        return;
                                }
                                applySnapshot(result.snapshot);
                                broadcastState();
                                broadcast({ t: 'TOAST', text: `O anfitrião entrou em ${gameTitle(gameId)}` }, HOST_ID);
                                return;
                        }

                        const host = hostPeerIdRef.current;
                        if (host) sendTo(host, { t: 'ENTER', gameId });
                },
                [applySnapshot, broadcast, broadcastState, pushToast, sendTo],
        );

        const leaveGameAction = useCallback(() => {
                const current = snapshotRef.current;
                if (!current) return;

                if (seatRef.current === 'HOST') {
                        applySnapshot(leaveGame(current, HOST_ID));
                        broadcastState();
                        return;
                }

                const host = hostPeerIdRef.current;
                if (host) sendTo(host, { t: 'LEAVE_GAME' });
        }, [applySnapshot, broadcastState, sendTo]);

        const sendGame = useCallback((data: string) => {
                const gameId = snapshotRef.current?.gameId;
                if (!gameId) return;
                const envelope = encodeEnvelope({ t: 'GAME', gameId, data });

                if (seatRef.current === 'HOST') {
                        peerIdsRef.current.forEach((peerId) => nearby.send(peerId, envelope).catch(() => {}));
                        return;
                }

                const host = hostPeerIdRef.current;
                if (host) nearby.send(host, envelope).catch(() => {});
        }, []);

        const onGameMessage = useCallback((gameId: string, handler: (data: string, fromId: string | null) => void) => {
                gameHandlersRef.current.set(gameId, handler);
                return () => {
                        if (gameHandlersRef.current.get(gameId) === handler) gameHandlersRef.current.delete(gameId);
                };
        }, []);

        const onGameDisconnected = useCallback((handler: () => void) => {
                gameDisconnectedRef.current.add(handler);
                return () => {
                        gameDisconnectedRef.current.delete(handler);
                };
        }, []);

        const value = useMemo<RoomContextValue>(
                () => ({
                        phase,
                        seat,
                        code,
                        snapshot,
                        participants: snapshot?.participants ?? [],
                        gameId: snapshot?.gameId ?? null,
                        entered: snapshot?.entered ?? [],
                        selfId,
                        peers,
                        error,
                        toasts,
                        modalOpen,
                        supported: nearby.supported,
                        openModal: () => setModalOpen(true),
                        closeModal: () => setModalOpen(false),
                        dismissToast: (id) => setToasts((prev) => prev.filter((item) => item.id !== id)),
                        createRoom,
                        joinRoom,
                        connectTo,
                        leaveRoom,
                        enterGame: enterGameAction,
                        leaveGame: leaveGameAction,
                        sendGame,
                        onGameMessage,
                        onGameDisconnected,
                }),
                [
                        phase,
                        seat,
                        selfId,
                        code,
                        snapshot,
                        peers,
                        error,
                        toasts,
                        modalOpen,
                        createRoom,
                        joinRoom,
                        connectTo,
                        leaveRoom,
                        enterGameAction,
                        leaveGameAction,
                        sendGame,
                        onGameMessage,
                        onGameDisconnected,
                ],
        );

        return (
                <RoomContext.Provider value={value}>
                        {children}
                        <RoomToasts />
                        <RoomModal />
                </RoomContext.Provider>
        );
}
