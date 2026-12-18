import { useCallback, useEffect, useRef, useState } from 'react';
import { nearby } from './nearby';
import type { NearbyPeer } from './nearbyTypes';

export type RoomPhase = 'IDLE' | 'HOSTING' | 'SEARCHING' | 'CONNECTING' | 'CONNECTED' | 'ERROR';
export type RoomSeat = 'HOST' | 'GUEST';

interface UseNearbyRoomOptions {
	roomName: string;
	onMessage: (text: string) => void;
	onConnected: (peer: NearbyPeer, seat: RoomSeat) => void;
	onDisconnected: () => void;
}

/**
 * Ciclo de vida da sala: anunciar (host), descobrir (convidado), conectar,
 * enviar/receber texto e encerrar. Uma conexão por vez — suficiente para
 * Damas 1x1.
 */
export function useNearbyRoom({ roomName, onMessage, onConnected, onDisconnected }: UseNearbyRoomOptions) {
	const [phase, setPhase] = useState<RoomPhase>('IDLE');
	const [seat, setSeat] = useState<RoomSeat>('HOST');
	const [peers, setPeers] = useState<NearbyPeer[]>([]);
	const [peer, setPeer] = useState<NearbyPeer | null>(null);
	const [error, setError] = useState<string | null>(null);

	const callbacks = useRef({ onMessage, onConnected, onDisconnected });
	useEffect(() => {
		callbacks.current = { onMessage, onConnected, onDisconnected };
	}, [onMessage, onConnected, onDisconnected]);

	const seatRef = useRef<RoomSeat>('HOST');
	const peerRef = useRef<NearbyPeer | null>(null);
	const leavingRef = useRef(false);

	useEffect(() => {
		const unsubscribe = nearby.subscribe({
			onPeerFound: (found) =>
				setPeers((prev) => (prev.some((item) => item.peerId === found.peerId) ? prev : [...prev, found])),
			onPeerLost: (peerId) =>
				setPeers((prev) => prev.filter((item) => item.peerId !== peerId)),
			onInvitation: (invitation) => {
				nearby.accept(invitation.peerId).catch(() => setError('Não foi possível aceitar a conexão.'));
			},
			onConnected: (connected) => {
				peerRef.current = connected;
				setPeer(connected);
				setPeers([]);
				setPhase('CONNECTED');
				callbacks.current.onConnected(connected, seatRef.current);
			},
			onDisconnected: () => {
				const hadPeer = Boolean(peerRef.current);
				peerRef.current = null;
				setPeer(null);
				setPhase('IDLE');
				if (hadPeer && !leavingRef.current) callbacks.current.onDisconnected();
			},
			onText: (_peerId, text) => callbacks.current.onMessage(text),
		});

		return () => {
			unsubscribe();
			nearby.stop();
			nearby.disconnect();
		};
	}, []);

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

	const host = useCallback(async () => {
		if (!(await prepare())) {
			setPhase('ERROR');
			return;
		}
		leavingRef.current = false;
		seatRef.current = 'HOST';
		setSeat('HOST');
		setPeers([]);
		setPhase('HOSTING');
		try {
			await nearby.advertise(roomName);
		} catch {
			setError('Não foi possível abrir a sala. Verifique o Bluetooth.');
			setPhase('ERROR');
		}
	}, [prepare, roomName]);

	const join = useCallback(async () => {
		if (!(await prepare())) {
			setPhase('ERROR');
			return;
		}
		leavingRef.current = false;
		seatRef.current = 'GUEST';
		setSeat('GUEST');
		setPeers([]);
		setPhase('SEARCHING');
		try {
			await nearby.discover(roomName);
		} catch {
			setError('Não foi possível procurar salas. Verifique o Bluetooth.');
			setPhase('ERROR');
		}
	}, [prepare, roomName]);

	const connect = useCallback(async (target: NearbyPeer) => {
		setError(null);
		setPhase('CONNECTING');
		try {
			await nearby.connect(target.peerId);
		} catch {
			setError('A conexão falhou. Tente novamente.');
			setPhase('SEARCHING');
		}
	}, []);

	const leave = useCallback(async () => {
		leavingRef.current = true;
		try {
			await nearby.disconnect();
			await nearby.stop();
		} finally {
			peerRef.current = null;
			setPeer(null);
			setPeers([]);
			setPhase('IDLE');
		}
	}, []);

	const send = useCallback((text: string) => {
		const target = peerRef.current;
		if (!target) return;
		nearby.send(target.peerId, text).catch(() => setError('Mensagem não entregue ao outro celular.'));
	}, []);

	return {
		phase,
		seat,
		peers,
		peer,
		error,
		supported: nearby.supported,
		host,
		join,
		connect,
		leave,
		send,
	};
}
