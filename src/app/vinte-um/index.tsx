import {
	createVinteUmState,
	dealerStep,
	handTotal,
	playerHit,
	playerStand,
	startNextRound,
	VinteUmState,
	VINTE_UM_MATCH_POINTS,
} from '@/engines/vinte-um/vinteUmEngine';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { BackButton } from '@/components/BackButton';
import { BlackjackHand } from '@/components/BlackjackTable';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { colors } from '@/theme/colors';

export default function VinteUmScreen() {
	const [game, setGame] = useState<VinteUmState>(createVinteUmState);

	useEffect(() => {
		if (game.phase !== 'DEALER') return;

		const timer = setTimeout(() => setGame((prev) => dealerStep(prev)), 800);
		return () => clearTimeout(timer);
	}, [game]);

	const playerCanAct = game.phase === 'PLAYER';
	const dealerHidden = game.phase === 'PLAYER';
	const dealerTotal = handTotal(game.dealerHand).total;
	const dealerVisibleTotal = handTotal(game.dealerHand.slice(0, 1)).total;

	const getStatus = () => {
		if (game.matchWinner) {
			return game.matchWinner === 'PLAYER'
				? `Você venceu a partida por ${game.playerScore} x ${game.dealerScore}!`
				: `A banca venceu a partida por ${game.dealerScore} x ${game.playerScore}.`;
		}

		if (game.phase === 'DEALER') return game.lastAction || 'A banca está jogando...';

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
								onPress={() => router.push('/vinte-um/online')}
								className="bg-space-surface border border-pastel-lavender/40 px-4 py-2 rounded-xl active:opacity-75"
							>
								<Text className="text-pastel-lavender font-bold text-xs">📶 Online</Text>
							</Pressable>

							<Pressable
								onPress={() => setGame(createVinteUmState())}
								className="bg-space-surface border border-pastel-lavender/40 px-4 py-2 rounded-xl active:opacity-75"
							>
								<Text className="text-pastel-lavender font-bold text-xs">↻ Reiniciar</Text>
							</Pressable>
						</View>
					</View>

					<View className="items-center mt-3">
						<Text className="text-slate-100 text-2xl font-extrabold mb-1">21</Text>
						<Text className="text-slate-500 text-[11px] font-semibold mb-3">
							Chegue perto de 21 sem estourar
						</Text>

						<View className="flex-row w-full gap-3">
							<View className="flex-1 bg-space-surface border border-pastel-rose/40 rounded-2xl p-3 items-center">
								<Text className="text-pastel-rose font-extrabold text-xs">VOCÊ</Text>
								<Text className="text-slate-100 text-xl font-black mt-1">{game.playerScore}</Text>
							</View>

							<View className="flex-1 bg-space-surface border border-pastel-mint/40 rounded-2xl p-3 items-center">
								<Text className="text-pastel-mint font-extrabold text-xs">BANCA</Text>
								<Text className="text-slate-100 text-xl font-black mt-1">{game.dealerScore}</Text>
							</View>

							<View className="flex-1 bg-space-surface border border-space-border rounded-2xl p-3 items-center">
								<Text className="text-slate-400 font-extrabold text-xs">RODADA</Text>
								<Text className="text-slate-100 text-xl font-black mt-1">{game.round}</Text>
							</View>
						</View>
					</View>

					<TurnBanner
						className="mt-3"
						color={
							game.phase === 'DEALER' || game.matchWinner === 'DEALER' ? colors.pastelMint : colors.pastelRose
						}
						icon={game.phase === 'DEALER' ? '🤖' : '♠'}
						label={
							game.matchWinner
								? game.matchWinner === 'PLAYER'
									? 'Você venceu a partida'
									: 'A banca venceu a partida'
								: game.phase === 'DEALER'
									? 'Banca jogando'
									: game.phase === 'ROUND_END'
										? 'Fim da rodada'
										: 'Sua vez'
						}
						hint={getStatus()}
						kicker={
							game.matchWinner ? 'FIM DE JOGO' : game.phase === 'ROUND_END' ? 'RODADA ENCERRADA' : undefined
						}
						muted={game.phase === 'DEALER' || Boolean(game.matchWinner)}
					/>

					{/* Mesa: mão da banca em cima, mão do jogador embaixo */}
					<View className="bg-space-surface/80 border-2 border-space-border rounded-3xl px-4 py-3">
						<BlackjackHand
							label="Banca"
							hand={game.dealerHand}
							hideAfterFirst={dealerHidden}
							tone="mint"
							shownTotal={dealerHidden ? dealerVisibleTotal : dealerTotal}
						/>

						<View className="h-px bg-space-border my-3" />

						<BlackjackHand label="Você" hand={game.playerHand} tone="rose" />
					</View>

					<View className="flex-row items-center justify-between mt-3">
						<Text className="text-slate-300 font-bold text-xs">
							Primeiro a {VINTE_UM_MATCH_POINTS} rodadas vence
						</Text>
						<Text className="text-slate-500 text-[11px] font-semibold">Empates: {game.draws}</Text>
					</View>
				</ScrollView>

				<View className="pt-3">
					{playerCanAct && (
						<View className="flex-row gap-3">
							<Pressable
								onPress={() => setGame((prev) => playerHit(prev))}
								className="flex-1 bg-pastel-mint py-3 rounded-2xl items-center active:opacity-80"
							>
								<Text className="text-space-deep font-extrabold text-sm">Pedir carta</Text>
							</Pressable>
							<Pressable
								onPress={() => setGame((prev) => playerStand(prev))}
								className="flex-1 bg-space-surface border border-pastel-coral py-3 rounded-2xl items-center active:opacity-80"
							>
								<Text className="text-pastel-coral font-extrabold text-sm">Parar</Text>
							</Pressable>
						</View>
					)}

					{game.phase === 'DEALER' && (
						<View className="bg-space-surface border border-space-border py-3 rounded-2xl items-center">
							<Text className="text-slate-400 font-bold text-sm">Banca jogando...</Text>
						</View>
					)}

					{game.phase === 'ROUND_END' && (
						<Pressable
							onPress={() => setGame((prev) => startNextRound(prev))}
							className="bg-pastel-lavender py-3 rounded-2xl items-center active:opacity-80"
						>
							<Text className="text-space-deep font-extrabold text-sm">Próxima Rodada</Text>
						</Pressable>
					)}

					{game.matchWinner && (
						<Pressable
							onPress={() => setGame(createVinteUmState())}
							className="bg-pastel-lavender py-3 rounded-2xl items-center active:opacity-80"
						>
							<Text className="text-space-deep font-extrabold text-sm">Nova Partida</Text>
						</Pressable>
					)}
				</View>

				<VictoryModal
					visible={Boolean(game.matchWinner)}
					outcome={game.matchWinner === 'PLAYER' ? 'win' : 'loss'}
					title={game.matchWinner === 'PLAYER' ? 'Você venceu!' : 'A banca venceu'}
					subtitle={`Placar final ${game.playerScore} × ${game.dealerScore}`}
					detail={game.lastAction}
					primaryLabel="Nova Partida"
					onPrimary={() => setGame(createVinteUmState())}
				/>
			</View>
		</ScreenContainer>
	);
}
