/**
 * Descoberta da sala por rede local. O TCP não tem anúncio, então o convidado
 * varre a própria sub-rede e o anfitrião responde quem é quando ouve o probe.
 * Tudo aqui é função pura: o transporte nativo (`lan.native.ts`) só faz o I/O.
 */

export const LAN_PORT = 45455;
/** Linha que o convidado manda ao conectar em cada endereço da varredura. */
export const LAN_PROBE = 'LAN_PROBE';
/** Prefixo da resposta do anfitrião: `LAN_INFO 1234`. */
export const LAN_INFO_PREFIX = 'LAN_INFO';
/** Deep link da sala: `competitiverso://sala?lan=192.168.0.10:45455&code=1234`. */
export const ROOM_LINK_SCHEME = 'competitiverso';
export const ROOM_LINK_PATH = 'sala';

export interface LanAddress {
        host: string;
        port: number;
}

/** Sala encontrada na rede: o endereço do anfitrião e o código que ele anuncia. */
export interface LanRoomInfo {
        address: string;
        code: string;
}

export interface RoomLinkTarget {
        address: string;
        code: string;
}

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

function isIpv4(host: string): boolean {
        const match = IPV4.exec(host);
        if (!match) return false;
        return match.slice(1).every((part) => Number(part) <= 255);
}

/**
 * Aceita o que o jogador digita ou cola: `192.168.0.10`, `192.168.0.10:45455`
 * e a forma com espaços. Sem porta, vale a padrão do servidor local.
 */
export function parseLanAddress(input: string, fallbackPort: number = LAN_PORT): LanAddress | null {
        const trimmed = input.trim().replace(/^\/+|\/+$/g, '');
        if (!trimmed) return null;

        const [host, rawPort, ...rest] = trimmed.split(':');
        if (rest.length > 0 || !isIpv4(host)) return null;

        if (rawPort === undefined || rawPort === '') return { host, port: fallbackPort };
        if (!/^\d{1,5}$/.test(rawPort)) return null;
        const port = Number(rawPort);
        if (port < 1 || port > 65535) return null;
        return { host, port };
}

export function formatLanAddress(host: string, port: number = LAN_PORT): string {
        return `${host}:${port}`;
}

/**
 * Endereços que a varredura tenta: a /24 do próprio IPv4, sem o próprio aparelho.
 * O `expo-network` não entrega máscara, e /24 é o que telefone e roteador de casa usam.
 */
export function lanScanTargets(ip: string, port: number = LAN_PORT): string[] {
        const parsed = parseLanAddress(ip);
        if (!parsed) return [];
        const octets = parsed.host.split('.');
        const own = Number(octets[3]);
        const prefix = `${octets[0]}.${octets[1]}.${octets[2]}`;
        const targets: string[] = [];
        for (let last = 1; last <= 254; last += 1) {
                if (last === own) continue;
                targets.push(formatLanAddress(`${prefix}.${last}`, port));
        }
        return targets;
}

export function lanProbeLine(): string {
        return LAN_PROBE;
}

export function lanInfoLine(code: string): string {
        return `${LAN_INFO_PREFIX} ${code}`;
}

/** Só resposta do app conta: outro serviço na mesma porta não vira sala. */
export function parseLanInfo(line: string): string | null {
        const match = new RegExp(`^${LAN_INFO_PREFIX} (\\d{4})$`).exec(line.trim());
        return match ? match[1] : null;
}

export function buildRoomLink(address: string, code: string): string {
        return `${ROOM_LINK_SCHEME}://${ROOM_LINK_PATH}?lan=${encodeURIComponent(address)}&code=${encodeURIComponent(code)}`;
}

function firstParam(value: string | string[] | undefined): string {
        if (Array.isArray(value)) return value[0] ?? '';
        return value ?? '';
}

/**
 * O que a rota `/sala` faz com o link: endereço e código válidos ou nada.
 * A sala tem código de 4 dígitos, então o link com outra coisa é recusado.
 */
export function roomLinkTarget(
        lanParam: string | string[] | undefined,
        codeParam: string | string[] | undefined,
): RoomLinkTarget | null {
        const parsed = parseLanAddress(firstParam(lanParam));
        const code = firstParam(codeParam).trim();
        if (!parsed || !/^\d{4}$/.test(code)) return null;
        return { address: formatLanAddress(parsed.host, parsed.port), code };
}
