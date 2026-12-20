import { GAMES_CATALOG, type GameItem } from '@/constants/games';
import { useRoom } from '@/net/room/roomContext';
import { colors } from '@/theme/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

/**
 * Jogo que a sala já montou e este aparelho ainda não abriu. O toast da sala
 * avisa uma vez só; o banner fica na tela até alguém tocar em *Ir para o jogo*.
 */
export function useWaitingGame(): GameItem | null {
	const room = useRoom();
	const pathname = usePathname();
	const game = GAMES_CATALOG.find((item) => item.id === room.gameId);

	if (!game || room.entered.includes(room.selfId)) return null;
	if (pathname === `${game.route}/online`) return null;

	return game;
}

export function RoomGameBanner() {
	const game = useWaitingGame();
	if (!game) return null;

	return (
		<View className="mb-4 flex-row items-center gap-2.5 bg-space-surface border border-pastel-mint/50 rounded-xl px-3 py-2.5">
			<MaterialCommunityIcons name="gamepad-variant-outline" size={18} color={colors.pastelMint} />
			<View className="flex-1">
				<Text className="text-slate-100 text-xs font-extrabold">A sala está em {game.title}</Text>
				<Text className="text-slate-400 text-[10px] mt-0.5">Entre para jogar junto.</Text>
			</View>
			<Pressable
				onPress={() => router.push(`${game.route}/online` as any)}
				accessibilityRole="button"
				accessibilityLabel={`Ir para ${game.title}`}
				className="bg-pastel-mint/15 border border-pastel-mint/50 px-3 py-1.5 rounded-lg active:opacity-75"
			>
				<Text className="text-pastel-mint text-[10px] font-extrabold">Ir para o jogo</Text>
			</Pressable>
		</View>
	);
}
