import { GAMES_CATALOG } from '@/constants/games';
import { entryMode } from '@/constants/gameModes';
import { resolveLocalMode, useGameModePreference } from '@/hooks/useGameModePreference';
import { recordMatch } from '@/storage/history';
import { colors } from '@/theme/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Pressable, Text, View } from 'react-native';

export type VictoryOutcome = 'win' | 'loss' | 'draw';

type Props = {
	visible: boolean;
	outcome: VictoryOutcome;
	/** Quem venceu (ex.: "Você venceu!", "Jogador 2 (Menta) venceu"). */
	title: string;
	subtitle?: string;
	detail?: string;
	/** Cor da borda fina: padrão é verde (vitória) / vermelho (derrota) / cinza (empate). */
	accentColor?: string;
	primaryLabel?: string;
	kicker?: string;
	/** Texto do botão que só fecha o resultado e deixa a mesa à vista. */
	dismissLabel?: string;
	onPrimary: () => void;
};

const GLYPH: Record<VictoryOutcome, string> = {
	win: '★',
	loss: '✕',
	draw: '◎',
};

const KICKER: Record<VictoryOutcome, string> = {
	win: 'VITÓRIA',
	loss: 'DERROTA',
	draw: 'EMPATE',
};

export function VictoryModal({
	visible,
	outcome,
	title,
	subtitle,
	detail,
	accentColor,
	primaryLabel = 'Jogar Novamente',
	kicker,
	dismissLabel = 'Ver tabuleiro',
	onPrimary,
}: Props) {
	const [dismissed, setDismissed] = useState(false);
	const [scale] = useState(() => new Animated.Value(0.94));
	const recordedRef = useRef(false);
	const pathname = usePathname();
	const { mode: modeParam } = useLocalSearchParams<{ mode?: string }>();
	const preferredMode = useGameModePreference();

	useEffect(() => {
		// Ao reiniciar a partida o modal volta a poder aparecer no próximo fim de jogo
		// eslint-disable-next-line react-hooks/set-state-in-effect
		if (!visible) setDismissed(false);
	}, [visible]);

	const show = visible && !dismissed;

	useEffect(() => {
		if (!show) return;
		scale.setValue(0.94);
		Animated.timing(scale, { toValue: 1, duration: 160, useNativeDriver: true }).start();
	}, [show, scale]);

	useEffect(() => {
		if (!visible) {
			recordedRef.current = false;
			return;
		}
		if (recordedRef.current) return;
		recordedRef.current = true;

		const slug = pathname.split('/').filter(Boolean)[0];
		const online = pathname.split('/').includes('online');
		// Versus e solo não entram no ranking: um não tem "você" e o outro
		// termina sempre em derrota, o que falsearia o aproveitamento.
		const localMode = online ? null : resolveLocalMode(slug, modeParam, entryMode(slug, preferredMode));
		if (localMode === 'versus' || localMode === 'solo') return;

		const game = GAMES_CATALOG.find((item) => item.route === `/${slug}`);
		if (!game) return;

		const mode = online ? 'online' : 'bot';
		recordMatch({
			gameId: game.id,
			gameTitle: game.title,
			outcome,
			mode,
			at: Date.now(),
		}).catch(() => {});
	}, [visible, outcome, pathname, modeParam, preferredMode]);

	const accent =
		accentColor ?? (outcome === 'win' ? colors.win : outcome === 'loss' ? colors.loss : colors.textSecondary);
	const close = () => setDismissed(true);
	const goHome = () => {
		close();
		router.replace('/');
	};

	return (
		<Modal visible={show} transparent animationType="none" onRequestClose={close}>
			<View className="flex-1 items-center justify-center px-6">
				<Pressable
					className="absolute inset-0 bg-space-deep/85"
					onPress={close}
					accessibilityRole="button"
					accessibilityLabel="Fechar resultado"
				/>

				<Animated.View
					style={{ width: '100%', maxWidth: 384, transform: [{ scale }] }}
				>
					<View
						className="w-full items-center bg-space-surface rounded-3xl px-5 pt-6 pb-4"
						style={{ borderWidth: 1, borderColor: accent }}
					>
						<View
							className="w-14 h-14 rounded-full items-center justify-center"
							style={{ backgroundColor: `${accent}22`, borderWidth: 1, borderColor: `${accent}66` }}
						>
							<Text className="text-2xl font-black" style={{ color: accent }}>
								{GLYPH[outcome]}
							</Text>
						</View>

						<Text className="text-[10px] font-black tracking-[2px] mt-4" style={{ color: accent }}>
							{kicker ?? KICKER[outcome]}
						</Text>

						<Text className="text-slate-100 text-xl font-black text-center mt-1">{title}</Text>

						{subtitle && (
							<Text className="text-slate-400 text-xs font-semibold text-center mt-1.5">{subtitle}</Text>
						)}

						{detail && (
							<Text className="text-slate-300 text-xs text-center mt-3 leading-5">{detail}</Text>
						)}

						<Pressable
							onPress={onPrimary}
							className="w-full mt-5 py-3.5 rounded-2xl items-center active:opacity-85"
							style={{ backgroundColor: accent }}
							accessibilityRole="button"
						>
							<Text className="text-space-deep font-extrabold text-sm">{primaryLabel}</Text>
						</Pressable>

						<View className="flex-row items-center w-full mt-2 gap-2">
							<Pressable
								testID="victory-home"
								onPress={goHome}
								className="flex-row items-center gap-1.5 px-3 py-2.5 rounded-2xl border border-space-border active:opacity-70"
								accessibilityRole="button"
							>
								<MaterialCommunityIcons name="arrow-left" size={13} color={colors.textSecondary} />
								<Text className="text-slate-400 font-bold text-xs">Início</Text>
							</Pressable>

							<Pressable
								onPress={close}
								className="flex-1 py-2.5 items-center active:opacity-70"
								accessibilityRole="button"
							>
								<Text className="text-slate-400 font-bold text-xs" numberOfLines={1}>
									{dismissLabel}
								</Text>
							</Pressable>
						</View>
					</View>
				</Animated.View>
			</View>
		</Modal>
	);
}
