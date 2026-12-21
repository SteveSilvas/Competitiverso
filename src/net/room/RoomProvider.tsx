import { RoomModal } from '@/components/RoomModal';
import { RoomToasts } from '@/components/RoomToasts';
import { GAMES_CATALOG } from '@/constants/games';
import { nearby } from '@/net/nearby';
import type { NearbyPeer } from '@/net/nearbyTypes';
import { readSession, writeSession } from '@/storage/session';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { RoomContext, type RoomContextValue, type RoomPhase, type RoomSeat, type RoomToast } from './roomContext';
import {
        DEFAULT_HOST_NAME,
        HOST_ID,
        MAX_NAME_LENGTH,
        RECONNECT_GRACE_MS,
        type RoomEnvelope,
        type RoomSnapshot,
        cleanName,
        createSnapshot,
        decodeEnvelope,
        encodeEnvelope,
        enterGame,
        leaveGame,
        markOffline,
        nameOf,
        randomRoomCode,
        roomTitle,
        serviceName,
        withParticipant,
        withoutParticipant,
} from './roomTypes';

function gameTitle(gameId: string | null): string {
        return GAMES_CATALOG.find((game) => game.id === gameId)?.title ?? 'outro jogo';
}

const GRACE_SECONDS = Math.round(RECONNECT_GRACE_MS / 1000);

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
        const [nickname, setNicknameState] = useState('');
        const [nicknameReady, setNicknameReady] = useState(false);
        const [nicknameAsked, setNicknameAsked] = useState(false);
        const [canReconnect, setCanReconnect] = useState(false);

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
        const nicknameRef = useRef('');
        const codeRef = useRef('');
        const canReconnectRef = useRef(false);
        /** Liga sozinho quando a sala procurada é a que caiu. */
        const autoConnectRef = useRef(false);
        /** Últimos pacotes de jogo enviados pelo anfitrião, para reenviar a quem volta. */
        const lastPayloadsRef = useRef<Map<string, string[]>>(new Map());
        const graceTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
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

        /** Quem volta recebe de novo o último estado do jogo (e os assentos, no ludo). */
        const replayGameTo = useCallback((peerId: string) => {
                const gameId = snapshotRef.current?.gameId;
                if (!gameId) return;

                const payloads = lastPayloadsRef.current.get(gameId);
                if (!payloads?.length) return;

                const text = (data: string) => encodeEnvelope({ t: 'GAME', gameId, data });
                payloads.forEach((data) => nearby.send(peerId, text(data)).catch(() => {}));
        }, []);

        const clearGrace = useCallback((id: string) => {
                const timer = graceTimersRef.current.get(id);
                if (!timer) return;
                clearTimeout(timer);
                graceTimersRef.current.delete(id);
        }, []);

        const hostHandle = useCallback(
                (peerId: string, envelope: RoomEnvelope) => {
                        const current = snapshotRef.current;
                        if (!current) return;

                        switch (envelope.t) {
                                case 'HELLO': {
                                        const returning = current.participants.some((item) => item.id === envelope.id);
                                        peerIdsRef.current.set(envelope.id, peerId);
                                        clearGrace(envelope.id);

                                        const fallback = `Jogador ${current.participants.length + 1}`;
                                        const name =
                                                cleanName(envelope.name) ??
                                                (returning ? nameOf(current, envelope.id) : fallback);
                                        applySnapshot(withParticipant(current, { id: envelope.id, name }));
                                        broadcastState();
                                        replayGameTo(peerId);
                                        pushToast(`${name} ${returning ? 'voltou para a sala' : 'entrou na sala'}`);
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
                [applySnapshot, broadcast, broadcastState, clearGrace, deliverGame, participantForPeer, pushToast, replayGameTo, sendTo],
        );

        const guestHandle = useCallback(
                (envelope: RoomEnvelope) => {
                        switch (envelope.t) {
                                case 'STATE':
                                        applySnapshot(envelope.snapshot);
                                        setPhase('CONNECTED');
                                        setCanReconnect(false);
                                        canReconnectRef.current = false;
                                        setError(null);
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

        // Apelido da sessão: no web vem do sessionStorage, no nativo do cache do app.
        useEffect(() => {
                let alive = true;
                readSession()
                        .then((data) => {
                                if (!alive || !data) return;
                                if (data.nickname) {
                                        nicknameRef.current = data.nickname;
                                        setNicknameState(data.nickname);
                                }
                                if (data.nicknameAsked) setNicknameAsked(true);
                        })
                        .finally(() => {
                                // A home só pede o apelido depois desta leitura, senão o modal
                                // piscaria para quem já tem nome guardado.
                                if (alive) setNicknameReady(true);
                        });
                return () => {
                        alive = false;
                };
        }, []);

        useEffect(() => {
                const unsubscribe = nearby.subscribe({
                        onPeerFound: (found) => {
                                if (autoConnectRef.current) {
                                        autoConnectRef.current = false;
                                        setPhase('CONNECTING');
                                        nearby.connect(found.peerId).catch(() => {
                                                setError('A reconexão falhou. Tente novamente.');
                                                setPhase('IDLE');
                                        });
                                        return;
                                }
                                setPeers((prev) => (prev.some((item) => item.peerId === found.peerId) ? prev : [...prev, found]));
                        },
                        onPeerLost: (peerId) => setPeers((prev) => prev.filter((item) => item.peerId !== peerId)),
                        onInvitation: (invitation) => {
                                nearby.accept(invitation.peerId).catch(() => setError('Não foi possível aceitar a conexão.'));
                        },
                        onConnected: (peer) => {
                                setPhase('CONNECTED');
                                setPeers([]);
                                if (seatRef.current === 'GUEST') {
                                        hostPeerIdRef.current = peer.peerId;
                                        sendTo(peer.peerId, {
                                                t: 'HELLO',
                                                id: selfIdRef.current,
                                                name: cleanName(nicknameRef.current),
                                        });
                                }
                        },
                        onDisconnected: (peerId) => {
                                if (leavingRef.current) return;

                                if (seatRef.current === 'HOST') {
                                        const id = participantForPeer(peerId);
                                        const current = snapshotRef.current;
                                        if (!id || !current) return;

                                        // O assento fica guardado: a partida espera a reconexão.
                                        peerIdsRef.current.delete(id);
                                        applySnapshot(markOffline(current, id));
                                        broadcastState();
                                        pushToast(`${nameOf(current, id)} caiu — assento guardado por ${GRACE_SECONDS}s`);

                                        const timer = setTimeout(() => {
                                                const latest = snapshotRef.current;
                                                if (!latest) return;
                                                graceTimersRef.current.delete(id);
                                                if (!latest.offline.includes(id)) return;

                                                applySnapshot(withoutParticipant(latest, id));
                                                broadcastState();
                                                pushToast(`${nameOf(latest, id)} saiu da sala`);
                                                if (latest.participants.length <= 1) setPhase('HOSTING');
                                                gameDisconnectedRef.current.forEach((handler) => handler());
                                        }, RECONNECT_GRACE_MS);
                                        graceTimersRef.current.set(id, timer);
                                        return;
                                }

                                // Convidado: mantém a sala na memória para tentar voltar.
                                hostPeerIdRef.current = null;
                                canReconnectRef.current = true;
                                setCanReconnect(true);
                                setPhase('IDLE');
                                setError('A conexão caiu. Toque em Reconectar para voltar para a sala.');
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

        useEffect(
                () => () => {
                        graceTimersRef.current.forEach((timer) => clearTimeout(timer));
                        graceTimersRef.current.clear();
                },
                [],
        );

        const skipNicknamePrompt = useCallback(() => {
                setNicknameAsked(true);
                writeSession({ nicknameAsked: true });
        }, []);

        const setNickname = useCallback(
                (name: string) => {
                        const cleaned = name.replace(/\s+/g, ' ').slice(0, MAX_NAME_LENGTH);
                        nicknameRef.current = cleaned;
                        setNicknameState(cleaned);
                        writeSession({ nickname: cleaned });

                        const current = snapshotRef.current;
                        if (!current) return;

                        if (seatRef.current === 'HOST') {
                                applySnapshot(
                                        withParticipant(current, {
                                                id: HOST_ID,
                                                name: cleanName(cleaned) ?? DEFAULT_HOST_NAME,
                                        }),
                                );
                                broadcastState();
                                return;
                        }

                        const host = hostPeerIdRef.current;
                        if (host) {
                                sendTo(host, {
                                        t: 'HELLO',
                                        id: selfIdRef.current,
                                        name: cleanName(cleaned),
                                });
                        }
                },
                [applySnapshot, broadcastState, sendTo],
        );

        const clearNickname = useCallback(() => {
                setNickname('');
                setNicknameAsked(true);
                writeSession({ nickname: '', nicknameAsked: true });
        }, [setNickname]);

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
                        autoConnectRef.current = false;
                        canReconnectRef.current = false;
                        setCanReconnect(false);
                        seatRef.current = 'HOST';
                        selfIdRef.current = HOST_ID;
                        codeRef.current = roomCode;
                        setSelfId(HOST_ID);
                        peerIdsRef.current.clear();
                        lastPayloadsRef.current.clear();
                        setSeat('HOST');
                        setCode(roomCode);
                        setPeers([]);
                        setPhase('HOSTING');
                        applySnapshot(
                                createSnapshot(roomCode, {
                                        id: HOST_ID,
                                        name: cleanName(nicknameRef.current) ?? DEFAULT_HOST_NAME,
                                }),
                        );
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
                        autoConnectRef.current = false;
                        canReconnectRef.current = false;
                        setCanReconnect(false);
                        seatRef.current = 'GUEST';
                        const guestId = `guest-${Math.random().toString(36).slice(2, 8)}`;
                        selfIdRef.current = guestId;
                        codeRef.current = trimmed;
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

        /** Volta para a sala que caiu usando o mesmo id, então o assento é o mesmo. */
        const reconnect = useCallback(async () => {
                if (seatRef.current !== 'GUEST' || !codeRef.current) return;
                if (!(await prepare())) {
                        setPhase('IDLE');
                        return;
                }

                autoConnectRef.current = true;
                setPhase('SEARCHING');
                try {
                        await nearby.stop().catch(() => {});
                        await nearby.discover(serviceName(codeRef.current));
                } catch {
                        autoConnectRef.current = false;
                        setError('Não foi possível procurar a sala. Verifique o Bluetooth.');
                        setPhase('IDLE');
                }
        }, [prepare]);

        const leaveRoom = useCallback(async () => {
                leavingRef.current = true;
                autoConnectRef.current = false;
                canReconnectRef.current = false;
                try {
                        await nearby.disconnect();
                        await nearby.stop();
                } finally {
                        graceTimersRef.current.forEach((timer) => clearTimeout(timer));
                        graceTimersRef.current.clear();
                        lastPayloadsRef.current.clear();
                        seatRef.current = null;
                        hostPeerIdRef.current = null;
                        peerIdsRef.current.clear();
                        codeRef.current = '';
                        setSeat(null);
                        setPhase('IDLE');
                        setCode('');
                        setPeers([]);
                        setError(null);
                        setCanReconnect(false);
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
                        // Guarda os últimos pacotes para reenviar a quem reconectar.
                        const history = lastPayloadsRef.current.get(gameId) ?? [];
                        lastPayloadsRef.current.set(gameId, [...history.slice(-3), data]);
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
                        offline: snapshot?.offline ?? [],
                        selfId,
                        nickname,
                        nicknameReady,
                        nicknameAsked,
                        title: roomTitle(snapshot),
                        peers,
                        error,
                        canReconnect,
                        toasts,
                        modalOpen,
                        supported: nearby.supported,
                        openModal: () => setModalOpen(true),
                        closeModal: () => setModalOpen(false),
                        dismissToast: (id) => setToasts((prev) => prev.filter((item) => item.id !== id)),
                        setNickname,
                        clearNickname,
                        skipNicknamePrompt,
                        createRoom,
                        joinRoom,
                        connectTo,
                        reconnect,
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
                        nickname,
                        nicknameReady,
                        nicknameAsked,
                        code,
                        snapshot,
                        peers,
                        error,
                        canReconnect,
                        toasts,
                        modalOpen,
                        setNickname,
                        clearNickname,
                        skipNicknamePrompt,
                        createRoom,
                        joinRoom,
                        connectTo,
                        reconnect,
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
