import { CobrinhaWalls } from '@/engines/cobrinha/cobrinhaEngine';
import { Pressable, Text, View } from 'react-native';

interface WallsOption {
        id: CobrinhaWalls;
        /** Nome curto no cartão; o cabeçalho da seção já diz que são bordas. */
        label: string;
        hint: string;
}

export const COBRINHA_WALLS_OPTIONS: WallsOption[] = [
        { id: 'solid', label: 'Duras', hint: 'Bater na borda encerra a partida.' },
        { id: 'wrap', label: 'Atravessáveis', hint: 'Sai de um lado e volta pelo outro.' },
];

interface Props {
        value: CobrinhaWalls;
        onChange: (walls: CobrinhaWalls) => void;
}

/** Borda da pista, escolhida no modal de configuração antes da partida. */
export function CobrinhaBordersPicker({ value, onChange }: Props) {
        return (
                <View className="mb-4">
                        <Text className="text-slate-500 text-[10px] font-bold tracking-widest">BORDAS DO TABULEIRO</Text>

                        <View className="flex-row gap-2 mt-2">
                                {COBRINHA_WALLS_OPTIONS.map((option) => {
                                        const active = option.id === value;

                                        return (
                                                <Pressable
                                                        key={option.id}
                                                        testID={`bordas-${option.id}`}
                                                        onPress={() => onChange(option.id)}
                                                        accessibilityRole="button"
                                                        accessibilityState={{ selected: active }}
                                                        accessibilityLabel={`Bordas ${option.label.toLowerCase()}${active ? ', em uso' : ''}. ${option.hint}`}
                                                        className={`flex-1 rounded-xl border px-3 py-2.5 active:opacity-75 ${
                                                                active ? 'border-pastel-mint bg-pastel-mint/10' : 'border-space-border bg-space-deep'
                                                        }`}
                                                >
                                                        <Text
                                                                className={`text-xs font-extrabold ${
                                                                        active ? 'text-pastel-mint' : 'text-slate-300'
                                                                }`}
                                                        >
                                                                {option.label}
                                                        </Text>
                                                        <Text className="text-slate-400 text-[10px] leading-[13px] mt-0.5">
                                                                {option.hint}
                                                        </Text>
                                                </Pressable>
                                        );
                                })}
                        </View>
                </View>
        );
}
