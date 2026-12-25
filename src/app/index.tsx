import { APK_DOWNLOAD_URL } from '@/constants/appLinks';
import { GAMES_CATALOG, GameItem } from '@/constants/games';
import { useState } from 'react';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import {
	Linking,
	Platform,
	Pressable,
	ScrollView,
	Text,
	View,
	useWindowDimensions,
} from 'react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { GameDetailsModal } from '@/components/GameDetailsModal';
import { GameModeSelector } from '@/components/GameModePicker';
import { NicknameModal } from '@/components/NicknameModal';
import { ProfileButton } from '@/components/ProfileButton';
import { RoomGameBanner } from '@/components/RoomGameBanner';
import { GameMode, supportsMode } from '@/constants/gameModes';
import { setPreferredMode, useGameModePreference } from '@/hooks/useGameModePreference';
import { useViewportSize } from '@/hooks/useViewportSize';
import { useRoom } from '@/net/room/roomContext';
import { AUTO_RECONNECT_ATTEMPTS } from '@/net/room/roomTypes';

const LOGO_SOURCE = require('../../assets/images/logo.png');

const CARD_GAP = 14;
const HORIZONTAL_PADDING = 20;
const MAX_CONTAINER_WIDTH = 1100;

export default function HomeScreen() {
	const { width } = useWindowDimensions();
	// `useWindowDimensions` chega como 0 no primeiro render (SSR e, no web, antes
	// do primeiro resize). O onLayout do container devolve a largura real, então
	// o grid se ajusta sem depender de um evento de janela.
	const [containerWidth, setContainerWidth] = useState(0);
	const { width: viewportWidth } = useViewportSize();
	const isWeb = Platform.OS === 'web';
	const layoutWidth = containerWidth || width;

	// Adapta o número de colunas: Desktop (>900px) = 4, Tablet (>600px) = 3, Mobile = 2
	const numColumns = layoutWidth >= 900 ? 4 : layoutWidth >= 600 ? 3 : 2;
	const effectiveWidth = Math.min(layoutWidth || 375, MAX_CONTAINER_WIDTH);
	const isCompact = layoutWidth > 0 && layoutWidth < 420;
	const headerWidth = viewportWidth || layoutWidth;
	const isHeaderNarrow = headerWidth > 0 && headerWidth < 390;
	const isVeryNarrow = headerWidth > 0 && headerWidth < 340;
	const logoSize = isHeaderNarrow ? 40 : headerWidth >= 768 ? 56 : 48;
	const logoImageSize = isHeaderNarrow ? 32 : headerWidth >= 768 ? 48 : 40;
	const titleFontSize = isVeryNarrow ? 13 : isHeaderNarrow ? 15 : headerWidth >= 768 ? 24 : headerWidth >= 420 ? 18 : 16;
	const kickerFontSize = isHeaderNarrow ? 10 : 11;
	// No web a largura do card vem da classe `.game-card` (ver global.css).
	const cardWidth = Math.floor(
		(effectiveWidth - HORIZONTAL_PADDING * 2 - CARD_GAP * (numColumns - 1)) / numColumns
	);

	const [detailsGame, setDetailsGame] = useState<GameItem | null>(null);
	// O modo escolhido aqui vale para todos os jogos: fica no store compartilhado.
	const gameMode = useGameModePreference();

	const room = useRoom();
	const inRoom = room.phase === 'HOSTING' || room.phase === 'CONNECTED';

	const networkMode = gameMode === 'bluetooth' || gameMode === 'lan';

	const handleModeChange = (next: GameMode) => {
		setPreferredMode(next);
		if (next === 'bluetooth' || next === 'lan') room.openModal();
	};

	const handleSelectGame = (game: GameItem) => {
		if (!game.available) return;

		const gameId = game.route.replace('/', '');
		const mode: GameMode = supportsMode(gameId, gameMode) ? gameMode : 'bot';

		if (mode === 'bluetooth' || mode === 'lan') {
			// A sala já existe: entrar no jogo avisa os outros participantes.
			room.selectTransport(mode);
			room.enterGame(gameId);
			router.push(`${game.route}/online` as any);
			return;
		}

		router.push({ pathname: game.route as any, params: { mode } });
	};

	const renderGameCard = (item: GameItem, onShowDetails: (game: GameItem) => void) => (
		<View
			key={item.id}
			style={{
				width: isWeb ? undefined : cardWidth,
				borderColor: item.available ? `${item.accentColor}80` : '#364056',
			}}
			className={`bg-space-surface rounded-2xl border-[1.5px] overflow-hidden ${isWeb ? 'game-card' : ''} ${item.available ? '' : 'opacity-60'
				}`}
		>
			<Pressable
				onPress={() => handleSelectGame(item)}
				disabled={!item.available}
				accessibilityRole="button"
				accessibilityLabel={`${item.title}, ${item.players}`}
				accessibilityState={{ disabled: !item.available }}
				className={item.available ? 'active:scale-[0.98] active:opacity-90' : ''}
			>
				{/* Imagem do Jogo */}
				<View
					style={{ backgroundColor: `${item.accentColor}14`, aspectRatio: 1.55 }}
					className="w-full items-center justify-center"
				>
					{item.image ? (
						<Image
							source={item.image}
							style={{ width: '100%', height: '100%' }}
							contentFit="cover"
							transition={200}
						/>
					) : (
						<View
							style={{ backgroundColor: `${item.accentColor}26` }}
							className={`rounded-full items-center justify-center ${isCompact ? 'w-16 h-16' : 'w-20 h-20'
								}`}
						>
							<Text style={{ fontSize: isCompact ? 34 : 42, lineHeight: isCompact ? 42 : 52 }}>
								{item.emoji}
							</Text>
						</View>
					)}

					{!item.available && (
						<View className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-space-bg/80">
							<Text className="text-slate-300 text-[10px] font-extrabold tracking-wider">
								EM BREVE
							</Text>
						</View>
					)}
				</View>

				{/* Título e quantidade de jogadores */}
				<View className="px-3.5 pt-3 pb-2">
					<Text
						numberOfLines={2}
						className="text-slate-100 text-[15px] font-bold"
						style={{ lineHeight: 21, minHeight: 42 }}
					>
						{item.title}
					</Text>
					<View className="flex-row items-center gap-1.5 mt-1.5">
						<View className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: item.accentColor }} />
						<Text numberOfLines={1} className="text-slate-400 text-[11px] font-semibold">
							{item.players}
						</Text>
					</View>
				</View>
			</Pressable>

			<View className="px-3.5 pb-3">
				<Pressable
					onPress={() => onShowDetails(item)}
					accessibilityRole="button"
					accessibilityLabel={`Detalhes de ${item.title}`}
					className="py-1.5 rounded-lg bg-space-bg border border-space-border items-center active:opacity-70"
				>
					<Text className="text-[10px] font-bold" style={{ color: item.accentColor }}>
						Ver detalhes
					</Text>
				</Pressable>
			</View>
		</View>
	);

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View
				style={{ maxWidth: MAX_CONTAINER_WIDTH }}
				className="flex-1 w-full self-center px-5 pt-4"
				onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
			>
				{/* Cabeçalho com logo, seletor de modo e perfil */}
				<View className="flex-row justify-between items-start mb-4">
					<View className="flex-row items-center flex-1 mr-2" style={{ gap: isHeaderNarrow ? 6 : 12 }}>
						<View
							className="rounded-2xl bg-space-surface border border-space-border items-center justify-center overflow-hidden"
							style={{ width: logoSize, height: logoSize }}
						>
							<Image
								source={LOGO_SOURCE}
								style={{ width: logoImageSize, height: logoImageSize }}
								contentFit="contain"
							/>
						</View>

						<View className="flex-1">
							<Text
								className="text-pastel-lavender font-bold tracking-[1.5px] mb-0.5"
								style={{ fontSize: kickerFontSize }}
							>
								ARENA DIGITAL
							</Text>
							<Text
								numberOfLines={1}
								className="text-slate-50 font-extrabold"
								style={{ fontSize: titleFontSize }}
							>
								Competitiverso
							</Text>
						</View>
					</View>
					<View className="flex-row items-start gap-2 shrink-0">
						<GameModeSelector
							mode={gameMode}
							onChange={handleModeChange}
							variant="hex"
							compact={isHeaderNarrow}
						/>
						<ProfileButton
							name={room.nickname}
							onPress={() => router.push('/perfil')}
							compact={isHeaderNarrow}
						/>
					</View>
				</View>

				{/* Modo de jogo: a escolha vale para qualquer jogo do catálogo */}
				<View className="mb-5">
					<Text className="text-slate-500 text-[11px] px-1">
						{networkMode
							? inRoom
								? `Sala ${room.code} com ${room.participants.length} participante(s). Toque em um jogo para começar.`
								: room.canReconnect
									? 'A conexão caiu. Tentando voltar para a sala.'
									: gameMode === 'lan'
										? 'Crie ou entre numa sala pelo Wi-Fi para jogar cada um no seu celular.'
										: 'Crie ou entre numa sala para jogar cada um no seu celular.'
							: gameMode === 'versus'
								? 'Vale para os jogos com dois jogadores no mesmo aparelho; nos outros abre contra o bot.'
								: gameMode === 'solo'
									? 'Partida solo existe só na Cobrinha; nos outros jogos abre contra o bot.'
									: 'Vale para todos os jogos do catálogo.'}
					</Text>

					{networkMode && inRoom && (
						<View className="mt-2 flex-row items-center gap-2 bg-space-surface border border-pastel-lavender/40 rounded-xl px-3 py-2.5">
							<Text className="text-pastel-lavender text-sm">📶</Text>
							<View className="flex-1">
								<Text className="text-slate-100 text-xs font-extrabold">Sala {room.code}</Text>
								<Text className="text-slate-400 text-[10px] mt-0.5">
									{room.participants.map((participant) => participant.name).join(' · ')}
								</Text>
							</View>
							<Pressable
								onPress={room.openModal}
								accessibilityRole="button"
								className="bg-space-bg border border-space-border px-3 py-1.5 rounded-lg active:opacity-75"
							>
								<Text className="text-slate-200 text-[10px] font-bold">Abrir sala</Text>
							</Pressable>
						</View>
					)}
					{networkMode && !inRoom && room.canReconnect && (
						<View className="mt-2 flex-row items-center gap-2 bg-space-surface border border-pastel-coral/40 rounded-xl px-3 py-2.5">
							<Text className="text-pastel-coral text-sm">📴</Text>
							<View className="flex-1">
								<Text className="text-slate-100 text-xs font-extrabold">Conexão caiu</Text>
								<Text className="text-slate-400 text-[10px] mt-0.5">
									{room.reconnectStatus === 'trying'
										? `Tentando reconectar… (${room.reconnectAttempt}/${AUTO_RECONNECT_ATTEMPTS})`
										: room.reconnectStatus === 'failed'
											? 'Não foi possível reconectar automaticamente.'
											: 'Tentando voltar para a sala…'}
								</Text>
							</View>
							<Pressable
								onPress={room.openModal}
								accessibilityRole="button"
								className="bg-space-bg border border-space-border px-3 py-1.5 rounded-lg active:opacity-75"
							>
								<Text className="text-slate-200 text-[10px] font-bold">Abrir sala</Text>
							</Pressable>
						</View>
					)}
				</View>
				<RoomGameBanner />

				{/* No navegador o app também existe como APK: é o mesmo link do readme. */}
				{isWeb && (
					<Pressable
						onPress={() => void Linking.openURL(APK_DOWNLOAD_URL)}
						accessibilityRole="link"
						accessibilityLabel="Baixar o APK do Android"
						testID="baixar-apk"
						className="mb-4 self-start flex-row items-center gap-3 bg-space-surface border border-pastel-mint/50 rounded-xl px-3.5 py-2.5 active:opacity-75"
					>
						<Text className="text-base">📲</Text>
						<View>
							<Text className="text-slate-100 text-xs font-extrabold">Baixar o APK (Android)</Text>
							<Text className="text-slate-500 text-[10px] mt-0.5">Última versão, APK universal — ~130 MB</Text>
						</View>
					</Pressable>
				)}

				{/* Grid Responsiva de Jogos */}
				{Platform.OS === 'web' ? (
					// No navegador quem rola é o documento: assim o pull-to-refresh do
					// celular funciona. Um container com scroll próprio bloquearia o gesto.
					<View className="flex-row flex-wrap" style={{ gap: CARD_GAP, paddingBottom: 32 }}>
						{GAMES_CATALOG.map((game) => renderGameCard(game, setDetailsGame))}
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
						{GAMES_CATALOG.map((game) => renderGameCard(game, setDetailsGame))}
					</ScrollView>
				)}
				<View className="self-center items-center gap-1 py-2">
					<Pressable
						onPress={() => router.push('/ranking')}
						accessibilityRole="button"
						className="py-1 active:opacity-60"
					>
						<Text className="text-slate-500 text-xs font-semibold">Ranking e histórico</Text>
					</Pressable>
					<Pressable
						onPress={() => router.push('/ajuda')}
						accessibilityRole="button"
						className="py-1 active:opacity-60"
					>
						<Text className="text-slate-500 text-xs font-semibold">Como jogar com vários celulares</Text>
					</Pressable>
					<Pressable
						onPress={() => router.push('/privacidade')}
						accessibilityRole="button"
						className="py-1 active:opacity-60"
					>
						<Text className="text-slate-500 text-xs font-semibold">Política de Privacidade</Text>
					</Pressable>
				</View>

				{detailsGame && (
					<GameDetailsModal game={detailsGame} onClose={() => setDetailsGame(null)} />
				)}

				{room.nicknameReady && !room.nickname && !room.nicknameAsked && (
					<NicknameModal onSave={room.setNickname} onDismiss={room.skipNicknamePrompt} />
				)}
			</View>
		</ScreenContainer>
	);
}