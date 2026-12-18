import {
	chooseBotPawn,
	COLOR_LABELS,
	createInitialLudoState,
	getMovablePawns,
	getPawnGridCoord,
	LudoColor,
	LudoState,
	MAIN_TRACK_COORDS,
	movePawn,
	Pawn,
	rollDice,
	SAFE_GLOBAL_INDICES,
} from '@/engines/ludo/ludoEngine';
import { router } from 'expo-router';
import { useViewportSize } from '@/hooks/useViewportSize';
import { useEffect, useState } from 'react';
import {
	Pressable,
	Text,
	View,
} from 'react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';

const COLOR_HEX: Record<LudoColor, string> = {
	CORAL: '#F4A29E',
	MINT: '#B5EAD7',
	SKY: '#A2D2FF',
	LAVENDER: '#C7CEEA',
};

// Define a cor de fundo de cada célula do grid 15x15
function getCellBackground(row: number, col: number): {
	bg: string;
	isSafeStar: boolean;
	isCenter: boolean;
} {
	// Centro 3x3 (linhas 6..8, colunas 6..8)
	if (row >= 6 && row <= 8 && col >= 6 && col <= 8) {
		return { bg: '#262D3D', isSafeStar: false, isCenter: true };
	}

	// Bases dos 4 cantos (6x6)
	if (row <= 5 && col <= 5) return { bg: '#B5EAD733', isSafeStar: false, isCenter: false }; // MINT
	if (row <= 5 && col >= 9) return { bg: '#A2D2FF33', isSafeStar: false, isCenter: false }; // SKY
	if (row >= 9 && col <= 5) return { bg: '#F4A29E33', isSafeStar: false, isCenter: false }; // CORAL
	if (row >= 9 && col >= 9) return { bg: '#C7CEEA33', isSafeStar: false, isCenter: false }; // LAVENDER

	// Corredores finais coloridos
	if (col === 7 && row >= 9 && row <= 13) return { bg: '#F4A29E66', isSafeStar: false, isCenter: false };
	if (row === 7 && col >= 1 && col <= 5) return { bg: '#B5EAD766', isSafeStar: false, isCenter: false };
	if (col === 7 && row >= 1 && row <= 5) return { bg: '#A2D2FF66', isSafeStar: false, isCenter: false };
	if (row === 7 && col >= 9 && col <= 13) return { bg: '#C7CEEA66', isSafeStar: false, isCenter: false };

	// Casas de saída coloridas
	if (row === 13 && col === 6) return { bg: '#F4A29E88', isSafeStar: true, isCenter: false };
	if (row === 6 && col === 1) return { bg: '#B5EAD788', isSafeStar: true, isCenter: false };
	if (row === 1 && col === 8) return { bg: '#A2D2FF88', isSafeStar: true, isCenter: false };
	if (row === 8 && col === 13) return { bg: '#C7CEEA88', isSafeStar: true, isCenter: false };

	// Verifica se é uma das casas seguras com estrela
	const trackIdx = MAIN_TRACK_COORDS.findIndex(([r, c]) => r === row && c === col);
	const isSafeStar = trackIdx !== -1 && SAFE_GLOBAL_INDICES.includes(trackIdx);

	return { bg: '#1D222D', isSafeStar, isCenter: false };
}

