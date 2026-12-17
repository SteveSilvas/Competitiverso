import { GAMES_CATALOG, GameItem } from '@/constants/games';
import { router } from 'expo-router';
import {
	FlatList,
	Pressable,
	SafeAreaView,
	StyleSheet,
	Text,
	View,
	useWindowDimensions,
} from 'react-native';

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
			style={({ pressed }) => [
				styles.card,
				{
					width: cardWidth,
					borderColor: item.available ? item.accentColor + '55' : '#262B36',
					opacity: !item.available ? 0.55 : pressed ? 0.85 : 1,
					transform: [{ scale: pressed && item.available ? 0.98 : 1 }],
				},
			]}
		>
			<View style={styles.cardHeader}>
				<View style={[styles.iconBadge, { backgroundColor: item.accentColor + '22' }]}>
					<Text style={styles.emoji}>{item.emoji}</Text>
				</View>

				<View
					style={[
						styles.statusBadge,
						{ backgroundColor: item.available ? '#10B98122' : '#37415155' },
					]}
				>
					<Text
						style={[
							styles.statusText,
							{ color: item.available ? '#34D399' : '#9CA3AF' },
						]}
					>
						{item.available ? 'JOGAR' : 'EM BREVE'}
					</Text>
				</View>
			</View>

			<Text style={styles.cardTitle}>{item.title}</Text>
			<Text style={styles.cardSubtitle} numberOfLines={2}>
				{item.subtitle}
			</Text>

			<View style={styles.cardFooter}>
				<Text style={styles.playersText}>👥 {item.players}</Text>
			</View>
		</Pressable>
	);

	return (
		<SafeAreaView style={styles.safeArea}>
			<View style={[styles.container, { maxWidth: maxContainerWidth }]}>
				<View style={styles.header}>
					<View>
						<Text style={styles.brandTag}>ARENA DIGITAL</Text>
						<Text style={styles.title}>Competitiverso</Text>
					</View>
					<View style={styles.profilePill}>
						<Text style={styles.profileText}>🏆 Ranking</Text>
					</View>
				</View>

				<Text style={styles.sectionTitle}>Escolha sua mesa</Text>

				<FlatList
					key={numColumns} // Força re-render limpo ao redimensionar janela no desktop
					data={GAMES_CATALOG}
					keyExtractor={(item) => item.id}
					renderItem={renderGameCard}
					numColumns={numColumns}
					columnWrapperStyle={{ gap }}
					contentContainerStyle={styles.listContent}
					showsVerticalScrollIndicator={false}
				/>
			</View>
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	safeArea: {
		flex: 1,
		backgroundColor: '#0F131A',
		alignItems: 'center',
	},
	container: {
		flex: 1,
		width: '100%',
		paddingHorizontal: 20,
		paddingTop: 16,
	},
	header: {
		flexDirection: 'row',
		justifyContent: 'space-between',
		alignItems: 'center',
		marginBottom: 24,
	},
	brandTag: {
		color: '#60A5FA',
		fontSize: 11,
		fontWeight: '700',
		letterSpacing: 1.5,
		marginBottom: 2,
	},
	title: {
		color: '#F9FAFB',
		fontSize: 28,
		fontWeight: '800',
	},
	profilePill: {
		backgroundColor: '#1A202C',
		paddingHorizontal: 14,
		paddingVertical: 8,
		borderRadius: 20,
		borderWidth: 1,
		borderColor: '#2D3748',
	},
	profileText: {
		color: '#FBBF24',
		fontSize: 13,
		fontWeight: '700',
	},
	sectionTitle: {
		color: '#D1D5DB',
		fontSize: 16,
		fontWeight: '600',
		marginBottom: 14,
	},
	listContent: {
		gap: 14,
		paddingBottom: 32,
	},
	card: {
		backgroundColor: '#161B24',
		borderRadius: 16,
		padding: 16,
		borderWidth: 1.5,
		justifyContent: 'space-between',
		minHeight: 165,
	},
	cardHeader: {
		flexDirection: 'row',
		justifyContent: 'space-between',
		alignItems: 'center',
		marginBottom: 12,
	},
	iconBadge: {
		width: 44,
		height: 44,
		borderRadius: 12,
		alignItems: 'center',
		justifyContent: 'center',
	},
	emoji: {
		fontSize: 22,
	},
	statusBadge: {
		paddingHorizontal: 8,
		paddingVertical: 4,
		borderRadius: 8,
	},
	statusText: {
		fontSize: 10,
		fontWeight: '800',
		letterSpacing: 0.5,
	},
	cardTitle: {
		color: '#F3F4F6',
		fontSize: 17,
		fontWeight: '700',
		marginBottom: 4,
	},
	cardSubtitle: {
		color: '#9CA3AF',
		fontSize: 13,
		lineHeight: 18,
		marginBottom: 12,
	},
	cardFooter: {
		borderTopWidth: 1,
		borderTopColor: '#222834',
		paddingTop: 10,
	},
	playersText: {
		color: '#9CA3AF',
		fontSize: 12,
		fontWeight: '500',
	},
});