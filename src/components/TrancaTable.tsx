import {
        TRANCA_SUIT_SYMBOL,
        TrancaCard,
        TrancaMeld,
        meldPoints,
} from '@/engines/tranca/trancaEngine';
import { Pressable, Text, View } from 'react-native';

const RED_SUITS = ['♥', '♦'];

interface CardFaceProps {
        card: TrancaCard;
        size?: 'sm' | 'md';
        selected?: boolean;
        highlight?: boolean;
}

/** Carta da tranca: valor em cima, naipe embaixo e um ponto quando é curinga. */
export function TrancaCardFace({ card, size = 'md', selected, highlight }: CardFaceProps) {
        const isRed = RED_SUITS.includes(card.suit);
        const isJoker = card.suit === 'JOKER';
        const small = size === 'sm';

        return (
                <View
                        className={`${small ? 'w-8 h-12' : 'w-11 h-16'} rounded-lg bg-slate-100 border-2 items-center justify-center ${
                                selected
                                        ? 'border-pastel-mint'
                                        : highlight
                                                ? 'border-pastel-lavender'
                                                : 'border-space-border'
                        }`}
                >
                        <Text
                                className={`font-black ${small ? 'text-sm' : 'text-lg'} ${
                                        isRed ? 'text-rose-600' : 'text-slate-900'
                                }`}
                        >
                                {isJoker ? '★' : card.label}
                        </Text>
                        <Text
                                className={`font-bold ${small ? 'text-[8px]' : 'text-sm'} ${
                                        isRed ? 'text-rose-600' : 'text-slate-900'
                                }`}
                        >
                                {isJoker ? 'JOKER' : TRANCA_SUIT_SYMBOL[card.suit]}
                        </Text>

                        {card.isWild ? (
                                <View className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-pastel-peach border border-space-deep" />
                        ) : null}
                </View>
        );
}

interface HandProps {
        hand: TrancaCard[];
        selectedIds: string[];
        selectable: boolean;
        onToggleCard: (cardId: string) => void;
}

export function TrancaHand({ hand, selectedIds, selectable, onToggleCard }: HandProps) {
        return (
                <View className="flex-row flex-wrap justify-center gap-1.5">
                        {hand.map((card) => {
                                const selected = selectedIds.includes(card.id);

                                return (
                                        <Pressable
                                                key={card.id}
                                                onPress={() => onToggleCard(card.id)}
                                                disabled={!selectable}
                                                accessibilityRole="button"
                                                accessibilityLabel={`${card.label} de ${card.suit}${selected ? ', selecionada' : ''}`}
                                                className={selected ? '-translate-y-1.5' : ''}
                                        >
                                                <View className={selected || !selectable ? 'opacity-100' : 'opacity-80'}>
                                                        <TrancaCardFace card={card} selected={selected} />
                                                </View>
                                        </Pressable>
                                );
                        })}
                </View>
        );
}

interface MeldsProps {
        melds: TrancaMeld[];
        ownerLabel: string;
        accentColor: string;
        emptyHint: string;
        note?: string;
        selectedMeldId?: string | null;
        onSelectMeld?: (meldId: string) => void;
}

