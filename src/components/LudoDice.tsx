import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { colors } from '@/theme/colors';

/** Posição dos pontos (coluna, linha) na face 3x3 do dado. */
const PIPS: Record<number, [number, number][]> = {
        1: [[1, 1]],
        2: [
                [0, 0],
                [2, 2],
        ],
        3: [
                [0, 0],
                [1, 1],
                [2, 2],
        ],
        4: [
                [0, 0],
                [2, 0],
                [0, 2],
                [2, 2],
        ],
        5: [
                [0, 0],
                [2, 0],
                [1, 1],
                [0, 2],
                [2, 2],
        ],
        6: [
                [0, 0],
                [2, 0],
                [0, 1],
                [2, 1],
                [0, 2],
                [2, 2],
        ],
};

interface LudoDiceProps {
        /** Valor sorteado nesta jogada; `null` enquanto ninguém rolou. */
        value: number | null;
        /** Quem rola agora, já localizado: "Você", "Bot Menta", "Ana". */
        ownerLabel: string;
        /** Cor de acento do jogador da vez. */
        accent: string;
        /** O dado desta vez já foi rolado (o número fica na tela até o movimento). */
        hasRolled: boolean;
        /** Quem está olhando pode rolar agora. */
        canRoll: boolean;
        onRoll: () => void;
        /** Lado da face do dado em pixels. */
        faceSize?: number;
}

/**
 * Dado do ludo. O número sorteado é a informação mais importante da rodada,
 * então ele aparece em três lugares — pontos na face, dígito grande e a frase
 * "quem tirou o quê" — e dá um pulo quando muda.
 */
export function LudoDice({ value, ownerLabel, accent, hasRolled, canRoll, onRoll, faceSize = 54 }: LudoDiceProps) {
        const [pop] = useState(() => new Animated.Value(1));

        useEffect(() => {
                if (value === null) return;
                pop.setValue(0);
                Animated.spring(pop, { toValue: 1, friction: 4, tension: 140, useNativeDriver: true }).start();
        }, [value, pop]);

        const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [1.5, 1] });
        const rotate = pop.interpolate({ inputRange: [0, 1], outputRange: ['-16deg', '0deg'] });

        const shown = hasRolled && value !== null;
        const pipSize = faceSize * 0.16;
        const inset = faceSize * 0.18;

        if (!shown) {
                return (
                        <Pressable
                                onPress={onRoll}
                                disabled={!canRoll}
                                accessibilityRole="button"
                                accessibilityLabel={canRoll ? 'Rolar o dado' : 'Aguardando o dado do adversário'}
                                className={`flex-row items-center gap-2 rounded-xl px-4 py-3 ${
                                        canRoll ? 'bg-pastel-coral active:scale-95' : 'bg-space-bg border border-space-border opacity-70'
                                }`}
                        >
                                <MaterialCommunityIcons
                                        name="dice-multiple"
                                        size={22}
                                        color={canRoll ? colors.spaceDeep : colors.textSecondary}
                                />
                                <Text className={`font-black text-sm ${canRoll ? 'text-space-deep' : 'text-slate-300'}`}>
                                        {canRoll ? 'Rolar' : 'Aguardando'}
                                </Text>
                        </Pressable>
                );
        }

        return (
                <Pressable
                        onPress={onRoll}
                        disabled={!canRoll}
                        accessibilityRole="button"
                        accessibilityLabel={`${ownerLabel} tirou ${value} no dado`}
                        className="flex-row items-center gap-3"
                >
                        <Animated.View style={{ transform: [{ scale }, { rotate }] }}>
                                <View
                                        style={{
                                                width: faceSize,
                                                height: faceSize,
                                                borderRadius: faceSize * 0.24,
                                                backgroundColor: '#F8FAFC',
                                                boxShadow: `0 ${faceSize * 0.07}px 0 #C3CBD9, 0 ${
                                                        faceSize * 0.12
                                                }px ${faceSize * 0.2}px rgba(0,0,0,0.45)`,
                                        }}
                                >
                                        {value !== null &&
                                                PIPS[value].map(([col, row]) => (
                                                        <View
                                                                key={`${col}-${row}`}
                                                                style={{
                                                                        position: 'absolute',
                                                                        left: inset + (col * (faceSize - inset * 2 - pipSize)) / 2,
                                                                        top: inset + (row * (faceSize - inset * 2 - pipSize)) / 2,
                                                                        width: pipSize,
                                                                        height: pipSize,
                                                                        borderRadius: pipSize,
                                                                        backgroundColor: colors.spaceDeep,
                                                                }}
                                                        />
                                                ))}
                                </View>
                        </Animated.View>

                        <View>
                                <Text className="text-[9px] font-bold tracking-[1.5px]" style={{ color: accent }}>
                                        {ownerLabel.toUpperCase()} TIROU
                                </Text>
                                <Text
                                        style={{ color: colors.textPrimary }}
                                        className="font-black text-3xl leading-9"
                                >
                                        {value}
                                </Text>
                        </View>
                </Pressable>
        );
}
