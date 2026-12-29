import { BackButton } from '@/components/BackButton';
import { GameModeSelector } from '@/components/GameModePicker';
import { GameSetupModal } from '@/components/GameSetupModal';
import { Hexagon } from '@/components/Hexagon';
import { SparkleIcon, StarIcon } from '@/components/OvniBonusIcons';
import { OvniField } from '@/components/OvniField';
import { ScreenContainer } from '@/components/ScreenContainer';
import { OVNI_SHIPS, findOvniShip } from '@/constants/ovniShips';
import {
        OVNI_PHASES,
        OvniState,
        createOvniState,
        currentPhase,
        nextOvniPhase,
        setOvniBonuses,
        setOvniThrust,
        stepOvni,
        toggleOvniPause,
} from '@/engines/ovni/ovniEngine';
import { useViewportSize } from '@/hooks/useViewportSize';
import { clearOvniSaveSync, readOvniSaveSync, writeOvniSaveSync } from '@/storage/ovniSave';
import { isResumableOvni, type OvniSave } from '@/storage/ovniSaveTypes';
import { colors } from '@/theme/colors';
import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { AppState, GestureResponderEvent, Image, Modal, Platform, Pressable, Text, View } from 'react-native';

/** Quadro do jogo: 30 por segundo já é liso e gasta menos que o rAF no celular. */
const FRAME_MS = 33;
/** Cada toque segura o motor por este tempo, então toques rápidos mantêm o disco subindo. */
const MIN_THRUST_MS = 240;
/** De quanto em quanto tempo a partida em andamento vai para o aparelho. */
const SAVE_MS = 2000;

