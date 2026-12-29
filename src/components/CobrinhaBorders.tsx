import { COBRINHA_COLORS } from '@/components/CobrinhaBoard';
import { Hexagon } from '@/components/Hexagon';
import { GameSetupModal, type SetupOption } from '@/components/GameSetupModal';
import { CobrinhaWalls } from '@/engines/cobrinha/cobrinhaEngine';
import { colors } from '@/theme/colors';
import { Pressable, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

/**
 * As duas regras de parede da Cobrinha. O que muda é só o que acontece ao
 * encostar na borda, então a miniatura mostra exatamente isso: a moldura
 * (sólida ou tracejada) e a cobra parada nela ou atravessando para o outro lado.
 */
type BorderOption = SetupOption & { id: CobrinhaWalls; accent: string };

function BorderArt({ walls }: { walls: CobrinhaWalls }) {
	const wrap = walls === 'wrap';
	const accent = wrap ? colors.pastelMint : colors.loss;
	const cell = 11;
	const body = {
		position: 'absolute' as const,
		width: cell,
		height: cell,
		borderRadius: 2.5,
		backgroundColor: COBRINHA_COLORS[0],
	};

	return (
		<View
			style={{
				width: '100%',
				height: '100%',
				borderRadius: 6,
				borderWidth: 1.5,
				borderStyle: wrap ? 'dashed' : 'solid',
				borderColor: accent,
				backgroundColor: colors.spaceDeep,
			}}
		>
			{wrap ? (
				<>
					{/* Meia célula de cada lado: a cobra sai por uma borda e entra pela outra. */}
					<View style={[body, { left: -cell / 2, top: '50%', marginTop: -cell / 2 }]} />
					<View style={[body, { right: -cell / 2, top: '50%', marginTop: -cell / 2 }]} />
				</>
			) : (
				<>
					<View style={[body, { right: cell + 2, top: '50%', marginTop: -cell / 2 }]} />
					<View style={[body, { right: 2, top: '50%', marginTop: -cell / 2 }]} />
				</>
			)}
		</View>
	);
}

export const COBRINHA_BORDERS: BorderOption[] = [
	{
		id: 'solid',
		label: 'Duras',
		hint: 'Bater na borda encerra',
		accent: colors.loss,
		art: <BorderArt walls="solid" />,
	},
	{
		id: 'wrap',
		label: 'Atravessáveis',
		hint: 'Sai de um lado e volta',
		accent: colors.pastelMint,
		art: <BorderArt walls="wrap" />,
	},
];

export function findCobrinhaBorder(walls: CobrinhaWalls): BorderOption {
	return COBRINHA_BORDERS.find((option) => option.id === walls) ?? COBRINHA_BORDERS[0];
}

interface ChipProps {
	walls: CobrinhaWalls;
	onPress: () => void;
}

/**
 * Ícone do botão da borda: caixa pontilhada quando a cobra atravessa, caixa com
 * o zigue-zague do choque quando bater na borda encerra a partida.
 */
function BorderIcon({ walls, color, size = 20 }: { walls: CobrinhaWalls; color: string; size?: number }) {
	return (
		<Svg width={size} height={size} viewBox="0 0 24 24">
			<Rect
				x={2.4}
				y={2.4}
				width={19.2}
				height={19.2}
				rx={4}
				fill="none"
				stroke={color}
				strokeWidth={1.8}
				strokeDasharray={walls === 'wrap' ? '3 2.6' : undefined}
			/>
			{walls === 'solid' && (
				<Path
					d="M13.6 5.4 L9.7 10.7 L14.1 12.2 L10.1 18.6"
					fill="none"
					stroke={color}
					strokeWidth={1.8}
					strokeLinecap="round"
					strokeLinejoin="round"
				/>
			)}
		</Svg>
	);
}

/**
 * Botão ao lado do modo de jogo, no mesmo hexágono de 42 px das outras telas:
 * o ícone mostra a borda em uso e reabre a escolha.
 */
export function CobrinhaBorderChip({ walls, onPress }: ChipProps) {
	const option = findCobrinhaBorder(walls);

	return (
		<Pressable
			onPress={onPress}
			accessibilityRole="button"
			accessibilityLabel={`Bordas ${option.label.toLowerCase()}. Trocar`}
			testID="cobrinha-bordas"
			className="items-center active:opacity-75"
			style={{ width: 50 }}
		>
			<Hexagon width={42} color={option.accent} fillOpacity={0.16} strokeWidth={1.4}>
				<BorderIcon walls={walls} color={option.accent} size={21} />
			</Hexagon>
			<Text numberOfLines={1} className="font-bold mt-1 text-[9px]" style={{ color: option.accent }}>
				Bordas
			</Text>
		</Pressable>
	);
}

interface ModalProps {
	visible: boolean;
	selected: CobrinhaWalls;
	onSelect: (walls: CobrinhaWalls) => void;
	onConfirm: () => void;
	onDismiss: () => void;
}

export function CobrinhaBordersModal({ visible, selected, onSelect, onConfirm, onDismiss }: ModalProps) {
	return (
		<GameSetupModal
			visible={visible}
			kicker="BORDAS DO TABULEIRO"
			title="Escolha as bordas"
			subtitle="Duras encerram a partida ao encostar; atravessáveis devolvem a cobra pelo lado oposto. A escolha fica salva no aparelho e recomeça o tabuleiro."
			options={COBRINHA_BORDERS}
			selectedId={selected}
			onSelect={(id) => onSelect(id as CobrinhaWalls)}
			confirmLabel="Jogar com estas bordas"
			onConfirm={onConfirm}
			onDismiss={onDismiss}
			dismissLabel="Manter as atuais"
			testID="cobrinha-bordas-modal"
		/>
	);
}
