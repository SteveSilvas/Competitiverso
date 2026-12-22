import { colors } from '@/theme/colors';
import type { MaterialCommunityIcons } from '@expo/vector-icons';

/**
 * Faces do jogo da memória. Ícones em vez de imagem: as cartas do projeto
 * original vinham do Freepik e do Adobe Stock, que exigem atribuição e proíbem
 * uso comercial em parte dos itens. Ícone do próprio app escala em qualquer
 * tela, não pesa no bundle e não tem licença para perseguir. Nada de emoji:
 * nem todo navegador desktop tem fonte de emoji, e a carta viraria um quadrado.
 */
export interface MemoriaFace {
	icon: keyof typeof MaterialCommunityIcons.glyphMap;
	color: string;
}

export const MEMORIA_FACES: MemoriaFace[] = [
	{ icon: 'rocket-launch', color: colors.pastelLavender },
	{ icon: 'alien', color: colors.pastelMint },
	{ icon: 'ufo', color: colors.pastelSky },
	{ icon: 'star-four-points', color: colors.pastelPeach },
	{ icon: 'moon-waning-crescent', color: colors.pastelLilac },
	{ icon: 'earth', color: colors.pastelSky },
	{ icon: 'telescope', color: colors.pastelMint },
	{ icon: 'satellite-variant', color: colors.pastelPeach },
	{ icon: 'satellite-uplink', color: colors.pastelRose },
	{ icon: 'white-balance-sunny', color: colors.pastelPeach },
	{ icon: 'star-shooting', color: colors.pastelLilac },
	{ icon: 'space-station', color: colors.pastelLavender },
	{ icon: 'robot', color: colors.pastelMint },
	{ icon: 'ghost', color: colors.pastelRose },
	{ icon: 'crystal-ball', color: colors.pastelSky },
	{ icon: 'magic-staff', color: colors.pastelCoral },
	{ icon: 'dice-5', color: colors.pastelCoral },
	{ icon: 'puzzle', color: colors.pastelMint },
	{ icon: 'bullseye-arrow', color: colors.pastelRose },
	{ icon: 'trophy', color: colors.pastelPeach },
	{ icon: 'atom', color: colors.pastelLavender },
];

export function memoriaFace(face: number): MemoriaFace {
	return MEMORIA_FACES[face % MEMORIA_FACES.length];
}
