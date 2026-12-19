import { PifeCard, cardLabel } from '@/engines/pife/pifeEngine';
import { Pressable, Text, View } from 'react-native';

const RED_SUITS = ['COPAS', 'OUROS'];

/** Carta do pife: valor grande em cima e o naipe embaixo. */
export function PifeCardFace({ card, highlight }: { card: PifeCard; highlight?: boolean }) {
	const isRed = RED_SUITS.includes(card.suit);

	return (
		<View
			className={`w-12 h-16 rounded-lg bg-slate-100 border-2 items-center justify-center ${
				highlight ? 'border-pastel-lavender' : 'border-space-border'
			}`}
		>
			<Text className={`font-black text-base ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>
				{cardLabel(card).slice(0, -1)}
			</Text>
			<Text className={`font-bold text-sm ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>
				{cardLabel(card).slice(-1)}
			</Text>
		</View>
	);
}

interface PifePilesProps {
	deckCount: number;
	discardTop: PifeCard | null;
	comboCount: number;
	/** Só habilita os toques quando é a vez de quem está vendo a tela. */
	canDraw: boolean;
	onDraw: () => void;
	onTakeDiscard: () => void;
}

/** Monte, descarte e contador de combinações no meio da mesa. */
export function PifePiles({ deckCount, discardTop, comboCount, canDraw, onDraw, onTakeDiscard }: PifePilesProps) {
	return (
		<View className="flex-row items-center justify-center gap-6 my-2">
			<Pressable onPress={onDraw} disabled={!canDraw} className={`items-center gap-1.5 ${canDraw ? 'active:opacity-75' : 'opacity-50'}`}>
				<View className="w-14 h-20 rounded-xl bg-space-surface border-2 border-pastel-sky items-center justify-center">
					<Text className="text-pastel-sky font-black text-xs">{deckCount}</Text>
				</View>
				<Text className="text-slate-400 text-[10px] font-bold">MONTE</Text>
			</Pressable>

			<Pressable
				onPress={onTakeDiscard}
				disabled={!canDraw || !discardTop}
				className={`items-center gap-1.5 ${canDraw ? 'active:opacity-75' : 'opacity-50'}`}
			>
				{discardTop ? (
					<PifeCardFace card={discardTop} highlight />
				) : (
					<View className="w-14 h-20 rounded-xl bg-space-surface border-2 border-dashed border-space-border" />
				)}
				<Text className="text-slate-400 text-[10px] font-bold">DESCARTE</Text>
			</Pressable>

			<View className="items-center gap-1.5">
				<View className="w-14 h-20 rounded-xl bg-space-surface border border-space-border items-center justify-center">
					<Text className="text-slate-100 font-black text-sm">{comboCount}/3</Text>
				</View>
				<Text className="text-slate-400 text-[10px] font-bold">COMBOS</Text>
			</View>
		</View>
	);
}

interface PifeHandProps {
	hand: PifeCard[];
	/** Cartas que já fazem parte de uma combinação ficam destacadas. */
	comboIds: string[];
	selectable: boolean;
	selectedId: string | null;
	onSelectCard: (cardId: string) => void;
}

export function PifeHand({ hand, comboIds, selectable, selectedId, onSelectCard }: PifeHandProps) {
	return (
		<View className="flex-row flex-wrap justify-center gap-2">
			{hand.map((card) => {
				const inCombo = comboIds.includes(card.id);
				const isSelected = selectedId === card.id;

				return (
					<Pressable
						key={card.id}
						onPress={() => onSelectCard(card.id)}
						disabled={!selectable}
						className={isSelected ? '-translate-y-1.5' : ''}
					>
						<View className={isSelected || inCombo ? 'opacity-100' : 'opacity-75'}>
							<PifeCardFace card={card} highlight={isSelected || inCombo} />
						</View>
					</Pressable>
				);
			})}
		</View>
	);
}
