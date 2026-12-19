import { useEffect, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import {
	CheckersBoard as CheckersBoardGrid,
	CheckersMove,
	CheckersPlayer,
	CheckersState,
	Position,
} from '@/engines/damas/damasEngine';
import { colors } from '@/theme/colors';

const PIECE_SHADOW = `0 3px 0 ${colors.pieceEdge}, 0 6px 12px ${colors.pieceShadow}`;
const KING_SHADOW = `0 6px 0 ${colors.pieceEdge}, 0 12px 18px ${colors.pieceShadow}, 0 0 14px ${colors.pieceKingGlow}`;
const SELECTED_SHADOW = `${PIECE_SHADOW}, 0 0 0 3px ${colors.pieceGlow}`;
const CAPTURE_SHADOW = `${PIECE_SHADOW}, 0 0 0 3px ${colors.pieceCaptureGlow}`;

export interface CheckersBoardProps {
	board: CheckersBoardGrid;
	turn: CheckersPlayer;
	winner: CheckersState['winner'];
	activePos: Position | null;
	validMoves: CheckersMove[];
	/** Quem está olhando pode mexer agora (turno dele e sem travas locais). */
	interactive: boolean;
	/** Desenha o tabuleiro de cabeça para baixo: as peças do jogador ficam embaixo. */
	flipped?: boolean;
	size: number;
	onCellPress: (row: number, col: number) => void;
}

const ROWS = [0, 1, 2, 3, 4, 5, 6, 7];
const ROWS_FLIPPED = [...ROWS].reverse();

/** Tabuleiro 8x8 compartilhado entre a partida local (/damas) e a partida por Bluetooth. */
export function CheckersBoard({
	board,
	turn,
	winner,
	activePos,
	validMoves,
	interactive,
	flipped = false,
	size,
	onCellPress,
}: CheckersBoardProps) {
	const cellSize = size > 0 ? size / 8 : 44;
	const rowOrder = flipped ? ROWS_FLIPPED : ROWS;
	const colOrder = rowOrder;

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

	return (
		<View
			style={{ width: size, height: size }}
			className="bg-space-surface border-2 border-space-border rounded-2xl overflow-hidden p-1.5"
		>
			{rowOrder.map((row) => (
				<View key={row} className="flex-1 flex-row">
					{colOrder.map((col) => {
						const piece = board[row][col];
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
							!winner &&
							interactive &&
							piece?.player === turn &&
							validMoves.some((m) => m.from.row === row && m.from.col === col);

						const canCapture =
							canMove &&
							validMoves.some(
								(m) => Boolean(m.captured) && m.from.row === row && m.from.col === col
							);

						// Peça inimiga que está na mira de uma captura obrigatória
						const isThreatened =
							!winner &&
							Boolean(piece) &&
							piece?.player !== turn &&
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
								onPress={() => onCellPress(row, col)}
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
	);
}
