import { memoriaFace } from '@/constants/memoriaFaces';
import { colors } from '@/theme/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';

/** `face: null` é carta fechada: o convidado da sala não recebe a face antes de abrir. */
export interface MemoriaCardView {
	id: number;
	face: number | null;
	matched: boolean;
}

export interface MemoriaBoardProps {
	cards: MemoriaCardView[];
	/** Ids abertos na jogada atual. */
	open: number[];
	/** Par recém-encontrado, para destacar. */
	lastPair?: number[] | null;
	/** `false` bloqueia o toque (vez do outro, par em avaliação, partida encerrada). */
	interactive: boolean;
	/** Largura do tabuleiro em pixels. Sem isso ele ocupa a largura disponível. */
	size?: number;
	onCardPress: (id: number) => void;
}

const GAP = 8;
const PADDING = 10;

/** 12 cartas em 4 colunas, 20 em 5, 30 em 6: sempre uma grade quase quadrada. */
export function memoriaColumns(total: number): number {
	if (total <= 12) return 4;
	if (total <= 20) return 5;
	return 6;
}

export function MemoriaBoard({ cards, open, lastPair, interactive, size, onCardPress }: MemoriaBoardProps) {
	const columns = memoriaColumns(cards.length);
	// As linhas são explícitas, sem depender do wrap do flex: um pixel de arredondamento
	// a mais na largura jogava a última coluna para a linha de baixo e estourava a altura.
	const rows: MemoriaCardView[][] = [];
	for (let index = 0; index < cards.length; index += columns) {
		rows.push(cards.slice(index, index + columns));
	}
	// Arredonda para baixo pelo mesmo motivo.
	const cell = size ? Math.floor((size - PADDING * 2 - GAP * (columns - 1)) / columns) : undefined;
	const height = cell ? rows.length * cell + GAP * (rows.length - 1) + PADDING * 2 : undefined;

	return (
		<View
			testID="memoria-board"
			style={size ? { width: size, height } : undefined}
			className={`${size ? '' : 'w-full'} bg-space-surface border border-space-border rounded-3xl`}
		>
			<View style={{ padding: PADDING, gap: GAP }}>
				{rows.map((row) => (
					<View key={row[0]?.id} style={{ flexDirection: 'row', gap: GAP }}>
						{row.map((card) => {
							const isOpen = open.includes(card.id);
							const revealed = isOpen || card.matched;
							const face = card.face === null ? null : memoriaFace(card.face);
							const highlighted = Boolean(lastPair?.includes(card.id));

							return (
								<Pressable
									key={card.id}
									onPress={() => onCardPress(card.id)}
									disabled={!interactive || card.matched || isOpen}
									accessibilityRole="button"
									accessibilityLabel={revealed ? 'Carta aberta' : 'Carta fechada'}
									style={cell ? { width: cell, height: cell, borderRadius: cell * 0.22 } : undefined}
									className={`${cell ? '' : 'flex-1 aspect-square rounded-2xl'} items-center justify-center border-2 ${
										revealed ? 'bg-space-bg' : 'bg-space-surface'
									} ${
										highlighted
											? 'border-pastel-mint'
											: revealed
												? 'border-pastel-lavender/70'
												: 'border-space-border'
									} ${card.matched ? 'opacity-60' : ''} active:scale-95`}
								>
									{revealed && face ? (
										<MaterialCommunityIcons name={face.icon} size={cell ? cell * 0.5 : 30} color={face.color} />
									) : (
										<MaterialCommunityIcons
											name="star-four-points-outline"
											size={cell ? cell * 0.4 : 22}
											color={colors.pastelLavender}
											style={{ opacity: 0.45 }}
										/>
									)}
								</Pressable>
							);
						})}
					</View>
				))}
			</View>
		</View>
	);
}
