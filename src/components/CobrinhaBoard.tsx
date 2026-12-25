import { CobrinhaDirection, CobrinhaSeat, CobrinhaState } from '@/engines/cobrinha/cobrinhaEngine';
import { colors } from '@/theme/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { View } from 'react-native';

/** Cor de cada cobra: coral para o assento 0, azul para o assento 1. */
export const COBRINHA_COLORS: [string, string] = [colors.pastelCoral, colors.pastelSky];
/** Tom fundo de cada cobra: borda da cabeça e sombra dos segmentos. */
const COBRINHA_DEEP: [string, string] = ['#B8706C', '#5B8FC7'];

const PADDING = 8;

interface Props {
        state: CobrinhaState;
        /** Lado do tabuleiro em pixels (o tabuleiro é quadrado). */
        size: number;
}

/** Posição dos dois olhos dentro da cabeça, apontando para onde a cobra vai. */
function eyesFor(direction: CobrinhaDirection): { left: number; top: number }[] {
        if (direction === 'right') return [{ left: 0.56, top: 0.24 }, { left: 0.56, top: 0.6 }];
        if (direction === 'left') return [{ left: 0.26, top: 0.24 }, { left: 0.26, top: 0.6 }];
        if (direction === 'up') return [{ left: 0.24, top: 0.26 }, { left: 0.6, top: 0.26 }];
        return [{ left: 0.24, top: 0.56 }, { left: 0.6, top: 0.56 }];
}

export function CobrinhaBoard({ state, size }: Props) {
        const { cols, rows } = state;
        const cell = Math.floor((size - PADDING * 2) / cols);
        const boardWidth = cell * cols;
        const boardHeight = cell * rows;
        const food = { col: state.food % cols, row: Math.floor(state.food / cols) };

        return (
                <View
                        testID="cobrinha-board"
                        style={{ width: size, height: boardHeight + PADDING * 2 }}
                        className="bg-space-surface border border-space-border rounded-3xl items-center justify-center"
                >
                        <View style={{ width: boardWidth, height: boardHeight }} className="bg-space-bg rounded-xl overflow-hidden">
                                {/* Xadrez suave: sem as casas o corpo da cobra some no fundo escuro. */}
                                {Array.from({ length: rows }).map((_, row) => (
                                        <View key={`row-${row}`} style={{ flexDirection: 'row' }}>
                                                {Array.from({ length: cols }).map((__, col) => (
                                                        <View
                                                                key={`cell-${row}-${col}`}
                                                                style={{
                                                                        width: cell,
                                                                        height: cell,
                                                                        backgroundColor:
                                                                                (row + col) % 2 === 0 ? 'rgba(255,255,255,0.02)' : 'transparent',
                                                                }}
                                                        />
                                                ))}
                                        </View>
                                ))}

                                <View
                                        style={{
                                                position: 'absolute',
                                                left: food.col * cell,
                                                top: food.row * cell,
                                                width: cell,
                                                height: cell,
                                        }}
                                        className="items-center justify-center"
                                >
                                        <MaterialCommunityIcons name="food-apple" size={cell * 0.86} color={colors.loss} />
                                </View>

                                {state.snakes.map((snake, seat) =>
                                        snake.cells.map((index, position) => {
                                                const isHead = position === 0;
                                                const col = index % cols;
                                                const row = Math.floor(index / cols);
                                                const inset = isHead ? 0.5 : 1.5;

                                                return (
                                                        <View
                                                                key={`snake-${seat}-${index}`}
                                                                testID={isHead ? `cobrinha-head-${seat}` : undefined}
                                                                style={{
                                                                        position: 'absolute',
                                                                        left: col * cell + inset,
                                                                        top: row * cell + inset,
                                                                        width: cell - inset * 2,
                                                                        height: cell - inset * 2,
                                                                        borderRadius: Math.max(2, cell * (isHead ? 0.34 : 0.26)),
                                                                        backgroundColor: COBRINHA_COLORS[seat as CobrinhaSeat],
                                                                        borderWidth: isHead ? 1.5 : 0,
                                                                        borderColor: COBRINHA_DEEP[seat as CobrinhaSeat],
                                                                        opacity: snake.alive ? 1 : 0.35,
                                                                }}
                                                        >
                                                                {isHead &&
                                                                        eyesFor(snake.direction).map((eye, eyeIndex) => (
                                                                                <View
                                                                                        key={`eye-${eyeIndex}`}
                                                                                        style={{
                                                                                                position: 'absolute',
                                                                                                left: `${eye.left * 100}%`,
                                                                                                top: `${eye.top * 100}%`,
                                                                                                width: cell * 0.16,
                                                                                                height: cell * 0.16,
                                                                                                borderRadius: cell * 0.08,
                                                                                                backgroundColor: colors.spaceDeep,
                                                                                        }}
                                                                                />
                                                                        ))}
                                                        </View>
                                                );
                                        })
                                )}

                                {/* Borda atravessável: o tracejado avisa que o lado oposto emenda aqui. */}
                                {state.walls === 'wrap' && (
                                        <View
                                                style={{
                                                        position: 'absolute',
                                                        left: 0,
                                                        top: 0,
                                                        right: 0,
                                                        bottom: 0,
                                                        borderWidth: 2,
                                                        borderStyle: 'dashed',
                                                        borderColor: colors.pastelMint,
                                                        borderRadius: 12,
                                                        opacity: 0.6,
                                                        pointerEvents: 'none',
                                                }}
                                        />
                                )}
                        </View>
                </View>
        );
}
