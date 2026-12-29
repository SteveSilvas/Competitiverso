import {
	COBRINHA_FOOD_SCORE,
	COBRINHA_START_LENGTH,
	CobrinhaDirection,
	CobrinhaState,
	createCobrinhaState,
	startCobrinha,
	stepCobrinha,
} from '@/engines/cobrinha/cobrinhaEngine';
import {
	PROTOCOL_VERSION,
	applyRemoteTurn,
	decodeMessage,
	encodeMessage,
	isCobrinhaState,
	seatForRoomSeat,
} from '@/net/cobrinhaProtocol';

const CENTER = () => 0.5;

/** Partida correndo, com as duas cobras vivas. */
function running(overrides: Partial<CobrinhaState> = {}): CobrinhaState {
	return { ...startCobrinha(createCobrinhaState(CENTER)), ...overrides };
}

describe('protocolo da Cobrinha', () => {
	it('vai e volta com TURN, STATE e RESTART', () => {
		const state = running();

		expect(decodeMessage(encodeMessage({ v: PROTOCOL_VERSION, t: 'TURN', direction: 'up' }))).toEqual({
			v: 1,
			t: 'TURN',
			direction: 'up',
		});
		expect(decodeMessage(encodeMessage({ v: PROTOCOL_VERSION, t: 'RESTART' }))).toEqual({ v: 1, t: 'RESTART' });
		const roundTrip = decodeMessage(encodeMessage({ v: PROTOCOL_VERSION, t: 'STATE', state }));
		expect(roundTrip).toEqual({ v: 1, t: 'STATE', state });
	});

	it('recusa lixo, versão antiga e payload sem os campos', () => {
		expect(decodeMessage('não é json')).toBeNull();
		expect(decodeMessage('null')).toBeNull();
		expect(decodeMessage(JSON.stringify({ v: 0, t: 'RESTART' }))).toBeNull();
		expect(decodeMessage(JSON.stringify({ v: 1, t: 'MOVE' }))).toBeNull();
		expect(decodeMessage(JSON.stringify({ v: 1, t: 'TURN' }))).toBeNull();
		expect(decodeMessage(JSON.stringify({ v: 1, t: 'TURN', direction: 'diagonal' }))).toBeNull();
		expect(decodeMessage(JSON.stringify({ v: 1, t: 'STATE', state: {} }))).toBeNull();
	});

	it('recusa estado corrompido', () => {
		const state = running();
		const total = state.cols * state.rows;
		const cases = [
			{ ...state, food: total },
			{ ...state, food: -1 },
			{ ...state, status: 'pausada' },
			{ ...state, winner: 2 },
			{ ...state, walls: 'mole' },
			{ ...state, solo: 'sim' },
			{ ...state, tick: -3 },
			{ ...state, snakes: [state.snakes[0]] },
			{ ...state, snakes: [state.snakes[0], { ...state.snakes[1], direction: 'norte' }] },
			{ ...state, snakes: [state.snakes[0], { ...state.snakes[1], cells: [total] }] },
		];

		expect(isCobrinhaState(state)).toBe(true);
		for (const broken of cases) {
			expect(isCobrinhaState(broken)).toBe(false);
			expect(decodeMessage(JSON.stringify({ v: 1, t: 'STATE', state: broken }))).toBeNull();
		}
	});

	it('o anfitrião é o assento 0 e o convidado o 1', () => {
		expect(seatForRoomSeat('HOST')).toBe(0);
		expect(seatForRoomSeat('GUEST')).toBe(1);
	});

	it('aplica a virada do convidado e recusa o que o motor recusa', () => {
		const state = running();
		// O assento 1 larga indo para a esquerda: virar para a direita é 180°.
		const next = applyRemoteTurn(state, 1, 'up');

		expect(next).not.toBeNull();
		expect(next!.snakes[1].pending).toBe('up');
		expect(next!.snakes[0].pending).toBe(state.snakes[0].pending);
		expect(applyRemoteTurn(state, 1, 'right')).toBeNull();
	});

	it('não aceita virada com a partida parada ou com a cobra morta', () => {
		const idle = createCobrinhaState(CENTER);
		const dead = running({ snakes: [{ ...running().snakes[0] }, { ...running().snakes[1], alive: false }] });

		expect(applyRemoteTurn(idle, 1, 'up')).toBeNull();
		expect(applyRemoteTurn(dead, 1, 'up')).toBeNull();
		expect(applyRemoteTurn(running({ status: 'over' }), 1, 'up')).toBeNull();
	});

	it('uma partida inteira atravessa o protocolo e termina', () => {
		let seed = 7;
		const random = () => {
			seed = (seed * 16807) % 30269;
			return seed / 30269;
		};
		const cycle: CobrinhaDirection[] = ['up', 'right', 'down', 'left'];

		let host = startCobrinha(createCobrinhaState(random));
		let guestView = host;
		let turns = 0;
		let views = 0;

		for (let step = 0; step < 4000 && host.status !== 'over'; step += 1) {
			// O convidado pede a virada pelo fio; o anfitrião valida e aplica.
			if (step % 3 === 0) {
				const request = decodeMessage(
					encodeMessage({ v: PROTOCOL_VERSION, t: 'TURN', direction: cycle[Math.floor(step / 3) % cycle.length] }),
				);
				if (request?.t === 'TURN') {
					turns += 1;
					const next = applyRemoteTurn(host, seatForRoomSeat('GUEST'), request.direction);
					if (next) host = next;
				}
			}

			const mine = applyRemoteTurn(host, seatForRoomSeat('HOST'), cycle[step % cycle.length]);
			if (mine) host = mine;

			host = stepCobrinha(host, random);

			// O anfitrião transmite o estado inteiro e o convidado só desenha o que chega.
			const broadcast = decodeMessage(encodeMessage({ v: PROTOCOL_VERSION, t: 'STATE', state: host }));
			if (broadcast?.t === 'STATE') {
				views += 1;
				guestView = broadcast.state;
			}
		}

		expect(turns).toBeGreaterThan(0);
		expect(views).toBeGreaterThan(0);
		expect(host.status).toBe('over');
		expect(guestView).toEqual(host);
		for (const snake of host.snakes) {
			expect(new Set(snake.cells).size).toBe(snake.cells.length);
			expect(snake.score).toBe((snake.cells.length - COBRINHA_START_LENGTH) * COBRINHA_FOOD_SCORE);
		}
		expect(['DRAW', 0, 1]).toContain(host.winner);
	});
});
