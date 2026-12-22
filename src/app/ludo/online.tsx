import { BluetoothHeader } from '@/components/BluetoothHeader';
import { COLOR_HEX, LudoBoard } from '@/components/LudoBoard';
import { LudoDice } from '@/components/LudoDice';
import { colors } from '@/theme/colors';
import { RoomGate } from '@/components/RoomGate';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import {
	LudoColor,
	LudoState,
	Pawn,
	chooseBotPawn,
	getMovablePawns,
	movePawn,
	rollDice,
} from '@/engines/ludo/ludoEngine';
import { useViewportSize } from '@/hooks/useViewportSize';
import {
	PROTOCOL_VERSION,
	SEAT_COLORS,
	applyRemoteMove,
	applyRemoteRoll,
	colorForSeatIndex,
	createMatch,
	currentColor,
	decodeMessage,
	encodeMessage,
	localizeAction,
	playerCountFor,
} from '@/net/ludoProtocol';
import { useRoomGame } from '@/net/room/useRoomGame';
import type { RoomParticipant } from '@/net/room/roomTypes';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

type SeatMap = Record<string, LudoColor>;

/** Assentos fixados no início da partida: quem sai não muda a cor de ninguém. */
function buildSeats(participants: RoomParticipant[], playerCount: 2 | 4): SeatMap {
	const seats: SeatMap = {};
	participants.forEach((participant, index) => {
		seats[participant.id] = colorForSeatIndex(index, playerCount);
	});
	return seats;
}

