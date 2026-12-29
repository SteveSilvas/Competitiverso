import { Text, View } from 'react-native';

/** Caixinha do placar da Cobrinha, usada na partida local e na sala. */
export function CobrinhaScoreBox({ label, value, color }: { label: string; value: number; color: string }) {
	return (
		<View className="flex-1 bg-space-surface border border-space-border rounded-2xl p-3 items-center">
			<Text className="text-slate-400 font-extrabold text-[10px]" numberOfLines={1}>
				{label.toUpperCase()}
			</Text>
			<Text className="text-xl font-black mt-1" style={{ color }}>
				{value}
			</Text>
		</View>
	);
}
