import * as Network from 'expo-network';
import TcpSocket from 'react-native-tcp-socket';
import type { NearbyApi, NearbyHandlers, NearbyPeer } from './nearbyTypes';

type TcpSocketInstance = ReturnType<typeof TcpSocket.createConnection>;
type TcpServerInstance = ReturnType<typeof TcpSocket.createServer>;

const LAN_PORT = 45455;
const LAN_HOST = '0.0.0.0';

let serviceName = '';
let server: TcpServerInstance | null = null;
let hostAddress: string | null = null;
let handlers: NearbyHandlers = {};
let accepted = new Set<string>();
let peerSockets = new Map<string, TcpSocketInstance>();
let buffers = new Map<string, string>();
let connected = new Set<string>();

function peerIdFor(socket: TcpSocketInstance): string {
        return `${socket.remoteAddress ?? 'local'}:${socket.remotePort ?? 0}`;
}

function emitText(peerId: string, text: string) {
        const buffer = `${buffers.get(peerId) ?? ''}${text}`;
        const parts = buffer.split('\n');
        buffers.set(peerId, parts.pop() ?? '');
        for (const part of parts) {
                if (part) handlers.onText?.(peerId, part);
        }
}

function bindSocket(peerId: string, socket: TcpSocketInstance, announce: boolean) {
        peerSockets.set(peerId, socket);
        buffers.set(peerId, '');
        socket.setEncoding('utf8');
        socket.setNoDelay(true);
        socket.setKeepAlive(true);
        socket.on('data', (chunk) => emitText(peerId, String(chunk)));
        socket.on('error', () => {
                cleanupPeer(peerId);
        });
        socket.on('close', () => {
                cleanupPeer(peerId);
        });
        if (announce) handlers.onInvitation?.({ peerId, name: serviceName });
}

function cleanupPeer(peerId: string) {
        peerSockets.delete(peerId);
        buffers.delete(peerId);
        accepted.delete(peerId);
        if (connected.delete(peerId)) handlers.onDisconnected?.(peerId);
}

async function requestPermissions(): Promise<boolean> {
        return true;
}

async function isAvailable(): Promise<boolean> {
        try {
                const state = await Network.getNetworkStateAsync();
                return Boolean(state.isConnected);
        } catch {
                return false;
        }
}

async function advertise(name: string): Promise<string> {
        await stop();
        serviceName = name;
        const ip = await Network.getIpAddressAsync();
        if (!ip || ip === '0.0.0.0' || ip.includes(':')) {
                throw new Error('Não foi possível descobrir um IP IPv4 deste aparelho. Confira o Wi-Fi.');
        }
        hostAddress = `${ip}:${LAN_PORT}`;
        server = TcpSocket.createServer((socket) => {
                const peerId = peerIdFor(socket);
                bindSocket(peerId, socket, true);
        });
        await new Promise<void>((resolve, reject) => {
                if (!server) return reject(new Error('Servidor indisponível.'));
                server.once('error', reject);
                server.listen({ port: LAN_PORT, host: LAN_HOST }, () => resolve());
        });
        return hostAddress;
}

async function discover(name: string): Promise<string> {
        serviceName = name;
        return name;
}

async function connect(peerId: string): Promise<void> {
        const [host, rawPort] = peerId.split(':');
        const port = Number(rawPort) || LAN_PORT;
        await new Promise<void>((resolve, reject) => {
                const socket = TcpSocket.createConnection({ host, port, connectTimeout: 5000 }, () => {
                        bindSocket(peerId, socket, false);
                        connected.add(peerId);
                        handlers.onConnected?.({ peerId, name: serviceName });
                        resolve();
                });
                socket.once('error', reject);
        });
}

async function accept(peerId: string): Promise<void> {
        if (accepted.has(peerId) || !peerSockets.has(peerId)) return;
        accepted.add(peerId);
        connected.add(peerId);
        handlers.onConnected?.({ peerId, name: serviceName });
}

async function stop(): Promise<void> {
        for (const [peerId, socket] of peerSockets) {
                socket.destroy();
                cleanupPeer(peerId);
        }
        peerSockets.clear();
        accepted.clear();
        connected.clear();
        if (server) {
                const current = server;
                server = null;
                await new Promise<void>((resolve) => {
                        try {
                                current.close(() => resolve());
                        } catch {
                                resolve();
                        }
                        setTimeout(resolve, 250);
                });
        }
        hostAddress = null;
}

async function disconnect(peerId?: string): Promise<void> {
        if (peerId) {
                const socket = peerSockets.get(peerId);
                if (socket) {
                        socket.destroy();
                        cleanupPeer(peerId);
                }
                return;
        }
        await stop();
}

async function send(peerId: string, text: string): Promise<void> {
        const socket = peerSockets.get(peerId);
        if (!socket) throw new Error('Conexão local não encontrada.');
        socket.write(`${text}\n`);
}

function subscribe(next: NearbyHandlers): () => void {
        handlers = next;
        return () => {
                handlers = {};
        };
}

export const lan: NearbyApi = {
        supported: true,
        requestPermissions,
        isAvailable,
        advertise,
        discover,
        stop,
        connect,
        accept,
        disconnect,
        send,
        subscribe,
};

export function lanHostAddress(): string | null {
        return hostAddress;
}

export type LanPeer = NearbyPeer;
