import {
	MEMORIA_PAIR_OPTIONS,
	MemoriaState,
	createMemoriaState,
	flipCard,
	isMemoriaOver,
	memoriaWinner,
	nextMemoriaStarter,
} from '@/engines/memoria/memoriaEngine';
import {
	ONLINE_PAIRS,
	PROTOCOL_VERSION,
	applyRemoteFlip,
	decodeMessage,
	encodeMessage,
	isPairOption,
	seatIndex,
	toView,
	viewWinner,
} from '@/net/memoriaProtocol';

const FIXED = () => 0.5;

/** Partida terminada com o placar dado: todas as cartas casadas. */
function terminada(score: [number, number]): MemoriaState {
	const state = createMemoriaState(2, FIXED);
	return {
		...state,
		cards: state.cards.map((card) => ({ ...card, matched: true })),
		score,
	};
}

describe('protocolo da memória', () => {
	it('vai e volta com FLIP, VIEW, RESTART e PAIRS', () => {
		const state = createMemoriaState(ONLINE_PAIRS, FIXED);

		expect(decodeMessage(encodeMessage({ v: PROTOCOL_VERSION, t: 'FLIP', id: 3 }))).toEqual({ v: 1, t: 'FLIP', id: 3 });
		expect(decodeMessage(encodeMessage({ v: PROTOCOL_VERSION, t: 'RESTART' }))).toEqual({ v: 1, t: 'RESTART' });
		expect(decodeMessage(encodeMessage({ v: PROTOCOL_VERSION, t: 'PAIRS', pairs: 15 }))).toEqual({
			v: 1,
			t: 'PAIRS',
			pairs: 15,
		});
		expect(decodeMessage(encodeMessage({ v: PROTOCOL_VERSION, t: 'VIEW', view: toView(state) }))).toEqual({
			v: 1,
			t: 'VIEW',
			view: toView(state),
		});
	});

	it('só aceita os tamanhos que a tela oferece', () => {
		expect(MEMORIA_PAIR_OPTIONS.every((option) => isPairOption(option))).toBe(true);
		expect(isPairOption(4)).toBe(false);
		expect(isPairOption(7)).toBe(false);
		expect(isPairOption('10')).toBe(false);

		expect(decodeMessage(encodeMessage({ v: PROTOCOL_VERSION, t: 'PAIRS', pairs: 7 }))).toBeNull();
		expect(decodeMessage(JSON.stringify({ v: 1, t: 'PAIRS', pairs: '10' }))).toBeNull();
	});

	it('recusa lixo, versão antiga e VIEW com tabuleiro fora dos tamanhos', () => {
		expect(decodeMessage('{')).toBeNull();
		expect(decodeMessage(JSON.stringify({ v: 2, t: 'RESTART' }))).toBeNull();
		expect(decodeMessage(JSON.stringify({ v: 1, t: 'VIEW', view: {} }))).toBeNull();

		// Um VIEW de 4 pares é payload inventado: a sala só joga 6, 10 ou 15.
		const oitoCartas = toView(createMemoriaState(4, FIXED));
		expect(decodeMessage(JSON.stringify({ v: 1, t: 'VIEW', view: oitoCartas }))).toBeNull();
	});

	it('esconde a face das cartas fechadas no VIEW', () => {
		const state = flipCard(createMemoriaState(6, FIXED), 0);
		const view = toView(state);

		expect(view.cards[0].face).toBe(state.cards[0].face);
		expect(view.cards[1].face).toBeNull();
	});

	it('o anfitrião só aplica a jogada de quem está na vez', () => {
		const state = createMemoriaState(6, FIXED, 1);

		expect(applyRemoteFlip(state, 0, 0)).toBeNull();
		expect(applyRemoteFlip(state, 1, 0)?.open).toEqual([0]);
	});

	it('quem venceu a partida abre a seguinte', () => {
		const primeiroVenceu = terminada([2, 0]);
		const segundoVenceu = terminada([0, 2]);

		expect(isMemoriaOver(primeiroVenceu)).toBe(true);
		expect(memoriaWinner(segundoVenceu)).toBe(1);
		expect(viewWinner(toView(segundoVenceu))).toBe(1);

		// Independente de quem começou a partida que acabou.
		expect(nextMemoriaStarter(segundoVenceu, 0)).toBe(1);
		expect(nextMemoriaStarter(segundoVenceu, 1)).toBe(1);
		expect(nextMemoriaStarter(primeiroVenceu, 1)).toBe(0);

		// A próxima nasce com o vencedor na vez.
		expect(createMemoriaState(6, FIXED, nextMemoriaStarter(segundoVenceu, 0)).turn).toBe(1);
	});

	it('no empate o início alterna', () => {
		const empate = terminada([1, 1]);

		expect(nextMemoriaStarter(empate, 0)).toBe(1);
		expect(nextMemoriaStarter(empate, 1)).toBe(0);
	});

	it('o convidado recebe o tamanho escolhido pelo anfitrião', () => {
		const host = createMemoriaState(15, FIXED, 1);
		const view = decodeMessage(encodeMessage({ v: PROTOCOL_VERSION, t: 'VIEW', view: toView(host) }));

		if (view?.t !== 'VIEW') throw new Error('VIEW não decodificou');
		expect(view.view.pairs).toBe(15);
		expect(view.view.cards).toHaveLength(30);
		expect(view.view.turn).toBe(1);
		expect(seatIndex('HOST')).toBe(0);
		expect(seatIndex('GUEST')).toBe(1);
	});
});
