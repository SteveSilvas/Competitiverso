import { BluetoothHeader } from '@/components/BluetoothHeader';
import { DominoHand } from '@/components/DominoHand';
import { DominoTable } from '@/components/DominoTable';
import { RoomGate } from '@/components/RoomGate';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { DominoTile, canPlayTile, hasAnyValidMove } from '@/engines/domino/dominoEngine';
import {
	DOMINO_SEATS,
	DominoMultiState,
	DominoSeatId,
	DominoTeam,
	DominoWinner,
	createDominoMultiState,
} from '@/engines/domino/dominoMultiEngine';
import {
	DominoMessage,
	DominoMultiView,
	PROTOCOL_VERSION,
	applyRemoteDominoDraw,
	applyRemoteDominoPass,
	applyRemoteDominoPlay,
	buildDominoMultiView,
	decodeDominoMessage,
	encodeDominoMessage,
} from '@/net/dominoProtocol';
import { useRoomGame } from '@/net/room/useRoomGame';
import type { RoomParticipant } from '@/net/room/roomTypes';
import { colors } from '@/theme/colors';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

type SeatMap = Partial<Record<DominoSeatId, string>>;

function seatForParticipant(
	participants: RoomParticipant[],
	participantId: string | null,
): DominoSeatId | null {
	if (!participantId) return null;
	const index = participants.findIndex((participant) => participant.id === participantId);
	return index >= 0 && index < DOMINO_SEATS.length ? DOMINO_SEATS[index] : null;
}

function buildSeatMap(participants: RoomParticipant[]): SeatMap {
	const seats: SeatMap = {};
	participants.slice(0, DOMINO_SEATS.length).forEach((participant, index) => {
		seats[DOMINO_SEATS[index]] = participant.name;
	});
	return seats;
}

function namesFor(seats: SeatMap, participants: RoomParticipant[]): SeatMap {
	const names: SeatMap = { ...seats };
	participants.slice(0, DOMINO_SEATS.length).forEach((participant, index) => {
		names[DOMINO_SEATS[index]] = participant.name;
	});
	return names;
}

