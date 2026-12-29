import { colors } from '@/theme/colors';
import { View } from 'react-native';
import Svg, { Circle, Polygon } from 'react-native-svg';

/** Estrela de cinco pontas num quadrado de 24x24, ponta para cima. */
const STAR_POINTS =
	'12,1 14.7,8.28 22.46,8.6 16.37,13.42 18.47,20.9 12,16.6 5.53,20.9 7.63,13.42 1.54,8.6 9.3,8.28';

interface IconProps {
	/** Lado do ícone em pixels. */
	size: number;
}

/** Estrela de vida: dourada quando recolhida, apagada quando o espaço está vazio. */
export function StarIcon({ size, dimmed = false }: IconProps & { dimmed?: boolean }) {
	return (
		<Svg width={size} height={size} viewBox="0 0 24 24">
			<Polygon
				points={STAR_POINTS}
				fill={dimmed ? 'rgba(148, 163, 184, 0.22)' : colors.bonusStar}
				stroke={dimmed ? 'rgba(148, 163, 184, 0.45)' : colors.bonusStarEdge}
				strokeWidth={1.2}
				strokeLinejoin="round"
			/>
		</Svg>
	);
}

/** Argola dourada: o mesmo aro no campo e no contador do canto. */
export function RingIcon({ size }: IconProps) {
	return (
		<Svg width={size} height={size} viewBox="0 0 24 24">
			<Circle cx={12} cy={12} r={8} stroke={colors.bonusRingDeep} strokeWidth={5.5} fill="none" />
			<Circle cx={12} cy={12} r={8} stroke={colors.bonusRing} strokeWidth={3.2} fill="none" />
			<Circle cx={12} cy={12} r={9.4} stroke={colors.bonusRingLight} strokeWidth={0.9} fill="none" />
		</Svg>
	);
}

/** Bolha de sabão: miolo translúcido, borda clara e um reflexo na lateral. */
export function BubbleIcon({ size }: IconProps) {
	return (
		<View style={{ width: size, height: size }}>
			<View
				style={{
					width: size,
					height: size,
					borderRadius: size / 2,
					backgroundColor: colors.bonusBubbleBody,
					borderWidth: Math.max(1, size * 0.07),
					borderColor: colors.bonusBubbleRim,
				}}
			/>
			<View
				style={{
					position: 'absolute',
					top: size * 0.16,
					left: size * 0.2,
					width: size * 0.26,
					height: size * 0.18,
					borderRadius: size * 0.13,
					backgroundColor: colors.bonusBubbleLight,
					transform: [{ rotate: '-24deg' }],
				}}
			/>
		</View>
	);
}

/** Brilho do rastro cintilante: estrela de quatro pontas, sem emoji (falta fonte no desktop). */
export function SparkleIcon({ size, dimmed = false }: IconProps & { dimmed?: boolean }) {
	return (
		<Svg width={size} height={size} viewBox="0 0 24 24">
			<Polygon
				points="12,1.5 14.4,9.6 22.5,12 14.4,14.4 12,22.5 9.6,14.4 1.5,12 9.6,9.6"
				fill={dimmed ? 'rgba(148, 163, 184, 0.3)' : colors.pastelPeach}
			/>
		</Svg>
	);
}
