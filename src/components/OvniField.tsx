import { findOvniShip, type OvniFlame } from '@/constants/ovniShips';
import {
	OVNI_HALF_W,
	OVNI_MAX_LIVES,
	OVNI_X,
	OvniCollectible,
	OvniState,
} from '@/engines/ovni/ovniEngine';
import { colors } from '@/theme/colors';
import { LinearGradient } from 'expo-linear-gradient';
import { Image, ImageSourcePropType, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Polygon } from 'react-native-svg';

interface OvniFieldProps {
	state: OvniState;
	width: number;
	height: number;
	/** Arte da nave escolhida no modal de configuração; sem ela vale a prata. */
	ship?: ImageSourcePropType;
	/** Chama do motor na cor da nave; sem ela vale o azul de gás da prata. */
	flame?: OvniFlame;
	/** Liga ou desliga o rastro de brilho cintilante atrás do disco. */
	sparkleTrail?: boolean;
}

const UFO_SPRITE = require('../../assets/images/ovni/disco.png');
/** Sem nave escolhida vale a prata, que é a chama azul de gás. */
const FLAME_GAS = findOvniShip('prata').flame;

/** Estrela de cinco pontas num quadrado de 24x24, ponta para cima. */
const STAR_POINTS =
	'12,1 14.7,8.28 22.46,8.6 16.37,13.42 18.47,20.9 12,16.6 5.53,20.9 7.63,13.42 1.54,8.6 9.3,8.28';

