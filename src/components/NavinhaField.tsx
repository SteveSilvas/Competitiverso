import {
	NAVINHA_HALF_H,
	NAVINHA_SHIP_R,
	NAVINHA_X,
	NavinhaEnemy,
	NavinhaShot,
	NavinhaState,
	currentSector,
	navinhaEnemyY,
	navinhaFacing,
	navinhaShotAngle,
} from '@/engines/navinha/navinhaEngine';
import { colors } from '@/theme/colors';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, Polygon } from 'react-native-svg';

interface NavinhaFieldProps {
	state: NavinhaState;
	width: number;
	height: number;
}

interface Star {
	x: number;
	y: number;
	size: number;
	opacity: number;
}

/** Campo de estrelas fixo (sorteio de módulo, não de render): o parallax só desloca. */
function starField(count: number, seed: number): Star[] {
	let value = seed;
	const next = () => {
		value = (value * 1103515245 + 12345) % 2147483648;
		return value / 2147483648;
	};
	return Array.from({ length: count }, () => ({
		x: next(),
		y: next(),
		size: 1 + next() * 1.9,
		opacity: 0.28 + next() * 0.6,
	}));
}

/** Três camadas: as de trás correm devagar, as da frente acompanham o setor. */
const STAR_LAYERS = [
	{ stars: starField(30, 7), factor: 0.18 },
	{ stars: starField(20, 41), factor: 0.42 },
	{ stars: starField(12, 97), factor: 0.85 },
];

/** Inimigo no campo: drone apontando para a esquerda e asteroide girando. */
function EnemyFigure({ enemy, width, height }: { enemy: NavinhaEnemy; width: number; height: number }) {
	const size = width * enemy.radius * 2.6;
	const left = enemy.x * width - size / 2;
	const top = navinhaEnemyY(enemy) * height - size / 2;

	if (enemy.kind === 'asteroide') {
		return (
			<View
				testID="navinha-inimigo-asteroide"
				pointerEvents="none"
				style={{
					position: 'absolute',
					left,
					top,
					width: size,
					height: size,
					transform: [{ rotate: `${enemy.spin}deg` }],
				}}
			>
				<Svg width="100%" height="100%" viewBox="0 0 40 40">
					<Polygon
						points="20,2 31,7 38,18 35,30 25,38 12,36 3,26 2,14 10,5"
						fill={colors.navinhaRocha}
						stroke={colors.navinhaRochaEscura}
						strokeWidth={1.6}
						strokeLinejoin="round"
					/>
					<Polygon points="20,2 31,7 38,18 35,30 25,38 20,20" fill="rgba(0,0,0,0.22)" />
					<Circle cx={15} cy={14} r={3.4} fill={colors.navinhaRochaEscura} opacity={0.75} />
					<Circle cx={25} cy={26} r={2.4} fill={colors.navinhaRochaEscura} opacity={0.6} />
					<Circle cx={13} cy={27} r={1.7} fill={colors.navinhaRochaEscura} opacity={0.5} />
				</Svg>
			</View>
		);
	}

	return (
		<View testID="navinha-inimigo-drone" pointerEvents="none" style={{ position: 'absolute', left, top, width: size, height: size }}>
			<Svg width="100%" height="100%" viewBox="0 0 40 40">
				{/* Casco em diamante, bico para a esquerda: é para lá que ele avança. */}
				<Polygon
					points="2,20 18,7 34,12 30,20 34,28 18,33"
					fill={colors.navinhaInimigo}
					stroke={colors.navinhaInimigoEscuro}
					strokeWidth={1.6}
					strokeLinejoin="round"
				/>
				<Polygon points="2,20 18,7 20,20" fill="rgba(255,255,255,0.25)" />
				<Ellipse cx={20} cy={20} rx={5.2} ry={6.4} fill={colors.navinhaCabine} stroke={colors.navinhaInimigoEscuro} strokeWidth={1.2} />
				<Circle cx={9} cy={20} r={1.8} fill={colors.navinhaLaser} />
			</Svg>
		</View>
	);
}

