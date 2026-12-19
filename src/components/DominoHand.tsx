import { DominoTile, canPlayTile } from '@/engines/domino/dominoEngine';
import { Pressable, ScrollView, Text, View } from 'react-native';

export interface DominoHandProps {
	hand: DominoTile[];
	leftEnd: number | null;
	rightEnd: number | null;
	/** Minha vez e partida em andamento: só aí as pedras respondem ao toque. */
	interactive: boolean;
	selectedTileId?: string | null;
	onPressTile: (tile: DominoTile) => void;
}

/** Mão do jogador: pedras que encaixam ficam claras e destacadas, as outras apagadas. */
export function DominoHand({
	hand,
	leftEnd,
	rightEnd,
	interactive,
	selectedTileId = null,
	onPressTile,
}: DominoHandProps) {
	return (
		<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
			{hand.map((tile) => {
				const { canLeft, canRight } = canPlayTile(tile, leftEnd, rightEnd);
				const isPlayable = interactive && (canLeft || canRight);
				const isSelected = selectedTileId === tile.id;

				return (
					<Pressable
						key={tile.id}
						onPress={() => onPressTile(tile)}
						disabled={!isPlayable}
						className={`w-14 h-28 rounded-xl border-2 items-center justify-between py-2.5 ${
							isSelected
								? 'bg-pastel-lavender border-white -translate-y-2'
								: isPlayable
									? 'bg-slate-100 border-pastel-mint'
									: 'bg-slate-300/40 border-space-border opacity-50'
						}`}
					>
						<Text className="text-space-deep font-black text-xl">{tile.left}</Text>
						<View className="w-9 h-0.5 bg-slate-400" />
						<Text className="text-space-deep font-black text-xl">{tile.right}</Text>
					</Pressable>
				);
			})}
		</ScrollView>
	);
}
