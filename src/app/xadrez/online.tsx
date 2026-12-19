import { BluetoothHeader } from '@/components/BluetoothHeader';
import { ChessBoard, GLYPHS, pieceTextStyle } from '@/components/ChessBoard';
import { NearbyLobby } from '@/components/NearbyLobby';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { GameState, Move, Pos, getLegalMoves, isGameOver, materialScore, squareName } from '@/engines/xadrez/xadrezEngine';
import {
	PROTOCOL_VERSION,
	ROOM_SERVICE,
	applyRemoteMove,
	colorForSeat,
	createMatchState,
	decodeMessage,
	encodeMessage,
} from '@/net/xadrezProtocol';
import { useNearbyRoom } from '@/net/useNearbyRoom';
import { colors } from '@/theme/colors';
import { useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

export default function XadrezOnlineScreen() {
	// O host guarda a partida inteira; o convidado só espelha o tabuleiro.
	const [game, setGame] = useState<GameState>(createMatchState);
	const [remoteState, setRemoteState] = useState<GameState>(createMatchState);
	const [selected, setSelected] = useState<Pos | null>(null);
	const [promotion, setPromotion] = useState<Move[] | null>(null);
	const [notice, setNotice] = useState<string | null>(null);

	const gameRef = useRef(game);

	const room = useNearbyRoom({
		roomName: ROOM_SERVICE,
		onMessage: (text) => handleMessage(text),
		onConnected: (_peer, seat) => {
			setNotice(null);
			setSelected(null);
			setPromotion(null);
			if (seat === 'HOST') publish(createMatchState());
		},
		onDisconnected: () => setNotice('O oponente saiu da partida.'),
	});

	const isHost = room.seat === 'HOST';
	const view = isHost ? game : remoteState;
	const myColor = colorForSeat(room.seat);
	const opponentName = room.peer?.name ?? 'Oponente';
	const myTurn = view.turn === myColor && !isGameOver(view);

	const legalTargets = useMemo(() => {
		const targets = new Map<string, Move[]>();
		if (!selected || !myTurn) return targets;

		for (const move of getLegalMoves(view, selected)) {
			const key = `${move.to.r}:${move.to.c}`;
			targets.set(key, [...(targets.get(key) ?? []), move]);
		}

		return targets;
	}, [view, selected, myTurn]);

	function publish(next: GameState) {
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
			case 'MOVE': {
				const next = applyRemoteMove(gameRef.current, 'GUEST', message.move);
				if (next) publish(next);
				break;
			}
			case 'RESTART':
				publish(createMatchState());
				break;
			default:
				break;
		}
	}

	function playMove(move: Move) {
		setSelected(null);
		setPromotion(null);
		if (isHost) {
			const next = applyRemoteMove(gameRef.current, 'HOST', move);
			if (next) publish(next);
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'MOVE', move }));
	}

	function handleSquarePress(r: number, c: number) {
		if (promotion || !myTurn) return;

		const options = legalTargets.get(`${r}:${c}`);
		if (selected && options && options.length > 0) {
			if (options.length > 1) {
				setPromotion(options);
				return;
			}
			playMove(options[0]);
			return;
		}

		const piece = view.board[r][c];
		if (piece && piece.color === myColor) {
			setSelected({ r, c });
			return;
		}

		setSelected(null);
	}

	function requestRestart() {
		setSelected(null);
		setPromotion(null);
		if (isHost) {
			publish(createMatchState());
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'RESTART' }));
	}

	const statusText = (() => {
		if (view.status === 'checkmate') {
			return view.winner === myColor
				? `Xeque-mate! ${opponentName} perdeu o rei.`
				: `Xeque-mate! ${opponentName} venceu.`;
		}
		if (view.status === 'stalemate') return 'Afogamento: empate 🤝';
		if (view.status === 'draw') {
			if (view.drawReason === 'material') return 'Empate por material insuficiente';
			if (view.drawReason === 'fifty-moves') return 'Empate pela regra dos 50 lances';
			return 'Empate por repetição de posição';
		}
		if (view.status === 'check') return 'Xeque! Proteja o rei.';
		return myTurn ? 'Toque numa peça para ver os lances.' : `${opponentName} está pensando…`;
	})();

	const advantage = materialScore(view.board, myColor) - materialScore(view.board, myColor === 'w' ? 'b' : 'w');
	const advantageLabel =
		advantage === 0
			? 'material igual'
			: advantage > 0
				? `você +${(advantage / 100).toFixed(1)}`
				: `${opponentName} +${(Math.abs(advantage) / 100).toFixed(1)}`;

	const movePairs = (() => {
		const labels = view.moveHistory.map((move) => {
			const suffix = move.promotion ? `=${move.promotion.toUpperCase()}` : '';
			return `${squareName(move.from)}${squareName(move.to)}${suffix}`;
		});

		const pairs: string[] = [];
		for (let i = 0; i < labels.length; i += 2) {
			pairs.push(`${i / 2 + 1}. ${labels[i]}${labels[i + 1] ? ` ${labels[i + 1]}` : ''}`);
		}

		return pairs.slice(-6);
	})();

	const checkedSquare = (() => {
		if (view.status !== 'check' && view.status !== 'checkmate') return null;
		for (let r = 0; r < 8; r++) {
			for (let c = 0; c < 8; c++) {
				const piece = view.board[r][c];
				if (piece && piece.type === 'k' && piece.color === view.turn) return `${r}:${c}`;
			}
		}
		return null;
	})();

	const finished = isGameOver(view);
	const outcome = view.status === 'checkmate' ? (view.winner === myColor ? 'win' : 'loss') : 'draw';

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-md self-center px-4 pt-4 pb-8">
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
						<Text className="text-slate-100 text-2xl font-extrabold text-center mt-3">Xadrez</Text>

						<TurnBanner
							className="mt-3"
							color={myTurn ? colors.pastelLilac : colors.pastelLavender}
							icon={myColor === 'w' ? '♔' : '♚'}
							label={
								finished
									? 'Fim da partida'
									: myTurn
										? 'Sua vez'
										: `${opponentName} joga`
							}
							hint={statusText}
							meta={advantageLabel}
							kicker={
								view.status === 'check'
									? 'XEQUE'
									: finished
										? 'FIM DE JOGO'
										: undefined
							}
							muted={!myTurn}
						/>

						<View className="mt-3">
							<ChessBoard
								board={view.board}
								selected={selected}
								targets={new Set(legalTargets.keys())}
								lastMove={view.lastMove}
								checkedSquare={checkedSquare}
								flipped={myColor === 'b'}
								onPressSquare={handleSquarePress}
							>
								{promotion && (
									<View className="absolute inset-0 bg-space-deep/85 items-center justify-center">
										<Text className="text-slate-100 font-bold text-sm mb-3">Promover peão em:</Text>
										<View className="flex-row gap-3">
											{promotion.map((move) => (
												<Pressable
													key={move.promotion}
													onPress={() => playMove(move)}
													className="w-14 h-14 rounded-xl bg-space-surface border border-pastel-lavender items-center justify-center active:opacity-70"
												>
													<Text style={pieceTextStyle(myColor)} className="text-[30px] leading-[34px]">
														{GLYPHS[move.promotion ?? 'q']}
													</Text>
												</Pressable>
											))}
										</View>
									</View>
								)}
							</ChessBoard>
						</View>

						<View className="mt-3 bg-space-surface border border-space-border rounded-2xl px-3 py-2">
							<View className="flex-row items-center justify-between mb-1">
								<Text className="text-slate-400 font-bold text-[10px] tracking-wider">ÚLTIMOS LANCES</Text>
								<Text className="text-slate-500 font-semibold text-[10px]">
									{view.moveHistory.length} no total
								</Text>
							</View>
							<Text className="text-slate-200 font-semibold text-[11px] leading-[16px]">
								{movePairs.length > 0 ? movePairs.join('   ') : 'A partida ainda não começou'}
							</Text>
						</View>

						<Pressable
							onPress={requestRestart}
							className="bg-pastel-lavender py-3.5 rounded-2xl items-center mt-3 active:opacity-85"
						>
							<Text className="text-space-deep font-extrabold text-sm">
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
					outcome={outcome}
					title={
						view.status !== 'checkmate'
							? 'Empate'
							: view.winner === myColor
								? 'Você venceu!'
								: `${opponentName} venceu`
					}
					subtitle={view.status === 'checkmate' ? 'Xeque-mate' : statusText}
					detail={`${view.moveHistory.length} lances jogados`}
					onPrimary={requestRestart}
				/>
			</View>
		</ScreenContainer>
	);
}