/** Tiro: cápsula dourada com o miolo branco, girada na direção em que saiu. */
function ShotFigure({ shot, width, height }: { shot: NavinhaShot; width: number; height: number }) {
	const length = Math.max(8, width * 0.055);
	const thickness = Math.max(2.4, width * 0.012);

	return (
		<View
			testID="navinha-tiro"
			pointerEvents="none"
			style={{
				position: 'absolute',
				left: shot.x * width - length / 2,
				top: shot.y * height - thickness / 2,
				width: length,
				height: thickness,
				borderRadius: thickness,
				backgroundColor: colors.navinhaLaser,
				transform: [{ rotate: `${navinhaShotAngle(shot)}deg` }],
				shadowColor: colors.navinhaLaser,
				shadowOffset: { width: 0, height: 0 },
				shadowOpacity: 0.95,
				shadowRadius: thickness * 2,
			}}
		>
			<View
				style={{
					position: 'absolute',
					left: length * 0.2,
					right: length * 0.2,
					top: thickness * 0.25,
					height: thickness * 0.5,
					borderRadius: thickness,
					backgroundColor: colors.navinhaLaserNucleo,
				}}
			/>
		</View>
	);
}

/** Nave vista de cima, bico para a direita, inclinada pelo `vy` como no Ovni. */
function ShipFigure({ state, width, height }: { state: NavinhaState; width: number; height: number }) {
	const size = width * NAVINHA_SHIP_R * 3.1;
	const left = width * NAVINHA_X - size / 2;
	const top = height * state.y - size / 2;
	const tilt = navinhaFacing(state.vy);
	const hurt = state.invulnSeconds > 0;

	return (
		<View
			testID="navinha-nave"
			pointerEvents="none"
			style={{
				position: 'absolute',
				left,
				top,
				width: size,
				height: size,
				opacity: hurt ? 0.45 : 1,
				transform: [{ rotate: `${tilt}deg` }],
			}}
		>
			{/* Rastro do motor: some quando a nave cai, cresce quando o empuxo está ligado. */}
			<LinearGradient
				testID="navinha-chama"
				colors={
					state.thrust
						? ['rgba(125, 211, 252, 0.85)', 'rgba(56, 189, 248, 0.35)', 'rgba(56, 189, 248, 0)']
						: ['rgba(125, 211, 252, 0.4)', 'rgba(56, 189, 248, 0.12)', 'rgba(56, 189, 248, 0)']
				}
				locations={[0, 0.45, 1]}
				start={{ x: 1, y: 0.5 }}
				end={{ x: 0, y: 0.5 }}
				style={{
					position: 'absolute',
					top: size * 0.34,
					left: -size * (state.thrust ? 0.75 : 0.4),
					width: size * (state.thrust ? 0.85 : 0.5),
					height: size * 0.32,
					borderRadius: 999,
				}}
			/>
			<Svg width="100%" height="100%" viewBox="0 0 44 44">
				{/* Asas varridas e casco: o contorno escuro separa a nave do fundo estrelado. */}
				<Polygon
					points="8,22 18,6 27,9 20,22 27,35 18,38"
					fill={colors.navinhaAsa}
					stroke={colors.navinhaCascoSombra}
					strokeWidth={1.5}
					strokeLinejoin="round"
				/>
				<Polygon
					points="41,22 27,14 12,22 27,30"
					fill={colors.navinhaCasco}
					stroke={colors.navinhaCascoSombra}
					strokeWidth={1.5}
					strokeLinejoin="round"
				/>
				<Polygon points="41,22 27,14 27,22" fill="rgba(255,255,255,0.35)" />
				<Ellipse cx={26} cy={22} rx={5.4} ry={4.2} fill={colors.navinhaCabine} stroke={colors.navinhaCascoSombra} strokeWidth={1.2} />
				<Circle cx={12} cy={22} r={2} fill={colors.navinhaLaser} />
			</Svg>
		</View>
	);
}

