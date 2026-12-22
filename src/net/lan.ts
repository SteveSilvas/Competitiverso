import type { NearbyApi } from './nearbyTypes';

const unavailable = async (): Promise<never> => {
        throw new Error('Jogo por rede local só existe no app Android ou iOS.');
};

/** Stub do web: o modo por rede não tem servidor TCP no navegador. */
export const lan: NearbyApi = {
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
