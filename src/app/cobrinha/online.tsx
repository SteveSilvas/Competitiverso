import { BluetoothHeader } from '@/components/BluetoothHeader';
import { COBRINHA_COLORS, CobrinhaBoard } from '@/components/CobrinhaBoard';
import { CobrinhaScoreBox } from '@/components/CobrinhaScore';
import { Joystick } from '@/components/Joystick';
import { RoomGate } from '@/components/RoomGate';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import {
	COBRINHA_FOOD_SCORE,
	CobrinhaDirection,
	CobrinhaSeat,
	CobrinhaState,
	cobrinhaSpeedLevel,
	cobrinhaTickMs,
	createCobrinhaState,
	startCobrinha,
	stepCobrinha,
} from '@/engines/cobrinha/cobrinhaEngine';
import { useCobrinhaWalls } from '@/hooks/useCobrinhaWalls';
import {
	PROTOCOL_VERSION,
	applyRemoteTurn,
	decodeMessage,
	encodeMessage,
	seatForRoomSeat,
} from '@/net/cobrinhaProtocol';
import { useRoomGame } from '@/net/room/useRoomGame';
import { colors } from '@/theme/colors';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

/** Menor área de tabuleiro que ainda dá para jogar; abaixo disso a tela volta a rolar. */
const MIN_BOARD_AREA = 180;

/**
 * Cobrinha na sala: o anfitrião é a autoridade. Ele roda o laço de tiques com o
 * motor e transmite o estado inteiro a cada passo; o convidado só manda a
 * direção que quer virar e desenha o que chega. Assim as duas cobras andam no
 * mesmo relógio e a maçã é a mesma para os dois.
 */
