import { BluetoothHeader } from '@/components/BluetoothHeader';
import { RoomGate } from '@/components/RoomGate';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TrucoHand, TrucoMultiTable } from '@/components/TrucoTable';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { TrucoCard } from '@/engines/truco/trucoEngine';
import {
	TRUCO_SEATS,
	TrucoMultiState,
	TrucoSeatId,
	TrucoTeam,
	TrucoMultiWinner,
	createTrucoMultiState,
	trucoTeamForSeat,
} from '@/engines/truco/trucoMultiEngine';
import {
	TrucoMessage,
	TrucoMultiView,
	PROTOCOL_VERSION,
	applyRemoteTrucoAnswer,
	applyRemoteTrucoCall,
	applyRemoteTrucoNextHand,
	applyRemoteTrucoPlay,
	buildTrucoMultiView,
	decodeTrucoMessage,
	encodeTrucoMessage,
} from '@/net/trucoProtocol';
import { useRoomGame } from '@/net/room/useRoomGame';
import type { RoomParticipant } from '@/net/room/roomTypes';
import { colors } from '@/theme/colors';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

type SeatMap = Partial<Record<TrucoSeatId, string>>;

function seatForParticipant(participants: RoomParticipant[], participantId: string | null): TrucoSeatId | null {
	if (!participantId) return null;
	const index = participants.findIndex((participant) => participant.id === participantId);
	return index >= 0 && index < TRUCO_SEATS.length ? TRUCO_SEATS[index] : null;
}

function buildSeatMap(participants: RoomParticipant[]): SeatMap {
	const seats: SeatMap = {};
	participants.slice(0, TRUCO_SEATS.length).forEach((participant, index) => {
		seats[TRUCO_SEATS[index]] = participant.name;
	});
	return seats;
}

function namesFor(seats: SeatMap, participants: RoomParticipant[]): SeatMap {
	const names: SeatMap = { ...seats };
	participants.slice(0, TRUCO_SEATS.length).forEach((participant, index) => {
		names[TRUCO_SEATS[index]] = participant.name;
	});
	return names;
}

