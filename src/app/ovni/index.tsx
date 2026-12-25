import { BackButton } from '@/components/BackButton';
import { GameModeSelector } from '@/components/GameModePicker';
import { GameSetupModal } from '@/components/GameSetupModal';
import { Hexagon } from '@/components/Hexagon';
import { OvniField } from '@/components/OvniField';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import {
        OVNI_PHASES,
        OvniState,
        createOvniState,
        currentPhase,
        nextOvniPhase,
        setOvniThrust,
        stepOvni,
        toggleOvniPause,
} from '@/engines/ovni/ovniEngine';
import { OVNI_SHIPS, findOvniShip } from '@/constants/ovniShips';
import { useViewportSize } from '@/hooks/useViewportSize';
import { clearOvniSave, readOvniSave, writeOvniSave } from '@/storage/ovniSave';
import { isResumableOvni, type OvniSave } from '@/storage/ovniSaveTypes';
import { colors } from '@/theme/colors';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, GestureResponderEvent, Image, Modal, Platform, Pressable, Text, View } from 'react-native';

/** Quadro do jogo: 30 por segundo já é liso e gasta menos que o rAF no celular. */
const FRAME_MS = 33;
/** Cada toque segura o motor por este tempo, então toques rápidos mantêm o disco subindo. */
const MIN_THRUST_MS = 240;
/** De quanto em quanto tempo a partida em andamento vai para o aparelho. */
const SAVE_MS = 2000;

