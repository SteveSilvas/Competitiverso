import { colors } from '@/theme/colors';
import { ImageSourcePropType } from 'react-native';

/**
 * Paleta do efeito luminoso: halo difuso embaixo do disco, pluma e núcleo.
 * As paradas são tuplas porque o `LinearGradient` exige pelo menos duas cores; a
 * paleta em si mora no `theme/colors.js` e o teste confere as quantidades.
 */
export type OvniFlame = {
	halo: string;
	haloApagado: string;
	/** Saída → ponta transparente. */
	pluma: [string, string, string, string];
	/** Miolo claro → transparente. */
	nucleo: [string, string, string];
};

/**
 * Naves do Ovni. A arte de cada uma é a mesma silhueta em outra cor, então a
 * escolha é só de cor — nenhuma muda o motor, a colisão ou o tamanho na tela.
 */
export type OvniShip = {
	id: string;
	label: string;
	/** Linha curta do carrossel. */
	hint: string;
	image: ImageSourcePropType;
	/** Cor do cartão e do botão do modal quando ela está escolhida. */
	accent: string;
	/** Chama do motor: a prata parte do azul de gás, as outras queimam na própria cor. */
	flame: OvniFlame;
};

export const OVNI_SHIPS: OvniShip[] = [
	{
		id: 'prata',
		label: 'Prata',
		hint: 'Aço escovado',
		image: require('../../assets/images/ovni/disco.png'),
		accent: '#CBD5E1',
		flame: colors.chamaGas as OvniFlame,
	},
	{
		id: 'branco',
		label: 'Branco',
		hint: 'Marfim de fábrica',
		image: require('../../assets/images/ovni/disco_branco.png'),
		accent: '#F8FAFC',
		flame: colors.chamaBranco as OvniFlame,
	},
	{
		id: 'vermelho',
		label: 'Vermelho',
		hint: 'Vermelho corrida',
		image: require('../../assets/images/ovni/disco_vermelho.png'),
		accent: '#FB7185',
		flame: colors.chamaVermelho as OvniFlame,
	},
	{
		id: 'rosa',
		label: 'Rosa',
		hint: 'Rosa chiclete',
		image: require('../../assets/images/ovni/disco_rosa.png'),
		accent: '#F472B6',
		flame: colors.chamaRosa as OvniFlame,
	},
	{
		id: 'neon',
		label: 'Neon',
		hint: 'Arco-íris aceso',
		image: require('../../assets/images/ovni/disco_neon.png'),
		accent: '#A78BFA',
		flame: colors.chamaNeon as OvniFlame,
	},
];

export function findOvniShip(id: string): OvniShip {
	return OVNI_SHIPS.find((ship) => ship.id === id) ?? OVNI_SHIPS[0];
}
