import {
	getPawnGridCoord,
	LudoColor,
	LudoState,
	MAIN_TRACK_COORDS,
	Pawn,
	SAFE_GLOBAL_INDICES,
} from '@/engines/ludo/ludoEngine';
import { Pressable, Text, View } from 'react-native';

export const COLOR_HEX: Record<LudoColor, string> = {
	CORAL: '#F4A29E',
	MINT: '#B5EAD7',
	SKY: '#A2D2FF',
	LAVENDER: '#C7CEEA',
};

function getCellBackground(row: number, col: number): {
	bg: string;
	isSafeStar: boolean;
	isCenter: boolean;
} {
	// Centro 3x3 (linhas 6..8, colunas 6..8)
	if (row >= 6 && row <= 8 && col >= 6 && col <= 8) {
		return { bg: '#262D3D', isSafeStar: false, isCenter: true };
	}

	// Bases dos 4 cantos (6x6)
	if (row <= 5 && col <= 5) return { bg: '#B5EAD733', isSafeStar: false, isCenter: false }; // MINT
	if (row <= 5 && col >= 9) return { bg: '#A2D2FF33', isSafeStar: false, isCenter: false }; // SKY
	if (row >= 9 && col <= 5) return { bg: '#F4A29E33', isSafeStar: false, isCenter: false }; // CORAL
	if (row >= 9 && col >= 9) return { bg: '#C7CEEA33', isSafeStar: false, isCenter: false }; // LAVENDER

	// Corredores finais coloridos
	if (col === 7 && row >= 9 && row <= 13) return { bg: '#F4A29E66', isSafeStar: false, isCenter: false };
	if (row === 7 && col >= 1 && col <= 5) return { bg: '#B5EAD766', isSafeStar: false, isCenter: false };
	if (col === 7 && row >= 1 && row <= 5) return { bg: '#A2D2FF66', isSafeStar: false, isCenter: false };
	if (row === 7 && col >= 9 && col <= 13) return { bg: '#C7CEEA66', isSafeStar: false, isCenter: false };

	// Casas de saída coloridas
	if (row === 13 && col === 6) return { bg: '#F4A29E88', isSafeStar: true, isCenter: false };
	if (row === 6 && col === 1) return { bg: '#B5EAD788', isSafeStar: true, isCenter: false };
	if (row === 1 && col === 8) return { bg: '#A2D2FF88', isSafeStar: true, isCenter: false };
	if (row === 8 && col === 13) return { bg: '#C7CEEA88', isSafeStar: true, isCenter: false };

	const trackIdx = MAIN_TRACK_COORDS.findIndex(([r, c]) => r === row && c === col);
	const isSafeStar = trackIdx !== -1 && SAFE_GLOBAL_INDICES.includes(trackIdx);

	return { bg: '#1D222D', isSafeStar, isCenter: false };
}

interface LudoBoardProps {
	state: LudoState;
	/** Lado do quadrado em pixels. */
	size: number;
	movablePawns: Pawn[];
	/** Cor do jogador que pode clicar nos peões agora; `null` trava o tabuleiro. */
	interactiveColor: LudoColor | null;
	onSelectPawn: (pawn: Pawn) => void;
}

/** Tabuleiro 15x15 do ludo, usado no modo local e na partida por Bluetooth. */
export function LudoBoard({ state, size, movablePawns, interactiveColor, onSelectPawn }: LudoBoardProps) {
	const pawnsByCoord = new Map<string, Pawn[]>();
	for (const color of state.turnOrder) {
		for (const pawn of state.pawns[color]) {
			const [r, c] = getPawnGridCoord(pawn);
			const key = `${r}-${c}`;
			const existing = pawnsByCoord.get(key) ?? [];
			existing.push(pawn);
			pawnsByCoord.set(key, existing);
		}
	}

	return (
		<View
			style={{ width: size, height: size }}
			className="bg-space-surface border-2 border-space-border rounded-2xl overflow-hidden p-1"
		>
			{Array.from({ length: 15 }).map((_, row) => (
				<View key={row} className="flex-1 flex-row">
					{Array.from({ length: 15 }).map((__, col) => {
						const { bg, isSafeStar, isCenter } = getCellBackground(row, col);
						const cellPawns = pawnsByCoord.get(`${row}-${col}`) ?? [];

						return (
							<View
								key={col}
								style={{ backgroundColor: bg }}
								className="flex-1 border-[0.5px] border-space-border/60 items-center justify-center"
							>
								{isCenter && row === 7 && col === 7 && <Text className="text-[10px]">🏆</Text>}

								{isSafeStar && cellPawns.length === 0 && (
									<Text className="text-slate-400/70 text-[9px]">★</Text>
								)}

								{cellPawns.length > 0 && (
									<View className="flex-row flex-wrap items-center justify-center w-full h-full">
										{cellPawns.map((pawn) => {
											const canMove =
												interactiveColor !== null &&
												pawn.color === interactiveColor &&
												movablePawns.some((m) => m.id === pawn.id);

											return (
												<Pressable
													key={`${pawn.color}-${pawn.id}`}
													onPress={() => onSelectPawn(pawn)}
													disabled={!canMove}
													style={{
														backgroundColor: COLOR_HEX[pawn.color],
														width: cellPawns.length > 1 ? '46%' : '76%',
														height: cellPawns.length > 1 ? '46%' : '76%',
													}}
													className={`rounded-full items-center justify-center ${
														canMove ? 'border-2 border-white scale-110' : 'border border-space-deep'
													}`}
												/>
											);
										})}
									</View>
								)}
							</View>
						);
					})}
				</View>
			))}
		</View>
	);
}
