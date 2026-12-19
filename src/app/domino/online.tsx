import { BluetoothHeader } from '@/components/BluetoothHeader';
import { DominoHand } from '@/components/DominoHand';
import { DominoTable } from '@/components/DominoTable';
import { NearbyLobby } from '@/components/NearbyLobby';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import {
	DominoState,
	DominoTile,
	canPlayTile,
	createInitialDominoState,
	drawFromBoneyard,
	hasAnyValidMove,
	passTurn,
	playTile,
} from '@/engines/domino/dominoEngine';
import {
	DominoView,
	PROTOCOL_VERSION,
	ROOM_SERVICE,
	applyRemoteDraw,
	applyRemotePass,
	applyRemotePlay,
	buildView,
	decodeMessage,
	encodeMessage,
	personalize,
} from '@/net/dominoProtocol';
import { useNearbyRoom } from '@/net/useNearbyRoom';
import { colors } from '@/theme/colors';
import { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

export default function DominoOnlineScreen() {
	// O host guarda o estado completo; o convidado só recebe a visão dele da mesa.
	const [game, setGame] = useState<DominoState>(createInitialDominoState);
	const [remoteView, setRemoteView] = useState<DominoView>(() =>
		buildView(createInitialDominoState(), 'GUEST')
	);
	const [pendingTileId, setPendingTileId] = useState<string | null>(null);
	const [notice, setNotice] = useState<string | null>(null);

	const gameRef = useRef(game);

	const room = useNearbyRoom({
		roomName: ROOM_SERVICE,
		onMessage: (text) => handleMessage(text),
		onConnected: (_peer, seat) => {
			setNotice(null);
			// Cada conexão nova começa uma partida nova, e o host manda a primeira visão.
			if (seat === 'HOST') publish(createInitialDominoState());
		},
		onDisconnected: () => {
			setPendingTileId(null);
			setNotice('O oponente saiu da partida.');
		},
	});

	const isHost = room.seat === 'HOST';
	const view = isHost ? buildView(game, 'HOST') : remoteView;
	const myTurn = view.turn === room.seat && !view.winner;
	const opponentName = room.peer?.name ?? 'Oponente';
	const pendingTile = pendingTileId ? view.hand.find((tile) => tile.id === pendingTileId) ?? null : null;
	const canPlay = hasAnyValidMove(view.hand, view.leftEnd, view.rightEnd);

	function publish(next: DominoState) {
		gameRef.current = next;
		setGame(next);
		setPendingTileId(null);
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'VIEW', view: buildView(next, 'GUEST') }));
	}

	function handleMessage(text: string) {
		const message = decodeMessage(text);
		if (!message) return;

		if (!isHost) {
			if (message.t === 'VIEW') {
				setRemoteView(message.view);
				setPendingTileId(null);
			}
			return;
		}

		switch (message.t) {
			case 'PLAY': {
				const next = applyRemotePlay(gameRef.current, 'GUEST', message.tileId, message.side);
				if (next) publish(next);
				break;
			}
			case 'DRAW': {
				const next = applyRemoteDraw(gameRef.current, 'GUEST');
				if (next) publish(next);
				break;
			}
			case 'PASS': {
				const next = applyRemotePass(gameRef.current, 'GUEST');
				if (next) publish(next);
				break;
			}
			case 'RESTART':
				publish(createInitialDominoState());
				break;
			default:
				break;
		}
	}

	function playTileAsMe(tile: DominoTile, side: 'LEFT' | 'RIGHT') {
		if (isHost) {
			const next = playTile(gameRef.current, 'PLAYER', tile.id, side);
			if (next !== gameRef.current) publish(next);
			return;
		}
		// O convidado não mexe no estado: pede a jogada e espera a visão do host.
		setPendingTileId(null);
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'PLAY', tileId: tile.id, side }));
	}

	function handleTilePress(tile: DominoTile) {
		if (!myTurn) return;

		const { canLeft, canRight } = canPlayTile(tile, view.leftEnd, view.rightEnd);
		if (!canLeft && !canRight) return;

		// Mesa vazia ou encaixe em uma única ponta: joga direto
		if (view.board.length === 0 || (canLeft && !canRight)) {
			playTileAsMe(tile, 'LEFT');
			return;
		}
		if (canRight && !canLeft) {
			playTileAsMe(tile, 'RIGHT');
			return;
		}
		// Encaixa nas duas pontas com valores diferentes: pergunta o lado
		if (view.leftEnd === view.rightEnd) {
			playTileAsMe(tile, 'RIGHT');
			return;
		}
		setPendingTileId(tile.id);
	}

	function handleDrawOrPass() {
		if (!myTurn) return;
		const hasBoneyard = view.boneyardCount > 0;

		if (isHost) {
			const next = hasBoneyard
				? drawFromBoneyard(gameRef.current, 'PLAYER')
				: passTurn(gameRef.current, 'PLAYER');
			if (next !== gameRef.current) publish(next);
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: hasBoneyard ? 'DRAW' : 'PASS' }));
	}

	function requestRestart() {
		setPendingTileId(null);
		if (isHost) {
			publish(createInitialDominoState());
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'RESTART' }));
	}

	const lastAction = personalize(view.lastAction, room.seat, opponentName);
	const winReason = personalize(view.winReason, room.seat, opponentName);

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-3xl self-center px-4 pt-3 pb-5 justify-between">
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
						<View className="flex-row items-center justify-between mt-2">
							<View className="bg-space-surface border border-space-border px-3 py-1.5 rounded-xl">
								<Text className="text-pastel-sky font-bold text-xs">Monte: {view.boneyardCount}</Text>
							</View>
							<View className="bg-space-surface border border-pastel-coral/40 px-3 py-1.5 rounded-xl">
								<Text className="text-pastel-coral font-bold text-xs">
									{opponentName}: {view.opponentCount} pedras
								</Text>
							</View>
						</View>

						<TurnBanner
							className="mt-2"
							color={view.turn === room.seat ? colors.pastelPeach : colors.pastelMint}
							icon={view.turn === room.seat ? '🁣' : '📶'}
							label={
								view.winner ? 'Fim de jogo' : myTurn ? 'Sua vez' : `${opponentName} joga`
							}
							hint={view.winner ? winReason : lastAction}
							kicker={view.winner ? 'FIM DE JOGO' : undefined}
							muted={Boolean(view.winner) || !myTurn}
						/>

						<DominoTable
							board={view.board}
							leftEnd={view.leftEnd}
							rightEnd={view.rightEnd}
							pendingTile={pendingTile}
							onChooseSide={(side) => pendingTile && playTileAsMe(pendingTile, side)}
							emptyHint="Escolha uma pedra para abrir a mesa"
						/>

						<View>
							<View className="flex-row justify-between items-center mb-3">
								<Text className="text-slate-300 font-bold text-sm">
									Suas Pedras ({view.hand.length})
								</Text>

								{!view.winner && myTurn && !canPlay && (
									<Pressable
										onPress={handleDrawOrPass}
										className="bg-pastel-coral px-4 py-2 rounded-xl active:opacity-80"
									>
										<Text className="text-space-deep font-extrabold text-xs">
											{view.boneyardCount > 0
												? `Comprar do Monte (${view.boneyardCount})`
												: 'Passar a Vez'}
										</Text>
									</Pressable>
								)}
							</View>

							<DominoHand
								hand={view.hand}
								leftEnd={view.leftEnd}
								rightEnd={view.rightEnd}
								interactive={myTurn}
								selectedTileId={pendingTileId}
								onPressTile={handleTilePress}
							/>
						</View>

						<Text className="text-slate-400 text-xs text-center mt-2">
							{room.peer ? `Conectado com ${room.peer.name}` : 'Conectando…'}
							{myTurn ? ' • sua vez' : ' • aguardando o oponente'}
						</Text>
					</View>
				)}

				<VictoryModal
					visible={Boolean(view.winner)}
					outcome={view.winner === 'DRAW' ? 'draw' : view.winner === room.seat ? 'win' : 'loss'}
					title={
						view.winner === 'DRAW'
							? 'Empate'
							: view.winner === room.seat
								? 'Você venceu!'
								: 'O oponente venceu'
					}
					subtitle={view.winner === 'DRAW' ? 'Mesa fechada' : 'Alguém bateu primeiro'}
					detail={winReason}
					onPrimary={requestRestart}
				/>
			</View>
		</ScreenContainer>
	);
}
