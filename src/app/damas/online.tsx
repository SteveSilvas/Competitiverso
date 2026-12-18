import { BackButton } from '@/components/BackButton';
import { CheckersBoard } from '@/components/CheckersBoard';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import {
	CheckersMove,
	CheckersPlayer,
	CheckersState,
	Position,
	applyCheckersMove,
	createInitialCheckersState,
	getValidMoves,
} from '@/engines/damas/damasEngine';
import { useViewportSize } from '@/hooks/useViewportSize';
import {
	PROTOCOL_VERSION,
	ROOM_SERVICE,
	applyRemoteMove,
	decodeMessage,
	encodeMessage,
	sideForSeat,
} from '@/net/damasProtocol';
import { useNearbyRoom } from '@/net/useNearbyRoom';
import { colors } from '@/theme/colors';
import { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

export default function DamasOnlineScreen() {
	const { width, height } = useViewportSize();

	const [game, setGame] = useState<CheckersState>(createInitialCheckersState);
	const [selectedPos, setSelectedPos] = useState<Position | null>(null);
	const [notice, setNotice] = useState<string | null>(null);

	const gameRef = useRef(game);
	const commit = (next: CheckersState) => {
		gameRef.current = next;
		setGame(next);
		setSelectedPos(null);
	};

	const room = useNearbyRoom({
		roomName: ROOM_SERVICE,
		onMessage: (text) => handleMessage(text),
		onConnected: (_peer, seat) => {
			setNotice(null);
			// Cada conexão nova começa uma partida nova, e o host manda o estado inicial.
			if (seat === 'HOST') startNewMatch();
		},
		onDisconnected: () => {
			setSelectedPos(null);
			setNotice('O oponente saiu da partida.');
		},
	});

	function startNewMatch() {
		const fresh = createInitialCheckersState();
		commit(fresh);
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'STATE', state: fresh }));
	}

	const mySide = sideForSeat(room.seat);
	const validMoves = getValidMoves(game);
	const hasMandatoryCapture = validMoves.some((move) => Boolean(move.captured));
	const activePos = selectedPos ?? game.mustContinueFrom;
	const isHost = room.seat === 'HOST';

	function broadcast(state: CheckersState) {
		commit(state);
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'STATE', state }));
	}

	function handleMessage(text: string) {
		const message = decodeMessage(text);
		if (!message) return;

		if (isHost) {
			if (message.t === 'MOVE') {
				const next = applyRemoteMove(gameRef.current, sideForSeat('GUEST'), message.move);
				if (next) broadcast(next);
				return;
			}
			if (message.t === 'RESTART') {
				broadcast(createInitialCheckersState());
			}
			return;
		}

		if (message.t === 'STATE') {
			commit(message.state);
			return;
		}
		if (message.t === 'RESTART') commit(createInitialCheckersState());
	}

	function playMove(move: CheckersMove) {
		if (isHost) {
			broadcast(applyCheckersMove(gameRef.current, move));
			return;
		}
		// O convidado não mexe no estado: pede a jogada e espera o estado do host.
		setSelectedPos(null);
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'MOVE', move }));
	}

	function handleCellPress(row: number, col: number) {
		if (game.winner || game.turn !== mySide) return;

		if (activePos) {
			const chosenMove = validMoves.find(
				(move) =>
					move.from.row === activePos.row &&
					move.from.col === activePos.col &&
					move.to.row === row &&
					move.to.col === col
			);
			if (chosenMove) {
				playMove(chosenMove);
				return;
			}
		}

		if (game.mustContinueFrom) return;

		const piece = game.board[row][col];
		if (piece && piece.player === game.turn && validMoves.some((move) => move.from.row === row && move.from.col === col)) {
			setSelectedPos({ row, col });
			return;
		}
		setSelectedPos(null);
	}

	function requestRestart() {
		if (isHost) {
			broadcast(createInitialCheckersState());
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'RESTART' }));
	}

	const pieceCount = (side: CheckersPlayer) =>
		game.board.reduce(
			(total, row) => total + row.filter((cell) => cell?.player === side).length,
			0
		);

	const boardSize = Math.max(0, Math.min(width - 24, height * 0.5, 460));
	const myTurn = game.turn === mySide && !game.winner;

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-2xl self-center px-3 pt-3 pb-5 justify-between items-center">
				<View className="w-full flex-row items-center justify-between">
					<BackButton />
					<View className="flex-row items-center gap-2">
						<View className="bg-space-surface border border-pastel-lavender/40 px-3 py-2 rounded-xl">
							<Text className="text-pastel-lavender font-bold text-xs">📶 Bluetooth</Text>
						</View>
						{room.phase === 'CONNECTED' && (
							<Pressable
								onPress={room.leave}
								className="bg-space-surface border border-space-border px-3 py-2 rounded-xl active:opacity-75"
							>
								<Text className="text-slate-300 font-bold text-xs">Sair</Text>
							</Pressable>
						)}
					</View>
				</View>

				{room.phase !== 'CONNECTED' ? (
					<Lobby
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
						<View className="w-full flex-row gap-3 my-1">
							<ScoreCard
								label={isHost ? 'Você (Coral)' : 'Oponente (Coral)'}
								count={pieceCount('CORAL')}
								active={game.turn === 'CORAL' && !game.winner}
								dotClass="bg-pastel-coral"
								textClass="text-pastel-coral"
							/>
							<ScoreCard
								label={isHost ? 'Oponente (Menta)' : 'Você (Menta)'}
								count={pieceCount('MINT')}
								active={game.turn === 'MINT' && !game.winner}
								dotClass="bg-pastel-mint"
								textClass="text-pastel-mint"
							/>
						</View>

						<TurnBanner
							color={game.turn === 'CORAL' ? colors.pastelCoral : colors.pastelMint}
							label={
								game.winner
									? 'Fim de jogo'
									: myTurn
										? 'Sua vez'
										: `${room.peer?.name ?? 'Oponente'} joga`
							}
							hint={
								hasMandatoryCapture && !game.winner
									? `⚡ Captura obrigatória! ${game.lastAction}`
									: game.lastAction
							}
							kicker={game.winner ? 'FIM DE JOGO' : undefined}
							muted={Boolean(game.winner) || !myTurn}
						/>

						<CheckersBoard
							board={game.board}
							turn={game.turn}
							winner={game.winner}
							activePos={activePos}
							validMoves={validMoves}
							interactive={myTurn}
							size={boardSize}
							onCellPress={handleCellPress}
						/>

						<View className="w-full items-center">
							{game.winner ? (
								<Pressable
									onPress={requestRestart}
									className="w-full bg-pastel-lavender py-3.5 rounded-2xl items-center active:opacity-85"
								>
									<Text className="text-space-deep font-extrabold text-sm">Jogar Novamente</Text>
								</Pressable>
							) : (
								<Text className="text-slate-400 text-xs text-center">
									{room.peer ? `Conectado com ${room.peer.name}` : 'Conectando…'}
									{myTurn ? ' • sua vez' : ' • aguardando o oponente'}
								</Text>
							)}
						</View>
					</View>
				)}

				<VictoryModal
					visible={Boolean(game.winner)}
					outcome={
						game.winner === 'DRAW' ? 'draw' : game.winner === mySide ? 'win' : 'loss'
					}
					accentColor={game.winner === 'CORAL' ? colors.pastelCoral : colors.pastelMint}
					kicker="FIM DE JOGO"
					title={
						game.winner === 'DRAW'
							? 'Empate'
							: game.winner === mySide
								? 'Você venceu!'
								: 'O oponente venceu'
					}
					subtitle={`Peças restantes: ${pieceCount('CORAL')} × ${pieceCount('MINT')}`}
					detail={game.lastAction}
					onPrimary={requestRestart}
				/>
			</View>
		</ScreenContainer>
	);
}

