import { MEMORIA_PAIR_OPTIONS } from '@/engines/memoria/memoriaEngine';
import { Pressable, Text, View } from 'react-native';

interface MemoriaPairsPickerProps {
	pairs: number;
	/** Trocar o tamanho recomeça a partida: quem decide é a tela. */
	onSelect: (pairs: number) => void;
}

/** Tamanhos do tabuleiro do jogo da memória: 12, 20 e 30 cartas. */
export function MemoriaPairsPicker({ pairs, onSelect }: MemoriaPairsPickerProps) {
	return (
		<View className="flex-row items-center gap-2">
			{MEMORIA_PAIR_OPTIONS.map((option) => {
				const active = option === pairs;
				return (
					<Pressable
						key={option}
						onPress={() => onSelect(option)}
						accessibilityRole="button"
						accessibilityState={{ selected: active }}
						accessibilityLabel={`${option} pares`}
						testID={`memoria-pares-${option}`}
						className={`px-3 py-1.5 rounded-full border ${
							active
								? 'bg-pastel-lavender/20 border-pastel-lavender'
								: 'bg-space-surface border-space-border'
						} active:opacity-75`}
					>
						<Text
							className={`text-[11px] font-extrabold ${
								active ? 'text-pastel-lavender' : 'text-slate-400'
							}`}
						>
							{option} pares
						</Text>
					</Pressable>
				);
			})}
		</View>
	);
}
