import { GAME_DETAILS } from '@/constants/gameDetails';
import { GameItem } from '@/constants/games';
import { Linking, Modal, Pressable, ScrollView, Text, View } from 'react-native';

type Props = {
	game: GameItem | null;
	onClose: () => void;
};

export function GameDetailsModal({ game, onClose }: Props) {
	const details = game ? GAME_DETAILS[game.id] : null;

	return (
		<Modal visible={!!game} transparent animationType="fade" onRequestClose={onClose}>
			<View className="flex-1 items-center justify-center px-4 py-10">
				<Pressable
					className="absolute inset-0 bg-space-deep/85"
					onPress={onClose}
					accessibilityRole="button"
					accessibilityLabel="Fechar detalhes"
				/>

				{game && details && (
					<View
						className="w-full max-w-md max-h-full bg-space-surface border rounded-3xl overflow-hidden"
						style={{ borderColor: `${game.accentColor}66` }}
					>
						<View className="flex-row items-center gap-3 px-5 pt-4 pb-3">
							<View
								className="w-10 h-10 rounded-xl items-center justify-center"
								style={{ backgroundColor: `${game.accentColor}22` }}
							>
								<Text className="text-lg">{game.emoji}</Text>
							</View>

							<View className="flex-1">
								<Text className="text-slate-100 text-lg font-extrabold" numberOfLines={1}>
									{game.title}
								</Text>
								<Text className="text-slate-400 text-[11px] font-semibold" numberOfLines={1}>
									{game.players}
								</Text>
							</View>

							<Pressable
								onPress={onClose}
								className="w-9 h-9 rounded-full bg-space-bg border border-space-border items-center justify-center active:opacity-70"
								accessibilityRole="button"
								accessibilityLabel="Fechar"
							>
								<Text className="text-slate-300 font-bold text-sm">✕</Text>
							</Pressable>
						</View>

						<View className="h-px bg-space-border" />

						<ScrollView
							className="px-5"
							contentContainerStyle={{ paddingTop: 16, paddingBottom: 24 }}
							showsVerticalScrollIndicator
						>
							<Text
								className="text-[13px] font-semibold mb-4"
								style={{ color: game.accentColor }}
							>
								{game.subtitle}
							</Text>

							<Text className="text-slate-300 text-[13px] leading-5">{details.about}</Text>

							<Text className="text-slate-100 text-sm font-extrabold mt-5 mb-2">
								Regras principais
							</Text>

							<View className="gap-2">
								{details.rules.map((rule) => (
									<View key={rule} className="flex-row gap-2">
										<View
											className="w-1.5 h-1.5 rounded-full mt-1.5"
											style={{ backgroundColor: game.accentColor }}
										/>
										<Text className="flex-1 text-slate-400 text-[13px] leading-5">{rule}</Text>
									</View>
								))}
							</View>

							<Text className="text-slate-100 text-sm font-extrabold mt-6 mb-2">Links úteis</Text>

							<View className="gap-2">
								{details.links.map((link) => (
									<Pressable
										key={link.url}
										onPress={() => Linking.openURL(link.url)}
										className="flex-row items-center justify-between bg-space-bg border border-space-border rounded-xl px-3 py-2.5 active:opacity-70"
										accessibilityRole="link"
										accessibilityLabel={link.label}
									>
										<Text className="flex-1 text-[13px] font-semibold text-pastel-sky" numberOfLines={2}>
											{link.label}
										</Text>
										<Text className="text-pastel-sky text-xs font-bold ml-2">↗</Text>
									</Pressable>
								))}
							</View>
						</ScrollView>
					</View>
				)}
			</View>
		</Modal>
	);
}
