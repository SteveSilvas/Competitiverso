import { CAIXAS_COLS, CAIXAS_ROWS, CaixasState, landingRow } from '@/engines/caixas/caixasEngine';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';

import { LineCut } from './LineCut';

/** Madeira clara do caixote (só nos estilhaços) e o destaque de quem está caindo. */
export const CAIXAS_BOX_COLOR = '#D9A066';
export const CAIXAS_FALLING_COLOR = '#FBBF24';

/** Caixote e construtor: arte exportada à mão em `assets/images/caixas/`. */
const CRATE_SOURCE = require('../../assets/images/caixas/crate.png');
const BUILDER_SOURCE = require('../../assets/images/caixas/builder.png');

/** Duração da explosão: a tela espera isso antes de mostrar o resultado. */
export const CAIXAS_EXPLOSION_MS = 900;
const PADDING = 6;
const DEBRIS_COUNT = 8;
const DEBRIS_COLORS = [CAIXAS_BOX_COLOR, CAIXAS_FALLING_COLOR, '#FCA5A5'];

/**
 * Uma caixa do poço. O respiro é `padding` dentro da célula, e não `margin`:
 * margem soma em cada coluna e estoura a largura da grade, que corta o excesso.
 * O caixote é a imagem; `halo` acende o brilho de quem está caindo e `dashed`
 * deixa só a sombra de onde a caixa vai bater.
 */
function BoxCell({
	size,
	halo,
	dashed,
	testID,
}: {
	size: number;
	halo?: boolean;
	dashed?: boolean;
	testID?: string;
}) {
	return (
		<View testID={testID} style={{ width: size, height: size, padding: 1 }}>
			{dashed ? (
				<View
					style={{
						flex: 1,
						borderColor: CAIXAS_FALLING_COLOR,
						borderWidth: 2,
						borderStyle: 'dashed',
						borderRadius: 4,
					}}
				/>
			) : (
				<>
					{halo && (
						<View
							style={{
								position: 'absolute',
								left: 0,
								top: 0,
								right: 0,
								bottom: 0,
								borderRadius: 5,
								backgroundColor: CAIXAS_FALLING_COLOR,
								opacity: 0.4,
							}}
						/>
					)}
					<Image source={CRATE_SOURCE} style={{ flex: 1 }} contentFit="contain" />
				</>
			)}
		</View>
	);
}

/**
 * A caixa que caiu na casa do construtor: clarão, núcleo branco, anel que abre
 * e estilhaços girando para fora com a gravidade puxando de volta. Monta
 * quando a explosão aparece no estado e roda uma vez só — reiniciar a partida
 * desmonta ela, então a próxima começa do zero.
 */
