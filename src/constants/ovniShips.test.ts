import { colors } from '@/theme/colors';
import { OVNI_SHIPS, findOvniShip } from './ovniShips';

/** Toda nave fora a prata queima na própria cor, então a lista cresce junto com a frota. */
const COLORIDAS = OVNI_SHIPS.filter((ship) => ship.id !== 'prata');

/**
 * Alfa de uma parada do gradiente. O `LinearGradient` aceita hex (`#rrggbb` ou
 * `#rrggbbaa`) e `rgba()`, e as paletas usam os dois.
 */
function alpha(cor: string): number {
        const rgba = cor.match(/^rgba\(\s*\d+,\s*\d+,\s*\d+,\s*([\d.]+)\s*\)$/i);
        if (rgba) return Number(rgba[1]);

        if (/^#[0-9a-f]{6}$/i.test(cor)) return 1;
        if (/^#[0-9a-f]{8}$/i.test(cor)) return parseInt(cor.slice(7), 16) / 255;

        throw new Error(`cor de parada desconhecida: ${cor}`);
}

describe('chama do motor do Ovni', () => {
        it('a prata mantém a chama azul de gás', () => {
                const { flame } = findOvniShip('prata');

                expect(flame.halo).toBe(colors.chamaGas.halo);
                expect(flame.haloApagado).toBe(colors.chamaGas.haloApagado);
                expect(flame.pluma).toEqual(colors.chamaGas.pluma);
                expect(flame.nucleo).toEqual(colors.chamaGas.nucleo);
        });

        it('as naves coloridas queimam na própria cor', () => {
                expect(COLORIDAS.length).toBe(OVNI_SHIPS.length - 1);
                expect(COLORIDAS.length).toBeGreaterThanOrEqual(3);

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

                        expect(alpha(ship.flame.pluma[3])).toBe(0);
                        expect(alpha(ship.flame.nucleo[2])).toBe(0);
                }
        });

        it('a chama some só na ponta: saída e miolo ficam visíveis', () => {
                for (const ship of OVNI_SHIPS) {
                        const [saida, meio, fundo] = ship.flame.pluma;

                        expect(alpha(saida)).toBeGreaterThan(0.5);
                        expect(alpha(meio)).toBeGreaterThan(0);
                        // A terceira parada enfraquece, mas ainda existe: o corte fica na quarta.
                        expect(alpha(fundo)).toBeLessThan(1);
                        expect(alpha(fundo)).toBeGreaterThan(0);

                        expect(alpha(ship.flame.nucleo[0])).toBeGreaterThan(0.5);
                }
        });
});
