import { BluetoothHeader } from '@/components/BluetoothHeader';
import { NearbyLobby } from '@/components/NearbyLobby';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TrucoHand, TrucoTable } from '@/components/TrucoTable';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { TrucoCard, TrucoState, createInitialTrucoState } from '@/engines/truco/trucoEngine';
import {
	PROTOCOL_VERSION,
	ROOM_SERVICE,
	TrucoView,
	applyRemoteAnswer,
	applyRemoteNextHand,
	applyRemotePlay,
	applyRemoteTruco,
	buildView,
	decodeMessage,
	encodeMessage,
} from '@/net/trucoProtocol';
import { personalize } from '@/net/seatText';
import { useNearbyRoom } from '@/net/useNearbyRoom';
import { colors } from '@/theme/colors';
import { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

export default function TrucoOnlineScreen() {
	// O host guarda o estado completo; o convidado só recebe a visão dele da mesa.
	const [game, setGame] = useState<TrucoState>(createInitialTrucoState);
	const [remoteView, setRemoteView] = useState<TrucoView>(() => buildView(createInitialTrucoState(), 'GUEST'));
	const [notice, setNotice] = useState<string | null>(null);

	const gameRef = useRef(game);

	const room = useNearbyRoom({
		roomName: ROOM_SERVICE,
		onMessage: (text) => handleMessage(text),
		onConnected: (_peer, seat) => {
			setNotice(null);
			// Cada conexão nova começa uma partida nova, e o host manda a primeira visão.
			if (seat === 'HOST') publish(createInitialTrucoState());
		},
		onDisconnected: () => setNotice('O oponente saiu da partida.'),
	});

	const isHost = room.seat === 'HOST';
	const view = isHost ? buildView(game, 'HOST') : remoteView;
	const opponentName = room.peer?.name ?? 'Oponente';

	const canAct = !view.matchWinner && !view.handWinner && !view.pendingTruco && view.turn === room.seat;
	const canAnswer = Boolean(view.pendingTruco) && view.pendingTruco?.caller !== room.seat;
	const lastAction = personalize(view.lastAction, room.seat, opponentName);

	function publish(next: TrucoState) {
		gameRef.current = next;
		setGame(next);
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'VIEW', view: buildView(next, 'GUEST') }));
	}

	function handleMessage(text: string) {
		const message = decodeMessage(text);
		if (!message) return;

		if (!isHost) {
			if (message.t === 'VIEW') setRemoteView(message.view);
			return;
		}

		const current = gameRef.current;
		switch (message.t) {
			case 'PLAY': {
				const next = applyRemotePlay(current, 'GUEST', message.cardId);
				if (next) publish(next);
				break;
			}
			case 'TRUCO': {
				const next = applyRemoteTruco(current, 'GUEST');
				if (next) publish(next);
				break;
			}
			case 'ANSWER': {
				const next = applyRemoteAnswer(current, 'GUEST', message.accept);
				if (next) publish(next);
				break;
			}
			case 'NEXT_HAND': {
				const next = applyRemoteNextHand(current, 'GUEST');
				if (next) publish(next);
				break;
			}
			case 'RESTART':
				publish(createInitialTrucoState());
				break;
			default:
				break;
		}
	}

	function playAsMe(card: TrucoCard) {
		if (!canAct) return;
		if (isHost) {
			const next = applyRemotePlay(gameRef.current, 'HOST', card.id);
			if (next) publish(next);
			return;
		}
		// O convidado não mexe no estado: pede a jogada e espera a visão do host.
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'PLAY', cardId: card.id }));
	}

	function callTrucoAsMe() {
		if (!canAct || view.stake >= 12) return;
		if (isHost) {
			const next = applyRemoteTruco(gameRef.current, 'HOST');
			if (next) publish(next);
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'TRUCO' }));
	}

	function answerTruco(accept: boolean) {
		if (!canAnswer) return;
		if (isHost) {
			const next = applyRemoteAnswer(gameRef.current, 'HOST', accept);
			if (next) publish(next);
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'ANSWER', accept }));
	}

	function requestNextHand() {
		if (isHost) {
			const next = applyRemoteNextHand(gameRef.current, 'HOST');
			if (next) publish(next);
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'NEXT_HAND' }));
	}

	function requestRestart() {
		if (isHost) {
			publish(createInitialTrucoState());
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'RESTART' }));
	}

	const status = view.pendingTruco && canAnswer
		? `${opponentName} pediu truco! Vale ${view.pendingTruco.value}.`
		: lastAction;

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-6 justify-between">
				<BluetoothHeader connected={room.phase === 'CONNECTED'} onLeave={room.leave} />

				{room.phase !== 'CONNECTED' ? (
					<NearbyLobby
						phase={room.phase}
						peers={room.peers}
						error={room.error ?? notice}
						supported={room.supported}
						onHost={room.host}
						onJoin={room.join}
						onConnect={room.connect}
						onCancel={room.leave}
					/>
				) : (
					<View className="flex-1 w-full justify-between">
						<View className="items-center mt-2">
							<Text className="text-slate-100 text-2xl font-extrabold mb-4">Truco</Text>

							<View className="flex-row w-full gap-3">
								<View className="flex-1 bg-space-surface border border-pastel-rose/40 rounded-2xl p-3 items-center">
									<Text className="text-pastel-rose font-extrabold text-xs">VOCÊ</Text>
									<Text className="text-slate-100 text-xl font-black mt-1">{view.myScore}</Text>
								</View>

								<View className="flex-1 bg-space-surface border border-pastel-mint/40 rounded-2xl p-3 items-center">
									<Text
										className="text-pastel-mint font-extrabold text-xs"
										numberOfLines={1}
										style={{ maxWidth: '100%' }}
									>
										{opponentName.toUpperCase()}
									</Text>
									<Text className="text-slate-100 text-xl font-black mt-1">{view.theirScore}</Text>
								</View>

								<View className="flex-1 bg-space-surface border border-space-border rounded-2xl p-3 items-center">
									<Text className="text-slate-400 font-extrabold text-xs">VALENDO</Text>
									<Text className="text-slate-100 text-xl font-black mt-1">{view.stake}</Text>
								</View>
							</View>
						</View>

						<TurnBanner
							className="mt-3"
							color={canAct || canAnswer ? colors.pastelRose : colors.pastelMint}
							icon={canAct || canAnswer ? '🂱' : '📶'}
							label={
								view.matchWinner
									? 'Fim da partida'
									: view.handWinner
										? 'Mão encerrada'
										: canAnswer
											? 'Decida'
											: canAct
												? 'Sua vez'
												: `${opponentName} joga`
							}
							hint={status}
							kicker={view.matchWinner ? 'FIM DE JOGO' : canAnswer ? 'DECIDA' : undefined}
							muted={Boolean(view.matchWinner) || (!canAct && !canAnswer)}
						/>

						<TrucoTable
							mine={view.tableMine}
							theirs={view.tableTheirs}
							myTricks={view.myTricks}
							theirTricks={view.theirTricks}
							myLabel="VOCÊ"
							theirLabel={opponentName.toUpperCase()}
						/>

						<View>
							{canAnswer && (
								<View className="flex-row gap-3 mb-3">
									<Pressable
										onPress={() => answerTruco(true)}
										className="flex-1 bg-pastel-mint py-3 rounded-2xl items-center active:opacity-80"
									>
										<Text className="text-space-deep font-extrabold text-sm">
											Aceitar ({view.pendingTruco?.value})
										</Text>
									</Pressable>
									<Pressable
										onPress={() => answerTruco(false)}
										className="flex-1 bg-space-surface border border-pastel-coral py-3 rounded-2xl items-center active:opacity-80"
									>
										<Text className="text-pastel-coral font-extrabold text-sm">Correr</Text>
									</Pressable>
								</View>
							)}

							{canAct && view.stake < 12 && (
								<Pressable
									onPress={callTrucoAsMe}
									className="bg-space-surface border border-pastel-peach py-3 rounded-2xl items-center mb-3 active:opacity-80"
								>
									<Text className="text-pastel-peach font-extrabold text-sm">Pedir Truco!</Text>
								</Pressable>
							)}

							<View className="flex-row items-center justify-between mb-2">
								<Text className="text-slate-300 font-bold text-sm">
									Suas Cartas ({view.hand.length})
								</Text>
								<Text className="text-slate-500 text-[11px] font-semibold">Manilha = 4 ♣♥♠♦</Text>
							</View>

							<TrucoHand hand={view.hand} interactive={canAct} onPressCard={playAsMe} />

							{view.handWinner && !view.matchWinner && (
								<Pressable
									onPress={requestNextHand}
									className="bg-pastel-lavender mt-4 py-3 rounded-2xl items-center active:opacity-80"
								>
									<Text className="text-space-deep font-extrabold text-sm">Próxima Mão</Text>
								</Pressable>
							)}

							{view.matchWinner && (
								<Pressable
									onPress={requestRestart}
									className="bg-pastel-lavender mt-4 py-3 rounded-2xl items-center active:opacity-80"
								>
									<Text className="text-space-deep font-extrabold text-sm">Nova Partida</Text>
								</Pressable>
							)}
						</View>

						<Text className="text-slate-400 text-xs text-center mt-2">
							{room.peer ? `Conectado com ${room.peer.name}` : 'Conectando…'}
							{canAct || canAnswer ? ' • sua vez' : ' • aguardando o oponente'}
						</Text>
					</View>
				)}

				<VictoryModal
					visible={Boolean(view.matchWinner)}
					outcome={view.matchWinner === room.seat ? 'win' : 'loss'}
					title={view.matchWinner === room.seat ? 'Você venceu!' : `${opponentName} venceu`}
					subtitle={`Placar final ${view.myScore} × ${view.theirScore}`}
					detail={lastAction}
					primaryLabel="Nova Partida"
					onPrimary={requestRestart}
				/>
			</View>
		</ScreenContainer>
	);
}
