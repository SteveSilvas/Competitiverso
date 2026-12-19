import { CellValue } from '@/engines/velha/velhaEngine';
import { Pressable, Text, View } from 'react-native';

export interface VelhaBoardProps {
	board: CellValue[];
	winningLine: number[] | null;
	/** `false` bloqueia o toque (vez do outro, partida encerrada). */
	interactive: boolean;
	/** Lado do tabuleiro em pixels. Sem isso ele ocupa a largura disponível. */
	size?: number;
	onCellPress: (index: number) => void;
}

const LINES = [0, 1, 2];

/** Tabuleiro 3x3 do jogo da velha, compartilhado entre a partida local e a por Bluetooth. */
export function VelhaBoard({ board, winningLine, interactive, size, onCellPress }: VelhaBoardProps) {
	return (
		<View
			style={size ? { width: size, height: size } : undefined}
			className={`${size ? '' : 'w-full aspect-square'} bg-space-surface border border-space-border rounded-3xl p-3 justify-between`}
		>
			{LINES.map((row) => (
				<View key={row} className="flex-row flex-1 gap-3">
					{LINES.map((col) => {
						const index = row * 3 + col;
						const cell = board[index];
						const isWinningCell = winningLine?.includes(index);

						return (
							<Pressable
								key={index}
								onPress={() => onCellPress(index)}
								disabled={!interactive || cell !== null}
								className={`flex-1 rounded-2xl items-center justify-center border-2 ${
									isWinningCell
										? 'bg-pastel-lavender/20 border-pastel-lavender'
										: 'bg-space-bg border-space-border'
								} active:scale-95`}
							>
								<Text
									className={`text-5xl font-black ${
										cell === 'X' ? 'text-pastel-coral' : 'text-pastel-mint'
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
	);
}
