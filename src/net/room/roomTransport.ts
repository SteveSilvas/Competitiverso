import { lan } from '@/net/lan';
import { nearby } from '@/net/nearby';
import type { NearbyApi, NearbyHandlers } from '@/net/nearbyTypes';

export type RoomTransportKind = 'bluetooth' | 'lan';

let activeKind: RoomTransportKind = 'bluetooth';

export function setRoomTransport(kind: RoomTransportKind): void {
        activeKind = kind;
}

export function roomTransportKind(): RoomTransportKind {
        return activeKind;
}

function active(): NearbyApi {
        return activeKind === 'lan' ? lan : nearby;
}

function scoped(handlers: NearbyHandlers, kind: RoomTransportKind): NearbyHandlers {
        return {
                onPeerFound: (peer) => {
                        if (activeKind === kind) handlers.onPeerFound?.(peer);
                },
                onPeerLost: (peerId) => {
                        if (activeKind === kind) handlers.onPeerLost?.(peerId);
                },
                onInvitation: (peer) => {
                        if (activeKind === kind) handlers.onInvitation?.(peer);
                },
                onConnected: (peer) => {
                        if (activeKind === kind) handlers.onConnected?.(peer);
                },
                onDisconnected: (peerId) => {
                        if (activeKind === kind) handlers.onDisconnected?.(peerId);
                },
                onText: (peerId, text) => {
                        if (activeKind === kind) handlers.onText?.(peerId, text);
                },
        };
}

/** Fala com o transporte escolhido sem espalhar `if` pelo RoomProvider. */
export const roomTransport: NearbyApi = {
        supported: true,
        requestPermissions: () => active().requestPermissions(),
        isAvailable: () => active().isAvailable(),
        advertise: (name) => active().advertise(name),
        discover: (name) => active().discover(name),
        scan: () => active().scan?.() ?? Promise.resolve([]),
        stop: async () => {
                await nearby.stop().catch(() => {});
                await lan.stop().catch(() => {});
        },
        connect: (peerId) => active().connect(peerId),
        accept: (peerId) => active().accept(peerId),
        disconnect: async (peerId) => {
                await nearby.disconnect(peerId).catch(() => {});
                await lan.disconnect(peerId).catch(() => {});
        },
        send: (peerId, text) => active().send(peerId, text),
        subscribe: (handlers) => {
                const offBluetooth = nearby.subscribe(scoped(handlers, 'bluetooth'));
                const offLan = lan.subscribe(scoped(handlers, 'lan'));
                return () => {
                        offBluetooth();
                        offLan();
                };
        },
};