export default function OvniScreen() {
        const { width, height } = useViewportSize();
        const [game, setGame] = useState<OvniState>(() => createOvniState());

        // Configuração antes de decolar: a nave escolhida fica travada até trocar de novo.
        const [shipId, setShipId] = useState(OVNI_SHIPS[0].id);
        const [pickedShipId, setPickedShipId] = useState(OVNI_SHIPS[0].id);
        const [setupVisible, setSetupVisible] = useState(true);
        /** Partida encontrada no aparelho: só o modal de entrada oferece continuar. */
        const [savedGame, setSavedGame] = useState<OvniSave | null>(null);
        const resumeAfterSetup = useRef(false);
        const ship = findOvniShip(shipId);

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

        /** A partida guardada entra na tela como pausada, atrás do modal de entrada. */
        useEffect(() => {
                let alive = true;
                void readOvniSave().then((saved) => {
                        if (!alive || !saved) return;
                        const savedShip = findOvniShip(saved.shipId);
                        setSavedGame(saved);
                        setShipId(savedShip.id);
                        setPickedShipId(savedShip.id);
                        setGame(saved.state);
                });
                return () => {
                        alive = false;
                };
        }, []);

        /**
         * Gravação da partida em curso. O laço roda a 30 quadros por segundo, então
         * quem grava é um relógio próprio, que lê o estado mais recente pelo ref.
         */
        const gameRef = useRef(game);
        const shipIdRef = useRef(shipId);
        useEffect(() => {
                gameRef.current = game;
        }, [game]);
        useEffect(() => {
                shipIdRef.current = shipId;
        }, [shipId]);

        useEffect(() => {
                const persist = () => {
                        const state = gameRef.current;
                        if (!isResumableOvni(state)) return;
                        void writeOvniSave({ state, shipId: shipIdRef.current, at: Date.now() });
                };
                const timer = setInterval(persist, SAVE_MS);
                // Trocar de aba ou sair do app é o momento mais provável de nunca voltar.
                const subscription = AppState.addEventListener('change', (next) => {
                        if (next !== 'active') persist();
                });
                return () => {
                        clearInterval(timer);
                        subscription.remove();
                        persist();
                };
        }, []);

        /** Partida encerrada não se retoma: o disco caiu (ou a fase acabou), a próxima começa do zero. */
        useEffect(() => {
                if (game.status !== 'over') return;
                void clearOvniSave();
        }, [game.status]);

        const releaseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
        const thrustUntil = useRef(0);
        const pressing = useRef(false);

        const clearRelease = useCallback(() => {
                if (releaseTimer.current) {
                        clearTimeout(releaseTimer.current);
                        releaseTimer.current = null;
                }
        }, []);

        /**
         * Qualquer toque na tela sobe — o campo, o placar, a dica, onde for. O
         * toque e o responder do campo chegam juntos, então `pressing` segura a
         * repetição e o motor liga uma vez só.
         */
        const pressStart = useCallback(() => {
                clearRelease();
                thrustUntil.current = Date.now() + MIN_THRUST_MS;
                if (pressing.current) return;
                pressing.current = true;
                setGame((state) => setOvniThrust(state, true));
        }, [clearRelease]);

        /** Só desliga quando o último dedo sai: soltar um dedo não derruba o disco. */
        const pressEnd = useCallback(
                (event?: GestureResponderEvent) => {
                        if ((event?.nativeEvent.touches?.length ?? 0) > 0) return;
                        if (!pressing.current) return;
                        pressing.current = false;
                        clearRelease();
                        const remaining = Math.max(0, thrustUntil.current - Date.now());
                        releaseTimer.current = setTimeout(() => {
                                releaseTimer.current = null;
                                setGame((state) => setOvniThrust(state, false));
                        }, remaining);
                },
                [clearRelease]
        );

        /** Abre a configuração: a partida em curso pausa e volta depois de confirmar. */
        const openSetup = useCallback(() => {
                clearRelease();
                pressing.current = false;
                thrustUntil.current = 0;
                resumeAfterSetup.current = game.status === 'running';
                if (resumeAfterSetup.current) setGame((state) => toggleOvniPause(state));
                setPickedShipId(shipId);
                setSetupVisible(true);
        }, [clearRelease, game.status, shipId]);

        /** Fecha a configuração travando (ou não) a nave escolhida. */
        const finishSetup = useCallback(
                (lock: boolean) => {
                        if (lock) setShipId(pickedShipId);
                        setSetupVisible(false);
                        if (!resumeAfterSetup.current) return;
                        resumeAfterSetup.current = false;
                        setGame((state) => (state.status === 'paused' ? toggleOvniPause(state) : state));
                },
                [pickedShipId],
        );

        /**
         * Fecha o modal de entrada ficando com a partida guardada. Ela já está na tela
         * como `paused`; `resume` devolve o voo, e o "continuar depois" deixa o disco
         * parado até o jogador apertar Continuar.
         */
        const closeEntry = useCallback((resume: boolean) => {
                setSavedGame(null);
                setSetupVisible(false);
                if (!resume) return;
                setGame((state) => (state.status === 'paused' ? toggleOvniPause(state) : state));
        }, []);

        /** Descarta a partida guardada e começa outra com a nave escolhida no carrossel. */
        const startNewGame = useCallback(() => {
                clearRelease();
                pressing.current = false;
                thrustUntil.current = 0;
                resumeAfterSetup.current = false;
                void clearOvniSave();
                setSavedGame(null);
                setShipId(pickedShipId);
                setSetupVisible(false);
                setGame(createOvniState());
        }, [clearRelease, pickedShipId]);

        const restart = useCallback(() => {
                clearRelease();
                pressing.current = false;
                thrustUntil.current = 0;
                void clearOvniSave();
                setGame(createOvniState());
        }, [clearRelease]);

        // Controles por teclado na versão Web (Barra de Espaço ou Seta para cima)
        useEffect(() => {
                if (Platform.OS !== 'web' || setupVisible) return;

                function isThrustKey(event: KeyboardEvent) {
                        return event.code === 'Space' || event.key === ' ' || event.key === 'ArrowUp';
                }

                function handleKeyDown(event: KeyboardEvent) {
                        if (!isThrustKey(event)) return;
                        event.preventDefault(); // Evita rolar a página ou acionar botões focados
                        if (event.repeat) return; // Ignora disparo contínuo do sistema operacional ao segurar
                        pressStart();
                }

                function handleKeyUp(event: KeyboardEvent) {
                        if (!isThrustKey(event)) return;
                        event.preventDefault();
                        pressEnd();
                }

                // Desliga o motor se o usuário trocar de aba ou clicar fora enquanto segura a tecla
                function handleBlur() {
                        pressEnd();
                }

                window.addEventListener('keydown', handleKeyDown);
                window.addEventListener('keyup', handleKeyUp);
                window.addEventListener('blur', handleBlur);

                return () => {
                        window.removeEventListener('keydown', handleKeyDown);
                        window.removeEventListener('keyup', handleKeyUp);
                        window.removeEventListener('blur', handleBlur);
                };
        }, [pressStart, pressEnd, setupVisible]);

        useEffect(() => clearRelease, [clearRelease]);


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
                                hint: 'Toque em qualquer lugar da tela para subir. Segure o dedo e o disco continua subindo.',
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
        ? cleared
                ? 'Próxima fase'
                : 'Jogar de novo'
        : game.status === 'running'
                ? 'Pausar'
                : game.status === 'paused'
                        ? 'Continuar'
                        : 'Decolar';

        return (
                <ScreenContainer className="flex-1 bg-space-bg items-center">
                        {/* A tela inteira é o controle: toque em qualquer ponto liga o motor.
                            Os eventos de toque cobrem o dedo e o responder cobre o mouse do
                            navegador; os botões continuam donos dos próprios cliques. */}
                        <View
                                testID="ovni-tela"
                                onTouchStart={pressStart}
                                onTouchEnd={pressEnd}
                                onTouchCancel={pressEnd}
                                onStartShouldSetResponder={() => true}
                                onResponderGrant={pressStart}
                                onResponderRelease={pressEnd}
                                onResponderTerminate={pressEnd}
                                onResponderTerminationRequest={() => false}
                                className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-6 justify-between"
                        >
                                <View className="flex-row items-center justify-between">
                                        <BackButton />
                                        <View className="flex-row items-center gap-2.5">
                                                <GameModeSelector gameId="ovni" mode="bot" variant="hex" compact />
                                                {/* Nave e modo são vizinhos no topo, no mesmo formato: hexágono com o nome embaixo. */}
                                                <Pressable
                                                        onPress={openSetup}
                                                        accessibilityRole="button"
                                                        accessibilityLabel={`Trocar nave: ${ship.label}`}
                                                        testID="ovni-nave"
                                                        className="items-center active:opacity-75"
                                                        style={{ width: 50 }}
                                                >
                                                        <Hexagon width={42} color={ship.accent} fillOpacity={0.16} strokeWidth={1.4}>
                                                                <Image source={ship.image} style={{ width: 26, height: 16 }} resizeMode="contain" />
                                                        </Hexagon>
                                                        <Text
                                                                numberOfLines={1}
                                                                className="font-bold mt-1 text-[9px]"
                                                                style={{ color: ship.accent }}
                                                        >
                                                                {ship.label}
                                                        </Text>
                                                </Pressable>
                                                <View className="bg-space-surface border border-space-border rounded-xl px-3 py-1.5 items-end">
                                                        <Text className="text-slate-500 text-[9px] font-black tracking-widest">
                                                                FASE {phase.id}
                                                        </Text>
                                                        <Text className="text-pastel-lavender text-xs font-extrabold">{phase.name}</Text>
                                                </View>
                                        </View>
                                </View>

                                <View className="items-center mt-2">
                                        <View className="flex-row w-full gap-3">
                                                <ScoreBox label="Pontos" value={game.score} color={colors.pastelMint} testID="ovni-pontos" />
                                                <ScoreBox
                                                        label="Crateras"
                                                        value={`${game.passed}/${phase.goal}`}
                                                        color={colors.pastelLavender}
                                                        testID="ovni-crateras"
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
                                        accessible
                                        accessibilityRole="button"
                                        accessibilityLabel="Campo de jogo. Toque em qualquer lugar para subir, solte para cair."
                                        testID="ovni-campo"
                                        className="self-center"
                                >
                                        <OvniField state={game} width={fieldWidth} height={fieldHeight} ship={ship.image} />
                                </View>

                                <Text className="text-center text-slate-500 text-[11px] font-semibold mt-2">
                                        Qualquer toque sobe · segure para continuar subindo · solte para descer
                                </Text>

                                <View className="flex-row gap-3 mt-3">
                                       <Pressable
                                                onPress={() => {
                                                        if (over && cleared) {
                                                                clearRelease();
                                                                pressing.current = false;
                                                                thrustUntil.current = 0;
                                                                setGame((state) => nextOvniPhase(state));
                                                                return;
                                                        }
                                                        setGame((state) => toggleOvniPause(state));
                                                }}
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

                                <Modal visible={over} transparent animationType="fade" statusBarTranslucent>
                                        <View className="flex-1 bg-black/80 items-center justify-center px-6">
                                                <View className="w-full max-w-sm bg-space-surface border border-space-border rounded-3xl p-6 items-center shadow-2xl">
                                                        {/* Ícone / Selo de status */}
                                                        <View
                                                                className="w-16 h-16 rounded-full items-center justify-center mb-4 border-2"
                                                                style={{
                                                                        backgroundColor: cleared ? 'rgba(52, 211, 153, 0.15)' : 'rgba(251, 113, 133, 0.15)',
                                                                        borderColor: cleared ? colors.pastelMint : colors.pastelRose,
                                                                }}
                                                        >
                                                                <Text className="text-3xl">{cleared ? '🛸' : '💥'}</Text>
                                                        </View>

                                                        {/* Título principal */}
                                                        <Text className="text-slate-100 text-2xl font-black text-center">
                                                                {cleared ? `Fase ${phase.id} concluída!` : 'O disco caiu'}
                                                        </Text>

                                                        {/* Subtítulo com métricas */}
                                                        <Text className="text-slate-400 text-sm font-bold text-center mt-1">
                                                                {game.score} pontos · {game.passed} de {phase.goal} crateras
                                                        </Text>

                                                        {/* Detalhe / Mensagem */}
                                                        <View className="w-full bg-space-deep/70 border border-space-border rounded-2xl px-4 py-3 mt-4">
                                                                <Text className="text-slate-300 text-xs font-semibold text-center">
                                                                        {cleared
                                                                                ? `Próximo destino: ${OVNI_PHASES[(game.phaseIndex + 1) % OVNI_PHASES.length].name}`
                                                                                : game.lastAction}
                                                                </Text>
                                                        </View>

                                                        {/* BOTÃO PRINCIPAL EM DESTAQUE (Próxima Fase ou Tentar Novamente) */}
                                                        <Pressable
                                                                onPress={() => {
                                                                        clearRelease();
                                                                        pressing.current = false;
                                                                        thrustUntil.current = 0;
                                                                        setGame((state) => (cleared ? nextOvniPhase(state) : createOvniState(state.phaseIndex)));
                                                                }}
                                                                accessibilityRole="button"
                                                                style={{
                                                                        backgroundColor: cleared ? colors.pastelMint : colors.pastelRose,
                                                                        shadowColor: cleared ? colors.pastelMint : colors.pastelRose,
                                                                        shadowOffset: { width: 0, height: 6 },
                                                                        shadowOpacity: 0.45,
                                                                        shadowRadius: 12,
                                                                        elevation: 8,
                                                                }}
                                                                className="w-full py-4 rounded-2xl items-center justify-center mt-6 active:opacity-85"
                                                        >
                                                                <Text className="text-space-deep font-black text-lg tracking-wide uppercase">
                                                                        {cleared ? 'Próxima Fase  ➔' : 'Tentar de Novo  ↻'}
                                                                </Text>
                                                        </Pressable>

                                                        {/* Ação secundária discreta (Repetir a mesma fase após vencer) */}
                                                        {cleared && (
                                                                <Pressable
                                                                        onPress={() => {
                                                                                clearRelease();
                                                                                pressing.current = false;
                                                                                thrustUntil.current = 0;
                                                                                setGame((state) => createOvniState(state.phaseIndex));
                                                                        }}
                                                                        accessibilityRole="button"
                                                                        className="mt-4 py-2 px-4 active:opacity-70"
                                                                >
                                                                        <Text className="text-slate-400 text-xs font-extrabold underline">
                                                                                Jogar Fase {phase.id} novamente
                                                                        </Text>
                                                                </Pressable>
                                                        )}
                                                </View>
                                        </View>
                                </Modal>
                        </View>

                <GameSetupModal
                        visible={setupVisible}
                        kicker="ANTES DE DECOLAR"
                        title={savedGame ? 'Continuar de onde parou?' : 'Escolha a sua nave'}
                        subtitle={
                                savedGame
                                        ? `${savedSummary(savedGame.state)}. Continuar devolve o disco ao ponto em que você parou; começar do zero descarta essa partida.`
                                        : 'A cor fica travada para esta e para as próximas partidas. Toque na nave desejada e trave a escolha.'
                        }
                        options={OVNI_SHIPS}
                        selectedId={pickedShipId}
                        onSelect={setPickedShipId}
                        resume={
                                savedGame
                                        ? { label: 'Continuar último jogo', onPress: () => closeEntry(true), testID: 'ovni-continuar' }
                                        : undefined
                        }
                        confirmLabel={savedGame ? 'Começar novo jogo' : 'Travar esta nave'}
                        onConfirm={savedGame ? startNewGame : () => finishSetup(true)}
                        onDismiss={savedGame ? () => closeEntry(false) : () => finishSetup(false)}
                        dismissLabel={savedGame ? 'Continuar depois' : 'Jogar com a nave atual'}
                        testID="ovni-setup"
                />
                </ScreenContainer>
        );
}

/** Linha do modal de entrada: onde a partida guardada parou. */
function savedSummary(state: OvniState): string {
        const savedPhase = currentPhase(state);
        const pontos = state.score === 1 ? '1 ponto' : `${state.score} pontos`;
        return `Fase ${savedPhase.id} · ${savedPhase.name} · ${pontos}`;
}

function ScoreBox({
        label,
        value,
        color,
        testID,
}: {
        label: string;
        value: string | number;
        color: string;
        testID: string;
}) {
        return (
                <View testID={testID} className="flex-1 bg-space-surface border border-space-border rounded-2xl p-3 items-center">
                        <Text className="text-slate-400 font-extrabold text-[10px]" numberOfLines={1}>
                                {label.toUpperCase()}
                        </Text>
                        <Text className="text-xl font-black mt-1" style={{ color }}>
                                {value}
                        </Text>
                </View>
        );
}
