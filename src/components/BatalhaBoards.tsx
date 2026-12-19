import { COL_LABELS, CellState, formatCoord } from '@/engines/batalha-naval/batalhaNavalEngine';
import { Pressable, Text, View } from 'react-native';

export const BATALHA_LEGEND = [
	{ symbol: '💥', label: 'Acerto' },
	{ symbol: '•', label: 'Água' },
	{ symbol: '🚢', label: 'Navio' },
];

function cellClassName(cell: CellState, radar: boolean): string {
	if (cell === 'hit') return 'bg-pastel-coral border-pastel-coral';
	if (cell === 'miss') return 'bg-space-bg border-space-border';
	if (!radar && cell === 'ship') return 'bg-pastel-mint border-pastel-mint';
	return 'bg-space-deep border-space-border';
}

function cellSymbol(cell: CellState, radar: boolean): string {
	if (cell === 'hit') return '💥';
	if (cell === 'miss') return '•';
	if (!radar && cell === 'ship') return '🚢';
	return '';
}

interface BatalhaBoardProps {
	grid: CellState[][];
	/** `true` no tabuleiro do adversário: navios escondidos e casas clicáveis. */
	radar: boolean;
	disabled?: boolean;
	onAttack?: (row: number, col: number) => void;
}

/** Tabuleiro 8x8 da batalha naval, igual no modo local e no Bluetooth. */
export function BatalhaBoard({ grid, radar, disabled = false, onAttack }: BatalhaBoardProps) {
	return (
		<View className="w-full max-w-[360px] self-center bg-space-surface border border-space-border rounded-2xl p-2">
			<View className="flex-row pl-5 mb-1">
				{COL_LABELS.map((label) => (
					<Text key={label} className="flex-1 text-center text-[10px] font-bold text-slate-400">
						{label}
					</Text>
				))}
			</View>

			{grid.map((rowCells, rIdx) => (
				<View key={rIdx} className="flex-row items-center mb-[3px]">
					<Text className="w-5 text-center text-[10px] font-bold text-slate-400">{rIdx + 1}</Text>

					{rowCells.map((cell, cIdx) => {
						const alreadyShot = cell === 'hit' || cell === 'miss';
						const cellDisabled = !radar || disabled || alreadyShot;

						return (
							<Pressable
								key={`${rIdx}-${cIdx}`}
								onPress={() => onAttack?.(rIdx, cIdx)}
								disabled={cellDisabled}
								accessibilityRole="button"
								accessibilityLabel={`${radar ? 'Radar' : 'Sua frota'} ${formatCoord(rIdx, cIdx)}`}
								accessibilityState={{ disabled: cellDisabled }}
								className={`flex-1 aspect-square mr-[3px] rounded-[5px] border items-center justify-center ${cellClassName(
									cell,
									radar
								)} ${radar && !cellDisabled ? 'active:opacity-60' : ''}`}
							>
								<Text className="text-[11px] leading-[13px]">{cellSymbol(cell, radar)}</Text>
							</Pressable>
						);
					})}
				</View>
			))}
		</View>
	);
}

interface FleetShip {
	id: string;
	name: string;
	size: number;
	sunk: boolean;
	/** Tiros que o navio já levou; ausente na frota do adversário. */
	hits?: number;
}

interface BatalhaFleetProps {
	ships: FleetShip[];
	/** Cor do chip: sky para a frota inimiga, mint para a sua. */
	tone: 'sky' | 'mint';
}

/** Lista de navios com o estado de cada um (afundado ou quantos tiros levou). */
export function BatalhaFleet({ ships, tone }: BatalhaFleetProps) {
	const active = tone === 'sky' ? 'border-pastel-sky/40' : 'border-pastel-mint/40';

	return (
		<View className="flex-row flex-wrap gap-1.5 mt-2">
			{ships.map((ship) => (
				<View
					key={ship.id}
					className={`px-2 py-1 rounded-lg border ${
						ship.sunk ? 'bg-space-bg border-space-border opacity-60' : `bg-space-surface ${active}`
					}`}
				>
					<Text className={`text-[10px] font-bold ${ship.sunk ? 'text-slate-500 line-through' : 'text-slate-200'}`}>
						{tone === 'sky' ? `${ship.name} (${ship.size})` : `${ship.name} ${ship.hits ?? 0}/${ship.size}`}
					</Text>
				</View>
			))}
		</View>
	);
}

export function BatalhaLegend() {
	return (
		<View className="flex-row justify-center gap-4 mt-4">
			{BATALHA_LEGEND.map((item) => (
				<View key={item.label} className="flex-row items-center gap-1.5">
					<Text className="text-[11px]">{item.symbol}</Text>
					<Text className="text-slate-400 text-[10px] font-semibold">{item.label}</Text>
				</View>
			))}
		</View>
	);
}
