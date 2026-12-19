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
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { BackButton } from '@/components/BackButton';
import { DominoHand } from '@/components/DominoHand';
import { DominoTable } from '@/components/DominoTable';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { colors } from '@/theme/colors';

export default function DominoScreen() {
	const [game, setGame] = useState<DominoState>(createInitialDominoState);
	const [selectedTile, setSelectedTile] = useState<DominoTile | null>(null);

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
					<BackButton />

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
						<Pressable
							onPress={() => router.push('/domino/online')}
							className="bg-space-surface border border-pastel-lavender/40 px-3 py-1.5 rounded-xl active:opacity-75"
						>
							<Text className="text-pastel-lavender font-bold text-xs">📶 Online</Text>
						</Pressable>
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
				<DominoTable
					board={game.board}
					leftEnd={game.leftEnd}
					rightEnd={game.rightEnd}
					pendingTile={game.winner ? null : selectedTile}
					onChooseSide={handleChooseSide}
				/>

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
					<DominoHand
						hand={game.playerHand}
						leftEnd={game.leftEnd}
						rightEnd={game.rightEnd}
						interactive={!game.winner && game.turn === 'PLAYER'}
						selectedTileId={selectedTile?.id}
						onPressTile={handleTilePress}
					/>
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