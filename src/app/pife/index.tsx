import {
	cardLabel,
	chooseBotDiscard,
	chooseBotDraw,
	createInitialPifeState,
	discardCard,
	drawFromDeck,
	findCombos,
	PifeCard,
	PifeState,
	startNextHand,
	takeFromDiscard,
} from '@/engines/pife/pifeEngine';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { colors } from '@/theme/colors';

const RED_SUITS = ['COPAS', 'OUROS'];

function PlayingCard({ card, highlight }: { card: PifeCard; highlight?: boolean }) {
	const isRed = RED_SUITS.includes(card.suit);

	return (
		<View
			className={`w-12 h-16 rounded-lg bg-slate-100 border-2 items-center justify-center ${
				highlight ? 'border-pastel-lavender' : 'border-space-border'
			}`}
		>
			<Text className={`font-black text-base ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>
				{cardLabel(card).slice(0, -1)}
			</Text>
			<Text className={`font-bold text-sm ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>
				{cardLabel(card).slice(-1)}
			</Text>
		</View>
	);
}

export default function PifeScreen() {
	const [game, setGame] = useState<PifeState>(createInitialPifeState);
	const [selectedId, setSelectedId] = useState<string | null>(null);

	const combos = findCombos(game.playerHand) ?? [];
	const topDiscard = game.discard[game.discard.length - 1];
	const playerCanAct = !game.winner && game.turn === 'PLAYER';

	// Turno do bot em duas etapas: compra e depois descarta
	useEffect(() => {
		if (game.winner || game.turn !== 'BOT') return;

		const timer = setTimeout(() => {
			setGame((prev) => {
				if (prev.phase === 'DRAW') {
					return chooseBotDraw(prev) === 'DISCARD'
						? takeFromDiscard(prev, 'BOT')
						: drawFromDeck(prev, 'BOT');
				}
				return discardCard(prev, 'BOT', chooseBotDiscard(prev));
			});
		}, 700);

		return () => clearTimeout(timer);
	}, [game]);

	const handleDraw = () => {
		if (!playerCanAct || game.phase !== 'DRAW') return;
		setSelectedId(null);
		setGame((prev) => drawFromDeck(prev, 'PLAYER'));
	};

	const handleTakeDiscard = () => {
		if (!playerCanAct || game.phase !== 'DRAW' || !topDiscard) return;
		setSelectedId(null);
		setGame((prev) => takeFromDiscard(prev, 'PLAYER'));
	};

	const handleDiscard = () => {
		if (!playerCanAct || game.phase !== 'DISCARD' || !selectedId) return;
		setSelectedId(null);
		setGame((prev) => discardCard(prev, 'PLAYER', selectedId));
	};

	const handleReset = () => {
		setSelectedId(null);
		setGame(createInitialPifeState());
	};

	const handleNextHand = () => {
		setSelectedId(null);
		setGame((prev) => startNextHand(prev));
	};

	const getStatus = () => {
		if (game.winner) return game.winReason;
		if (game.turn === 'BOT') return 'Bot jogando...';
		if (game.phase === 'DISCARD') return 'Escolha uma carta para descartar.';
		return 'Compre do monte ou pegue o descarte.';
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
						onPress={handleReset}
						className="bg-space-surface border border-pastel-lavender/40 px-4 py-2 rounded-xl active:opacity-75"
					>
						<Text className="text-pastel-lavender font-bold text-xs">↻ Reiniciar</Text>
					</Pressable>
				</View>

				<View className="items-center mt-2">
					<Text className="text-slate-100 text-2xl font-extrabold mb-4">Pife</Text>

					<View className="flex-row w-full gap-3">
						<View className="flex-1 bg-space-surface border border-pastel-peach/40 rounded-2xl p-3 items-center">
							<Text className="text-pastel-peach font-extrabold text-xs">VOCÊ</Text>
							<Text className="text-slate-100 text-xl font-black mt-1">{game.playerWins}</Text>
						</View>

						<View className="flex-1 bg-space-surface border border-pastel-mint/40 rounded-2xl p-3 items-center">
							<Text className="text-pastel-mint font-extrabold text-xs">BOT</Text>
							<Text className="text-slate-100 text-xl font-black mt-1">{game.botWins}</Text>
						</View>
					</View>
				</View>

				{/* Jogador da vez */}
				<TurnBanner
					className="mt-3"
					color={game.turn === 'PLAYER' ? colors.pastelPeach : colors.pastelMint}
					icon={game.turn === 'PLAYER' ? '🂡' : '🤖'}
					label={game.winner ? 'Fim da mão' : game.turn === 'PLAYER' ? 'Sua vez' : 'Bot jogando'}
					hint={getStatus()}
					kicker={game.winner ? 'MÃO ENCERRADA' : undefined}
					muted={Boolean(game.winner) || game.turn === 'BOT'}
				/>

				{/* Monte e descarte */}
				<View className="flex-row items-center justify-center gap-6 my-2">
					<Pressable
						onPress={handleDraw}
						disabled={!playerCanAct || game.phase !== 'DRAW'}
						className={`items-center gap-1.5 ${
							playerCanAct && game.phase === 'DRAW' ? 'active:opacity-75' : 'opacity-50'
						}`}
					>
						<View className="w-14 h-20 rounded-xl bg-space-surface border-2 border-pastel-sky items-center justify-center">
							<Text className="text-pastel-sky font-black text-xs">{game.deck.length}</Text>
						</View>
						<Text className="text-slate-400 text-[10px] font-bold">MONTE</Text>
					</Pressable>

					<Pressable
						onPress={handleTakeDiscard}
						disabled={!playerCanAct || game.phase !== 'DRAW' || !topDiscard}
						className={`items-center gap-1.5 ${
							playerCanAct && game.phase === 'DRAW' ? 'active:opacity-75' : 'opacity-50'
						}`}
					>
						{topDiscard ? (
							<PlayingCard card={topDiscard} highlight />
						) : (
							<View className="w-14 h-20 rounded-xl bg-space-surface border-2 border-dashed border-space-border" />
						)}
						<Text className="text-slate-400 text-[10px] font-bold">DESCARTE</Text>
					</Pressable>

					<View className="items-center gap-1.5">
						<View className="w-14 h-20 rounded-xl bg-space-surface border border-space-border items-center justify-center">
							<Text className="text-slate-100 font-black text-sm">
								{combos.length}/3
							</Text>
						</View>
						<Text className="text-slate-400 text-[10px] font-bold">COMBOS</Text>
					</View>
				</View>

				{/* Mão do jogador */}
				<View>
					<View className="flex-row items-center justify-between mb-2">
						<Text className="text-slate-300 font-bold text-sm">Suas Cartas (9)</Text>
						{game.phase === 'DISCARD' && playerCanAct && (
							<Pressable
								onPress={handleDiscard}
								disabled={!selectedId}
								className={`px-4 py-2 rounded-xl ${selectedId ? 'bg-pastel-coral' : 'bg-space-surface border border-space-border'}`}
							>
								<Text
									className={`font-extrabold text-xs ${selectedId ? 'text-space-deep' : 'text-slate-500'}`}
								>
									Descartar
								</Text>
							</Pressable>
						)}
					</View>

					<View className="flex-row flex-wrap justify-center gap-2">
						{game.playerHand.map((card) => {
							const inCombo = combos.some((group) => group.some((c) => c.id === card.id));
							const canSelect = playerCanAct && game.phase === 'DISCARD';
							const isSelected = selectedId === card.id;

							return (
								<Pressable
									key={card.id}
									onPress={() => setSelectedId(isSelected ? null : card.id)}
									disabled={!canSelect}
									className={isSelected ? '-translate-y-1.5' : ''}
								>
									<View className={isSelected || inCombo ? 'opacity-100' : 'opacity-75'}>
										<PlayingCard card={card} highlight={isSelected || inCombo} />
									</View>
								</Pressable>
							);
						})}
					</View>

					{game.winner && (
						<Pressable
							onPress={handleNextHand}
							className="bg-pastel-lavender mt-4 py-3 rounded-2xl items-center active:opacity-80"
						>
							<Text className="text-space-deep font-extrabold text-sm">Próxima Mão</Text>
						</Pressable>
					)}
				</View>

				<VictoryModal
					visible={Boolean(game.winner)}
					outcome={game.winner === 'DRAW' ? 'draw' : game.winner === 'PLAYER' ? 'win' : 'loss'}
					title={
						game.winner === 'DRAW'
							? 'Empate'
							: game.winner === 'PLAYER'
								? 'Você venceu!'
								: 'O bot venceu'
					}
					subtitle="Mão encerrada"
					detail={game.winReason}
					primaryLabel="Próxima Mão"
					onPrimary={handleNextHand}
				/>
			</View>
		</ScreenContainer>
	);
}
