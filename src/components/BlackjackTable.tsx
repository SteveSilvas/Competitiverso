import { VinteUmCard, handTotal, isRedSuit, suitSymbol } from '@/engines/vinte-um/vinteUmEngine';
import { Text, View } from 'react-native';

export function BlackjackCardFace({ card }: { card: VinteUmCard }) {
	const red = isRedSuit(card.suit);

	return (
		<View className="w-14 h-20 rounded-xl bg-slate-100 border-2 border-space-border items-center justify-center">
			<Text className={`font-black text-lg ${red ? 'text-rose-600' : 'text-slate-900'}`}>{card.rank}</Text>
			<Text className={`font-bold text-base ${red ? 'text-rose-600' : 'text-slate-900'}`}>
				{suitSymbol(card.suit)}
			</Text>
		</View>
	);
}

export function BlackjackCardBack() {
	return (
		<View className="w-14 h-20 rounded-xl bg-pastel-lavender/20 border-2 border-pastel-lavender/50 items-center justify-center">
			<Text className="text-pastel-lavender font-black text-lg">?</Text>
		</View>
	);
}

interface BlackjackHandProps {
	label: string;
	hand: VinteUmCard[];
	/** Esconde as cartas depois da primeira (mão da banca durante a rodada). */
	hideAfterFirst?: boolean;
	/** Cor do total quando a mão não estourou. */
	tone: 'rose' | 'mint' | 'sky';
	/** Total calculado pelo host; ausente quando o convidado não deve ver. */
	shownTotal?: number | null;
}

const TONE: Record<'rose' | 'mint' | 'sky', string> = {
	rose: 'text-pastel-rose',
	mint: 'text-pastel-mint',
	sky: 'text-pastel-sky',
};

/** Mão do 21 com o total embaixo, usada na mesa local e na partida por Bluetooth. */
export function BlackjackHand({ label, hand, hideAfterFirst = false, tone, shownTotal }: BlackjackHandProps) {
	const points = shownTotal ?? handTotal(hand).total;
	const busted = points > 21;

	return (
		<View className="items-center">
			<Text className="text-slate-400 text-[10px] font-bold tracking-widest mb-2">{label.toUpperCase()}</Text>
			<View className="flex-row flex-wrap justify-center gap-2">
				{hand.map((card, index) =>
					hideAfterFirst && index > 0 ? (
						<BlackjackCardBack key={card.id} />
					) : (
						<BlackjackCardFace key={card.id} card={card} />
					)
				)}
			</View>
			<View className="flex-row items-center gap-2 mt-2">
				<Text className="text-slate-500 text-[10px] font-bold tracking-widest">TOTAL</Text>
				<Text className={`font-black text-lg ${busted ? 'text-pastel-coral' : TONE[tone]}`}>
					{hideAfterFirst ? `${points} + ?` : points}
					{busted ? ' (estourou)' : ''}
				</Text>
			</View>
		</View>
	);
}
