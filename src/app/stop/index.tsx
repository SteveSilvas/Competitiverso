import { BackButton } from '@/components/BackButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { VictoryModal } from '@/components/VictoryModal';
import {
	STOP_ROUNDS,
	STOP_TURN_MS,
	StopState,
	beginStopTurn,
	createStopState,
	isStopAnswerValid,
	nextStopRound,
	pressStop,
	setStopAnswer,
	startStopMatch,
	stopRanking,
	stopWinner,
	tickStop,
} from '@/engines/stop/stopEngine';
import { resolveLocalMode, useGameModePreference } from '@/hooks/useGameModePreference';
import { readRecords, recordSoloScore } from '@/storage/records';
import { colors } from '@/theme/colors';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

const TICK_MS = 200;
const ACCENT = colors.pastelMint;
const PLAYER_COLORS = [colors.pastelPeach, colors.pastelSky, colors.pastelRose, colors.pastelLavender];

export default function StopScreen() {
	const { mode: modeParam } = useLocalSearchParams<{ mode?: string }>();
	const mode = resolveLocalMode('stop', modeParam, useGameModePreference());
	const [playerCount, setPlayerCount] = useState(mode === 'versus' ? 2 : 1);
	const [game, setGame] = useState<StopState>(() => createStopState(mode === 'versus' ? 2 : 1));
	const [best, setBest] = useState(0);
	const [newRecord, setNewRecord] = useState(false);

	const solo = game.players.length === 1;
	const over = game.status === 'over';

	useEffect(() => {
		if (game.status !== 'playing') return;
		const timer = setInterval(() => setGame((state) => tickStop(state, TICK_MS)), TICK_MS);
		return () => clearInterval(timer);
	}, [game.status]);

	useEffect(() => {
		let alive = true;
		readRecords()
			.then((records) => {
				if (alive) setBest(records.stop ?? 0);
			})
			.catch(() => {});
		return () => {
			alive = false;
		};
	}, []);

	const soloTotal = game.players[0]?.total ?? 0;
	useEffect(() => {
		if (!over || !solo) return;
		let alive = true;
		recordSoloScore('stop', soloTotal)
			.then((result) => {
				if (!alive) return;
				setBest(result.best);
				setNewRecord(result.isNew);
			})
			.catch(() => {});
		return () => {
			alive = false;
		};
	}, [over, solo, soloTotal]);

	function startMatch() {
		setNewRecord(false);
		setGame(startStopMatch(createStopState(playerCount)));
	}

	const current = game.players[game.turn];
	const ranking = stopRanking(game);
	const winner = stopWinner(game);
	const seconds = Math.ceil(game.remainingMs / 1000);
	const progress = Math.max(0, Math.min(100, (game.remainingMs / STOP_TURN_MS) * 100));

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-6">
				<View className="flex-row items-center justify-between">
					<BackButton />
					<Text className="text-slate-100 text-xl font-extrabold">Stop</Text>
					<Text className="text-slate-400 font-extrabold text-[10px]">
						{game.round > 0 ? `RODADA ${game.round}/${STOP_ROUNDS}` : `${playerCount} JOGADOR${playerCount === 1 ? '' : 'ES'}`}
					</Text>
				</View>

				{game.status === 'idle' && (
					<ScrollView className="mt-4" contentContainerStyle={{ paddingBottom: 24 }}>
						<View className="bg-space-surface border border-space-border rounded-3xl p-4">
							<Text className="text-slate-100 font-extrabold text-base">Uma letra, cinco categorias</Text>
							<Text className="text-slate-400 text-sm mt-2 leading-5">
								Sorteamos uma letra e cinco categorias. Cada jogador preenche uma palavra por categoria
								antes do tempo acabar, aperta STOP e passa o aparelho para o próximo.
							</Text>
							<Text className="text-slate-400 text-sm mt-2 leading-5">
								Resposta que só você deu vale 10 pontos; repetida entre jogadores vale 5. Quem não começa
								com a letra da rodada não pontua.
							</Text>
							<Text className="text-slate-500 text-xs mt-2">
								{STOP_ROUNDS} rodadas de {STOP_TURN_MS / 1000} segundos por jogador.
							</Text>
						</View>

						<Text className="text-slate-400 font-extrabold text-[10px] mt-5 mb-2">QUANTOS VÃO JOGAR</Text>
						<View className="flex-row gap-2">
							{[1, 2, 3, 4].map((count) => {
								const active = playerCount === count;
								return (
									<Pressable
										key={count}
										onPress={() => setPlayerCount(count)}
										accessibilityRole="button"
										accessibilityLabel={count === 1 ? 'Jogar sozinho' : `${count} jogadores`}
										className={`flex-1 py-4 rounded-2xl items-center border ${
											active ? 'bg-pastel-mint/15 border-pastel-mint/60' : 'bg-space-surface border-space-border'
										}`}
									>
										<Text className={`font-black text-lg ${active ? 'text-pastel-mint' : 'text-slate-300'}`}>
											{count}
										</Text>
										<Text className="text-slate-500 text-[9px] font-bold mt-0.5">
											{count === 1 ? 'SOZINHO' : 'PESSOAS'}
										</Text>
									</Pressable>
								);
							})}
						</View>

						<Pressable
							onPress={startMatch}
							accessibilityRole="button"
							className="bg-pastel-mint py-4 rounded-2xl items-center mt-5 active:opacity-85"
						>
							<Text className="text-space-deep font-extrabold text-base">Começar</Text>
						</Pressable>
					</ScrollView>
				)}

				{(game.status === 'playing' || game.status === 'handoff') && (
					<View className="flex-1">
						<View className="flex-row items-center gap-3 mt-3">
							<View
								testID="stop-letter"
								className="w-20 h-20 rounded-2xl bg-space-surface border border-pastel-mint/40 items-center justify-center"
							>
								<Text className="text-pastel-mint font-black text-4xl">{game.letter}</Text>
							</View>
							<View className="flex-1">
								<Text className="text-slate-300 font-extrabold text-sm" numberOfLines={1}>
									{current.name}
								</Text>
								<Text className="text-slate-500 text-[11px] mt-0.5" numberOfLines={2}>
									{game.lastAction}
								</Text>
								<View className="h-2 bg-space-surface rounded-full overflow-hidden mt-2">
									<View
										style={{ width: `${progress}%`, backgroundColor: seconds <= 10 ? colors.pastelRose : ACCENT }}
										className="h-full"
									/>
								</View>
							</View>
							<Text testID="stop-timer" className={`font-black text-lg ${seconds <= 10 ? 'text-pastel-rose' : 'text-slate-300'}`}>
								{seconds}s
							</Text>
						</View>

						{game.status === 'handoff' ? (
							<View className="flex-1 items-center justify-center">
								<Text className="text-slate-500 text-xs font-extrabold">APARELHO NA MÃO DE</Text>
								<Text className="text-slate-100 font-black text-2xl mt-2">{current.name}</Text>
								<Text className="text-slate-400 text-sm text-center mt-2 px-6">
									As respostas do jogador anterior ficam escondidas até a conferência.
								</Text>
								<Pressable
									onPress={() => setGame((state) => beginStopTurn(state))}
									accessibilityRole="button"
									className="bg-pastel-mint py-4 px-8 rounded-2xl mt-6 active:opacity-85"
								>
									<Text className="text-space-deep font-extrabold text-base">Sou {current.name}</Text>
								</Pressable>
							</View>
						) : (
							<ScrollView className="flex-1 mt-3" contentContainerStyle={{ paddingBottom: 12 }}>
								{game.categories.map((category, index) => {
									const value = current.answers[category] ?? '';
									const valid = isStopAnswerValid(value, game.letter);
									return (
										<View key={category} className="mb-2">
											<Text className="text-slate-500 text-[9px] font-extrabold mb-1">
												{category.toUpperCase()}
											</Text>
											<TextInput
												testID={`stop-answer-${index}`}
												value={value}
												onChangeText={(text) => setGame((state) => setStopAnswer(state, category, text))}
												placeholder={`${game.letter}...`}
												placeholderTextColor="#475569"
												autoCapitalize="words"
												autoCorrect={false}
												maxLength={24}
												className={`bg-space-surface border rounded-xl px-3 py-2.5 text-slate-100 font-semibold ${
													value.length === 0
														? 'border-space-border'
														: valid
															? 'border-pastel-mint/60'
															: 'border-pastel-rose/50'
												}`}
											/>
										</View>
									);
								})}

								<View className="bg-space-surface border border-space-border rounded-2xl p-3 mt-1">
									<Text className="text-slate-500 text-[10px] font-extrabold">COMO PONTUA</Text>
									<Text className="text-slate-400 text-[11px] mt-1 leading-4">
										Única resposta vale 10; a mesma palavra dada por outra pessoa vale 5. Precisa começar
										com a letra {game.letter}.
									</Text>
								</View>
							</ScrollView>
						)}

						{game.status === 'playing' && (
							<Pressable
								onPress={() => setGame((state) => pressStop(state))}
								accessibilityRole="button"
								className="bg-pastel-mint py-4 rounded-2xl items-center mt-2 active:opacity-85"
							>
								<Text className="text-space-deep font-extrabold text-base">STOP!</Text>
							</Pressable>
						)}
					</View>
				)}

				{game.status === 'reveal' && (
					<ScrollView className="flex-1 mt-3" contentContainerStyle={{ paddingBottom: 16 }}>
						<View className="flex-row gap-2 mb-3">
							{game.players.map((player, index) => (
								<View
									key={player.id}
									className="flex-1 bg-space-surface border border-space-border rounded-2xl p-2 items-center"
								>
									<Text className="text-slate-500 text-[9px] font-extrabold" numberOfLines={1}>
										{player.name.toUpperCase()}
									</Text>
									<Text className="font-black text-lg" style={{ color: PLAYER_COLORS[index % PLAYER_COLORS.length] }}>
										{player.total}
									</Text>
								</View>
							))}
						</View>

						{game.categories.map((category) => (
							<View key={category} className="bg-space-surface border border-space-border rounded-2xl p-3 mb-2">
								<Text className="text-slate-500 text-[9px] font-extrabold">{category.toUpperCase()}</Text>
								{game.players.map((player, index) => {
									const points = player.roundPoints[category] ?? 0;
									const answer = player.answers[category] ?? '';
									return (
										<View key={player.id} className="flex-row items-center justify-between mt-1">
											<Text className="text-slate-400 text-xs flex-1 mr-2" numberOfLines={1}>
												{player.name}:{' '}
												<Text className={points > 0 ? 'text-slate-100 font-semibold' : 'text-slate-500'}>
													{answer || '—'}
												</Text>
											</Text>
											<Text
												className={`text-xs font-black ${points > 0 ? 'text-pastel-mint' : 'text-slate-600'}`}
											>
												+{points}
											</Text>
										</View>
									);
								})}
							</View>
						))}

						<Pressable
							onPress={() => setGame((state) => nextStopRound(state))}
							accessibilityRole="button"
							className="bg-pastel-mint py-4 rounded-2xl items-center mt-1 active:opacity-85"
						>
							<Text className="text-space-deep font-extrabold text-base">
								{game.round >= STOP_ROUNDS ? 'Ver resultado' : 'Próxima rodada'}
							</Text>
						</Pressable>
					</ScrollView>
				)}

				{over && (
					<View className="flex-1 mt-4">
						<Text className="text-slate-500 text-[10px] font-extrabold text-center">
							{solo ? 'SUA PONTUAÇÃO' : 'PLACAR FINAL'}
						</Text>
						{ranking.map((player, position) => {
							const color = PLAYER_COLORS[player.id % PLAYER_COLORS.length];
							const first = position === 0 && (!solo ? winner !== null : true);
							return (
								<View
									key={player.id}
									className={`flex-row items-center justify-between rounded-2xl border p-3 mt-2 ${
										first ? 'bg-space-surface border-pastel-mint/50' : 'bg-space-surface border-space-border'
									}`}
								>
									<View className="flex-row items-center gap-2">
										<Text className="text-slate-500 font-black text-sm">{position + 1}º</Text>
										<Text className="font-extrabold text-sm" style={{ color }}>
											{player.name}
										</Text>
									</View>
									<Text className="text-slate-100 font-black text-base">{player.total}</Text>
								</View>
							);
						})}

						<Pressable
							onPress={startMatch}
							accessibilityRole="button"
							className="bg-pastel-mint py-4 rounded-2xl items-center mt-4 active:opacity-85"
						>
							<Text className="text-space-deep font-extrabold text-base">Jogar de novo</Text>
						</Pressable>
					</View>
				)}
			</View>

			<VictoryModal
				visible={over}
				outcome={solo ? 'loss' : winner === null ? 'draw' : 'win'}
				accentColor={solo ? (newRecord ? colors.pastelPeach : ACCENT) : winner === null ? undefined : PLAYER_COLORS[winner]}
				kicker={solo ? (newRecord ? 'NOVO RECORDE' : 'FIM DE JOGO') : undefined}
				title={
					solo
						? newRecord
							? 'Novo recorde!'
							: `Você fez ${soloTotal} ponto${soloTotal === 1 ? '' : 's'}`
						: winner === null
							? 'Empate'
							: `${game.players[winner].name} venceu`
				}
				subtitle={
					solo
						? `${STOP_ROUNDS} rodadas${newRecord ? '' : ` · recorde ${best}`}`
						: `Placar: ${ranking.map((player) => `${player.name} ${player.total}`).join(' · ')}`
				}
				detail={game.lastAction}
				onPrimary={startMatch}
			/>
		</ScreenContainer>
	);
}
