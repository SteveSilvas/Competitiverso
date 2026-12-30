import { BluetoothHeader } from '@/components/BluetoothHeader';
import { MemoriaBoard } from '@/components/MemoriaBoard';
import { MemoriaPairsPicker } from '@/components/MemoriaPairsPicker';
import { RoomGate } from '@/components/RoomGate';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import {
	MemoriaSeat,
	MemoriaState,
	createMemoriaState,
	isMemoriaOver,
	nextMemoriaStarter,
	pickMemoriaStarter,
	resolveMemoria,
} from '@/engines/memoria/memoriaEngine';
import { useViewportSize } from '@/hooks/useViewportSize';
import {
	MemoriaView,
	ONLINE_PAIRS,
	PROTOCOL_VERSION,
	applyRemoteFlip,
	decodeMessage,
	encodeMessage,
	seatIndex,
	toView,
	viewWinner,
} from '@/net/memoriaProtocol';
import { useRoomGame } from '@/net/room/useRoomGame';
import { colors } from '@/theme/colors';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

const RESOLVE_DELAY = 850;

const PLAYER_COLORS = [colors.pastelPeach, colors.pastelSky];

export default function MemoriaOnlineScreen() {
	const { width, height } = useViewportSize();

	const [view, setView] = useState<MemoriaView>(() => toView(createMemoriaState(ONLINE_PAIRS)));
	const [notice, setNotice] = useState<string | null>(null);

	const stateRef = useRef<MemoriaState>(createMemoriaState(ONLINE_PAIRS));
	/** Tamanho em uso na sala: o anfitrião guarda a escolha, o convidado lê do `VIEW`. */
	const pairsRef = useRef(ONLINE_PAIRS);
	/**
	 * Quem abriu a partida em curso. A primeira é sorteada (senão a sala
	 * começava sempre no anfitrião) e as seguintes começam em quem venceu a
	 * anterior — `nextMemoriaStarter`.
	 */
	const starterRef = useRef<MemoriaSeat>(0);
	// `room.send` nasce de novo a cada render; o ref mantém o `publish` estável
	// para o efeito do par aberto não reiniciar o timer a cada evento da sala.
	const sendRef = useRef<(text: string) => void>(() => {});

	const room = useRoomGame('memoria', {
		onMessage: (text) => handleMessage(text),
		onConnected: (_peer, seat) => {
			setNotice(null);
			if (seat !== 'HOST') return;
			starterRef.current = pickMemoriaStarter();
			hostStart(pairsRef.current);
		},
		onDisconnected: () => setNotice('O oponente saiu da partida.'),
	});

	useEffect(() => {
		sendRef.current = room.send;
	}, [room.send]);

	const isHost = room.seat === 'HOST';
	const mySeat = seatIndex(room.seat);
	const winner = viewWinner(view);
	const myTurn = view.turn === mySeat && !view.over;

	function publish(next: MemoriaState) {
		const nextView = toView(next);
		stateRef.current = next;
		pairsRef.current = next.pairs;
		setView(nextView);
		sendRef.current(encodeMessage({ v: PROTOCOL_VERSION, t: 'VIEW', view: nextView }));
	}

	/**
	 * Partida nova no anfitrião. Quem abre é o vencedor da partida que
	 * acabou; trocar o tamanho no meio não decide nada, então o início fica
	 * com quem já estava começando.
	 */
	function hostStart(nextPairs: number) {
		const previous = stateRef.current;
		if (isMemoriaOver(previous)) starterRef.current = nextMemoriaStarter(previous, starterRef.current);
		publish(createMemoriaState(nextPairs, Math.random, starterRef.current));
	}

	// O anfitrião espera o tempo de leitura e fecha a jogada; o convidado só recebe o `VIEW`.
	useEffect(() => {
		if (!isHost || !view.pending) return;
		const timer = setTimeout(() => publish(resolveMemoria(stateRef.current)), RESOLVE_DELAY);
		return () => clearTimeout(timer);
	}, [isHost, view.pending, view.moves]);

	function handleMessage(text: string) {
		const message = decodeMessage(text);
		if (!message) return;

		if (isHost) {
			if (message.t === 'FLIP') {
				const next = applyRemoteFlip(stateRef.current, seatIndex('GUEST'), message.id);
				if (next) publish(next);
				return;
			}
			if (message.t === 'RESTART') {
				hostStart(pairsRef.current);
				return;
			}
			if (message.t === 'PAIRS') hostStart(message.pairs);
			return;
		}

		if (message.t === 'VIEW') setView(message.view);
	}

	function handleCardPress(id: number) {
		if (!myTurn || view.pending) return;

		if (isHost) {
			const next = applyRemoteFlip(stateRef.current, mySeat, id);
			if (next) publish(next);
			return;
		}
		// O convidado não mexe no estado: pede a carta e espera o `VIEW` do anfitrião.
		sendRef.current(encodeMessage({ v: PROTOCOL_VERSION, t: 'FLIP', id }));
	}

	function requestRestart() {
		if (isHost) {
			hostStart(pairsRef.current);
			return;
		}
		sendRef.current(encodeMessage({ v: PROTOCOL_VERSION, t: 'RESTART' }));
	}

	/** Trocar o tamanho recomeça a partida, como na tela local. */
	function requestPairs(nextPairs: number) {
		if (nextPairs === view.pairs) return;
		if (isHost) {
			hostStart(nextPairs);
			return;
		}
		sendRef.current(encodeMessage({ v: PROTOCOL_VERSION, t: 'PAIRS', pairs: nextPairs }));
	}

	const label = (seat: 0 | 1) => (seat === mySeat ? 'Você' : (room.peer?.name ?? 'Oponente'));
	const boardSize = Math.max(0, Math.min(width - 48, height * 0.44, 420));

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-md self-center px-4 pt-3 pb-5 justify-between">
				<BluetoothHeader connected={room.phase === 'CONNECTED'} onLeave={room.leave} />

				{room.phase !== 'CONNECTED' || Boolean(room.abandoned) ? (
					<RoomGate room={room} gameId="memoria" notice={notice} />
				) : (
					<View className="flex-1 w-full items-center justify-between">
						<View className="items-center w-full mt-2">
							<Text className="text-slate-100 text-xl font-extrabold">Jogo da Memória</Text>

							<View className="flex-row w-full gap-3 mt-3">
								<ScoreBox label={label(0)} value={view.score[0]} color={colors.pastelPeach} />
								<ScoreBox label="Jogadas" value={view.moves} color={colors.textSecondary} />
								<ScoreBox label={label(1)} value={view.score[1]} color={colors.pastelSky} />
							</View>

							<View className="mt-2.5">
								<MemoriaPairsPicker pairs={view.pairs} onSelect={requestPairs} />
							</View>
						</View>

						<TurnBanner
							className="mt-2"
							color={PLAYER_COLORS[view.turn]}
							icon={view.over ? '★' : String(view.turn + 1)}
							label={
								view.over
									? 'Fim de partida'
									: myTurn
										? 'Sua vez'
										: `${room.peer?.name ?? 'Oponente'} joga`
							}
							hint={
								view.over
									? 'Toque em Jogar Novamente para outra partida.'
									: myTurn
										? view.open.length === 0
											? 'Abra duas cartas para procurar um par.'
											: 'Agora a segunda carta.'
										: 'Aguardando a jogada do outro celular.'
							}
							kicker={view.over ? 'PARTIDA ENCERRADA' : undefined}
							muted={Boolean(view.over) || !myTurn}
						/>

						<MemoriaBoard
							cards={view.cards}
							open={view.open}
							lastPair={view.lastPair}
							interactive={myTurn && !view.pending}
							size={boardSize}
							onCardPress={handleCardPress}
						/>

						<View className="w-full items-center gap-2">
							<Pressable
								onPress={requestRestart}
								className="w-full bg-pastel-lavender py-4 rounded-2xl items-center active:opacity-85"
							>
								<Text className="text-space-deep font-extrabold text-base">
									{view.over ? 'Jogar Novamente' : 'Embaralhar de novo'}
								</Text>
							</Pressable>

							<Text className="text-slate-400 text-xs text-center">
								{room.peer ? `Conectado com ${room.peer.name}` : 'Conectando…'}
								{myTurn ? ' • sua vez' : ' • aguardando o oponente'}
							</Text>
						</View>
					</View>
				)}

				<VictoryModal
					visible={winner !== null}
					outcome={winner === 'DRAW' ? 'draw' : winner === mySeat ? 'win' : 'loss'}
					accentColor={winner === 'DRAW' || winner === null ? undefined : PLAYER_COLORS[winner]}
					kicker="FIM DE PARTIDA"
					title={
						winner === 'DRAW'
							? 'Empate'
							: winner === mySeat
								? 'Você venceu!'
								: 'O oponente venceu'
					}
					subtitle={`Pares ${view.score[0]} × ${view.score[1]} em ${view.moves} jogadas`}
					detail={view.over ? 'Todas as cartas foram encontradas.' : undefined}
					onPrimary={requestRestart}
				/>
			</View>
		</ScreenContainer>
	);
}

function ScoreBox({ label, value, color }: { label: string; value: number; color: string }) {
	return (
		<View className="flex-1 bg-space-surface border border-space-border rounded-2xl p-2.5 items-center">
			<Text className="text-slate-400 font-extrabold text-[10px]" numberOfLines={1}>
				{label.toUpperCase()}
			</Text>
			<Text className="text-xl font-black mt-0.5" style={{ color }}>
				{value}
			</Text>
		</View>
	);
}
