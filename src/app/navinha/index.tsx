import { BackButton } from '@/components/BackButton';
import { Hexagon } from '@/components/Hexagon';
import { NavinhaField } from '@/components/NavinhaField';
import { ScreenContainer } from '@/components/ScreenContainer';
import { VictoryModal } from '@/components/VictoryModal';
import {
	NavinhaState,
	createNavinhaState,
	currentSector,
	nextNavinhaSector,
	setNavinhaThrust,
	startNavinha,
	stepNavinha,
	toggleNavinhaPause,
} from '@/engines/navinha/navinhaEngine';
import { useViewportSize } from '@/hooks/useViewportSize';
import { readRecords, recordSoloScore } from '@/storage/records';
import { colors } from '@/theme/colors';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GestureResponderEvent, Platform, Pressable, Text, View } from 'react-native';

/** Quadro do jogo: 30 por segundo já é liso e gasta menos que o rAF no celular. */
const FRAME_MS = 33;
/** Cada toque segura o motor por este tempo, então toques rápidos mantêm a nave subindo. */
const MIN_THRUST_MS = 240;
const ACCENT = colors.pastelSky;

export default function NavinhaScreen() {
	const { width, height } = useViewportSize();
	const [game, setGame] = useState<NavinhaState>(() => createNavinhaState());
	const [best, setBest] = useState(0);
	const [newRecord, setNewRecord] = useState(false);

	const sector = currentSector(game);
	const over = game.status === 'over';
	const cleared = game.result === 'clear';
	const running = game.status === 'running';

	// A nave anda sozinha: cada quadro chama `stepNavinha` com o tempo real.
	useEffect(() => {
		if (!running) return;
		let last = Date.now();
		const timer = setInterval(() => {
			const now = Date.now();
			const dt = Math.min(0.05, (now - last) / 1000);
			last = now;
			setGame((state) => stepNavinha(state, dt));
		}, FRAME_MS);
		return () => clearInterval(timer);
	}, [running]);

	useEffect(() => {
		let alive = true;
		readRecords()
			.then((records) => {
				if (alive) setBest(records.navinha ?? 0);
			})
			.catch(() => {});
		return () => {
			alive = false;
		};
	}, []);

	useEffect(() => {
		if (!over) return;
		let alive = true;
		recordSoloScore('navinha', game.score)
			.then((result) => {
				if (!alive) return;
				setBest(result.best);
				setNewRecord(result.isNew);
			})
			.catch(() => {});
		return () => {
			alive = false;
		};
	}, [over, game.score]);

	const releaseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const thrustUntil = useRef(0);
	const pressing = useRef(false);

	const clearRelease = useCallback(() => {
		if (releaseTimer.current) {
			clearTimeout(releaseTimer.current);
			releaseTimer.current = null;
		}
	}, []);

	/** A tela inteira é o controle: o toque liga o motor em qualquer ponto. */
	const pressStart = useCallback(() => {
		clearRelease();
		thrustUntil.current = Date.now() + MIN_THRUST_MS;
		if (pressing.current) return;
		pressing.current = true;
		setGame((state) => setNavinhaThrust(state, true));
	}, [clearRelease]);

	/** Só desliga quando o último dedo sai: soltar um dedo não derruba a nave. */
	const pressEnd = useCallback(
		(event?: GestureResponderEvent) => {
			if ((event?.nativeEvent.touches?.length ?? 0) > 0) return;
			if (!pressing.current) return;
			pressing.current = false;
			clearRelease();
			const remaining = Math.max(0, thrustUntil.current - Date.now());
			releaseTimer.current = setTimeout(() => {
				releaseTimer.current = null;
				setGame((state) => setNavinhaThrust(state, false));
			}, remaining);
		},
		[clearRelease]
	);

	const releaseControls = useCallback(() => {
		clearRelease();
		pressing.current = false;
		thrustUntil.current = 0;
	}, [clearRelease]);

	const restart = useCallback(() => {
		releaseControls();
		setNewRecord(false);
		setGame(createNavinhaState());
	}, [releaseControls]);

	/** Setor limpo: a pontuação e as vidas seguem para o próximo. */
	const advanceSector = useCallback(() => {
		releaseControls();
		setNewRecord(false);
		setGame((state) => nextNavinhaSector(state));
	}, [releaseControls]);

	const toggleRun = useCallback(() => {
		releaseControls();
		setNewRecord(false);
		setGame((state) =>
			state.status === 'running' || state.status === 'paused'
				? toggleNavinhaPause(state)
				: startNavinha(createNavinhaState(state.sectorIndex))
		);
	}, [releaseControls]);

	// Teclado no navegador: espaço ou seta para cima seguram o motor.
	useEffect(() => {
		if (Platform.OS !== 'web' || typeof window === 'undefined') return;

		function isThrustKey(event: KeyboardEvent) {
			return event.code === 'Space' || event.key === ' ' || event.key === 'ArrowUp';
		}

		function handleKeyDown(event: KeyboardEvent) {
			if (!isThrustKey(event)) return;
			event.preventDefault();
			if (event.repeat) return;
			pressStart();
		}

		function handleKeyUp(event: KeyboardEvent) {
			if (!isThrustKey(event)) return;
			event.preventDefault();
			pressEnd();
		}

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
	}, [pressStart, pressEnd]);

	useEffect(() => clearRelease, [clearRelease]);

	const fieldWidth = Math.max(240, Math.min(width - 40, 420));
	const fieldHeight = Math.max(200, Math.min(height - 320, fieldWidth * 1.55));
	const primaryLabel = over
		? cleared
			? 'Próximo setor'
			: 'Jogar de novo'
		: running
			? 'Pausar'
			: game.status === 'paused'
				? 'Continuar'
				: 'Decolar';
	const primaryAction = over ? (cleared ? advanceSector : restart) : toggleRun;

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			{/* A tela inteira é o controle, como no Ovni: os botões continuam donos
			    dos próprios cliques porque o responder é negociado de dentro para fora. */}
			<View
				testID="navinha-tela"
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
					<Text className="text-slate-100 text-xl font-extrabold">Navinha</Text>
					{/* Setor: hexágono com os inimigos derrubados dentro e o nome embaixo. */}
					<View testID="navinha-setor" className="items-center" style={{ width: 68 }}>
						<Hexagon width={42} color={ACCENT} fillOpacity={0.16} strokeWidth={1.4}>
							<Text numberOfLines={1} className="text-pastel-sky text-[11px] font-black">
								{game.destroyed}/{sector.goal}
							</Text>
						</Hexagon>
						<Text numberOfLines={1} className="font-bold mt-1 text-[9px] text-pastel-sky">
							Setor {sector.id}
						</Text>
					</View>
				</View>

				<View className="flex-row w-full gap-2 mt-2">
					<ScoreBox label="Pontos" value={game.score} color={ACCENT} testID="navinha-score" />
					<ScoreBox label="Setor" value={sector.id} color={colors.pastelLavender} testID="navinha-sector" />
					<ScoreBox label="Vidas" value={game.lives} color={colors.pastelRose} testID="navinha-lives" />
					<ScoreBox label="Recorde" value={best} color={colors.pastelPeach} testID="navinha-best" />
				</View>

				<View className="flex-1 w-full items-center justify-center my-2">
					<NavinhaField state={game} width={fieldWidth} height={fieldHeight} />
				</View>

				<Text className="text-center text-slate-400 text-xs font-semibold mb-3" numberOfLines={2}>
					{game.status === 'idle'
						? 'Toque na tela para decolar: a nave atira sozinha na direção do bico.'
						: game.lastAction}
				</Text>

				<View className="flex-row gap-3">
					<Pressable
						onPress={primaryAction}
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
			</View>

			<VictoryModal
				visible={over}
				outcome={cleared ? 'win' : 'loss'}
				accentColor={newRecord ? colors.pastelPeach : undefined}
				kicker={cleared ? 'SETOR LIMPO' : newRecord ? 'NOVO RECORDE' : 'FIM DE JOGO'}
				title={
					cleared
						? `Setor ${sector.id} limpo!`
						: newRecord
							? 'Novo recorde!'
							: `Você fez ${game.score} ponto${game.score === 1 ? '' : 's'}`
				}
				subtitle={`${game.destroyed} de ${sector.goal} inimigos · ${game.lives} vida${game.lives === 1 ? '' : 's'}${
					newRecord ? '' : ` · recorde ${best}`
				}`}
				detail={game.lastAction}
				primaryLabel={cleared ? 'Próximo setor' : 'Jogar de novo'}
				onPrimary={cleared ? advanceSector : restart}
			/>
		</ScreenContainer>
	);
}

function ScoreBox({ label, value, color, testID }: { label: string; value: number; color: string; testID: string }) {
	return (
		<View className="flex-1 bg-space-surface border border-space-border rounded-2xl p-2 items-center">
			<Text className="text-slate-400 font-extrabold text-[9px]" numberOfLines={1}>
				{label.toUpperCase()}
			</Text>
			<Text testID={testID} className="text-lg font-black mt-0.5" style={{ color }}>
				{value}
			</Text>
		</View>
	);
}
