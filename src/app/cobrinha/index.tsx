import { BackButton } from '@/components/BackButton';
import { COBRINHA_COLORS, CobrinhaBoard } from '@/components/CobrinhaBoard';
import { GameModeSelector } from '@/components/GameModePicker';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { GameMode } from '@/constants/gameModes';
import {
        COBRINHA_FOOD_SCORE,
        CobrinhaDirection,
        CobrinhaSeat,
        chooseBotDirection,
        cobrinhaTickMs,
        createCobrinhaState,
        pauseCobrinha,
        startCobrinha,
        stepCobrinha,
        turnCobrinha,
} from '@/engines/cobrinha/cobrinhaEngine';
import { resolveLocalMode, setPreferredMode, useGameModePreference } from '@/hooks/useGameModePreference';
import { useViewportSize } from '@/hooks/useViewportSize';
import { colors } from '@/theme/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

export default function CobrinhaScreen() {
        const { width, height } = useViewportSize();
        const { mode: modeParam } = useLocalSearchParams<{ mode?: string }>();
        const mode = resolveLocalMode('cobrinha', modeParam, useGameModePreference());
        const vsBot = mode !== 'versus';

        const [game, setGame] = useState(() => createCobrinhaState());
        // Contagem de largada: sem ela a cobra sai andando antes de o jogador achar as setas.
        const [countdown, setCountdown] = useState<number | null>(null);
        const over = game.status === 'over';
        const apples = (game.snakes[0].score + game.snakes[1].score) / COBRINHA_FOOD_SCORE;
        const tickMs = cobrinhaTickMs(game);

        // Um tique move as duas cobras: no modo bot a direção do assento 1 vem da IA.
        useEffect(() => {
                if (game.status !== 'running') return;
                const timer = setInterval(() => {
                        setGame((state) => {
                                if (state.status !== 'running') return state;
                                const guided = vsBot ? turnCobrinha(state, 1, chooseBotDirection(state, 1)) : state;
                                return stepCobrinha(guided);
                        });
                }, tickMs);
                return () => clearInterval(timer);
        }, [game.status, tickMs, vsBot]);

        useEffect(() => {
                if (countdown === null) return;
                const timer = setTimeout(() => {
                        if (countdown > 0) {
                                setCountdown(countdown - 1);
                                return;
                        }
                        setCountdown(null);
                        setGame((state) => startCobrinha(state));
                }, 550);
                return () => clearTimeout(timer);
        }, [countdown]);

        function startMatch() {
                setGame(createCobrinhaState());
                setCountdown(3);
        }

        function toggleRun() {
                setGame((state) => pauseCobrinha(state));
        }

        function handleTurn(seat: CobrinhaSeat, direction: CobrinhaDirection) {
                setCountdown(null);
                setGame((state) => {
                        if (state.status === 'over' || state.status === 'paused') return state;
                        const running = state.status === 'idle' ? startCobrinha(state) : state;
                        return turnCobrinha(running, seat, direction);
                });
        }

        function handleModeChange(next: GameMode) {
                setPreferredMode(next);
                router.setParams({ mode: next });
                setCountdown(null);
                setGame(createCobrinhaState());
        }

        const playerName = (seat: CobrinhaSeat) =>
                seat === 0 ? (vsBot ? 'Você' : 'Jogador 1') : vsBot ? 'Bot' : 'Jogador 2';

        const banner = (() => {
                if (over) {
                        if (game.winner === 'DRAW') {
                                return { label: 'Empate', color: colors.textSecondary, hint: game.lastAction };
                        }
                        return {
                                label: `${playerName(game.winner as CobrinhaSeat)} venceu`,
                                color: COBRINHA_COLORS[game.winner as CobrinhaSeat],
                                hint: game.lastAction,
                        };
                }
                if (game.status === 'paused') {
                        return { label: 'Pausado', color: colors.pastelPeach, hint: 'Toque em Continuar para voltar ao jogo.' };
                }
                if (game.status === 'idle') {
                        return {
                                label: 'Pronto para começar',
                                color: COBRINHA_COLORS[0],
                                hint: 'Toque em Jogar ou já vire a cobra com as setas.',
                        };
                }
                return {
                        label: vsBot ? 'Você está jogando' : 'Duas cobras na pista',
                        color: COBRINHA_COLORS[0],
                        hint: game.lastAction,
                };
        })();

        const boardSize = Math.max(0, Math.min(width - 48, height * 0.42, 400));
        const outcome = game.winner === 'DRAW' ? 'draw' : vsBot ? (game.winner === 0 ? 'win' : 'loss') : 'win';
        const runLabel = over
                ? 'Reiniciar'
                : game.status === 'running'
                        ? 'Pausar'
                        : game.status === 'paused'
                                ? 'Continuar'
                                : 'Jogar';
        const runAction = over || game.status === 'idle' ? startMatch : toggleRun;

        return (
                <ScreenContainer className="flex-1 bg-space-bg items-center">
                        <View className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-6 justify-between">
                                <View className="flex-row items-center justify-between">
                                        <BackButton />
                                        <GameModeSelector gameId="cobrinha" mode={mode} onChange={handleModeChange} />
                                </View>

                                <View className="items-center mt-2">
                                        <Text className="text-slate-100 text-2xl font-extrabold mb-3">Cobrinha</Text>

                                        <View className="flex-row w-full gap-3">
                                                <ScoreBox label={playerName(0)} value={game.snakes[0].score} color={COBRINHA_COLORS[0]} />
                                                <ScoreBox label="Maçãs" value={apples} color={colors.textSecondary} />
                                                <ScoreBox label={playerName(1)} value={game.snakes[1].score} color={COBRINHA_COLORS[1]} />
                                        </View>
                                </View>

                                <TurnBanner
                                        className="mt-3"
                                        color={banner.color}
                                        icon={over ? '★' : vsBot && game.status === 'running' ? '🤖' : undefined}
                                        label={banner.label}
                                        hint={banner.hint}
                                        kicker={
                                                over
                                                        ? 'FIM DE PARTIDA'
                                                        : game.status === 'paused'
                                                                ? 'PAUSADO'
                                                                : game.status === 'idle'
                                                                        ? 'PRONTO'
                                                                        : 'PARTIDA'
                                        }
                                        muted={Boolean(over) || game.status === 'paused'}
                                />

                                <View className="relative">
                                        <CobrinhaBoard state={game} size={boardSize} />
                                        {countdown !== null && (
                                                <View className="absolute inset-0 items-center justify-center bg-space-deep/70 rounded-3xl">
                                                        <Text className="text-pastel-mint text-6xl font-black">
                                                                {countdown === 0 ? 'JÁ!' : countdown}
                                                        </Text>
                                                </View>
                                        )}
                                </View>

                                <View className="flex-row items-end justify-center gap-6 mt-2">
                                        <ControlPad
                                                label={playerName(0)}
                                                color={COBRINHA_COLORS[0]}
                                                disabled={over}
                                                onTurn={(direction) => handleTurn(0, direction)}
                                        />
                                        {!vsBot && (
                                                <ControlPad
                                                        label={playerName(1)}
                                                        color={COBRINHA_COLORS[1]}
                                                        disabled={over}
                                                        onTurn={(direction) => handleTurn(1, direction)}
                                                />
                                        )}
                                </View>

                                <View className="flex-row gap-3 mt-3">
                                        <Pressable
                                                onPress={runAction}
                                                accessibilityRole="button"
                                                className="flex-1 bg-pastel-mint py-4 rounded-2xl items-center active:opacity-85"
                                        >
                                                <Text className="text-space-deep font-extrabold text-base">{runLabel}</Text>
                                        </Pressable>
                                        <Pressable
                                                onPress={startMatch}
                                                accessibilityRole="button"
                                                className="px-5 py-4 rounded-2xl border border-space-border items-center justify-center active:opacity-75"
                                        >
                                                <Text className="text-slate-300 font-extrabold text-base">Novo jogo</Text>
                                        </Pressable>
                                </View>

                                <VictoryModal
                                        visible={over}
                                        outcome={outcome}
                                        accentColor={
                                                game.winner === 'DRAW' || game.winner === null
                                                        ? undefined
                                                        : COBRINHA_COLORS[game.winner as CobrinhaSeat]
                                        }
                                        kicker={vsBot ? undefined : 'FIM DE PARTIDA'}
                                        title={
                                                game.winner === 'DRAW'
                                                        ? 'Empate'
                                                        : vsBot
                                                                ? game.winner === 0
                                                                        ? 'Você venceu!'
                                                                        : 'O bot venceu'
                                                                : `${playerName(game.winner as CobrinhaSeat)} venceu`
                                        }
                                        subtitle={`Placar ${game.snakes[0].score} × ${game.snakes[1].score} em ${apples} maçã${apples === 1 ? '' : 's'}`}
                                        detail={game.lastAction}
                                        onPrimary={startMatch}
                                />
                        </View>
                </ScreenContainer>
        );
}