export default function DominoOnlineScreen() {
	const [game, setGame] = useState<DominoMultiState>(() => createDominoMultiState(2));
	const [remoteView, setRemoteView] = useState<DominoMultiView>(() =>
		buildDominoMultiView(createDominoMultiState(2), 'D0', {}),
	);
	const [seatNames, setSeatNames] = useState<SeatMap>({});
	const [pendingTileId, setPendingTileId] = useState<string | null>(null);
	const [notice, setNotice] = useState<string | null>(null);

	const gameRef = useRef(game);
	const seatsRef = useRef<SeatMap>({});
	const callbacksRef = useRef({
		handleMessage: (_text: string, _fromId: string | null) => {},
		onConnected: (_count: number) => {},
		onResumed: () => {},
		onDisconnected: () => {},
	});

	const room = useRoomGame('domino', {
		onMessage: (text, fromId) => callbacksRef.current.handleMessage(text, fromId),
		onConnected: () => callbacksRef.current.onConnected(room.participants.length),
		onResumed: () => callbacksRef.current.onResumed(),
		onDisconnected: () => callbacksRef.current.onDisconnected(),
	});

	const isHost = room.seat === 'HOST';
	const mySeat = isHost ? 'D0' : remoteView.mySeat;
	const view = isHost
		? buildDominoMultiView(game, mySeat, namesFor(seatNames, room.participants))
		: remoteView;
	const myTurn = view.turn === mySeat && !view.winner;
	const myTeam = view.seats.find((seat) => seat.seat === mySeat)?.team ?? null;
	const pendingTile = pendingTileId
		? view.myHand.find((tile) => tile.id === pendingTileId) ?? null
		: null;
	const canPlay = hasAnyValidMove(view.myHand, view.leftEnd, view.rightEnd);
	const turnName = view.seats.find((seat) => seat.seat === view.turn)?.name ?? 'Jogador';
	const isTeamMode = view.seats.length === 4;

	const publish = useCallback(
		(next: DominoMultiState) => {
			gameRef.current = next;
			setGame(next);
			setPendingTileId(null);

			const names = namesFor(seatsRef.current, room.participants);
			for (const seat of next.seats) {
				if (seat === 'D0') continue;
				const participant = room.participants[next.seats.indexOf(seat)];
				if (!participant) continue;
				room.sendTo(
					participant.id,
					encodeDominoMessage({
						v: PROTOCOL_VERSION,
						t: 'VIEW',
						view: buildDominoMultiView(next, seat, names),
					}),
				);
			}
		},
		[room],
	);

	const publishRef = useRef(publish);
	useEffect(() => {
		publishRef.current = publish;
	});

	useEffect(() => {
		callbacksRef.current = {
			handleMessage: (text, fromId) => {
				const message = decodeDominoMessage(text);
				if (!message) return;

				if (!isHost) {
					if (message.t === 'VIEW') {
						setRemoteView(message.view);
						setPendingTileId(null);
					}
					return;
				}

				const seat = seatForParticipant(room.participants, fromId);
				if (!seat) return;

				switch (message.t) {
					case 'PLAY': {
						const next = applyRemoteDominoPlay(gameRef.current, seat, message.tileId, message.side);
						if (next) publishRef.current(next);
						break;
					}
					case 'DRAW': {
						const next = applyRemoteDominoDraw(gameRef.current, seat);
						if (next) publishRef.current(next);
						break;
					}
					case 'PASS': {
						const next = applyRemoteDominoPass(gameRef.current, seat);
						if (next) publishRef.current(next);
						break;
					}
					case 'RESTART':
						publishRef.current(createDominoMultiState(room.participants.length));
						break;
					default:
						break;
				}
			},
			onConnected: (count) => {
				const seats = buildSeatMap(room.participants);
				seatsRef.current = seats;
				setSeatNames(seats);
				setNotice(null);
				if (isHost) publishRef.current(createDominoMultiState(count));
			},
			onResumed: () => {
				setNotice(null);
				if (isHost) publishRef.current(gameRef.current);
			},
			onDisconnected: () => {
				setPendingTileId(null);
				setNotice('Um jogador saiu da partida.');
			},
		};
	});

	function send(message: DominoMessage) {
		room.send(encodeDominoMessage(message));
	}

	function playTileAsMe(tile: DominoTile, side: 'LEFT' | 'RIGHT') {
		setPendingTileId(null);
		if (isHost) {
			const next = applyRemoteDominoPlay(gameRef.current, mySeat, tile.id, side);
			if (next) publish(next);
			return;
		}
		send({ v: PROTOCOL_VERSION, t: 'PLAY', tileId: tile.id, side });
	}

	function handleTilePress(tile: DominoTile) {
		if (!myTurn) return;

		const { canLeft, canRight } = canPlayTile(tile, view.leftEnd, view.rightEnd);
		if (!canLeft && !canRight) return;

		if (view.board.length === 0 || (canLeft && !canRight)) {
			playTileAsMe(tile, 'LEFT');
			return;
		}
		if (canRight && !canLeft) {
			playTileAsMe(tile, 'RIGHT');
			return;
		}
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
				? applyRemoteDominoDraw(gameRef.current, mySeat)
				: applyRemoteDominoPass(gameRef.current, mySeat);
			if (next) publish(next);
			return;
		}
		send({ v: PROTOCOL_VERSION, t: hasBoneyard ? 'DRAW' : 'PASS' });
	}

	function requestRestart() {
		setPendingTileId(null);
		if (isHost) {
			publish(createDominoMultiState(room.participants.length));
			return;
		}
		send({ v: PROTOCOL_VERSION, t: 'RESTART' });
	}

	function teamName(team: DominoTeam): string {
		const members = view.seats.filter((seat) => seat.team === team).map((seat) => seat.name);
		if (team === myTeam) return 'Sua dupla';
		return `Dupla de ${members.join(' e ')}`;
	}

	function winnerName(winner: Exclude<DominoWinner, null | 'DRAW'>): string {
		if (winner === 'A' || winner === 'B') return teamName(winner);
		return view.seats.find((seat) => seat.seat === winner)?.name ?? 'Jogador';
	}

	const myWin =
		view.winner === 'DRAW' || view.winner === null
			? false
			: view.winner === mySeat || (isTeamMode && view.winner === myTeam);

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-3xl self-center px-4 pt-3 pb-5 justify-between">
				<BluetoothHeader connected={room.phase === 'CONNECTED'} onLeave={room.leave} />

				{room.phase !== 'CONNECTED' || Boolean(room.abandoned) ? (
					<RoomGate room={room} gameId="domino" notice={notice} />
				) : (
					<View className="flex-1 w-full justify-between">
						<View className="flex-row items-center justify-between mt-2">
							<View className="bg-space-surface border border-space-border px-3 py-1.5 rounded-xl">
								<Text className="text-pastel-sky font-bold text-xs">
									Monte: {view.boneyardCount}
								</Text>
							</View>
							<View className="bg-space-surface border border-pastel-coral/40 px-3 py-1.5 rounded-xl">
								<Text className="text-pastel-coral font-bold text-xs">
									{isTeamMode ? 'Duplas' : `${view.seats.length} jogadores`}
								</Text>
							</View>
						</View>

						<View className="flex-row flex-wrap gap-2 mt-2">
							{view.seats.map((seat) => {
								const active = seat.seat === view.turn && !view.winner;
								const mine = seat.seat === mySeat;
								return (
									<View
										key={seat.seat}
										className={`flex-1 min-w-[45%] rounded-xl border px-3 py-2 ${
											active
												? 'bg-pastel-peach/15 border-pastel-peach'
												: 'bg-space-surface border-space-border'
										}`}
									>
										<View className="flex-row items-center justify-between">
											<Text
												className={`text-[10px] font-bold ${
													mine ? 'text-pastel-mint' : 'text-slate-400'
												}`}
											>
												{mine ? 'VOCÊ' : seat.name}
											</Text>
											<Text className="text-slate-300 text-xs font-black">
												{seat.handCount}
											</Text>
										</View>
										<Text className="text-slate-500 text-[10px] font-semibold">
											{seat.team ? `Dupla ${seat.team}` : 'Individual'}
										</Text>
									</View>
								);
							})}
						</View>

						<TurnBanner
							className="mt-2"
							color={myTurn ? colors.pastelPeach : colors.pastelMint}
							icon={myTurn ? '🁣' : '📶'}
							label={
								view.winner
									? 'Fim de jogo'
									: myTurn
										? 'Sua vez'
										: `${turnName} joga`
							}
							hint={view.winner ? view.winReason : view.lastAction}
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
									Suas Pedras ({view.myHand.length})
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
								hand={view.myHand}
								leftEnd={view.leftEnd}
								rightEnd={view.rightEnd}
								interactive={myTurn}
								selectedTileId={pendingTileId}
								onPressTile={handleTilePress}
							/>
						</View>

						<Text className="text-slate-400 text-xs text-center mt-2">
							{isTeamMode
								? `Sua dupla: ${teamName(myTeam ?? 'A')}`
								: room.peer
									? `Conectado com ${room.peer.name}`
									: 'Conectando…'}
							{myTurn ? ' • sua vez' : ' • aguardando'}
						</Text>
					</View>
				)}

				<VictoryModal
					visible={Boolean(view.winner)}
					outcome={view.winner === 'DRAW' ? 'draw' : myWin ? 'win' : 'loss'}
					title={
						view.winner === 'DRAW'
							? 'Empate'
							: myWin
								? isTeamMode
									? 'Sua dupla venceu!'
									: 'Você venceu!'
								: view.winner
									? `${winnerName(view.winner)} venceu`
									: 'Partida encerrada'
					}
					subtitle={view.winner === 'DRAW' ? 'Mesa fechada' : 'Partida encerrada'}
					detail={view.winReason}
					onPrimary={requestRestart}
				/>
			</View>
		</ScreenContainer>
	);
}