export function NavinhaField({ state, width, height }: NavinhaFieldProps) {
	const hudIcon = Math.max(12, Math.min(18, width * 0.045));
	const sector = currentSector(state);

	return (
		<View testID="navinha-field" style={[styles.container, { width, height }]}>
			<LinearGradient
				colors={[colors.navinhaCeuAlto, colors.navinhaCeuBaixo]}
				start={{ x: 0.1, y: 0 }}
				end={{ x: 0.9, y: 1 }}
				style={StyleSheet.absoluteFill}
			/>

			{/* ESTRELAS: cada camada desliza com a distância percorrida e dá a volta no campo. */}
			{STAR_LAYERS.map((layer, layerIndex) => {
				const offset = (state.distance * layer.factor * width) % width;
				return layer.stars.map((star, starIndex) => (
					<View
						key={`${layerIndex}-${starIndex}`}
						pointerEvents="none"
						style={{
							position: 'absolute',
							left: (star.x * width - offset + width) % width,
							top: star.y * height,
							width: star.size,
							height: star.size,
							borderRadius: star.size,
							backgroundColor: '#FFFFFF',
							opacity: star.opacity,
						}}
					/>
				));
			})}

			{/* PLANETA AO FUNDO: um arco gigante que passa devagar, só para dar profundidade. */}
			<View
				pointerEvents="none"
				style={{
					position: 'absolute',
					right: -width * 0.55,
					bottom: -height * 0.5,
					width: width * 1.3,
					height: width * 1.3,
					borderRadius: width * 0.65,
					backgroundColor: 'rgba(129, 140, 248, 0.16)',
					borderWidth: 1,
					borderColor: 'rgba(196, 181, 253, 0.35)',
				}}
			/>

			{/* INIMIGOS */}
			{state.enemies.map((enemy) => (
				<EnemyFigure key={enemy.id} enemy={enemy} width={width} height={height} />
			))}

			{/* TIROS DA NAVE */}
			{state.shots.map((shot) => (
				<ShotFigure key={shot.id} shot={shot} width={width} height={height} />
			))}

			{/* FAÍSCAS: rastro do motor e explosões */}
			{state.sparkles.length > 0 && (
				<View pointerEvents="none" style={StyleSheet.absoluteFill} testID="navinha-faiscas">
					{state.sparkles.map((sparkle) => {
						const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(sparkle.phase));
						const size = sparkle.size * (0.5 + sparkle.life * 0.65);
						return (
							<View
								key={sparkle.id}
								style={{
									position: 'absolute',
									left: sparkle.x * width - size / 2,
									top: sparkle.y * height - size / 2,
									width: size,
									height: size,
									borderRadius: size / 2,
									backgroundColor: sparkle.color,
									opacity: Math.max(0, Math.min(1, sparkle.life * twinkle)),
									shadowColor: sparkle.color,
									shadowOffset: { width: 0, height: 0 },
									shadowOpacity: 0.9,
									shadowRadius: size * 1.3,
								}}
							/>
						);
					})}
				</View>
			)}

			{/* NAVE DO JOGADOR */}
			<ShipFigure state={state} width={width} height={height} />

			{/* HUD: vidas à esquerda, inimigos do setor à direita */}
			<View pointerEvents="none" style={styles.hud}>
				<View testID="navinha-hud-vidas" style={styles.hudPill}>
					{Array.from({ length: state.lives }, (_, index) => (
						<MaterialCommunityIcons key={index} name="heart" size={hudIcon} color={colors.pastelRose} />
					))}
					{state.lives === 0 && (
						<MaterialCommunityIcons name="heart-outline" size={hudIcon} color="rgba(148, 163, 184, 0.6)" />
					)}
				</View>
				<View testID="navinha-hud-setor" style={styles.hudPill}>
					<MaterialCommunityIcons name="target" size={hudIcon} color={colors.navinhaLaser} />
					<Text style={styles.hudValue}>
						{state.destroyed}/{sector.goal}
					</Text>
				</View>
			</View>

			{/* O chão do setor: encostar custa uma vida. */}
			<View pointerEvents="none" style={styles.ground} />
			<View pointerEvents="none" style={[styles.groundLine, { height: NAVINHA_HALF_H * height }]} />
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		overflow: 'hidden',
		borderRadius: 20,
		borderWidth: 1,
		borderColor: colors.border,
		backgroundColor: colors.navinhaCeuAlto,
	},
	hud: {
		position: 'absolute',
		top: 10,
		left: 10,
		right: 10,
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
	},
	hudPill: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 4,
		paddingHorizontal: 8,
		paddingVertical: 4,
		borderRadius: 999,
		backgroundColor: 'rgba(5, 8, 20, 0.55)',
		borderWidth: 1,
		borderColor: 'rgba(148, 163, 184, 0.35)',
	},
	hudValue: {
		color: colors.textPrimary,
		fontSize: 12,
		fontWeight: '900',
	},
	ground: {
		position: 'absolute',
		left: 0,
		right: 0,
		bottom: 0,
		height: '4%',
		backgroundColor: 'rgba(30, 41, 59, 0.85)',
	},
	groundLine: {
		position: 'absolute',
		left: 0,
		right: 0,
		bottom: 0,
		backgroundColor: 'rgba(56, 189, 248, 0.18)',
	},
});