export default function OvniScreen() {
        const { width, height } = useViewportSize();
        /**
         * A partida guardada entra na tela pela leitura síncrona, antes do
         * primeiro quadro: o modal de entrada já nasce com "Continuar de onde
         * parou?". Com a leitura assíncrona, o modal abria sem o "Continuar" e
         * quem confirmasse a nave antes de o save chegar via a partida antiga
         * tomar o lugar da nova, com a nave trocada por baixo.
         */
        const [savedGame, setSavedGame] = useState<OvniSave | null>(readOvniSaveSync);
        const [game, setGame] = useState<OvniState>(() => savedGame?.state ?? createOvniState());
        const [sparkleEnabled, setSparkleEnabled] = useState(true);

        // Configuração antes de decolar: a nave escolhida fica travada até trocar de novo.
        const [shipId, setShipId] = useState(() =>
                savedGame ? findOvniShip(savedGame.shipId).id : OVNI_SHIPS[0].id,
        );
        const [pickedShipId, setPickedShipId] = useState(shipId);
        /** Bônus coletáveis na partida em curso; desligado é o voo limpo. */
        const [bonusesEnabled, setBonusesEnabled] = useState(() => savedGame?.state.bonuses ?? true);
        /** Escolha do modal de configuração: só vale ao confirmar, como a nave. */
        const [pickedBonuses, setPickedBonuses] = useState(bonusesEnabled);
        const [setupVisible, setSetupVisible] = useState(true);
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

        const persist = useCallback(() => {
                const state = gameRef.current;
                if (!isResumableOvni(state)) return;
                writeOvniSaveSync({ state, shipId: shipIdRef.current, at: Date.now() });
        }, []);

        useEffect(() => {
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
        }, [persist]);

        // Pausar é quando o jogador costuma sair (modal da nave, pausa): grava na hora.
        useEffect(() => {
                if (game.status === 'paused') persist();
        }, [game.status, persist]);

        /** Partida encerrada não se retoma: Bateu a nave! (ou a fase acabou), a próxima começa do zero. */
        useEffect(() => {
                if (game.status !== 'over') return;
                clearOvniSaveSync();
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
                setPickedBonuses(bonusesEnabled);
                setSetupVisible(true);
        }, [bonusesEnabled, clearRelease, game.status, shipId]);

        /** Fecha a configuração travando (ou não) a nave escolhida. */
        const finishSetup = useCallback(
                (lock: boolean) => {
                        if (lock) {
                                setShipId(pickedShipId);
                                setBonusesEnabled(pickedBonuses);
                                setGame((state) => setOvniBonuses(state, pickedBonuses));
                        }
                        setSetupVisible(false);
                        if (!resumeAfterSetup.current) return;
                        resumeAfterSetup.current = false;
                        setGame((state) => (state.status === 'paused' ? toggleOvniPause(state) : state));
                },
                [pickedBonuses, pickedShipId],
        );

        /**
         * Fecha o modal de entrada ficando com a partida guardada. Ela já está na tela
         * como `paused`; `resume` devolve o voo, e o "continuar depois" deixa o disco
         * parado até o jogador apertar Continuar.
         */
        const closeEntry = useCallback(
                (resume: boolean) => {
                        setSavedGame(null);
                        setSetupVisible(false);
                        setBonusesEnabled(pickedBonuses);
                        setGame((state) => setOvniBonuses(state, pickedBonuses));
                        if (!resume) return;
                        setGame((state) => (state.status === 'paused' ? toggleOvniPause(state) : state));
                },
                [pickedBonuses],
        );

        /** Descarta a partida guardada e começa outra com a nave escolhida no carrossel. */
        const startNewGame = useCallback(() => {
                clearRelease();
                pressing.current = false;
                thrustUntil.current = 0;
                resumeAfterSetup.current = false;
                clearOvniSaveSync();
                setSavedGame(null);
                setShipId(pickedShipId);
                setBonusesEnabled(pickedBonuses);
                setSetupVisible(false);
                setGame(setOvniBonuses(createOvniState(), pickedBonuses));
        }, [clearRelease, pickedBonuses, pickedShipId]);

        const restart = useCallback(() => {
                clearRelease();
                pressing.current = false;
                thrustUntil.current = 0;
                clearOvniSaveSync();
                // Sem arquivo não há o que retomar: o modal da nave não pode oferecer.
                setSavedGame(null);
                setGame(setOvniBonuses(createOvniState(), bonusesEnabled));
        }, [bonusesEnabled, clearRelease]);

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


        const fieldWidth = Math.max(240, Math.min(width - 40, 420));
        const fieldHeight = Math.max(260, Math.min(height - 262, fieldWidth * 1.55));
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
                                <View testID="ovni-topo" className="flex-row items-center justify-between">
                                        <View className="flex-row items-center gap-2.5">
                                                <BackButton />
                                                {/* Colunas da fase: hexágono com a contagem dentro e o nome embaixo, como a nave. */}
                                                <View testID="ovni-colunas" className="items-center" style={{ width: 68 }}>
                                                        <Hexagon width={42} color={colors.pastelLavender} fillOpacity={0.16} strokeWidth={1.4}>
                                                                <Text numberOfLines={1} className="text-pastel-lavender text-[11px] font-black">
                                                                        {game.passed}/{phase.goal}
                                                                </Text>
                                                        </Hexagon>
                                                        <Text numberOfLines={1} className="font-bold mt-1 text-[9px] text-pastel-lavender">
                                                                Colunas
                                                        </Text>
                                                </View>
                                        </View>
                                        <View className="flex-row items-center gap-2.5">
                                                <GameModeSelector gameId="ovni" mode="bot" />

                                                {/* Botão hexagonal do rastro cintilante */}
                                                <Pressable
                                                        onPress={() => setSparkleEnabled((prev) => !prev)}
                                                        accessibilityRole="button"
                                                        accessibilityState={{ selected: sparkleEnabled }}
                                                        accessibilityLabel={`Rastro cintilante: ${sparkleEnabled ? 'ligado' : 'desligado'}`}
                                                        testID="ovni-rastro-toggle"
                                                        className="items-center active:opacity-75"
                                                        style={{ width: 50 }}
                                                >
                                                        <Hexagon
                                                                width={42}
                                                                color={sparkleEnabled ? colors.pastelPeach : '#64748B'}
                                                                fillOpacity={sparkleEnabled ? 0.22 : 0.08}
                                                                strokeWidth={1.4}
                                                        >
                                                                <SparkleIcon size={17} dimmed={!sparkleEnabled} />
                                                        </Hexagon>
                                                        <Text
                                                                numberOfLines={1}
                                                                className="font-bold mt-1 text-[9px]"
                                                                style={{ color: sparkleEnabled ? colors.pastelPeach : '#64748B' }}
                                                        >
                                                                {sparkleEnabled ? 'Brilho On' : 'Brilho Off'}
                                                        </Text>
                                                </Pressable>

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
                                                        <Text numberOfLines={1} className="font-bold mt-1 text-[9px]" style={{ color: ship.accent }}>
                                                                {ship.label}
                                                        </Text>
                                                </Pressable>
                                        </View>
                                </View>

                                <View className="items-center mt-2">
                                        <View className="bg-space-surface border border-space-border rounded-xl px-3 py-1.5 flex-row items-center gap-2">
                                                <Text className="text-slate-500 text-[9px] font-black tracking-widest">FASE {phase.id}</Text>
                                                <Text className="text-pastel-lavender text-xs font-extrabold">{phase.name}</Text>
                                        </View>
                                </View>

                                <View
                                        accessible
                                        accessibilityRole="button"
                                        accessibilityLabel="Campo de jogo. Toque em qualquer lugar para subir, solte para cair."
                                        testID="ovni-campo"
                                        className="self-center"
                                >
                                        <OvniField
                                                state={game}
                                                width={fieldWidth}
                                                height={fieldHeight}
                                                ship={ship.image}
                                                flame={ship.flame}
                                                sparkleTrail={sparkleEnabled}
                                        />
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
                                                                {cleared ? `Fase ${phase.id} concluída!` : 'Bateu a nave!'}
                                                        </Text>

                                                        {/* Subtítulo com métricas */}
                                                        <Text className="text-slate-400 text-sm font-bold text-center mt-1">
                                                                {game.score} pontos · {game.passed} de {phase.goal} colunas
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
                                                                        setGame((state) => {
                                                                                if (cleared) return nextOvniPhase(state);
                                                                                return setOvniBonuses(createOvniState(state.phaseIndex), state.bonuses);
                                                                        });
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
                                                                                setGame((state) => setOvniBonuses(createOvniState(state.phaseIndex), state.bonuses));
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
                >
                        <View className="items-center gap-2.5 mt-3 mb-1">
                                <SetupToggle
                                        testID="ovni-setup-rastro"
                                        label="Rastro Cintilante"
                                        hint={sparkleEnabled ? 'Ligado · brilho estelar' : 'Desligado'}
                                        active={sparkleEnabled}
                                        color={colors.pastelPeach}
                                        onPress={() => setSparkleEnabled((prev) => !prev)}
                                        icon={<SparkleIcon size={17} dimmed={!sparkleEnabled} />}
                                />
                                <SetupToggle
                                        testID="ovni-setup-bonus"
                                        label="Bônus coletáveis"
                                        hint={pickedBonuses ? 'Ligado · estrela, bolha e argolas' : 'Desligado · voo limpo'}
                                        active={pickedBonuses}
                                        color={colors.bonusStar}
                                        onPress={() => setPickedBonuses((prev) => !prev)}
                                        icon={<StarIcon size={18} dimmed={!pickedBonuses} />}
                                />
                        </View>
                </GameSetupModal>
                </ScreenContainer>
        );
}

