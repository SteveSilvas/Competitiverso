import {
	botAcceptsTruco,
	botWantsTruco,
	callTruco,
	cardLabel,
	chooseBotCard,
	createInitialTrucoState,
	isManilha,
	playCard,
	respondTruco,
	startNextHand,
	TrucoCard,
	TrucoState,
} from '@/engines/truco/trucoEngine';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { colors } from '@/theme/colors';

const RED_SUITS = ['COPAS', 'OUROS'];

function CardFace({ card, size = 'hand' }: { card: TrucoCard; size?: 'hand' | 'table' }) {
	const isRed = RED_SUITS.includes(card.suit);
	const dims = size === 'hand' ? 'w-16 h-24' : 'w-14 h-20';

	return (
		<View
			className={`${dims} rounded-xl bg-slate-100 border-2 items-center justify-center ${
				isManilha(card) ? 'border-pastel-peach' : 'border-space-border'
			}`}
		>
			<Text className={`font-black text-xl ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>
				{cardLabel(card).slice(0, -1)}
			</Text>
			<Text className={`font-bold text-lg ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>
				{cardLabel(card).slice(-1)}
			</Text>
		</View>
	);
}

function EmptySlot({ label }: { label: string }) {
	return (
		<View className="w-14 h-20 rounded-xl bg-space-bg border-2 border-dashed border-space-border items-center justify-center">
			<Text className="text-slate-600 text-xs font-bold">{label}</Text>
		</View>
	);
}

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
					<Pressable
						onPress={() => router.back()}
						className="bg-space-surface border border-space-border px-4 py-2 rounded-xl active:opacity-75"
					>
						<Text className="text-slate-200 font-semibold text-sm">← Voltar</Text>
					</Pressable>

					<Pressable
						onPress={handleNewMatch}
						className="bg-space-surface border border-pastel-lavender/40 px-4 py-2 rounded-xl active:opacity-75"
					>
						<Text className="text-pastel-lavender font-bold text-xs">↻ Reiniciar</Text>
					</Pressable>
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
				<View className="bg-space-surface/80 border-2 border-space-border rounded-3xl px-4 py-3 flex-row items-center justify-between">
					<View className="items-center gap-1.5">
						{game.tableBot ? <CardFace card={game.tableBot} size="table" /> : <EmptySlot label="—" />}
						<Text className="text-slate-400 text-[10px] font-bold tracking-widest">BOT</Text>
					</View>

					<View className="items-center">
						<Text className="text-slate-500 text-[10px] font-bold tracking-widest">VAZAS</Text>
						<View className="flex-row items-center gap-2 mt-1">
							<Text className="text-pastel-rose font-black text-xl">{game.playerTricks}</Text>
							<Text className="text-slate-600 text-xs font-bold">x</Text>
							<Text className="text-pastel-mint font-black text-xl">{game.botTricks}</Text>
						</View>
					</View>

					<View className="items-center gap-1.5">
						{game.tablePlayer ? <CardFace card={game.tablePlayer} size="table" /> : <EmptySlot label="—" />}
						<Text className="text-slate-400 text-[10px] font-bold tracking-widest">VOCÊ</Text>
					</View>
				</View>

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

					<View className="flex-row justify-center gap-3">
						{game.playerHand.map((card) => (
							<Pressable
								key={card.id}
								onPress={() => handlePlay(card)}
								disabled={!playerCanPlay}
								className={`${playerCanPlay ? 'active:scale-95' : 'opacity-50'}`}
							>
								<CardFace card={card} />
							</Pressable>
						))}
						{Array.from({ length: 3 - game.playerHand.length }).map((_, index) => (
							<View key={`empty-${index}`} className="w-16 h-24 rounded-xl border-2 border-dashed border-space-border/60" />
						))}
					</View>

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