export default function LudoScreen() {
	const { width, height } = useViewportSize();
	const [playerCount, setPlayerCount] = useState<2 | 4>(4);
	const [game, setGame] = useState<LudoState>(() => createInitialLudoState(4));

	const currentColor = game.turnOrder[game.currentTurnIndex];
	const isHumanTurn = currentColor === 'CORAL';
	const movablePawns = getMovablePawns(game);

	// Automação dos turnos dos Bots
	useEffect(() => {
		if (game.winner || isHumanTurn) return;

		const timer = setTimeout(() => {
			if (!game.hasRolled) {
				setGame((prev) => rollDice(prev));
			} else {
				const chosenId = chooseBotPawn(game);
				if (chosenId !== -1) {
					setGame((prev) => movePawn(prev, chosenId));
				}
			}
		}, 550);

		return () => clearTimeout(timer);
	}, [game, isHumanTurn]);

	// Se o jogador humano só tiver 1 jogada possível após rolar o dado, pode clicar no peão ou no botão
	const handleSelectPawn = (pawn: Pawn) => {
		if (!isHumanTurn || !game.hasRolled || pawn.color !== 'CORAL') return;
		if (!movablePawns.some((m) => m.id === pawn.id)) return;
		setGame((prev) => movePawn(prev, pawn.id));
	};

	const handleTogglePlayers = () => {
		const nextCount = playerCount === 4 ? 2 : 4;
		setPlayerCount(nextCount);
		setGame(createInitialLudoState(nextCount));
	};

	const handleReset = () => {
		setGame(createInitialLudoState(playerCount));
	};

	// Mapeia todos os peões ativos para suas coordenadas (row, col)
	const pawnsByCoord = new Map<string, Pawn[]>();
	for (const color of game.turnOrder) {
		for (const pawn of game.pawns[color]) {
			const [r, c] = getPawnGridCoord(pawn);
			const key = `${r}-${c}`;
			const existing = pawnsByCoord.get(key) ?? [];
			existing.push(pawn);
			pawnsByCoord.set(key, existing);
		}
	}

	// Tamanho máximo do tabuleiro quadrado adaptado à tela
	const boardSize = Math.max(0, Math.min(width - 24, height * 0.56, 520));

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-2xl self-center px-3 pt-3 pb-5 justify-between items-center">
				{/* Topo: Voltar, Modo 2/4 Jogadores e Reiniciar */}
				<View className="w-full flex-row items-center justify-between">
					<Pressable
						onPress={() => router.back()}
						className="bg-space-surface border border-space-border px-3.5 py-2 rounded-xl active:opacity-75"
					>
						<Text className="text-slate-200 font-semibold text-xs">← Voltar</Text>
					</Pressable>

					<View className="flex-row gap-2">
						<Pressable
							onPress={handleTogglePlayers}
							className="bg-space-surface border border-pastel-lavender/40 px-3 py-2 rounded-xl active:opacity-75"
						>
							<Text className="text-pastel-lavender font-bold text-xs">
								👥 {playerCount} Jogadores
							</Text>
						</Pressable>

						<Pressable
							onPress={handleReset}
							className="bg-space-surface border border-space-border px-3 py-2 rounded-xl active:opacity-75"
						>
							<Text className="text-slate-300 font-bold text-xs">↻ Reiniciar</Text>
						</Pressable>
					</View>
				</View>

				{/* Jogador da vez */}
				<TurnBanner
					className="mt-3"
					color={COLOR_HEX[currentColor]}
					label={game.winner ? `${COLOR_LABELS[game.winner]} venceu` : COLOR_LABELS[currentColor]}
					hint={
						game.winner
							? 'Partida encerrada'
							: isHumanTurn && game.hasRolled && movablePawns.length > 0
								? 'Toque em um peão destacado para mover'
								: game.lastAction
					}
					kicker={game.winner ? 'FIM DE JOGO' : undefined}
					meta={game.hasRolled && game.diceValue ? `Dado ${game.diceValue}` : undefined}
					muted={!isHumanTurn && !game.winner}
				/>

				{/* Tabuleiro 15x15 */}
				<View
					style={{ width: boardSize, height: boardSize }}
					className="bg-space-surface border-2 border-space-border rounded-2xl overflow-hidden p-1"
				>
					{Array.from({ length: 15 }).map((_, row) => (
						<View key={row} className="flex-1 flex-row">
							{Array.from({ length: 15 }).map((__, col) => {
								const { bg, isSafeStar, isCenter } = getCellBackground(row, col);
								const cellPawns = pawnsByCoord.get(`${row}-${col}`) ?? [];

								return (
									<View
										key={col}
										style={{ backgroundColor: bg }}
										className="flex-1 border-[0.5px] border-space-border/60 items-center justify-center"
									>
										{isCenter && row === 7 && col === 7 && (
											<Text className="text-[10px]">🏆</Text>
										)}

										{isSafeStar && cellPawns.length === 0 && (
											<Text className="text-slate-400/70 text-[9px]">★</Text>
										)}

										{/* Renderiza os peões nesta casa */}
										{cellPawns.length > 0 && (
											<View className="flex-row flex-wrap items-center justify-center w-full h-full">
												{cellPawns.map((pawn) => {
													const canMove =
														isHumanTurn &&
														pawn.color === 'CORAL' &&
														movablePawns.some((m) => m.id === pawn.id);

													return (
														<Pressable
															key={`${pawn.color}-${pawn.id}`}
															onPress={() => handleSelectPawn(pawn)}
															disabled={!canMove}
															style={{
																backgroundColor: COLOR_HEX[pawn.color],
																width: cellPawns.length > 1 ? '46%' : '76%',
																height: cellPawns.length > 1 ? '46%' : '76%',
															}}
															className={`rounded-full items-center justify-center ${canMove
																	? 'border-2 border-white scale-110'
																	: 'border border-space-deep'
																}`}
														/>
													);
												})}
											</View>
										)}
									</View>
								);
							})}
						</View>
					))}
				</View>

				{/* Painel Inferior: Jogadores e Dado */}
				<View className="w-full bg-space-surface border border-space-border rounded-2xl p-3 flex-row items-center justify-between">
					{/* Rolagem da vez */}
					<View className="flex-1 pr-3">
						<Text className="text-slate-400 text-[11px] font-bold uppercase tracking-wider mb-1">
							Rolagem
						</Text>
						<Text className="text-slate-100 font-extrabold text-sm">
							{game.hasRolled && game.diceValue ? `Dado ${game.diceValue}` : 'Role o dado'}
						</Text>
						<Text className="text-slate-400 text-[11px] font-semibold mt-1">
							{game.hasRolled
								? 'Escolha um peão destacado para mover'
								: isHumanTurn
									? 'Toque no dado para rolar'
									: 'Aguardando o dado do bot'}
						</Text>
					</View>

					{/* Botão do Dado / Nova Partida */}
					{game.winner ? (
						<Pressable
							onPress={handleReset}
							className="bg-pastel-lavender px-5 py-3.5 rounded-xl active:opacity-85"
						>
							<Text className="text-space-deep font-extrabold text-xs">
								Nova Partida
							</Text>
						</Pressable>
					) : (
						<Pressable
							onPress={() => setGame((prev) => rollDice(prev))}
							disabled={!isHumanTurn || game.hasRolled}
							className={`px-5 py-3 rounded-xl flex-row items-center gap-2.5 ${isHumanTurn && !game.hasRolled
									? 'bg-pastel-coral active:scale-95'
									: 'bg-space-bg border border-space-border opacity-60'
								}`}
						>
							<Text className="text-xl">🎲</Text>
							<View>
								<Text
									className={`font-black text-base ${isHumanTurn && !game.hasRolled ? 'text-space-deep' : 'text-slate-200'
										}`}
								>
									{game.diceValue ?? 'Rolar'}
								</Text>
							</View>
						</Pressable>
					)}
				</View>

				<VictoryModal
					visible={Boolean(game.winner)}
					outcome={game.winner === 'CORAL' ? 'win' : 'loss'}
					title={game.winner === 'CORAL' ? 'Você venceu!' : `${game.winner ? COLOR_LABELS[game.winner] : ''} venceu`}
					subtitle="Todos os peões chegaram ao centro"
					detail={game.lastAction}
					primaryLabel="Nova Partida"
					onPrimary={handleReset}
				/>
			</View>
		</ScreenContainer>
	);
}