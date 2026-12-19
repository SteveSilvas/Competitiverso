import {
	botTurn,
	canPlayCard,
	createUnoState,
	playerChooseColor,
	playerDraw,
	playerPass,
	playerPlayCard,
	playableCards,
	startNextHand,
	topCard,
	UNO_MATCH_HANDS,
	UnoState,
} from '@/engines/uno/unoEngine';
import { router } from 'expo-router';
import { ComponentRef, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { BackButton } from '@/components/BackButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { UnoColorPicker, UnoHand, UnoMesa } from '@/components/UnoTable';
import { VictoryModal } from '@/components/VictoryModal';
import { colors } from '@/theme/colors';

export default function UnoScreen() {
	const [game, setGame] = useState<UnoState>(createUnoState);
	const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

	useEffect(() => {
		if (game.drawnCardId) scrollRef.current?.scrollToEnd({ animated: true });
	}, [game.drawnCardId]);

	useEffect(() => {
		if (game.phase !== 'TURN' || game.turn !== 'BOT') return;

		const timer = setTimeout(() => setGame((prev) => botTurn(prev)), 800);
		return () => clearTimeout(timer);
	}, [game]);

	const playerTurn = game.phase === 'TURN' && game.turn === 'PLAYER';
	const playable = playerTurn ? playableCards(game) : [];
	const mesa = topCard(game);
	const handOver = game.phase === 'HAND_END' || game.phase === 'MATCH_END';
	const matchOver = Boolean(game.matchWinner);

	const canDraw = playerTurn && !game.drawnCardId;
	const mustPass = playerTurn && Boolean(game.drawnCardId);

	const restart = () => setGame(createUnoState());
	const nextHand = () => setGame((prev) => startNextHand(prev));

	const getStatus = () => {
		if (matchOver || handOver) return game.lastAction;
		if (game.phase === 'CHOOSING_COLOR') return 'Escolha a cor do coringa.';
		if (game.turn === 'BOT') return game.lastAction || 'Bot jogando...';
		if (game.drawnCardId) return game.lastAction;
		if (playable.length === 0) return 'Nenhuma carta combina: compre do monte.';
		return game.lastAction;
	};

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-6">
				<ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
					<View className="flex-row items-center justify-between">
						<BackButton />

						<View className="flex-row gap-2">
							<Pressable
								onPress={() => router.push('/uno/online')}
								className="bg-space-surface border border-pastel-lavender/40 px-4 py-2 rounded-xl active:opacity-75"
							>
								<Text className="text-pastel-lavender font-bold text-xs">📶 Online</Text>
							</Pressable>

							<Pressable
								onPress={restart}
								className="bg-space-surface border border-pastel-lavender/40 px-4 py-2 rounded-xl active:opacity-75"
							>
								<Text className="text-pastel-lavender font-bold text-xs">↻ Reiniciar</Text>
							</Pressable>
						</View>
					</View>

					<View className="items-center mt-3">
						<Text className="text-slate-100 text-2xl font-extrabold mb-1">Uno</Text>
						<Text className="text-slate-500 text-[11px] font-semibold mb-3">
							Combine a cor ou o símbolo e bata primeiro
						</Text>

						<View className="flex-row w-full gap-3">
							<View className="flex-1 bg-space-surface border border-pastel-peach/40 rounded-2xl p-3 items-center">
								<Text className="text-pastel-peach font-extrabold text-xs">VOCÊ</Text>
								<Text className="text-slate-100 text-xl font-black mt-1">
									{game.handsWon.PLAYER}
								</Text>
							</View>

							<View className="flex-1 bg-space-surface border border-pastel-mint/40 rounded-2xl p-3 items-center">
								<Text className="text-pastel-mint font-extrabold text-xs">BOT</Text>
								<Text className="text-slate-100 text-xl font-black mt-1">
									{game.handsWon.BOT}
								</Text>
							</View>

							<View className="flex-1 bg-space-surface border border-space-border rounded-2xl p-3 items-center">
								<Text className="text-slate-400 font-extrabold text-xs">MÃO</Text>
								<Text className="text-slate-100 text-xl font-black mt-1">
									{game.handNumber}
								</Text>
							</View>
						</View>
					</View>

					<TurnBanner
						className="mt-3"
						color={game.turn === 'PLAYER' && !handOver ? colors.pastelPeach : colors.pastelMint}
						icon={game.turn === 'PLAYER' && !handOver ? '🃏' : '🤖'}
						label={
							matchOver
								? 'Fim de jogo'
								: handOver
									? 'Mão encerrada'
									: game.turn === 'PLAYER'
										? 'Sua vez'
										: 'Bot jogando'
						}
						hint={getStatus()}
						kicker={matchOver ? 'FIM DE JOGO' : handOver ? 'MÃO ENCERRADA' : undefined}
						muted={game.turn === 'BOT' || handOver}
					/>

					{/* Mesa */}
					<View className="mt-3">
						<UnoMesa
							opponentName="Bot"
							opponentCards={game.hands.BOT.length}
							deckCount={game.deck.length}
							top={mesa}
							activeColor={game.activeColor}
							canDraw={canDraw}
							onDraw={() => setGame((prev) => playerDraw(prev))}
						/>

						<View className="h-px bg-space-border my-3" />

						<View>
							<View className="flex-row items-center justify-between mb-2">
								<Text className="text-slate-300 font-bold text-sm">
									Suas Cartas ({game.hands.PLAYER.length})
								</Text>
								{playerTurn && (
									<Text className="text-slate-500 text-[9px] font-bold tracking-widest">
										TOQUE PARA JOGAR
									</Text>
								)}
							</View>

							<UnoHand
								hand={game.hands.PLAYER}
								playableIds={
									playerTurn
										? game.hands.PLAYER.filter(
												(card) =>
													canPlayCard(game, card) &&
													(!game.drawnCardId || game.drawnCardId === card.id)
											)
											.map((card) => card.id)
										: []
								}
								onPlayCard={(cardId) => setGame((prev) => playerPlayCard(prev, cardId))}
							/>
						</View>

						<Text className="text-slate-500 text-[10px] font-semibold text-center mt-3">
							Melhor de {UNO_MATCH_HANDS} mãos · +4 só com a mão sem a cor da mesa
						</Text>
					</View>

				</ScrollView>

				<View className="pt-3">
					{playerTurn && (
						<View className="flex-row gap-3">
							<Pressable
								onPress={() => setGame((prev) => playerDraw(prev))}
								disabled={!canDraw}
								className={`flex-1 py-3 rounded-2xl items-center ${
									canDraw
										? 'bg-pastel-mint active:opacity-80'
										: 'bg-space-surface border border-space-border'
								}`}
							>
								<Text
									className={`font-extrabold text-sm ${
										canDraw ? 'text-space-deep' : 'text-slate-500'
									}`}
								>
									{game.drawnCardId ? 'Carta comprada' : 'Comprar carta'}
								</Text>
							</Pressable>

							{mustPass && (
								<Pressable
									onPress={() => setGame((prev) => playerPass(prev))}
									className="flex-1 bg-space-surface border border-pastel-coral py-3 rounded-2xl items-center active:opacity-80"
								>
									<Text className="text-pastel-coral font-extrabold text-sm">
										Passar a vez
									</Text>
								</Pressable>
							)}
						</View>
					)}

					{game.turn === 'BOT' && !handOver && (
						<View className="bg-space-surface border border-space-border py-3 rounded-2xl items-center">
							<Text className="text-slate-400 font-bold text-sm">Bot jogando...</Text>
						</View>
					)}

					{game.phase === 'HAND_END' && (
						<Pressable
							onPress={nextHand}
							className="bg-pastel-lavender py-3 rounded-2xl items-center active:opacity-80"
						>
							<Text className="text-space-deep font-extrabold text-sm">Próxima Mão</Text>
						</Pressable>
					)}

					{matchOver && (
						<Pressable
							onPress={restart}
							className="bg-pastel-lavender py-3 rounded-2xl items-center active:opacity-80"
						>
							<Text className="text-space-deep font-extrabold text-sm">Nova Partida</Text>
						</Pressable>
					)}
				</View>

				<UnoColorPicker
					visible={game.phase === 'CHOOSING_COLOR'}
					onPick={(color) => setGame((prev) => playerChooseColor(prev, color))}
				/>

				<VictoryModal
					visible={handOver}
					outcome={game.winner === 'PLAYER' ? 'win' : 'loss'}
					title={game.winner === 'PLAYER' ? 'Você bateu!' : 'O bot bateu'}
					subtitle={
						matchOver
							? `Partida ${game.handsWon.PLAYER} × ${game.handsWon.BOT}`
							: `Placar ${game.handsWon.PLAYER} × ${game.handsWon.BOT} na mão ${game.handNumber}`
					}
					detail={game.lastAction}
					kicker={matchOver ? 'FIM DE JOGO' : 'MÃO ENCERRADA'}
					primaryLabel={matchOver ? 'Nova Partida' : 'Próxima Mão'}
					onPrimary={matchOver ? restart : nextHand}
				/>
			</View>
		</ScreenContainer>
	);
}