function ScoreBox({ label, value, color }: { label: string; value: number; color: string }) {
        return (
                <View className="flex-1 bg-space-surface border border-space-border rounded-2xl p-3 items-center">
                        <Text className="text-slate-400 font-extrabold text-[10px]" numberOfLines={1}>
                                {label.toUpperCase()}
                        </Text>
                        <Text className="text-xl font-black mt-1" style={{ color }}>
                                {value}
                        </Text>
                </View>
        );
}

interface ControlPadProps {
        label: string;
        color: string;
        disabled?: boolean;
        onTurn: (direction: CobrinhaDirection) => void;
}

/** Setas do jogador: grandes e separadas, porque a partida é jogada no tato. */
function ControlPad({ label, color, disabled = false, onTurn }: ControlPadProps) {
        const arrow = (
                direction: CobrinhaDirection,
                icon: 'chevron-up' | 'chevron-down' | 'chevron-left' | 'chevron-right'
        ) => (
                <Pressable
                        onPress={() => onTurn(direction)}
                        disabled={disabled}
                        accessibilityRole="button"
                        accessibilityLabel={`${label}: virar para ${direction}`}
                        className={`w-11 h-11 rounded-xl bg-space-surface border items-center justify-center active:opacity-70 ${
                                disabled ? 'opacity-40' : ''
                        }`}
                        style={{ borderColor: `${color}66` }}
                >
                        <MaterialCommunityIcons name={icon} size={22} color={color} />
                </Pressable>
        );

        return (
                <View className="items-center">
                        <View className="flex-row">{arrow('up', 'chevron-up')}</View>
                        <View className="flex-row gap-1 mt-1">
                                {arrow('left', 'chevron-left')}
                                {arrow('down', 'chevron-down')}
                                {arrow('right', 'chevron-right')}
                        </View>
                        <Text className="text-[10px] font-extrabold mt-1" style={{ color }}>
                                {label.toUpperCase()}
                        </Text>
                </View>
        );
}
