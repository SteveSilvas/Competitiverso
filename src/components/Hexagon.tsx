import { colors } from '@/theme/colors';
import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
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

export function Hexagon({ width, color, fillOpacity = 0.14, strokeWidth = 1.5, dimmed, children }: HexagonProps) {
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
