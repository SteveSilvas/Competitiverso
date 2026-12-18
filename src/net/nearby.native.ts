import {
	Strategy,
	acceptConnection,
	disconnect as disconnectPeer,
	isPlayServicesAvailable,
	onConnected,
	onDisconnected,
	onInvitationReceived,
	onPeerFound,
	onPeerLost,
	onTextReceived,
	requestConnection,
	sendText,
	startAdvertise,
	startDiscovery,
	stopAdvertise,
	stopDiscovery,
} from 'expo-nearby-connections';
import { PermissionsAndroid, Platform, type Permission } from 'react-native';
import type { NearbyApi, NearbyHandlers } from './nearbyTypes';

const STRATEGY = Strategy.P2P_STAR;

async function requestPermissions(): Promise<boolean> {
	if (Platform.OS !== 'android') return true;

	const androidVersion = Number(Platform.Version);
	const wanted: Permission[] = [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];

	if (androidVersion >= 31) {
		wanted.push(
			PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
			PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADVERTISE,
			PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT
		);
	}

	const nearbyWifi = (PermissionsAndroid.PERMISSIONS as Record<string, Permission | undefined>)
		.NEARBY_WIFI_DEVICES;
	if (androidVersion >= 33 && nearbyWifi) wanted.push(nearbyWifi);

	const result = await PermissionsAndroid.requestMultiple(wanted);
	return Object.values(result).every((status) => status === PermissionsAndroid.RESULTS.GRANTED);
}

async function isAvailable(): Promise<boolean> {
	if (Platform.OS !== 'android') return true;
	try {
		return await isPlayServicesAvailable();
	} catch {
		return false;
	}
}

function subscribe(handlers: NearbyHandlers): () => void {
	const unsubscribers = [
		onPeerFound((peer) => handlers.onPeerFound?.(peer)),
		onPeerLost(({ peerId }) => handlers.onPeerLost?.(peerId)),
		onInvitationReceived((peer) => handlers.onInvitation?.(peer)),
		onConnected((peer) => handlers.onConnected?.(peer)),
		onDisconnected(({ peerId }) => handlers.onDisconnected?.(peerId)),
		onTextReceived(({ peerId, text }) => handlers.onText?.(peerId, text)),
	];

	return () => {
		for (const unsubscribe of unsubscribers) unsubscribe();
	};
}

export const nearby: NearbyApi = {
	supported: true,
	requestPermissions,
	isAvailable,
	advertise: (name) => startAdvertise(name, STRATEGY),
	discover: (name) => startDiscovery(name, STRATEGY),
	stop: async () => {
		await stopAdvertise().catch(() => {});
		await stopDiscovery().catch(() => {});
	},
	connect: (peerId) => requestConnection(peerId),
	accept: (peerId) => acceptConnection(peerId),
	disconnect: async (peerId) => {
		await disconnectPeer(peerId).catch(() => {});
	},
	send: (peerId, text) => sendText(peerId, text),
	subscribe,
};
