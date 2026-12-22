import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import {
        BASE_YARD_COORDS,
        getPawnGridCoord,
        HOME_STRETCH_COORDS,
        LudoColor,
        LudoState,
        MAIN_TRACK_COORDS,
        Pawn,
        SAFE_GLOBAL_INDICES,
} from '@/engines/ludo/ludoEngine';
import { colors } from '@/theme/colors';

export const COLOR_HEX: Record<LudoColor, string> = {
        CORAL: '#F4A29E',
        MINT: '#B5EAD7',
        SKY: '#A2D2FF',
        LAVENDER: '#C7CEEA',
};

/** Cor funda de cada peça: setas e detalhes que precisam de contraste. */
const COLOR_DEEP: Record<LudoColor, string> = {
        CORAL: '#B8706C',
        MINT: '#5FAE8E',
        SKY: '#5B8FC7',
        LAVENDER: '#7D86B5',
};

/** Peão de cada cor, gerado por `scripts/generate-ludo-pawns.py`. */
const PAWN_IMAGE: Record<LudoColor, number> = {
        CORAL: require('../../assets/images/ludo/pawn-coral.png'),
        MINT: require('../../assets/images/ludo/pawn-mint.png'),
        SKY: require('../../assets/images/ludo/pawn-sky.png'),
        LAVENDER: require('../../assets/images/ludo/pawn-lavender.png'),
};

const GRID = 15;
const PADDING = 4;

/** Canto superior esquerdo da base de 6x6 de cada cor. */
const YARD_ORIGIN: Record<LudoColor, [number, number]> = {
        MINT: [0, 0],
        SKY: [0, 9],
        CORAL: [9, 0],
        LAVENDER: [9, 9],
};

/** Seta do corredor final, apontando para o centro. */
const HOME_ARROW: Record<LudoColor, 'arrow-up' | 'arrow-down' | 'arrow-left' | 'arrow-right'> = {
        CORAL: 'arrow-up',
        MINT: 'arrow-right',
        SKY: 'arrow-down',
        LAVENDER: 'arrow-left',
};

interface CellLook {
        bg: string;
        safeStar: boolean;
}

function getCellLook(row: number, col: number): CellLook {
        // Centro e bases recebem um overlay por cima: a casa em si fica neutra
        if (row >= 6 && row <= 8 && col >= 6 && col <= 8) return { bg: colors.spaceDeep, safeStar: false };
        if (row <= 5 && col <= 5) return { bg: '#1A1F2A', safeStar: false };
        if (row <= 5 && col >= 9) return { bg: '#1A1F2A', safeStar: false };
        if (row >= 9 && col <= 5) return { bg: '#1A1F2A', safeStar: false };
        if (row >= 9 && col >= 9) return { bg: '#1A1F2A', safeStar: false };

        // Corredores finais
        if (col === 7 && row >= 9 && row <= 13) return { bg: `${COLOR_HEX.CORAL}55`, safeStar: false };
        if (row === 7 && col >= 1 && col <= 5) return { bg: `${COLOR_HEX.MINT}55`, safeStar: false };
        if (col === 7 && row >= 1 && row <= 5) return { bg: `${COLOR_HEX.SKY}55`, safeStar: false };
        if (row === 7 && col >= 9 && col <= 13) return { bg: `${COLOR_HEX.LAVENDER}55`, safeStar: false };

        // Casas de saída
        if (row === 13 && col === 6) return { bg: `${COLOR_HEX.CORAL}88`, safeStar: true };
        if (row === 6 && col === 1) return { bg: `${COLOR_HEX.MINT}88`, safeStar: true };
        if (row === 1 && col === 8) return { bg: `${COLOR_HEX.SKY}88`, safeStar: true };
        if (row === 8 && col === 13) return { bg: `${COLOR_HEX.LAVENDER}88`, safeStar: true };

        const trackIdx = MAIN_TRACK_COORDS.findIndex(([r, c]) => r === row && c === col);
        const safeStar = trackIdx !== -1 && SAFE_GLOBAL_INDICES.includes(trackIdx);

        return { bg: '#1D222D', safeStar };
}

interface LudoBoardProps {
        state: LudoState;
        /** Lado do quadrado em pixels. */
        size: number;
        movablePawns: Pawn[];
        /** Cor do jogador que pode clicar nos peões agora; `null` trava o tabuleiro. */
        interactiveColor: LudoColor | null;
        onSelectPawn: (pawn: Pawn) => void;
}

