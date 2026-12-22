import type { ImageSource } from 'expo-image';

export interface GameItem {
	id: string;
	title: string;
	subtitle: string;
	players: string;
	accentColor: string;
	emoji: string;
	route: string;
	available: boolean;
	/** Quantos participantes a sala precisa ter para jogar no modo Bluetooth. */
	/** min/max de jogadores no modo sala. */
	online: { min: number; max: number; validCounts?: number[] };
	/** Arte do card na home; sem ela o card usa o emoji sobre o fundo do accentColor. */
	image?: ImageSource;
}

export const GAMES_CATALOG: GameItem[] = [
	{
		id: 'ludo',
		title: 'Ludo Clássico',
		subtitle: 'Corrida estratégica até o centro',
		players: '2–4 jogadores',
		accentColor: '#EF4444',
		emoji: '🎲',
		route: '/ludo',
		available: true,
		online: { min: 2, max: 4 },
		image: require('../../assets/images/games/ludo.png'),
	},
	{
		id: 'domino',
		title: 'Dominó',
		subtitle: 'Feche o jogo e conte os pontos',
		players: '2–4 na sala',
		accentColor: '#3B82F6',
		emoji: '🀄',
		route: '/domino',
		available: true,
		online: { min: 2, max: 4 },
		image: require('../../assets/images/games/domino.png'),
	},
	{
		id: 'damas',
		title: 'Damas',
		subtitle: 'Domine as diagonais do tabuleiro',
		players: '2 jogadores',
		accentColor: '#10B981',
		emoji: '🔴',
		route: '/damas',
		available: true,
		online: { min: 2, max: 2 },
		image: require('../../assets/images/games/damas.png'),
	},
	{
		id: 'jogo-da-velha',
		title: 'Jogo da Velha',
		subtitle: 'Partidas rápidas de 30 segundos',
		players: '2 jogadores',
		accentColor: '#F59E0B',
		emoji: '❌',
		route: '/velha',
		available: true,
		online: { min: 2, max: 2 },
		image: require('../../assets/images/games/jogo-da-velha.png'),
	},
	{
		id: 'batalha-naval',
		title: 'Batalha Naval',
		subtitle: 'Afunde a frota adversária',
		players: '2 jogadores',
		accentColor: '#06B6D4',
		emoji: '🚢',
		route: '/batalha-naval',
		available: true,
		online: { min: 2, max: 2 },
		image: require('../../assets/images/games/batalha-naval.png'),
	},
	{
		id: 'xadrez',
		title: 'Xadrez Blitz',
		subtitle: 'Duelo tático contra o relógio',
		players: '2 jogadores',
		accentColor: '#8B5CF6',
		emoji: '♟️',
		route: '/xadrez',
		available: true,
		online: { min: 2, max: 2 },
		image: require('../../assets/images/games/xadrez.png'),
	},
	{
		id: 'pife',
		title: 'Pife',
		subtitle: 'Trincas, sequências e bata primeiro',
		players: '2–4 na sala',
		accentColor: '#FDBA74',
		emoji: '🃏',
		route: '/pife',
		available: true,
		online: { min: 2, max: 4 },
		image: require('../../assets/images/games/pife.png'),
	},
	{
		id: 'tranca',
		title: 'Tranca',
		subtitle: 'Canastras, lixo e morto',
		players: '2 jogadores',
		accentColor: '#C4B5FD',
		emoji: '🔒',
		route: '/tranca',
		available: true,
		online: { min: 2, max: 2 },
		image: require('../../assets/images/games/tranca.png'),
	},
	{
		id: 'truco',
		title: 'Truco',
		subtitle: 'Manilhas, vazas e truco valendo',
		players: '2 ou 4 na sala',
		accentColor: '#F9A8D4',
		emoji: '🎴',
		route: '/truco',
		available: true,
		online: { min: 2, max: 4, validCounts: [2, 4] },
		image: require('../../assets/images/games/truco.png'),
	},
	{
		id: 'cartas-e-cores',
		title: 'Cartas e Cores',
		subtitle: 'Combine cores e símbolos, bata primeiro',
		players: '2 jogadores',
		accentColor: '#F97066',
		emoji: '🎨',
		route: '/cartas-e-cores',
		available: true,
		online: { min: 2, max: 2 },
		image: require('../../assets/images/games/cartas-e-cores.png'),
	},
	{
		id: 'vinte-um',
		title: '21',
		subtitle: 'Chegue perto de 21 sem estourar',
		players: '1 ou 2 jogadores',
		accentColor: '#F4A29E',
		emoji: '♠️',
		route: '/vinte-um',
		available: true,
		online: { min: 2, max: 2 },
		image: require('../../assets/images/games/vinte-um.png'),
	},
	{
		id: 'memoria',
		title: 'Jogo da Memória',
		subtitle: 'Ache os pares antes do adversário',
		players: '1 ou 2 jogadores',
		accentColor: '#F472B6',
		emoji: '🧠',
		route: '/memoria',
		available: true,
		online: { min: 2, max: 2 },
		image: require('../../assets/images/games/memoria.png'),
	},
];