function Explosion({ row, col, cell }: { row: number; col: number; cell: number }) {
	const [progress] = useState(() => new Animated.Value(0));

	useEffect(() => {
		Animated.timing(progress, {
			toValue: 1,
			duration: CAIXAS_EXPLOSION_MS,
			easing: Easing.out(Easing.cubic),
			useNativeDriver: true,
		}).start();
	}, [progress]);

	const flash = cell * 3;
	const core = cell * 1.5;
	const fade = progress.interpolate({ inputRange: [0, 0.4, 1], outputRange: [1, 0.85, 0] });
	const flashScale = progress.interpolate({ inputRange: [0, 0.18, 1], outputRange: [0.15, 1, 1.6] });
	const ringScale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.25, 2.8] });
	const ringOpacity = progress.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 0.6, 0] });

	return (
		<View
			pointerEvents="none"
			testID="caixas-explosion"
			style={{ position: 'absolute', left: col * cell, top: row * cell, width: cell, height: cell }}
		>
			<Animated.View
				style={{
					position: 'absolute',
					left: (cell - flash) / 2,
					top: (cell - flash) / 2,
					width: flash,
					height: flash,
					borderRadius: flash / 2,
					backgroundColor: CAIXAS_FALLING_COLOR,
					opacity: fade,
					transform: [{ scale: flashScale }],
				}}
			/>
			<Animated.View
				style={{
					position: 'absolute',
					left: (cell - core) / 2,
					top: (cell - core) / 2,
					width: core,
					height: core,
					borderRadius: core / 2,
					backgroundColor: '#FEF3C7',
					opacity: fade,
					transform: [{ scale: flashScale }],
				}}
			/>
			<Animated.View
				style={{
					position: 'absolute',
					left: (cell - core) / 2,
					top: (cell - core) / 2,
					width: core,
					height: core,
					borderRadius: core / 2,
					borderWidth: 3,
					borderColor: '#FCA5A5',
					opacity: ringOpacity,
					transform: [{ scale: ringScale }],
				}}
			/>
			{Array.from({ length: DEBRIS_COUNT }, (_, index) => {
				const angle = (index / DEBRIS_COUNT) * Math.PI * 2;
				const distance = cell * (1.1 + (index % 3) * 0.4);
				const size = Math.max(3, Math.round(cell * 0.28));
				const translateX = progress.interpolate({
					inputRange: [0, 1],
					outputRange: [0, Math.cos(angle) * distance],
				});
				// Sobe, perde força e cai: a gravidade puxa os estilhaços de volta.
				const translateY = progress.interpolate({
					inputRange: [0, 0.55, 1],
					outputRange: [0, Math.sin(angle) * distance * 0.8, Math.sin(angle) * distance + cell * 0.9],
				});
				const rotate = progress.interpolate({
					inputRange: [0, 1],
					outputRange: ['0deg', `${index % 2 === 0 ? 280 : -280}deg`],
				});

				return (
					<Animated.View
						key={`debris-${index}`}
						style={{
							position: 'absolute',
							left: (cell - size) / 2,
							top: (cell - size) / 2,
							width: size,
							height: size,
							borderRadius: 2,
							backgroundColor: DEBRIS_COLORS[index % DEBRIS_COLORS.length],
							opacity: fade,
							transform: [{ translateX }, { translateY }, { rotate }],
						}}
					/>
				);
			})}
		</View>
	);
}

/**
 * O construtor é o sprite de `assets/images/caixas/builder.png`, arte exportada à
 * mão: a caixa é `1,35 x` mais alta que larga, então os pés caem no fundo da casa.
 */
function BuilderFigure({ size }: { size: number }) {
	return (
		<Image
			source={BUILDER_SOURCE}
			style={{ width: size, height: size * 1.35 }}
			contentFit="contain"
		/>
	);
}

/**
 * Medidas do campo para um dado `width`: a tela usa as mesmas contas para
 * converter o toque em coluna sem depender de medição de layout.
 */
export function caixasFieldMetrics(width: number) {
	const cell = Math.max(14, Math.floor(width / CAIXAS_COLS));
	const gridWidth = cell * CAIXAS_COLS;
	return { cell, gridWidth, padding: PADDING, cardWidth: gridWidth + PADDING * 2 };
}

/**
 * Poço de caixas com o construtor dentro dele, alinhado com as colunas.
 * `cutRows` desenha a animação de corte por cima da linha que vai sair — quem
 * chama passa o quadro do encaixe em `state` enquanto ela roda.
 */
