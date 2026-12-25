import { BackButton } from '@/components/BackButton';
import { BLOCOS_COLORS, BlocosBoard, BlocosPreview } from '@/components/BlocosBoard';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import {
	BlocosState,
	createBlocosState,
	gravityMs,
	hardDropBlocos,
	moveBlocos,
	rotateBlocos,
	softDropBlocos,
	startBlocos,
	stepBlocos,
	toggleBlocosPause,
} from '@/engines/blocos/blocosEngine';
import { useViewportSize } from '@/hooks/useViewportSize';
import { readRecords, recordSoloScore } from '@/storage/records';
import { colors } from '@/theme/colors';
import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

/** Um quadro do relógio: 50 ms é curto o bastante para a queda parecer contínua. */
const TICK_MS = 50;
const ACCENT = BLOCOS_COLORS.I;

export default function BlocosScreen() {
	const { width, height } = useViewportSize();
	const [game, setGame] = useState<BlocosState>(() => createBlocosState());
	const [best, setBest] = useState(0);
	const [newRecord, setNewRecord] = useState(false);

	const over = game.status === 'over';
	const running = game.status === 'running';

	useEffect(() => {
		// O tique também roda com o jogo parado enquanto o corte existe: é ele que
		// fecha a limpeza e devolve o tabuleiro caído.
		if (!running && !game.cleared) return;
		const timer = setInterval(() => setGame((state) => stepBlocos(state, TICK_MS)), TICK_MS);
		return () => clearInterval(timer);
	}, [running, game.cleared]);

	useEffect(() => {
		let alive = true;
		readRecords()
			.then((records) => {
				if (alive) setBest(records.blocos ?? 0);
			})
			.catch(() => {});
		return () => {
			alive = false;
		};
	}, []);

	useEffect(() => {
		if (!over) return;
		let alive = true;
		recordSoloScore('blocos', game.score)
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

	const act = useCallback((action: (state: BlocosState) => BlocosState) => {
		setGame(action);
	}, []);

	function startMatch() {
		setNewRecord(false);
		setGame(startBlocos(createBlocosState()));
	}

	function toggleRun() {
		setGame((state) =>
			state.status === 'running' || state.status === 'paused' ? toggleBlocosPause(state) : startBlocos(state)
		);
	}

	// Teclado no navegador: as mesmas ações dos botões, sem precisar de mouse.
	useEffect(() => {
		if (Platform.OS !== 'web' || typeof window === 'undefined') return;

		function handleKeyDown(event: KeyboardEvent) {
			const key = event.key;
			const handled = ['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' ', 'p', 'P', 'Enter'].includes(key);
			if (!handled) return;
			event.preventDefault();

			if (key === 'Enter') {
				setGame((state) =>
					state.status === 'running' || state.status === 'paused' ? state : startBlocos(state)
				);
				return;
			}
			if (key === 'p' || key === 'P') {
				setGame((state) => toggleBlocosPause(state));
				return;
			}
			if (key === 'ArrowLeft') setGame((state) => moveBlocos(state, -1));
			if (key === 'ArrowRight') setGame((state) => moveBlocos(state, 1));
			if (key === 'ArrowDown') setGame((state) => softDropBlocos(state));
			if (key === 'ArrowUp') setGame((state) => rotateBlocos(state));
			if (key === ' ') setGame((state) => hardDropBlocos(state));
		}

		window.addEventListener('keydown', handleKeyDown);
		return () => window.removeEventListener('keydown', handleKeyDown);
	}, []);

	const boardWidth = Math.max(150, Math.min(width - 64, (height * 0.52) / 2, 300));
	const banner = (() => {
		if (over) {
			return { label: 'Fim de jogo', color: colors.loss, hint: game.lastAction, kicker: 'FIM DE PARTIDA' };
		}
		if (game.status === 'paused') {
			return {
				label: 'Pausado',
				color: colors.pastelPeach,
				hint: 'Toque em Continuar para voltar ao poço.',
				kicker: 'PAUSADO',
			};
		}
		if (game.status === 'idle') {
			return {
				label: 'Pronto para começar',
				color: ACCENT,
				hint: 'Toque em Jogar: as peças caem sozinhas e você decide onde encaixar.',
				kicker: 'PRONTO',
			};
		}
		return {
			label: 'Você está jogando',
			color: ACCENT,
			hint: game.lastAction,
			kicker: `NÍVEL ${game.level} · ${gravityMs(game.level)} MS`,
		};
	})();

	const runLabel = over ? 'Reiniciar' : running ? 'Pausar' : game.status === 'paused' ? 'Continuar' : 'Jogar';
	const runAction = over || game.status === 'idle' ? startMatch : toggleRun;

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-6 justify-between">
				<View className="flex-row items-center justify-between">
					<BackButton />
					<Text className="text-slate-100 text-xl font-extrabold">Blocos</Text>
					<View className="items-center">
						<Text className="text-slate-400 font-extrabold text-[9px]">PRÓXIMA</Text>
						<BlocosPreview kind={game.next} size={40} />
					</View>
				</View>

				<View className="flex-row w-full gap-2 mt-2">
					<ScoreBox label="Pontos" value={game.score} color={ACCENT} testID="blocos-score" />
					<ScoreBox label="Linhas" value={game.lines} color={colors.textSecondary} testID="blocos-lines" />
					<ScoreBox label="Nível" value={game.level} color={colors.pastelLavender} testID="blocos-level" />
					<ScoreBox label="Recorde" value={best} color={colors.pastelPeach} testID="blocos-best" />
				</View>

				<TurnBanner
					className="mt-2"
					color={banner.color}
					icon={over ? '★' : running ? '🧱' : undefined}
					label={banner.label}
					hint={banner.hint}
					kicker={banner.kicker}
					muted={over || game.status === 'paused'}
				/>

				<View className="items-center mt-2">
					{/*
						 * Enquanto a linha está saindo, o motor segura o jogo e o tabuleiro
						 * desenha o quadro do encaixe: é lá que a linha ainda está.
						 */}
					<BlocosBoard
						state={game.cleared ? { ...game, board: game.cleared.board } : game}
						width={boardWidth}
						cutRows={game.cleared?.rows}
					/>
				</View>

				<View className="mt-3">
					<View className="flex-row gap-2">
						<ControlButton
							label="←"
							accessibilityLabel="Esquerda"
							onPress={() => act((state) => moveBlocos(state, -1))}
						/>
						<ControlButton label="⟳" accessibilityLabel="Girar" onPress={() => act((state) => rotateBlocos(state))} />
						<ControlButton
							label="→"
							accessibilityLabel="Direita"
							onPress={() => act((state) => moveBlocos(state, 1))}
						/>
						<ControlButton
							label="↓"
							accessibilityLabel="Descer"
							onPress={() => act((state) => softDropBlocos(state))}
						/>
					</View>

					<View className="flex-row gap-2 mt-2">
						<Pressable
							onPress={() => act((state) => hardDropBlocos(state))}
							accessibilityRole="button"
							accessibilityLabel="Cair"
							className="flex-1 bg-space-surface border border-space-border py-4 rounded-2xl items-center active:opacity-75"
						>
							<Text className="text-slate-100 font-extrabold text-base">Cair</Text>
						</Pressable>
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
							className="px-4 py-4 rounded-2xl border border-space-border items-center justify-center active:opacity-75"
						>
							<Text className="text-slate-300 font-extrabold text-base">Novo</Text>
						</Pressable>
					</View>
				</View>

				<VictoryModal
					visible={over && game.cleared === null}
					outcome="loss"
					accentColor={newRecord ? colors.pastelPeach : undefined}
					kicker={newRecord ? 'NOVO RECORDE' : 'FIM DE JOGO'}
					title={newRecord ? 'Novo recorde!' : `Você fez ${game.score} ponto${game.score === 1 ? '' : 's'}`}
					subtitle={`${game.lines} linha${game.lines === 1 ? '' : 's'} · nível ${game.level}${newRecord ? '' : ` · recorde ${best}`}`}
					detail={game.lastAction}
					onPrimary={startMatch}
				/>
			</View>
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

function ControlButton({
	label,
	accessibilityLabel,
	onPress,
}: {
	label: string;
	accessibilityLabel: string;
	onPress: () => void;
}) {
	return (
		<Pressable
			onPress={onPress}
			accessibilityRole="button"
			accessibilityLabel={accessibilityLabel}
			className="flex-1 bg-space-surface border border-space-border py-3 rounded-2xl items-center active:opacity-70"
		>
			<Text className="text-slate-100 font-black text-2xl">{label}</Text>
		</Pressable>
	);
}
