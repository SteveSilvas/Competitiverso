import { BackButton } from '@/components/BackButton';
import { CAIXAS_EXPLOSION_MS, CAIXAS_FALLING_COLOR, CaixasField, caixasFieldMetrics } from '@/components/CaixasField';
import { Joystick, JoystickDirection } from '@/components/Joystick';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import {
	CAIXAS_COLS,
	CAIXAS_ROWS,
	CaixasExplosion,
	CaixasState,
	climbBuilder,
	createCaixasState,
	fallMs,
	moveBuilder,
	moveBuilderTo,
	softDropCaixas,
	startCaixas,
	stepCaixas,
	pushBox,
	toggleCaixasPause,
} from '@/engines/caixas/caixasEngine';
import { useViewportSize } from '@/hooks/useViewportSize';
import { readRecords, recordSoloScore } from '@/storage/records';
import { colors } from '@/theme/colors';
import { useEffect, useRef, useState } from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { GestureResponderEvent, Platform, Pressable, Text, View } from 'react-native';

/** Um quadro do relógio: 50 ms é curto o bastante para a queda parecer contínua. */
const TICK_MS = 50;
/** Ritmo do passo do construtor quando o alvo vem do toque na tela. */
const WALK_MS = 90;
/** Ritmo da queda acelerada: segurar a seta para baixo desce uma casa por tique. */
const SOFT_DROP_MS = 70;
const ACCENT = CAIXAS_FALLING_COLOR;

