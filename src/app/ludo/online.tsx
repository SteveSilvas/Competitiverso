import { BluetoothHeader } from '@/components/BluetoothHeader';
import { COLOR_HEX, LudoBoard } from '@/components/LudoBoard';
import { NearbyLobby } from '@/components/NearbyLobby';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { LudoState, Pawn, getMovablePawns } from '@/engines/ludo/ludoEngine';
import { useViewportSize } from '@/hooks/useViewportSize';
import {
	PROTOCOL_VERSION,
	ROOM_SERVICE,
	applyRemoteMove,
	applyRemoteRoll,
	colorForSeat,
	createMatch,
	currentColor,
	decodeMessage,
	encodeMessage,
	localizeAction,
} from '@/net/ludoProtocol';
import { useNearbyRoom } from '@/net/useNearbyRoom';
import { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

export default function LudoOnlineScreen() {
	// O host roda o dado e move os peões; o convidado só espelha o tabuleiro.
	const [game, setGame] = useState<LudoState>(createMatch);
	const [remoteState, setRemoteState] = useState<LudoState>(createMatch);
	const [notice, setNotice] = useState<string | null>(null);

	const { width, height } = useViewportSize();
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
	const view = isHost ? game : remoteState;
	const myColor = colorForSeat(room.seat);
	const opponentName = room.peer?.name ?? 'Oponente';
	const turnColor = currentColor(view);
	const myTurn = turnColor === myColor && !view.winner;
	const movablePawns = getMovablePawns(view);
	const boardSize = Math.max(0, Math.min(width - 24, height * 0.52, 480));

	function publish(next: LudoState) {
		gameRef.current = next;
		setGame(next);
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'STATE', state: next }));
	}

	function handleMessage(text: string) {
		const message = decodeMessage(text);
		if (!message) return;

		if (!isHost) {
			if (message.t === 'STATE') setRemoteState(message.state);
			return;
		}

		switch (message.t) {
			case 'ROLL': {
				const next = applyRemoteRoll(gameRef.current, 'GUEST');
				if (next) publish(next);
				break;
			}
			case 'MOVE': {
				const next = applyRemoteMove(gameRef.current, 'GUEST', message.pawnId);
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

	function rollAsMe() {
		if (!myTurn || view.hasRolled) return;
		if (isHost) {
			const next = applyRemoteRoll(gameRef.current, 'HOST');
			if (next) publish(next);
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'ROLL' }));
	}

	function moveAsMe(pawn: Pawn) {
		if (!myTurn || !view.hasRolled || pawn.color !== myColor) return;
		if (!movablePawns.some((candidate) => candidate.id === pawn.id)) return;

		if (isHost) {
			const next = applyRemoteMove(gameRef.current, 'HOST', pawn.id);
			if (next) publish(next);
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'MOVE', pawnId: pawn.id }));
	}

	function requestRestart() {
		if (isHost) {
			publish(createMatch());
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'RESTART' }));
	}

	const action = localizeAction(view.lastAction, room.seat, opponentName);
	const canRoll = myTurn && !view.hasRolled;

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-2xl self-center px-3 pt-3 pb-5 justify-between items-center">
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
					<View className="flex-1 w-full items-center justify-between">
						<Text className="text-slate-100 text-2xl font-extrabold text-center mt-2">
							Ludo
						</Text>

						<TurnBanner
							className="mt-2"
							color={COLOR_HEX[turnColor]}
							label={
								view.winner
									? view.winner === myColor
										? 'Você venceu'
										: `${opponentName} venceu`
									: myTurn
										? 'Sua vez'
										: `${opponentName} joga`
							}
							hint={
								view.winner
									? 'Partida encerrada'
									: myTurn && view.hasRolled && movablePawns.length > 0
										? 'Toque em um peão destacado para mover'
										: action
							}
							kicker={view.winner ? 'FIM DE JOGO' : undefined}
							meta={view.hasRolled && view.diceValue ? `Dado ${view.diceValue}` : undefined}
							muted={!myTurn && !view.winner}
						/>

						<LudoBoard
							state={view}
							size={boardSize}
							movablePawns={movablePawns}
							interactiveColor={myTurn ? myColor : null}
							onSelectPawn={moveAsMe}
						/>

						<View className="w-full bg-space-surface border border-space-border rounded-2xl p-3 flex-row items-center justify-between">
							<View className="flex-1 pr-3">
								<Text className="text-slate-400 text-[11px] font-bold uppercase tracking-wider mb-1">
									Rolagem
								</Text>
								<Text className="text-slate-100 font-extrabold text-sm">
									{view.hasRolled && view.diceValue ? `Dado ${view.diceValue}` : 'Role o dado'}
								</Text>
								<Text className="text-slate-400 text-[11px] font-semibold mt-1">
									{view.winner
										? 'Nova partida quando quiser'
										: view.hasRolled
											? 'Escolha um peão destacado para mover'
											: myTurn
												? 'Toque no dado para rolar'
												: 'Aguardando o dado do oponente'}
								</Text>
							</View>

							{view.winner ? (
								<Pressable
									onPress={requestRestart}
									className="bg-pastel-lavender px-5 py-3.5 rounded-xl active:opacity-85"
								>
									<Text className="text-space-deep font-extrabold text-xs">
										Nova Partida
									</Text>
								</Pressable>
							) : (
								<Pressable
									onPress={rollAsMe}
									disabled={!canRoll}
									className={`px-5 py-3 rounded-xl flex-row items-center gap-2.5 ${
										canRoll
											? 'bg-pastel-coral active:scale-95'
											: 'bg-space-bg border border-space-border opacity-60'
									}`}
								>
									<Text className="text-xl">🎲</Text>
									<Text
										className={`font-black text-base ${canRoll ? 'text-space-deep' : 'text-slate-200'}`}
									>
										{view.diceValue ?? 'Rolar'}
									</Text>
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
					outcome={view.winner === myColor ? 'win' : 'loss'}
					title={view.winner === myColor ? 'Você venceu!' : `${opponentName} venceu`}
					subtitle="Todos os peões chegaram ao centro"
					detail={action}
					primaryLabel="Nova Partida"
					onPrimary={requestRestart}
				/>
			</View>
		</ScreenContainer>
	);
}
