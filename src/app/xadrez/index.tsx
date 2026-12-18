import {
	Color,
	FILES,
	GameState,
	Move,
	PieceType,
	Pos,
	chooseBotMove,
	createInitialChessState,
	getLegalMoves,
	isGameOver,
	makeMove,
	materialScore,
	squareName,
	undoLastMove,
} from '@/engines/xadrez/xadrezEngine';
import { colors } from '@/theme/colors';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';

const GLYPHS: Record<PieceType, string> = {
	k: '♚',
	q: '♛',
	r: '♜',
	b: '♝',
	n: '♞',
	p: '♟',
};

const PIECE_NAMES: Record<PieceType, string> = {
	k: 'Rei',
	q: 'Dama',
	r: 'Torre',
	b: 'Bispo',
	n: 'Cavalo',
	p: 'Peão',
};

function pieceTextStyle(color: Color) {
	return color === 'w'
		? {
			color: colors.textPrimary,
			textShadowColor: `${colors.spaceDeep}AA`,
			textShadowOffset: { width: 0, height: 1 },
			textShadowRadius: 2,
		}
		: { color: colors.spaceDeep };
}

export default function XadrezScreen() {
	const [game, setGame] = useState<GameState>(createInitialChessState);
	const [selected, setSelected] = useState<Pos | null>(null);
	const [vsBot, setVsBot] = useState<boolean>(true);
	const [promotion, setPromotion] = useState<Move[] | null>(null);

	const legalTargets = useMemo(() => {
		const targets = new Map<string, Move[]>();
		if (!selected) return targets;

		for (const move of getLegalMoves(game, selected)) {
			const key = `${move.to.r}:${move.to.c}`;
			targets.set(key, [...(targets.get(key) ?? []), move]);
		}

		return targets;
	}, [game, selected]);

	// Resposta do Bot (pretas)
	useEffect(() => {
		if (!vsBot || game.turn !== 'b' || isGameOver(game)) return;

		const timer = setTimeout(() => {
			const move = chooseBotMove(game);
			if (move) setGame((prev) => makeMove(prev, move));
		}, 400);

		return () => clearTimeout(timer);
	}, [game, vsBot]);

	const applyMove = (move: Move) => {
		setGame((prev) => makeMove(prev, move));
		setSelected(null);
		setPromotion(null);
	};

	const handleSquarePress = (r: number, c: number) => {
		if (promotion || isGameOver(game)) return;
		if (vsBot && game.turn === 'b') return;

		const options = legalTargets.get(`${r}:${c}`);
		if (selected && options && options.length > 0) {
			if (options.length > 1) {
				setPromotion(options);
				return;
			}
			applyMove(options[0]);
			return;
		}

		const piece = game.board[r][c];
		if (piece && piece.color === game.turn) {
			setSelected({ r, c });
			return;
		}

		setSelected(null);
	};

	const handleUndo = () => {
		if (game.moveHistory.length === 0) return;

		let next = undoLastMove(game);
		if (vsBot && next.turn !== 'w' && next.moveHistory.length > 0) {
			next = undoLastMove(next);
		}

		setGame(next);
		setSelected(null);
		setPromotion(null);
	};

	const handleReset = () => {
		setGame(createInitialChessState());
		setSelected(null);
		setPromotion(null);
	};

	const toggleMode = () => {
		setVsBot((prev) => !prev);
		handleReset();
	};

	const statusText = (() => {
		switch (game.status) {
			case 'checkmate':
				return game.winner === 'w'
					? 'Xeque-mate! As brancas venceram 🎉'
					: 'Xeque-mate! As pretas venceram 🤖';
			case 'stalemate':
				return 'Afogamento: empate 🤝';
			case 'draw':
				if (game.drawReason === 'material') return 'Empate por material insuficiente';
				if (game.drawReason === 'fifty-moves') return 'Empate pela regra dos 50 lances';
				return 'Empate por repetição de posição';
			case 'check':
				return 'Xeque! Proteja o rei.';
			default:
				return 'Toque numa peça para ver os lances.';
		}
	})();

	const advantage = materialScore(game.board, 'w') - materialScore(game.board, 'b');
	const advantageLabel = advantage === 0 ? 'material igual' : `${advantage > 0 ? 'brancas +' : 'pretas +'}${Math.abs(advantage / 100).toFixed(1)}`;

	const movePairs = (() => {
		const labels = game.moveHistory.map((move) => {
			const suffix = move.promotion ? `=${move.promotion.toUpperCase()}` : '';
			return `${squareName(move.from)}${squareName(move.to)}${suffix}`;
		});

		const pairs: string[] = [];
		for (let i = 0; i < labels.length; i += 2) {
			pairs.push(`${i / 2 + 1}. ${labels[i]}${labels[i + 1] ? ` ${labels[i + 1]}` : ''}`);
		}

		return pairs.slice(-6);
	})();

	const lastMove = game.lastMove;
	const checkedKing = (() => {
		if (game.status !== 'check' && game.status !== 'checkmate') return null;
		const color = game.turn;
		for (let r = 0; r < 8; r++) {
			for (let c = 0; c < 8; c++) {
				const piece = game.board[r][c];
				if (piece && piece.type === 'k' && piece.color === color) return `${r}:${c}`;
			}
		}
		return null;
	})();

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-md self-center px-4 pt-4 pb-8">
				{/* Topo: Voltar, Modo e Reiniciar */}
				<View className="flex-row items-center justify-between">
					<Pressable
						onPress={() => router.back()}
						className="bg-space-surface border border-space-border px-3.5 py-2 rounded-xl active:opacity-75"
					>
						<Text className="text-slate-200 font-semibold text-xs">← Voltar</Text>
					</Pressable>

					<View className="flex-row gap-2">
						<Pressable
							onPress={toggleMode}
							className="bg-space-surface border border-pastel-lavender/40 px-3 py-2 rounded-xl active:opacity-75"
						>
							<Text className="text-pastel-lavender font-bold text-xs">
								{vsBot ? '🤖 Contra Bot' : '👥 2 Jogadores'}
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

				<Text className="text-slate-100 text-2xl font-extrabold text-center mt-3">Xadrez</Text>

				{/* Jogador da vez + vantagem material */}
				<TurnBanner
					className="mt-3"
					color={game.turn === 'w' ? colors.pastelLilac : colors.pastelLavender}
					icon={game.turn === 'w' ? '♔' : '♚'}
					label={game.turn === 'w' ? 'Brancas jogam' : 'Pretas jogam'}
					hint={statusText}
					meta={advantageLabel}
					kicker={
						game.status === 'check'
							? 'XEQUE'
							: game.status !== 'playing'
								? 'FIM DE JOGO'
								: undefined
					}
					muted={vsBot && game.turn === 'b' && game.status === 'playing'}
				/>

				{/* Tabuleiro 8x8 */}
				<View className="relative w-full max-w-[420px] self-center mt-3 rounded-2xl overflow-hidden border-2 border-space-border">
					{game.board.map((rowCells, r) => (
						<View key={r} className="flex-row">
							{rowCells.map((piece, c) => {
								const isLight = (r + c) % 2 === 0;
								const key = `${r}:${c}`;
								const isSelected = selected?.r === r && selected?.c === c;
								const isTarget = legalTargets.has(key);
								const isLastFrom = lastMove?.from.r === r && lastMove?.from.c === c;
								const isLastTo = lastMove?.to.r === r && lastMove?.to.c === c;
								const isChecked = checkedKing === key;

								return (
									<Pressable
										key={c}
										onPress={() => handleSquarePress(r, c)}
										accessibilityRole="button"
										accessibilityLabel={`${squareName({ r, c })}${piece ? ` ${PIECE_NAMES[piece.type]}` : ''}`}
										className={`flex-1 aspect-square items-center justify-center ${isLight ? 'bg-board-light' : 'bg-board-dark'
											} active:opacity-90`}
									>
										{(isLastFrom || isLastTo) && (
											<View className="absolute inset-0 bg-pastel-peach/40" />
										)}
										{isChecked && <View className="absolute inset-0 bg-pastel-coral/70" />}
										{isSelected && (
											<View className="absolute inset-0 border-[3px] border-pastel-peach" />
										)}

										{piece && (
											<Text
												style={pieceTextStyle(piece.color)}
												className="text-[30px] leading-[34px]"
											>
												{GLYPHS[piece.type]}
											</Text>
										)}

										{isTarget && !piece && (
											<View className="w-2.5 h-2.5 rounded-full bg-space-deep/45" />
										)}
										{isTarget && piece && (
											<View className="absolute inset-[3px] rounded-md border-[3px] border-space-deep/45" />
										)}

										{c === 0 && (
											<Text className="absolute top-0.5 left-1 text-[9px] font-bold text-space-deep/45">
												{8 - r}
											</Text>
										)}
										{r === 7 && (
											<Text className="absolute bottom-0.5 right-1 text-[9px] font-bold text-space-deep/45">
												{FILES[c]}
											</Text>
										)}
									</Pressable>
								);
							})}
						</View>
					))}

					{/* Escolha da peça na promoção */}
					{promotion && (
						<View className="absolute inset-0 bg-space-deep/85 items-center justify-center">
							<Text className="text-slate-100 font-bold text-sm mb-3">
								Promover peão em:
							</Text>
							<View className="flex-row gap-3">
								{promotion.map((move) => (
									<Pressable
										key={move.promotion}
										onPress={() => applyMove(move)}
										className="w-14 h-14 rounded-xl bg-space-surface border border-pastel-lavender items-center justify-center active:opacity-70"
									>
										<Text style={pieceTextStyle('w')} className="text-[30px] leading-[34px]">
											{GLYPHS[move.promotion ?? 'q']}
										</Text>
									</Pressable>
								))}
							</View>
						</View>
					)}
				</View>

				{/* Últimos lances */}
				<View className="mt-3 bg-space-surface border border-space-border rounded-2xl px-3 py-2">
					<View className="flex-row items-center justify-between mb-1">
						<Text className="text-slate-400 font-bold text-[10px] tracking-wider">
							ÚLTIMOS LANCES
						</Text>
						<Text className="text-slate-500 font-semibold text-[10px]">
							{game.moveHistory.length} no total
						</Text>
					</View>
					<Text className="text-slate-200 font-semibold text-[11px] leading-[16px]">
						{movePairs.length > 0 ? movePairs.join('   ') : 'A partida ainda não começou'}
					</Text>
				</View>

				{/* Ações */}
				<View className="flex-row gap-3 mt-3">
					<Pressable
						onPress={handleUndo}
						disabled={game.moveHistory.length === 0}
						className={`flex-1 py-3.5 rounded-2xl items-center border ${game.moveHistory.length === 0
							? 'bg-space-surface border-space-border opacity-50'
							: 'bg-space-surface border-pastel-sky/50 active:opacity-75'
							}`}
					>
						<Text className="text-pastel-sky font-bold text-sm">↶ Desfazer</Text>
					</Pressable>

					<Pressable
						onPress={handleReset}
						className="flex-1 bg-pastel-lavender py-3.5 rounded-2xl items-center active:opacity-85"
					>
						<Text className="text-space-deep font-extrabold text-sm">
							{isGameOver(game) ? 'Jogar Novamente' : 'Nova Partida'}
						</Text>
					</Pressable>
				</View>

				<VictoryModal
					visible={isGameOver(game)}
					outcome={
						game.status === 'checkmate'
							? vsBot
								? game.winner === 'w'
									? 'win'
									: 'loss'
								: 'win'
							: 'draw'
					}
					accentColor={
						game.status !== 'checkmate' || vsBot || !game.winner
							? undefined
							: game.winner === 'w'
								? colors.boardLight
								: colors.textSecondary
					}
					kicker={vsBot ? undefined : 'FIM DE JOGO'}
					title={
						game.status !== 'checkmate'
							? 'Empate'
							: vsBot
								? game.winner === 'w'
									? 'Você venceu!'
									: 'O bot venceu'
								: game.winner === 'w'
									? 'Brancas venceram'
									: 'Pretas venceram'
					}
					subtitle={
						game.status === 'checkmate'
							? 'Xeque-mate'
							: game.status === 'stalemate'
								? 'Afogamento: o rei não tem lances legais'
								: statusText
					}
					detail={`${game.moveHistory.length} lances jogados`}
					onPrimary={handleReset}
				/>
			</View>
		</ScreenContainer>
	);
}
