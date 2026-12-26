import { colors } from '@/theme/colors';
import { OVNI_SHIPS, findOvniShip } from './ovniShips';

const COLORIDAS = OVNI_SHIPS.filter((ship) => ship.id !== 'prata');

describe('chama do motor do Ovni', () => {
        it('a prata mantém a chama azul de gás', () => {
                const { flame } = findOvniShip('prata');

                expect(flame.halo).toBe(colors.chamaGas.halo);
                expect(flame.haloApagado).toBe(colors.chamaGas.haloApagado);
                expect(flame.pluma).toEqual(colors.chamaGas.pluma);
                expect(flame.nucleo).toEqual(colors.chamaGas.nucleo);
        });

        it('branco, neon e vermelho queimam na própria cor', () => {
                expect(COLORIDAS.map((ship) => ship.id)).toEqual(['branco', 'neon', 'vermelho']);

                for (const ship of COLORIDAS) {
                        expect(ship.flame.halo).not.toBe(colors.chamaGas.halo);
                        expect(ship.flame.haloApagado).not.toBe(colors.chamaGas.haloApagado);
                        expect(ship.flame.pluma).not.toEqual(colors.chamaGas.pluma);
                }

                // Cada uma com a sua cor: nenhuma herda a chama da anterior.
                const halos = new Set(COLORIDAS.map((ship) => ship.flame.halo));
                expect(halos.size).toBe(COLORIDAS.length);
        });

        it('as paradas da pluma e do núcleo terminam transparentes', () => {
                for (const ship of OVNI_SHIPS) {
                        // O LinearGradient exige tuplas com pelo menos duas cores.
                        expect(ship.flame.pluma).toHaveLength(4);
                        expect(ship.flame.nucleo).toHaveLength(3);

                        for (const parada of [...ship.flame.pluma, ...ship.flame.nucleo]) {
                                expect(parada).toMatch(/^rgba\(\d+, \d+, \d+, [\d.]+\)$/);
                        }
                        expect(ship.flame.pluma[3]).toMatch(/, 0\)$/);
                        expect(ship.flame.nucleo[2]).toMatch(/, 0\)$/);
                }
        });

        it('a ponta de uma pluma não some antes da última parada', () => {
                for (const ship of OVNI_SHIPS) {
                        const [saida, meio, fundo] = ship.flame.pluma;
                        expect(saida).not.toMatch(/, 0\)$/);
                        expect(meio).not.toMatch(/, 0\)$/);
                        expect(Number(fundo.match(/, ([\d.]+)\)$/)![1])).toBeLessThan(1);
                }
        });
});
