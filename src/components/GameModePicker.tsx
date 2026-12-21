import {
        GameMode,
        MODE_UNAVAILABLE_HINT,
        bluetoothAvailable,
        modeOption,
        modesFor,
        platformModeOptions,
} from '@/constants/gameModes';
import { useViewportSize } from '@/hooks/useViewportSize';
import { colors } from '@/theme/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

const HEXAGON_HEIGHT_RATIO = 2 / Math.sqrt(3);
/** Pontos de um hexágono regular de ponta para cima, com margem para o traço. */
const HEXAGON_POINTS = '50,2.89 97.5,30.31 97.5,85.16 50,112.59 2.5,85.16 2.5,30.31';

interface HexagonProps {
        width: number;
        color: string;
        fillOpacity?: number;
        strokeWidth?: number;
        dimmed?: boolean;
        children?: ReactNode;
}

function Hexagon({ width, color, fillOpacity = 0.14, strokeWidth = 1.5, dimmed, children }: HexagonProps) {
        const height = width * HEXAGON_HEIGHT_RATIO;

        return (
                <View style={{ width, height }} pointerEvents="none">
                        <Svg width="100%" height="100%" viewBox="0 0 100 115.47" style={StyleSheet.absoluteFill}>
                                <Polygon
                                        points={HEXAGON_POINTS}
                                        fill={dimmed ? colors.spaceBg : color}
                                        fillOpacity={dimmed ? 1 : fillOpacity}
                                        stroke={dimmed ? colors.border : color}
                                        strokeWidth={strokeWidth * (100 / width)}
                                        strokeLinejoin="round"
                                />
                        </Svg>
                        <View className="absolute inset-0 items-center justify-center">{children}</View>
                </View>
        );
}

interface GameModeButtonProps {
        mode: GameMode;
        onPress: () => void;
        /** `wide` ocupa a largura toda com o texto completo; `pill` cabe no topo da partida. */
        variant?: 'pill' | 'wide';
}

/** Botão de ícone + texto que abre a escolha do modo de jogo. */
export function GameModeButton({ mode, onPress, variant = 'pill' }: GameModeButtonProps) {
        const option = modeOption(mode);
        const wide = variant === 'wide';

        return (
                <Pressable
                        onPress={onPress}
                        accessibilityRole="button"
                        accessibilityLabel={`Modo de jogo: ${option.title}. Toque para trocar.`}
                        className={`bg-space-surface border ${option.borderClass} rounded-xl active:opacity-75 flex-row items-center ${wide ? 'w-full px-4 py-3 gap-3' : 'px-3 py-2 gap-1.5'
                                }`}
                >
                        <Hexagon width={wide ? 38 : 24} color={option.color} fillOpacity={0.16} strokeWidth={1.2}>
                                <MaterialCommunityIcons name={option.icon} size={wide ? 20 : 13} color={option.color} />
                        </Hexagon>

                        <View className="flex-1">
                                {wide && (
                                        <Text className="text-slate-500 text-[10px] font-bold tracking-widest">
                                                MODO DE JOGO
                                        </Text>
                                )}
                                <Text className={`font-extrabold ${option.textClass} ${wide ? 'text-sm' : 'text-xs'}`}>
                                        {wide ? option.title : option.label}
                                </Text>
                        </View>

                        <MaterialCommunityIcons name="chevron-down" size={wide ? 18 : 14} color={option.color} />
                </Pressable>
        );
}

interface GameModeModalProps {
        visible: boolean;
        /** Sem `gameId` a escolha vale para qualquer jogo (home). */
        gameId?: string;
        current: GameMode;
        onSelect: (mode: GameMode) => void;
        onClose: () => void;
}

