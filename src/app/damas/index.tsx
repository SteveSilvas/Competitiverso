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
	Animated,
	Pressable,
	Text,
	View,
} from 'react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { colors } from '@/theme/colors';

const PIECE_SHADOW = `0 3px 0 ${colors.pieceEdge}, 0 6px 12px ${colors.pieceShadow}`;
const KING_SHADOW = `0 6px 0 ${colors.pieceEdge}, 0 12px 18px ${colors.pieceShadow}, 0 0 14px ${colors.pieceKingGlow}`;
const SELECTED_SHADOW = `${PIECE_SHADOW}, 0 0 0 3px ${colors.pieceGlow}`;
const CAPTURE_SHADOW = `${PIECE_SHADOW}, 0 0 0 3px ${colors.pieceCaptureGlow}`;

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

	// Pulso dos halos: as peças que podem se mover "respiram" para chamar o toque
	const [pulse] = useState(() => new Animated.Value(0));
	useEffect(() => {
		const loop = Animated.loop(
			Animated.sequence([
				Animated.timing(pulse, { toValue: 1, duration: 850, useNativeDriver: true }),
				Animated.timing(pulse, { toValue: 0, duration: 850, useNativeDriver: true }),
			])
		);
		loop.start();
		return () => loop.stop();
	}, [pulse]);

	const haloScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] });
	const haloOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] });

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
	const cellSize = boardSize > 0 ? boardSize / 8 : 44;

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

								const targetMove = activePos
									? validMoves.find(
										(m) =>
											m.from.row === activePos.row &&
											m.from.col === activePos.col &&
											m.to.row === row &&
											m.to.col === col
									)
									: undefined;
								const isTargetSquare = Boolean(targetMove);
								const isCaptureTarget = Boolean(targetMove?.captured);

								const canMove =
									!game.winner &&
									(!vsBot || game.turn === 'CORAL') &&
									piece?.player === game.turn &&
									validMoves.some((m) => m.from.row === row && m.from.col === col);

								const canCapture =
									canMove &&
									validMoves.some(
										(m) => Boolean(m.captured) && m.from.row === row && m.from.col === col
									);

								// Peça inimiga que está na mira de uma captura obrigatória
								const isThreatened =
									!game.winner &&
									Boolean(piece) &&
									piece?.player !== game.turn &&
									validMoves.some(
										(m) => m.captured?.row === row && m.captured?.col === col
									);

								const faceColor =
									piece?.player === 'CORAL' ? colors.pastelCoral : colors.pastelMint;
								const baseColor =
									piece?.player === 'CORAL' ? colors.coralDeep : colors.mintDeep;
								const ringColor = canCapture ? colors.pastelRose : colors.textPrimary;

								return (
									<Pressable
										key={col}
										onPress={() => handleCellPress(row, col)}
										className={`flex-1 items-center justify-center ${isDarkSquare ? 'bg-space-deep' : 'bg-space-surface'
											} ${isTargetSquare
												? isCaptureTarget
													? 'bg-pastel-rose/25'
													: 'bg-pastel-lavender/25'
												: ''
											}`}
									>
										{/* Casa destino: bolinha dentro de um halo, rosa quando a jogada captura */}
										{isTargetSquare && !piece && (
											<View
												className={`items-center justify-center rounded-full ${isCaptureTarget ? 'bg-pastel-rose/30' : 'bg-pastel-lavender/30'
													}`}
												style={{ width: '56%', height: '56%' }}
											>
												<View
													className={`rounded-full ${isCaptureTarget ? 'bg-pastel-rose' : 'bg-pastel-lavender'
														}`}
													style={{ width: '44%', height: '44%' }}
												/>
											</View>
										)}

										{piece && (
											<View className="w-[84%] h-[84%] items-center justify-center">
												{/* Halo difuso: reforça o brilho das peças que podem se mover */}
												{canMove && (
													<View
														pointerEvents="none"
														style={{
															position: 'absolute',
															width: '100%',
															height: '100%',
															borderRadius: 999,
															borderWidth: 4,
															borderColor: ringColor,
															opacity: 0.22,
															transform: [{ scale: 1.24 }],
														}}
													/>
												)}
												{/* Anel fixo: sempre visível nas peças que podem se mover */}
												{canMove && (
													<View
														pointerEvents="none"
														style={{
															position: 'absolute',
															width: '100%',
															height: '100%',
															borderRadius: 999,
															borderWidth: 2,
															borderColor: ringColor,
															transform: [{ scale: 1.1 }],
														}}
													/>
												)}

												{/* Onda que expande a partir da peça */}
												{canMove && (
													<Animated.View
														pointerEvents="none"
														style={{
															position: 'absolute',
															width: '100%',
															height: '100%',
															borderRadius: 999,
															borderWidth: 2,
															borderColor: ringColor,
															opacity: haloOpacity,
															transform: [{ scale: haloScale }],
														}}
													/>
												)}

												{/* Peça inimiga na mira de uma captura obrigatória */}
												{isThreatened && (
													<View
														pointerEvents="none"
														style={{
															position: 'absolute',
															width: '100%',
															height: '100%',
															borderRadius: 999,
															borderWidth: 2,
															borderStyle: 'dashed',
															borderColor: colors.pastelRose,
															transform: [{ scale: 1.12 }],
														}}
													/>
												)}

												{/* Base: a espessura do disco */}
												<View
													style={{
														width: '100%',
														height: '100%',
														borderRadius: 999,
														backgroundColor: baseColor,
														boxShadow: piece.isKing
															? KING_SHADOW
															: isSelected
																? SELECTED_SHADOW
																: canCapture
																	? CAPTURE_SHADOW
																	: PIECE_SHADOW,
													}}
												>
													{/* Face superior deslocada para cima: o aro escuro embaixo dá o relevo de botão */}
													<View
														style={{
															position: 'absolute',
															left: 0,
															right: 0,
															top: 0,
															bottom: 0,
															borderRadius: 999,
															alignItems: 'center',
															justifyContent: 'center',
															backgroundColor: faceColor,
															borderWidth: piece.isKing || isSelected ? 2 : 1,
															borderColor: isSelected
																? colors.textPrimary
																: piece.isKing
																	? colors.pastelPeach
																	: colors.pieceEdge,
															transform: [
																{ translateY: -cellSize * (piece.isKing ? 0.085 : 0.06) },
																{ scale: isSelected ? 1.04 : 1 },
															],
														}}
													>
														{/* Reflexo superior */}
														<View
															pointerEvents="none"
															style={{
																position: 'absolute',
																top: '10%',
																left: '22%',
																width: '50%',
																height: '20%',
																borderRadius: 999,
																backgroundColor: colors.pieceGloss,
															}}
														/>

														{piece.isKing ? (
															<Text
																className="text-space-deep font-black"
																style={{ fontSize: cellSize * 0.42, lineHeight: cellSize * 0.5 }}
															>
																♛
															</Text>
														) : (
															<>
																<View
																	style={{
																		width: '62%',
																		height: '62%',
																		borderRadius: 999,
																		borderWidth: 2,
																		borderColor: colors.pieceEdge,
																	}}
																/>
																<View
																	style={{
																		position: 'absolute',
																		width: '20%',
																		height: '20%',
																		borderRadius: 999,
																		backgroundColor: colors.pieceEdge,
																	}}
																/>
															</>
														)}
													</View>
												</View>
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
						<Text className="text-slate-400 text-xs text-center">
							{hasMandatoryCapture
								? 'Captura obrigatória: mova a peça com o halo rosa'
								: 'Peças com halo claro podem se mover'}
						</Text>
					)}
				</View>

				<VictoryModal
					visible={Boolean(game.winner)}
					outcome={
						game.winner === 'DRAW' ? 'draw' : vsBot ? (game.winner === 'CORAL' ? 'win' : 'loss') : 'win'
					}
					accentColor={
						vsBot || game.winner === 'DRAW' || !game.winner
							? undefined
							: game.winner === 'CORAL'
								? colors.pastelCoral
								: colors.pastelMint
					}
					kicker={vsBot ? undefined : 'FIM DE JOGO'}
					title={
						game.winner === 'DRAW'
							? 'Empate'
							: vsBot
								? game.winner === 'CORAL'
									? 'Você venceu!'
									: 'O bot venceu'
								: game.winner === 'CORAL'
									? 'Jogador 1 (Coral) venceu'
									: 'Jogador 2 (Menta) venceu'
					}
					subtitle={`Peças restantes: ${coralCount} × ${mintCount}`}
					detail={game.lastAction}
					onPrimary={handleReset}
				/>
			</View>
		</ScreenContainer>
	);
}