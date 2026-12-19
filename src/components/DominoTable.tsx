import { DominoTile } from '@/engines/domino/dominoEngine';
import { ComponentRef, useRef } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

export interface DominoTableProps {
	board: DominoTile[];
	leftEnd: number | null;
	rightEnd: number | null;
	/** Peça que encaixa nas duas pontas e está esperando a escolha do lado. */
	pendingTile?: DominoTile | null;
	onChooseSide?: (side: 'LEFT' | 'RIGHT') => void;
	/** Texto mostrado com a mesa vazia. */
	emptyHint?: string;
}

/** Pedra na mesa: dobre em pé, as outras deitadas. */
function TableTile({ tile }: { tile: DominoTile }) {
	if (tile.left === tile.right) {
		return (
			<View className="w-10 h-20 bg-slate-100 rounded-lg border-2 border-pastel-lavender items-center justify-between py-1.5 mx-1">
				<Text className="text-space-deep font-black text-base">{tile.left}</Text>
				<View className="w-6 h-0.5 bg-slate-400" />
				<Text className="text-space-deep font-black text-base">{tile.right}</Text>
			</View>
		);
	}

	return (
		<View className="w-20 h-10 bg-slate-100 rounded-lg border-2 border-space-border flex-row items-center justify-between px-2.5 mx-1">
			<Text className="text-space-deep font-black text-base">{tile.left}</Text>
			<View className="w-0.5 h-6 bg-slate-400" />
			<Text className="text-space-deep font-black text-base">{tile.right}</Text>
		</View>
	);
}

/** Mesa de dominó: pontas abertas, cadeia de pedras jogadas e escolha de ponta. */
export function DominoTable({
	board,
	leftEnd,
	rightEnd,
	pendingTile = null,
	onChooseSide,
	emptyHint = 'Toque em uma pedra abaixo para iniciar',
}: DominoTableProps) {
	const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

	return (
		<View className="flex-1 my-2 bg-space-surface/80 border-2 border-space-border rounded-3xl p-4 justify-between">
			<View className="flex-row justify-between items-center">
				<View className="bg-space-bg px-3 py-1 rounded-lg border border-space-border">
					<Text className="text-slate-400 text-xs font-semibold">
						Ponta Esq: <Text className="text-pastel-mint font-black">{leftEnd ?? '-'}</Text>
					</Text>
				</View>
				<Text className="text-slate-500 text-xs font-bold tracking-widest">
					MESA ({board.length}/28)
				</Text>
				<View className="bg-space-bg px-3 py-1 rounded-lg border border-space-border">
					<Text className="text-slate-400 text-xs font-semibold">
						Ponta Dir: <Text className="text-pastel-mint font-black">{rightEnd ?? '-'}</Text>
					</Text>
				</View>
			</View>

			<ScrollView
				ref={scrollRef}
				horizontal
				showsHorizontalScrollIndicator={false}
				contentContainerStyle={{
					alignItems: 'center',
					justifyContent: 'center',
					flexGrow: 1,
					paddingHorizontal: 16,
				}}
				onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
			>
				{board.length === 0 ? (
					<Text className="text-slate-500 text-sm font-medium">{emptyHint}</Text>
				) : (
					board.map((tile) => <TableTile key={tile.id} tile={tile} />)
				)}
			</ScrollView>

			{pendingTile && onChooseSide ? (
				<View className="bg-space-bg border border-pastel-lavender rounded-2xl p-3 flex-row items-center justify-between">
					<Text className="text-slate-200 text-xs font-bold">
						Encaixar [{pendingTile.left}|{pendingTile.right}] em qual ponta?
					</Text>
					<View className="flex-row gap-2">
						<Pressable
							onPress={() => onChooseSide('LEFT')}
							className="bg-pastel-mint px-3 py-1.5 rounded-lg"
						>
							<Text className="text-space-deep font-extrabold text-xs">← Esq ({leftEnd})</Text>
						</Pressable>
						<Pressable
							onPress={() => onChooseSide('RIGHT')}
							className="bg-pastel-sky px-3 py-1.5 rounded-lg"
						>
							<Text className="text-space-deep font-extrabold text-xs">Dir ({rightEnd}) →</Text>
						</Pressable>
					</View>
				</View>
			) : null}
		</View>
	);
}
