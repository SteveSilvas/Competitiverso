import { Carta, CartaCor, cardLabel, colorName, isWild } from '@/engines/cartas-e-cores/cartasCoresEngine';
import { colors } from '@/theme/colors';
import { Modal, Pressable, Text, View } from 'react-native';

export const COLOR_ORDER: CartaCor[] = ['CORAL', 'TURQUESA', 'AMBAR', 'INDIGO'];

export const COLOR_HEX: Record<CartaCor, string> = {
        CORAL: colors.cartaCoral,
        TURQUESA: colors.cartaTurquesa,
        AMBAR: colors.cartaAmbar,
        INDIGO: colors.cartaIndigo,
};

export const COLOR_LABEL: Record<CartaCor, string> = {
        CORAL: 'Coral',
        TURQUESA: 'Turquesa',
        AMBAR: 'Âmbar',
        INDIGO: 'Índigo',
};

function cardGlyph(card: Carta): string {
        switch (card.kind) {
                case 'PULAR':
                        return '⊘';
                case 'ESPELHAR':
                        return '⇄';
                case 'COMPRAR_DOIS':
                        return '+2';
                case 'CORINGA':
                        return '✦';
                case 'CORINGA_MAIS_QUATRO':
                        return '+4';
                default:
                        return String(card.value ?? 0);
        }
}

export function CartaFace({ card, small = false }: { card: Carta; small?: boolean }) {
        const accent = card.color ? COLOR_HEX[card.color] : colors.cartaCoringa;
        const ink = card.color ? COLOR_HEX[card.color] : colors.cartaTexto;
        const width = small ? 44 : 56;
        const height = small ? 62 : 80;
        const glyph = cardGlyph(card);

        return (
                <View
                        accessibilityLabel={`Carta ${cardLabel(card)}${card.color ? ` ${colorName(card.color)}` : ''}`}
                        style={{
                                width,
                                height,
                                backgroundColor: colors.cartaBase,
                                borderColor: accent,
                                borderRadius: small ? 9 : 11,
                        }}
                        className="border-2 overflow-hidden"
                >
                        <View
                                style={{ backgroundColor: accent, width: small ? 5 : 7 }}
                                className="absolute left-0 top-0 bottom-0"
                        />

                        <View className="flex-1 items-center justify-center pl-1">
                                {isWild(card) ? (
                                        <View className="items-center justify-center gap-1">
                                                <View
                                                        className="flex-row flex-wrap"
                                                        style={{ width: small ? 20 : 26, height: small ? 20 : 26 }}
                                                >
                                                        {COLOR_ORDER.map((color) => (
                                                                <View
                                                                        key={color}
                                                                        style={{
                                                                                backgroundColor: COLOR_HEX[color],
                                                                                width: small ? 9 : 12,
                                                                                height: small ? 9 : 12,
                                                                                margin: 1,
                                                                                borderRadius: 2,
                                                                        }}
                                                                />
                                                        ))}
                                                </View>
                                                <Text style={{ color: ink }} className={`font-black ${small ? 'text-[9px]' : 'text-xs'}`}>
                                                        {glyph}
                                                </Text>
                                        </View>
                                ) : (
                                        <View
                                                style={{
                                                        backgroundColor: accent,
                                                        width: small ? 26 : 34,
                                                        height: small ? 26 : 34,
                                                        borderRadius: 999,
                                                }}
                                                className="items-center justify-center"
                                        >
                                                <Text
                                                        style={{ color: colors.cartaBase }}
                                                        className={`font-black ${small ? 'text-sm' : 'text-xl'}`}
                                                >
                                                        {glyph}
                                                </Text>
                                        </View>
                                )}
                        </View>

                        <Text
                                style={{ color: ink }}
                                className={`absolute top-0.5 left-2 font-black ${small ? 'text-[7px]' : 'text-[9px]'}`}
                        >
                                {glyph}
                        </Text>
                        <Text
                                style={{ color: ink }}
                                className={`absolute bottom-0.5 right-2 font-black ${small ? 'text-[7px]' : 'text-[9px]'}`}
                        >
                                {glyph}
                        </Text>
                </View>
        );
}

