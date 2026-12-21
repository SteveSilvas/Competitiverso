import { BluetoothHeader } from '@/components/BluetoothHeader';
import { PifeHand, PifePiles } from '@/components/PifeTable';
import { RoomGate } from '@/components/RoomGate';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { findCombos } from '@/engines/pife/pifeEngine';
import { PIFE_SEATS, PifeMultiState, PifeSeatId } from '@/engines/pife/pifeMultiEngine';
import {
	PifeDrawSource,
	PifeMultiView,
	applyRemoteDiscard,
	applyRemoteDraw,
	applyRemoteNextHand,
	buildPifeMultiView,
	createPifeMultiMatch,
	decodePifeMultiMessage,
	encodePifeMultiMessage,
} from '@/net/pifeProtocol';
import { useRoomGame } from '@/net/room/useRoomGame';
import type { RoomParticipant } from '@/net/room/roomTypes';
import { colors } from '@/theme/colors';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

type SeatMap = Record<string, PifeSeatId>;

/** Assentos fixados no início da partida: a ordem da sala vira P0, P1, P2, P3. */
function buildSeats(participants: RoomParticipant[]): SeatMap {
	const seats: SeatMap = {};
	participants.slice(0, PIFE_SEATS.length).forEach((participant, index) => {
		seats[participant.id] = PIFE_SEATS[index];
	});
	return seats;
}

function namesFor(
	seats: SeatMap,
	participants: RoomParticipant[],
): Partial<Record<PifeSeatId, string>> {
	const names: Partial<Record<PifeSeatId, string>> = {};
	for (const participant of participants) {
		const seat = seats[participant.id];
		if (seat) names[seat] = participant.name;
	}
	return names;
}

