import { OVNI_X, OvniState, currentPhase } from '@/engines/ovni/ovniEngine';
import { colors } from '@/theme/colors';
import { Image } from 'expo-image';
import { Platform, StyleProp, Text, View, ViewStyle } from 'react-native';

/**
 * Fundo de cada fase. A arte da fase 1 é a Lua vista de perto: crateras no chão
 * e a Terra ao fundo. Fases novas entram aqui na mesma ordem de `OVNI_PHASES`.
 */
const PHASE_ART = [require('../../assets/images/fases/lua-1.png')];
const SAUCER_ART = require('../../assets/images/ovni/disco.png');

/**
 * `userSelect` é do CSS do navegador: o tipo do `ViewStyle` do RN não conhece a
 * propriedade, então ela entra por cast e só no web.
 */
const NO_SELECT = (Platform.OS === 'web' ? { userSelect: 'none' } : {}) as unknown as ViewStyle;

const ROCK = '#46433C';
const ROCK_EDGE = '#6E6A5D';
const ROCK_DEEP = '#26241F';

interface Props {
        state: OvniState;
        /** Largura do campo em pixels. */
        width: number;
        /** Altura do campo em pixels. */
        height: number;
}

/** Campo de jogo: Lua ao fundo, crateras vindo da direita e o disco no meio. */
export function OvniField({ state, width, height }: Props) {
        const phase = currentPhase(state);
        const art = PHASE_ART[state.phaseIndex] ?? PHASE_ART[0];

        // Faixa onde o disco voa: o resto é céu em cima e solo lunar embaixo.
        const bandTop = height * 0.04;
        const bandHeight = height * 0.7;
        const toY = (value: number) => bandTop + value * bandHeight;

        const saucerWidth = Math.max(40, width * 0.18);
        const saucerHeight = saucerWidth * (200 / 360);
        const tilt = Math.max(-16, Math.min(16, state.vy * 34));
        const thrusting = state.thrust && state.status === 'running';

        return (
                <View
                        testID="ovni-field"
                        style={[{ width, height }, NO_SELECT]}
                        className="bg-space-deep border border-space-border rounded-3xl overflow-hidden"
                >
                        {/* As artes não recebem toque: no navegador o arrasto virava
                            seleção de imagem e abria o menu dela. */}
                        <Image
                                source={art}
                                style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
                                contentFit="cover"
                                transition={0}
                                pointerEvents="none"
                                draggable={false}
                        />

                        {state.obstacles.map((obstacle) => {
                                const left = (obstacle.x - obstacle.width / 2) * width;
                                const pillarWidth = obstacle.width * width;
                                const gapTop = Math.max(0, toY(obstacle.gapCenter - obstacle.gapSize / 2));
                                const gapBottom = Math.min(height, toY(obstacle.gapCenter + obstacle.gapSize / 2));

                                return (
                                        <View
                                                key={obstacle.id}
                                                style={{ position: 'absolute', left, top: 0, width: pillarWidth, height }}
                                                pointerEvents="none"
                                        >
                                                <Pillar
                                                        width={pillarWidth}
                                                        cap="bottom"
                                                        style={{
                                                                left: 0,
                                                                top: 0,
                                                                width: pillarWidth,
                                                                height: gapTop,
                                                                borderBottomLeftRadius: 12,
                                                                borderBottomRightRadius: 12,
                                                        }}
                                                />
                                                <Pillar
                                                        width={pillarWidth}
                                                        cap="top"
                                                        style={{
                                                                left: 0,
                                                                top: gapBottom,
                                                                width: pillarWidth,
                                                                height: Math.max(0, height - gapBottom),
                                                                borderTopLeftRadius: 12,
                                                                borderTopRightRadius: 12,
                                                        }}
                                                />
                                        </View>
                                );
                        })}

                        {thrusting ? (
                                <View
                                        style={{
                                                position: 'absolute',
                                                left: OVNI_X * width - saucerWidth * 0.16,
                                                top: toY(state.y) + saucerHeight * 0.34,
                                                width: saucerWidth * 0.32,
                                                height: saucerHeight * 0.5,
                                                borderRadius: 999,
                                                backgroundColor: colors.pastelMint,
                                                opacity: 0.3,
                                        }}
                                />
                        ) : null}

                        <Image
                                testID="ovni-disco"
                                source={SAUCER_ART}
                                style={{
                                        position: 'absolute',
                                        width: saucerWidth,
                                        height: saucerHeight,
                                        left: OVNI_X * width - saucerWidth / 2,
                                        top: toY(state.y) - saucerHeight / 2,
                                        transform: [{ rotate: `${tilt}deg` }],
                                }}
                                contentFit="contain"
                                transition={0}
                                pointerEvents="none"
                                draggable={false}
                        />

                        <View className="absolute left-0 right-0 top-0 px-3 py-2 flex-row items-center justify-between">
                                <View className="bg-space-deep/70 rounded-lg px-2 py-1">
                                        <Text className="text-slate-300 text-[9px] font-black tracking-widest">
                                                FASE {phase.id} · {phase.name.toUpperCase()}
                                        </Text>
                                </View>
                                <View className="bg-space-deep/70 rounded-lg px-2 py-1">
                                        <Text className="text-slate-300 text-[9px] font-black tracking-widest">
                                                {state.passed}/{phase.goal}
                                        </Text>
                                </View>
                        </View>
                </View>
        );
}

interface PillarProps {
        /** Largura da cratera em pixels: as pedras incrustadas acompanham. */
        width: number;
        /** Lado do pilar que fica de frente para a abertura. */
        cap: 'top' | 'bottom';
        style: StyleProp<ViewStyle>;
}

/** Coluna de pedra da cratera: corpo chapado, aro claro e pedras incrustadas. */
function Pillar({ width, cap, style }: PillarProps) {
        const capHeight = Math.max(6, width * 0.16);

        const face = (
                <View style={{ flex: 1, backgroundColor: ROCK, overflow: 'hidden' }}>
                        <View
                                style={{
                                        position: 'absolute',
                                        left: width * 0.16,
                                        top: '24%',
                                        width: width * 0.32,
                                        height: width * 0.26,
                                        borderRadius: 999,
                                        backgroundColor: ROCK_DEEP,
                                        opacity: 0.55,
                                }}
                        />
                        <View
                                style={{
                                        position: 'absolute',
                                        left: width * 0.54,
                                        top: '58%',
                                        width: width * 0.22,
                                        height: width * 0.18,
                                        borderRadius: 999,
                                        backgroundColor: ROCK_EDGE,
                                        opacity: 0.3,
                                }}
                        />
                        <View
                                style={{
                                        position: 'absolute',
                                        right: 0,
                                        top: 0,
                                        bottom: 0,
                                        width: width * 0.26,
                                        backgroundColor: ROCK_DEEP,
                                        opacity: 0.28,
                                }}
                        />
                        <View
                                style={{
                                        position: 'absolute',
                                        left: 0,
                                        top: 0,
                                        bottom: 0,
                                        width: width * 0.1,
                                        backgroundColor: ROCK_EDGE,
                                        opacity: 0.16,
                                }}
                        />
                </View>
        );

        const rim = <View style={{ height: capHeight, backgroundColor: ROCK_EDGE }} />;

        return (
                <View style={[{ position: 'absolute', overflow: 'hidden' }, style]}>
                        {cap === 'bottom' ? (
                                <>
                                        {face}
                                        {rim}
                                </>
                        ) : (
                                <>
                                        {rim}
                                        {face}
                                </>
                        )}
                </View>
        );
}
