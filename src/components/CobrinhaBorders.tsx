import { COBRINHA_COLORS } from '@/components/CobrinhaBoard';
import { GameSetupModal, type SetupOption } from '@/components/GameSetupModal';
import { CobrinhaWalls } from '@/engines/cobrinha/cobrinhaEngine';
import { colors } from '@/theme/colors';
import { Pressable, Text, View } from 'react-native';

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

/** Botão ao lado do modo de jogo: mostra a borda em uso e reabre a escolha. */
export function CobrinhaBorderChip({ walls, onPress }: ChipProps) {
	const option = findCobrinhaBorder(walls);

	return (
		<Pressable
			onPress={onPress}
			accessibilityRole="button"
			accessibilityLabel={`Bordas ${option.label.toLowerCase()}. Trocar`}
			testID="cobrinha-bordas"
			className="flex-row items-center gap-1.5 bg-space-surface border border-space-border rounded-full pl-2 pr-2.5 py-1 active:opacity-75"
		>
			<View
				style={{
					width: 13,
					height: 13,
					borderRadius: 3,
					borderWidth: 1.5,
					borderStyle: walls === 'wrap' ? 'dashed' : 'solid',
					borderColor: option.accent,
				}}
			/>
			<Text className="text-slate-300 text-[11px] font-extrabold" numberOfLines={1}>
				{option.label}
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
