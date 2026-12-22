import {
	botTurn,
	canPlayCard,
	chooseColorAs,
	createCartasCoresState,
	drawAs,
	passAs,
	playCardAs,
	playableCards,
	startNextHand,
	topCard,
	CARTAS_CORES_MATCH_HANDS,
	CartasCoresState,
	Jogador,
} from '@/engines/cartas-e-cores/cartasCoresEngine';
import { router, useLocalSearchParams } from 'expo-router';
import { ComponentRef, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { BackButton } from '@/components/BackButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { GameModeSelector } from '@/components/GameModePicker';
import { GameMode } from '@/constants/gameModes';
import { resolveLocalMode, setPreferredMode, useGameModePreference } from '@/hooks/useGameModePreference';
import { TurnBanner } from '@/components/TurnBanner';
import { CartasCoresColorPicker, CartasCoresHand, CartasCoresMesa } from '@/components/CartasCoresTable';
import { VictoryModal } from '@/components/VictoryModal';
import { colors } from '@/theme/colors';


/** O motor escreve "Você"/"Bot"; no versus local os dois lados são pessoas. */
function versusActionText(text: string): string {
	return text
		.replace(/^Você/, 'Jogador 1')
		.replace(/^[Oo] [Bb]ot/, 'Jogador 2')
		.replace(/^[Bb]ot/, 'Jogador 2')
		.replace(/[Vv]ocê/g, 'Jogador 1')
		.replace(/\b[Oo] [Bb]ot\b/g, 'Jogador 2')
		.replace(/\b[Bb]ot\b/g, 'Jogador 2');
}

export default function CartasECoresScreen() {
	const [game, setGame] = useState<CartasCoresState>(createCartasCoresState);
	const { mode: modeParam } = useLocalSearchParams<{ mode?: string }>();
	const mode = resolveLocalMode('cartas-e-cores', modeParam, useGameModePreference());
	const vsBot = mode !== 'versus';
	const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

	useEffect(() => {
		if (game.drawnCardId) scrollRef.current?.scrollToEnd({ animated: true });
	}, [game.drawnCardId]);

	useEffect(() => {
		if (!vsBot || game.phase !== 'TURN' || game.turn !== 'BOT') return;

		const timer = setTimeout(() => setGame((prev) => botTurn(prev)), 800);
		return () => clearTimeout(timer);
	}, [game, vsBot]);

	const activeSeat: Jogador = vsBot ? 'PLAYER' : game.turn;
	const opponentSeat: Jogador = activeSeat === 'PLAYER' ? 'BOT' : 'PLAYER';
	const activeHand = game.hands[activeSeat];
	const humanTurn = game.phase === 'TURN' && (vsBot ? game.turn === 'PLAYER' : true);
	const playable = humanTurn ? playableCards(game) : [];
	const mesa = topCard(game);
	const handOver = game.phase === 'HAND_END' || game.phase === 'MATCH_END';
	const matchOver = Boolean(game.matchWinner);

	const canDraw = humanTurn && !game.drawnCardId;
	const mustPass = humanTurn && Boolean(game.drawnCardId);

	const restart = () => setGame(createCartasCoresState());
	const nextHand = () => setGame((prev) => startNextHand(prev));

	const handleModeChange = (next: GameMode) => {
		setPreferredMode(next);
		router.setParams({ mode: next });
		setGame(createCartasCoresState());
	};

	const opponentName = vsBot ? 'Bot' : opponentSeat === 'PLAYER' ? 'Jogador 1' : 'Jogador 2';
	const activeName = vsBot ? 'Você' : activeSeat === 'PLAYER' ? 'Jogador 1' : 'Jogador 2';
	const actionText = vsBot ? game.lastAction : versusActionText(game.lastAction);

	const getStatus = () => {
		if (matchOver || handOver) return actionText;
		if (game.phase === 'CHOOSING_COLOR') return 'Escolha a cor do coringa.';
		if (vsBot && game.turn === 'BOT') return actionText || 'Bot jogando...';
		if (game.drawnCardId) return actionText;
		if (playable.length === 0) return 'Nenhuma carta combina: compre do monte.';
		return actionText;
	};

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-6">
				<ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
					<View className="flex-row items-center justify-between">
						<BackButton />

						<View className="flex-row gap-2">
							<GameModeSelector gameId="cartas-e-cores" mode={mode} onChange={handleModeChange} />

							<Pressable
								onPress={restart}
								className="bg-space-surface border border-pastel-lavender/40 px-4 py-2 rounded-xl active:opacity-75"
							>
								<Text className="text-pastel-lavender font-bold text-xs">↻ Reiniciar</Text>
							</Pressable>
						</View>
					</View>

					<View className="items-center mt-3">
						<Text className="text-slate-100 text-2xl font-extrabold mb-1">Cartas e Cores</Text>
						<Text className="text-slate-500 text-[11px] font-semibold mb-3">
							Combine a cor ou o símbolo e bata primeiro
						</Text>

						<View className="flex-row w-full gap-3">
							<View className="flex-1 bg-space-surface border border-pastel-peach/40 rounded-2xl p-3 items-center">
								<Text className="text-pastel-peach font-extrabold text-xs">{vsBot ? 'VOCÊ' : 'JOGADOR 1'}</Text>
								<Text className="text-slate-100 text-xl font-black mt-1">
									{game.handsWon.PLAYER}
								</Text>
							</View>

							<View className="flex-1 bg-space-surface border border-pastel-mint/40 rounded-2xl p-3 items-center">
								<Text className="text-pastel-mint font-extrabold text-xs">{vsBot ? 'BOT' : 'JOGADOR 2'}</Text>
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
						color={game.turn === 'PLAYER' ? colors.pastelPeach : colors.pastelMint}
						icon={handOver ? '🏁' : vsBot && game.turn === 'BOT' ? '🤖' : '🃏'}
						label={
							matchOver
								? 'Fim de jogo'
								: handOver
									? 'Mão encerrada'
									: vsBot
										? game.turn === 'PLAYER'
											? 'Sua vez'
											: 'Bot jogando'
										: game.turn === 'PLAYER'
											? 'Vez do Jogador 1'
											: 'Vez do Jogador 2'
						}
						hint={getStatus()}
						kicker={matchOver ? 'FIM DE JOGO' : handOver ? 'MÃO ENCERRADA' : undefined}
						muted={handOver || (vsBot && game.turn === 'BOT')}
					/>

					{/* Mesa */}
					<View className="mt-3">
						<CartasCoresMesa
							opponentName={opponentName}
							opponentCards={game.hands[opponentSeat].length}
							deckCount={game.deck.length}
							top={mesa}
							activeColor={game.activeColor}
							canDraw={canDraw}
							onDraw={() => setGame((prev) => drawAs(prev, prev.turn))}
						/>

						<View className="h-px bg-space-border my-3" />

						<View>
							<View className="flex-row items-center justify-between mb-2">
								<Text className="text-slate-300 font-bold text-sm">
									{vsBot ? 'Suas Cartas' : `Cartas do ${activeName}`} ({activeHand.length})
								</Text>
								{humanTurn && (
									<Text className="text-slate-500 text-[9px] font-bold tracking-widest">
										TOQUE PARA JOGAR
									</Text>
								)}
							</View>

							<CartasCoresHand
								hand={activeHand}
								playableIds={
									humanTurn
										? activeHand.filter(
												(card) =>
													canPlayCard(game, card) &&
													(!game.drawnCardId || game.drawnCardId === card.id)
											)
											.map((card) => card.id)
										: []
								}
								onPlayCard={(cardId) => setGame((prev) => playCardAs(prev, prev.turn, cardId))}
							/>
						</View>

						<Text className="text-slate-500 text-[10px] font-semibold text-center mt-3">
							Melhor de {CARTAS_CORES_MATCH_HANDS} mãos · +4 só com a mão sem a cor da mesa
						</Text>
					</View>

				</ScrollView>

				<View className="pt-3">
					{humanTurn && (
						<View className="flex-row gap-3">
							<Pressable
								onPress={() => setGame((prev) => drawAs(prev, prev.turn))}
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
									onPress={() => setGame((prev) => passAs(prev, prev.turn))}
									className="flex-1 bg-space-surface border border-pastel-coral py-3 rounded-2xl items-center active:opacity-80"
								>
									<Text className="text-pastel-coral font-extrabold text-sm">
										Passar a vez
									</Text>
								</Pressable>
							)}
						</View>
					)}

					{vsBot && game.turn === 'BOT' && !handOver && (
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

				<CartasCoresColorPicker
					visible={game.phase === 'CHOOSING_COLOR'}
					onPick={(color) => setGame((prev) => chooseColorAs(prev, prev.choosingPlayer ?? prev.turn, color))}
				/>

				<VictoryModal
					visible={handOver}
					outcome={vsBot ? (game.winner === 'PLAYER' ? 'win' : 'loss') : 'win'}
					accentColor={vsBot ? undefined : game.winner === 'PLAYER' ? colors.pastelPeach : colors.pastelMint}
					title={
						vsBot
							? game.winner === 'PLAYER'
								? 'Você bateu!'
								: 'O bot bateu'
							: game.winner === 'PLAYER'
								? 'Jogador 1 bateu!'
								: 'Jogador 2 bateu!'
					}
					subtitle={
						matchOver
							? `Partida ${game.handsWon.PLAYER} × ${game.handsWon.BOT}`
							: `Placar ${game.handsWon.PLAYER} × ${game.handsWon.BOT} na mão ${game.handNumber}`
					}
					detail={actionText}
					kicker={matchOver ? 'FIM DE JOGO' : 'MÃO ENCERRADA'}
					primaryLabel={matchOver ? 'Nova Partida' : 'Próxima Mão'}
					onPrimary={matchOver ? restart : nextHand}
				/>
			</View>
		</ScreenContainer>
	);
}
