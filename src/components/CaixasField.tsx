import { CAIXAS_COLS, CAIXAS_ROWS, CaixasState, landingRow } from '@/engines/caixas/caixasEngine';
import { View } from 'react-native';

/** Caixa empilhada (papelão) e caixa que está caindo (destaque). */
export const CAIXAS_BOX_COLOR = '#D9A066';
export const CAIXAS_FALLING_COLOR = '#FBBF24';
const PADDING = 6;

/**
 * Uma caixa do poço. O respiro é `padding` dentro da célula, e não `margin`:
 * margem soma em cada coluna e estoura a largura da grade, que corta o excesso.
 */
function BoxCell({
	size,
	color,
	dashed,
	faded,
	testID,
}: {
	size: number;
	color: string;
	dashed?: boolean;
	faded?: boolean;
	testID?: string;
}) {
	return (
		<View testID={testID} style={{ width: size, height: size, padding: 1, opacity: faded ? 0.92 : 1 }}>
			<View
				style={{
					flex: 1,
					backgroundColor: dashed ? 'transparent' : color,
					borderColor: dashed ? color : 'rgba(0,0,0,0.4)',
					borderWidth: dashed ? 2 : 1,
					borderStyle: dashed ? 'dashed' : 'solid',
					borderRadius: 4,
				}}
			/>
		</View>
	);
}

/**
 * O construtor: capacete com aba, rosto, colete com faixa refletiva, braços
 * esticados para a frente (é com eles que ele empurra) e pernas. É desenhado com
 * `View` em vez de emoji porque emoji depende da fonte do aparelho — no Android
 * antigo o 👷 vira quadradinho.
 */
function BuilderFigure({ size }: { size: number }) {
	const helmet = size * 0.52;
	const face = size * 0.34;
	const body = size * 0.6;
	const leg = size * 0.17;

	return (
		<View style={{ alignItems: 'center' }}>
			<View
				style={{
					width: helmet,
					height: size * 0.16,
					backgroundColor: '#FBBF24',
					borderTopLeftRadius: helmet / 2,
					borderTopRightRadius: helmet / 2,
					borderBottomLeftRadius: 2,
					borderBottomRightRadius: 2,
				}}
			>
				<View
					style={{
						position: 'absolute',
						right: -size * 0.1,
						bottom: 0,
						width: size * 0.18,
						height: size * 0.055,
						backgroundColor: '#F59E0B',
						borderTopRightRadius: 2,
						borderBottomRightRadius: 2,
					}}
				/>
			</View>
			<View
				style={{
					width: face,
					height: size * 0.2,
					backgroundColor: '#F2C79B',
					borderBottomLeftRadius: face / 2,
					borderBottomRightRadius: face / 2,
					marginTop: -1,
				}}
			/>
			<View
				style={{
					width: body,
					height: size * 0.32,
					backgroundColor: '#38BDF8',
					borderRadius: 3,
					marginTop: 1,
					alignItems: 'center',
					justifyContent: 'center',
				}}
			>
				<View style={{ width: size * 0.09, height: size * 0.26, backgroundColor: '#FBBF24', borderRadius: 1 }} />
				<View
					style={{
						position: 'absolute',
						right: -size * 0.14,
						top: size * 0.08,
						width: size * 0.18,
						height: size * 0.08,
						backgroundColor: '#F2C79B',
						borderRadius: 2,
					}}
				/>
			</View>
			<View style={{ flexDirection: 'row', gap: size * 0.08, marginTop: 1 }}>
				<View style={{ width: leg, height: size * 0.14, backgroundColor: '#64748B', borderRadius: 2 }} />
				<View style={{ width: leg, height: size * 0.14, backgroundColor: '#64748B', borderRadius: 2 }} />
			</View>
		</View>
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

/** Poço de caixas com o construtor dentro dele, alinhado com as colunas. */
export function CaixasField({ state, width }: { state: CaixasState; width: number }) {
	const { cell, gridWidth, cardWidth } = caixasFieldMetrics(width);
	const gridHeight = cell * CAIXAS_ROWS;
	const builderSize = Math.round(cell * 1.35);
	const { row: builderRow, col: builderCol } = state.builder;

	const box = state.box;
	const landing = box === null ? null : landingRow(state);

	return (
		<View
			testID="caixas-field"
			style={{ width: cardWidth }}
			className="bg-space-surface border border-space-border rounded-3xl items-center"
		>
			<View
				style={{ width: gridWidth, height: gridHeight, marginTop: PADDING }}
				className="bg-space-bg rounded-xl overflow-hidden"
			>
				{state.board.map((row, rowIndex) => (
					<View key={`row-${rowIndex}`} style={{ flexDirection: 'row' }}>
						{row.map((cellValue, colIndex) => {
							const isFalling = box !== null && box.row === rowIndex && box.col === colIndex;
							const isShadow = !isFalling && landing !== null && box !== null && landing === rowIndex && box.col === colIndex;

							if (cellValue !== 0) {
								return <BoxCell key={`cell-${rowIndex}-${colIndex}`} size={cell} color={CAIXAS_BOX_COLOR} testID="caixas-stack" />;
							}
							if (isFalling) {
								return (
									<BoxCell
										key={`cell-${rowIndex}-${colIndex}`}
										size={cell}
										color={CAIXAS_FALLING_COLOR}
										testID="caixas-box"
									/>
								);
							}
							if (isShadow) {
								return (
									<BoxCell
										key={`cell-${rowIndex}-${colIndex}`}
										size={cell}
										color={CAIXAS_FALLING_COLOR}
										dashed
										faded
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
				<View
					testID="caixas-builder"
					style={{
						position: 'absolute',
						left: builderCol * cell,
						top: builderRow * cell,
						width: cell,
						height: cell,
						alignItems: 'center',
						justifyContent: 'flex-end',
					}}
				>
					{/* O espelho vira a aba do capacete para o lado em que ele olha. */}
					<View style={{ transform: [{ scaleX: state.facing }] }}>
						<BuilderFigure size={builderSize} />
					</View>
				</View>
			</View>

			<View style={{ height: PADDING }} />
		</View>
	);
}
