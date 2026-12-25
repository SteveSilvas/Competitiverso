import { Hexagon } from '@/components/Hexagon';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, Text } from 'react-native';

interface HexActionButtonProps {
        icon: keyof typeof MaterialCommunityIcons.glyphMap;
        label: string;
        color: string;
        onPress: () => void;
        /** Segurar também vale (a caixa desce enquanto o dedo está no hexágono). */
        onPressIn?: () => void;
        onPressOut?: () => void;
        disabled?: boolean;
        /** Largura do hexágono. 46 é o tamanho dos controles de partida. */
        size?: number;
        testID?: string;
}

/** Ação de partida no mesmo padrão do botão de modo: hexágono com o nome embaixo. */
export function HexActionButton({
        icon,
        label,
        color,
        onPress,
        onPressIn,
        onPressOut,
        disabled = false,
        size = 46,
        testID,
}: HexActionButtonProps) {
        return (
                <Pressable
                        testID={testID}
                        onPress={onPress}
                        onPressIn={onPressIn}
                        onPressOut={onPressOut}
                        disabled={disabled}
                        accessibilityRole="button"
                        accessibilityLabel={label}
                        className={`items-center ${disabled ? 'opacity-40' : 'active:opacity-70'}`}
                        style={{ width: size + 8 }}
                >
                        <Hexagon width={size} color={color} fillOpacity={0.16} strokeWidth={1.4}>
                                <MaterialCommunityIcons name={icon} size={Math.round(size * 0.46)} color={color} />
                        </Hexagon>
                        <Text numberOfLines={1} className="font-bold mt-1" style={{ fontSize: 9, color }}>
                                {label}
                        </Text>
                </Pressable>
        );
}
