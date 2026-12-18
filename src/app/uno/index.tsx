import {
	botTurn,
	canPlayCard,
	cardLabel,
	colorName,
	createUnoState,
	isWild,
	playerChooseColor,
	playerDraw,
	playerPass,
	playerPlayCard,
	playableCards,
	startNextHand,
	topCard,
	UNO_MATCH_HANDS,
	UnoCard,
	UnoColor,
	UnoState,
} from '@/engines/uno/unoEngine';
import { ComponentRef, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { BackButton } from '@/components/BackButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { colors } from '@/theme/colors';

const COLOR_ORDER: UnoColor[] = ['RED', 'YELLOW', 'GREEN', 'BLUE'];

const COLOR_HEX: Record<UnoColor, string> = {
	RED: colors.unoRed,
	YELLOW: colors.unoYellow,
	GREEN: colors.unoGreen,
	BLUE: colors.unoBlue,
};

const COLOR_LABEL: Record<UnoColor, string> = {
	RED: 'Vermelho',
	YELLOW: 'Amarelo',
	GREEN: 'Verde',
	BLUE: 'Azul',
};

function cardGlyph(card: UnoCard): string {
	switch (card.kind) {
		case 'SKIP':
			return '⊘';
		case 'REVERSE':
			return '⇄';
		case 'DRAW_TWO':
			return '+2';
		case 'WILD':
			return '★';
		case 'WILD_DRAW_FOUR':
			return '+4';
		default:
			return String(card.value ?? 0);
	}
}

function UnoFace({ card, small = false }: { card: UnoCard; small?: boolean }) {
	const face = card.color ? COLOR_HEX[card.color] : colors.unoWild;
	const ink = card.color ? COLOR_HEX[card.color] : colors.unoWild;

	return (
		<View
			accessibilityLabel={`Carta ${cardLabel(card)}${card.color ? ` ${colorName(card.color)}` : ''}`}
			style={{ backgroundColor: face, width: small ? 44 : 56, height: small ? 62 : 80 }}
			className="rounded-xl items-center justify-center border border-black/25 overflow-hidden"
		>
			<View
				style={{
					backgroundColor: colors.unoCardFace,
					width: '80%',
					height: '48%',
					transform: [{ rotate: '-18deg' }],
				}}
				className="rounded-full items-center justify-center"
			>
				{isWild(card) ? (
					<View
						className="flex-row flex-wrap"
						style={{ width: small ? 18 : 24, height: small ? 18 : 24 }}
					>
						{COLOR_ORDER.map((color) => (
							<View
								key={color}
								style={{
									backgroundColor: COLOR_HEX[color],
									width: small ? 9 : 12,
									height: small ? 9 : 12,
								}}
							/>
						))}
					</View>
				) : (
					<Text
						style={{ color: ink }}
						className={`font-black ${small ? 'text-base' : 'text-2xl'}`}
					>
						{cardGlyph(card)}
					</Text>
				)}
			</View>

			<Text
				style={{ color: colors.unoCardFace }}
				className={`absolute top-0.5 left-1.5 font-black ${small ? 'text-[7px]' : 'text-[9px]'}`}
			>
				{cardGlyph(card)}
			</Text>
			<Text
				style={{ color: colors.unoCardFace }}
				className={`absolute bottom-0.5 right-1.5 font-black ${small ? 'text-[7px]' : 'text-[9px]'}`}
			>
				{cardGlyph(card)}
			</Text>
		</View>
	);
}

function UnoBack({ small = false }: { small?: boolean }) {
	return (
		<View
			style={{ backgroundColor: colors.unoWild, width: small ? 26 : 56, height: small ? 37 : 80 }}
			className="rounded-lg border border-pastel-lavender/40 items-center justify-center"
		>
			<Text
				style={{ transform: [{ rotate: '-18deg' }] }}
				className={`text-pastel-lavender font-black ${small ? 'text-[6px]' : 'text-xs'}`}
			>
				UNO
			</Text>
		</View>
	);
}

function ColorPicker({ visible, onPick }: { visible: boolean; onPick: (color: UnoColor) => void }) {
	return (
		<Modal visible={visible} transparent animationType="fade">
			<View className="flex-1 bg-black/70 items-center justify-center px-6">
				<View className="w-full max-w-sm bg-space-surface border border-space-border rounded-3xl p-5">
					<Text className="text-slate-100 text-lg font-extrabold text-center">Escolha a cor</Text>
					<Text className="text-slate-400 text-xs text-center mt-1 mb-4">
						A mesa passa a exigir essa cor até alguém jogar outro coringa.
					</Text>
					<View className="flex-row flex-wrap justify-center gap-3">
						{COLOR_ORDER.map((color) => (
							<Pressable
								key={color}
								onPress={() => onPick(color)}
								accessibilityRole="button"
								accessibilityLabel={`Escolher ${COLOR_LABEL[color]}`}
								className="items-center gap-2 active:opacity-75"
							>
								<View
									style={{
										backgroundColor: COLOR_HEX[color],
										borderColor: colors.unoCardFace,
									}}
									className="w-14 h-14 rounded-2xl border-2"
								/>
								<Text className="text-slate-200 text-[11px] font-bold">
									{COLOR_LABEL[color]}
								</Text>
							</Pressable>
						))}
					</View>
				</View>
			</View>
		</Modal>
	);
}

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

						<Pressable
							onPress={restart}
							className="bg-space-surface border border-pastel-lavender/40 px-4 py-2 rounded-xl active:opacity-75"
						>
							<Text className="text-pastel-lavender font-bold text-xs">↻ Reiniciar</Text>
						</Pressable>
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
					<View className="bg-space-surface/80 border-2 border-space-border rounded-3xl px-4 py-3 mt-3">
						<View className="items-center">
							<Text className="text-slate-400 text-[10px] font-bold tracking-widest mb-2">
								BOT · {game.hands.BOT.length}{' '}
								{game.hands.BOT.length === 1 ? 'CARTA' : 'CARTAS'}
							</Text>
							<View className="flex-row justify-center items-center gap-1">
								{game.hands.BOT.slice(0, 8).map((card) => (
									<UnoBack key={card.id} small />
								))}
								{game.hands.BOT.length > 8 && (
									<View className="h-[37px] px-1.5 rounded-lg bg-space-deep border border-pastel-lavender/40 items-center justify-center">
										<Text className="text-pastel-lavender font-black text-[10px]">+{game.hands.BOT.length - 8}</Text>
									</View>
								)}
							</View>
						</View>

						<View className="h-px bg-space-border my-3" />

						<View className="flex-row items-center justify-center gap-5">
							<Pressable
								onPress={() => setGame((prev) => playerDraw(prev))}
								disabled={!canDraw}
								className={`items-center gap-1.5 ${canDraw ? 'active:opacity-75' : 'opacity-50'}`}
							>
								<View
									style={{ backgroundColor: colors.unoWild }}
									className="w-14 h-20 rounded-xl border-2 border-pastel-sky items-center justify-center"
								>
									<Text className="text-pastel-sky font-black text-xs">
										{game.deck.length}
									</Text>
								</View>
								<Text className="text-slate-400 text-[10px] font-bold">MONTE</Text>
							</Pressable>

							<View className="items-center gap-1.5">
								<UnoFace card={mesa} />
								<Text className="text-slate-400 text-[10px] font-bold">MESA</Text>
							</View>

							<View className="items-center gap-1.5">
								<View
									style={{ borderColor: COLOR_HEX[game.activeColor] }}
									className="w-14 h-20 rounded-xl bg-space-deep border-2 items-center justify-center"
								>
									<View
										style={{ backgroundColor: COLOR_HEX[game.activeColor] }}
										className="w-8 h-8 rounded-full"
									/>
								</View>
								<Text className="text-slate-400 text-[10px] font-bold">COR</Text>
							</View>
						</View>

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

							<View className="flex-row flex-wrap justify-center gap-2">
								{game.hands.PLAYER.map((card) => {
									const allowed =
										playerTurn &&
										canPlayCard(game, card) &&
										(!game.drawnCardId || game.drawnCardId === card.id);

									return (
										<Pressable
											key={card.id}
											onPress={() =>
												setGame((prev) =>
													playerPlayCard(prev, card.id)
												)
											}
											disabled={!allowed}
											accessibilityRole="button"
											accessibilityLabel={`Jogar ${cardLabel(card)}`}
											style={{
												borderWidth: 2,
												borderRadius: 16,
												borderColor: allowed ? `${colors.unoCardFace}CC` : 'transparent',
											}}
											className={allowed ? 'active:opacity-75' : 'opacity-60'}
										>
											<UnoFace card={card} />
										</Pressable>
									);
								})}
							</View>
						</View>
					</View>

					<Text className="text-slate-500 text-[10px] font-semibold text-center mt-3">
						Melhor de {UNO_MATCH_HANDS} mãos · +4 só com a mão sem a cor da mesa
					</Text>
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

				<ColorPicker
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