export function GameModeModal({ visible, gameId, current, onSelect, onClose }: GameModeModalProps) {
        const available = modesFor(gameId);
        const { width: viewportWidth } = useViewportSize();
        const contentWidth = Math.min(Math.max(viewportWidth - 40, 200), 408);
        const hexWidth = Math.max(60, Math.min(112, (contentWidth - 16) / 3));

        return (
                <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
                        <View className="flex-1 justify-end bg-black/70">
                                <Pressable
                                        className="absolute inset-0"
                                        onPress={onClose}
                                        accessibilityRole="button"
                                        accessibilityLabel="Fechar escolha do modo de jogo"
                                />

                                <View className="w-full max-w-md self-center bg-space-surface border-t border-space-border rounded-t-3xl px-5 pt-3 pb-7">
                                        <View className="self-center w-10 h-1 rounded-full bg-space-border mb-4" />

                                        <Text className="text-slate-100 text-lg font-extrabold">Modo de jogo</Text>
                                        <Text className="text-slate-500 text-xs mt-1 mb-4">
                                                {gameId
                                                        ? 'Escolha como esta partida vai acontecer.'
                                                        : 'A escolha vale para qualquer jogo do catálogo.'}
                                        </Text>

                                        <View className="flex-row items-start justify-center gap-2 mb-4">
                                                {platformModeOptions().map((option) => {
                                                        const enabled = available.includes(option.id);
                                                        const active = option.id === current;
                                                        const iconSize = Math.max(20, Math.min(32, Math.round(hexWidth * 0.28)));
                                                        const labelSize = Math.max(8, Math.min(10, Math.round(hexWidth * 0.085)));

                                                        return (
                                                                <Pressable
                                                                        key={option.id}
                                                                        disabled={!enabled}
                                                                        onPress={() => onSelect(option.id)}
                                                                        accessibilityRole="button"
                                                                        accessibilityState={{ selected: active, disabled: !enabled }}
                                                                        accessibilityLabel={`${option.title}${active ? ', em uso' : ''}. ${
                                                                                enabled
                                                                                        ? option.description
                                                                                        : MODE_UNAVAILABLE_HINT[option.id]
                                                                        }`}
                                                                        className={`items-center ${enabled ? 'active:opacity-80' : 'opacity-50'}`}
                                                                        style={{ width: hexWidth }}
                                                                >
                                                                        <Hexagon
                                                                                width={hexWidth}
                                                                                color={option.color}
                                                                                fillOpacity={active && enabled ? 0.28 : enabled ? 0.12 : 1}
                                                                                strokeWidth={active && enabled ? 2.2 : 1.4}
                                                                                dimmed={!enabled}
                                                                        >
                                                                                <MaterialCommunityIcons
                                                                                        name={option.icon}
                                                                                        size={iconSize}
                                                                                        color={enabled ? option.color : colors.textSecondary}
                                                                                />
                                                                                <Text
                                                                                        className={`font-black tracking-wider mt-1 ${
                                                                                                enabled ? option.textClass : 'text-slate-400'
                                                                                        }`}
                                                                                        style={{ fontSize: labelSize }}
                                                                                        numberOfLines={1}
                                                                                >
                                                                                        {option.label.toUpperCase()}
                                                                                </Text>
                                                                        </Hexagon>

                                                                        <View className="h-3.5 items-center justify-center mt-1">
                                                                                {active && enabled ? (
                                                                                        <Text
                                                                                                className={`text-[8px] font-black tracking-widest ${option.textClass}`}
                                                                                        >
                                                                                                EM USO
                                                                                        </Text>
                                                                                ) : null}
                                                                        </View>

                                                                        <Text className="text-slate-400 text-[10px] leading-[13px] text-center mt-1 px-0.5">
                                                                                {enabled
                                                                                        ? option.description
                                                                                        : MODE_UNAVAILABLE_HINT[option.id]}
                                                                        </Text>
                                                                </Pressable>
                                                        );
                                                })}
                                        </View>

                                        <Pressable
                                                onPress={onClose}
                                                accessibilityRole="button"
                                                className="mt-1 py-3 rounded-xl border border-space-border active:opacity-75"
                                        >
                                                <Text className="text-center text-slate-300 font-bold text-xs">Fechar</Text>
                                        </Pressable>
                                </View>
                        </View>
                </Modal>
        );
}

interface GameModeSelectorProps {
        mode: GameMode;
        /** Slug do jogo (`damas`). Sem ele, a escolha vale para qualquer jogo (home). */
        gameId?: string;
        onChange?: (mode: GameMode) => void;
        variant?: 'pill' | 'wide';
}

/** Botão + modal do modo de jogo. O Bluetooth sempre entra pela rota `/online` do jogo. */
export function GameModeSelector({ mode, gameId, onChange, variant = 'pill' }: GameModeSelectorProps) {
        const [open, setOpen] = useState(false);

        const handleSelect = (next: GameMode) => {
                setOpen(false);
                if (next !== mode) onChange?.(next);
                if (next === 'bluetooth' && gameId && bluetoothAvailable()) router.push(`/${gameId}/online` as any);
        };

        return (
                <>
                        <GameModeButton mode={mode} variant={variant} onPress={() => setOpen(true)} />
                        <GameModeModal
                                visible={open}
                                gameId={gameId}
                                current={mode}
                                onSelect={handleSelect}
                                onClose={() => setOpen(false)}
                        />
                </>
        );
}