interface ScoreCardProps {
	label: string;
	count: number;
	active: boolean;
	dotClass: string;
	textClass: string;
}

function ScoreCard({ label, count, active, dotClass, textClass }: ScoreCardProps) {
	return (
		<View
			className={`flex-1 bg-space-surface rounded-2xl p-2.5 flex-row items-center justify-between border ${
				active ? 'border-pastel-lavender' : 'border-space-border'
			}`}
		>
			<View className="flex-row items-center gap-2 flex-1">
				<View className={`w-4 h-4 rounded-full ${dotClass}`} />
				<Text className="text-slate-100 font-bold text-xs flex-1" numberOfLines={1}>
					{label}
				</Text>
			</View>
			<Text className={`${textClass} font-black text-base`}>{count}</Text>
		</View>
	);
}

interface LobbyProps {
	phase: ReturnType<typeof useNearbyRoom>['phase'];
	peers: ReturnType<typeof useNearbyRoom>['peers'];
	error: string | null;
	supported: boolean;
	onHost: () => void;
	onJoin: () => void;
	onConnect: (peer: { peerId: string; name: string }) => void;
	onCancel: () => void;
}

function Lobby({ phase, peers, error, supported, onHost, onJoin, onConnect, onCancel }: LobbyProps) {
	if (!supported) {
		return (
			<View className="flex-1 w-full items-center justify-center gap-3 px-4">
				<Text className="text-4xl">📶</Text>
				<Text className="text-slate-100 font-extrabold text-base text-center">
					Partida por Bluetooth só no app Android
				</Text>
				<Text className="text-slate-400 text-xs text-center leading-5">
					Aqui no navegador o jogo roda normal contra o bot ou em 2 jogadores no mesmo
					celular. Para jogar cada um no seu aparelho, abra o app instalado.
				</Text>
			</View>
		);
	}

	if (phase === 'HOSTING') {
		return (
			<View className="flex-1 w-full items-center justify-center gap-3 px-4">
				<Text className="text-4xl">📡</Text>
				<Text className="text-slate-100 font-extrabold text-base text-center">Sala aberta</Text>
				<Text className="text-slate-400 text-xs text-center leading-5">
					No outro celular, toque em “Entrar em uma sala”. Mantenha as duas telas abertas e
					os aparelhos perto um do outro.
				</Text>
				<CancelButton onPress={onCancel} />
			</View>
		);
	}

	if (phase === 'SEARCHING' || phase === 'CONNECTING') {
		const searching = phase === 'SEARCHING';
		return (
			<View className="flex-1 w-full items-center justify-start gap-3 pt-8 px-2">
				<Text className="text-4xl">{searching ? '🔎' : '🔗'}</Text>
				<Text className="text-slate-100 font-extrabold text-base text-center">
					{searching ? 'Procurando celulares…' : 'Conectando…'}
				</Text>
				<Text className="text-slate-400 text-xs text-center leading-5 px-2">
					{searching
						? 'Peça para o outro jogador criar a sala. Os aparelhos precisam estar a poucos metros.'
						: 'Aceitando a conexão com o outro celular.'}
				</Text>

				{searching && peers.length > 0 && (
					<View className="w-full gap-2 mt-2">
						{peers.map((peer) => (
							<Pressable
								key={peer.peerId}
								onPress={() => onConnect(peer)}
								className="w-full bg-space-surface border border-pastel-lavender/40 rounded-2xl px-4 py-3 flex-row items-center justify-between active:opacity-75"
							>
								<Text className="text-slate-100 font-bold text-sm flex-1" numberOfLines={1}>
									{peer.name}
								</Text>
								<Text className="text-pastel-lavender font-bold text-xs">Conectar</Text>
							</Pressable>
						))}
					</View>
				)}

				{error && <Text className="text-pastel-rose text-xs text-center px-2">{error}</Text>}
				<CancelButton onPress={onCancel} />
			</View>
		);
	}

	if (phase === 'ERROR') {
		return (
			<View className="flex-1 w-full items-center justify-center gap-3 px-4">
				<Text className="text-4xl">⚠️</Text>
				<Text className="text-slate-100 font-extrabold text-base text-center">
					Não foi possível abrir a conexão
				</Text>
				<Text className="text-pastel-rose text-xs text-center leading-5">
					{error ?? 'Verifique se o Bluetooth está ligado e se as permissões foram concedidas.'}
				</Text>
				<CancelButton label="Tentar de novo" onPress={onCancel} />
			</View>
		);
	}

	return (
		<View className="flex-1 w-full items-center justify-center gap-3 px-2">
			<Text className="text-4xl">👥</Text>
			<Text className="text-slate-100 font-extrabold text-base text-center">
				Um celular por jogador
			</Text>
			<Text className="text-slate-400 text-xs text-center leading-5 px-2">
				A conexão é direta entre os aparelhos, sem internet. Cada um vê o tabuleiro na própria
				tela e só pode mexer na sua vez.
			</Text>

			<Pressable
				onPress={onHost}
				className="w-full bg-pastel-lavender py-3.5 rounded-2xl items-center active:opacity-85 mt-2"
			>
				<Text className="text-space-deep font-extrabold text-sm">Criar sala</Text>
			</Pressable>

			<Pressable
				onPress={onJoin}
				className="w-full bg-space-surface border border-pastel-lavender/40 py-3.5 rounded-2xl items-center active:opacity-75"
			>
				<Text className="text-pastel-lavender font-bold text-sm">Entrar em uma sala</Text>
			</Pressable>

			{error && <Text className="text-pastel-rose text-xs text-center px-2">{error}</Text>}
		</View>
	);
}

function CancelButton({ label = 'Cancelar', onPress }: { label?: string; onPress: () => void }) {
	return (
		<Pressable
			onPress={onPress}
			className="bg-space-surface border border-space-border px-4 py-2.5 rounded-xl active:opacity-75 mt-1"
		>
			<Text className="text-slate-300 font-bold text-xs">{label}</Text>
		</Pressable>
	);
}
