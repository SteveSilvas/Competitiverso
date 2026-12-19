import {
	chooseBotPawn,
	COLOR_LABELS,
	createInitialLudoState,
	getMovablePawns,
	LudoState,
	movePawn,
	Pawn,
	rollDice,
} from '@/engines/ludo/ludoEngine';
import { router } from 'expo-router';
import { useViewportSize } from '@/hooks/useViewportSize';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { BackButton } from '@/components/BackButton';
import { COLOR_HEX, LudoBoard } from '@/components/LudoBoard';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';

export default function LudoScreen() {
	const { width, height } = useViewportSize();
	const [playerCount, setPlayerCount] = useState<2 | 4>(4);
	const [game, setGame] = useState<LudoState>(() => createInitialLudoState(4));

	const currentColor = game.turnOrder[game.currentTurnIndex];
	const isHumanTurn = currentColor === 'CORAL';
	const movablePawns = getMovablePawns(game);

	// Automação dos turnos dos Bots
	useEffect(() => {
		if (game.winner || isHumanTurn) return;

		const timer = setTimeout(() => {
			if (!game.hasRolled) {
				setGame((prev) => rollDice(prev));
			} else {
				const chosenId = chooseBotPawn(game);
				if (chosenId !== -1) {
					setGame((prev) => movePawn(prev, chosenId));
				}
			}
		}, 550);

		return () => clearTimeout(timer);
	}, [game, isHumanTurn]);

	// Se o jogador humano só tiver 1 jogada possível após rolar o dado, pode clicar no peão ou no botão
	const handleSelectPawn = (pawn: Pawn) => {
		if (!isHumanTurn || !game.hasRolled || pawn.color !== 'CORAL') return;
		if (!movablePawns.some((m) => m.id === pawn.id)) return;
		setGame((prev) => movePawn(prev, pawn.id));
	};

	const handleTogglePlayers = () => {
		const nextCount = playerCount === 4 ? 2 : 4;
		setPlayerCount(nextCount);
		setGame(createInitialLudoState(nextCount));
	};

	const handleReset = () => {
		setGame(createInitialLudoState(playerCount));
	};

	// Tamanho máximo do tabuleiro quadrado adaptado à tela
	const boardSize = Math.max(0, Math.min(width - 24, height * 0.56, 520));

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-2xl self-center px-3 pt-3 pb-5 justify-between items-center">
				{/* Topo: Voltar, Modo 2/4 Jogadores e Reiniciar */}
				<View className="w-full flex-row items-center justify-between">
					<BackButton />

					<View className="flex-row gap-2">
						<Pressable
							onPress={() => router.push('/ludo/online')}
							className="bg-space-surface border border-pastel-lavender/40 px-3 py-2 rounded-xl active:opacity-75"
						>
							<Text className="text-pastel-lavender font-bold text-xs">📶 Online</Text>
						</Pressable>

						<Pressable
							onPress={handleTogglePlayers}
							className="bg-space-surface border border-pastel-lavender/40 px-3 py-2 rounded-xl active:opacity-75"
						>
							<Text className="text-pastel-lavender font-bold text-xs">
								👥 {playerCount} Jogadores
							</Text>
						</Pressable>

						<Pressable
							onPress={handleReset}
							className="bg-space-surface border border-space-border px-3 py-2 rounded-xl active:opacity-75"
						>
							<Text className="text-slate-300 font-bold text-xs">↻ Reiniciar</Text>
						</Pressable>
					</View>
				</View>

				{/* Jogador da vez */}
				<TurnBanner
					className="mt-3"
					color={COLOR_HEX[currentColor]}
					label={game.winner ? `${COLOR_LABELS[game.winner]} venceu` : COLOR_LABELS[currentColor]}
					hint={
						game.winner
							? 'Partida encerrada'
							: isHumanTurn && game.hasRolled && movablePawns.length > 0
								? 'Toque em um peão destacado para mover'
								: game.lastAction
					}
					kicker={game.winner ? 'FIM DE JOGO' : undefined}
					meta={game.hasRolled && game.diceValue ? `Dado ${game.diceValue}` : undefined}
					muted={!isHumanTurn && !game.winner}
				/>

				{/* Tabuleiro 15x15 */}
				<LudoBoard
					state={game}
					size={boardSize}
					movablePawns={movablePawns}
					interactiveColor={isHumanTurn ? 'CORAL' : null}
					onSelectPawn={handleSelectPawn}
				/>

				{/* Painel Inferior: Jogadores e Dado */}
				<View className="w-full bg-space-surface border border-space-border rounded-2xl p-3 flex-row items-center justify-between">
					{/* Rolagem da vez */}
					<View className="flex-1 pr-3">
						<Text className="text-slate-400 text-[11px] font-bold uppercase tracking-wider mb-1">
							Rolagem
						</Text>
						<Text className="text-slate-100 font-extrabold text-sm">
							{game.hasRolled && game.diceValue ? `Dado ${game.diceValue}` : 'Role o dado'}
						</Text>
						<Text className="text-slate-400 text-[11px] font-semibold mt-1">
							{game.hasRolled
								? 'Escolha um peão destacado para mover'
								: isHumanTurn
									? 'Toque no dado para rolar'
									: 'Aguardando o dado do bot'}
						</Text>
					</View>

					{/* Botão do Dado / Nova Partida */}
					{game.winner ? (
						<Pressable
							onPress={handleReset}
							className="bg-pastel-lavender px-5 py-3.5 rounded-xl active:opacity-85"
						>
							<Text className="text-space-deep font-extrabold text-xs">
								Nova Partida
							</Text>
						</Pressable>
					) : (
						<Pressable
							onPress={() => setGame((prev) => rollDice(prev))}
							disabled={!isHumanTurn || game.hasRolled}
							className={`px-5 py-3 rounded-xl flex-row items-center gap-2.5 ${isHumanTurn && !game.hasRolled
									? 'bg-pastel-coral active:scale-95'
									: 'bg-space-bg border border-space-border opacity-60'
								}`}
						>
							<Text className="text-xl">🎲</Text>
							<View>
								<Text
									className={`font-black text-base ${isHumanTurn && !game.hasRolled ? 'text-space-deep' : 'text-slate-200'
										}`}
								>
									{game.diceValue ?? 'Rolar'}
								</Text>
							</View>
						</Pressable>
					)}
				</View>

				<VictoryModal
					visible={Boolean(game.winner)}
					outcome={game.winner === 'CORAL' ? 'win' : 'loss'}
					title={game.winner === 'CORAL' ? 'Você venceu!' : `${game.winner ? COLOR_LABELS[game.winner] : ''} venceu`}
					subtitle="Todos os peões chegaram ao centro"
					detail={game.lastAction}
					primaryLabel="Nova Partida"
					onPrimary={handleReset}
				/>
			</View>
		</ScreenContainer>
	);
}