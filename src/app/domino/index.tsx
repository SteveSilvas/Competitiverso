import {
	canPlayTile,
	createInitialDominoState,
	DominoState,
	DominoTile,
	drawFromBoneyard,
	getBotAction,
	hasAnyValidMove,
	passTurn,
	playTile,
} from '@/engines/domino/dominoEngine';
import { router } from 'expo-router';
import { ComponentRef, useEffect, useRef, useState } from 'react';
import {
	Pressable,
	ScrollView,
	Text,
	View,
} from 'react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { colors } from '@/theme/colors';

// Componente visual de uma pedra de dominó na mesa
function BoardTileView({ tile }: { tile: DominoTile }) {
	const isDouble = tile.left === tile.right;

	if (isDouble) {
		// Dobre fica na vertical
		return (
			<View className="w-10 h-20 bg-slate-100 rounded-lg border-2 border-pastel-lavender items-center justify-between py-1.5 mx-1">
				<Text className="text-space-deep font-black text-base">{tile.left}</Text>
				<View className="w-6 h-0.5 bg-slate-400" />
				<Text className="text-space-deep font-black text-base">{tile.right}</Text>
			</View>
		);
	}

	// Pedra normal fica na horizontal
	return (
		<View className="w-20 h-10 bg-slate-100 rounded-lg border-2 border-space-border flex-row items-center justify-between px-2.5 mx-1">
			<Text className="text-space-deep font-black text-base">{tile.left}</Text>
			<View className="w-0.5 h-6 bg-slate-400" />
			<Text className="text-space-deep font-black text-base">{tile.right}</Text>
		</View>
	);
}

