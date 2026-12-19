import { BluetoothHeader } from '@/components/BluetoothHeader';
import { NearbyLobby } from '@/components/NearbyLobby';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VelhaBoard } from '@/components/VelhaBoard';
import { VictoryModal } from '@/components/VictoryModal';
import {
	PlayerSymbol,
	VelhaState,
	createInitialVelhaState,
} from '@/engines/velha/velhaEngine';
import { useViewportSize } from '@/hooks/useViewportSize';
import {
	PROTOCOL_VERSION,
	ROOM_SERVICE,
	VelhaScore,
	addResult,
	applyRemoteMove,
	createScore,
	decodeMessage,
	encodeMessage,
		symbolForSeat,
} from '@/net/velhaProtocol';
import { useNearbyRoom } from '@/net/useNearbyRoom';
import { colors } from '@/theme/colors';
import { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

export default function VelhaOnlineScreen() {
	const { width, height } = useViewportSize();

	const [game, setGame] = useState<VelhaState>(createInitialVelhaState);
	const [score, setScore] = useState<VelhaScore>(createScore);
	const [notice, setNotice] = useState<string | null>(null);

	const gameRef = useRef(game);
	const scoreRef = useRef(score);

	const room = useNearbyRoom({
		roomName: ROOM_SERVICE,
		onMessage: (text) => handleMessage(text),
		onConnected: (_peer, seat) => {
			setNotice(null);
			// Conexão nova começa rodada nova; o host manda o estado inicial.
			if (seat === 'HOST') resetBoard(false);
		},
		onDisconnected: () => setNotice('O oponente saiu da partida.'),
	});

	const mySymbol = symbolForSeat(room.seat);
	const isHost = room.seat === 'HOST';
	const myTurn = game.currentPlayer === mySymbol && !game.winner;

	function commit(next: VelhaState, nextScore: VelhaScore) {
		gameRef.current = next;
		scoreRef.current = nextScore;
		setGame(next);
		setScore(nextScore);
	}

	function broadcast(next: VelhaState, nextScore: VelhaScore) {
		commit(next, nextScore);
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'STATE', state: next, score: nextScore }));
	}

	/** Reinicia o tabuleiro; `keepScore` falso zera o placar (partida nova entre outros jogadores). */
	function resetBoard(keepScore: boolean) {
		const nextScore = keepScore ? scoreRef.current : createScore();
		broadcast(createInitialVelhaState(), nextScore);
	}

	function finish(next: VelhaState) {
		const previous = gameRef.current;
		const nextScore = !previous.winner && next.winner ? addResult(scoreRef.current, next.winner) : scoreRef.current;
		broadcast(next, nextScore);
	}

	function handleMessage(text: string) {
		const message = decodeMessage(text);
		if (!message) return;

		if (isHost) {
			if (message.t === 'MOVE') {
				const next = applyRemoteMove(gameRef.current, symbolForSeat('GUEST'), message.index);
				if (next) finish(next);
				return;
			}
			if (message.t === 'RESTART') resetBoard(true);
			return;
		}

		if (message.t === 'STATE') commit(message.state, message.score);
	}

	function handleCellPress(index: number) {
		if (!myTurn) return;

		if (isHost) {
			const next = applyRemoteMove(gameRef.current, mySymbol, index);
			if (next) finish(next);
			return;
		}
		// O convidado não mexe no estado: pede a jogada e espera o estado do host.
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'MOVE', index }));
	}

	function requestRestart() {
		if (isHost) {
			resetBoard(true);
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'RESTART' }));
	}

	const label = (symbol: PlayerSymbol) =>
		symbol === mySymbol ? `Você (${symbol})` : `Oponente (${symbol})`;

	const boardSize = Math.max(0, Math.min(width - 48, height * 0.44, 400));

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-md self-center px-4 pt-3 pb-5 justify-between">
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
						<View className="items-center w-full mt-2">
							<Text className="text-slate-100 text-xl font-extrabold">Jogo da Velha</Text>

							<View className="flex-row w-full gap-3 mt-3">
								<ScoreBox label={label('X')} value={score.X} accent="text-pastel-coral" />
								<ScoreBox label="Empates" value={score.draws} accent="text-slate-100" />
								<ScoreBox label={label('O')} value={score.O} accent="text-pastel-mint" />
							</View>
						</View>

						<TurnBanner
							className="mt-3"
							color={game.currentPlayer === 'X' ? colors.pastelCoral : colors.pastelMint}
							icon={game.winner ? '★' : game.currentPlayer}
							label={
								game.winner
									? 'Fim de jogo'
									: myTurn
										? 'Sua vez'
										: `${room.peer?.name ?? 'Oponente'} joga`
							}
							hint={
								game.winner
									? 'Toque em Jogar Novamente para outra rodada.'
									: myTurn
										? 'Toque numa célula vazia para marcar.'
										: 'Aguardando a jogada do outro celular.'
							}
							kicker={game.winner ? 'RODADA ENCERRADA' : undefined}
							muted={Boolean(game.winner) || !myTurn}
						/>

						<VelhaBoard
							board={game.board}
							winningLine={game.winningLine}
							interactive={myTurn}
							size={boardSize}
							onCellPress={handleCellPress}
						/>

						<View className="w-full items-center gap-2">
							<Pressable
								onPress={requestRestart}
								className="w-full bg-pastel-lavender py-4 rounded-2xl items-center active:opacity-85"
							>
								<Text className="text-space-deep font-extrabold text-base">
									{game.winner ? 'Jogar Novamente' : 'Reiniciar Tabuleiro'}
								</Text>
							</Pressable>

							<Text className="text-slate-400 text-xs text-center">
								{room.peer ? `Conectado com ${room.peer.name}` : 'Conectando…'}
								{myTurn ? ' • sua vez' : ' • aguardando o oponente'}
							</Text>
						</View>
					</View>
				)}

				<VictoryModal
					visible={Boolean(game.winner)}
					outcome={
						game.winner === 'DRAW' ? 'draw' : game.winner === mySymbol ? 'win' : 'loss'
					}
					accentColor={
game.winner === 'DRAW' ? undefined : game.winner === 'X' ? colors.pastelCoral : colors.pastelMint
}
					kicker="FIM DE JOGO"
					title={
						game.winner === 'DRAW'
							? 'Empate'
							: game.winner === mySymbol
								? 'Você venceu!'
								: 'O oponente venceu'
					}
					subtitle={`Placar ${score.X} × ${score.O} · ${score.draws} empate(s)`}
					detail={game.winner === 'DRAW' ? 'Ninguém completou uma linha.' : 'Três em linha!'}
					onPrimary={requestRestart}
				/>
			</View>
		</ScreenContainer>
	);
}

function ScoreBox({ label, value, accent }: { label: string; value: number; accent: string }) {
	return (
		<View className="flex-1 bg-space-surface border border-space-border rounded-2xl p-2.5 items-center">
			<Text className="text-slate-400 font-extrabold text-[10px]" numberOfLines={1}>
				{label.toUpperCase()}
			</Text>
			<Text className={`${accent} text-xl font-black mt-0.5`}>{value}</Text>
		</View>
	);
}
