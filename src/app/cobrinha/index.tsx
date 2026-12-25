import { BackButton } from '@/components/BackButton';
import { COBRINHA_COLORS, CobrinhaBoard } from '@/components/CobrinhaBoard';
import { CobrinhaBorderChip, CobrinhaBordersModal } from '@/components/CobrinhaBorders';
import { GameModeSelector } from '@/components/GameModePicker';
import { Joystick } from '@/components/Joystick';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { entryMode, GameMode } from '@/constants/gameModes';
import {
        COBRINHA_FOOD_SCORE,
        CobrinhaDirection,
        CobrinhaSeat,
        CobrinhaWalls,
        chooseBotDirection,
        cobrinhaSpeedLevel,
        cobrinhaTickMs,
        createCobrinhaSoloState,
        createCobrinhaState,
        pauseCobrinha,
        startCobrinha,
        stepCobrinha,
        turnCobrinha,
} from '@/engines/cobrinha/cobrinhaEngine';
import { setCobrinhaWalls, useCobrinhaWalls } from '@/hooks/useCobrinhaWalls';
import { resolveLocalMode, setPreferredMode, useGameModePreference } from '@/hooks/useGameModePreference';
import { readRecords, recordSoloScore } from '@/storage/records';
import { colors } from '@/theme/colors';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

/** Menor área de tabuleiro que ainda dá para jogar; abaixo disso a tela volta a rolar. */
const MIN_BOARD_AREA = 180;

