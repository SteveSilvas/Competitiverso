import { BackButton } from '@/components/BackButton';
import { GameModeSelector } from '@/components/GameModePicker';
import { setPreferredMode } from '@/hooks/useGameModePreference';
import { useRoom } from '@/net/room/roomContext';
import { router, usePathname } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

interface BluetoothHeaderProps {
        /** Só mostra o botão de sair quando existe uma conexão aberta. */
        connected: boolean;
        onLeave: () => void;
}

/** Topo das telas online: voltar, modo de jogo (troca para bot/versus) e sair da partida. */
export function BluetoothHeader({ connected, onLeave }: BluetoothHeaderProps) {
        const gameId = usePathname().split('/').filter(Boolean)[0];
        const room = useRoom();
        const lan = room.transport === 'lan';

        return (
                <View className="w-full flex-row items-center justify-between">
                        <BackButton />
                        <View className="flex-row items-center gap-2">
                                {gameId ? (
                                        <GameModeSelector
                                                gameId={gameId}
                                                mode={room.transport}
                                                onChange={(next) => {
                                                        // O seletor geral da home passa a valer o modo escolhido aqui.
                                                        setPreferredMode(next);
                                                        if (next === 'bot' || next === 'versus') {
                                                                router.replace({ pathname: `/${gameId}`, params: { mode: next } } as any);
                                                        }
                                                }}
                                        />
                                ) : (
                                        <View className={`bg-space-surface border px-3 py-2 rounded-xl ${lan ? 'border-pastel-sky/40' : 'border-pastel-lavender/40'}`}>
                                                <Text className={`font-bold text-xs ${lan ? 'text-pastel-sky' : 'text-pastel-lavender'}`}>
                                                        {lan ? '📶 Rede local' : '📶 Bluetooth'}
                                                </Text>
                                        </View>
                                )}
                                {connected && (
                                        <Pressable
                                                onPress={onLeave}
                                                className="bg-space-surface border border-space-border px-3 py-2 rounded-xl active:opacity-75"
                                        >
                                                <Text className="text-slate-300 font-bold text-xs">Sair</Text>
                                        </Pressable>
                                )}
                        </View>
                </View>
        );
}
