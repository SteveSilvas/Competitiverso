import {
	createInitialVelhaState,
	getBotMove,
	makeMove,
	VelhaState,
} from '@/engines/velha/velhaEngine';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ScreenContainer } from '@/components/ScreenContainer';

export default function VelhaScreen() {
	const [game, setGame] = useState<VelhaState>(createInitialVelhaState);
	const [vsBot, setVsBot] = useState<boolean>(true);
	const [score, setScore] = useState({ X: 0, O: 0, draws: 0 });

	const registerResult = (next: VelhaState, previous: VelhaState) => {
		if (previous.winner || !next.winner) return;
		setScore((prev) => ({
			X: next.winner === 'X' ? prev.X + 1 : prev.X,
			O: next.winner === 'O' ? prev.O + 1 : prev.O,
			draws: next.winner === 'DRAW' ? prev.draws + 1 : prev.draws,
		}));
	};

	// Turno automático do Bot (joga com 'O')
	useEffect(() => {
		if (!vsBot || game.winner || game.currentPlayer !== 'O') return;

		const timer = setTimeout(() => {
			const botIndex = getBotMove(game.board, 'O');
			if (botIndex !== -1) {
				const next = makeMove(game, botIndex);
				registerResult(next, game);
				setGame(next);
			}
		}, 350);

		return () => clearTimeout(timer);
	}, [game, vsBot]);

	const handlePressCell = (index: number) => {
		if (vsBot && game.currentPlayer === 'O') return;
		const next = makeMove(game, index);
		registerResult(next, game);
		setGame(next);
	};

	const resetMatch = () => {
		setGame(createInitialVelhaState());
	};

	const toggleMode = () => {
		setVsBot((prev) => !prev);
		setScore({ X: 0, O: 0, draws: 0 });
		setGame(createInitialVelhaState());
	};

	const getStatusMessage = () => {
		if (game.winner === 'DRAW') return 'Empate! Deu velha 🤝';
		if (game.winner === 'X') return 'Vitória do Jogador X 🎉';
		if (game.winner === 'O') return vsBot ? 'Vitória do Bot 🤖' : 'Vitória do Jogador O 🎉';
		if (vsBot && game.currentPlayer === 'O') return 'Vez do Bot pensando...';
		return `Vez de: ${game.currentPlayer}`;
	};

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-8 justify-between">
				{/* Topo: Voltar e Modo de Jogo */}
				<View className="flex-row items-center justify-between">
					<Pressable
						onPress={() => router.back()}
						className="bg-space-surface border border-space-border px-4 py-2 rounded-xl active:opacity-75"
					>
						<Text className="text-slate-200 font-semibold text-sm">← Voltar</Text>
					</Pressable>

					<Pressable
						onPress={toggleMode}
						className="bg-space-surface border border-pastel-lavender/40 px-4 py-2 rounded-xl active:opacity-75"
					>
						<Text className="text-pastel-lavender font-bold text-xs">
							{vsBot ? '🤖 Contra Bot' : '👥 2 Jogadores'}
						</Text>
					</Pressable>
				</View>

				{/* Título e Placar */}
				<View className="items-center mt-2">
					<Text className="text-slate-100 text-2xl font-extrabold mb-4">
						Jogo da Velha
					</Text>

					<View className="flex-row w-full gap-3">
						<View className="flex-1 bg-space-surface border border-pastel-coral/40 rounded-2xl p-3 items-center">
							<Text className="text-pastel-coral font-extrabold text-xs">JOGADOR X</Text>
							<Text className="text-slate-100 text-xl font-black mt-1">{score.X}</Text>
						</View>

						<View className="flex-1 bg-space-surface border border-space-border rounded-2xl p-3 items-center">
							<Text className="text-slate-400 font-extrabold text-xs">EMPATES</Text>
							<Text className="text-slate-100 text-xl font-black mt-1">{score.draws}</Text>
						</View>

						<View className="flex-1 bg-space-surface border border-pastel-mint/40 rounded-2xl p-3 items-center">
							<Text className="text-pastel-mint font-extrabold text-xs">
								{vsBot ? 'BOT O' : 'JOGADOR O'}
							</Text>
							<Text className="text-slate-100 text-xl font-black mt-1">{score.O}</Text>
						</View>
					</View>
				</View>

				{/* Status do Turno */}
				<View className="items-center my-2">
					<View className="bg-space-surface border border-space-border px-5 py-2.5 rounded-full">
						<Text className="text-slate-100 font-bold text-sm">
							{getStatusMessage()}
						</Text>
					</View>
				</View>

				{/* Tabuleiro 3x3 */}
				<View className="w-full aspect-square bg-space-surface border border-space-border rounded-3xl p-3 justify-between">
					{[0, 1, 2].map((row) => (
						<View key={row} className="flex-row flex-1 gap-3">
							{[0, 1, 2].map((col) => {
								const index = row * 3 + col;
								const cell = game.board[index];
								const isWinningCell = game.winningLine?.includes(index);

								return (
									<Pressable
										key={index}
										onPress={() => handlePressCell(index)}
										className={`flex-1 rounded-2xl items-center justify-center border-2 ${isWinningCell
												? 'bg-pastel-lavender/20 border-pastel-lavender'
												: 'bg-space-bg border-space-border'
											} active:scale-95`}
									>
										<Text
											className={`text-5xl font-black ${cell === 'X' ? 'text-pastel-coral' : 'text-pastel-mint'
												}`}
										>
											{cell ?? ''}
										</Text>
									</Pressable>
								);
							})}
						</View>
					))}
				</View>

				{/* Botão Nova Rodada */}
				<Pressable
					onPress={resetMatch}
					className="w-full bg-pastel-lavender py-4 rounded-2xl items-center active:opacity-85"
				>
					<Text className="text-space-deep font-extrabold text-base">
						{game.winner ? 'Jogar Novamente' : 'Reiniciar Tabuleiro'}
					</Text>
				</Pressable>
			</View>
		</ScreenContainer>
	);
}