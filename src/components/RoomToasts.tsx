import { useRoom } from '@/net/room/roomContext';
import { Pressable, Text, View } from 'react-native';

/** Avisos da sala (alguém entrou, mudou de jogo) por cima de qualquer tela. */
export function RoomToasts() {
	const room = useRoom();

	if (room.toasts.length === 0) return null;

	return (
		<View pointerEvents="box-none" className="absolute left-0 right-0 top-14 items-center gap-2 px-4">
			{room.toasts.map((toast) => (
				<Pressable
					key={toast.id}
					onPress={() => room.dismissToast(toast.id)}
					accessibilityRole="button"
					className="bg-space-surface border border-pastel-lavender/50 rounded-xl px-4 py-2.5 flex-row items-center gap-2 max-w-md"
				>
					<Text className="text-pastel-lavender text-xs">📶</Text>
					<Text className="text-slate-100 text-xs font-bold flex-shrink">{toast.text}</Text>
				</Pressable>
			))}
		</View>
	);
}