export default function TrucoOnlineScreen() {
	const [game, setGame] = useState<TrucoMultiState>(() => createTrucoMultiState(2));
	const [remoteView, setRemoteView] = useState<TrucoMultiView>(() =>
		buildTrucoMultiView(createTrucoMultiState(2), 'T0', {}),
	);
	const [seatNames, setSeatNames] = useState<SeatMap>({});
	const [notice, setNotice] = useState<string | null>(null);

	const gameRef = useRef(game);
	const seatsRef = useRef<SeatMap>({});
	const callbacksRef = useRef({
		handleMessage: (_text: string, _fromId: string | null) => {},
		onConnected: (_count: number) => {},
		onResumed: () => {},
		onDisconnected: () => {},
	});

	const room = useRoomGame('truco', {
		onMessage: (text, fromId) => callbacksRef.current.handleMessage(text, fromId),
		onConnected: () => callbacksRef.current.onConnected(room.participants.length),
		onResumed: () => callbacksRef.current.onResumed(),
		onDisconnected: () => callbacksRef.current.onDisconnected(),
	});

	const isHost = room.seat === 'HOST';
	const mySeat = isHost ? 'T0' : remoteView.mySeat;
	const view = isHost ? buildTrucoMultiView(game, mySeat, namesFor(seatNames, room.participants)) : remoteView;
	const myTeam = view.seats.find((seat) => seat.seat === mySeat)?.team ?? null;
	const otherTeam: TrucoTeam = myTeam === 'B' ? 'A' : 'B';
	const isTeamMode = view.seats.length === 4;
	const myScore = view.scores[myTeam ?? 'A'];
	const theirScore = view.scores[otherTeam];
	const myTricks = view.teamTricks[myTeam ?? 'A'];
	const theirTricks = view.teamTricks[otherTeam];
	const turnName = view.seats.find((seat) => seat.seat === view.turn)?.name ?? 'Jogador';
	const callerName = view.pendingTruco
		? (view.seats.find((seat) => seat.seat === view.pendingTruco?.caller)?.name ?? 'Jogador')
		: null;

	const canAct = !view.matchWinner && !view.handWinner && !view.pendingTruco && view.turn === mySeat;
	const canAnswer =
		Boolean(view.pendingTruco) &&
		trucoTeamForSeat(
			view.pendingTruco?.caller as TrucoSeatId,
			view.seats.map((s) => s.seat),
		) !== myTeam;
	const canCallTruco = canAct && view.stake < 12;

	const publish = useCallback(
		(next: TrucoMultiState) => {
			gameRef.current = next;
			setGame(next);

			const names = namesFor(seatsRef.current, room.participants);
			for (const seat of next.seats) {
				if (seat === 'T0') continue;
				const participant = room.participants[next.seats.indexOf(seat)];
				if (!participant) continue;
				room.sendTo(
					participant.id,
					encodeTrucoMessage({
						v: PROTOCOL_VERSION,
						t: 'VIEW',
						view: buildTrucoMultiView(next, seat, names),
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
				const message = decodeTrucoMessage(text);
				if (!message) return;

				if (!isHost) {
					if (message.t === 'VIEW') setRemoteView(message.view);
					return;
				}

				const seat = seatForParticipant(room.participants, fromId);
				if (!seat) return;

				switch (message.t) {
					case 'PLAY': {
						const next = applyRemoteTrucoPlay(gameRef.current, seat, message.cardId);
						if (next) publishRef.current(next);
						break;
					}
					case 'TRUCO': {
						const next = applyRemoteTrucoCall(gameRef.current, seat);
						if (next) publishRef.current(next);
						break;
					}
					case 'ANSWER': {
						const next = applyRemoteTrucoAnswer(gameRef.current, seat, message.accept);
						if (next) publishRef.current(next);
						break;
					}
					case 'NEXT_HAND': {
						const next = applyRemoteTrucoNextHand(gameRef.current, seat);
						if (next) publishRef.current(next);
						break;
					}
					case 'RESTART':
						publishRef.current(createTrucoMultiState(room.participants.length));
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
				if (isHost) publishRef.current(createTrucoMultiState(count));
			},
			onResumed: () => {
				setNotice(null);
				if (isHost) publishRef.current(gameRef.current);
			},
			onDisconnected: () => setNotice('Um jogador saiu da partida.'),
		};
	});

	function send(message: TrucoMessage) {
		room.send(encodeTrucoMessage(message));
	}

	function playAsMe(card: TrucoCard) {
		if (!canAct) return;
		if (isHost) {
			const next = applyRemoteTrucoPlay(gameRef.current, mySeat, card.id);
			if (next) publish(next);
			return;
		}
		send({ v: PROTOCOL_VERSION, t: 'PLAY', cardId: card.id });
	}

	function callTrucoAsMe() {
		if (!canCallTruco) return;
		if (isHost) {
			const next = applyRemoteTrucoCall(gameRef.current, mySeat);
			if (next) publish(next);
			return;
		}
		send({ v: PROTOCOL_VERSION, t: 'TRUCO' });
	}

	function answerTruco(accept: boolean) {
		if (!canAnswer) return;
		if (isHost) {
			const next = applyRemoteTrucoAnswer(gameRef.current, mySeat, accept);
			if (next) publish(next);
			return;
		}
		send({ v: PROTOCOL_VERSION, t: 'ANSWER', accept });
	}

	function requestNextHand() {
		if (isHost) {
			const next = applyRemoteTrucoNextHand(gameRef.current, mySeat);
			if (next) publish(next);
			return;
		}
		send({ v: PROTOCOL_VERSION, t: 'NEXT_HAND' });
	}

	function requestRestart() {
		if (isHost) {
			publish(createTrucoMultiState(room.participants.length));
			return;
		}
		send({ v: PROTOCOL_VERSION, t: 'RESTART' });
	}

	function teamName(team: TrucoTeam): string {
		if (!isTeamMode) {
			return view.seats.find((seat) => seat.team === team)?.name ?? 'Jogador';
		}
		if (team === myTeam) return 'Sua dupla';
		const members = view.seats.filter((seat) => seat.team === team).map((seat) => seat.name);
		return `Dupla de ${members.join(' e ')}`;
	}

	function winnerName(winner: Exclude<TrucoMultiWinner, null | 'DRAW'>): string {
		return teamName(winner);
	}

	const status =
		view.pendingTruco && canAnswer ? `${callerName} pediu truco! Vale ${view.pendingTruco.value}.` : view.lastAction;

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-6 justify-between">
				<BluetoothHeader connected={room.phase === 'CONNECTED'} onLeave={room.leave} />

				{room.phase !== 'CONNECTED' || Boolean(room.abandoned) ? (
					<RoomGate room={room} gameId="truco" notice={notice} />
				) : (
					<View className="flex-1 w-full justify-between">
						<View className="items-center mt-2">
							<Text className="text-slate-100 text-2xl font-extrabold mb-4">Truco</Text>

							<View className="flex-row w-full gap-3">
								<View className="flex-1 bg-space-surface border border-pastel-rose/40 rounded-2xl p-3 items-center">
									<Text
										className="text-pastel-rose font-extrabold text-xs"
										numberOfLines={1}
										style={{ maxWidth: '100%' }}
									>
										{teamName(myTeam ?? 'A').toUpperCase()}
									</Text>
									<Text className="text-slate-100 text-xl font-black mt-1">{myScore}</Text>
									<Text className="text-slate-500 text-[10px] font-bold">
										{myTricks} vaza{myTricks === 1 ? '' : 's'}
									</Text>
								</View>

								<View className="flex-1 bg-space-surface border border-pastel-mint/40 rounded-2xl p-3 items-center">
									<Text
										className="text-pastel-mint font-extrabold text-xs"
										numberOfLines={1}
										style={{ maxWidth: '100%' }}
									>
										{teamName(otherTeam).toUpperCase()}
									</Text>
									<Text className="text-slate-100 text-xl font-black mt-1">{theirScore}</Text>
									<Text className="text-slate-500 text-[10px] font-bold">
										{theirTricks} vaza{theirTricks === 1 ? '' : 's'}
									</Text>
								</View>

								<View className="flex-1 bg-space-surface border border-space-border rounded-2xl p-3 items-center">
									<Text className="text-slate-400 font-extrabold text-xs">VALENDO</Text>
									<Text className="text-slate-100 text-xl font-black mt-1">{view.stake}</Text>
									<Text className="text-slate-500 text-[10px] font-bold">pontos</Text>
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
												: `${turnName} joga`
							}
							hint={status}
							kicker={view.matchWinner ? 'FIM DE JOGO' : canAnswer ? 'DECIDA' : undefined}
							muted={Boolean(view.matchWinner) || (!canAct && !canAnswer)}
						/>

						<TrucoMultiTable
							seats={view.seats.map((seat) => ({
								seat: seat.seat,
								name: seat.name,
								team: seat.team,
								card: view.table[seat.seat],
							}))}
							mySeat={mySeat}
							teamTricks={view.teamTricks}
							labels={{ A: teamName('A'), B: teamName('B') }}
						/>

						<View>
							{canAnswer && (
								<View className="flex-row gap-3 mb-3">
									<Pressable
										onPress={() => answerTruco(true)}
										className="flex-1 bg-pastel-mint py-3 rounded-2xl items-center active:opacity-80"
									>
										<Text className="text-space-deep font-extrabold text-sm">Aceitar ({view.pendingTruco?.value})</Text>
									</Pressable>
									<Pressable
										onPress={() => answerTruco(false)}
										className="flex-1 bg-space-surface border border-pastel-coral py-3 rounded-2xl items-center active:opacity-80"
									>
										<Text className="text-pastel-coral font-extrabold text-sm">Correr</Text>
									</Pressable>
								</View>
							)}

							{canCallTruco && (
								<Pressable
									onPress={callTrucoAsMe}
									className="bg-space-surface border border-pastel-peach py-3 rounded-2xl items-center mb-3 active:opacity-80"
								>
									<Text className="text-pastel-peach font-extrabold text-sm">Pedir Truco!</Text>
								</Pressable>
							)}

							<View className="flex-row items-center justify-between mb-2">
								<Text className="text-slate-300 font-bold text-sm">Suas Cartas ({view.myHand.length})</Text>
								<Text className="text-slate-500 text-[11px] font-semibold">Manilha = 4 ♣♥♠♦</Text>
							</View>

							<TrucoHand hand={view.myHand} interactive={canAct} onPressCard={playAsMe} />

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
							{isTeamMode
								? `${teamName(myTeam ?? 'A')} • ${teamName(otherTeam)}`
								: room.peer
									? `Conectado com ${room.peer.name}`
									: 'Conectando…'}
							{canAct || canAnswer ? ' • sua vez' : ' • aguardando'}
						</Text>
					</View>
				)}

				<VictoryModal
					visible={Boolean(view.matchWinner)}
					outcome={view.matchWinner === myTeam ? 'win' : 'loss'}
					title={
						view.matchWinner === myTeam
							? isTeamMode
								? 'Sua dupla venceu!'
								: 'Você venceu!'
							: view.matchWinner
								? `${winnerName(view.matchWinner)} venceu`
								: 'Partida encerrada'
					}
					subtitle={`Placar final ${myScore} × ${theirScore}`}
					detail={view.lastAction}
					primaryLabel="Nova Partida"
					onPrimary={requestRestart}
				/>
			</View>
		</ScreenContainer>
	);
}