export default function DominoScreen() {
	const [game, setGame] = useState<DominoState>(createInitialDominoState);
	const [selectedTile, setSelectedTile] = useState<DominoTile | null>(null);
	const boardScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

	// Turno automático do Bot
	useEffect(() => {
		if (game.winner || game.turn !== 'BOT') return;

		const timer = setTimeout(() => {
			const action = getBotAction(game);
			if (action.type === 'PLAY') {
				setGame((prev) => playTile(prev, 'BOT', action.tileId, action.side));
			} else if (action.type === 'DRAW') {
				setGame((prev) => drawFromBoneyard(prev, 'BOT'));
			} else {
				setGame((prev) => passTurn(prev, 'BOT'));
			}
		}, 650);

		return () => clearTimeout(timer);
	}, [game]);

	const playerCanPlay = hasAnyValidMove(game.playerHand, game.leftEnd, game.rightEnd);

	const handleTilePress = (tile: DominoTile) => {
		if (game.winner || game.turn !== 'PLAYER') return;

		const { canLeft, canRight } = canPlayTile(tile, game.leftEnd, game.rightEnd);
		if (!canLeft && !canRight) return;

		// Se a mesa está vazia ou só encaixa em um dos lados, joga direto
		if (game.board.length === 0 || (canLeft && !canRight)) {
			setSelectedTile(null);
			setGame((prev) => playTile(prev, 'PLAYER', tile.id, 'LEFT'));
			return;
		}

		if (canRight && !canLeft) {
			setSelectedTile(null);
			setGame((prev) => playTile(prev, 'PLAYER', tile.id, 'RIGHT'));
			return;
		}

		// Se encaixa nas duas pontas com valores diferentes, abre escolha de lado
		if (game.leftEnd === game.rightEnd) {
			setSelectedTile(null);
			setGame((prev) => playTile(prev, 'PLAYER', tile.id, 'RIGHT'));
		} else {
			setSelectedTile(tile);
		}
	};

	const handleChooseSide = (side: 'LEFT' | 'RIGHT') => {
		if (!selectedTile) return;
		setGame((prev) => playTile(prev, 'PLAYER', selectedTile.id, side));
		setSelectedTile(null);
	};

	const handleReset = () => {
		setSelectedTile(null);
		setGame(createInitialDominoState());
	};

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-3xl self-center px-4 pt-4 pb-6 justify-between">
				{/* Cabeçalho */}
				<View className="flex-row items-center justify-between">
					<Pressable
						onPress={() => router.back()}
						className="bg-space-surface border border-space-border px-4 py-2 rounded-xl active:opacity-75"
					>
						<Text className="text-slate-200 font-semibold text-sm">← Voltar</Text>
					</Pressable>

					<View className="flex-row items-center gap-2">
						<View className="bg-space-surface border border-space-border px-3 py-1.5 rounded-xl">
							<Text className="text-pastel-sky font-bold text-xs">
								Monte: {game.boneyard.length}
							</Text>
						</View>
						<View className="bg-space-surface border border-pastel-coral/40 px-3 py-1.5 rounded-xl">
							<Text className="text-pastel-coral font-bold text-xs">
								🤖 Bot: {game.botHand.length} pedras
							</Text>
						</View>
					</View>
				</View>

				{/* Jogador da vez */}
				<TurnBanner
					className="mt-3"
					color={game.turn === 'PLAYER' ? colors.pastelPeach : colors.pastelMint}
					icon={game.turn === 'PLAYER' ? '🁣' : '🤖'}
					label={game.winner ? 'Fim de jogo' : game.turn === 'PLAYER' ? 'Sua vez' : 'Bot jogando'}
					hint={game.winner ? game.winReason : game.lastAction}
					kicker={game.winner ? 'FIM DE JOGO' : undefined}
					muted={Boolean(game.winner) || game.turn === 'BOT'}
				/>

				{/* Mesa de Dominó */}
				<View className="flex-1 my-2 bg-space-surface/80 border-2 border-space-border rounded-3xl p-4 justify-between">
					{/* Indicador das pontas abertas */}
					<View className="flex-row justify-between items-center">
						<View className="bg-space-bg px-3 py-1 rounded-lg border border-space-border">
							<Text className="text-slate-400 text-xs font-semibold">
								Ponta Esq: <Text className="text-pastel-mint font-black">{game.leftEnd ?? '-'}</Text>
							</Text>
						</View>
						<Text className="text-slate-500 text-xs font-bold tracking-widest">
							MESA ({game.board.length}/28)
						</Text>
						<View className="bg-space-bg px-3 py-1 rounded-lg border border-space-border">
							<Text className="text-slate-400 text-xs font-semibold">
								Ponta Dir: <Text className="text-pastel-mint font-black">{game.rightEnd ?? '-'}</Text>
							</Text>
						</View>
					</View>

					{/* Cadeia de peças jogadas */}
					<ScrollView
						ref={boardScrollRef}
						horizontal
						showsHorizontalScrollIndicator={false}
						contentContainerStyle={{
							alignItems: 'center',
							justifyContent: 'center',
							flexGrow: 1,
							paddingHorizontal: 16,
						}}
						onContentSizeChange={() =>
							boardScrollRef.current?.scrollToEnd({ animated: true })
						}
					>
						{game.board.length === 0 ? (
							<Text className="text-slate-500 text-sm font-medium">
								Toque em uma pedra abaixo para iniciar
							</Text>
						) : (
							game.board.map((tile) => <BoardTileView key={tile.id} tile={tile} />)
						)}
					</ScrollView>

					{/* Seletor de lado quando a peça encaixa nas duas pontas */}
					{selectedTile && !game.winner && (
						<View className="bg-space-bg border border-pastel-lavender rounded-2xl p-3 flex-row items-center justify-between">
							<Text className="text-slate-200 text-xs font-bold">
								Encaixar [{selectedTile.left}|{selectedTile.right}] em qual ponta?
							</Text>
							<View className="flex-row gap-2">
								<Pressable
									onPress={() => handleChooseSide('LEFT')}
									className="bg-pastel-mint px-3 py-1.5 rounded-lg"
								>
									<Text className="text-space-deep font-extrabold text-xs">
										← Esq ({game.leftEnd})
									</Text>
								</Pressable>
								<Pressable
									onPress={() => handleChooseSide('RIGHT')}
									className="bg-pastel-sky px-3 py-1.5 rounded-lg"
								>
									<Text className="text-space-deep font-extrabold text-xs">
										Dir ({game.rightEnd}) →
									</Text>
								</Pressable>
							</View>
						</View>
					)}
				</View>

				{/* Controles e Mão do Jogador */}
				<View>
					{/* Botões de Comprar / Passar / Nova Partida */}
					<View className="flex-row justify-between items-center mb-3">
						<Text className="text-slate-300 font-bold text-sm">
							Suas Pedras ({game.playerHand.length})
						</Text>

						{game.winner ? (
							<Pressable
								onPress={handleReset}
								className="bg-pastel-lavender px-5 py-2 rounded-xl active:opacity-80"
							>
								<Text className="text-space-deep font-extrabold text-xs">
									Jogar Novamente
								</Text>
							</Pressable>
						) : (
							game.turn === 'PLAYER' &&
							!playerCanPlay && (
								<Pressable
									onPress={() =>
										setGame((prev) =>
											prev.boneyard.length > 0
												? drawFromBoneyard(prev, 'PLAYER')
												: passTurn(prev, 'PLAYER')
										)
									}
									className="bg-pastel-coral px-4 py-2 rounded-xl active:opacity-80"
								>
									<Text className="text-space-deep font-extrabold text-xs">
										{game.boneyard.length > 0
											? `Comprar do Monte (${game.boneyard.length})`
											: 'Passar a Vez'}
									</Text>
								</Pressable>
							)
						)}
					</View>

					{/* Pedras na mão do jogador */}
					<ScrollView
						horizontal
						showsHorizontalScrollIndicator={false}
						contentContainerStyle={{ gap: 10, paddingVertical: 4 }}
					>
						{game.playerHand.map((tile) => {
							const { canLeft, canRight } = canPlayTile(
								tile,
								game.leftEnd,
								game.rightEnd
							);
							const isPlayable =
								!game.winner && game.turn === 'PLAYER' && (canLeft || canRight);
							const isSelected = selectedTile?.id === tile.id;

							return (
								<Pressable
									key={tile.id}
									onPress={() => handleTilePress(tile)}
									disabled={!isPlayable}
									className={`w-14 h-28 rounded-xl border-2 items-center justify-between py-2.5 ${isSelected
											? 'bg-pastel-lavender border-white -translate-y-2'
											: isPlayable
												? 'bg-slate-100 border-pastel-mint'
												: 'bg-slate-300/40 border-space-border opacity-50'
										}`}
								>
									<Text className="text-space-deep font-black text-xl">
										{tile.left}
									</Text>
									<View className="w-9 h-0.5 bg-slate-400" />
									<Text className="text-space-deep font-black text-xl">
										{tile.right}
									</Text>
								</Pressable>
							);
						})}
					</ScrollView>
				</View>

				<VictoryModal
					visible={Boolean(game.winner)}
					outcome={game.winner === 'DRAW' ? 'draw' : game.winner === 'PLAYER' ? 'win' : 'loss'}
					title={
						game.winner === 'DRAW'
							? 'Empate'
							: game.winner === 'PLAYER'
								? 'Você venceu!'
								: 'O bot venceu'
					}
					subtitle={game.winner === 'DRAW' ? 'Mesa fechada' : 'Alguém bateu primeiro'}
					detail={game.winReason}
					onPrimary={handleReset}
				/>
			</View>
		</ScreenContainer>
	);
}