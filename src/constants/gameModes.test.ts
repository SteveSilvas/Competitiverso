import { entryMode, lanAvailable, modesFor, supportsMode } from '@/constants/gameModes';

describe('modo com que o jogo abre', () => {
	it('a Cobrinha abre solo, mesmo com versus escolhido na home', () => {
		expect(entryMode('cobrinha', 'bot')).toBe('solo');
		expect(entryMode('cobrinha', 'versus')).toBe('solo');
		expect(entryMode('cobrinha', 'solo')).toBe('solo');
	});

	it('o modo de rede escolhido na home vale: a sala é outra tela', () => {
		// A rede local existe no Android e no iOS; no navegador o modo nem aparece no seletor.
		expect(entryMode('cobrinha', 'lan')).toBe(lanAvailable() ? 'lan' : 'solo');
		expect(entryMode('damas', 'lan')).toBe(lanAvailable() ? 'lan' : 'bot');
	});

	it('jogo sem o modo pedido cai no bot', () => {
		expect(entryMode('ovni', 'versus')).toBe('bot');
		expect(entryMode('blocos', 'bot')).toBe('bot');
	});

	it('o Ovni tem sala de dois aparelhos, mas não versus', () => {
		expect(supportsMode('ovni', 'bot')).toBe(true);
		expect(supportsMode('ovni', 'versus')).toBe(false);
		expect(modesFor('ovni').includes('lan')).toBe(lanAvailable());
	});

	it('a Cobrinha passou a ter sala de dois aparelhos', () => {
		expect(supportsMode('cobrinha', 'solo')).toBe(true);
		expect(supportsMode('cobrinha', 'versus')).toBe(true);
		expect(modesFor('cobrinha').includes('lan')).toBe(lanAvailable());
	});
});
