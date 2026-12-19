import { BluetoothHeader } from '@/components/BluetoothHeader';
import { BatalhaBoard, BatalhaFleet, BatalhaLegend } from '@/components/BatalhaBoards';
import { NearbyLobby } from '@/components/NearbyLobby';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { colors } from '@/theme/colors';
import {
	PROTOCOL_VERSION,
	ROOM_SERVICE,
	BatalhaMatch,
	BatalhaView,
	applyRemoteAttack,
	buildView,
	createMatch,
	decodeMessage,
	encodeMessage,
	shipsLeft,
} from '@/net/batalhaProtocol';
import { useNearbyRoom } from '@/net/useNearbyRoom';
import { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

export default function BatalhaNavalOnlineScreen() {
	// O host guarda as duas frotas; o convidado só vê a frota dele e o radar.
	const [match, setMatch] = useState<BatalhaMatch>(createMatch);
	const [remoteView, setRemoteView] = useState<BatalhaView>(() => buildView(createMatch(), 'GUEST'));
	const [notice, setNotice] = useState<string | null>(null);

	const matchRef = useRef(match);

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
	const view = isHost ? buildView(match, 'HOST') : remoteView;
	const opponentName = room.peer?.name ?? 'Oponente';
	const myTurn = view.turn === room.seat && !view.winner;
	const finished = Boolean(view.winner);

	function publish(next: BatalhaMatch) {
		matchRef.current = next;
		setMatch(next);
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
			case 'ATTACK': {
				const next = applyRemoteAttack(matchRef.current, 'GUEST', message.row, message.col);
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

	function fire(row: number, col: number) {
		if (!myTurn) return;
		if (isHost) {
			const next = applyRemoteAttack(matchRef.current, 'HOST', row, col);
			if (next) publish(next);
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'ATTACK', row, col }));
	}

	function requestRestart() {
		if (isHost) {
			publish(createMatch());
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'RESTART' }));
	}

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-8">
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
					<View className="flex-1 w-full">
						<Text className="text-slate-100 text-2xl font-extrabold text-center mt-3">Batalha Naval</Text>

						<TurnBanner
							className="mt-3"
							color={view.winner ? (view.winner === room.seat ? colors.pastelMint : colors.pastelCoral) : colors.pastelSky}
							icon={finished ? '★' : '◎'}
							label={
								finished
									? view.winner === room.seat
										? 'Você venceu'
										: 'Frota destruída'
									: myTurn
										? 'Seu ataque'
										: `${opponentName} ataca`
							}
							hint={view.lastAction}
							kicker={finished ? 'FIM DE JOGO' : undefined}
							meta={`Tiro ${view.shots + 1}`}
							muted={!myTurn}
						/>

						<View className="flex-row items-center justify-between mt-4 mb-2">
							<Text className="text-pastel-sky font-extrabold text-xs tracking-wider">RADAR INIMIGO</Text>
							<Text className="text-slate-400 text-[11px] font-semibold">
								{shipsLeft(view.theirShips)} navios restantes
							</Text>
						</View>

						<BatalhaBoard grid={view.radar} radar disabled={!myTurn} onAttack={fire} />

						<BatalhaFleet ships={view.theirShips} tone="sky" />

						<View className="flex-row items-center justify-between mt-4 mb-2">
							<Text className="text-pastel-mint font-extrabold text-xs tracking-wider">SUA FROTA</Text>
							<Text className="text-slate-400 text-[11px] font-semibold">
								{shipsLeft(view.myShips)} navios restantes
							</Text>
						</View>

						<BatalhaBoard grid={view.myGrid} radar={false} />

						<BatalhaFleet ships={view.myShips} tone="mint" />

						<BatalhaLegend />

						<Pressable
							onPress={requestRestart}
							className="w-full bg-pastel-lavender py-4 rounded-2xl items-center active:opacity-85 mt-4"
						>
							<Text className="text-space-deep font-extrabold text-base">
								{finished ? 'Jogar Novamente' : 'Nova Partida'}
							</Text>
						</Pressable>

						<Text className="text-slate-400 text-xs text-center mt-2">
							{room.peer ? `Conectado com ${room.peer.name}` : 'Conectando…'}
							{myTurn ? ' • sua vez' : ' • aguardando o oponente'}
						</Text>
					</View>
				)}

				<VictoryModal
					visible={finished}
					outcome={view.winner === room.seat ? 'win' : 'loss'}
					title={view.winner === room.seat ? 'Você venceu!' : 'Frota destruída'}
					subtitle={
						view.winner === room.seat
							? 'Toda a frota inimiga foi afundada'
							: `${opponentName} afundou toda a sua frota`
					}
					detail={`${view.shots} tiros disparados`}
					primaryLabel="Nova Partida"
					onPrimary={requestRestart}
				/>
			</View>
		</ScreenContainer>
	);
}
