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
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { colors } from '@/theme/colors';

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
		if (game.winner) return 'Reinicie o tabuleiro para jogar de novo.';
		if (vsBot && game.currentPlayer === 'O') return 'O bot está escolhendo a jogada...';
		return vsBot ? 'Toque numa célula vazia para marcar.' : `Vez do Jogador ${game.currentPlayer}`;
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

				{/* Jogador da vez */}
				<TurnBanner
					className="mt-3"
					color={game.currentPlayer === 'X' ? colors.pastelCoral : colors.pastelMint}
					icon={game.winner ? '★' : game.currentPlayer}
					label={
						game.winner
							? game.winner === 'DRAW'
								? 'Empate na rodada'
								: game.winner === 'X'
									? 'Jogador X venceu'
									: vsBot
										? 'Bot venceu'
										: 'Jogador O venceu'
							: vsBot && game.currentPlayer === 'O'
								? 'Bot pensando'
								: vsBot
									? 'Sua vez'
									: `Jogador ${game.currentPlayer}`
					}
					hint={getStatusMessage()}
					kicker={game.winner ? 'RODADA ENCERRADA' : undefined}
					muted={Boolean(game.winner) || (vsBot && game.currentPlayer === 'O')}
				/>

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

				<VictoryModal
					visible={Boolean(game.winner)}
					outcome={
						game.winner === 'DRAW' ? 'draw' : vsBot ? (game.winner === 'X' ? 'win' : 'loss') : 'win'
					}
					accentColor={
						vsBot || game.winner === 'DRAW' || !game.winner
							? undefined
							: game.winner === 'X'
								? colors.pastelCoral
								: colors.pastelMint
					}
					kicker={vsBot ? undefined : 'FIM DE JOGO'}
					title={
						game.winner === 'DRAW'
							? 'Empate'
							: vsBot
								? game.winner === 'X'
									? 'Você venceu!'
									: 'O bot venceu'
								: `Jogador ${game.winner} venceu`
					}
					subtitle={`Placar ${score.X} × ${score.O} · ${score.draws} empate(s)`}
					detail={game.winner === 'DRAW' ? 'Ninguém completou uma linha.' : 'Três em linha!'}
					onPrimary={resetMatch}
				/>
			</View>
		</ScreenContainer>
	);
}