export default function LudoOnlineScreen() {
	// O anfitrião roda a partida (inclusive o bot, na sala de 3); os convidados espelham.
	const [game, setGame] = useState<LudoState>(() => createMatch(2));
	const [remoteState, setRemoteState] = useState<LudoState>(() => createMatch(2));
	const [seats, setSeats] = useState<SeatMap>({});
	const [notice, setNotice] = useState<string | null>(null);

	const { width, height } = useViewportSize();
	const gameRef = useRef(game);
	const seatsRef = useRef<SeatMap>({});

	const callbacksRef = useRef<{
		onConnected: () => void;
		onResumed: () => void;
		onMessage: (text: string, fromId: string | null) => void;
		onDisconnected: () => void;
	} | null>(null);

	const room = useRoomGame('ludo', {
		onMessage: (text, fromId) => callbacksRef.current?.onMessage(text, fromId),
		onConnected: () => callbacksRef.current?.onConnected(),
		onResumed: () => callbacksRef.current?.onResumed(),
		onDisconnected: () => callbacksRef.current?.onDisconnected(),
	});

	const isHost = room.seat === 'HOST';
	const view = isHost ? game : remoteState;
	const playerCount: 2 | 4 = view.turnOrder.length === 4 ? 4 : 2;
	const myIndex = Math.max(
		0,
		room.participants.findIndex((participant) => participant.id === room.selfId),
	);
	const myColor = seats[room.selfId] ?? colorForSeatIndex(myIndex, playerCount);
	const seatCount = Object.keys(seats).length;
	const bot: LudoColor | null = playerCount === 4 && seatCount === 3 ? SEAT_COLORS[3] : null;

	const turnColor = currentColor(view);
	const myTurn = turnColor === myColor && !view.winner;
	const movablePawns = getMovablePawns(view);
	const boardSize = Math.max(0, Math.min(width - 24, height * 0.52, 480));

	const names: Partial<Record<LudoColor, string>> = {};
	for (const [participantId, color] of Object.entries(seats)) {
		const participant = room.participants.find((item) => item.id === participantId);
		names[color] = participant?.name ?? 'Jogador';
	}
	if (bot) names[bot] = 'Bot';

	const nameFor = (color: LudoColor) => (color === myColor ? 'Você' : (names[color] ?? 'Jogador'));

	const publishRef = useRef(publish);
	useEffect(() => {
		publishRef.current = publish;
	});

	// Registrado depois dos efeitos do hook, que só disparam em mudança de estado.
	useEffect(() => {
		callbacksRef.current = {
			onConnected: () => {
				setNotice(null);
				if (!isHost) return;

				const humans = Math.max(2, room.participants.length);
				const count = playerCountFor(humans);
				const nextSeats = buildSeats(room.participants, count);
				seatsRef.current = nextSeats;
				setSeats(nextSeats);
				publishRef.current(createMatch(count));
			},
			onResumed: () => {
				// Quem voltou recebe de novo os assentos e o estado atual.
				setNotice(null);
				if (isHost) publishRef.current(gameRef.current);
			},
			onMessage: (text, fromId) => handleMessage(text, fromId),
			onDisconnected: () => setNotice('Um participante caiu — assento guardado por 90s.'),
		};
	});

	// Turno do bot: só o anfitrião roda, e o estado publicado chega para todos.
	const botTurn = isHost && bot !== null && !view.winner && turnColor === bot;
	useEffect(() => {
		if (!botTurn) return;

		const timer = setTimeout(() => {
			const current = gameRef.current;
			if (current.winner || currentColor(current) !== bot) return;
			if (!current.hasRolled) {
				publishRef.current(rollDice(current));
				return;
			}
			// O assento de sala joga no nível leve: a partida é entre pessoas.
			const pawnId = chooseBotPawn(current, 'easy');
			if (pawnId !== -1) publishRef.current(movePawn(current, pawnId));
		}, 700);

		return () => clearTimeout(timer);
	}, [botTurn, game, bot]);

	function publish(next: LudoState) {
		gameRef.current = next;
		setGame(next);
		const currentSeats = seatsRef.current;
		if (Object.keys(currentSeats).length > 0) {
			// Vai junto do estado: quem reconecta recebe o assento e a partida.
			room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'SEATS', seats: currentSeats }));
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'STATE', state: next }));
	}

	function colorFor(participantId: string | null): LudoColor | null {
		if (!participantId) return null;
		return seatsRef.current[participantId] ?? null;
	}

	function handleMessage(text: string, fromId: string | null) {
		const message = decodeMessage(text);
		if (!message) return;

		if (!isHost) {
			if (message.t === 'SEATS') {
				seatsRef.current = message.seats;
				setSeats(message.seats);
				return;
			}
			if (message.t === 'STATE') setRemoteState(message.state);
			return;
		}

		if (message.t === 'STATE' || message.t === 'SEATS') return;
		if (message.t === 'RESTART') {
			publish(createMatch(playerCount));
			return;
		}

		// O assento vem de quem mandou, nunca do payload.
		const color = colorFor(fromId);
		if (!color) return;

		if (message.t === 'ROLL') {
			const next = applyRemoteRoll(gameRef.current, color);
			if (next) publish(next);
			return;
		}

		if (message.t === 'MOVE') {
			const next = applyRemoteMove(gameRef.current, color, message.pawnId);
			if (next) publish(next);
		}
	}

	function rollAsMe() {
		if (!myTurn || view.hasRolled) return;
		if (isHost) {
			const next = applyRemoteRoll(gameRef.current, myColor);
			if (next) publish(next);
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'ROLL' }));
	}

	function moveAsMe(pawn: Pawn) {
		if (!myTurn || !view.hasRolled || pawn.color !== myColor) return;
		if (!movablePawns.some((candidate) => candidate.id === pawn.id)) return;

		if (isHost) {
			const next = applyRemoteMove(gameRef.current, myColor, pawn.id);
			if (next) publish(next);
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'MOVE', pawnId: pawn.id }));
	}

	function requestRestart() {
		if (isHost) {
			publish(createMatch(playerCount));
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'RESTART' }));
	}

	const action = localizeAction(myColor, names, view.lastAction);
	const canRoll = myTurn && !view.hasRolled;
	const seatList = room.participants.map((participant) => participant.name).join(' · ');

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-2xl self-center px-3 pt-3 pb-5 justify-between items-center">
				<BluetoothHeader connected={room.phase === 'CONNECTED'} onLeave={room.leave} />

				{room.phase !== 'CONNECTED' || Boolean(room.abandoned) ? (
					<RoomGate room={room} gameId="ludo" notice={notice} />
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
										: `${nameFor(view.winner)} venceu`
									: myTurn
										? 'Sua vez'
										: `${nameFor(turnColor)} joga`
							}
							hint={
								view.winner
									? 'Partida encerrada'
									: myTurn && view.hasRolled && movablePawns.length > 0
										? 'Toque em um peão destacado para mover'
										: action
							}
							kicker={view.winner ? 'FIM DE JOGO' : undefined}
							meta={view.hasRolled && view.diceValue ? `🎲 ${view.diceValue}` : undefined}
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
											Dado
										</Text>
										<Text
											className="font-extrabold text-sm"
											style={{
												color: view.hasRolled && view.diceValue ? COLOR_HEX[turnColor] : colors.textSecondary,
											}}
										>
											{view.hasRolled && view.diceValue
												? `${nameFor(turnColor)} tirou ${view.diceValue}`
												: 'Role o dado para jogar'}
										</Text>
										<Text className="text-slate-400 text-[11px] font-semibold mt-1">
											{view.winner
												? 'Nova partida quando quiser'
												: view.hasRolled
													? 'Escolha um peão destacado para mover'
													: myTurn
														? 'Toque no dado para rolar'
														: `Aguardando ${nameFor(turnColor)} rolar`}
										</Text>
									</View>

									{view.winner ? (
										<Pressable
											onPress={requestRestart}
											className="bg-pastel-lavender px-5 py-3.5 rounded-xl active:opacity-85"
										>
											<Text className="text-space-deep font-extrabold text-xs">Nova Partida</Text>
										</Pressable>
									) : (
										<LudoDice
											value={view.diceValue}
											ownerLabel={nameFor(turnColor)}
											accent={COLOR_HEX[turnColor]}
											hasRolled={view.hasRolled && view.diceValue !== null}
											canRoll={canRoll}
											onRoll={rollAsMe}
										/>
									)}
								</View>

						<Text className="text-slate-400 text-xs text-center mt-2">
							{seatList}
							{bot ? ' · assento vazio é do bot (nível leve)' : ''}
							{myTurn ? ' • sua vez' : ' • aguardando'}
						</Text>
					</View>
				)}

				<VictoryModal
					visible={Boolean(view.winner)}
					outcome={view.winner === myColor ? 'win' : 'loss'}
					title={view.winner === myColor ? 'Você venceu!' : `${nameFor(view.winner ?? myColor)} venceu`}
					subtitle="Todos os peões chegaram ao centro"
					detail={action}
					primaryLabel="Nova Partida"
					onPrimary={requestRestart}
				/>
			</View>
		</ScreenContainer>
	);
}
