import { BluetoothHeader } from '@/components/BluetoothHeader';
import { NearbyLobby } from '@/components/NearbyLobby';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { UnoColorPicker, UnoHand, UnoMesa } from '@/components/UnoTable';
import { VictoryModal } from '@/components/VictoryModal';
import { UnoColor, UnoState } from '@/engines/uno/unoEngine';
import {
	PROTOCOL_VERSION,
	ROOM_SERVICE,
	UnoView,
	applyRemoteColor,
	applyRemoteDraw,
	applyRemoteNextHand,
	applyRemotePass,
	applyRemotePlay,
	buildView,
	createMatch,
	decodeMessage,
	encodeMessage,
} from '@/net/unoProtocol';
import { personalize } from '@/net/seatText';
import { useNearbyRoom } from '@/net/useNearbyRoom';
import { colors } from '@/theme/colors';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

export default function UnoOnlineScreen() {
	// O host guarda as duas mãos; o convidado recebe só a mão dele.
	const [game, setGame] = useState<UnoState>(createMatch);
	const [remoteView, setRemoteView] = useState<UnoView>(() => buildView(createMatch(), 'GUEST'));
	const [notice, setNotice] = useState<string | null>(null);

	const gameRef = useRef(game);

	const room = useNearbyRoom({
		roomName: ROOM_SERVICE,
		onMessage: (text) => handleMessage(text),
		onConnected: (_peer, seat) => {
			setNotice(null);
			if (seat === 'HOST') publish(createMatch());
		},
		onDisconnected: () => setNotice('O oponente saiu da partida.'),
	});

	const isHost = room.seat === 'HOST';
	const view = isHost ? buildView(game, 'HOST') : remoteView;
	const opponentName = room.peer?.name ?? 'Oponente';
	const myTurn = view.phase === 'TURN' && view.turn === room.seat;
	const choosingColor = view.phase === 'CHOOSING_COLOR' && view.choosing === room.seat;
	const handOver = view.phase === 'HAND_END' || view.phase === 'MATCH_END';
	const matchOver = Boolean(view.matchWinner);
	const canDraw = myTurn && !view.drawnCardId;
	const mustPass = myTurn && Boolean(view.drawnCardId);

	const playableIds = myTurn ? view.playableIds : [];

	const action = personalize(view.lastAction, room.seat, opponentName);

	function publish(next: UnoState) {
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
			case 'COLOR': {
				const next = applyRemoteColor(current, 'GUEST', message.color);
				if (next) publish(next);
				break;
			}
			case 'DRAW': {
				const next = applyRemoteDraw(current, 'GUEST');
				if (next) publish(next);
				break;
			}
			case 'PASS': {
				const next = applyRemotePass(current, 'GUEST');
				if (next) publish(next);
				break;
			}
			case 'NEXT_HAND': {
				const next = applyRemoteNextHand(current);
				if (next) publish(next);
				break;
			}
			case 'RESTART':
				publish(createMatch());
				break;
			default:
				break;
		}
	}

	function playAsMe(cardId: string) {
		if (!myTurn) return;
		if (isHost) {
			const next = applyRemotePlay(gameRef.current, 'HOST', cardId);
			if (next) publish(next);
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'PLAY', cardId }));
	}

	function pickColor(color: UnoColor) {
		if (!choosingColor) return;
		if (isHost) {
			const next = applyRemoteColor(gameRef.current, 'HOST', color);
			if (next) publish(next);
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'COLOR', color }));
	}

	function drawAsMe() {
		if (!canDraw) return;
		if (isHost) {
			const next = applyRemoteDraw(gameRef.current, 'HOST');
			if (next) publish(next);
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'DRAW' }));
	}

	function passAsMe() {
		if (!mustPass) return;
		if (isHost) {
			const next = applyRemotePass(gameRef.current, 'HOST');
			if (next) publish(next);
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'PASS' }));
	}

	function requestNextHand() {
		if (isHost) {
			const next = applyRemoteNextHand(gameRef.current);
			if (next) publish(next);
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'NEXT_HAND' }));
	}

	function requestRestart() {
		if (isHost) {
			publish(createMatch());
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'RESTART' }));
	}

	const status = (() => {
		if (handOver) return action;
		if (choosingColor) return 'Escolha a cor do coringa.';
		if (!myTurn) return action || `${opponentName} joga…`;
		if (view.drawnCardId) return action;
		if (playableIds.length === 0) return 'Nenhuma carta combina: compre do monte.';
		return action;
	})();

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-6">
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
					<ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
						<View className="items-center mt-3">
							<Text className="text-slate-100 text-2xl font-extrabold mb-1">Uno</Text>
							<Text className="text-slate-500 text-[11px] font-semibold mb-3">
								Combine a cor ou o símbolo e bata primeiro
							</Text>

							<View className="flex-row w-full gap-3">
								<View className="flex-1 bg-space-surface border border-pastel-peach/40 rounded-2xl p-3 items-center">
									<Text className="text-pastel-peach font-extrabold text-xs">VOCÊ</Text>
									<Text className="text-slate-100 text-xl font-black mt-1">
										{view.myHandsWon}
									</Text>
								</View>

								<View className="flex-1 bg-space-surface border border-pastel-mint/40 rounded-2xl p-3 items-center">
									<Text
										className="text-pastel-mint font-extrabold text-xs"
										numberOfLines={1}
										style={{ maxWidth: '100%' }}
									>
										{opponentName.toUpperCase()}
									</Text>
									<Text className="text-slate-100 text-xl font-black mt-1">
										{view.theirHandsWon}
									</Text>
								</View>

								<View className="flex-1 bg-space-surface border border-space-border rounded-2xl p-3 items-center">
									<Text className="text-slate-400 font-extrabold text-xs">MÃO</Text>
									<Text className="text-slate-100 text-xl font-black mt-1">
										{view.handNumber}
									</Text>
								</View>
							</View>
						</View>

						<TurnBanner
							className="mt-3"
							color={myTurn && !handOver ? colors.pastelPeach : colors.pastelMint}
							icon={myTurn && !handOver ? '🃏' : '📶'}
							label={
								matchOver
									? 'Fim de jogo'
									: handOver
										? 'Mão encerrada'
										: myTurn
											? 'Sua vez'
											: `${opponentName} joga`
							}
							hint={status}
							kicker={matchOver ? 'FIM DE JOGO' : handOver ? 'MÃO ENCERRADA' : undefined}
							muted={!myTurn || handOver}
						/>

						<View className="mt-3">
							<UnoMesa
								opponentName={opponentName}
								opponentCards={view.theirHandCount}
								deckCount={view.deckCount}
								top={view.top}
								activeColor={view.activeColor}
								canDraw={canDraw}
								onDraw={drawAsMe}
							/>

							<View className="h-px bg-space-border my-3" />

							<View className="flex-row items-center justify-between mb-2">
								<Text className="text-slate-300 font-bold text-sm">
									Suas Cartas ({view.myHand.length})
								</Text>
								{myTurn && (
									<Text className="text-slate-500 text-[9px] font-bold tracking-widest">
										TOQUE PARA JOGAR
									</Text>
								)}
							</View>

							<UnoHand hand={view.myHand} playableIds={playableIds} onPlayCard={playAsMe} />
						</View>
					</ScrollView>
				)}

				{room.phase === 'CONNECTED' && (
					<View className="pt-3">
						{myTurn && (
							<View className="flex-row gap-3">
								<Pressable
									onPress={drawAsMe}
									disabled={!canDraw}
									className={`flex-1 py-3 rounded-2xl items-center ${
										canDraw
											? 'bg-pastel-mint active:opacity-80'
											: 'bg-space-surface border border-space-border'
									}`}
								>
									<Text
										className={`font-extrabold text-sm ${
											canDraw ? 'text-space-deep' : 'text-slate-500'
										}`}
									>
										{view.drawnCardId ? 'Carta comprada' : 'Comprar carta'}
									</Text>
								</Pressable>

								{mustPass && (
									<Pressable
										onPress={passAsMe}
										className="flex-1 bg-space-surface border border-pastel-coral py-3 rounded-2xl items-center active:opacity-80"
									>
										<Text className="text-pastel-coral font-extrabold text-sm">
											Passar a vez
										</Text>
									</Pressable>
								)}
							</View>
						)}

						{!myTurn && !handOver && (
							<View className="bg-space-surface border border-space-border py-3 rounded-2xl items-center">
								<Text className="text-slate-400 font-bold text-sm">
									{opponentName} joga...
								</Text>
							</View>
						)}

						{view.phase === 'HAND_END' && (
							<Pressable
								onPress={requestNextHand}
								className="bg-pastel-lavender py-3 rounded-2xl items-center active:opacity-80"
							>
								<Text className="text-space-deep font-extrabold text-sm">Próxima Mão</Text>
							</Pressable>
						)}

						{matchOver && (
							<Pressable
								onPress={requestRestart}
								className="bg-pastel-lavender py-3 rounded-2xl items-center active:opacity-80"
							>
								<Text className="text-space-deep font-extrabold text-sm">Nova Partida</Text>
							</Pressable>
						)}

						<Text className="text-slate-400 text-xs text-center mt-2">
							{room.peer ? `Conectado com ${room.peer.name}` : 'Conectando…'}
							{myTurn ? ' • sua vez' : ' • aguardando o oponente'}
						</Text>
					</View>
				)}

				<UnoColorPicker visible={choosingColor} onPick={pickColor} />

				<VictoryModal
					visible={handOver}
					outcome={view.winner === room.seat ? 'win' : 'loss'}
					title={view.winner === room.seat ? 'Você bateu!' : `${opponentName} bateu`}
					subtitle={
						matchOver
							? `Partida ${view.myHandsWon} × ${view.theirHandsWon}`
							: `Placar ${view.myHandsWon} × ${view.theirHandsWon} na mão ${view.handNumber}`
					}
					detail={action}
					kicker={matchOver ? 'FIM DE JOGO' : 'MÃO ENCERRADA'}
					primaryLabel={matchOver ? 'Nova Partida' : 'Próxima Mão'}
					onPrimary={matchOver ? requestRestart : requestNextHand}
				/>
			</View>
		</ScreenContainer>
	);
}
