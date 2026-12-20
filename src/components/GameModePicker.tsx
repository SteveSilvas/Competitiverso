import {
        GameMode,
        MODE_UNAVAILABLE_HINT,
        bluetoothAvailable,
        modeOption,
        modesFor,
        platformModeOptions,
} from '@/constants/gameModes';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';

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
                        <View
                                className={`${wide ? 'w-10 h-10 rounded-xl' : 'w-6 h-6 rounded-lg'
                                        } items-center justify-center ${option.iconClass}`}
                        >
                                <MaterialCommunityIcons name={option.icon} size={wide ? 22 : 14} color={option.color} />
                        </View>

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

                                        {platformModeOptions().map((option) => {
                                                const enabled = available.includes(option.id);
                                                const active = option.id === current;

                                                return (
                                                        <Pressable
                                                                key={option.id}
                                                                disabled={!enabled}
                                                                onPress={() => onSelect(option.id)}
                                                                accessibilityRole="button"
                                                                accessibilityState={{ selected: active, disabled: !enabled }}
                                                                className={`flex-row items-center gap-3 rounded-2xl border px-3 py-3 mb-2.5 bg-space-bg/40 ${enabled ? option.borderClass : 'border-space-border'
                                                                        } ${active && enabled ? 'bg-space-bg' : ''} ${enabled ? 'active:opacity-80' : 'opacity-45'}`}
                                                        >
                                                                <View
                                                                        className={`w-[68px] h-[68px] rounded-2xl items-center justify-center ${enabled ? option.iconClass : 'bg-space-border/40'
                                                                                }`}
                                                                >
                                                                        <MaterialCommunityIcons
                                                                                name={option.icon}
                                                                                size={34}
                                                                                color={enabled ? option.color : '#64748B'}
                                                                        />
                                                                </View>

                                                                <View className="flex-1">
                                                                        <View className="flex-row items-center gap-2">
                                                                                <Text
                                                                                        className={`font-extrabold text-base ${enabled ? option.textClass : 'text-slate-400'
                                                                                                }`}
                                                                                >
                                                                                        {option.title}
                                                                                </Text>
                                                                                {active && enabled && (
                                                                                        <Text className="text-[9px] font-bold text-space-deep bg-pastel-mint px-1.5 py-0.5 rounded-full">
                                                                                                EM USO
                                                                                        </Text>
                                                                                )}
                                                                        </View>
                                                                        <Text className="text-slate-400 text-xs mt-1 leading-4">
                                                                                {enabled
                                                                                        ? option.description
                                                                                        : MODE_UNAVAILABLE_HINT[option.id]}
                                                                        </Text>
                                                                </View>

                                                                {enabled && (
                                                                        <MaterialCommunityIcons
                                                                                name={active ? 'check-circle' : 'chevron-right'}
                                                                                size={20}
                                                                                color={active ? option.color : '#475569'}
                                                                        />
                                                                )}
                                                        </Pressable>
                                                );
                                        })}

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
