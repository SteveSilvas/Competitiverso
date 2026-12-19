import { Color, FILES, Move, Piece, PieceType, Pos, squareName } from '@/engines/xadrez/xadrezEngine';
import { colors } from '@/theme/colors';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

export const GLYPHS: Record<PieceType, string> = {
	k: '♚',
	q: '♛',
	r: '♜',
	b: '♝',
	n: '♞',
	p: '♟',
};

export const PIECE_NAMES: Record<PieceType, string> = {
	k: 'Rei',
	q: 'Dama',
	r: 'Torre',
	b: 'Bispo',
	n: 'Cavalo',
	p: 'Peão',
};

export function pieceTextStyle(color: Color) {
	return color === 'w'
		? {
			color: colors.textPrimary,
			textShadowColor: `${colors.spaceDeep}AA`,
			textShadowOffset: { width: 0, height: 1 },
			textShadowRadius: 2,
		}
		: { color: colors.spaceDeep };
}

interface ChessBoardProps {
	board: (Piece | null)[][];
	selected?: Pos | null;
	/** Casas de destino legais, no formato `r:c`. */
	targets?: Set<string>;
	lastMove?: Move | null;
	/** Casa do rei em xeque, no formato `r:c`. */
	checkedSquare?: string | null;
	/** Vira o tabuleiro para quem joga com as pretas. */
	flipped?: boolean;
	onPressSquare: (r: number, c: number) => void;
	/** Sobreposições (promoção, resultado) desenhadas por cima do tabuleiro. */
	children?: ReactNode;
}

/** Tabuleiro 8x8 usado no xadrez local e na partida por Bluetooth. */
export function ChessBoard({
	board,
	selected,
	targets,
	lastMove,
	checkedSquare,
	flipped = false,
	onPressSquare,
	children,
}: ChessBoardProps) {
	const rows = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
	const cols = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

	return (
		<View className="relative w-full max-w-[420px] self-center rounded-2xl overflow-hidden border-2 border-space-border">
			{rows.map((r) => (
				<View key={r} className="flex-row">
					{cols.map((c, colIndex) => {
						const piece = board[r][c];
						const isLight = (r + c) % 2 === 0;
						const key = `${r}:${c}`;
						const isSelected = selected?.r === r && selected?.c === c;
						const isTarget = targets?.has(key) ?? false;
						const isLastFrom = lastMove?.from.r === r && lastMove?.from.c === c;
						const isLastTo = lastMove?.to.r === r && lastMove?.to.c === c;
						const isChecked = checkedSquare === key;

						return (
							<Pressable
								key={c}
								onPress={() => onPressSquare(r, c)}
								accessibilityRole="button"
								accessibilityLabel={`${squareName({ r, c })}${piece ? ` ${PIECE_NAMES[piece.type]}` : ''}`}
								className={`flex-1 aspect-square items-center justify-center ${
									isLight ? 'bg-board-light' : 'bg-board-dark'
								} active:opacity-90`}
							>
								{(isLastFrom || isLastTo) && (
									<View className="absolute inset-0 bg-pastel-peach/40" />
								)}
								{isChecked && <View className="absolute inset-0 bg-pastel-coral/70" />}
								{isSelected && (
									<View className="absolute inset-0 border-[3px] border-pastel-peach" />
								)}

								{piece && (
									<Text
										style={pieceTextStyle(piece.color)}
										className="text-[30px] leading-[34px]"
									>
										{GLYPHS[piece.type]}
									</Text>
								)}

								{isTarget && !piece && (
									<View className="w-2.5 h-2.5 rounded-full bg-space-deep/45" />
								)}
								{isTarget && piece && (
									<View className="absolute inset-[3px] rounded-md border-[3px] border-space-deep/45" />
								)}

								{colIndex === 0 && (
									<Text className="absolute top-0.5 left-1 text-[9px] font-bold text-space-deep/45">
										{8 - r}
									</Text>
								)}
								{r === rows[rows.length - 1] && (
									<Text className="absolute bottom-0.5 right-1 text-[9px] font-bold text-space-deep/45">
										{FILES[c]}
									</Text>
								)}
							</Pressable>
						);
					})}
				</View>
			))}

			{children}
		</View>
	);
}
