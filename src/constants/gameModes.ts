import { colors } from '@/theme/colors';
import type { MaterialCommunityIcons } from '@expo/vector-icons';
import { Platform } from 'react-native';

/**
 * Modos de jogo compartilhados pela home e por todas as telas de partida.
 * O mesmo seletor abre a sala Bluetooth, a partida contra o bot ou o duelo
 * de duas pessoas no mesmo aparelho.
 */

export type GameMode = 'bot' | 'solo' | 'versus' | 'bluetooth' | 'lan';

export type GameModeIcon = keyof typeof MaterialCommunityIcons.glyphMap;

export interface GameModeOption {
        id: GameMode;
        icon: GameModeIcon;
        /** Rótulo curto do botão. */
        label: string;
        title: string;
        description: string;
        /** Cor do ícone e do texto do modo. */
        color: string;
        /** Borda do cartão quando o modo está disponível. */
        borderClass: string;
        textClass: string;
}

export const GAME_MODE_OPTIONS: GameModeOption[] = [
        {
                id: 'bot',
                icon: 'robot-outline',
                label: 'Bot',
                title: 'Contra o bot',
                description: 'Você joga contra a máquina. Começa na hora, sozinho.',
                color: colors.pastelMint,
                borderClass: 'border-pastel-mint/40',
                textClass: 'text-pastel-mint',
        },
        {
                id: 'solo',
                icon: 'snake',
                label: 'Solo',
                title: 'Partida solo',
                description: 'Uma cobra sozinha na pista: coma maçãs e sobreviva o máximo que puder.',
                color: colors.pastelRose,
                borderClass: 'border-pastel-rose/40',
                textClass: 'text-pastel-rose',
        },
        {
                id: 'versus',
                icon: 'account-multiple',
                label: 'Versus',
                title: 'Versus',
                description: 'Duas pessoas no mesmo aparelho, uma de cada vez.',
                color: colors.pastelPeach,
                borderClass: 'border-pastel-peach/40',
                textClass: 'text-pastel-peach',
        },
        {
                id: 'bluetooth',
                icon: 'bluetooth-connect',
                label: 'Bluetooth',
                title: 'Sala Bluetooth',
                description: 'Vários celulares por perto: um cria a sala, os outros entram.',
                color: colors.pastelLavender,
                borderClass: 'border-pastel-lavender/40',
                textClass: 'text-pastel-lavender',
        },
        {
                id: 'lan',
                icon: 'wifi',
                label: 'Rede',
                title: 'Rede local',
                description: 'Mesmo Wi-Fi: um cria a sala e os outros entram pelo IP.',
                color: colors.pastelSky,
                borderClass: 'border-pastel-sky/40',
                textClass: 'text-pastel-sky',
        },
];

/** Modos que cada jogo entrega hoje. A chave é o slug da rota (`/damas` -> `damas`). */
const MODE_SUPPORT: Record<string, GameMode[]> = {
        ludo: ['bot', 'bluetooth', 'lan'],
        domino: ['bot', 'bluetooth', 'lan'],
        damas: ['bot', 'versus', 'bluetooth', 'lan'],
        velha: ['bot', 'versus', 'bluetooth', 'lan'],
        'batalha-naval': ['bot', 'bluetooth', 'lan'],
        xadrez: ['bot', 'versus', 'bluetooth', 'lan'],
        pife: ['bot', 'bluetooth', 'lan'],
        tranca: ['bot', 'versus', 'bluetooth', 'lan'],
        truco: ['bot', 'bluetooth', 'lan'],
        'cartas-e-cores': ['bot', 'versus', 'bluetooth', 'lan'],
        'vinte-um': ['bot', 'bluetooth', 'lan'],
        memoria: ['bot', 'versus', 'bluetooth', 'lan'],
        cobrinha: ['solo', 'bot', 'versus', 'bluetooth', 'lan'],
        ovni: ['bot', 'bluetooth', 'lan'],
        navinha: ['solo'],
        blocos: ['solo'],
        caixas: ['solo'],
        stop: ['solo', 'versus'],
};

const ALL_MODES: GameMode[] = ['bot', 'solo', 'versus', 'bluetooth', 'lan'];

/**
 * O Nearby Connections só existe no Android hoje. Quando o iOS entrar, basta
 * incluir a plataforma aqui: todo o app pergunta por esta função, então o modo
 * Bluetooth aparece sozinho na home, nas partidas e no lobby.
 */
export function bluetoothAvailable(): boolean {
        return Platform.OS === 'android';
}

/** O TCP local existe nos dois nativos; no navegador não há servidor. */
export function lanAvailable(): boolean {
        return Platform.OS === 'android' || Platform.OS === 'ios';
}

function available(mode: GameMode): boolean {
        if (mode === 'bluetooth') return bluetoothAvailable();
        if (mode === 'lan') return lanAvailable();
        return true;
}

/** Opções que fazem sentido nesta plataforma: no navegador os cartões de rede nem aparecem. */
export function platformModeOptions(): GameModeOption[] {
        return GAME_MODE_OPTIONS.filter((option) => available(option.id));
}

export function modesFor(gameId?: string): GameMode[] {
        const modes = gameId ? MODE_SUPPORT[gameId] ?? ALL_MODES : ALL_MODES;
        return modes.filter(available);
}

export function supportsMode(gameId: string | undefined, mode: GameMode): boolean {
        return modesFor(gameId).includes(mode);
}

/**
 * Jogos que abrem sempre no mesmo modo, seja qual for a escolha da home — o
 * mesmo comportamento do Ovni e das Caixas, que nem chegam a perguntar. A
 * partida é de uma pessoa só, então pedir versus lá fora não muda nada aqui
 * dentro; o seletor do próprio jogo continua trocando, porque ele chega por
 * `?mode=` na rota.
 */
const PINNED_ENTRY_MODE: Record<string, GameMode> = {
        cobrinha: 'solo',
        navinha: 'solo',
};

/** Modo com que o jogo abre: o fixo dele, ou a escolha da home quando ela vale. */
export function entryMode(gameId: string, preferred: GameMode): GameMode {
	const pinned = PINNED_ENTRY_MODE[gameId];
	if (pinned) {
		// Modo de rede leva para a sala (`/<jogo>/online`), que é outra tela:
		// o pin só decide entre solo, bot e versus.
		const network = preferred === 'bluetooth' || preferred === 'lan';
		return network && supportsMode(gameId, preferred) ? preferred : pinned;
	}
	return supportsMode(gameId, preferred) ? preferred : 'bot';
}

export function modeOption(mode: GameMode): GameModeOption {
        return GAME_MODE_OPTIONS.find((option) => option.id === mode) ?? GAME_MODE_OPTIONS[0];
}

/** Motivo do modo aparecer desligado: primeiro o que o jogo tem, depois a plataforma. */
export function modeUnavailableHint(gameId: string | undefined, mode: GameMode): string {
        const declared = gameId ? MODE_SUPPORT[gameId] : undefined;
        if (declared && !declared.includes(mode)) return 'Este jogo ainda não tem esse modo.';
        return MODE_UNAVAILABLE_HINT[mode];
}

/** Por que o modo aparece desligado no modal. */
export const MODE_UNAVAILABLE_HINT: Record<GameMode, string> = {
        bot: 'Indisponível neste jogo.',
        solo: 'Este jogo ainda não tem partida solo.',
        versus: 'Este jogo ainda não tem duas pessoas no mesmo aparelho.',
        bluetooth: 'Sala Bluetooth só no app Android.',
        lan: 'Rede local só no app Android ou iOS.',
};
