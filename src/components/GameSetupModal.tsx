import { colors } from '@/theme/colors';
import { ComponentRef, ReactNode, useEffect, useRef } from 'react';
import {
	Image,
	ImageSourcePropType,
	Modal,
	Pressable,
	ScrollView,
	Text,
	useWindowDimensions,
	View,
} from 'react-native';

/** Uma opção do carrossel: a arte, o nome e uma linha de apoio. */
export type SetupOption = {
	id: string;
	label: string;
	hint?: string;
	image?: ImageSourcePropType;
	/** Desenho no lugar da imagem, para opção que não tem arte pronta (as bordas da Cobrinha). */
	art?: ReactNode;
	/** Cor do cartão e do botão quando a opção está escolhida. */
	accent?: string;
};

type GameSetupModalProps = {
	visible: boolean;
	title: string;
	kicker?: string;
	subtitle?: string;
	options: SetupOption[];
	/** Opção marcada agora (quem manda é o pai, então o modal serve para qualquer jogo). */
	selectedId: string;
	onSelect: (id: string) => void;
	/** Trava a escolha: quem chama decide se salva, começa a partida ou só fecha. */
	onConfirm: () => void;
	confirmLabel?: string;
	/** Sem `onDismiss` o modal só sai pelo botão de confirmar. */
	onDismiss?: () => void;
	dismissLabel?: string;
	/**
	 * Ação principal acima do confirmar, quando há partida guardada: o confirmar
	 * vira a opção secundária ("começar do zero").
	 */
	resume?: { label: string; onPress: () => void; color?: string; testID?: string };
	accentColor?: string;
	testID?: string;
	/** Controles extras opcionais exibidos abaixo do carrossel (ex: rastro cintilante no Ovni). */
	children?: ReactNode;
};

const CARD_GAP = 10;

/**
 * Configuração do jogo antes de começar: um carrossel de opções com arte e um
 * botão que trava a escolha. O pai guarda o `selectedId`, então o modal não tem
 * estado próprio de seleção — é o mesmo componente para qualquer jogo.
 */
