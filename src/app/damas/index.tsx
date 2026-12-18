import {
	applyCheckersMove,
	CheckersState,
	chooseBotMove,
	createInitialCheckersState,
	getValidMoves,
	Position,
} from '@/engines/damas/damasEngine';
import { router } from 'expo-router';
import { useViewportSize } from '@/hooks/useViewportSize';
import { useEffect, useState } from 'react';
import {
	Pressable,
	Text,
	View,
} from 'react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { colors } from '@/theme/colors';

export default function DamasScreen() {
	const { width, height } = useViewportSize();
	const [vsBot, setVsBot] = useState<boolean>(true);
	const [game, setGame] = useState<CheckersState>(createInitialCheckersState);
	const [selectedPos, setSelectedPos] = useState<Position | null>(null);

	const validMoves = getValidMoves(game);
	const hasMandatoryCapture = validMoves.some((m) => Boolean(m.captured));
	// Durante captura múltipla a peça continua selecionada sem precisar de efeito
	const activePos = selectedPos ?? game.mustContinueFrom;

	// Turno automático do Bot (MINT)
	useEffect(() => {
		if (!vsBot || game.winner || game.turn !== 'MINT') return;

		const timer = setTimeout(() => {
			const botMove = chooseBotMove(game);
			if (botMove) {
				setSelectedPos(null);
				setGame((prev) => applyCheckersMove(prev, botMove));
			}
		}, 550);

		return () => clearTimeout(timer);
	}, [game, vsBot]);

	// Conta peças restantes de cada jogador
	let coralCount = 0;
	let mintCount = 0;
	for (const row of game.board) {
		for (const cell of row) {
			if (cell?.player === 'CORAL') coralCount++;
			if (cell?.player === 'MINT') mintCount++;
		}
	}

	const handleCellPress = (row: number, col: number) => {
		if (game.winner) return;
		if (vsBot && game.turn === 'MINT') return;

		// 1. Verifica se clicou em uma casa destino válida para a peça selecionada
		if (activePos) {
			const chosenMove = validMoves.find(
				(m) =>
					m.from.row === activePos.row &&
					m.from.col === activePos.col &&
					m.to.row === row &&
					m.to.col === col
			);

			if (chosenMove) {
				setSelectedPos(null);
				setGame((prev) => applyCheckersMove(prev, chosenMove));
				return;
			}
		}

		// 2. Se estiver em captura múltipla, não permite trocar de peça
		if (game.mustContinueFrom) return;

		// 3. Seleciona uma peça própria que possua jogadas válidas
		const clickedPiece = game.board[row][col];
		if (clickedPiece && clickedPiece.player === game.turn) {
			const pieceHasMoves = validMoves.some(
				(m) => m.from.row === row && m.from.col === col
			);
			if (pieceHasMoves) {
				setSelectedPos({ row, col });
			}
		} else {
			setSelectedPos(null);
		}
	};

	const handleReset = () => {
		setSelectedPos(null);
		setGame(createInitialCheckersState());
	};

	const toggleMode = () => {
		setVsBot((prev) => !prev);
		setSelectedPos(null);
		setGame(createInitialCheckersState());
	};

	const boardSize = Math.max(0, Math.min(width - 24, height * 0.56, 480));

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-2xl self-center px-3 pt-3 pb-5 justify-between items-center">
				{/* Topo: Voltar, Modo e Reiniciar */}
				<View className="w-full flex-row items-center justify-between">
					<Pressable
						onPress={() => router.back()}
						className="bg-space-surface border border-space-border px-3.5 py-2 rounded-xl active:opacity-75"
					>
						<Text className="text-slate-200 font-semibold text-xs">← Voltar</Text>
					</Pressable>

					<View className="flex-row gap-2">
						<Pressable
							onPress={toggleMode}
							className="bg-space-surface border border-pastel-lavender/40 px-3 py-2 rounded-xl active:opacity-75"
						>
							<Text className="text-pastel-lavender font-bold text-xs">
								{vsBot ? '🤖 Contra Bot' : '👥 2 Jogadores'}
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

				{/* Placar de Peças Restantes */}
				<View className="w-full flex-row gap-3 my-1">
					<View
						className={`flex-1 bg-space-surface rounded-2xl p-2.5 flex-row items-center justify-between border ${game.turn === 'CORAL' ? 'border-pastel-coral' : 'border-space-border'
							}`}
					>
						<View className="flex-row items-center gap-2">
							<View className="w-4 h-4 rounded-full bg-pastel-coral" />
							<Text className="text-slate-100 font-bold text-xs">
								{vsBot ? 'Você (Coral)' : 'Jogador 1'}
							</Text>
						</View>
						<Text className="text-pastel-coral font-black text-base">{coralCount}</Text>
					</View>

					<View
						className={`flex-1 bg-space-surface rounded-2xl p-2.5 flex-row items-center justify-between border ${game.turn === 'MINT' ? 'border-pastel-mint' : 'border-space-border'
							}`}
					>
						<View className="flex-row items-center gap-2">
							<View className="w-4 h-4 rounded-full bg-pastel-mint" />
							<Text className="text-slate-100 font-bold text-xs">
								{vsBot ? 'Bot (Menta)' : 'Jogador 2'}
							</Text>
						</View>
						<Text className="text-pastel-mint font-black text-base">{mintCount}</Text>
					</View>
				</View>

				{/* Jogador da vez */}
				<TurnBanner
					color={game.turn === 'CORAL' ? colors.pastelCoral : colors.pastelMint}
					label={
						game.winner
							? 'Fim de jogo'
							: game.turn === 'CORAL'
								? vsBot
									? 'Sua vez'
									: 'Jogador 1 (Coral)'
								: vsBot
									? 'Bot pensando'
									: 'Jogador 2 (Menta)'
					}
					hint={
						hasMandatoryCapture && !game.winner
							? `⚡ Captura obrigatória! ${game.lastAction}`
							: game.lastAction
					}
					kicker={game.winner ? 'FIM DE JOGO' : undefined}
					muted={Boolean(game.winner) || (vsBot && game.turn === 'MINT')}
				/>

				{/* Tabuleiro 8x8 */}
				<View
					style={{ width: boardSize, height: boardSize }}
					className="bg-space-surface border-2 border-space-border rounded-2xl overflow-hidden p-1.5"
				>
					{game.board.map((rowCells, row) => (
						<View key={row} className="flex-1 flex-row">
							{rowCells.map((piece, col) => {
								const isDarkSquare = (row + col) % 2 === 1;
								const isSelected =
									activePos?.row === row && activePos?.col === col;

								const isTargetSquare =
									activePos !== null &&
									validMoves.some(
										(m) =>
											m.from.row === activePos.row &&
											m.from.col === activePos.col &&
											m.to.row === row &&
											m.to.col === col
									);

								const canSelectThisPiece =
									!game.winner &&
									(!vsBot || game.turn === 'CORAL') &&
									piece?.player === game.turn &&
									validMoves.some((m) => m.from.row === row && m.from.col === col);

								return (
									<Pressable
										key={col}
										onPress={() => handleCellPress(row, col)}
										className={`flex-1 items-center justify-center ${isDarkSquare ? 'bg-space-deep' : 'bg-space-surface'
											} ${isTargetSquare ? 'bg-pastel-lavender/25' : ''}`}
									>
										{/* Indicador visual de casa destino válida */}
										{isTargetSquare && !piece && (
											<View className="w-4 h-4 rounded-full bg-pastel-lavender/80" />
										)}

										{/* Peça de Dama */}
										{piece && (
											<View
												className={`w-[76%] h-[76%] rounded-full items-center justify-center border-2 ${piece.player === 'CORAL'
														? 'bg-pastel-coral border-rose-200'
														: 'bg-pastel-mint border-emerald-100'
													} ${isSelected
														? 'scale-110 border-white'
														: canSelectThisPiece
															? 'border-white/80'
															: 'opacity-90'
													}`}
											>
												{piece.isKing ? (
													<Text className="text-space-deep font-black text-sm">
														👑
													</Text>
												) : (
													<View className="w-[65%] h-[65%] rounded-full border border-space-deep/25" />
												)}
											</View>
										)}
									</Pressable>
								);
							})}
						</View>
					))}
				</View>

				{/* Rodapé / Botão Nova Partida */}
				<View className="w-full items-center">
					{game.winner ? (
						<Pressable
							onPress={handleReset}
							className="w-full bg-pastel-lavender py-3.5 rounded-2xl items-center active:opacity-85"
						>
							<Text className="text-space-deep font-extrabold text-sm">
								Jogar Novamente
							</Text>
						</Pressable>
					) : (
						<Text className="text-slate-400 text-xs">
							Toque em uma peça com borda clara para ver as diagonais disponíveis
						</Text>
					)}
				</View>
			</View>
		</ScreenContainer>
	);
}