import { ImageSourcePropType } from 'react-native';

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
};

export const OVNI_SHIPS: OvniShip[] = [
	{
		id: 'prata',
		label: 'Prata',
		hint: 'Aço escovado',
		image: require('../../assets/images/ovni/disco.png'),
		accent: '#CBD5E1',
	},
	{
		id: 'branco',
		label: 'Branco',
		hint: 'Marfim de fábrica',
		image: require('../../assets/images/ovni/disco_branco.png'),
		accent: '#F8FAFC',
	},
	{
		id: 'neon',
		label: 'Neon',
		hint: 'Arco-íris aceso',
		image: require('../../assets/images/ovni/disco_neon.png'),
		accent: '#A78BFA',
	},
	{
		id: 'vermelho',
		label: 'Vermelho',
		hint: 'Vermelho corrida',
		image: require('../../assets/images/ovni/disco_vermelho.png'),
		accent: '#FB7185',
	},
];

export function findOvniShip(id: string): OvniShip {
	return OVNI_SHIPS.find((ship) => ship.id === id) ?? OVNI_SHIPS[0];
}
