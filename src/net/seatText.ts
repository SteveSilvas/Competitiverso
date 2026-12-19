export type Seat = 'HOST' | 'GUEST';

/** No motor, o anfitrião ocupa o slot `PLAYER` e o convidado o slot `BOT`. */
export type Slot = 'PLAYER' | 'BOT';

export function slotForSeat(seat: Seat): Slot {
	return seat === 'HOST' ? 'PLAYER' : 'BOT';
}

export function seatForSlot(slot: Slot): Seat {
	return slot === 'PLAYER' ? 'HOST' : 'GUEST';
}

/**
 * Os motores escrevem o texto do slot `PLAYER` como "Você" e o do `BOT` como
 * "Bot"/"O bot". Em partida por Bluetooth os dois slots são pessoas, então
 * esses rótulos viram o nome de quem está lendo a tela. No meio da frase o
 * rótulo fica minúsculo ("você levou 3 pontos").
 */
export function personalize(text: string, viewer: Seat, opponentName: string): string {
	const playerLabel = viewer === 'HOST' ? 'Você' : opponentName;
	const botLabel = viewer === 'HOST' ? opponentName : 'Você';
	const mid = (label: string) => (label === 'Você' ? 'você' : label);

	const personalized = text
		.replace(/^Você/, playerLabel)
		.replace(/^[Oo] [Bb]ot/, botLabel)
		.replace(/^[Bb]ot/, botLabel)
		// Frases que o motor escreve com posse ou imperativo: o "do bot" e o
		// "Jogue uma carta." só fazem sentido para quem ocupa o slot.
		.replace(/\bVaza sua\b/g, viewer === 'HOST' ? 'Vaza sua' : `Vaza de ${opponentName}`)
		.replace(/\bVaza do [Bb]ot\b/g, viewer === 'HOST' ? `Vaza de ${opponentName}` : 'Vaza sua')
		.replace(/^Jogue uma carta\.$/, viewer === 'HOST' ? 'Jogue uma carta.' : `${opponentName} começa a mão.`)
		.replace(/\b[Vv]ocê\b/g, mid(playerLabel))
		.replace(/\b[Oo] [Bb]ot\b/g, mid(botLabel))
		.replace(/\b[Bb]ot\b/g, mid(botLabel))
		.replace(/🤖/g, viewer === 'HOST' ? '' : '🎉');

	return personalized.replace(/\s+([!.,])/g, '$1').replace(/\s{2,}/g, ' ').trim();
}
