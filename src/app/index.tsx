import { GAMES_CATALOG, GameItem } from '@/constants/games';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import {
	FlatList,
	Pressable,
	SafeAreaView,
	Text,
	View,
	useWindowDimensions,
} from 'react-native';

const LOGO_SOURCE = require('../../assets/images/icon.jpg');

export default function HomeScreen() {
	const { width } = useWindowDimensions();

	// Adapta o número de colunas: Desktop (>900px) = 4, Tablet (>600px) = 3, Mobile = 2
	const numColumns = width >= 900 ? 4 : width >= 600 ? 3 : 2;
	const maxContainerWidth = 1100;
	const effectiveWidth = Math.min(width, maxContainerWidth);
	const gap = 14;
	const horizontalPadding = 20;
	const cardWidth =
		(effectiveWidth - horizontalPadding * 2 - gap * (numColumns - 1)) / numColumns;

	const handleSelectGame = (game: GameItem) => {
		if (!game.available) return;
		router.push(game.route as any);
	};

	const renderGameCard = ({ item }: { item: GameItem }) => (
		<Pressable
			onPress={() => handleSelectGame(item)}
			disabled={!item.available}
			style={{
				width: cardWidth,
				borderColor: item.available ? `${item.accentColor}66` : '#364056',
			}}
			className={`bg-space-surface rounded-2xl p-4 border-[1.5px] justify-between min-h-[172px] ${item.available ? 'active:scale-[0.98] active:opacity-85' : 'opacity-55'
				}`}
		>
			{/* Topo do Card: Ícone do Jogo + Badge de Status */}
			<View className="flex-row justify-between items-center mb-3">
				<View
					style={{ backgroundColor: `${item.accentColor}22` }}
					className="w-11 h-11 rounded-xl items-center justify-center"
				>
					<Text className="text-2xl">{item.emoji}</Text>
				</View>

				<View
					className={`px-2.5 py-1 rounded-lg ${item.available ? 'bg-pastel-mint/20' : 'bg-space-bg'
						}`}
				>
					<Text
						className={`text-[10px] font-extrabold tracking-wider ${item.available ? 'text-pastel-mint' : 'text-slate-400'
							}`}
					>
						{item.available ? 'JOGAR' : 'EM BREVE'}
					</Text>
				</View>
			</View>

			{/* Título e Descrição */}
			<View>
				<Text className="text-slate-100 text-[17px] font-bold mb-1">
					{item.title}
				</Text>
				<Text className="text-slate-400 text-[13px] leading-[18px] mb-3" numberOfLines={2}>
					{item.subtitle}
				</Text>
			</View>

			{/* Rodapé: Quantidade de Jogadores */}
			<View className="border-t border-space-border/80 pt-2.5">
				<Text className="text-slate-400 text-xs font-medium">
					👥 {item.players}
				</Text>
			</View>
		</Pressable>
	);

	return (
		<SafeAreaView className="flex-1 bg-space-bg items-center">
			<View style={{ maxWidth: maxContainerWidth }} className="flex-1 w-full px-5 pt-4">
				{/* Cabeçalho com Logo Pastel e Ranking */}
				<View className="flex-row justify-between items-center mb-6">
					<View className="flex-row items-center gap-3">
						<View className="w-14 h-14 rounded-2xl bg-space-surface border border-space-border items-center justify-center overflow-hidden">
							<Image
								source={LOGO_SOURCE}
								style={{ width: 48, height: 48 }}
								contentFit="contain"
							/>
						</View>

						<View>
							<Text className="text-pastel-lavender text-[11px] font-bold tracking-[1.5px] mb-0.5">
								ARENA DIGITAL
							</Text>
							<Text className="text-slate-50 text-2xl sm:text-3xl font-extrabold">
								Competitiverso
							</Text>
						</View>
					</View>

					<Pressable className="bg-space-surface px-3.5 py-2 rounded-full border border-pastel-coral/40 active:opacity-80">
						<Text className="text-pastel-coral text-xs font-bold">
							🏆 Ranking
						</Text>
					</Pressable>
				</View>

				{/* Subtítulo da Seção */}
				<Text className="text-slate-300 text-base font-semibold mb-3.5">
					Escolha sua mesa
				</Text>

				{/* Grid Responsiva de Jogos */}
				<FlatList
					key={numColumns}
					data={GAMES_CATALOG}
					keyExtractor={(item) => item.id}
					renderItem={renderGameCard}
					numColumns={numColumns}
					columnWrapperStyle={{ gap }}
					contentContainerStyle={{ gap: 14, paddingBottom: 32 }}
					showsVerticalScrollIndicator={false}
				/>
			</View>
		</SafeAreaView>
	);
}