export function CaixasField({
	state,
	width,
	cutRows,
}: {
	state: CaixasState;
	width: number;
	cutRows?: number[];
}) {
	const { cell, gridWidth, cardWidth } = caixasFieldMetrics(width);
	const gridHeight = cell * CAIXAS_ROWS;
	const builderSize = Math.round(cell * 1.25);
	const { row: builderRow, col: builderCol } = state.builder;

	const box = state.box;
	const pushed = state.pushed;
	const landing = box === null ? null : landingRow(state);

	/**
	 * O salto e a queda passam por uma animação curta de deslocamento: a casa do
	 * motor muda de uma vez, mas o corpo sobe e cai como quem tem peso.
	 */
	const [hop] = useState(() => new Animated.Value(0));
	const lastRow = useRef(builderRow);
	const jumping = state.jumpTimer > 0;
	useEffect(() => {
		if (builderRow === lastRow.current) return;
		const distance = (lastRow.current - builderRow) * cell;
		lastRow.current = builderRow;
		hop.setValue(distance);
		Animated.timing(hop, {
			toValue: 0,
			duration: jumping ? 110 : 140,
			easing: jumping ? Easing.out(Easing.quad) : Easing.in(Easing.quad),
			useNativeDriver: true,
		}).start();
	}, [builderRow, cell, hop, jumping]);

	// O poço treme junto com a explosão: o susto tem que chegar na tela.
	const [shake] = useState(() => new Animated.Value(0));
	const explosion = state.explosion;
	useEffect(() => {
		if (!explosion) return;
		shake.setValue(0);
		Animated.sequence([
			Animated.timing(shake, { toValue: 1, duration: 55, useNativeDriver: true }),
			Animated.timing(shake, { toValue: -1, duration: 70, useNativeDriver: true }),
			Animated.timing(shake, { toValue: 0.6, duration: 70, useNativeDriver: true }),
			Animated.timing(shake, { toValue: -0.3, duration: 70, useNativeDriver: true }),
			Animated.timing(shake, { toValue: 0, duration: 90, useNativeDriver: true }),
		]).start();
	}, [explosion, shake]);
	const shakeX = shake.interpolate({ inputRange: [-1, 1], outputRange: [-6, 6] });

	return (
		<View
			testID="caixas-field"
			style={{ width: cardWidth }}
			className="bg-space-surface border border-space-border rounded-3xl items-center"
		>
			<Animated.View
				style={{ width: gridWidth, height: gridHeight, marginTop: PADDING, transform: [{ translateX: shakeX }] }}
				className="bg-space-bg rounded-xl overflow-hidden"
			>
				{state.board.map((row, rowIndex) => (
					<View key={`row-${rowIndex}`} style={{ flexDirection: 'row' }}>
						{row.map((cellValue, colIndex) => {
							const isFalling = box !== null && box.row === rowIndex && box.col === colIndex;
							const isPushed = pushed !== null && pushed.row === rowIndex && pushed.col === colIndex;
							const isShadow =
								!isFalling &&
								!isPushed &&
								landing !== null &&
								box !== null &&
								landing === rowIndex &&
								box.col === colIndex;

							if (cellValue !== 0) {
								return <BoxCell key={`cell-${rowIndex}-${colIndex}`} size={cell} testID="caixas-stack" />;
							}
							if (isFalling) {
								return (
									<BoxCell
										key={`cell-${rowIndex}-${colIndex}`}
										size={cell}
										halo
										testID="caixas-box"
									/>
								);
							}
							if (isPushed) {
								return (
									<BoxCell
										key={`cell-${rowIndex}-${colIndex}`}
										size={cell}
										halo
										testID="caixas-pushed"
									/>
								);
							}
							if (isShadow) {
								return (
									<BoxCell
										key={`cell-${rowIndex}-${colIndex}`}
										size={cell}
										halo
										dashed
										testID="caixas-shadow"
									/>
								);
							}
							return (
								<View
									key={`cell-${rowIndex}-${colIndex}`}
									style={{
										width: cell,
										height: cell,
										backgroundColor: (rowIndex + colIndex) % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'transparent',
									}}
								/>
							);
						})}
					</View>
				))}

				{/* O construtor fica na frente das caixas: é ele que anda no poço. */}
				<Animated.View
					testID="caixas-builder"
					style={{
						position: 'absolute',
						left: builderCol * cell,
						top: builderRow * cell,
						width: cell,
						height: cell,
						alignItems: 'center',
						justifyContent: 'flex-end',
						transform: [{ translateY: hop }],
					}}
				>
					{/* O espelho vira o construtor para o lado em que ele olha (1 = direita, -1 = esquerda). */}
					<View style={{ transform: [{ scaleX: state.facing }] }}>
						<BuilderFigure size={builderSize} />
					</View>
				</Animated.View>

				{cutRows && cutRows.length > 0 ? (
					<LineCut rows={cutRows} cell={cell} width={gridWidth} testID="caixas-cut" />
				) : null}

				{explosion ? <Explosion row={explosion.row} col={explosion.col} cell={cell} /> : null}
			</Animated.View>

			<View style={{ height: PADDING }} />
		</View>
	);
}
