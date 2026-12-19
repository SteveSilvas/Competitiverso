import {
	BoardData,
	GamePhase,
	countShipsRemaining,
	formatCoord,
	generateRandomBoard,
	chooseBotTarget,
	processAttack,
} from '@/engines/batalha-naval/batalhaNavalEngine';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { BackButton } from '@/components/BackButton';
import { BatalhaBoard, BatalhaFleet, BatalhaLegend } from '@/components/BatalhaBoards';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { colors } from '@/theme/colors';

export default function BatalhaNavalScreen() {
	const [playerBoard, setPlayerBoard] = useState<BoardData>(generateRandomBoard);
	const [enemyBoard, setEnemyBoard] = useState<BoardData>(generateRandomBoard);
	const [phase, setPhase] = useState<GamePhase>('playing');
	const [statusLog, setStatusLog] = useState<string>(
		'Toque no radar inimigo para disparar!'
	);
	const [turnCount, setTurnCount] = useState<number>(1);

	const resetGame = useCallback(() => {
		setPlayerBoard(generateRandomBoard());
		setEnemyBoard(generateRandomBoard());
		setPhase('playing');
		setTurnCount(1);
		setStatusLog('Nova frota posicionada. Sua vez de atacar!');
	}, []);

	const handlePlayerAttack = (row: number, col: number) => {
		if (phase !== 'playing') return;

		const playerMove = processAttack(enemyBoard, row, col);
		if (!playerMove.result.valid) return;

		setEnemyBoard(playerMove.updatedBoard);

		if (playerMove.result.gameOver) {
			setPhase('victory');
			setStatusLog('VITÓRIA! Você afundou toda a frota inimiga.');
			return;
		}

		const botTarget = chooseBotTarget(playerBoard);
		const botMove = processAttack(playerBoard, botTarget.r, botTarget.c);
		setPlayerBoard(botMove.updatedBoard);

		if (botMove.result.gameOver) {
			setPhase('defeat');
			setStatusLog('DERROTA! Sua frota foi completamente destruída.');
			return;
		}

		const playerFeedback = playerMove.result.sunkShip
			? `Você afundou o ${playerMove.result.sunkShip.name}!`
			: playerMove.result.hit
				? `Você acertou em ${formatCoord(row, col)}!`
				: `Você errou em ${formatCoord(row, col)}.`;

		const botFeedback = botMove.result.sunkShip
			? `Inimigo afundou seu ${botMove.result.sunkShip.name} (${formatCoord(botTarget.r, botTarget.c)}).`
			: botMove.result.hit
				? `Inimigo acertou seu navio em ${formatCoord(botTarget.r, botTarget.c)}!`
				: `Inimigo atirou na água (${formatCoord(botTarget.r, botTarget.c)}).`;

		setStatusLog(`${playerFeedback}\n${botFeedback}`);
		setTurnCount((prev) => prev + 1);
	};

	const resultMessage =
		phase === 'victory'
			? 'Vitória! A frota inimiga foi a pique 🎉'
			: phase === 'defeat'
				? 'Derrota! Sua frota foi destruída 💀'
				: null;

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-8">
				{/* Topo: Voltar e reiniciar */}
				<View className="flex-row items-center justify-between">
					<BackButton />

					<View className="flex-row gap-2">
						<Pressable
							onPress={() => router.push('/batalha-naval/online')}
							className="bg-space-surface border border-pastel-lavender/40 px-4 py-2 rounded-xl active:opacity-75"
						>
							<Text className="text-pastel-lavender font-bold text-xs">📶 Online</Text>
						</Pressable>

						<Pressable
							onPress={resetGame}
							className="bg-space-surface border border-pastel-lavender/40 px-4 py-2 rounded-xl active:opacity-75"
						>
							<Text className="text-pastel-lavender font-bold text-xs">↻ Reiniciar</Text>
						</Pressable>
					</View>
				</View>

				<Text className="text-slate-100 text-2xl font-extrabold text-center mt-3">
					Batalha Naval
				</Text>

				{/* Jogador da vez */}
				<TurnBanner
					className="mt-3"
					color={
						phase === 'victory'
							? colors.pastelMint
							: phase === 'defeat'
								? colors.pastelCoral
								: colors.pastelSky
					}
					icon={phase === 'playing' ? '◎' : '★'}
					label={
						phase === 'victory' ? 'Você venceu' : phase === 'defeat' ? 'Frota destruída' : 'Seu ataque'
					}
					hint={statusLog}
					kicker={phase === 'playing' ? undefined : 'FIM DE JOGO'}
					meta={`Tiro ${turnCount}`}
				/>

				{resultMessage && (
					<View
						className={`mt-3 rounded-2xl px-4 py-3 border ${phase === 'victory'
								? 'bg-pastel-mint/15 border-pastel-mint'
								: 'bg-pastel-coral/15 border-pastel-coral'
							}`}
					>
						<Text className="text-slate-100 font-extrabold text-center text-sm">
							{resultMessage}
						</Text>
					</View>
				)}

				{/* Radar inimigo */}
				<View className="flex-row items-center justify-between mt-4 mb-2">
					<Text className="text-pastel-sky font-extrabold text-xs tracking-wider">
						RADAR INIMIGO
					</Text>
					<Text className="text-slate-400 text-[11px] font-semibold">
						{countShipsRemaining(enemyBoard)} navios restantes
					</Text>
				</View>

				<BatalhaBoard
					grid={enemyBoard.grid}
					radar
					disabled={phase !== 'playing'}
					onAttack={handlePlayerAttack}
				/>

				<BatalhaFleet ships={enemyBoard.ships} tone="sky" />

				{/* Sua frota */}
				<View className="flex-row items-center justify-between mt-4 mb-2">
					<Text className="text-pastel-mint font-extrabold text-xs tracking-wider">
						SUA FROTA
					</Text>
					<Text className="text-slate-400 text-[11px] font-semibold">
						{countShipsRemaining(playerBoard)} navios restantes
					</Text>
				</View>

				<BatalhaBoard grid={playerBoard.grid} radar={false} />

				<BatalhaFleet ships={playerBoard.ships} tone="mint" />

				<BatalhaLegend />

				<Pressable
					onPress={resetGame}
					className="w-full bg-pastel-lavender py-4 rounded-2xl items-center active:opacity-85 mt-4"
				>
					<Text className="text-space-deep font-extrabold text-base">
						{phase === 'playing' ? 'Reiniciar Tabuleiro' : 'Jogar Novamente'}
					</Text>
				</Pressable>

				<VictoryModal
					visible={phase !== 'playing'}
					outcome={phase === 'victory' ? 'win' : 'loss'}
					title={phase === 'victory' ? 'Você venceu!' : 'Frota destruída'}
					subtitle={phase === 'victory' ? 'Toda a frota inimiga foi afundada' : 'O bot afundou toda a sua frota'}
					detail={`${turnCount} tiros disparados`}
					primaryLabel="Nova Partida"
					onPrimary={resetGame}
				/>
			</View>
		</ScreenContainer>
	);
}