/** Jogos baixados na mesa. Os jogos são públicos, então aparecem para os dois lados. */
export function TrancaMelds({
        melds,
        ownerLabel,
        accentColor,
        emptyHint,
        note,
        selectedMeldId,
        onSelectMeld,
}: MeldsProps) {
        return (
                <View className="w-full">
                        <View className="flex-row items-center justify-between mb-1">
                                <Text className="font-extrabold text-[11px] flex-1 mr-2" style={{ color: accentColor }} numberOfLines={1}>
                                        {ownerLabel.toUpperCase()}
                                </Text>
                                <Text className="text-slate-500 text-[10px] font-bold">
                                        {melds.length} jogo{melds.length === 1 ? '' : 's'}
                                </Text>
                        </View>

                        {note ? (
                                <Text className="text-slate-500 text-[9px] font-semibold mb-1">{note}</Text>
                        ) : null}
                        {melds.length === 0 ? (
                                <Text className="text-slate-500 text-[10px] leading-4">{emptyHint}</Text>
                        ) : (
                                <View className="gap-1.5">
                                        {melds.map((meld) => {
                                                const selectable = Boolean(onSelectMeld);
                                                const selected = selectedMeldId === meld.id;

                                                return (
                                                        <Pressable
                                                                key={meld.id}
                                                                onPress={() => onSelectMeld?.(meld.id)}
                                                                disabled={!selectable}
                                                                accessibilityRole="button"
                                                                accessibilityLabel={`Jogo de ${meld.cards.length} cartas${
                                                                        meld.isCanastra ? ', canastra' : ''
                                                                }`}
                                                                className={`rounded-xl border px-2 py-1.5 ${
                                                                        selected
                                                                                ? 'border-pastel-mint bg-pastel-mint/10'
                                                                                : 'border-space-border bg-space-bg/40'
                                                                }`}
                                                        >
                                                                <View className="flex-row items-center justify-between mb-1">
                                                                        <Text
                                                                                className={`text-[9px] font-black tracking-wider ${
                                                                                        meld.isCanastra ? '' : 'text-slate-400'
                                                                                }`}
                                                                                style={
                                                                                        meld.isCanastra
                                                                                                ? { color: accentColor }
                                                                                                : undefined
                                                                                }
                                                                        >
                                                                                {meld.isCanastra
                                                                                        ? meld.isClean
                                                                                                ? 'CANASTRA LIMPA'
                                                                                                : 'CANASTRA SUJA'
                                                                                        : `JOGO ${meld.cards.length}`}
                                                                        </Text>
                                                                        <Text className="text-slate-500 text-[9px] font-bold">
                                                                                {meldPoints(meld)} pts
                                                                        </Text>
                                                                </View>

                                                                <View className="flex-row flex-wrap gap-1">
                                                                        {meld.cards.map((card) => (
                                                                                <TrancaCardFace key={card.id} card={card} size="sm" />
                                                                        ))}
                                                                </View>
                                                        </Pressable>
                                                );
                                        })}
                                </View>
                        )}
                </View>
        );
}

interface PilesProps {
        deckCount: number;
        discardTop: TrancaCard | null;
        discardCount: number;
        deadCount: number;
        canDraw: boolean;
        canTakeDiscard: boolean;
        canTakeDead: boolean;
        onDraw: () => void;
        onTakeDiscard: () => void;
        onTakeDead: () => void;
}

/** Monte, lixo e morto no meio da mesa. */
export function TrancaPiles({
        deckCount,
        discardTop,
        discardCount,
        deadCount,
        canDraw,
        canTakeDiscard,
        canTakeDead,
        onDraw,
        onTakeDiscard,
        onTakeDead,
}: PilesProps) {
        return (
                <View className="flex-row items-start justify-center gap-4 my-1">
                        <Pressable
                                onPress={onDraw}
                                disabled={!canDraw}
                                accessibilityRole="button"
                                accessibilityLabel={`Comprar do monte (${deckCount} cartas)`}
                                className={`items-center gap-1 ${canDraw ? 'active:opacity-75' : 'opacity-45'}`}
                        >
                                <View className="w-12 h-[70px] rounded-xl bg-space-surface border-2 border-pastel-sky items-center justify-center">
                                        <Text className="text-pastel-sky font-black text-sm">{deckCount}</Text>
                                </View>
                                <Text className="text-slate-400 text-[9px] font-bold">MONTE</Text>
                        </Pressable>

                        <Pressable
                                onPress={onTakeDiscard}
                                disabled={!canTakeDiscard}
                                accessibilityRole="button"
                                accessibilityLabel={`Pegar o lixo (${discardCount} cartas)`}
                                className={`items-center gap-1 ${canTakeDiscard ? 'active:opacity-75' : 'opacity-45'}`}
                        >
                                {discardTop ? (
                                        <TrancaCardFace card={discardTop} highlight />
                                ) : (
                                        <View className="w-11 h-16 rounded-lg bg-space-surface border-2 border-dashed border-space-border" />
                                )}
                                <Text className="text-slate-400 text-[9px] font-bold">
                                        LIXO {discardCount > 0 ? `(${discardCount})` : ''}
                                </Text>
                        </Pressable>

                        <Pressable
                                onPress={onTakeDead}
                                disabled={!canTakeDead}
                                accessibilityRole="button"
                                accessibilityLabel={`Pegar o morto (${deadCount} cartas)`}
                                className={`items-center gap-1 ${canTakeDead ? 'active:opacity-75' : 'opacity-45'}`}
                        >
                                <View className="w-12 h-[70px] rounded-xl bg-space-surface border-2 border-pastel-lavender items-center justify-center">
                                        <Text className="text-pastel-lavender font-black text-sm">{deadCount}</Text>
                                </View>
                                <Text className="text-slate-400 text-[9px] font-bold">MORTO</Text>
                        </Pressable>
                </View>
        );
}
