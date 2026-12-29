import type { LanRoomInfo } from '@/net/lanDiscovery';

export interface NearbyPeer {
	peerId: string;
	name: string;
}

export interface NearbyHandlers {
	onPeerFound?: (peer: NearbyPeer) => void;
	onPeerLost?: (peerId: string) => void;
	onInvitation?: (peer: NearbyPeer) => void;
	onConnected?: (peer: NearbyPeer) => void;
	onDisconnected?: (peerId: string) => void;
	onText?: (peerId: string, text: string) => void;
}

/**
 * Contrato mínimo usado pelo app. A implementação nativa fica em
 * `nearby.native.ts`; no web este módulo é substituído por um stub.
 */
export interface NearbyApi {
	/** `false` em plataformas sem suporte (web). */
	supported: boolean;
	requestPermissions(): Promise<boolean>;
	isAvailable(): Promise<boolean>;
	advertise(name: string): Promise<string>;
	discover(name: string): Promise<string>;
	/** Sala por rede local: o Bluetooth descobre pelo anúncio e não precisa disto. */
	scan?(): Promise<LanRoomInfo[]>;
	stop(): Promise<void>;
	connect(peerId: string): Promise<void>;
	accept(peerId: string): Promise<void>;
	disconnect(peerId?: string): Promise<void>;
	send(peerId: string, text: string): Promise<void>;
	subscribe(handlers: NearbyHandlers): () => void;
}