export default function CaixasScreen() {
	const { width, height } = useViewportSize();
	const [game, setGame] = useState<CaixasState>(() => createCaixasState());
	const [best, setBest] = useState(0);
	const [newRecord, setNewRecord] = useState(false);
	/** Explosão que já rodou na tela: o resultado só aparece depois dela. */
	const [explosionDone, setExplosionDone] = useState<CaixasExplosion | null>(null);

	/** Coluna pedida no toque; o construtor anda um passo por vez até chegar. */
	const targetCol = useRef<number | null>(null);
	/** Seta para baixo pressionada: a caixa desce uma casa por tique. */
	const [dropping, setDropping] = useState(false);

	const over = game.status === 'over';
	const resultVisible = over && game.cleared === null && (!game.explosion || explosionDone === game.explosion);
	const running = game.status === 'running';
	/** Altura que sobra para o poço, medida no layout: o cabeçalho e o direcional mudam com a fonte. */
	const [fieldSpace, setFieldSpace] = useState(0);
	const fieldWidth = Math.max(96, Math.min(width - 56, (fieldSpace || height * 0.45) / (CAIXAS_ROWS / CAIXAS_COLS), 300));
	/** Direcional de polegar: o mesmo da cobrinha, encolhido em tela baixa para o poço caber. */
	const joystickSize = Math.max(96, Math.min(124, width * 0.34, height * 0.16));

	useEffect(() => {
		// O tique também roda com a obra parada enquanto o corte existe: é ele que
		// fecha a limpeza e devolve o poço caído.
		if (!running && !game.cleared) return;
		const timer = setInterval(() => setGame((state) => stepCaixas(state, TICK_MS)), TICK_MS);
		return () => clearInterval(timer);
	}, [running, game.cleared]);

	useEffect(() => {
		if (!running) return;
		const timer = setInterval(() => {
			const target = targetCol.current;
			if (target === null) return;
			setGame((state) => moveBuilderTo(state, target));
		}, WALK_MS);
		return () => clearInterval(timer);
	}, [running]);

	// Segurar a seta repete o passo: a caixa desce no ritmo do botão, sem esperar
	// o relógio da gravidade.
	useEffect(() => {
		if (!running || !dropping) return;
		const timer = setInterval(() => setGame((state) => softDropCaixas(state)), SOFT_DROP_MS);
		return () => clearInterval(timer);
	}, [running, dropping]);

	useEffect(() => {
		let alive = true;
		readRecords()
			.then((records) => {
				if (alive) setBest(records.caixas ?? 0);
			})
			.catch(() => {});
		return () => {
			alive = false;
		};
	}, []);

	useEffect(() => {
		if (!game.explosion) return;
		const timer = setTimeout(() => setExplosionDone(game.explosion), CAIXAS_EXPLOSION_MS);
		return () => clearTimeout(timer);
	}, [game.explosion]);

	useEffect(() => {
		if (!over) return;
		let alive = true;
		recordSoloScore('caixas', game.score)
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

	function startMatch() {
		targetCol.current = null;
		// Partida nova nunca começa com a seta ainda apertada.
		setDropping(false);
		setNewRecord(false);
		setGame(startCaixas(createCaixasState()));
	}

	function toggleRun() {
		targetCol.current = null;
		setDropping(false);
		setGame((state) =>
			state.status === 'running' || state.status === 'paused' ? toggleCaixasPause(state) : startCaixas(state)
		);
	}

	/** Botões de passo: cancelam o toque pendente para o construtor não voltar. */
	function pressStep(dx: number) {
		targetCol.current = null;
		setGame((state) => moveBuilder(state, dx));
	}

	function pressClimb() {
		targetCol.current = null;
		setGame((state) => climbBuilder(state));
	}

	/** Joystick: esquerda/direita andam uma casa, cima sobe. Descer tem botão próprio. */
	function handleDirection(direction: JoystickDirection) {
		if (direction === 'left') pressStep(-1);
		else if (direction === 'right') pressStep(1);
		else if (direction === 'up') pressClimb();
	}

	/** Empurrão: a caixa da frente desliza uma coluna e ele avança junto. */
	function pressPush() {
		targetCol.current = null;
		setGame((state) => pushBox(state));
	}

	/** Um toque na seta para baixo desce a caixa uma casa; segurar repete no efeito. */
	function pressSoftDrop() {
		targetCol.current = null;
		setGame((state) => softDropCaixas(state));
	}

	/**
	 * Toque em qualquer ponto da área do jogo: o construtor vai para essa
	 * coluna. A coluna sai do `pageX` do toque contra a posição do campo na
	 * janela (o cartão fica centralizado) — `locationX` muda conforme o
	 * elemento tocado (célula, chão, cartão) e não serve para achar a coluna.
	 */
	function handlePress(event: GestureResponderEvent) {
		if (!running) {
			if (game.status === 'idle') startMatch();
			return;
		}

		const pageX = event.nativeEvent.pageX;
		if (typeof pageX !== 'number') return;

		const metrics = caixasFieldMetrics(fieldWidth);
		const gridLeft = (width - metrics.cardWidth) / 2 + metrics.padding;
		const col = Math.floor((pageX - gridLeft) / metrics.cell);
		targetCol.current = Math.max(0, Math.min(CAIXAS_COLS - 1, col));
	}

	// Teclado no navegador: setas andam, espaço empurra, P pausa e Enter começa.
	useEffect(() => {
		if (Platform.OS !== 'web' || typeof window === 'undefined') return;

		function handleKeyDown(event: KeyboardEvent) {
			const key = event.key;
			if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'p', 'P', 'Enter'].includes(key)) return;
			event.preventDefault();

			if (key === 'Enter') {
				setGame((state) => (state.status === 'running' || state.status === 'paused' ? state : startCaixas(state)));
				return;
			}
			if (key === 'p' || key === 'P') {
				setGame((state) => toggleCaixasPause(state));
				return;
			}
			if (key === ' ') {
				targetCol.current = null;
				setGame((state) => pushBox(state));
				return;
			}

			targetCol.current = null;
			if (key === 'ArrowUp') {
				setGame((state) => climbBuilder(state));
				return;
			}
			if (key === 'ArrowDown') {
				setGame((state) => softDropCaixas(state));
				return;
			}
			setGame((state) => moveBuilder(state, key === 'ArrowLeft' ? -1 : 1));
		}

		window.addEventListener('keydown', handleKeyDown);
		return () => window.removeEventListener('keydown', handleKeyDown);
	}, []);

	const banner = (() => {
		if (over) {
			return {
				label: game.explosion ? 'A caixa explodiu' : 'Fim de obra',
				color: colors.loss,
				hint: game.lastAction,
				kicker: game.explosion ? 'BOOM' : 'FIM DE JOGO',
			};
		}
		if (game.status === 'paused') {
			return {
				label: 'Pausado',
				color: colors.pastelPeach,
				hint: 'Toque em Continuar para voltar ao canteiro.',
				kicker: 'PAUSADO',
			};
		}
		if (game.status === 'idle') {
			return {
				label: 'Pronto para começar',
				color: ACCENT,
				hint: 'Jogar solta a primeira caixa: ande, suba e empurre as caixas da frente.',
				kicker: 'PRONTO',
			};
		}
		return {
			label: 'Você está jogando',
			color: ACCENT,
			hint: game.lastAction,
			kicker: `NÍVEL ${game.level} · ${fallMs(game.level)} MS`,
		};
	})();

	const runLabel = over ? 'Reiniciar' : running ? 'Pausar' : game.status === 'paused' ? 'Continuar' : 'Jogar';
	const runAction = over || game.status === 'idle' ? startMatch : toggleRun;

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-6 justify-between">
				<View className="flex-row items-center justify-between">
					<BackButton />
					<Text className="text-slate-100 text-xl font-extrabold">Caixas</Text>
					<View className="items-center w-16">
						<Text className="text-slate-400 font-extrabold text-[9px]">COLUNA</Text>
						<Text testID="caixas-column" className="text-lg font-black mt-0.5" style={{ color: ACCENT }}>
							{game.builder.col + 1}
						</Text>
					</View>
				</View>

				<View className="flex-row w-full gap-2 mt-2">
					<ScoreBox label="Pontos" value={game.score} color={ACCENT} testID="caixas-score" />
					<ScoreBox label="Linhas" value={game.lines} color={colors.textSecondary} testID="caixas-lines" />
					<ScoreBox label="Nível" value={game.level} color={colors.pastelLavender} testID="caixas-level" />
					<ScoreBox label="Recorde" value={best} color={colors.pastelPeach} testID="caixas-best" />
				</View>

				<TurnBanner
					className="mt-2"
					color={banner.color}
					icon={over ? '★' : undefined}
					label={banner.label}
					hint={banner.hint}
					kicker={banner.kicker}
					muted={over || game.status === 'paused'}
				/>

				{/* A área toda responde ao toque: o construtor anda até a coluna tocada. */}
				<Pressable
					testID="caixas-tap-area"
					onPress={handlePress}
					onLayout={(event) => setFieldSpace(Math.round(event.nativeEvent.layout.height))}
					className="flex-1 w-full items-center justify-center mt-2"
				>
					<View>
						{/*
							 * Enquanto a linha está saindo, o motor segura a obra e o poço
							 * desenha o quadro do encaixe: é lá que a linha ainda está.
							 */}
						<CaixasField
							state={
								game.cleared
									? { ...game, board: game.cleared.board, builder: game.cleared.builder, box: null, pushed: null }
									: game
							}
							width={fieldWidth}
							cutRows={game.cleared?.rows}
						/>
					</View>
				</Pressable>

				<View className="mt-3 gap-2">
					<View className="flex-row items-center gap-3">
						{/* Seta para baixo: um toque desce a caixa na hora; segurar repete o passo. */}
						<Pressable
							testID="caixas-soft-drop"
							onPress={pressSoftDrop}
							onPressIn={() => setDropping(true)}
							onPressOut={() => setDropping(false)}
							disabled={!running}
							accessibilityRole="button"
							accessibilityLabel="Descer"
							className={`w-14 items-center justify-center gap-0.5 rounded-2xl border border-space-border bg-space-surface active:opacity-75 ${running ? '' : 'opacity-40'}`}
							style={{ height: Math.round(joystickSize * 0.62) }}
						>
							<MaterialCommunityIcons name="arrow-down-bold" size={24} color={ACCENT} />
							<Text className="text-slate-300 font-extrabold text-[9px]">Descer</Text>
						</Pressable>
						<Joystick
							size={joystickSize}
							testID="caixas-joystick"
							label="Construtor"
							color={ACCENT}
							directions={['left', 'up', 'right']}
							disabled={!running}
							onDirection={handleDirection}
						/>
						<Pressable
								onPress={pressPush}
								accessibilityRole="button"
								accessibilityLabel="Empurrar"
							className="flex-1 bg-space-surface border border-space-border py-5 rounded-2xl items-center justify-center active:opacity-75"
						>
							<Text className="text-slate-100 font-extrabold text-base">Empurrar</Text>
						</Pressable>
					</View>
					<View className="flex-row gap-2">
						<Pressable
							onPress={runAction}
							accessibilityRole="button"
							className="flex-1 bg-pastel-mint py-3.5 rounded-2xl items-center justify-center active:opacity-85"
						>
							<Text className="text-space-deep font-extrabold text-base">{runLabel}</Text>
						</Pressable>
						<Pressable
							onPress={startMatch}
							accessibilityRole="button"
							className="px-6 py-3.5 rounded-2xl border border-space-border items-center justify-center active:opacity-75"
						>
							<Text className="text-slate-300 font-extrabold text-base">Novo</Text>
						</Pressable>
					</View>
				</View>

				<VictoryModal
					visible={resultVisible}
					outcome="loss"
					accentColor={newRecord ? colors.pastelPeach : undefined}
					kicker={game.explosion ? 'BOOM' : newRecord ? 'NOVO RECORDE' : 'FIM DE JOGO'}
					title={
						game.explosion
							? 'A caixa explodiu!'
							: newRecord
								? 'Novo recorde!'
								: `Você fez ${game.score} ponto${game.score === 1 ? '' : 's'}`
					}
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
