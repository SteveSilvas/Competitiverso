import { BackButton } from '@/components/BackButton';
import { GameModeSelector } from '@/components/GameModePicker';
import { MemoriaBoard } from '@/components/MemoriaBoard';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { GameMode } from '@/constants/gameModes';
import {
	MEMORIA_PAIR_OPTIONS,
	MemoriaMemory,
	MemoriaState,
	chooseMemoriaMove,
	createMemoriaState,
	flipCard,
	isMemoriaOver,
	memoriaWinner,
	rememberRevealed,
	resolveMemoria,
} from '@/engines/memoria/memoriaEngine';
import { resolveLocalMode, setPreferredMode, useGameModePreference } from '@/hooks/useGameModePreference';
import { useViewportSize } from '@/hooks/useViewportSize';
import { colors } from '@/theme/colors';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

/** Tempo com o par aberto na mesa antes de fechar (ou confirmar o acerto). */
const RESOLVE_DELAY = 850;
const BOT_THINK_DELAY = 700;
const BOT_SECOND_CARD_DELAY = 420;

const PLAYER_COLORS = [colors.pastelPeach, colors.pastelSky];

export default function MemoriaScreen() {
	const { width, height } = useViewportSize();
	const [pairs, setPairs] = useState<number>(10);
	const [game, setGame] = useState<MemoriaState>(() => createMemoriaState(10));
	const [rounds, setRounds] = useState({ first: 0, second: 0, draws: 0 });

	const { mode: modeParam } = useLocalSearchParams<{ mode?: string }>();
	const mode = resolveLocalMode('memoria', modeParam, useGameModePreference());
	const vsBot = mode !== 'versus';

	const memoryRef = useRef<MemoriaMemory>(new Map());
	const secondCardRef = useRef<number | null>(null);
	const countedRef = useRef(false);

	const over = isMemoriaOver(game);
	const winner = memoriaWinner(game);

	// O bot só sabe o que já viu: a memória cresce a cada carta revelada.
	useEffect(() => {
		rememberRevealed(memoryRef.current, game);
	}, [game]);

	// Par aberto: espera o tempo de leitura e fecha a jogada.
	useEffect(() => {
		if (!game.pending) return;
		const timer = setTimeout(() => setGame((state) => resolveMemoria(state)), RESOLVE_DELAY);
		return () => clearTimeout(timer);
	}, [game.pending, game.moves]);

	// Bot: escolhe as duas cartas e abre uma de cada vez, como uma pessoa faria.
	useEffect(() => {
		if (!vsBot || game.turn !== 1 || game.pending || over) return;

		if (game.open.length === 0) {
			const timer = setTimeout(() => {
				const move = chooseMemoriaMove(game, memoryRef.current);
				if (!move) return;
				secondCardRef.current = move[1];
				setGame((state) => flipCard(state, move[0]));
			}, BOT_THINK_DELAY);
			return () => clearTimeout(timer);
		}

		if (game.open.length === 1) {
			const timer = setTimeout(() => {
				const id = secondCardRef.current ?? chooseMemoriaMove(game, memoryRef.current)?.[1];
				secondCardRef.current = null;
				if (id === null || id === undefined) return;
				setGame((state) => flipCard(state, id));
			}, BOT_SECOND_CARD_DELAY);
			return () => clearTimeout(timer);
		}
	}, [game, vsBot, over]);

	// Fim de partida: soma a rodada no placar uma única vez.
	useEffect(() => {
		if (winner === null || countedRef.current) return;
		countedRef.current = true;
		setRounds((prev) => ({
			first: winner === 0 ? prev.first + 1 : prev.first,
			second: winner === 1 ? prev.second + 1 : prev.second,
			draws: winner === 'DRAW' ? prev.draws + 1 : prev.draws,
		}));
	}, [winner]);

	function startMatch(nextPairs = pairs) {
		memoryRef.current = new Map();
		secondCardRef.current = null;
		countedRef.current = false;
		setPairs(nextPairs);
		setGame(createMemoriaState(nextPairs));
	}

	function handleCardPress(id: number) {
		if (over) return;
		if (vsBot && game.turn === 1) return;
		setGame((state) => flipCard(state, id));
	}

	function handleModeChange(next: GameMode) {
		setPreferredMode(next);
		router.setParams({ mode: next });
		setRounds({ first: 0, second: 0, draws: 0 });
		startMatch();
	}

	const botPlaying = vsBot && game.turn === 1;
	const boardSize = Math.max(0, Math.min(width - 48, height * 0.46, 420));
	const playerName = (seat: 0 | 1) =>
		seat === 0 ? (vsBot ? 'Você' : 'Jogador 1') : vsBot ? 'Bot' : 'Jogador 2';

	const banner = (() => {
		if (over) {
			if (winner === 'DRAW') {
				return { label: 'Empate', color: colors.textSecondary, hint: 'Ninguém achou mais pares.' };
			}
			return {
				label: `${playerName(winner as 0 | 1)} venceu`,
				color: PLAYER_COLORS[winner as 0 | 1],
				hint: 'Toque em Jogar Novamente para outra partida.',
			};
		}
		if (botPlaying) {
			return { label: 'Bot pensando', color: colors.pastelSky, hint: 'Ele escolhe as cartas que memorizou.' };
		}
		return {
			label: vsBot ? 'Sua vez' : `${playerName(game.turn)} joga`,
			color: PLAYER_COLORS[game.turn],
			hint: game.open.length === 0 ? 'Abra duas cartas para procurar um par.' : 'Agora a segunda carta.',
		};
	})();

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-8 justify-between">
				<View className="flex-row items-center justify-between">
					<BackButton />
					<GameModeSelector gameId="memoria" mode={mode} onChange={handleModeChange} />
				</View>

				<View className="items-center mt-2">
					<Text className="text-slate-100 text-2xl font-extrabold mb-3">Jogo da Memória</Text>

					<View className="flex-row w-full gap-3">
						<ScoreBox label={playerName(0)} value={game.score[0]} color={colors.pastelPeach} />
						<ScoreBox label="Jogadas" value={game.moves} color={colors.textSecondary} />
						<ScoreBox label={playerName(1)} value={game.score[1]} color={colors.pastelSky} />
					</View>

					<View className="flex-row items-center gap-2 mt-3">
						{MEMORIA_PAIR_OPTIONS.map((option) => (
							<Pressable
								key={option}
								onPress={() => startMatch(option)}
								accessibilityRole="button"
								accessibilityState={{ selected: option === pairs }}
								className={`px-3 py-1.5 rounded-full border ${
									option === pairs
										? 'bg-pastel-lavender/20 border-pastel-lavender'
										: 'bg-space-surface border-space-border'
								} active:opacity-75`}
							>
								<Text
									className={`text-[11px] font-extrabold ${
										option === pairs ? 'text-pastel-lavender' : 'text-slate-400'
									}`}
								>
									{option} pares
								</Text>
							</Pressable>
						))}
					</View>
				</View>

				<TurnBanner
					className="mt-3"
					color={banner.color}
					icon={over ? '★' : botPlaying ? '🤖' : String(game.turn + 1)}
					label={banner.label}
					hint={banner.hint}
					meta={`${rounds.first} × ${rounds.second}`}
					kicker={over ? 'PARTIDA ENCERRADA' : undefined}
					muted={Boolean(over) || botPlaying}
				/>

				{/* `self-center`: o tabuleiro tem largura própria e, sem isso, fica colado à esquerda da coluna. */}
				<View className="self-center">
					<MemoriaBoard
						cards={game.cards}
						open={game.open}
						lastPair={game.lastPair}
						interactive={!over && !botPlaying && !game.pending}
						size={boardSize}
						onCardPress={handleCardPress}
					/>
				</View>

				<Pressable
					onPress={() => startMatch()}
					className="w-full bg-pastel-lavender py-4 rounded-2xl items-center active:opacity-85"
				>
					<Text className="text-space-deep font-extrabold text-base">
						{over ? 'Jogar Novamente' : 'Embaralhar de novo'}
					</Text>
				</Pressable>

				<VictoryModal
					visible={over}
					outcome={winner === 'DRAW' ? 'draw' : vsBot ? (winner === 0 ? 'win' : 'loss') : 'win'}
					accentColor={winner === 'DRAW' || winner === null ? undefined : PLAYER_COLORS[winner]}
					kicker={vsBot ? undefined : 'FIM DE PARTIDA'}
					title={
						winner === 'DRAW'
							? 'Empate'
							: vsBot
								? winner === 0
									? 'Você venceu!'
									: 'O bot venceu'
								: `${playerName(winner as 0 | 1)} venceu`
					}
					subtitle={`Pares ${game.score[0]} × ${game.score[1]} em ${game.moves} jogadas`}
					detail={`Rodadas: ${rounds.first} × ${rounds.second} · ${rounds.draws} empate(s)`}
					onPrimary={() => startMatch()}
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
