import { UnoCard, UnoColor, cardLabel, colorName, isWild } from '@/engines/uno/unoEngine';
import { colors } from '@/theme/colors';
import { Modal, Pressable, Text, View } from 'react-native';

export const COLOR_ORDER: UnoColor[] = ['RED', 'YELLOW', 'GREEN', 'BLUE'];

export const COLOR_HEX: Record<UnoColor, string> = {
	RED: colors.unoRed,
	YELLOW: colors.unoYellow,
	GREEN: colors.unoGreen,
	BLUE: colors.unoBlue,
};

export const COLOR_LABEL: Record<UnoColor, string> = {
	RED: 'Vermelho',
	YELLOW: 'Amarelo',
	GREEN: 'Verde',
	BLUE: 'Azul',
};

function cardGlyph(card: UnoCard): string {
	switch (card.kind) {
		case 'SKIP':
			return '⊘';
		case 'REVERSE':
			return '⇄';
		case 'DRAW_TWO':
			return '+2';
		case 'WILD':
			return '★';
		case 'WILD_DRAW_FOUR':
			return '+4';
		default:
			return String(card.value ?? 0);
	}
}

export function UnoFace({ card, small = false }: { card: UnoCard; small?: boolean }) {
	const face = card.color ? COLOR_HEX[card.color] : colors.unoWild;
	const ink = card.color ? COLOR_HEX[card.color] : colors.unoWild;

	return (
		<View
			accessibilityLabel={`Carta ${cardLabel(card)}${card.color ? ` ${colorName(card.color)}` : ''}`}
			style={{ backgroundColor: face, width: small ? 44 : 56, height: small ? 62 : 80 }}
			className="rounded-xl items-center justify-center border border-black/25 overflow-hidden"
		>
			<View
				style={{
					backgroundColor: colors.unoCardFace,
					width: '80%',
					height: '48%',
					transform: [{ rotate: '-18deg' }],
				}}
				className="rounded-full items-center justify-center"
			>
				{isWild(card) ? (
					<View
						className="flex-row flex-wrap"
						style={{ width: small ? 18 : 24, height: small ? 18 : 24 }}
					>
						{COLOR_ORDER.map((color) => (
							<View
								key={color}
								style={{
									backgroundColor: COLOR_HEX[color],
									width: small ? 9 : 12,
									height: small ? 9 : 12,
								}}
							/>
						))}
					</View>
				) : (
					<Text style={{ color: ink }} className={`font-black ${small ? 'text-base' : 'text-2xl'}`}>
						{cardGlyph(card)}
					</Text>
				)}
			</View>

			<Text
				style={{ color: colors.unoCardFace }}
				className={`absolute top-0.5 left-1.5 font-black ${small ? 'text-[7px]' : 'text-[9px]'}`}
			>
				{cardGlyph(card)}
			</Text>
			<Text
				style={{ color: colors.unoCardFace }}
				className={`absolute bottom-0.5 right-1.5 font-black ${small ? 'text-[7px]' : 'text-[9px]'}`}
			>
				{cardGlyph(card)}
			</Text>
		</View>
	);
}

export function UnoBack({ small = false }: { small?: boolean }) {
	return (
		<View
			style={{ backgroundColor: colors.unoWild, width: small ? 26 : 56, height: small ? 37 : 80 }}
			className="rounded-lg border border-pastel-lavender/40 items-center justify-center"
		>
			<Text
				style={{ transform: [{ rotate: '-18deg' }] }}
				className={`text-pastel-lavender font-black ${small ? 'text-[6px]' : 'text-xs'}`}
			>
				UNO
			</Text>
		</View>
	);
}

export function UnoColorPicker({ visible, onPick }: { visible: boolean; onPick: (color: UnoColor) => void }) {
	return (
		<Modal visible={visible} transparent animationType="fade">
			<View className="flex-1 bg-black/70 items-center justify-center px-6">
				<View className="w-full max-w-sm bg-space-surface border border-space-border rounded-3xl p-5">
					<Text className="text-slate-100 text-lg font-extrabold text-center">Escolha a cor</Text>
					<Text className="text-slate-400 text-xs text-center mt-1 mb-4">
						A mesa passa a exigir essa cor até alguém jogar outro coringa.
					</Text>
					<View className="flex-row flex-wrap justify-center gap-3">
						{COLOR_ORDER.map((color) => (
							<Pressable
								key={color}
								onPress={() => onPick(color)}
								accessibilityRole="button"
								accessibilityLabel={`Escolher ${COLOR_LABEL[color]}`}
								className="items-center gap-2 active:opacity-75"
							>
								<View
									style={{
										backgroundColor: COLOR_HEX[color],
										borderColor: colors.unoCardFace,
									}}
									className="w-14 h-14 rounded-2xl border-2"
								/>
								<Text className="text-slate-200 text-[11px] font-bold">
									{COLOR_LABEL[color]}
								</Text>
							</Pressable>
						))}
					</View>
				</View>
			</View>
		</Modal>
	);
}

