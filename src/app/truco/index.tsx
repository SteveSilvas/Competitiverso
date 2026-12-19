import {
	botAcceptsTruco,
	botWantsTruco,
	callTruco,
	chooseBotCard,
	createInitialTrucoState,
	playCard,
	respondTruco,
	startNextHand,
	TrucoCard,
	TrucoState,
} from '@/engines/truco/trucoEngine';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { BackButton } from '@/components/BackButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TrucoHand, TrucoTable } from '@/components/TrucoTable';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { colors } from '@/theme/colors';

export default function TrucoScreen() {
	const [game, setGame] = useState<TrucoState>(createInitialTrucoState);

	const botMustRespond = game.pendingTruco?.caller === 'PLAYER';
	const playerCanPlay = !game.matchWinner && !game.handWinner && !game.pendingTruco && game.turn === 'PLAYER';
	const playerMustAnswer = game.pendingTruco?.caller === 'BOT';

	useEffect(() => {
		if (game.matchWinner || game.handWinner) return;
		const botActs = !game.pendingTruco && game.turn === 'BOT';
		if (!botMustRespond && !botActs) return;

		const timer = setTimeout(() => {
			setGame((prev) => {
				if (prev.matchWinner || prev.handWinner) return prev;
				if (prev.pendingTruco?.caller === 'PLAYER') {
					return respondTruco(prev, 'BOT', botAcceptsTruco(prev));
				}
				if (prev.pendingTruco || prev.turn !== 'BOT') return prev;
				if (botWantsTruco(prev)) return callTruco(prev, 'BOT');
				return playCard(prev, 'BOT', chooseBotCard(prev));
			});
		}, 850);

		return () => clearTimeout(timer);
	}, [game, botMustRespond]);

	const handlePlay = (card: TrucoCard) => {
		if (!playerCanPlay) return;
		setGame((prev) => playCard(prev, 'PLAYER', card.id));
	};

	const handleTruco = () => {
		if (!playerCanPlay) return;
		setGame((prev) => callTruco(prev, 'PLAYER'));
	};

	const handleAnswer = (accept: boolean) => {
		if (!playerMustAnswer) return;
		setGame((prev) => respondTruco(prev, 'PLAYER', accept));
	};

	const handleNextHand = () => {
		setGame((prev) => startNextHand(prev));
	};

	const handleNewMatch = () => {
		setGame(createInitialTrucoState());
	};

	const getStatus = () => {
		if (game.matchWinner) {
			return game.matchWinner === 'PLAYER'
				? `Você venceu a partida por ${game.playerScore} x ${game.botScore}! 🏆`
				: `O bot venceu a partida por ${game.botScore} x ${game.playerScore}. 🤖`;
		}
		if (game.handWinner) return game.lastAction;
		if (playerMustAnswer) return `O bot pediu truco! Vale ${game.pendingTruco?.value}.`;
		if (botMustRespond) return 'Bot pensando se aceita o truco...';
		if (game.turn === 'BOT') return 'Bot jogando...';
		return game.lastAction;
	};

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-8 justify-between">
				<View className="flex-row items-center justify-between">
					<BackButton />

					<View className="flex-row gap-2">
						<Pressable
							onPress={() => router.push('/truco/online')}
							className="bg-space-surface border border-pastel-lavender/40 px-4 py-2 rounded-xl active:opacity-75"
						>
							<Text className="text-pastel-lavender font-bold text-xs">📶 Online</Text>
						</Pressable>

						<Pressable
							onPress={handleNewMatch}
							className="bg-space-surface border border-pastel-lavender/40 px-4 py-2 rounded-xl active:opacity-75"
						>
							<Text className="text-pastel-lavender font-bold text-xs">↻ Reiniciar</Text>
						</Pressable>
					</View>
				</View>

				<View className="items-center mt-2">
					<Text className="text-slate-100 text-2xl font-extrabold mb-4">Truco</Text>

					<View className="flex-row w-full gap-3">
						<View className="flex-1 bg-space-surface border border-pastel-rose/40 rounded-2xl p-3 items-center">
							<Text className="text-pastel-rose font-extrabold text-xs">VOCÊ</Text>
							<Text className="text-slate-100 text-xl font-black mt-1">{game.playerScore}</Text>
						</View>

						<View className="flex-1 bg-space-surface border border-pastel-mint/40 rounded-2xl p-3 items-center">
							<Text className="text-pastel-mint font-extrabold text-xs">BOT</Text>
							<Text className="text-slate-100 text-xl font-black mt-1">{game.botScore}</Text>
						</View>

						<View className="flex-1 bg-space-surface border border-space-border rounded-2xl p-3 items-center">
							<Text className="text-slate-400 font-extrabold text-xs">VALENDO</Text>
							<Text className="text-slate-100 text-xl font-black mt-1">{game.stake}</Text>
						</View>
					</View>
				</View>

				{/* Jogador da vez */}
				<TurnBanner
					className="mt-3"
					color={!game.matchWinner && (game.turn === 'PLAYER' || playerMustAnswer) ? colors.pastelRose : colors.pastelMint}
					icon={!game.matchWinner && (game.turn === 'PLAYER' || playerMustAnswer) ? '🂱' : '🤖'}
					label={
						game.matchWinner
							? 'Fim da partida'
							: game.turn === 'PLAYER' || playerMustAnswer
								? 'Sua vez'
								: 'Bot jogando'
					}
					hint={getStatus()}
					kicker={game.matchWinner ? 'FIM DE JOGO' : playerMustAnswer ? 'DECIDA' : undefined}
					muted={Boolean(game.matchWinner) || !(game.turn === 'PLAYER' || playerMustAnswer)}
				/>

				{/* Mesa: carta do bot, vazas e carta do jogador */}
				<TrucoTable
					mine={game.tablePlayer}
					theirs={game.tableBot}
					myTricks={game.playerTricks}
					theirTricks={game.botTricks}
					myLabel="VOCÊ"
					theirLabel="BOT"
				/>

				{/* Ações */}
				<View>
					{playerMustAnswer && (
						<View className="flex-row gap-3 mb-3">
							<Pressable
								onPress={() => handleAnswer(true)}
								className="flex-1 bg-pastel-mint py-3 rounded-2xl items-center active:opacity-80"
							>
								<Text className="text-space-deep font-extrabold text-sm">
									Aceitar ({game.pendingTruco?.value})
								</Text>
							</Pressable>
							<Pressable
								onPress={() => handleAnswer(false)}
								className="flex-1 bg-space-surface border border-pastel-coral py-3 rounded-2xl items-center active:opacity-80"
							>
								<Text className="text-pastel-coral font-extrabold text-sm">Correr</Text>
							</Pressable>
						</View>
					)}

					{playerCanPlay && game.stake < 12 && (
						<Pressable
							onPress={handleTruco}
							className="bg-space-surface border border-pastel-peach py-3 rounded-2xl items-center mb-3 active:opacity-80"
						>
							<Text className="text-pastel-peach font-extrabold text-sm">Pedir Truco!</Text>
						</Pressable>
					)}

					<View className="flex-row items-center justify-between mb-2">
						<Text className="text-slate-300 font-bold text-sm">Suas Cartas ({game.playerHand.length})</Text>
						<Text className="text-slate-500 text-[11px] font-semibold">Manilha = 4 ♣♥♠♦</Text>
					</View>

					<TrucoHand hand={game.playerHand} interactive={playerCanPlay} onPressCard={handlePlay} />

					{game.handWinner && !game.matchWinner && (
						<Pressable
							onPress={handleNextHand}
							className="bg-pastel-lavender mt-4 py-3 rounded-2xl items-center active:opacity-80"
						>
							<Text className="text-space-deep font-extrabold text-sm">Próxima Mão</Text>
						</Pressable>
					)}

					{game.matchWinner && (
						<Pressable
							onPress={handleNewMatch}
							className="bg-pastel-lavender mt-4 py-3 rounded-2xl items-center active:opacity-80"
						>
							<Text className="text-space-deep font-extrabold text-sm">Nova Partida</Text>
						</Pressable>
					)}
				</View>

				<VictoryModal
					visible={Boolean(game.matchWinner)}
					outcome={game.matchWinner === 'PLAYER' ? 'win' : 'loss'}
					title={game.matchWinner === 'PLAYER' ? 'Você venceu!' : 'O bot venceu'}
					subtitle={`Placar final ${game.playerScore} × ${game.botScore}`}
					detail={game.lastAction}
					primaryLabel="Nova Partida"
					onPrimary={handleNewMatch}
				/>
			</View>
		</ScreenContainer>
	);
}
