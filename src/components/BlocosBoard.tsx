import {
	BLOCOS_COLS,
	BLOCOS_KINDS,
	BLOCOS_ROWS,
	BlocosKind,
	BlocosState,
	cellsOf,
	ghostPiece,
	matrixOf,
} from '@/engines/blocos/blocosEngine';
import { View } from 'react-native';

import { LineCut } from './LineCut';

/** Uma cor por peça, na mesma ordem de `BLOCOS_KINDS`. */
export const BLOCOS_COLORS: Record<BlocosKind, string> = {
	I: '#67E8F9',
	O: '#FDE047',
	T: '#C4B5FD',
	S: '#86EFAC',
	Z: '#F4A29E',
	J: '#93C5FD',
	L: '#FDBA74',
};

const PADDING = 6;

function colorOf(value: number): string {
	return BLOCOS_COLORS[BLOCOS_KINDS[value - 1]] ?? BLOCOS_COLORS.I;
}

type Slot = { kind: 'fixed'; value: number } | { kind: 'piece'; value: number } | { kind: 'ghost'; value: number } | null;

/**
 * Célula de bloco. O respiro é `padding` dentro da célula, e não `margin`:
 * margem soma em cada coluna e estoura a largura da grade — 10 células × 2 px
 * empurravam a última coluna para fora do tabuleiro, que corta o excesso.
 */
function BlockCell({ size, color, ghost, faded }: { size: number; color: string; ghost?: boolean; faded?: boolean }) {
	return (
		<View style={{ width: size, height: size, padding: 1, opacity: faded ? 0.92 : 1 }}>
			<View
				style={
					ghost
						? { flex: 1, borderWidth: 1.5, borderColor: color, borderRadius: 3, opacity: 0.4 }
						: {
								flex: 1,
								backgroundColor: color,
								borderColor: 'rgba(0,0,0,0.35)',
								borderWidth: 1,
								borderRadius: 3,
							}
				}
			/>
		</View>
	);
}

/**
 * Tabuleiro do poço: peças fixadas, a peça da vez e a sombra de onde ela cai.
 * `cutRows` desenha a animação de corte por cima da linha que vai sair — quem
 * chama passa o quadro do encaixe em `state` enquanto ela roda.
 */
export function BlocosBoard({
	state,
	width,
	cutRows,
}: {
	state: BlocosState;
	width: number;
	cutRows?: number[];
}) {
	const cell = Math.max(6, Math.floor((width - PADDING * 2) / BLOCOS_COLS));
	const boardWidth = cell * BLOCOS_COLS;
	const boardHeight = cell * BLOCOS_ROWS;

	const slots: Slot[][] = state.board.map((row) => row.map((value) => (value ? { kind: 'fixed', value } : null)));

	const ghost = ghostPiece(state);
	if (ghost) {
		for (const { row, col } of cellsOf(ghost)) {
			if (row >= 0 && row < BLOCOS_ROWS && col >= 0 && col < BLOCOS_COLS && !slots[row][col]) {
				slots[row][col] = { kind: 'ghost', value: BLOCOS_KINDS.indexOf(ghost.kind) + 1 };
			}
		}
	}

	if (state.piece) {
		for (const { row, col } of cellsOf(state.piece)) {
			if (row >= 0 && row < BLOCOS_ROWS && col >= 0 && col < BLOCOS_COLS) {
				slots[row][col] = { kind: 'piece', value: BLOCOS_KINDS.indexOf(state.piece.kind) + 1 };
			}
		}
	}

	return (
		<View
			testID="blocos-board"
			style={{ width: boardWidth + PADDING * 2, height: boardHeight + PADDING * 2 }}
			className="bg-space-surface border border-space-border rounded-3xl items-center justify-center"
		>
			<View style={{ width: boardWidth, height: boardHeight }} className="bg-space-bg rounded-xl overflow-hidden">
				{slots.map((row, rowIndex) => (
					<View key={`row-${rowIndex}`} style={{ flexDirection: 'row' }}>
						{row.map((slot, colIndex) => {
							if (!slot) {
								return (
									<View
										key={`cell-${rowIndex}-${colIndex}`}
										style={{
											width: cell,
											height: cell,
											backgroundColor:
												(rowIndex + colIndex) % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'transparent',
										}}
									/>
								);
							}

							return (
								<BlockCell
									key={`cell-${rowIndex}-${colIndex}`}
									size={cell}
									color={colorOf(slot.value)}
									ghost={slot.kind === 'ghost'}
									faded={slot.kind === 'fixed'}
								/>
							);
						})}
					</View>
				))}

				{cutRows && cutRows.length > 0 ? (
					<LineCut rows={cutRows} cell={cell} width={boardWidth} testID="blocos-cut" />
				) : null}
			</View>
		</View>
	);
}

/** Prévia da próxima peça num quadrado de 4x4 células. */
export function BlocosPreview({ kind, size }: { kind: BlocosKind; size: number }) {
	const matrix = matrixOf({ kind, rotation: 0, row: 0, col: 0 });
	const cell = Math.floor(size / 4);
	const color = BLOCOS_COLORS[kind];
	const offsetRow = Math.floor((4 - matrix.length) / 2);
	const offsetCol = Math.floor((4 - matrix[0].length) / 2);

	return (
		<View style={{ width: cell * 4, height: cell * 4 }} className="items-center justify-center">
			{matrix.map((row, rowIndex) => (
				<View key={`preview-${rowIndex}`} style={{ flexDirection: 'row', marginLeft: offsetCol * cell }}>
					{row.map((filled, colIndex) =>
						filled ? (
							<BlockCell key={`preview-${rowIndex}-${colIndex}`} size={cell} color={color} />
						) : (
							<View
								key={`preview-${rowIndex}-${colIndex}`}
								style={{ width: cell, height: cell, marginTop: rowIndex === 0 ? offsetRow * cell : 0 }}
							/>
						)
					)}
				</View>
			))}
		</View>
	);
}
