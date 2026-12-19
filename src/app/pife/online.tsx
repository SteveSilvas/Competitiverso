import { BluetoothHeader } from '@/components/BluetoothHeader';
import { NearbyLobby } from '@/components/NearbyLobby';
import { PifeHand, PifePiles } from '@/components/PifeTable';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { PifeState, findCombos } from '@/engines/pife/pifeEngine';
import {
	PROTOCOL_VERSION,
	ROOM_SERVICE,
	PifeView,
	applyRemoteDiscard,
	applyRemoteDraw,
	applyRemoteNextHand,
	buildView,
	createMatch,
	decodeMessage,
	encodeMessage,
} from '@/net/pifeProtocol';
import { personalize } from '@/net/seatText';
import { useNearbyRoom } from '@/net/useNearbyRoom';
import { colors } from '@/theme/colors';
import { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

export default function PifeOnlineScreen() {
	// O host guarda as duas mãos; o convidado recebe só a mão dele.
	const [game, setGame] = useState<PifeState>(createMatch);
	const [remoteView, setRemoteView] = useState<PifeView>(() => buildView(createMatch(), 'GUEST'));
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const [notice, setNotice] = useState<string | null>(null);

	const gameRef = useRef(game);

	const room = useNearbyRoom({
		roomName: ROOM_SERVICE,
		onMessage: (text) => handleMessage(text),
		onConnected: (_peer, seat) => {
			setNotice(null);
			setSelectedId(null);
			if (seat === 'HOST') publish(createMatch());
		},
		onDisconnected: () => setNotice('O oponente saiu da partida.'),
	});

	const isHost = room.seat === 'HOST';
	const view = isHost ? buildView(game, 'HOST') : remoteView;
	const opponentName = room.peer?.name ?? 'Oponente';
	const myTurn = view.turn === room.seat && !view.winner;
	const canDraw = myTurn && view.phase === 'DRAW';
	const canDiscard = myTurn && view.phase === 'DISCARD';
	const combos = findCombos(view.myHand) ?? [];
	const action = personalize(view.lastAction, room.seat, opponentName);

	function publish(next: PifeState) {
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

		switch (message.t) {
			case 'DRAW': {
				const next = applyRemoteDraw(gameRef.current, 'GUEST', message.source);
				if (next) publish(next);
				break;
			}
			case 'DISCARD': {
				const next = applyRemoteDiscard(gameRef.current, 'GUEST', message.cardId);
				if (next) publish(next);
				break;
			}
			case 'NEXT_HAND': {
				const next = applyRemoteNextHand(gameRef.current);
				if (next) publish(next);
				break;
			}
			default:
				break;
		}
	}

	function drawAsMe(source: 'DECK' | 'DISCARD') {
		if (!canDraw) return;
		setSelectedId(null);
		if (isHost) {
			const next = applyRemoteDraw(gameRef.current, 'HOST', source);
			if (next) publish(next);
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'DRAW', source }));
	}

	function discardAsMe() {
		if (!canDiscard || !selectedId) return;
		const cardId = selectedId;
		setSelectedId(null);
		if (isHost) {
			const next = applyRemoteDiscard(gameRef.current, 'HOST', cardId);
			if (next) publish(next);
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'DISCARD', cardId }));
	}

	function requestNextHand() {
		if (isHost) {
			const next = applyRemoteNextHand(gameRef.current);
			if (next) publish(next);
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'NEXT_HAND' }));
	}

	const status = (() => {
		if (view.winner) return personalize(view.winReason, room.seat, opponentName);
		if (!myTurn) return `${opponentName} joga…`;
		if (view.phase === 'DISCARD') return 'Escolha uma carta para descartar.';
		return 'Compre do monte ou pegue o descarte.';
	})();

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-8 justify-between">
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
							<Text className="text-slate-100 text-2xl font-extrabold mb-4">Pife</Text>

							<View className="flex-row w-full gap-3">
								<View className="flex-1 bg-space-surface border border-pastel-peach/40 rounded-2xl p-3 items-center">
									<Text className="text-pastel-peach font-extrabold text-xs">VOCÊ</Text>
									<Text className="text-slate-100 text-xl font-black mt-1">{view.myWins}</Text>
								</View>

								<View className="flex-1 bg-space-surface border border-pastel-mint/40 rounded-2xl p-3 items-center">
									<Text
										className="text-pastel-mint font-extrabold text-xs"
										numberOfLines={1}
										style={{ maxWidth: '100%' }}
									>
										{opponentName.toUpperCase()}
									</Text>
									<Text className="text-slate-100 text-xl font-black mt-1">{view.theirWins}</Text>
								</View>
							</View>
						</View>

						<TurnBanner
							className="mt-3"
							color={myTurn ? colors.pastelPeach : colors.pastelMint}
							icon={myTurn ? '🂡' : '📶'}
							label={
								view.winner
									? 'Fim da mão'
									: myTurn
										? 'Sua vez'
										: `${opponentName} joga`
							}
							hint={status}
							kicker={view.winner ? 'MÃO ENCERRADA' : undefined}
							meta={view.winner ? undefined : `Monte ${view.deckCount}`}
							muted={!myTurn}
						/>

						<PifePiles
							deckCount={view.deckCount}
							discardTop={view.discardTop}
							comboCount={combos.length}
							canDraw={canDraw}
							onDraw={() => drawAsMe('DECK')}
							onTakeDiscard={() => drawAsMe('DISCARD')}
						/>

						<View>
							<View className="flex-row items-center justify-between mb-2">
								<Text className="text-slate-300 font-bold text-sm">
									Suas Cartas ({view.myHand.length})
								</Text>
								{canDiscard && (
									<Pressable
										onPress={discardAsMe}
										disabled={!selectedId}
										className={`px-4 py-2 rounded-xl ${
											selectedId
												? 'bg-pastel-coral'
												: 'bg-space-surface border border-space-border'
										}`}
									>
										<Text
											className={`font-extrabold text-xs ${
												selectedId ? 'text-space-deep' : 'text-slate-500'
											}`}
										>
											Descartar
										</Text>
									</Pressable>
								)}
							</View>

							<PifeHand
								hand={view.myHand}
								comboIds={combos.flat().map((card) => card.id)}
								selectable={canDiscard}
								selectedId={selectedId}
								onSelectCard={(cardId) =>
									setSelectedId(selectedId === cardId ? null : cardId)
								}
							/>

							{view.winner && (
								<Pressable
									onPress={requestNextHand}
									className="bg-pastel-lavender mt-4 py-3 rounded-2xl items-center active:opacity-80"
								>
									<Text className="text-space-deep font-extrabold text-sm">Próxima Mão</Text>
								</Pressable>
							)}
						</View>

						<Text className="text-slate-400 text-xs text-center mt-2">
							{room.peer ? `Conectado com ${room.peer.name}` : 'Conectando…'}
							{myTurn ? ' • sua vez' : ' • aguardando o oponente'}
						</Text>
					</View>
				)}

				<VictoryModal
					visible={Boolean(view.winner)}
					outcome={
						view.winner === 'DRAW' ? 'draw' : view.winner === room.seat ? 'win' : 'loss'
					}
					title={
						view.winner === 'DRAW'
							? 'Empate'
							: view.winner === room.seat
								? 'Você venceu!'
								: `${opponentName} venceu`
					}
					subtitle="Mão encerrada"
					detail={action}
					primaryLabel="Próxima Mão"
					onPrimary={requestNextHand}
				/>
			</View>
		</ScreenContainer>
	);
}
