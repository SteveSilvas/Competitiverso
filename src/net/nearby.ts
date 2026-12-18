import type { NearbyApi } from './nearbyTypes';

const unavailable = async (): Promise<never> => {
	throw new Error('Jogo por Bluetooth só existe no app Android.');
};

/** Stub usado no web: mantém a UI funcionando e explica a limitação. */
export const nearby: NearbyApi = {
	supported: false,
	requestPermissions: async () => false,
	isAvailable: async () => false,
	advertise: unavailable,
	discover: unavailable,
	stop: async () => {},
	connect: unavailable,
	accept: unavailable,
	disconnect: async () => {},
	send: unavailable,
	subscribe: () => () => {},
};
