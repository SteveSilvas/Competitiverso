import { GAMES_CATALOG, GameItem } from '@/constants/games';
import { useState } from 'react';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import {
	Platform,
	Pressable,
	ScrollView,
	Text,
	View,
	useWindowDimensions,
} from 'react-native';
import { ScreenContainer } from '@/components/ScreenContainer';

const LOGO_SOURCE = require('../../assets/images/logo.png');

const CARD_HEIGHT = 210;
const CARD_GAP = 14;
const HORIZONTAL_PADDING = 20;
const MAX_CONTAINER_WIDTH = 1100;

export default function HomeScreen() {
	const { width } = useWindowDimensions();
	// `useWindowDimensions` chega como 0 no primeiro render (SSR e, no web, antes
	// do primeiro resize). O onLayout do container devolve a largura real, então
	// o grid se ajusta sem depender de um evento de janela.
	const [containerWidth, setContainerWidth] = useState(0);
	const isWeb = Platform.OS === 'web';
	const layoutWidth = containerWidth || width;

	// Adapta o número de colunas: Desktop (>900px) = 4, Tablet (>600px) = 3, Mobile = 2
	const numColumns = layoutWidth >= 900 ? 4 : layoutWidth >= 600 ? 3 : 2;
	const effectiveWidth = Math.min(layoutWidth || 375, MAX_CONTAINER_WIDTH);
	const isCompact = layoutWidth > 0 && layoutWidth < 420;
	// No web a largura do card vem da classe `.game-card` (ver global.css).
	const cardWidth = Math.floor(
		(effectiveWidth - HORIZONTAL_PADDING * 2 - CARD_GAP * (numColumns - 1)) / numColumns
	);

	const handleSelectGame = (game: GameItem) => {
		if (!game.available) return;
		router.push(game.route as any);
	};

	const renderGameCard = (item: GameItem) => (
		<Pressable
			key={item.id}
			onPress={() => handleSelectGame(item)}
			disabled={!item.available}
			accessibilityRole="button"
			accessibilityState={{ disabled: !item.available }}
			style={{
				width: isWeb ? undefined : cardWidth,
				minHeight: CARD_HEIGHT,
				borderColor: item.available ? `${item.accentColor}80` : '#364056',
			}}
			className={`bg-space-surface rounded-2xl p-4 border-[1.5px] ${isWeb ? 'game-card' : ''} ${item.available ? 'active:scale-[0.98] active:opacity-90' : 'opacity-60'
				}`}
		>
			{/* Topo do Card: Ícone do Jogo + Badge de Status */}
			<View className="flex-row justify-between items-center">
				<View
					style={{ backgroundColor: `${item.accentColor}22` }}
					className="w-11 h-11 rounded-xl items-center justify-center"
				>
					<Text className="text-[22px] leading-[26px]">{item.emoji}</Text>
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

			{/* Título e Descrição — alturas reservadas para todos os cards ficarem idênticos */}
			<View className="flex-1 justify-center mt-3">
				<Text
					numberOfLines={2}
					className="text-slate-100 text-[16px] font-bold"
					style={{ lineHeight: 22, minHeight: 44 }}
				>
					{item.title}
				</Text>
				<Text
					numberOfLines={2}
					className="text-slate-400 text-[13px] mt-1"
					style={{ lineHeight: 18, minHeight: 36 }}
				>
					{item.subtitle}
				</Text>
			</View>

			{/* Rodapé: Quantidade de Jogadores */}
			<View className="border-t border-space-border pt-2.5 mt-3">
				<Text numberOfLines={1} className="text-slate-400 text-[11px] font-semibold">
					{item.players}
				</Text>
			</View>
		</Pressable>
	);

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View
				style={{ maxWidth: MAX_CONTAINER_WIDTH }}
				className="flex-1 w-full self-center px-5 pt-4"
				onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
			>
				{/* Cabeçalho com Logo Pastel e Ranking */}
				<View className="flex-row justify-between items-center mb-6">
					<View className="flex-row items-center gap-3 flex-1 mr-3">
						<View
							className={`rounded-2xl bg-space-surface border border-space-border items-center justify-center overflow-hidden ${isCompact ? 'w-12 h-12' : 'w-14 h-14'
								}`}
						>
							<Image
								source={LOGO_SOURCE}
								style={{ width: isCompact ? 40 : 48, height: isCompact ? 40 : 48 }}
								contentFit="contain"
							/>
						</View>

						<View className="flex-1">
							<Text className="text-pastel-lavender text-[11px] font-bold tracking-[1.5px] mb-0.5">
								ARENA DIGITAL
							</Text>
							<Text
								numberOfLines={1}
								className="text-slate-50 font-extrabold text-lg sm:text-2xl md:text-3xl"
							>
								Competitiverso
							</Text>
						</View>
					</View>

					<Pressable
						className={`bg-space-surface rounded-full border border-pastel-coral/40 active:opacity-80 shrink-0 ${isCompact ? 'px-2.5 py-1.5' : 'px-3.5 py-2'
							}`}
					>
						<Text className={`text-pastel-coral font-bold ${isCompact ? 'text-[11px]' : 'text-xs'}`}>
							🏆 Ranking
						</Text>
					</Pressable>
				</View>

				{/* Subtítulo da Seção */}
				<Text className="text-slate-300 text-base font-semibold mb-3.5">
					Escolha sua mesa
				</Text>

				{/* Grid Responsiva de Jogos */}
				{Platform.OS === 'web' ? (
					// No navegador quem rola é o documento: assim o pull-to-refresh do
					// celular funciona. Um container com scroll próprio bloquearia o gesto.
					<View className="flex-row flex-wrap" style={{ gap: CARD_GAP, paddingBottom: 32 }}>
						{GAMES_CATALOG.map((game) => renderGameCard(game))}
					</View>
				) : (
					<ScrollView
						contentContainerStyle={{
							flexDirection: 'row',
							flexWrap: 'wrap',
							gap: CARD_GAP,
							paddingBottom: 32,
						}}
						showsVerticalScrollIndicator={false}
					>
						{GAMES_CATALOG.map((game) => renderGameCard(game))}
					</ScrollView>
				)}
				<Pressable
					onPress={() => router.push('/privacidade')}
					className="self-center py-2 active:opacity-60"
				>
					<Text className="text-slate-500 text-xs font-semibold">Política de Privacidade</Text>
				</Pressable>
			</View>
		</ScreenContainer>
	);
}