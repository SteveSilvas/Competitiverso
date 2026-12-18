import {
	BoardData,
	COL_LABELS,
	CellState,
	FLEET_CONFIG,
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
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { colors } from '@/theme/colors';

const LEGEND = [
	{ symbol: '💥', label: 'Acerto' },
	{ symbol: '•', label: 'Água' },
	{ symbol: '🚢', label: 'Navio' },
];

function cellClassName(cell: CellState, isEnemy: boolean): string {
	if (cell === 'hit') return 'bg-pastel-coral border-pastel-coral';
	if (cell === 'miss') return 'bg-space-bg border-space-border';
	if (!isEnemy && cell === 'ship') return 'bg-pastel-mint border-pastel-mint';
	return 'bg-space-deep border-space-border';
}

function cellSymbol(cell: CellState, isEnemy: boolean): string {
	if (cell === 'hit') return '💥';
	if (cell === 'miss') return '•';
	if (!isEnemy && cell === 'ship') return '🚢';
	return '';
}

interface BoardProps {
	board: BoardData;
	isEnemy: boolean;
	phase: GamePhase;
	onAttack?: (row: number, col: number) => void;
}

function Board({ board, isEnemy, phase, onAttack }: BoardProps) {
	return (
		<View className="w-full max-w-[360px] self-center bg-space-surface border border-space-border rounded-2xl p-2">
			<View className="flex-row pl-5 mb-1">
				{COL_LABELS.map((label) => (
					<Text
						key={label}
						className="flex-1 text-center text-[10px] font-bold text-slate-400"
					>
						{label}
					</Text>
				))}
			</View>

			{board.grid.map((rowCells, rIdx) => (
				<View key={rIdx} className="flex-row items-center mb-[3px]">
					<Text className="w-5 text-center text-[10px] font-bold text-slate-400">
						{rIdx + 1}
					</Text>

					{rowCells.map((cell, cIdx) => {
						const alreadyShot = cell === 'hit' || cell === 'miss';
						const disabled = !isEnemy || phase !== 'playing' || alreadyShot;

						return (
							<Pressable
								key={`${rIdx}-${cIdx}`}
								onPress={() => onAttack?.(rIdx, cIdx)}
								disabled={disabled}
								accessibilityRole="button"
								accessibilityLabel={`${isEnemy ? 'Radar' : 'Sua frota'} ${formatCoord(rIdx, cIdx)}`}
								accessibilityState={{ disabled }}
								className={`flex-1 aspect-square mr-[3px] rounded-[5px] border items-center justify-center ${cellClassName(
									cell,
									isEnemy
								)} ${isEnemy && !disabled ? 'active:opacity-60' : ''}`}
							>
								<Text className="text-[11px] leading-[13px]">{cellSymbol(cell, isEnemy)}</Text>
							</Pressable>
						);
					})}
				</View>
			))}
		</View>
	);
}

export default function BatalhaNavalScreen() {
	const [playerBoard, setPlayerBoard] = useState<BoardData>(generateRandomBoard);
	const [enemyBoard, setEnemyBoard] = useState<BoardData>(generateRandomBoard);
	const [phase, setPhase] = useState<GamePhase>('playing');
	const [statusLog, setStatusLog] = useState<string>(
		'Toque no radar inimigo para disparar!'
	);
	const [turnCount, setTurnCount] = useState<number>(1);
	const [sunkEnemyShips, setSunkEnemyShips] = useState<string[]>([]);

	const resetGame = useCallback(() => {
		setPlayerBoard(generateRandomBoard());
		setEnemyBoard(generateRandomBoard());
		setPhase('playing');
		setTurnCount(1);
		setSunkEnemyShips([]);
		setStatusLog('Nova frota posicionada. Sua vez de atacar!');
	}, []);

	const handlePlayerAttack = (row: number, col: number) => {
		if (phase !== 'playing') return;

		const playerMove = processAttack(enemyBoard, row, col);
		if (!playerMove.result.valid) return;

		setEnemyBoard(playerMove.updatedBoard);

		if (playerMove.result.sunkShip) {
			const sunkId = playerMove.result.sunkShip.id;
			setSunkEnemyShips((prev) => (prev.includes(sunkId) ? prev : [...prev, sunkId]));
		}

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
					<Pressable
						onPress={() => router.back()}
						className="bg-space-surface border border-space-border px-4 py-2 rounded-xl active:opacity-75"
					>
						<Text className="text-slate-200 font-semibold text-sm">← Voltar</Text>
					</Pressable>

					<Pressable
						onPress={resetGame}
						className="bg-space-surface border border-pastel-lavender/40 px-4 py-2 rounded-xl active:opacity-75"
					>
						<Text className="text-pastel-lavender font-bold text-xs">↻ Reiniciar</Text>
					</Pressable>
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

				<Board board={enemyBoard} isEnemy phase={phase} onAttack={handlePlayerAttack} />

				<View className="flex-row flex-wrap gap-1.5 mt-2 mb-1">
					{FLEET_CONFIG.map((ship) => {
						const sunk = sunkEnemyShips.includes(ship.id);
						return (
							<View
								key={ship.id}
								className={`px-2 py-1 rounded-lg border ${sunk
										? 'bg-space-bg border-space-border opacity-60'
										: 'bg-space-surface border-pastel-sky/40'
									}`}
							>
								<Text
									className={`text-[10px] font-bold ${sunk ? 'text-slate-500 line-through' : 'text-slate-200'}`}
								>
									{ship.name} ({ship.size})
								</Text>
							</View>
						);
					})}
				</View>

				{/* Sua frota */}
				<View className="flex-row items-center justify-between mt-4 mb-2">
					<Text className="text-pastel-mint font-extrabold text-xs tracking-wider">
						SUA FROTA
					</Text>
					<Text className="text-slate-400 text-[11px] font-semibold">
						{countShipsRemaining(playerBoard)} navios restantes
					</Text>
				</View>

				<Board board={playerBoard} isEnemy={false} phase={phase} />

				<View className="flex-row flex-wrap gap-1.5 mt-2">
					{playerBoard.ships.map((ship) => (
						<View
							key={ship.id}
							className={`px-2 py-1 rounded-lg border ${ship.sunk
									? 'bg-space-bg border-space-border opacity-60'
									: 'bg-space-surface border-pastel-mint/40'
								}`}
						>
							<Text
								className={`text-[10px] font-bold ${ship.sunk ? 'text-slate-500 line-through' : 'text-slate-200'}`}
							>
								{ship.name} {ship.hits}/{ship.size}
							</Text>
						</View>
					))}
				</View>

				{/* Legenda */}
				<View className="flex-row justify-center gap-4 mt-4">
					{LEGEND.map((item) => (
						<View key={item.label} className="flex-row items-center gap-1.5">
							<Text className="text-[11px]">{item.symbol}</Text>
							<Text className="text-slate-400 text-[10px] font-semibold">{item.label}</Text>
						</View>
					))}
				</View>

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