export function GameSetupModal({
	visible,
	title,
	kicker,
	subtitle,
	options,
	selectedId,
	onSelect,
	onConfirm,
	confirmLabel = 'Travar escolha',
	onDismiss,
	dismissLabel = 'Deixar como está',
	resume,
	accentColor,
	testID = 'game-setup',
	children,
}: GameSetupModalProps) {
	const { width } = useWindowDimensions();
	const cardWidth = Math.max(96, Math.min(124, Math.round(width * 0.28)));
	const step = cardWidth + CARD_GAP;

	const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
	const index = Math.max(
		0,
		options.findIndex((option) => option.id === selectedId),
	);
	const chosen = options[index];
	const accent = accentColor ?? chosen?.accent ?? colors.pastelLavender;

	// A escolha pode vir do teclado (ou de fora): mantém o cartão escolhido à vista.
	useEffect(() => {
		if (!visible) return;
		scroller.current?.scrollTo({ x: Math.max(0, index * step - 4), animated: true });
	}, [index, step, visible]);

	function walk(direction: -1 | 1) {
		const next = index + direction;
		if (next < 0 || next >= options.length) return;
		onSelect(options[next].id);
	}

	return (
		<Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onDismiss}>
			<View className="flex-1 items-center justify-center px-5">
				{onDismiss ? (
					<Pressable
						className="absolute inset-0 bg-space-deep/85"
						onPress={onDismiss}
						accessibilityRole="button"
						accessibilityLabel={dismissLabel}
					/>
				) : (
					<View className="absolute inset-0 bg-space-deep/85" />
				)}

				<View
					testID={testID}
					className="w-full max-w-sm bg-space-surface rounded-3xl px-4 pt-5 pb-4 items-center"
					style={{ borderWidth: 1, borderColor: `${accent}66` }}
				>
					<Text className="text-[10px] font-black tracking-[2px]" style={{ color: accent }}>
						{kicker ?? 'ANTES DE COMEÇAR'}
					</Text>
					<Text className="text-slate-100 text-xl font-black text-center mt-1">{title}</Text>
					{subtitle ? (
						<Text className="text-slate-400 text-xs font-semibold text-center mt-1.5 leading-4">{subtitle}</Text>
					) : null}

					<View className="flex-row items-center w-full mt-4">
						<CarouselArrow label="‹" disabled={index === 0} onPress={() => walk(-1)} testID={`${testID}-prev`} />
						<ScrollView
							ref={scroller}
							horizontal
							showsHorizontalScrollIndicator={false}
							snapToInterval={step}
							decelerationRate="fast"
							style={{ flex: 1 }}
							contentContainerStyle={{ gap: CARD_GAP, paddingHorizontal: 4 }}
						>
							{options.map((option) => {
								const active = option.id === selectedId;
								const tint = option.accent ?? accentColor ?? colors.pastelLavender;
								return (
									<Pressable
										key={option.id}
										onPress={() => onSelect(option.id)}
										accessibilityRole="button"
										accessibilityState={{ selected: active }}
										accessibilityLabel={active ? `${option.label} — escolhida` : option.label}
										testID={`${testID}-option-${option.id}`}
										className="items-center rounded-2xl px-2 pt-2.5 pb-2 active:opacity-80"
										style={{
											width: cardWidth,
											borderWidth: 2,
											borderColor: active ? tint : colors.border,
											backgroundColor: active ? `${tint}1F` : colors.spaceBg,
										}}
									>
										<View
											style={{
												width: cardWidth - 22,
												height: Math.round((cardWidth - 22) * 0.6),
												alignItems: 'center',
												justifyContent: 'center',
											}}
										>
											{option.art ??
												(option.image ? (
													<Image
														source={option.image}
														style={{ width: cardWidth - 22, height: Math.round((cardWidth - 22) * 0.6) }}
														resizeMode="contain"
													/>
												) : null)}
										</View>
										<Text className="text-[11px] font-extrabold mt-1.5" style={{ color: active ? tint : colors.textPrimary }}>
											{option.label}
										</Text>
										{option.hint ? (
											<Text
												numberOfLines={2}
												className="text-[9px] font-semibold text-center mt-0.5 leading-3"
												style={{ color: colors.textSecondary }}
											>
												{option.hint}
											</Text>
										) : null}
									</Pressable>
								);
							})}
						</ScrollView>
						<CarouselArrow
							label="›"
							disabled={index === options.length - 1}
							onPress={() => walk(1)}
							testID={`${testID}-next`}
						/>
					</View>

					<View className="flex-row items-center gap-1.5 mt-3" testID={`${testID}-dots`}>
						{options.map((option) => {
							const active = option.id === selectedId;
							return (
								<View
									key={option.id}
									className="rounded-full"
									style={{
										width: active ? 16 : 6,
										height: 6,
										backgroundColor: active ? accent : colors.border,
									}}
								/>
							);
						})}
					</View>

					{children ? <View className="w-full">{children}</View> : null}

					{resume ? (
						<Pressable
							onPress={resume.onPress}
							accessibilityRole="button"
							testID={resume.testID ?? `${testID}-resume`}
							className="w-full mt-4 py-3.5 rounded-2xl items-center active:opacity-85"
							style={{ backgroundColor: resume.color ?? colors.pastelMint }}
						>
							<Text className="text-space-deep font-extrabold text-sm">{resume.label}</Text>
						</Pressable>
					) : null}

					<Pressable
						onPress={onConfirm}
						accessibilityRole="button"
						testID={`${testID}-confirm`}
						className={`w-full py-3.5 rounded-2xl items-center active:opacity-85 ${resume ? 'mt-2' : 'mt-4'}`}
						style={resume ? { borderWidth: 1.5, borderColor: accent } : { backgroundColor: accent }}
					>
						<Text className={`font-extrabold text-sm ${resume ? 'text-slate-200' : 'text-space-deep'}`}>
							{confirmLabel}
						</Text>
					</Pressable>

					{onDismiss ? (
						<Pressable
							onPress={onDismiss}
							accessibilityRole="button"
							testID={`${testID}-dismiss`}
							className="w-full mt-2 py-2.5 items-center active:opacity-70"
						>
							<Text className="text-slate-400 font-bold text-xs">{dismissLabel}</Text>
						</Pressable>
					) : null}
				</View>
			</View>
		</Modal>
	);
}

function CarouselArrow({
	label,
	onPress,
	disabled,
	testID,
}: {
	label: string;
	onPress: () => void;
	disabled: boolean;
	testID: string;
}) {
	return (
		<Pressable
			onPress={onPress}
			disabled={disabled}
			accessibilityRole="button"
			accessibilityLabel={label === '‹' ? 'Anterior' : 'Próxima'}
			testID={testID}
			className="w-7 h-7 rounded-full items-center justify-center active:opacity-70"
			style={{ backgroundColor: colors.surface, opacity: disabled ? 0.3 : 1 }}
		>
			<Text className="text-slate-200 text-base font-black" style={{ lineHeight: 18 }}>
				{label}
			</Text>
		</Pressable>
	);
}