interface SetupToggleProps {
        testID: string;
        label: string;
        hint: string;
        active: boolean;
        color: string;
        icon: ReactNode;
        onPress: () => void;
}

/** Opção liga/desliga do modal de configuração: hexágono na cor do modo, nome e estado. */
function SetupToggle({ testID, label, hint, active, color, icon, onPress }: SetupToggleProps) {
        return (
                <Pressable
                        onPress={onPress}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={`${label}: ${hint}`}
                        testID={testID}
                        className="flex-row items-center gap-3 bg-space-deep/80 border border-space-border rounded-2xl px-4 py-2.5 active:opacity-80"
                >
                        <Hexagon
                                width={40}
                                color={active ? color : '#64748B'}
                                fillOpacity={active ? 0.24 : 0.08}
                                strokeWidth={1.5}
                        >
                                {icon}
                        </Hexagon>
                        <View>
                                <Text className="text-slate-100 text-xs font-extrabold">{label}</Text>
                                <Text
                                        className="text-[11px] font-bold"
                                        style={{ color: active ? color : '#94A3B8' }}
                                >
                                        {hint}
                                </Text>
                        </View>
                </Pressable>
        );
}

/** Linha do modal de entrada: onde a partida guardada parou. */
function savedSummary(state: OvniState): string {
        const savedPhase = currentPhase(state);
        const pontos = state.score === 1 ? '1 ponto' : `${state.score} pontos`;
        const bonus = state.bonuses ? '' : ' · voo limpo';
        return `Fase ${savedPhase.id} · ${savedPhase.name} · ${pontos}${bonus}`;
}