export default function CobrinhaOnlineScreen() {
	/** Borda da partida: vale a escolha do anfitrião, e o estado leva a regra para o convidado. */
	const walls = useCobrinhaWalls();
	const [game, setGame] = useState<CobrinhaState>(() => startCobrinha(createCobrinhaState(undefined, { walls })));
	const [notice, setNotice] = useState<string | null>(null);
	const [boardArea, setBoardArea] = useState<{ width: number; height: number } | null>(null);

	const gameRef = useRef(game);
	const wallsRef = useRef(walls);
	const sendRef = useRef<(text: string) => void>(() => {});
	const callbacksRef = useRef({
		handleMessage: (_text: string) => {},
		onConnected: (_seat: 'HOST' | 'GUEST') => {},
		onResumed: () => {},
		onDisconnected: () => {},
	});

	const room = useRoomGame('cobrinha', {
		onMessage: (text) => callbacksRef.current.handleMessage(text),
		onConnected: (_peer, seat) => callbacksRef.current.onConnected(seat),
		onResumed: () => callbacksRef.current.onResumed(),
		onDisconnected: () => callbacksRef.current.onDisconnected(),
	});

	useEffect(() => {
		sendRef.current = room.send;
	}, [room.send]);

	useEffect(() => {
		wallsRef.current = walls;
	}, [walls]);

	const isHost = room.seat === 'HOST';
	const mySeat = seatForRoomSeat(room.seat);
	const otherSeat: CobrinhaSeat = mySeat === 0 ? 1 : 0;
	const connected = room.phase === 'CONNECTED' && !room.abandoned;

	const commit = useCallback((next: CobrinhaState) => {
		gameRef.current = next;
		setGame(next);
	}, []);

	/** Partida nova: o anfitrião sorteia a maçã e sai andando, o convidado espera o estado. */
	const newMatch = useCallback(() => startCobrinha(createCobrinhaState(undefined, { walls: wallsRef.current })), []);

	const publish = useCallback(
		(next: CobrinhaState) => {
			commit(next);
			sendRef.current(encodeMessage({ v: PROTOCOL_VERSION, t: 'STATE', state: next }));
		},
		[commit],
	);

	useEffect(() => {
		callbacksRef.current = {
			handleMessage: (text) => {
				const message = decodeMessage(text);
				if (!message) return;

				if (isHost) {
					if (message.t === 'TURN') {
						const next = applyRemoteTurn(gameRef.current, seatForRoomSeat('GUEST'), message.direction);
						if (next) publish(next);
						return;
					}
					if (message.t === 'RESTART') publish(newMatch());
					return;
				}

				if (message.t === 'STATE') commit(message.state);
			},
			onConnected: (seat) => {
				setNotice(null);
				// Cada conexão nova começa uma partida nova, e o anfitrião manda o estado.
				if (seat === 'HOST') publish(newMatch());
			},
			onResumed: () => {
				setNotice(null);
				// Quem voltou perdeu os últimos tiques: o anfitrião reenvia o estado atual.
				if (isHost) publish(gameRef.current);
			},
			onDisconnected: () => setNotice('O oponente saiu da partida.'),
		};
	});

	// Um tique move as duas cobras; só o anfitrião roda o relógio e transmite.
	const tickMs = cobrinhaTickMs(game);
	const running = game.status === 'running';
	useEffect(() => {
		if (!isHost || !connected || !running) return;
		const timer = setInterval(() => {
			if (gameRef.current.status !== 'running') return;
			publish(stepCobrinha(gameRef.current));
		}, tickMs);
		return () => clearInterval(timer);
	}, [isHost, connected, running, tickMs, publish]);

	function handleTurn(direction: CobrinhaDirection) {
		if (!connected || game.status !== 'running') return;
		if (isHost) {
			const next = applyRemoteTurn(gameRef.current, mySeat, direction);
			if (next) publish(next);
			return;
		}
		// O convidado não mexe no estado: pede a virada e espera o estado do anfitrião.
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'TURN', direction }));
	}

	function requestRestart() {
		if (isHost) {
			publish(newMatch());
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'RESTART' }));
	}

	const over = game.status === 'over';
	const apples = (game.snakes[0].score + game.snakes[1].score) / COBRINHA_FOOD_SCORE;
	const myScore = game.snakes[mySeat].score;
	const otherScore = game.snakes[otherSeat].score;
	const opponentName = room.peer?.name ?? 'Oponente';
	const winnerSeat = game.winner === 0 || game.winner === 1 ? game.winner : null;
	const outcome = winnerSeat === null ? 'draw' : winnerSeat === mySeat ? 'win' : 'loss';
	const banner = over
		? {
			label: winnerSeat === null ? 'Empate' : winnerSeat === mySeat ? 'Você venceu' : `${opponentName} venceu`,
			color: winnerSeat === null ? colors.textSecondary : COBRINHA_COLORS[winnerSeat],
			hint: game.lastAction,
		}
		: {
			label: isHost ? 'Você é a cobra coral' : 'Você é a cobra azul',
			color: COBRINHA_COLORS[mySeat],
			hint: game.lastAction,
		};

	// O tabuleiro divide a altura com cabeçalho, placar, banner, direcional e rodapé.
	// Até o `onLayout` medir a sobra, o tabuleiro não é desenhado, senão um tamanho
	// estimado passa por cima do direcional em tela baixa.
	const boardSize = boardArea
		? Math.min(Math.floor(Math.min(boardArea.width, boardArea.height) / 8) * 8, 400)
		: 0;
	const joystickSize = Math.max(104, Math.min(132, boardSize * 0.4));

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-6 justify-between">
				<BluetoothHeader connected={connected} onLeave={room.leave} />

				{!connected ? (
					<RoomGate room={room} gameId="cobrinha" notice={notice} />
				) : (
					<>
						<View className="items-center mt-2">
							<View className="flex-row w-full gap-3">
								<CobrinhaScoreBox label="Você" value={myScore} color={COBRINHA_COLORS[mySeat]} />
								<CobrinhaScoreBox label="Maçãs" value={apples} color={colors.textSecondary} />
								<CobrinhaScoreBox label={opponentName} value={otherScore} color={COBRINHA_COLORS[otherSeat]} />
							</View>
						</View>

						<TurnBanner
							className="mt-2"
							color={banner.color}
							label={banner.label}
							hint={banner.hint}
							kicker={over ? 'FIM DE PARTIDA' : `NÍVEL ${cobrinhaSpeedLevel(game)} · ${tickMs} MS`}
							muted={over}
						/>

						<View
							className="relative flex-1 w-full items-center justify-center"
							style={{ minHeight: MIN_BOARD_AREA }}
							onLayout={(event) => {
								const { width: areaWidth, height: areaHeight } = event.nativeEvent.layout;
								setBoardArea((current) =>
									current && current.width === areaWidth && current.height === areaHeight
										? current
										: { width: areaWidth, height: areaHeight },
								);
							}}
						>
							{boardSize > 0 && <CobrinhaBoard state={game} size={boardSize} />}
						</View>

						<View className="flex-row items-end justify-center mt-2">
							<Joystick
								size={joystickSize}
								testID="joystick-0"
								label="Você"
								color={COBRINHA_COLORS[mySeat]}
								disabled={over}
								onDirection={handleTurn}
							/>
						</View>

						<View className="flex-row items-center justify-between gap-3 mt-3">
							<Text className="text-slate-400 text-[11px] flex-1" numberOfLines={2}>
								{game.walls === 'wrap' ? 'Bordas atravessáveis' : 'Bordas duras'} · {connected
									? `conectado com ${opponentName}`
									: 'aguardando o oponente'}
							</Text>
							{isHost && (
								<Pressable
									onPress={requestRestart}
									accessibilityRole="button"
									className="px-5 py-3 rounded-2xl border border-space-border active:opacity-75"
								>
									<Text className="text-slate-300 font-extrabold text-sm">Novo jogo</Text>
								</Pressable>
							)}
						</View>
					</>
				)}

				<VictoryModal
					visible={over}
					outcome={outcome}
					accentColor={winnerSeat === null ? undefined : COBRINHA_COLORS[winnerSeat]}
					kicker="FIM DE PARTIDA"
					title={
						winnerSeat === null ? 'Empate' : winnerSeat === mySeat ? 'Você venceu!' : `${opponentName} venceu`
					}
					subtitle={`Placar ${myScore} × ${otherScore} em ${apples} maçã${apples === 1 ? '' : 's'}`}
					detail={game.lastAction}
					onPrimary={requestRestart}
				/>
			</View>
		</ScreenContainer>
	);
}