export function CartaBack({ small = false }: { small?: boolean }) {
        const width = small ? 26 : 56;
        const height = small ? 37 : 80;
        const square = small ? 7 : 11;

        return (
                <View
                        accessibilityLabel="Carta virada"
                        style={{
                                width,
                                height,
                                backgroundColor: colors.cartaBase,
                                borderColor: colors.cartaCoringa,
                                borderRadius: small ? 7 : 11,
                        }}
                        className="border-2 items-center justify-center overflow-hidden"
                >
                        <View
                                className="flex-row flex-wrap items-center justify-center"
                                style={{ width: square * 2 + 4, height: square * 2 + 4 }}
                        >
                                {COLOR_ORDER.map((color) => (
                                        <View
                                                key={color}
                                                style={{
                                                        backgroundColor: COLOR_HEX[color],
                                                        width: square,
                                                        height: square,
                                                        margin: 1,
                                                        borderRadius: 2,
                                                        transform: [{ rotate: '45deg' }],
                                                }}
                                        />
                                ))}
                        </View>
                </View>
        );
}

export function CartasCoresColorPicker({ visible, onPick }: { visible: boolean; onPick: (color: CartaCor) => void }) {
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
                                                                                borderColor: colors.cartaTexto,
                                                                        }}
                                                                        className="w-14 h-14 rounded-xl border-2"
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

interface CartasCoresMesaProps {
        /** Nome de quem está do outro lado, mostrado acima das cartas viradas. */
        opponentName: string;
        opponentCards: number;
        deckCount: number;
        top: Carta;
        activeColor: CartaCor;
        canDraw: boolean;
        onDraw: () => void;
}

/** Mesa de Cartas e Cores: cartas viradas do adversário, monte, carta da mesa e cor exigida. */
export function CartasCoresMesa({
        opponentName,
        opponentCards,
        deckCount,
        top,
        activeColor,
        canDraw,
        onDraw,
}: CartasCoresMesaProps) {
        return (
                <View className="bg-space-surface/80 border-2 border-space-border rounded-3xl px-4 py-3">
                        <View className="items-center">
                                <Text className="text-slate-400 text-[10px] font-bold tracking-widest mb-2">
                                        {opponentName.toUpperCase()} · {opponentCards} {opponentCards === 1 ? 'CARTA' : 'CARTAS'}
                                </Text>
                                <View className="flex-row justify-center items-center gap-1">
                                        {Array.from({ length: Math.min(opponentCards, 8) }).map((_, index) => (
                                                <CartaBack key={index} small />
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
                                        accessibilityLabel="Comprar carta do monte"
                                        className={`items-center gap-1.5 ${canDraw ? 'active:opacity-75' : 'opacity-50'}`}
                                >
                                        <View className="relative">
                                                <CartaBack />
                                                <View className="absolute inset-0 items-center justify-center">
                                                        <View className="bg-space-deep/90 border border-pastel-sky/60 rounded-md px-1.5 py-0.5">
                                                                <Text className="text-pastel-sky font-black text-[10px]">{deckCount}</Text>
                                                        </View>
                                                </View>
                                        </View>
                                        <Text className="text-slate-400 text-[10px] font-bold">MONTE</Text>
                                </Pressable>

                                <View className="items-center gap-1.5">
                                        <CartaFace card={top} />
                                        <Text className="text-slate-400 text-[10px] font-bold">MESA</Text>
                                </View>

                                <View className="items-center gap-1.5">
                                        <View
                                                style={{ borderColor: COLOR_HEX[activeColor] }}
                                                className="w-14 h-20 rounded-xl bg-space-deep border-2 items-center justify-center"
                                        >
                                                <View
                                                        style={{ backgroundColor: COLOR_HEX[activeColor] }}
                                                        className="w-8 h-8 rounded-lg"
                                                />
                                        </View>
                                        <Text className="text-slate-400 text-[10px] font-bold">COR</Text>
                                </View>
                        </View>
                </View>
        );
}

interface CartasCoresHandProps {
        hand: Carta[];
        /** Ids que podem ser jogados agora; vazio quando não é a vez de quem joga. */
        playableIds: string[];
        onPlayCard: (cardId: string) => void;
}

export function CartasCoresHand({ hand, playableIds, onPlayCard }: CartasCoresHandProps) {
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
                                                accessibilityLabel={`Jogar ${cardLabel(card)}${card.color ? ` ${colorName(card.color)}` : ''}`}
                                                className={`active:opacity-75 ${allowed ? '' : 'opacity-50'}`}
                                        >
                                                <CartaFace card={card} />
                                        </Pressable>
                                );
                        })}
                </View>
        );
}