/** Tabuleiro 15x15 do ludo, usado no modo local e na partida por Bluetooth. */
export function LudoBoard({ state, size, movablePawns, interactiveColor, onSelectPawn }: LudoBoardProps) {
        const inner = Math.max(0, size - PADDING * 2);
        const cell = inner / GRID;

        const [pulse] = useState(() => new Animated.Value(0));
        useEffect(() => {
                const loop = Animated.loop(
                        Animated.sequence([
                                Animated.timing(pulse, { toValue: 1, duration: 800, useNativeDriver: true }),
                                Animated.timing(pulse, { toValue: 0, duration: 800, useNativeDriver: true }),
                        ])
                );
                loop.start();
                return () => loop.stop();
        }, [pulse]);

        const haloScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.3] });
        const haloOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.75, 0] });

        // Peões por casa: quando dividem a casa, encolhem e sentam em 2x2
        const pawnsByCoord = new Map<string, Pawn[]>();
        for (const color of state.turnOrder) {
                for (const pawn of state.pawns[color]) {
                        const [r, c] = getPawnGridCoord(pawn);
                        const key = `${r}-${c}`;
                        pawnsByCoord.set(key, [...(pawnsByCoord.get(key) ?? []), pawn]);
                }
        }

        const stackOffsets: [number, number][] = [
                [-0.22, -0.22],
                [0.22, -0.22],
                [-0.22, 0.22],
                [0.22, 0.22],
        ];

        return (
                <View
                        style={{ width: size, height: size, padding: PADDING }}
                        className="bg-space-surface border-2 border-space-border rounded-2xl overflow-hidden"
                >
                        {Array.from({ length: GRID }).map((_, row) => (
                                <View key={row} className="flex-1 flex-row">
                                        {Array.from({ length: GRID }).map((__, col) => {
                                                const { bg, safeStar } = getCellLook(row, col);
                                                return (
                                                        <View
                                                                key={col}
                                                                style={{ backgroundColor: bg }}
                                                                className="flex-1 border-[0.5px] border-space-border/40 items-center justify-center"
                                                        >
                                                                {safeStar && (
                                                                        <MaterialCommunityIcons
                                                                                name="star-four-points"
                                                                                size={cell * 0.5}
                                                                                color="rgba(248,250,252,0.32)"
                                                                        />
                                                                )}
                                                        </View>
                                                );
                                        })}
                                </View>
                        ))}

                        {/* Bases: painel arredondado com as quatro vagas */}
                        {(Object.keys(YARD_ORIGIN) as LudoColor[]).map((color) => {
                                const [r0, c0] = YARD_ORIGIN[color];
                                return (
                                        <View
										key={`yard-${color}`}
										pointerEvents="none"
										style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}
									>
                                                <View
                                                        style={{
                                                                position: 'absolute',
                                                                left: c0 * cell + cell * 0.22,
                                                                top: r0 * cell + cell * 0.22,
                                                                width: cell * 5.56,
                                                                height: cell * 5.56,
                                                                borderRadius: cell * 0.9,
                                                                borderWidth: 2,
                                                                borderColor: `${COLOR_HEX[color]}66`,
                                                                backgroundColor: `${COLOR_HEX[color]}18`,
                                                        }}
                                                />
                                                {BASE_YARD_COORDS[color].map(([r, c]) => (
                                                        <View
                                                                key={`slot-${color}-${r}-${c}`}
                                                                style={{
                                                                        position: 'absolute',
                                                                        left: c * cell + cell * 0.14,
                                                                        top: r * cell + cell * 0.14,
                                                                        width: cell * 0.72,
                                                                        height: cell * 0.72,
                                                                        borderRadius: 999,
                                                                        borderWidth: 1.5,
                                                                        borderColor: `${COLOR_HEX[color]}55`,
                                                                        backgroundColor: `${COLOR_HEX[color]}12`,
                                                                }}
                                                        />
                                                ))}
                                        </View>
                                );
                        })}

                        {/* Seta no meio de cada corredor final */}
                        {(Object.keys(HOME_ARROW) as LudoColor[]).map((color) => {
                                const [r, c] = HOME_STRETCH_COORDS[color][2];
                                return (
                                        <View
                                                key={`arrow-${color}`}
                                                pointerEvents="none"
                                                style={{
                                                        position: 'absolute',
                                                        left: c * cell,
                                                        top: r * cell,
                                                        width: cell,
                                                        height: cell,
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                }}
                                        >
                                                <MaterialCommunityIcons
                                                        name={HOME_ARROW[color]}
                                                        size={cell * 0.62}
                                                        color={`${COLOR_DEEP[color]}CC`}
                                                />
                                        </View>
                                );
                        })}

                        {/* Centro: um triângulo por jogador apontando para o seu corredor */}
                        <View
                                pointerEvents="none"
                                style={{ position: 'absolute', left: 6 * cell, top: 6 * cell, width: 3 * cell, height: 3 * cell }}
                        >
                                <Svg width={3 * cell} height={3 * cell}>
                                        <Polygon
                                                points={`0,0 ${3 * cell},0 ${1.5 * cell},${1.5 * cell}`}
                                                fill={COLOR_HEX.SKY}
                                                opacity={0.9}
                                        />
                                        <Polygon
                                                points={`0,0 0,${3 * cell} ${1.5 * cell},${1.5 * cell}`}
                                                fill={COLOR_HEX.MINT}
                                                opacity={0.9}
                                        />
                                        <Polygon
                                                points={`0,${3 * cell} ${3 * cell},${3 * cell} ${1.5 * cell},${1.5 * cell}`}
                                                fill={COLOR_HEX.CORAL}
                                                opacity={0.9}
                                        />
                                        <Polygon
                                                points={`${3 * cell},0 ${3 * cell},${3 * cell} ${1.5 * cell},${1.5 * cell}`}
                                                fill={COLOR_HEX.LAVENDER}
                                                opacity={0.9}
                                        />
                                </Svg>
                                <View
                                        style={{
                                                position: 'absolute',
                                                left: cell * 0.75,
                                                top: cell * 0.75,
                                                width: cell * 1.5,
                                                height: cell * 1.5,
                                                borderRadius: 999,
                                                backgroundColor: colors.spaceDeep,
                                                borderWidth: 2,
                                                borderColor: colors.border,
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                        }}
                                >
                                        <MaterialCommunityIcons name="trophy" size={cell * 0.85} color={colors.pastelPeach} />
                                </View>
                        </View>

                        {/* Peões */}
                        {[...pawnsByCoord.entries()].flatMap(([key, pawns]) => {
                                const [row, col] = key.split('-').map(Number);
                                const stacked = pawns.length > 1;
                                const tokenSize = cell * (stacked ? 0.56 : 0.92);

                                return pawns.map((pawn, index) => {
                                        const canMove =
                                                interactiveColor !== null &&
                                                pawn.color === interactiveColor &&
                                                movablePawns.some((m) => m.id === pawn.id);

                                        const [dx, dy] = stacked ? stackOffsets[index] : [0, 0];
                                        const inHome = pawn.steps >= 51 && pawn.steps < 56;
                                        const finished = pawn.steps === 56;

                                        return (
                                                <Pressable
                                                        key={`${pawn.color}-${pawn.id}`}
                                                        accessibilityRole="button"
                                                        accessibilityLabel={`Peão ${pawn.id + 1} da cor ${pawn.color.toLowerCase()}`}
                                                        onPress={() => onSelectPawn(pawn)}
                                                        disabled={!canMove}
                                                        style={{
                                                                position: 'absolute',
                                                                left: (col + 0.5) * cell - tokenSize / 2 + dx * cell,
                                                                top: (row + 0.5) * cell - tokenSize / 2 + dy * cell,
                                                                width: tokenSize,
                                                                height: tokenSize,
                                                                alignItems: 'center',
                                                                justifyContent: 'center',
                                                                zIndex: canMove ? 30 : 20,
                                                        }}
                                                >
                                                        {canMove && (
                                                                <Animated.View
                                                                        pointerEvents="none"
                                                                        style={{
                                                                                position: 'absolute',
                                                                                width: tokenSize,
                                                                                height: tokenSize,
                                                                                borderRadius: 999,
                                                                                borderWidth: 2,
                                                                                borderColor: colors.textPrimary,
                                                                                opacity: haloOpacity,
                                                                                transform: [{ scale: haloScale }],
                                                                        }}
                                                                />
                                                        )}

                                                        {canMove && (
                                                                <View
                                                                        pointerEvents="none"
                                                                        style={{
                                                                                position: 'absolute',
                                                                                width: tokenSize,
                                                                                height: tokenSize,
                                                                                borderRadius: 999,
                                                                                borderWidth: 2,
                                                                                borderColor: colors.textPrimary,
                                                                                transform: [{ scale: 1.12 }],
                                                                        }}
                                                                />
                                                        )}

                                                        <Image
                                                                source={PAWN_IMAGE[pawn.color]}
                                                                style={{ width: tokenSize, height: tokenSize }}
                                                                contentFit="contain"
                                                                transition={0}
                                                        />

                                                        {(inHome || finished) && (
                                                                <View
                                                                        pointerEvents="none"
                                                                        style={{
                                                                                position: 'absolute',
                                                                                right: -tokenSize * 0.05,
                                                                                top: -tokenSize * 0.05,
                                                                                width: tokenSize * 0.42,
                                                                                height: tokenSize * 0.42,
                                                                                borderRadius: 999,
                                                                                backgroundColor: colors.spaceDeep,
                                                                                borderWidth: 1,
                                                                                borderColor: finished ? colors.win : colors.pastelPeach,
                                                                                alignItems: 'center',
                                                                                justifyContent: 'center',
                                                                        }}
                                                                >
                                                                        <MaterialCommunityIcons
                                                                                name={finished ? 'check-bold' : 'crown'}
                                                                                size={tokenSize * 0.25}
                                                                                color={finished ? colors.win : colors.pastelPeach}
                                                                        />
                                                                </View>
                                                        )}
                                                </Pressable>
                                        );
                                });
                        })}
                </View>
        );
}
