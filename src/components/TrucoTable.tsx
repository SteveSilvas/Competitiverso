import { TrucoCard, cardLabel, isManilha } from '@/engines/truco/trucoEngine';
import { Pressable, Text, View } from 'react-native';

const RED_SUITS = ['COPAS', 'OUROS'];

export interface TrucoCardFaceProps {
	card: TrucoCard;
	size?: 'hand' | 'table';
}

/** Carta do truco: valor grande e naipe embaixo, borda destacada nas manilhas. */
export function TrucoCardFace({ card, size = 'hand' }: TrucoCardFaceProps) {
	const isRed = RED_SUITS.includes(card.suit);
	const dims = size === 'hand' ? 'w-16 h-24' : 'w-14 h-20';

	return (
		<View
			className={`${dims} rounded-xl bg-slate-100 border-2 items-center justify-center ${
				isManilha(card) ? 'border-pastel-peach' : 'border-space-border'
			}`}
		>
			<Text className={`font-black text-xl ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>
				{cardLabel(card).slice(0, -1)}
			</Text>
			<Text className={`font-bold text-lg ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>
				{cardLabel(card).slice(-1)}
			</Text>
		</View>
	);
}

export function TrucoEmptySlot({ label }: { label: string }) {
	return (
		<View className="w-14 h-20 rounded-xl bg-space-bg border-2 border-dashed border-space-border items-center justify-center">
			<Text className="text-slate-600 text-xs font-bold">{label}</Text>
		</View>
	);
}

export interface TrucoTableProps {
	/** Carta já baixada por quem está lendo a tela. */
	mine: TrucoCard | null;
	theirs: TrucoCard | null;
	myTricks: number;
	theirTricks: number;
	myLabel: string;
	theirLabel: string;
}

/** Mesa de truco: carta do adversário em cima, vazas no meio e a sua embaixo. */
export function TrucoTable({ mine, theirs, myTricks, theirTricks, myLabel, theirLabel }: TrucoTableProps) {
	return (
		<View className="bg-space-surface/80 border-2 border-space-border rounded-3xl px-4 py-3 flex-row items-center justify-between">
			<View className="items-center gap-1.5">
				{theirs ? <TrucoCardFace card={theirs} size="table" /> : <TrucoEmptySlot label="—" />}
				<Text className="text-slate-400 text-[10px] font-bold tracking-widest">{theirLabel}</Text>
			</View>

			<View className="items-center">
				<Text className="text-slate-500 text-[10px] font-bold tracking-widest">VAZAS</Text>
				<View className="flex-row items-center gap-2 mt-1">
					<Text className="text-pastel-rose font-black text-xl">{myTricks}</Text>
					<Text className="text-slate-600 text-xs font-bold">x</Text>
					<Text className="text-pastel-mint font-black text-xl">{theirTricks}</Text>
				</View>
			</View>

			<View className="items-center gap-1.5">
				{mine ? <TrucoCardFace card={mine} size="table" /> : <TrucoEmptySlot label="—" />}
				<Text className="text-slate-400 text-[10px] font-bold tracking-widest">{myLabel}</Text>
			</View>
		</View>
	);
}

export interface TrucoHandProps {
	hand: TrucoCard[];
	/** `false` bloqueia o toque (vez do outro, truco pendente, mão fechada). */
	interactive: boolean;
	onPressCard: (card: TrucoCard) => void;
}

/** Mão do jogador: três posições fixas, com tracejado nas cartas já jogadas. */
export function TrucoHand({ hand, interactive, onPressCard }: TrucoHandProps) {
	return (
		<View className="flex-row justify-center gap-3">
			{hand.map((card) => (
				<Pressable
					key={card.id}
					onPress={() => onPressCard(card)}
					disabled={!interactive}
					className={`${interactive ? 'active:scale-95' : 'opacity-50'}`}
				>
					<TrucoCardFace card={card} />
				</Pressable>
			))}
			{Array.from({ length: 3 - hand.length }).map((_, index) => (
				<View key={`empty-${index}`} className="w-16 h-24 rounded-xl border-2 border-dashed border-space-border/60" />
			))}
		</View>
	);
}
