import { colors } from '@/theme/colors';
import type { MaterialCommunityIcons } from '@expo/vector-icons';

/**
 * Modos de jogo compartilhados pela home e por todas as telas de partida.
 * O mesmo seletor abre a sala Bluetooth, a partida contra o bot ou o duelo
 * de duas pessoas no mesmo aparelho.
 */

export type GameMode = 'bot' | 'versus' | 'bluetooth';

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
        /** Fundo do ícone grande no modal. */
        iconClass: string;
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
                iconClass: 'bg-pastel-mint/15',
                borderClass: 'border-pastel-mint/40',
                textClass: 'text-pastel-mint',
        },
        {
                id: 'versus',
                icon: 'account-multiple',
                label: 'Versus',
                title: 'Versus',
                description: 'Duas pessoas no mesmo aparelho, uma de cada vez.',
                color: colors.pastelPeach,
                iconClass: 'bg-pastel-peach/15',
                borderClass: 'border-pastel-peach/40',
                textClass: 'text-pastel-peach',
        },
        {
                id: 'bluetooth',
                icon: 'bluetooth-connect',
                label: 'Bluetooth',
                title: 'Sala Bluetooth',
                description: 'Dois celulares por perto: um cria a sala, o outro entra.',
                color: colors.pastelLavender,
                iconClass: 'bg-pastel-lavender/15',
                borderClass: 'border-pastel-lavender/40',
                textClass: 'text-pastel-lavender',
        },
];

/** Modos que cada jogo entrega hoje. A chave é o slug da rota (`/damas` -> `damas`). */
const MODE_SUPPORT: Record<string, GameMode[]> = {
        ludo: ['bot', 'bluetooth'],
        domino: ['bot', 'bluetooth'],
        damas: ['bot', 'versus', 'bluetooth'],
        velha: ['bot', 'versus', 'bluetooth'],
        'batalha-naval': ['bot', 'bluetooth'],
        xadrez: ['bot', 'versus', 'bluetooth'],
        pife: ['bot', 'bluetooth'],
        truco: ['bot', 'bluetooth'],
        uno: ['bot', 'bluetooth'],
        'vinte-um': ['bot', 'bluetooth'],
};

const ALL_MODES: GameMode[] = ['bot', 'versus', 'bluetooth'];

export function modesFor(gameId?: string): GameMode[] {
        if (!gameId) return ALL_MODES;
        return MODE_SUPPORT[gameId] ?? ALL_MODES;
}

export function supportsMode(gameId: string | undefined, mode: GameMode): boolean {
        return modesFor(gameId).includes(mode);
}

export function modeOption(mode: GameMode): GameModeOption {
        return GAME_MODE_OPTIONS.find((option) => option.id === mode) ?? GAME_MODE_OPTIONS[0];
}

/** Por que o modo aparece desligado no modal. */
export const MODE_UNAVAILABLE_HINT: Record<GameMode, string> = {
        bot: 'Indisponível neste jogo.',
        versus: 'Este jogo ainda não tem duas pessoas no mesmo aparelho.',
        bluetooth: 'Sala Bluetooth só no app Android.',
};
