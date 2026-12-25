import { LINE_CLEAR_MS } from '@/constants/lineClear';
import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';

/** Cor do corte: branco quente, que aparece tanto nos blocos quanto nos caixotes. */
const CUT_COLOR = '#F8FAFC';

type LineCutProps = {
        /** Linhas que vão sair, na posição em que estão agora (índice do tabuleiro). */
        rows: number[];
        /** Lado da célula, em pixels. */
        cell: number;
        /** Largura da grade, em pixels. */
        width: number;
        testID?: string;
};

/**
 * Animação de linha cheia saindo: cada linha pisca no lugar, um corte horizontal
 * cresce do meio para as pontas e o clarão fecha. Fica por cima da grade, sem
 * capturar toque, e roda uma vez por limpeza: quem desenha só monta enquanto a
 * limpeza existe, então cada linha nova começa a animação do zero.
 */
export function LineCut({ rows, cell, width, testID = 'line-cut' }: LineCutProps) {
        const [progress] = useState(() => new Animated.Value(0));

        useEffect(() => {
                progress.setValue(0);
                Animated.timing(progress, {
                        toValue: 1,
                        duration: LINE_CLEAR_MS,
                        easing: Easing.linear,
                        useNativeDriver: true,
                }).start();

                return () => progress.stopAnimation();
        }, [progress, rows]);

        // Três piscadas curtas antes do corte: é o aviso de que a linha vai sair.
        const blink = progress.interpolate({
                inputRange: [0, 0.1, 0.22, 0.34, 0.46, 0.58, 0.8, 1],
                outputRange: [0, 0.9, 0.08, 0.9, 0.08, 0.85, 0.35, 0],
        });
        // O corte espera as piscadas e então varre a linha do centro para as bordas.
        const cutScaleX = progress.interpolate({
                inputRange: [0, 0.55, 0.78, 1],
                outputRange: [0.02, 0.02, 1, 1],
        });
        const cutOpacity = progress.interpolate({
                inputRange: [0, 0.54, 0.62, 0.92, 1],
                outputRange: [0, 0, 1, 1, 0],
        });
        const glowOpacity = progress.interpolate({
                inputRange: [0, 0.54, 0.64, 0.92, 1],
                outputRange: [0, 0, 0.45, 0.45, 0],
        });

        return (
                <View pointerEvents="none" testID={testID} style={{ position: 'absolute', left: 0, top: 0, width, height: '100%' }}>
                        {rows.map((row) => (
                                <View
                                        key={`cut-${row}`}
                                        testID={`${testID}-row-${row}`}
                                        style={{ position: 'absolute', left: 0, top: row * cell, width, height: cell }}
                                >
                                        <Animated.View
                                                style={{
                                                        position: 'absolute',
                                                        left: 0,
                                                        right: 0,
                                                        top: 0,
                                                        bottom: 0,
                                                        backgroundColor: CUT_COLOR,
                                                        opacity: blink,
                                                }}
                                        />
                                        {/* O corte: um halo largo e um fio branco no meio da linha. */}
                                        <Animated.View
                                                style={{
                                                        position: 'absolute',
                                                        left: 0,
                                                        width,
                                                        top: cell / 2 - 7,
                                                        height: 14,
                                                        borderRadius: 7,
                                                        backgroundColor: CUT_COLOR,
                                                        opacity: glowOpacity,
                                                        transform: [{ scaleX: cutScaleX }, { scaleY: 0.35 }],
                                                }}
                                        />
                                        <Animated.View
                                                style={{
                                                        position: 'absolute',
                                                        left: 0,
                                                        width,
                                                        top: cell / 2 - 2,
                                                        height: 4,
                                                        borderRadius: 2,
                                                        backgroundColor: CUT_COLOR,
                                                        opacity: cutOpacity,
                                                        transform: [{ scaleX: cutScaleX }],
                                                }}
                                        />
                                </View>
                        ))}
                </View>
        );
}
