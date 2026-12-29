import {
	createOvniState,
	startOvni,
	stepOvni,
} from '@/engines/ovni/ovniEngine';
import {
	PROTOCOL_VERSION,
	decodeMessage,
	encodeMessage,
	ovniDuelWinner,
	ovniRunFromState,
} from '@/net/ovniProtocol';

describe('protocolo do Ovni', () => {
	it('ida e volta das mensagens da corrida', () => {
		const messages = [
			{ v: PROTOCOL_VERSION, t: 'START' },
			{ v: PROTOCOL_VERSION, t: 'PROGRESS', passed: 7 },
			{ v: PROTOCOL_VERSION, t: 'DONE', run: { passed: 12, score: 140 } },
			{ v: PROTOCOL_VERSION, t: 'RESTART' },
		] as const;

		for (const message of messages) {
			expect(decodeMessage(encodeMessage(message))).toEqual(message);
		}
	});

	it('recusa lixo, versão errada e placar impossível', () => {
		expect(decodeMessage('nada')).toBeNull();
		expect(decodeMessage('[]')).toBeNull();
		expect(decodeMessage(JSON.stringify({ v: 2, t: 'START' }))).toBeNull();
		expect(decodeMessage(JSON.stringify({ v: 1, t: 'OUTRA' }))).toBeNull();
		expect(decodeMessage(JSON.stringify({ v: 1, t: 'PROGRESS', passed: -1 }))).toBeNull();
		expect(decodeMessage(JSON.stringify({ v: 1, t: 'PROGRESS', passed: 1.5 }))).toBeNull();
		expect(decodeMessage(JSON.stringify({ v: 1, t: 'DONE', run: { passed: 3 } }))).toBeNull();
		expect(decodeMessage(JSON.stringify({ v: 1, t: 'DONE', run: { passed: '3', score: 10 } }))).toBeNull();
	});

	it('quem passa mais colunas vence, e o placar desempata', () => {
		expect(ovniDuelWinner({ passed: 9, score: 90 }, { passed: 4, score: 300 })).toBe('HOST');
		expect(ovniDuelWinner({ passed: 2, score: 20 }, { passed: 12, score: 120 })).toBe('GUEST');
		// Mesmas colunas: quem recolheu mais bônus leva.
		expect(ovniDuelWinner({ passed: 5, score: 50 }, { passed: 5, score: 70 })).toBe('GUEST');
		expect(ovniDuelWinner({ passed: 5, score: 50 }, { passed: 5, score: 50 })).toBe('DRAW');
	});

	it('a corrida só termina quando o disco bate ou a fase é completada', () => {
		const idle = createOvniState();
		expect(ovniRunFromState(idle)).toBeNull();
		expect(ovniRunFromState(startOvni(idle))).toBeNull();

		let state = startOvni(createOvniState());
		// Sem empuxo o disco desce até o chão: a travessia sempre acaba.
		for (let frame = 0; frame < 400 && state.status === 'running'; frame += 1) {
			state = stepOvni(state, 0.033, () => 0.5);
		}

		expect(state.status).toBe('over');
		expect(ovniRunFromState(state)).toEqual({ passed: state.passed, score: state.score });
	});

	it('duas corridas iguais empatam e a mais longa vence', () => {
		const curta = { passed: 3, score: 40 };
		const longa = { passed: 8, score: 60 };

		expect(ovniDuelWinner(curta, curta)).toBe('DRAW');
		expect(ovniDuelWinner(longa, curta)).toBe('HOST');
		expect(ovniDuelWinner(curta, longa)).toBe('GUEST');
	});
});
