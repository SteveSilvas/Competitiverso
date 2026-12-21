import { Hexagon } from '@/components/Hexagon';
import { colors } from '@/theme/colors';
import { Pressable, Text } from 'react-native';

export const PROFILE_NAME_LIMIT = 10;

export function profileInitials(name: string): string {
        const parts = name.trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return '?';
        const first = Array.from(parts[0])[0] ?? '';
        if (parts.length === 1) return first.toUpperCase();
        const last = Array.from(parts[parts.length - 1])[0] ?? '';
        return `${first}${last}`.toUpperCase();
}

export function truncateProfileName(name: string, limit = PROFILE_NAME_LIMIT): string {
        const clean = name.trim();
        const chars = Array.from(clean);
        if (chars.length <= limit) return clean;
        return `${chars.slice(0, limit).join('').trimEnd()}…`;
}

interface ProfileButtonProps {
        name: string;
        onPress: () => void;
        compact?: boolean;
}

/** Hexágono com as iniciais e o apelido truncado; abre a tela de perfil. */
export function ProfileButton({ name, onPress, compact = false }: ProfileButtonProps) {
        const clean = name.trim();
        const label = clean ? truncateProfileName(clean) : 'Perfil';

        return (
                <Pressable
                        onPress={onPress}
                        accessibilityRole="button"
                        accessibilityLabel={clean ? `Abrir perfil de ${clean}` : 'Abrir perfil'}
                        className="items-center active:opacity-75"
                        style={{ width: compact ? 54 : 60 }}
                >
                        <Hexagon width={compact ? 42 : 50} color={colors.pastelLavender} fillOpacity={0.16} strokeWidth={1.4}>
                                <Text
                                        className="font-black text-pastel-lavender"
                                        style={{ fontSize: compact ? 16 : 18 }}
                                        numberOfLines={1}
                                >
                                        {profileInitials(clean)}
                                </Text>
                        </Hexagon>
                        <Text
                                numberOfLines={1}
                                className="text-slate-300 font-bold mt-1"
                                style={{ fontSize: compact ? 8 : 9 }}
                        >
                                {label}
                        </Text>
                </Pressable>
        );
}