export default function CobrinhaScreen() {
        const { mode: modeParam } = useLocalSearchParams<{ mode?: string }>();
        // A Cobrinha abre solo, como o Ovni e as Caixas: o seletor da home não entra aqui,
        // só a troca feita no próprio jogo (que chega por `?mode=`).
        const mode = resolveLocalMode('cobrinha', modeParam, entryMode('cobrinha', useGameModePreference()));
        const solo = mode === 'solo';
        const vsBot = mode === 'bot';
        /** Borda escolhida no modal de configuração, lembrada entre visitas e aberturas do app. */
        const walls = useCobrinhaWalls();
        const newGame = (border: CobrinhaWalls = walls) =>
                solo ? createCobrinhaSoloState(undefined, { walls: border }) : createCobrinhaState(undefined, { walls: border });

        const [game, setGame] = useState(() => newGame());
        /** Escolha em andamento no modal das bordas; só vale ao confirmar. */
        const [pickedWalls, setPickedWalls] = useState<CobrinhaWalls>(walls);
        const [bordersOpen, setBordersOpen] = useState(false);
        const resumeAfterBorders = useRef(false);
        // Contagem de largada: sem ela a cobra sai andando antes de o jogador achar o direcional.
        const [countdown, setCountdown] = useState<number | null>(null);
        const [best, setBest] = useState(0);
        const [newRecord, setNewRecord] = useState(false);
        /** Espaço que sobra para o tabuleiro, medido com `onLayout`. */
        const [boardArea, setBoardArea] = useState<{ width: number; height: number } | null>(null);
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
                let alive = true;
                readRecords()
                        .then((records) => {
                                if (alive) setBest(records.cobrinha ?? 0);
                        })
                        .catch(() => {});
                return () => {
                        alive = false;
                };
        }, []);

        // Solo não tem vencedor: o resultado é a pontuação, e ela vira recorde se for a maior.
        const soloScore = game.snakes[0].score;
        useEffect(() => {
                if (!over || !solo) return;
                let alive = true;
                recordSoloScore('cobrinha', soloScore)
                        .then((result) => {
                                if (!alive) return;
                                setBest(result.best);
                                setNewRecord(result.isNew);
                        })
                        .catch(() => {});
                return () => {
                        alive = false;
                };
        }, [over, solo, soloScore]);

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
                setGame(newGame());
                setCountdown(3);
                setNewRecord(false);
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
                setGame(next === 'solo' ? createCobrinhaSoloState(undefined, { walls }) : createCobrinhaState(undefined, { walls }));
        }

        /** Abre a escolha das bordas com a partida pausada: a cobra não morre atrás do modal. */
        function openBorders() {
                setPickedWalls(walls);
                resumeAfterBorders.current = game.status === 'running';
                if (resumeAfterBorders.current) setGame((state) => pauseCobrinha(state));
                setBordersOpen(true);
        }

        /**
         * Fecha a escolha: confirmar com outra borda guarda a preferência e recomeça o
         * tabuleiro (a regra é da partida, não do meio dela); sem troca, a partida
         * pausada volta de onde parou.
         */
        function closeBorders(apply: boolean) {
                setBordersOpen(false);
                if (apply && pickedWalls !== walls) {
                        setCobrinhaWalls(pickedWalls);
                        setCountdown(null);
                        setNewRecord(false);
                        setGame(newGame(pickedWalls));
                        resumeAfterBorders.current = false;
                        return;
                }
                if (!resumeAfterBorders.current) return;
                resumeAfterBorders.current = false;
                setGame((state) => (state.status === 'paused' ? pauseCobrinha(state) : state));
        }

        const playerName = (seat: CobrinhaSeat) =>
                seat === 0 ? (mode === 'versus' ? 'Jogador 1' : 'Você') : vsBot ? 'Bot' : 'Jogador 2';

        const banner = (() => {
                if (over) {
                        if (solo) {
                                return { label: 'Fim de jogo', color: COBRINHA_COLORS[0], hint: game.lastAction };
                        }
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
                                hint:
                                        game.walls === 'wrap'
                                                ? 'Bordas atravessáveis: sai de um lado e volta pelo outro. Toque em Jogar.'
                                                : 'Bordas duras: bater na borda encerra a partida. Toque em Jogar.',
                        };
                }
                return {
                        label: solo || vsBot ? 'Você está jogando' : 'Duas cobras na pista',
                        color: COBRINHA_COLORS[0],
                        hint: game.lastAction,
                };
        })();

        // O tabuleiro divide a altura com cabeçalho, placar, banner, direcional e botões.
        // Até o `onLayout` medir a sobra, o tabuleiro não é desenhado: um tamanho
        // estimado (`height * 0.42`) estourava a área e passava por cima do direcional.
        // Múltiplo de 8 porque o direcional cresce com o tabuleiro, que cresce com a
        // sobra que o direcional deixa: sem o arredondamento esse laço não assenta.
        const boardSize = boardArea
                ? Math.min(Math.floor(Math.min(boardArea.width, boardArea.height) / 8) * 8, 400)
                : 0;
        // Direcional de polegar: sozinho pode ser grande, em dois divide a largura.
        const singlePad = solo || vsBot;
        const joystickSize = singlePad
                ? Math.max(104, Math.min(132, boardSize * 0.4))
                : Math.max(88, Math.min(112, boardSize * 0.33));
        const runningIcon = solo ? '🐍' : vsBot ? '🤖' : undefined;
        const outcome = solo
                ? 'loss'
                : game.winner === 'DRAW'
                        ? 'draw'
                        : vsBot
                                ? game.winner === 0
                                        ? 'win'
                                        : 'loss'
                                : 'win';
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
                                <View className="flex-row items-center gap-2">
                                	<CobrinhaBorderChip walls={walls} onPress={openBorders} />
                                	<GameModeSelector gameId="cobrinha" mode={mode} onChange={handleModeChange} />
                                </View>
                                </View>

                                <View className="items-center mt-2">
                                        <Text className="text-slate-100 text-2xl font-extrabold mb-3">Cobrinha</Text>

                                        <View className="flex-row w-full gap-3">
                                                <ScoreBox label={playerName(0)} value={game.snakes[0].score} color={COBRINHA_COLORS[0]} />
                                                <ScoreBox label="Maçãs" value={apples} color={colors.textSecondary} />
                                                {solo ? (
                                                        <ScoreBox label="Recorde" value={best} color={colors.pastelPeach} />
                                                ) : (
                                                        <ScoreBox
                                                                label={playerName(1)}
                                                                value={game.snakes[1].score}
                                                                color={COBRINHA_COLORS[1]}
                                                        />
                                                )}
                                        </View>
                                </View>

                                <TurnBanner
                                        className="mt-3"
                                        color={banner.color}
                                        icon={over ? '★' : game.status === 'running' ? runningIcon : undefined}
                                        label={banner.label}
                                        hint={banner.hint}
                                        kicker={
                                                over
                                                        ? 'FIM DE PARTIDA'
                                                        : game.status === 'paused'
                                                                ? 'PAUSADO'
                                                                : game.status === 'idle'
                                                                        ? 'PRONTO'
                                                                        : `NÍVEL ${cobrinhaSpeedLevel(game)} · ${tickMs} MS`
                                        }
                                        muted={Boolean(over) || game.status === 'paused'}
                                />

                                {/* O miolo é `flex-1`: ele come a sobra da coluna e é quem dita o tamanho do tabuleiro.
                                    O `minHeight` evita espremer o tabuleiro quando a janela é muito baixa. */}
                                <View
                                        className="relative flex-1 w-full items-center justify-center"
                                        style={{ minHeight: MIN_BOARD_AREA }}
                                        onLayout={(event) => {
                                                const { width: areaWidth, height: areaHeight } = event.nativeEvent.layout;
                                                setBoardArea((current) =>
                                                        current && current.width === areaWidth && current.height === areaHeight
                                                                ? current
                                                                : { width: areaWidth, height: areaHeight },
                                                );
                                        }}
                                >
                                        {boardSize > 0 && (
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
                                        )}
                                </View>

                                <View className="flex-row items-end justify-center gap-5 mt-2">
                                        <Joystick
                                                size={joystickSize}
                                                testID="joystick-0"
                                                label={playerName(0)}
                                                color={COBRINHA_COLORS[0]}
                                                disabled={over}
                                                onDirection={(direction) => handleTurn(0, direction)}
                                        />
                                        {mode === 'versus' && (
                                                <Joystick
                                                        size={joystickSize}
                                                        testID="joystick-1"
                                                        label={playerName(1)}
                                                        color={COBRINHA_COLORS[1]}
                                                        disabled={over}
                                                        onDirection={(direction) => handleTurn(1, direction)}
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

                        <CobrinhaBordersModal
                                        visible={bordersOpen}
                                        selected={pickedWalls}
                                        onSelect={setPickedWalls}
                                        onConfirm={() => closeBorders(true)}
                                        onDismiss={() => closeBorders(false)}
                        />

                        <VictoryModal
                                        visible={over}
                                        outcome={outcome}
                                        accentColor={
                                                solo
                                                        ? COBRINHA_COLORS[0]
                                                        : game.winner === 'DRAW' || game.winner === null
                                                                ? undefined
                                                                : COBRINHA_COLORS[game.winner as CobrinhaSeat]
                                        }
                                        kicker={
                                                solo
                                                        ? newRecord
                                                                ? 'NOVO RECORDE'
                                                                : 'FIM DE JOGO'
                                                        : vsBot
                                                                ? undefined
                                                                : 'FIM DE PARTIDA'
                                        }
                                        title={
                                                solo
                                                        ? newRecord
                                                                ? 'Novo recorde!'
                                                                : `Você fez ${game.snakes[0].score} ponto${game.snakes[0].score === 1 ? '' : 's'}`
                                                        : game.winner === 'DRAW'
                                                                ? 'Empate'
                                                                : vsBot
                                                                        ? game.winner === 0
                                                                                ? 'Você venceu!'
                                                                                : 'O bot venceu'
                                                                        : `${playerName(game.winner as CobrinhaSeat)} venceu`
                                        }
                                        subtitle={
                                                solo
                                                        ? `${apples} maçã${apples === 1 ? '' : 's'} no modo solo${newRecord ? '' : ` · recorde ${best}`}`
                                                        : `Placar ${game.snakes[0].score} × ${game.snakes[1].score} em ${apples} maçã${apples === 1 ? '' : 's'}`
                                        }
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
