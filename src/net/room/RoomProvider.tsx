import { RoomModal } from '@/components/RoomModal';
import { RoomToasts } from '@/components/RoomToasts';
import { GAMES_CATALOG } from '@/constants/games';
import { lan } from '@/net/lan';
import { nearby } from '@/net/nearby';
import type { NearbyPeer } from '@/net/nearbyTypes';
import { readSession, writeSession } from '@/storage/session';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { roomTransport, setRoomTransport, type RoomTransportKind } from './roomTransport';
import {
        RoomContext,
        type ReconnectStatus,
        type RoomContextValue,
        type RoomPhase,
        type RoomSeat,
        type RoomToast,
} from './roomContext';
import {
        AUTO_RECONNECT_ATTEMPTS,
        AUTO_RECONNECT_DELAY_MS,
        AUTO_RECONNECT_SCAN_MS,
        DEFAULT_HOST_NAME,
        HOST_ID,
        MAX_NAME_LENGTH,
        RECONNECT_GRACE_MS,
        ROOM_MAX_PARTICIPANTS,
        type RoomEnvelope,
        type RoomSnapshot,
        abandonGame,
        canJoinRoom,
        cleanName,
        createSnapshot,
        decodeEnvelope,
        encodeEnvelope,
        enterGame,
        isPeerForRoom,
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
        const [transport, setTransport] = useState<RoomTransportKind>('bluetooth');
        const [lanAddress, setLanAddress] = useState<string | null>(null);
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
        const [reconnectStatus, setReconnectStatus] = useState<ReconnectStatus>('idle');
        const [reconnectAttempt, setReconnectAttempt] = useState(0);

        const seatRef = useRef<RoomSeat | null>(null);
        const transportRef = useRef<RoomTransportKind>('bluetooth');
        const lanAddressRef = useRef<string | null>(null);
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
        const autoReconnectRef = useRef(false);
        const reconnectAttemptRef = useRef(0);
        const reconnectDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
        const reconnectScanTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
        const scheduleAutoReconnectRef = useRef<(attempt: number) => void>(() => {});
        /** Últimos pacotes de jogo enviados pelo anfitrião, para reenviar a quem volta. */
        const lastPayloadsRef = useRef<Map<string, string[]>>(new Map());
        /** Visões privadas por `gameId:participantId`, para reenviar a quem reconecta. */
        const lastTargetedRef = useRef<Map<string, string[]>>(new Map());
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
        const selectTransport = useCallback((kind: RoomTransportKind) => {
                const previous = transportRef.current;
                setRoomTransport(kind);
                if (previous === kind) return;
                if (previous === 'lan') lan.stop().catch(() => {});
                else nearby.stop().catch(() => {});
                transportRef.current = kind;
                setTransport(kind);
                setLanAddress(null);
                lanAddressRef.current = null;
        }, []);

        const clearReconnectTimers = useCallback(() => {
                if (reconnectDelayTimerRef.current) {
                        clearTimeout(reconnectDelayTimerRef.current);
                        reconnectDelayTimerRef.current = null;
                }
                if (reconnectScanTimerRef.current) {
                        clearTimeout(reconnectScanTimerRef.current);
                        reconnectScanTimerRef.current = null;
                }
        }, []);

        const resetReconnectState = useCallback(() => {
                clearReconnectTimers();
                autoReconnectRef.current = false;
                reconnectAttemptRef.current = 0;
                setReconnectAttempt(0);
                setReconnectStatus('idle');
        }, [clearReconnectTimers]);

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
                roomTransport.send(peerId, encodeEnvelope(envelope)).catch(() => {});
        }, []);

        /**
         * O Android usa o package name como serviceId, então todos os aparelhos do
         * app se veem; o código da sala vai no nome anunciado e é filtrado aqui.
         */
        const matchesRoom = useCallback((peer: NearbyPeer): boolean => {
                return !codeRef.current || isPeerForRoom(peer.name, codeRef.current);
        }, []);

        const broadcast = useCallback((envelope: RoomEnvelope, exceptId?: string) => {
                const text = encodeEnvelope(envelope);
                peerIdsRef.current.forEach((peerId, id) => {
                        if (id !== exceptId) roomTransport.send(peerId, text).catch(() => {});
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
                payloads.forEach((data) => roomTransport.send(peerId, text(data)).catch(() => {}));
        }, []);

        const replayTargetedTo = useCallback((peerId: string, participantId: string) => {
                const gameId = snapshotRef.current?.gameId;
                if (!gameId) return;

                const payloads = lastTargetedRef.current.get(`${gameId}:${participantId}`);
                if (!payloads?.length) return;

                const text = (data: string) => encodeEnvelope({ t: 'GAME', gameId, data });
                payloads.forEach((data) => roomTransport.send(peerId, text(data)).catch(() => {}));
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
                                        const fallback = `Jogador ${current.participants.length + 1}`;
                                        const name =
                                                cleanName(envelope.name) ??
                                                (returning ? nameOf(current, envelope.id) : fallback);

                                        if (!canJoinRoom(current, envelope.id)) {
                                                sendTo(peerId, { t: 'ROOM_FULL', max: ROOM_MAX_PARTICIPANTS });
                                                pushToast(`${name} tentou entrar, mas a sala está cheia.`);
                                                return;
                                        }

                                        peerIdsRef.current.set(envelope.id, peerId);
                                        clearGrace(envelope.id);
                                        applySnapshot(withParticipant(current, { id: envelope.id, name }));
                                        broadcastState();
                                        replayGameTo(peerId);
                                        replayTargetedTo(peerId, envelope.id);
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
                                        const next = abandonGame(current, id, 'left');
                                        applySnapshot(leaveGame(next, id));
                                        broadcastState();
                                        if (next.abandoned && !current.abandoned) {
                                                pushToast(`${nameOf(current, id)} saiu da partida — W.O.`);
                                        }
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
                [applySnapshot, broadcast, broadcastState, clearGrace, deliverGame, participantForPeer, pushToast, replayGameTo, replayTargetedTo, sendTo],
        );

        const guestHandle = useCallback(
                (envelope: RoomEnvelope) => {
                        switch (envelope.t) {
                                case 'STATE':
                                        applySnapshot(envelope.snapshot);
                                        setPhase('CONNECTED');
                                        setCanReconnect(false);
                                        canReconnectRef.current = false;
                                        resetReconnectState();
                                        setError(null);
                                        break;
                                case 'TOAST':
                                        pushToast(envelope.text);
                                        break;
                                case 'ROOM_FULL': {
                                        leavingRef.current = true;
                                        autoConnectRef.current = false;
                                        canReconnectRef.current = false;
                                        seatRef.current = null;
                                        hostPeerIdRef.current = null;
                                        codeRef.current = '';
                                        lanAddressRef.current = null;
                                        setLanAddress(null);
                                        roomTransport.stop().catch(() => {});
                                        roomTransport.disconnect().catch(() => {});
                                        setSeat(null);
                                        setPhase('IDLE');
                                        setCode('');
                                        setPeers([]);
                                        setCanReconnect(false);
                                        resetReconnectState();
                                        applySnapshot(null);
                                        setError(`A sala está cheia (máximo de ${envelope.max} aparelhos).`);
                                        pushToast(`Sala cheia: máximo de ${envelope.max} aparelhos.`);
                                        break;
                                }
                                case 'GAME':
                                        deliverGame(envelope.gameId, envelope.data, HOST_ID);
                                        break;
                                default:
                                        break;
                        }
                },
                [applySnapshot, deliverGame, pushToast, resetReconnectState],
        );

        const prepare = useCallback(async () => {
                const kind = transportRef.current;
                setRoomTransport(kind);
                setError(null);
                if (!(kind === 'lan' ? lan.supported : nearby.supported)) {
                        setError(
                                kind === 'lan'
                                        ? 'Jogar por rede local só funciona no app Android ou iOS.'
                                        : 'Jogar por Bluetooth só funciona no app Android.',
                        );
                        return false;
                }
                if (!(await roomTransport.requestPermissions())) {
                        setError(
                                kind === 'lan'
                                        ? 'Permissão de rede local é necessária para jogar no mesmo Wi-Fi.'
                                        : 'Permissões de Bluetooth e localização são necessárias.',
                        );
                        return false;
                }
                if (!(await roomTransport.isAvailable())) {
                        setError(
                                kind === 'lan'
                                        ? 'Conecte os dois aparelhos no mesmo Wi-Fi para jogar.'
                                        : 'Google Play Services não está disponível neste aparelho.',
                        );
                        return false;
                }
                return true;
        }, []);

        /**
         * Tenta voltar sozinho à sala que caiu. Cada tentativa procura o código,
         * conecta no primeiro anúncio encontrado e desiste após alguns segundos.
         */
        const scheduleAutoReconnect = useCallback(
                (attempt: number) => {
                        if (transportRef.current === 'lan') return;
                        if (leavingRef.current || seatRef.current !== 'GUEST' || !codeRef.current) return;

                        if (attempt > AUTO_RECONNECT_ATTEMPTS) {
                                autoReconnectRef.current = false;
                                reconnectAttemptRef.current = AUTO_RECONNECT_ATTEMPTS;
                                setReconnectAttempt(AUTO_RECONNECT_ATTEMPTS);
                                setReconnectStatus('failed');
                                setError('Não foi possível reconectar automaticamente. Toque em Reconectar.');
                                pushToast('Não foi possível reconectar automaticamente. Abra a sala para tentar de novo.');
                                return;
                        }

                        reconnectAttemptRef.current = attempt;
                        setReconnectAttempt(attempt);
                        setReconnectStatus('trying');
                        setError(`Tentando reconectar… (${attempt}/${AUTO_RECONNECT_ATTEMPTS})`);

                        if (reconnectDelayTimerRef.current) clearTimeout(reconnectDelayTimerRef.current);
                        reconnectDelayTimerRef.current = setTimeout(async () => {
                                reconnectDelayTimerRef.current = null;
                                if (leavingRef.current || seatRef.current !== 'GUEST' || !codeRef.current) return;
                                if (!(await prepare())) {
                                        autoReconnectRef.current = false;
                                        reconnectAttemptRef.current = AUTO_RECONNECT_ATTEMPTS;
                                        setReconnectAttempt(AUTO_RECONNECT_ATTEMPTS);
                                        setReconnectStatus('failed');
                                        return;
                                }
                                if (leavingRef.current || seatRef.current !== 'GUEST' || !codeRef.current) return;

                                autoConnectRef.current = true;
                                autoReconnectRef.current = true;
                                setReconnectStatus('trying');
                                setError(`Tentando reconectar… (${attempt}/${AUTO_RECONNECT_ATTEMPTS})`);
                                setPhase('SEARCHING');

                                if (reconnectScanTimerRef.current) clearTimeout(reconnectScanTimerRef.current);
                                reconnectScanTimerRef.current = setTimeout(() => {
                                        reconnectScanTimerRef.current = null;
                                        if (leavingRef.current || seatRef.current !== 'GUEST') return;
                                        autoConnectRef.current = false;
                                        roomTransport.stop().catch(() => {});
                                        setPhase('IDLE');
                                        scheduleAutoReconnectRef.current(attempt + 1);
                                }, AUTO_RECONNECT_SCAN_MS);

                                try {
                                        await roomTransport.stop().catch(() => {});
                                        await roomTransport.discover(serviceName(codeRef.current));
                                } catch {
                                        if (reconnectScanTimerRef.current) {
                                                clearTimeout(reconnectScanTimerRef.current);
                                                reconnectScanTimerRef.current = null;
                                        }
                                        autoConnectRef.current = false;
                                        setPhase('IDLE');
                                        scheduleAutoReconnectRef.current(attempt + 1);
                                }
                        }, attempt === 1 ? 0 : AUTO_RECONNECT_DELAY_MS);
                },
                [prepare, pushToast],
        );

        useEffect(() => {
                scheduleAutoReconnectRef.current = scheduleAutoReconnect;
        }, [scheduleAutoReconnect]);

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
                const unsubscribe = roomTransport.subscribe({
                        onPeerFound: (found) => {
                                if (!matchesRoom(found)) return;
                                if (autoConnectRef.current) {
                                        autoConnectRef.current = false;
                                        if (reconnectScanTimerRef.current) {
                                                clearTimeout(reconnectScanTimerRef.current);
                                                reconnectScanTimerRef.current = null;
                                        }
                                        setPhase('CONNECTING');
                                        roomTransport.connect(found.peerId).catch(() => {
                                                setPhase('IDLE');
                                                if (autoReconnectRef.current) {
                                                        setError('A reconexão falhou. Tentando de novo…');
                                                        scheduleAutoReconnectRef.current(reconnectAttemptRef.current + 1);
                                                } else {
                                                        setError('A conexão falhou. Tente novamente.');
                                                }
                                        });
                                        return;
                                }
                                setPeers((prev) => (prev.some((item) => item.peerId === found.peerId) ? prev : [...prev, found]));
                        },
                        onPeerLost: (peerId) => setPeers((prev) => prev.filter((item) => item.peerId !== peerId)),
                        onInvitation: (invitation) => {
                                if (!matchesRoom(invitation)) return;
                                roomTransport.accept(invitation.peerId).catch(() => setError('Não foi possível aceitar a conexão.'));
                        },
                        onConnected: (peer) => {
                                if (!matchesRoom(peer)) {
                                        roomTransport.disconnect(peer.peerId).catch(() => {});
                                        return;
                                }
                                setPhase('CONNECTED');
                                setPeers([]);
                                if (seatRef.current === 'GUEST') {
                                        resetReconnectState();
                                        canReconnectRef.current = false;
                                        setCanReconnect(false);
                                        setError(null);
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

                                                const next = abandonGame(latest, id, 'timeout');
                                                applySnapshot(withoutParticipant(next, id));
                                                broadcastState();
                                                pushToast(
                                                        next.abandoned
                                                                ? `${nameOf(latest, id)} não voltou — W.O.`
                                                                : `${nameOf(latest, id)} saiu da sala`,
                                                );
                                                if (latest.participants.length <= 1) setPhase('HOSTING');
                                                gameDisconnectedRef.current.forEach((handler) => handler());
                                        }, RECONNECT_GRACE_MS);
                                        graceTimersRef.current.set(id, timer);
                                        return;
                                }

                                // Convidado: mantém a sala na memória e tenta voltar sozinho.
                                hostPeerIdRef.current = null;
                                resetReconnectState();
                                canReconnectRef.current = true;
                                setCanReconnect(true);
                                setPhase('IDLE');

                                if (transportRef.current === 'lan') {
                                        setReconnectStatus('failed');
                                        setError('A conexão caiu. Toque em Reconectar para voltar pelo mesmo IP.');
                                        pushToast('Conexão caiu — toque em Reconectar.');
                                        gameDisconnectedRef.current.forEach((handler) => handler());
                                        return;
                                }

                                setReconnectStatus('trying');
                                setError('A conexão caiu. Tentando reconectar…');
                                pushToast('Conexão caiu — tentando reconectar…');
                                scheduleAutoReconnectRef.current(1);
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
                        roomTransport.stop();
                        roomTransport.disconnect();
                };
        }, [applySnapshot, broadcastState, matchesRoom, participantForPeer, pushToast, resetReconnectState, sendTo]);

        useEffect(
                () => () => {
                        graceTimersRef.current.forEach((timer) => clearTimeout(timer));
                        graceTimersRef.current.clear();
                        clearReconnectTimers();
                },
                [clearReconnectTimers],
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

        const createRoom = useCallback(
                async (customCode?: string, kind: RoomTransportKind = transportRef.current) => {
                        selectTransport(kind);
                        if (!(await prepare())) {
                                setPhase('ERROR');
                                return;
                        }
                        const roomCode = (customCode ?? '').trim() || randomRoomCode();
                        leavingRef.current = false;
                        autoConnectRef.current = false;
                        canReconnectRef.current = false;
                        setCanReconnect(false);
                        resetReconnectState();
                        seatRef.current = 'HOST';
                        selfIdRef.current = HOST_ID;
                        codeRef.current = roomCode;
                        setSelfId(HOST_ID);
                        peerIdsRef.current.clear();
                        lastPayloadsRef.current.clear();
                        lastTargetedRef.current.clear();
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
                        if (kind === 'lan') {
                                lanAddressRef.current = null;
                                setLanAddress(null);
                        }
                        try {
                                const address = await roomTransport.advertise(serviceName(roomCode));
                                if (kind === 'lan') {
                                        lanAddressRef.current = address;
                                        setLanAddress(address);
                                }
                        } catch {
                                setError(
                                        kind === 'lan'
                                                ? 'Não foi possível abrir a sala. Confira o Wi-Fi e tente de novo.'
                                                : 'Não foi possível abrir a sala. Verifique o Bluetooth.',
                                );
                                setPhase('ERROR');
                        }
                },
                [applySnapshot, prepare, resetReconnectState, selectTransport],
        );

        const joinRoom = useCallback(
                async (roomCode: string, address?: string) => {
                        const kind = transportRef.current;
                        selectTransport(kind);
                        const target = address?.trim() ?? '';
                        if (kind === 'lan' && !target) {
                                setError('Informe o IP que aparece no aparelho que criou a sala.');
                                setPhase('IDLE');
                                return;
                        }
                        if (!(await prepare())) {
                                setPhase('ERROR');
                                return;
                        }
                        const trimmed = roomCode.trim();
                        leavingRef.current = false;
                        autoConnectRef.current = false;
                        canReconnectRef.current = false;
                        setCanReconnect(false);
                        resetReconnectState();
                        seatRef.current = 'GUEST';
                        const guestId = `guest-${Math.random().toString(36).slice(2, 8)}`;
                        selfIdRef.current = guestId;
                        codeRef.current = trimmed;
                        setSelfId(guestId);
                        hostPeerIdRef.current = null;
                        setSeat('GUEST');
                        setCode(trimmed);
                        setPeers([]);
                        lanAddressRef.current = kind === 'lan' ? target : null;
                        setLanAddress(kind === 'lan' ? target : null);
                        setPhase(kind === 'lan' ? 'CONNECTING' : 'SEARCHING');
                        applySnapshot(null);
                        try {
                                await roomTransport.discover(serviceName(trimmed));
                                if (kind === 'lan') {
                                        await lan.stop().catch(() => {});
                                        await roomTransport.connect(target);
                                }
                        } catch {
                                setError(
                                        kind === 'lan'
                                                ? 'Não foi possível conectar. Confira o IP e se os dois estão no mesmo Wi-Fi.'
                                                : 'Não foi possível procurar salas. Verifique o Bluetooth.',
                                );
                                setPhase('ERROR');
                        }
                },
                [applySnapshot, prepare, resetReconnectState, selectTransport],
        );

        /** Varredura da rede local: só o Wi-Fi tem o que procurar, o Bluetooth já anuncia. */
        const scanRooms = useCallback(async () => {
                if (transportRef.current !== 'lan') return [];
                return roomTransport.scan?.().catch(() => []) ?? [];
        }, []);

        const connectTo = useCallback(async (peer: NearbyPeer) => {
                setError(null);
                setPhase('CONNECTING');
                try {
                        await roomTransport.connect(peer.peerId);
                } catch {
                        setError('A conexão falhou. Tente novamente.');
                        setPhase('SEARCHING');
                }
        }, []);

        /** Reinicia a sequência automática; o assento guardado continua o mesmo. */
        const reconnect = useCallback(async () => {
                if (seatRef.current !== 'GUEST' || !codeRef.current) return;
                leavingRef.current = false;
                setRoomTransport(transportRef.current);

                resetReconnectState();
                canReconnectRef.current = true;
                setCanReconnect(true);

                if (transportRef.current === 'lan') {
                        const address = lanAddressRef.current;
                        if (!address) {
                                setError('Endereço da sala perdido. Entre de novo com o IP e o código.');
                                setPhase('IDLE');
                                return;
                        }
                        setPhase('CONNECTING');
                        setReconnectStatus('trying');
                        try {
                                await roomTransport.discover(serviceName(codeRef.current));
                                await roomTransport.connect(address);
                        } catch {
                                setReconnectStatus('failed');
                                setError('Não foi possível reconectar. Confira o Wi-Fi e o IP da sala.');
                                setPhase('IDLE');
                        }
                        return;
                }

                setPhase('IDLE');
                scheduleAutoReconnectRef.current(1);
        }, [resetReconnectState]);

        const leaveRoom = useCallback(async () => {
                leavingRef.current = true;
                autoConnectRef.current = false;
                canReconnectRef.current = false;
                try {
                        await roomTransport.disconnect();
                        await roomTransport.stop();
                } finally {
                        graceTimersRef.current.forEach((timer) => clearTimeout(timer));
                        graceTimersRef.current.clear();
                        lastPayloadsRef.current.clear();
                        lastTargetedRef.current.clear();
                        seatRef.current = null;
                        hostPeerIdRef.current = null;
                        peerIdsRef.current.clear();
                        codeRef.current = '';
                        lanAddressRef.current = null;
                        setLanAddress(null);
                        setSeat(null);
                        setPhase('IDLE');
                        setCode('');
                        setPeers([]);
                        setError(null);
                        setCanReconnect(false);
                        resetReconnectState();
                        applySnapshot(null);
                }
        }, [applySnapshot, resetReconnectState]);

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
                        const next = abandonGame(current, HOST_ID, 'left');
                        applySnapshot(leaveGame(next, HOST_ID));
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
                        peerIdsRef.current.forEach((peerId) => roomTransport.send(peerId, envelope).catch(() => {}));
                        return;
                }

                const host = hostPeerIdRef.current;
                if (host) roomTransport.send(host, envelope).catch(() => {});
        }, []);

        /** Visão privada (mão de cada jogador) vai só para o peer daquele participante. */
        const sendGameTo = useCallback((participantId: string, data: string) => {
                const gameId = snapshotRef.current?.gameId;
                if (!gameId) return;

                const key = `${gameId}:${participantId}`;
                const history = lastTargetedRef.current.get(key) ?? [];
                lastTargetedRef.current.set(key, [...history.slice(-3), data]);

                const peerId = peerIdsRef.current.get(participantId);
                if (!peerId) return;
                roomTransport.send(peerId, encodeEnvelope({ t: 'GAME', gameId, data })).catch(() => {});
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

        const supported = transport === 'lan' ? lan.supported : nearby.supported;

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
                        abandoned: snapshot?.abandoned ?? null,
                        maxParticipants: ROOM_MAX_PARTICIPANTS,
                        selfId,
                        nickname,
                        nicknameReady,
                        nicknameAsked,
                        title: roomTitle(snapshot),
                        peers,
                        error,
                        canReconnect,
                        reconnectStatus,
                        reconnectAttempt,
                        toasts,
                        modalOpen,
                        supported,
                        transport,
                        lanAddress,
                        selectTransport,
                        openModal: () => setModalOpen(true),
                        closeModal: () => setModalOpen(false),
                        dismissToast: (id) => setToasts((prev) => prev.filter((item) => item.id !== id)),
                        setNickname,
                        clearNickname,
                        skipNicknamePrompt,
                        createRoom,
                        joinRoom,
                        scanRooms,
                        connectTo,
                        reconnect,
                        leaveRoom,
                        enterGame: enterGameAction,
                        leaveGame: leaveGameAction,
                        sendGame,
                        sendGameTo,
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
                        reconnectStatus,
                        reconnectAttempt,
                        toasts,
                        modalOpen,
                        supported,
                        transport,
                        lanAddress,
                        selectTransport,
                        setNickname,
                        clearNickname,
                        skipNicknamePrompt,
                        createRoom,
                        joinRoom,
                        scanRooms,
                        connectTo,
                        reconnect,
                        leaveRoom,
                        enterGameAction,
                        leaveGameAction,
                        sendGame,
                        sendGameTo,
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