export default function PifeOnlineScreen() {
	// O anfitrião guarda todas as mãos; cada convidado recebe só a própria visão.
	const [game, setGame] = useState<PifeMultiState>(() => createPifeMultiMatch(2));
	const [remoteView, setRemoteView] = useState<PifeMultiView>(() =>
		buildPifeMultiView(createPifeMultiMatch(2), 'P0', {}),
	);
	const [seats, setSeats] = useState<SeatMap>({});
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const [notice, setNotice] = useState<string | null>(null);

	const gameRef = useRef(game);
	const seatsRef = useRef<SeatMap>({});

	const callbacksRef = useRef<{
		onConnected: () => void;
		onResumed: () => void;
		onMessage: (text: string, fromId: string | null) => void;
		onDisconnected: () => void;
	} | null>(null);

	const room = useRoomGame('pife', {
		onMessage: (text, fromId) => callbacksRef.current?.onMessage(text, fromId),
		onConnected: () => callbacksRef.current?.onConnected(),
		onResumed: () => callbacksRef.current?.onResumed(),
		onDisconnected: () => callbacksRef.current?.onDisconnected(),
	});

	const isHost = room.seat === 'HOST';
	const mySeat = isHost ? (seats[room.selfId] ?? 'P0') : remoteView.mySeat;
	const view = isHost
		? buildPifeMultiView(game, mySeat, namesFor(seatsRef.current, room.participants))
		: remoteView;

	const myTurn = view.turn === view.mySeat && !view.winner;
	const canDraw = myTurn && view.phase === 'DRAW';
	const canDiscard = myTurn && view.phase === 'DISCARD';
	const combos = findCombos(view.myHand) ?? [];
	const turnName = view.seats.find((seat) => seat.seat === view.turn)?.name ?? 'Jogador';
	const action = view.lastAction;

	const publishRef = useRef(publish);
	useEffect(() => {
		publishRef.current = publish;
	});

	useEffect(() => {
		callbacksRef.current = {
			onConnected: () => {
				setNotice(null);
				setSelectedId(null);
				if (!isHost) return;

				const nextSeats = buildSeats(room.participants);
				seatsRef.current = nextSeats;
				setSeats(nextSeats);
				publishRef.current(createPifeMultiMatch(room.participants.length));
			},
			onResumed: () => {
				setNotice(null);
				if (isHost) publishRef.current(gameRef.current);
			},
			onMessage: (text, fromId) => handleMessage(text, fromId),
			onDisconnected: () => setNotice('Um participante caiu — assento guardado por 90s.'),
		};
	});

	function publish(next: PifeMultiState) {
		gameRef.current = next;
		setGame(next);

		const names = namesFor(seatsRef.current, room.participants);
		for (const participant of room.participants) {
			if (participant.id === room.selfId) continue;
			const seat = seatsRef.current[participant.id];
			if (!seat) continue;
			room.sendTo(
				participant.id,
				encodePifeMultiMessage({
					v: 1,
					t: 'VIEW',
					view: buildPifeMultiView(next, seat, names),
				}),
			);
		}
	}

	function handleMessage(text: string, fromId: string | null) {
		const message = decodePifeMultiMessage(text);
		if (!message) return;

		if (!isHost) {
			if (message.t === 'VIEW') setRemoteView(message.view);
			return;
		}

		if (message.t === 'VIEW') return;
		const seat = fromId ? seatsRef.current[fromId] : null;
		if (!seat) return;

		switch (message.t) {
			case 'DRAW': {
				const next = applyRemoteDraw(gameRef.current, seat, message.source);
				if (next) publish(next);
				break;
			}
			case 'DISCARD': {
				const next = applyRemoteDiscard(gameRef.current, seat, message.cardId);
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

	function drawAsMe(source: PifeDrawSource) {
		if (!canDraw) return;
		setSelectedId(null);
		if (isHost) {
			const next = applyRemoteDraw(gameRef.current, mySeat, source);
			if (next) publish(next);
			return;
		}
		room.send(encodePifeMultiMessage({ v: 1, t: 'DRAW', source }));
	}

	function discardAsMe() {
		if (!canDiscard || !selectedId) return;
		const cardId = selectedId;
		setSelectedId(null);
		if (isHost) {
			const next = applyRemoteDiscard(gameRef.current, mySeat, cardId);
			if (next) publish(next);
			return;
		}
		room.send(encodePifeMultiMessage({ v: 1, t: 'DISCARD', cardId }));
	}

	function requestNextHand() {
		if (isHost) {
			const next = applyRemoteNextHand(gameRef.current);
			if (next) publish(next);
			return;
		}
		room.send(encodePifeMultiMessage({ v: 1, t: 'NEXT_HAND' }));
	}

	const status = (() => {
		if (view.winner) return view.winReason;
		if (!myTurn) return `${turnName} joga…`;
		if (view.phase === 'DISCARD') return 'Escolha uma carta para descartar.';
		return 'Compre do monte ou pegue o descarte.';
	})();

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-8 justify-between">
				<BluetoothHeader connected={room.phase === 'CONNECTED'} onLeave={room.leave} />

				{room.phase !== 'CONNECTED' || Boolean(room.abandoned) ? (
					<RoomGate room={room} gameId="pife" notice={notice} />
				) : (
					<View className="flex-1 w-full justify-between">
						<View className="items-center mt-2">
							<Text className="text-slate-100 text-2xl font-extrabold mb-4">Pife</Text>

							<View className="flex-row flex-wrap w-full gap-2">
								{view.seats.map((seat) => {
									const mine = seat.seat === view.mySeat;
									return (
										<View
											key={seat.seat}
											className={`flex-1 min-w-[45%] bg-space-surface border rounded-2xl p-3 items-center ${
												mine ? 'border-pastel-peach/60' : 'border-space-border'
											}`}
										>
											<Text
												className={`font-extrabold text-[10px] ${
													mine ? 'text-pastel-peach' : 'text-slate-300'
												}`}
												numberOfLines={1}
											>
												{seat.name.toUpperCase()}
											</Text>
											<Text className="text-slate-100 text-xl font-black mt-1">{seat.wins}</Text>
											<Text className="text-slate-500 text-[9px] mt-0.5">
												{seat.handCount} cartas
											</Text>
										</View>
									);
								})}
							</View>
						</View>

						<TurnBanner
							className="mt-3"
							color={myTurn ? colors.pastelPeach : colors.pastelMint}
							icon={myTurn ? '🂡' : '📶'}
							label={
								view.winner ? 'Fim da mão' : myTurn ? 'Sua vez' : `${turnName} joga`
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
									<Text className="text-space-deep font-extrabold text-sm">
										Próxima Mão
									</Text>
								</Pressable>
							)}
						</View>

						<Text className="text-slate-400 text-xs text-center mt-2">
							{view.seats.length} jogadores na sala
							{myTurn ? ' • sua vez' : ' • aguardando a vez'}
						</Text>
					</View>
				)}

				<VictoryModal
					visible={Boolean(view.winner)}
					outcome={
						view.winner === 'DRAW'
							? 'draw'
							: view.winner === view.mySeat
								? 'win'
								: 'loss'
					}
					title={
						view.winner === 'DRAW'
							? 'Empate'
							: view.winner === view.mySeat
								? 'Você venceu!'
								: `${view.seats.find((seat) => seat.seat === view.winner)?.name ?? 'Jogador'} venceu`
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
