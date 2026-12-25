import { colors } from '@/theme/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRef, useState } from 'react';
import { Animated, GestureResponderEvent, Platform, Text, View } from 'react-native';

export type JoystickDirection = 'up' | 'down' | 'left' | 'right';

const ALL_DIRECTIONS: JoystickDirection[] = ['up', 'down', 'left', 'right'];

/**
 * Direção dominante de um arrasto. Devolve `null` dentro da zona morta, para o
 * dedo parado no centro não virar o objeto sem querer.
 */
export function joystickDirection(dx: number, dy: number, deadZone: number): JoystickDirection | null {
        if (Math.hypot(dx, dy) < deadZone) return null;
        if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'right' : 'left';
        return dy > 0 ? 'down' : 'up';
}

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

interface Props {
        /** Diâmetro do anel externo, em pixels. */
        size: number;
        color: string;
        label: string;
        disabled?: boolean;
        /** Direções que o jogo usa: as outras não desenham seta nem chamam o handler. */
        directions?: JoystickDirection[];
        /** Chamado só quando a direção muda, não a cada movimento do dedo. */
        onDirection: (direction: JoystickDirection) => void;
        testID?: string;
}

/** Direcional de polegar: arraste o círculo de dentro do anel para virar. */
export function Joystick({ size, color, label, disabled = false, directions = ALL_DIRECTIONS, onDirection, testID }: Props) {
        const [offset] = useState(() => new Animated.ValueXY({ x: 0, y: 0 }));
        const [active, setActive] = useState(false);
        const finger = useRef({ x: 0, y: 0 });
        const lastDirection = useRef<JoystickDirection | null>(null);

        const travel = size * 0.27;
        // Zona morta pequena: no jogo de tabuleiro o toque curto também precisa virar.
        const deadZone = travel * 0.32;

        function handleGrant(event: GestureResponderEvent) {
                finger.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
                setActive(true);
        }

        function handleMove(event: GestureResponderEvent) {
                const dx = event.nativeEvent.pageX - finger.current.x;
                const dy = event.nativeEvent.pageY - finger.current.y;
                offset.setValue({ x: clamp(dx, travel), y: clamp(dy, travel) });

                const direction = joystickDirection(dx, dy, deadZone);
                if (direction && direction !== lastDirection.current && directions.includes(direction)) {
                        lastDirection.current = direction;
                        onDirection(direction);
                }
        }

        function release() {
                lastDirection.current = null;
                setActive(false);
                Animated.spring(offset, {
                        toValue: { x: 0, y: 0 },
                        useNativeDriver: Platform.OS !== 'web',
                        friction: 7,
                        tension: 120,
                }).start();
        }

        const chevron = (name: 'chevron-up' | 'chevron-down' | 'chevron-left' | 'chevron-right', position: object) => (
                <View style={[{ position: 'absolute' }, position]} pointerEvents="none">
                        <MaterialCommunityIcons name={name} size={Math.max(10, size * 0.13)} color={`${color}77`} />
                </View>
        );

        return (
                <View className="items-center">
                        <View
                                onStartShouldSetResponder={() => !disabled}
                                onMoveShouldSetResponder={() => !disabled}
                                onResponderGrant={handleGrant}
                                onResponderMove={handleMove}
                                onResponderRelease={release}
                                onResponderTerminate={release}
                                testID={testID}
                                accessibilityRole="adjustable"
                                accessibilityLabel={`${label}: direcional`}
                                accessibilityHint="Arraste o círculo de dentro para a direção."
                                style={{
                                        width: size,
                                        height: size,
                                        borderRadius: size / 2,
                                        borderWidth: 2,
                                        borderColor: active ? `${color}CC` : `${color}55`,
                                        backgroundColor: colors.spaceDeep,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        opacity: disabled ? 0.4 : 1,
                                }}
                        >
                                {directions.includes('up') && chevron('chevron-up', { top: size * 0.05, left: 0, right: 0, alignItems: 'center' })}
                                {directions.includes('down') && chevron('chevron-down', { bottom: size * 0.05, left: 0, right: 0, alignItems: 'center' })}
                                {directions.includes('left') && chevron('chevron-left', { left: size * 0.05, top: 0, bottom: 0, justifyContent: 'center' })}
                                {directions.includes('right') && chevron('chevron-right', { right: size * 0.05, top: 0, bottom: 0, justifyContent: 'center' })}

                                <Animated.View style={{ transform: offset.getTranslateTransform() }}>
                                        <View
                                                style={{
                                                        width: size * 0.46,
                                                        height: size * 0.46,
                                                        borderRadius: size * 0.23,
                                                        backgroundColor: `${color}33`,
                                                        borderWidth: 2,
                                                        borderColor: active ? color : `${color}AA`,
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                }}
                                        >
                                                <View
                                                        style={{
                                                                width: size * 0.15,
                                                                height: size * 0.15,
                                                                borderRadius: size * 0.075,
                                                                backgroundColor: color,
                                                        }}
                                                />
                                        </View>
                                </Animated.View>
                        </View>

                        <Text className="text-[10px] font-extrabold mt-1" style={{ color }}>
                                {label.toUpperCase()}
                        </Text>
                </View>
        );
}
