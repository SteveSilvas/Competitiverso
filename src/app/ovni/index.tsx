import { BackButton } from '@/components/BackButton';
import { GameModeSelector } from '@/components/GameModePicker';
import { OvniField } from '@/components/OvniField';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import {
        OvniState,
        createOvniState,
        currentPhase,
        setOvniThrust,
        stepOvni,
        toggleOvniPause,
} from '@/engines/ovni/ovniEngine';
import { useViewportSize } from '@/hooks/useViewportSize';
import { colors } from '@/theme/colors';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

/** Quadro do jogo: 30 por segundo já é liso e gasta menos que o rAF no celular. */
const FRAME_MS = 33;
/** Cada toque segura o motor por este tempo, então toques rápidos mantêm o disco subindo. */
const MIN_THRUST_MS = 240;

export default function OvniScreen() {
        const { width, height } = useViewportSize();
        const [game, setGame] = useState<OvniState>(() => createOvniState());

        const phase = currentPhase(game);
        const over = game.status === 'over';
        const cleared = game.result === 'clear';

        // O disco anda sozinho: cada quadro chama `stepOvni` com o tempo real.
        useEffect(() => {
                if (game.status !== 'running') return;
                let last = Date.now();
                const timer = setInterval(() => {
                        const now = Date.now();
                        const dt = Math.min(0.05, (now - last) / 1000);
                        last = now;
                        setGame((state) => stepOvni(state, dt));
                }, FRAME_MS);
                return () => clearInterval(timer);
        }, [game.status]);

        const releaseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
        const thrustUntil = useRef(0);

        function clearRelease() {
                if (releaseTimer.current) {
                        clearTimeout(releaseTimer.current);
                        releaseTimer.current = null;
                }
        }

        function pressStart() {
                clearRelease();
                thrustUntil.current = Date.now() + MIN_THRUST_MS;
                setGame((state) => setOvniThrust(state, true));
        }

        function pressEnd() {
                clearRelease();
                const remaining = Math.max(0, thrustUntil.current - Date.now());
                releaseTimer.current = setTimeout(() => {
                        releaseTimer.current = null;
                        setGame((state) => setOvniThrust(state, false));
                }, remaining);
        }

        useEffect(() => clearRelease, []);

        function restart() {
                clearRelease();
                thrustUntil.current = 0;
                setGame(createOvniState());
        }

        const banner = (() => {
                if (over) {
                        return {
                                label: cleared ? 'Fase concluída!' : 'O disco caiu',
                                color: cleared ? colors.pastelMint : colors.pastelRose,
                                hint: game.lastAction,
                        };
                }
                if (game.status === 'paused') {
                        return {
                                label: 'Pausado',
                                color: colors.pastelPeach,
                                hint: 'Toque em Continuar para retomar a travessia.',
                        };
                }
                if (game.status === 'idle') {
                        return {
                                label: 'Pronto para decolar',
                                color: colors.pastelLavender,
                                hint: 'Segure a tela para o disco subir; toques rápidos também empurram. Solte: ele cai devagar.',
                        };
                }
                return {
                        label: game.thrust ? 'Motor ligado' : 'Caindo devagar',
                        color: game.thrust ? colors.pastelMint : colors.pastelSky,
                        hint: game.lastAction,
                };
        })();

        const fieldWidth = Math.max(240, Math.min(width - 40, 420));
        const fieldHeight = Math.max(260, Math.min(height - 330, fieldWidth * 1.55));
        const primaryLabel = over
                ? 'Jogar de novo'
                : game.status === 'running'
                        ? 'Pausar'
                        : game.status === 'paused'
                                ? 'Continuar'
                                : 'Decolar';

        return (
                <ScreenContainer className="flex-1 bg-space-bg items-center">
                        <View className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-6 justify-between">
                                <View className="flex-row items-center justify-between">
                                        <BackButton />
                                        <View className="flex-row items-center gap-2">
                                                <GameModeSelector gameId="ovni" mode="bot" />
                                                <View className="bg-space-surface border border-space-border rounded-xl px-3 py-1.5 items-end">
                                                        <Text className="text-slate-500 text-[9px] font-black tracking-widest">
                                                                FASE {phase.id}
                                                        </Text>
                                                        <Text className="text-pastel-lavender text-xs font-extrabold">{phase.name}</Text>
                                                </View>
                                        </View>
                                </View>

                                <View className="items-center mt-2">
                                        <Text className="text-slate-100 text-2xl font-extrabold mb-3">Disco Voador</Text>
                                        <View className="flex-row w-full gap-3">
                                                <ScoreBox label="Pontos" value={game.score} color={colors.pastelMint} />
                                                <ScoreBox
                                                        label="Crateras"
                                                        value={`${game.passed}/${phase.goal}`}
                                                        color={colors.pastelLavender}
                                                />
                                        </View>
                                </View>

                                <TurnBanner
                                        className="mt-3"
                                        color={banner.color}
                                        icon={over ? '★' : game.status === 'running' ? '🛸' : undefined}
                                        label={banner.label}
                                        hint={banner.hint}
                                        kicker={
                                                over
                                                        ? cleared
                                                                ? 'FASE CONCLUÍDA'
                                                                : 'FIM DE PARTIDA'
                                                        : game.status === 'paused'
                                                                ? 'PAUSADO'
                                                                : game.status === 'idle'
                                                                        ? 'PRONTO'
                                                                        : 'EM VOO'
                                        }
                                        muted={over || game.status === 'paused'}
                                />

                                <View
                                        onStartShouldSetResponder={() => true}
                                        onResponderGrant={pressStart}
                                        onResponderRelease={pressEnd}
                                        onResponderTerminate={pressEnd}
                                        // Sem isso o arrasto do dedo tira o toque do campo e o motor
                                        // desliga no meio da subida.
                                        onResponderTerminationRequest={() => false}
                                        accessible
                                        accessibilityRole="button"
                                        accessibilityLabel="Campo de jogo. Segure para subir, solte para cair."
                                        testID="ovni-campo"
                                        className="self-center"
                                >
                                        <OvniField state={game} width={fieldWidth} height={fieldHeight} />
                                </View>

                                <Text className="text-center text-slate-500 text-[11px] font-semibold mt-2">
                                        Segure a tela para subir · toques rápidos também empurram · solte para descer
                                </Text>

                                <View className="flex-row gap-3 mt-3">
                                        <Pressable
                                                onPress={() => setGame((state) => toggleOvniPause(state))}
                                                accessibilityRole="button"
                                                className="flex-1 bg-pastel-mint py-4 rounded-2xl items-center active:opacity-85"
                                        >
                                                <Text className="text-space-deep font-extrabold text-base">{primaryLabel}</Text>
                                        </Pressable>
                                        <Pressable
                                                onPress={restart}
                                                accessibilityRole="button"
                                                className="px-5 py-4 rounded-2xl border border-space-border items-center justify-center active:opacity-75"
                                        >
                                                <Text className="text-slate-300 font-extrabold text-base">Reiniciar</Text>
                                        </Pressable>
                                </View>

                                <VictoryModal
                                        visible={over}
                                        outcome={cleared ? 'win' : 'loss'}
                                        accentColor={cleared ? colors.win : colors.loss}
                                        title={cleared ? `Fase ${phase.id} concluída!` : 'O disco caiu'}
                                        subtitle={`${game.score} pontos · ${game.passed} de ${phase.goal} crateras`}
                                        detail={game.lastAction}
                                        dismissLabel="Ver a Lua"
                                        onPrimary={restart}
                                />
                        </View>
                </ScreenContainer>
        );
}

function ScoreBox({ label, value, color }: { label: string; value: string | number; color: string }) {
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