interface UnoMesaProps {
	/** Nome de quem está do outro lado, mostrado acima das cartas viradas. */
	opponentName: string;
	opponentCards: number;
	deckCount: number;
	top: UnoCard;
	activeColor: UnoColor;
	canDraw: boolean;
	onDraw: () => void;
}

/** Mesa do uno: cartas viradas do adversário, monte, carta da mesa e cor exigida. */
export function UnoMesa({
	opponentName,
	opponentCards,
	deckCount,
	top,
	activeColor,
	canDraw,
	onDraw,
}: UnoMesaProps) {
	return (
		<View className="bg-space-surface/80 border-2 border-space-border rounded-3xl px-4 py-3">
			<View className="items-center">
				<Text className="text-slate-400 text-[10px] font-bold tracking-widest mb-2">
					{opponentName.toUpperCase()} · {opponentCards} {opponentCards === 1 ? 'CARTA' : 'CARTAS'}
				</Text>
				<View className="flex-row justify-center items-center gap-1">
					{Array.from({ length: Math.min(opponentCards, 8) }).map((_, index) => (
						<UnoBack key={index} small />
					))}
					{opponentCards > 8 && (
						<View className="h-[37px] px-1.5 rounded-lg bg-space-deep border border-pastel-lavender/40 items-center justify-center">
							<Text className="text-pastel-lavender font-black text-[10px]">
								+{opponentCards - 8}
							</Text>
						</View>
					)}
				</View>
			</View>

			<View className="h-px bg-space-border my-3" />

			<View className="flex-row items-center justify-center gap-5">
				<Pressable
					onPress={onDraw}
					disabled={!canDraw}
					className={`items-center gap-1.5 ${canDraw ? 'active:opacity-75' : 'opacity-50'}`}
				>
					<View
						style={{ backgroundColor: colors.unoWild }}
						className="w-14 h-20 rounded-xl border-2 border-pastel-sky items-center justify-center"
					>
						<Text className="text-pastel-sky font-black text-xs">{deckCount}</Text>
					</View>
					<Text className="text-slate-400 text-[10px] font-bold">MONTE</Text>
				</Pressable>

				<View className="items-center gap-1.5">
					<UnoFace card={top} />
					<Text className="text-slate-400 text-[10px] font-bold">MESA</Text>
				</View>

				<View className="items-center gap-1.5">
					<View
						style={{ borderColor: COLOR_HEX[activeColor] }}
						className="w-14 h-20 rounded-xl bg-space-deep border-2 items-center justify-center"
					>
						<View
							style={{ backgroundColor: COLOR_HEX[activeColor] }}
							className="w-8 h-8 rounded-full"
						/>
					</View>
					<Text className="text-slate-400 text-[10px] font-bold">COR</Text>
				</View>
			</View>
		</View>
	);
}

interface UnoHandProps {
	hand: UnoCard[];
	/** Ids que podem ser jogados agora; vazio quando não é a vez de quem joga. */
	playableIds: string[];
	onPlayCard: (cardId: string) => void;
}

export function UnoHand({ hand, playableIds, onPlayCard }: UnoHandProps) {
	return (
		<View className="flex-row flex-wrap justify-center gap-2">
			{hand.map((card) => {
				const allowed = playableIds.includes(card.id);

				return (
					<Pressable
						key={card.id}
						onPress={() => onPlayCard(card.id)}
						disabled={!allowed}
						accessibilityRole="button"
						accessibilityLabel={`Jogar ${cardLabel(card)}`}
						style={{
							borderWidth: 2,
							borderRadius: 16,
							borderColor: allowed ? `${colors.unoCardFace}CC` : 'transparent',
						}}
						className={allowed ? 'active:opacity-75' : 'opacity-60'}
					>
						<UnoFace card={card} />
					</Pressable>
				);
			})}
		</View>
	);
}
