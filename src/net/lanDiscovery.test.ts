import {
        buildRoomLink,
        formatLanAddress,
        lanInfoLine,
        lanProbeLine,
        lanScanTargets,
        parseLanAddress,
        parseLanInfo,
        roomLinkTarget,
} from '@/net/lanDiscovery';

describe('endereço da sala na rede local', () => {
        it('aceita o IP com e sem porta e assume a porta padrão', () => {
                expect(parseLanAddress('192.168.0.10')).toEqual({ host: '192.168.0.10', port: 45455 });
                expect(parseLanAddress(' 192.168.0.10:45500 ')).toEqual({ host: '192.168.0.10', port: 45500 });
                expect(parseLanAddress('10.0.0.7:')).toEqual({ host: '10.0.0.7', port: 45455 });
        });

        it('recusa o que não é IPv4 ou o que tem porta impossível', () => {
                expect(parseLanAddress('')).toBeNull();
                expect(parseLanAddress('casa')).toBeNull();
                expect(parseLanAddress('192.168.0')).toBeNull();
                expect(parseLanAddress('300.1.1.1')).toBeNull();
                expect(parseLanAddress('192.168.0.10:0')).toBeNull();
                expect(parseLanAddress('192.168.0.10:70000')).toBeNull();
                expect(parseLanAddress('192.168.0.10:45455:1')).toBeNull();
        });

        it('formata de volta no mesmo padrão que o anfitrião mostra', () => {
                expect(formatLanAddress('192.168.0.10')).toBe('192.168.0.10:45455');
                expect(formatLanAddress('192.168.0.10', 8080)).toBe('192.168.0.10:8080');
                expect(formatLanAddress(parseLanAddress('192.168.0.10:45500')!.host, 45500)).toBe(
                        '192.168.0.10:45500',
                );
        });
});

describe('varredura da rede', () => {
        it('tenta a /24 inteira menos o próprio aparelho', () => {
                const targets = lanScanTargets('192.168.0.10');
                expect(targets).toHaveLength(253);
                expect(targets).toContain('192.168.0.1:45455');
                expect(targets).toContain('192.168.0.254:45455');
                expect(targets).not.toContain('192.168.0.10:45455');
        });

        it('troca a porta quando o servidor não está na padrão', () => {
                expect(lanScanTargets('10.0.0.5', 5000)[0]).toBe('10.0.0.1:5000');
        });

        it('sem IPv4 válido não há o que varrer', () => {
                expect(lanScanTargets('')).toEqual([]);
                expect(lanScanTargets('fe80::1')).toEqual([]);
        });
});

describe('handshake da varredura', () => {
        it('o probe é uma linha fixa e a resposta carrega o código', () => {
                expect(lanProbeLine()).toBe('LAN_PROBE');
                expect(lanInfoLine('1234')).toBe('LAN_INFO 1234');
                expect(parseLanInfo('LAN_INFO 1234')).toBe('1234');
                expect(parseLanInfo(' LAN_INFO 0042 \r')).toBe('0042');
        });

        it('outra resposta na mesma porta não vira sala', () => {
                expect(parseLanInfo('')).toBeNull();
                expect(parseLanInfo('HTTP/1.1 400 Bad Request')).toBeNull();
                expect(parseLanInfo('LAN_INFO 12')).toBeNull();
                expect(parseLanInfo('LAN_INFO abc1')).toBeNull();
                expect(parseLanInfo('LAN_INFO 12345')).toBeNull();
        });
});

describe('link da sala', () => {
        it('monta o deep link com endereço e código', () => {
                expect(buildRoomLink('192.168.0.10:45455', '1234')).toBe(
                        'competitiverso://sala?lan=192.168.0.10%3A45455&code=1234',
                );
        });

        it('lê os parâmetros do link de volta', () => {
                expect(roomLinkTarget('192.168.0.10:45455', '1234')).toEqual({
                        address: '192.168.0.10:45455',
                        code: '1234',
                });
                expect(roomLinkTarget('192.168.0.10', '1234')).toEqual({
                        address: '192.168.0.10:45455',
                        code: '1234',
                });
                expect(roomLinkTarget(['192.168.0.10:45455', 'ignorado'], ['1234', '9999'])).toEqual({
                        address: '192.168.0.10:45455',
                        code: '1234',
                });
        });

        it('recusa link sem endereço ou sem código de 4 dígitos', () => {
                expect(roomLinkTarget(undefined, '1234')).toBeNull();
                expect(roomLinkTarget('192.168.0.10:45455', undefined)).toBeNull();
                expect(roomLinkTarget('192.168.0.10:45455', '123')).toBeNull();
                expect(roomLinkTarget('192.168.0.10:45455', '12a4')).toBeNull();
                expect(roomLinkTarget('casa', '1234')).toBeNull();
        });
});