/** Estrela de vida: dourada quando recolhida, apagada quando o espaço está vazio. */
function StarIcon({ size, dimmed = false }: { size: number; dimmed?: boolean }) {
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
function RingIcon({ size }: { size: number }) {
	return (
		<Svg width={size} height={size} viewBox="0 0 24 24">
			<Circle cx={12} cy={12} r={8} stroke={colors.bonusRingDeep} strokeWidth={5.5} fill="none" />
			<Circle cx={12} cy={12} r={8} stroke={colors.bonusRing} strokeWidth={3.2} fill="none" />
			<Circle cx={12} cy={12} r={9.4} stroke={colors.bonusRingLight} strokeWidth={0.9} fill="none" />
		</Svg>
	);
}

/** Bolha de sabão: miolo translúcido, borda clara e um reflexo na lateral. */
function BubbleIcon({ size }: { size: number }) {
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

/** Bônus no campo: o centro vem em frações do campo, como os obstáculos. */
function CollectibleItem({ item, width, height }: { item: OvniCollectible; width: number; height: number }) {
	const size = width * (item.kind === 'bubble' ? 0.1 : item.kind === 'ring' ? 0.085 : 0.08);

	return (
		<View
			testID={`ovni-coletavel-${item.kind}`}
			style={{
				position: 'absolute',
				left: item.x * width - size / 2,
				top: item.y * height - size / 2,
				width: size,
				height: size,
				// O halo do brilho segue a forma: sem o raio, o web desenha um quadrado.
				borderRadius: size / 2,
				alignItems: 'center',
				justifyContent: 'center',
				shadowColor: item.kind === 'bubble' ? colors.bonusBubbleRim : colors.bonusStar,
				shadowOffset: { width: 0, height: 0 },
				shadowOpacity: 0.9,
				shadowRadius: size * 0.45,
			}}
		>
			{item.kind === 'star' && <StarIcon size={size} />}
			{item.kind === 'ring' && <RingIcon size={size} />}
			{item.kind === 'bubble' && <BubbleIcon size={size} />}
		</View>
	);
}

const PHASE_THEMES = [
	{
		// Fase 1: Crateras (Lua)
		sky: require('../../assets/images/fases/ovni/ceu-1.png'),
		mountains: require('../../assets/images/fases/ovni/montanhas-1.png'),
		ground: require('../../assets/images/fases/ovni/solo-1.png'),
		rockBg: '#334155', // Ardósia lunar
		rockCap: '#475569',
		rockGlow: '#38bdf8', // Azul-celeste
	},
	{
		// Fase 2: Planeta Vermelho
		sky: require('../../assets/images/fases/ovni/ceu-2.png'),
		mountains: require('../../assets/images/fases/ovni/montanhas-2.png'),
		ground: require('../../assets/images/fases/ovni/solo-2.png'),
		rockBg: '#7c2d12', // Terracota marciana
		rockCap: '#9a3412',
		rockGlow: '#fb923c', // Laranja âmbar
	},
	{
		// Fase 3: Lua do Futuro
		sky: require('../../assets/images/fases/ovni/ceu-3.png'),
		mountains: require('../../assets/images/fases/ovni/montanhas-3.png'),
		ground: require('../../assets/images/fases/ovni/solo-3.png'),
		rockBg: '#1e1b4b', // Índigo metálico
		rockCap: '#312e81',
		rockGlow: '#22d3ee', // Ciano neon
	},
	{
		// Fase 4: Espaço em Chamas
		sky: require('../../assets/images/fases/ovni/ceu-4.png'),
		mountains: require('../../assets/images/fases/ovni/montanhas-4.png'),
		ground: require('../../assets/images/fases/ovni/solo-4.png'),
		rockBg: '#7f1d1d', // Rocha vulcânica
		rockCap: '#991b1b',
		rockGlow: '#facc15', // Amarelo incandescente
	},
	{
		// Fase 5: Mundo de Gelo
		sky: require('../../assets/images/fases/ovni/ceu-5.png'),
		mountains: require('../../assets/images/fases/ovni/montanhas-5.png'),
		ground: require('../../assets/images/fases/ovni/solo-5.png'),
		rockBg: '#164e63', // Gelo profundo
		rockCap: '#155e75',
		rockGlow: '#a5f3fc', // Cristal glacial
	},
	{
		// Fase 6: Cinturão de Asteroides
		sky: require('../../assets/images/fases/ovni/ceu-6.png'),
		mountains: require('../../assets/images/fases/ovni/montanhas-6.png'),
		ground: require('../../assets/images/fases/ovni/solo-6.png'),
		rockBg: '#44403c', // Pedra espacial
		rockCap: '#57534e',
		rockGlow: '#fbbf24', // Ouro meteórico
	},
	{
		// Fase 7: Nebulosa Tóxica
		sky: require('../../assets/images/fases/ovni/ceu-7.png'),
		mountains: require('../../assets/images/fases/ovni/montanhas-7.png'),
		ground: require('../../assets/images/fases/ovni/solo-7.png'),
		rockBg: '#14532d', // Basalto ácido
		rockCap: '#166534',
		rockGlow: '#4ade80', // Verde radioativo
	},
	{
		// Fase 8: Cidade Orbital
		sky: require('../../assets/images/fases/ovni/ceu-8.png'),
		mountains: require('../../assets/images/fases/ovni/montanhas-8.png'),
		ground: require('../../assets/images/fases/ovni/solo-8.png'),
		rockBg: '#3730a3', // Aço futurista
		rockCap: '#4338ca',
		rockGlow: '#f472b6', // Rosa cyberpunk
	},
	{
		// Fase 9: Buraco Negro
		sky: require('../../assets/images/fases/ovni/ceu-9.png'),
		mountains: require('../../assets/images/fases/ovni/montanhas-9.png'),
		ground: require('../../assets/images/fases/ovni/solo-9.png'),
		rockBg: '#3b0764', // Obsidiana cósmica
		rockCap: '#581c87',
		rockGlow: '#c084fc', // Ultravioleta
	},
	{
		// Fase 10: Núcleo Cósmico
		sky: require('../../assets/images/fases/ovni/ceu-10.png'),
		mountains: require('../../assets/images/fases/ovni/montanhas-10.png'),
		ground: require('../../assets/images/fases/ovni/solo-10.png'),
		rockBg: '#831843', // Plasma estelar
		rockCap: '#9d174d',
		rockGlow: '#ffffff', // Branco estelar
	},
];


export function OvniField({ state, width, height, ship, flame = FLAME_GAS, sparkleTrail = true }: OvniFieldProps) {
	const theme = PHASE_THEMES[state.phaseIndex] ?? PHASE_THEMES[0];
	const tileWidth = width * 2;

	// Bolha ativa: o disco fica translúcido e atravessa as colunas.
	const ghost = state.bubbleSeconds > 0;
	const hudIconSize = Math.max(12, Math.min(18, width * 0.045));

	// Velocidades do parallax
	const mountainOffset = -((state.distance * width * 0.3) % tileWidth);
	const groundOffset = -((state.distance * width) % tileWidth);

	// Posição e inclinação do disco
	const ufoWidth = width * (OVNI_HALF_W * 2) * 1.45;
	const ufoHeight = ufoWidth * (200 / 350);
	const ufoLeft = width * OVNI_X - ufoWidth / 2;
	const ufoTop = height * state.y - ufoHeight / 2;
	const tiltDeg = Math.max(-14, Math.min(14, state.vy * 18));

	return (
		<View style={[styles.container, { width, height }]}>
			{/* CAMADA 1: Céu */}
			<Image
				source={theme.sky}
				style={{ width, height, position: 'absolute', top: 0, left: 0 }}
				resizeMode="cover"
			/>

			{/* CAMADA 2: Montanhas (encaixadas atrás do solo) */}
			<View
				style={[
					styles.parallaxRow,
					{
						bottom: height * 0.08,
						height: height * 0.24,
						width: tileWidth * 2,
						transform: [{ translateX: mountainOffset }],
					},
				]}
			>
				<Image source={theme.mountains} style={{ width: tileWidth, height: '100%' }} resizeMode="stretch" />
				<Image source={theme.mountains} style={{ width: tileWidth, height: '100%' }} resizeMode="stretch" />
			</View>

			{/* CAMADA 3: Solo */}
			<View
				style={[
					styles.parallaxRow,
					{
						bottom: 0,
						height: height * 0.17,
						width: tileWidth * 2,
						transform: [{ translateX: groundOffset }],
					},
				]}
			>
				<Image source={theme.ground} style={{ width: tileWidth, height: '100%' }} resizeMode="stretch" />
				<Image source={theme.ground} style={{ width: tileWidth, height: '100%' }} resizeMode="stretch" />
			</View>

			{/* OBSTÁCULOS */}
			{state.obstacles.map((obs) => {
				const obsW = obs.width * width;
				const obsLeft = obs.x * width - obsW / 2;
				const topH = Math.max(0, (obs.gapCenter - obs.gapSize / 2) * height);
				const bottomTop = (obs.gapCenter + obs.gapSize / 2) * height;
				const bottomH = Math.max(0, height - bottomTop);

				return (
					<View key={obs.id} style={StyleSheet.absoluteFill} pointerEvents="none">
						{topH > 0 && (
							<View
								style={[
									styles.rockColumn,
									{ left: obsLeft, top: 0, width: obsW, height: topH, backgroundColor: theme.rockBg },
								]}
							>
								<View style={styles.rockShadowLeft} />
								<View style={styles.rockHighlightRight} />
								{topH > 50 && <View style={[styles.rockCrater, { top: topH * 0.35, left: '22%' }]} />}
								{topH > 90 && <View style={[styles.rockCraterSmall, { top: topH * 0.65, right: '25%' }]} />}
								<View
									style={[
										styles.rockCap,
										styles.rockCapTop,
										{ backgroundColor: theme.rockCap, borderBottomColor: theme.rockGlow },
									]}
								/>
							</View>
						)}

						{bottomH > 0 && (
							<View
								style={[
									styles.rockColumn,
									{ left: obsLeft, top: bottomTop, width: obsW, height: bottomH, backgroundColor: theme.rockBg },
								]}
							>
								<View style={styles.rockShadowLeft} />
								<View style={styles.rockHighlightRight} />
								{bottomH > 50 && <View style={[styles.rockCrater, { bottom: bottomH * 0.35, right: '22%' }]} />}
								{bottomH > 90 && <View style={[styles.rockCraterSmall, { bottom: bottomH * 0.65, left: '25%' }]} />}
								<View
									style={[
										styles.rockCap,
										styles.rockCapBottom,
										{ backgroundColor: theme.rockCap, borderTopColor: theme.rockGlow },
									]}
								/>
							</View>
						)}
					</View>
				);
			})}
			
			{/* BÔNUS COLETÁVEIS: estrela de vida, bolha de sabão e argolas */}
			{state.collectibles.map((item) => (
				<CollectibleItem key={item.id} item={item} width={width} height={height} />
			))}

			{/* RASTRO DE BRILHO CINTILANTE */}
			{sparkleTrail && state.sparkles.length > 0 && (
				<View pointerEvents="none" style={StyleSheet.absoluteFill} testID="ovni-rastro-cintilante">
					{state.sparkles.map((sparkle) => {
						const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(sparkle.phase));
						const opacity = Math.max(0, Math.min(1, sparkle.life * twinkle));
						const scale = 0.5 + sparkle.life * 0.65;
						const size = sparkle.size * scale;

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
									opacity,
									shadowColor: sparkle.color,
									shadowOffset: { width: 0, height: 0 },
									shadowOpacity: 0.95,
									shadowRadius: size * 1.4,
								}}
							/>
						);
					})}
				</View>
			)}

			{/* BOLHA DE SABÃO: o escudo que deixa o disco translúcido */}
			{ghost && (
				<View
					pointerEvents="none"
					testID="ovni-bolha-escudo"
					style={{
						position: 'absolute',
						left: ufoLeft - ufoWidth * 0.22,
						top: ufoTop - ufoHeight * 0.34,
						width: ufoWidth * 1.44,
						height: ufoWidth * 1.44,
						borderRadius: ufoWidth * 0.72,
						backgroundColor: colors.bonusBubbleBody,
						borderWidth: 2,
						borderColor: colors.bonusBubbleRim,
					}}
				/>
			)}

			{/* NAVE + LUZ DE PROPULSÃO SUAVE */}
			<View
				pointerEvents="none"
				style={{
					position: 'absolute',
					left: ufoLeft,
					top: ufoTop,
					width: ufoWidth,
					height: ufoHeight,
					opacity: ghost ? 0.45 : 1,
					transform: [{ rotate: `${tiltDeg}deg` }],
				}}
			>
				{/* 1. Brilho difuso vazando por baixo da borda (sem contorno duro) */}
				<View
					testID="ovni-chama"
					style={{
						position: 'absolute',
						top: ufoHeight * 0.56,
						left: ufoWidth * 0.16,
						width: ufoWidth * 0.68,
						height: ufoHeight * 0.22,
						borderRadius: 999,
						backgroundColor: state.thrust ? flame.halo : flame.haloApagado,
						opacity: state.thrust ? 0.55 : 0.15,
						shadowColor: flame.halo,
						shadowOffset: { width: 0, height: 4 },
						shadowOpacity: state.thrust ? 1 : 0.4,
						shadowRadius: state.thrust ? 16 : 6,
					}}
				/>

				{/* 2. Chamas na cor da nave se esvaecendo (apenas ao segurar) */}
				{state.thrust && (
					<>
						{/* Pluma externa dissolvendo para transparente */}
						<LinearGradient
								testID="ovni-pluma"
								colors={flame.pluma}
							locations={[0, 0.3, 0.65, 1]}
							start={{ x: 0.5, y: 0 }}
							end={{ x: 0.5, y: 1 }}
							style={{
								position: 'absolute',
								top: ufoHeight * 0.64,
								left: ufoWidth * 0.24,
								width: ufoWidth * 0.52,
								height: ufoHeight * 0.95,
								borderBottomLeftRadius: 999,
								borderBottomRightRadius: 999,
							}}
						/>

						{/* Núcleo interno concentrado, mais claro que a pluma */}
						<LinearGradient
								testID="ovni-nucleo"
								colors={flame.nucleo}
							locations={[0, 0.45, 1]}
							start={{ x: 0.5, y: 0 }}
							end={{ x: 0.5, y: 1 }}
							style={{
								position: 'absolute',
								top: ufoHeight * 0.63,
								left: ufoWidth * 0.36,
								width: ufoWidth * 0.28,
								height: ufoHeight * 0.55,
								borderBottomLeftRadius: 999,
								borderBottomRightRadius: 999,
							}}
						/>
					</>
				)}

				{/* 3. Sprite do Ovni escolhido por cima, cobrindo o topo do degradê */}
				<Image
					testID="ovni-disco"
					source={ship ?? UFO_SPRITE}
					style={{ width: '100%', height: '100%' }}
					resizeMode="contain"
				/>
			</View>

			{/* HUD DOS BÔNUS: argolas à esquerda, estrelas de vida à direita */}
			<View pointerEvents="none" style={styles.hud}>
				<View testID="ovni-hud-argolas" style={styles.hudPill}>
					<RingIcon size={hudIconSize} />
					<Text style={styles.hudValue}>{state.rings}</Text>
				</View>
				<View testID="ovni-hud-estrelas" style={[styles.hudPill, styles.hudStars]}>
					{state.lives === 0 ? (
						<StarIcon size={hudIconSize} dimmed />
					) : (
						Array.from({ length: Math.min(state.lives, OVNI_MAX_LIVES) }, (_, index) => (
							<StarIcon key={index} size={hudIconSize} />
						))
					)}
				</View>
			</View>

		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		overflow: 'hidden',
		borderRadius: 20,
		borderWidth: 1,
		borderColor: '#1e293b',
		backgroundColor: '#050814',
	},
	parallaxRow: {
		position: 'absolute',
		left: 0,
		flexDirection: 'row',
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
		gap: 5,
		paddingHorizontal: 8,
		paddingVertical: 4,
		borderRadius: 999,
		backgroundColor: 'rgba(5, 8, 20, 0.55)',
		borderWidth: 1,
		borderColor: 'rgba(148, 163, 184, 0.35)',
	},
	hudStars: {
		gap: 3,
	},
	hudValue: {
		color: colors.textPrimary,
		fontSize: 12,
		fontWeight: '900',
	},
	rockColumn: {
		position: 'absolute',
		borderColor: '#0f172a',
		borderLeftWidth: 2.5,
		borderRightWidth: 2.5,
		overflow: 'hidden',
	},
	rockShadowLeft: {
		position: 'absolute',
		top: 0,
		bottom: 0,
		left: 0,
		width: '26%',
		backgroundColor: 'rgba(15, 23, 42, 0.45)',
	},
	rockHighlightRight: {
		position: 'absolute',
		top: 0,
		bottom: 0,
		right: 0,
		width: '14%',
		backgroundColor: 'rgba(255, 255, 255, 0.14)',
	},
	rockCrater: {
		position: 'absolute',
		width: 14,
		height: 14,
		borderRadius: 7,
		backgroundColor: 'rgba(15, 23, 42, 0.5)',
		borderWidth: 1.5,
		borderColor: 'rgba(255, 255, 255, 0.2)',
	},
	rockCraterSmall: {
		position: 'absolute',
		width: 8,
		height: 8,
		borderRadius: 4,
		backgroundColor: 'rgba(15, 23, 42, 0.5)',
		borderWidth: 1,
		borderColor: 'rgba(255, 255, 255, 0.2)',
	},
	rockCap: {
		position: 'absolute',
		left: -2,
		right: -2,
		height: 12,
		borderColor: '#0f172a',
		borderWidth: 2,
	},
	rockCapTop: {
		bottom: 0,
		borderBottomLeftRadius: 8,
		borderBottomRightRadius: 8,
		borderBottomWidth: 2.5,
	},
	rockCapBottom: {
		top: 0,
		borderTopLeftRadius: 8,
		borderTopRightRadius: 8,
		borderTopWidth: 2.5,
	},
		ufoAura: {
		position: 'absolute',
		borderRadius: 999,
		shadowOffset: { width: 0, height: 0 },
		shadowOpacity: 0.9,
		shadowRadius: 14,
		elevation: 6,
	},
	thrusterWrapper: {
		position: 'absolute',
		alignItems: 'center',
	},
	thrusterOuter: {
		width: '100%',
		height: '100%',
		borderBottomLeftRadius: 999,
		borderBottomRightRadius: 999,
		borderTopLeftRadius: 12,
		borderTopRightRadius: 12,
		opacity: 0.65,
		shadowOffset: { width: 0, height: 6 },
		shadowOpacity: 1,
		shadowRadius: 12,
	},
	thrusterCore: {
		position: 'absolute',
		top: 2,
		width: '48%',
		height: '62%',
		backgroundColor: '#ffffff',
		borderBottomLeftRadius: 999,
		borderBottomRightRadius: 999,
		opacity: 0.9,
	},
});