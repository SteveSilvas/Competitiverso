import type { NearbyPeer } from '@/net/nearbyTypes';
import type { RoomPhase } from '@/net/useNearbyRoom';
import { Pressable, Text, View } from 'react-native';

interface NearbyLobbyProps {
	phase: RoomPhase;
	peers: NearbyPeer[];
	error: string | null;
	supported: boolean;
	onHost: () => void;
	onJoin: () => void;
	onConnect: (peer: NearbyPeer) => void;
	onCancel: () => void;
}

/**
 * Lobby da partida por Bluetooth, igual em todos os jogos: abrir sala, procurar
 * aparelhos, aceitar a conexão e explicar o que fazer quando o modo não existe
 * (web). A partida em si fica na tela de cada jogo.
 */
export function NearbyLobby({
	phase,
	peers,
	error,
	supported,
	onHost,
	onJoin,
	onConnect,
	onCancel,
}: NearbyLobbyProps) {
	if (!supported) {
		return (
			<View className="flex-1 w-full items-center justify-center gap-3 px-4">
				<Text className="text-4xl">📶</Text>
				<Text className="text-slate-100 font-extrabold text-base text-center">
					Partida por Bluetooth só no app Android
				</Text>
				<Text className="text-slate-400 text-xs text-center leading-5">
					Aqui no navegador o jogo roda normal contra o bot ou em 2 jogadores no mesmo
					celular. Para jogar cada um no seu aparelho, abra o app instalado.
				</Text>
			</View>
		);
	}

	if (phase === 'HOSTING') {
		return (
			<View className="flex-1 w-full items-center justify-center gap-3 px-4">
				<Text className="text-4xl">📡</Text>
				<Text className="text-slate-100 font-extrabold text-base text-center">Sala aberta</Text>
				<Text className="text-slate-400 text-xs text-center leading-5">
					No outro celular, toque em “Entrar em uma sala”. Mantenha as duas telas abertas e
					os aparelhos perto um do outro.
				</Text>
				<CancelButton onPress={onCancel} />
			</View>
		);
	}

	if (phase === 'SEARCHING' || phase === 'CONNECTING') {
		const searching = phase === 'SEARCHING';
		return (
			<View className="flex-1 w-full items-center justify-start gap-3 pt-8 px-2">
				<Text className="text-4xl">{searching ? '🔎' : '🔗'}</Text>
				<Text className="text-slate-100 font-extrabold text-base text-center">
					{searching ? 'Procurando celulares…' : 'Conectando…'}
				</Text>
				<Text className="text-slate-400 text-xs text-center leading-5 px-2">
					{searching
						? 'Peça para o outro jogador criar a sala. Os aparelhos precisam estar a poucos metros.'
						: 'Aceitando a conexão com o outro celular.'}
				</Text>

				{searching && peers.length > 0 && (
					<View className="w-full gap-2 mt-2">
						{peers.map((peer) => (
							<Pressable
								key={peer.peerId}
								onPress={() => onConnect(peer)}
								className="w-full bg-space-surface border border-pastel-lavender/40 rounded-2xl px-4 py-3 flex-row items-center justify-between active:opacity-75"
							>
								<Text className="text-slate-100 font-bold text-sm flex-1" numberOfLines={1}>
									{peer.name}
								</Text>
								<Text className="text-pastel-lavender font-bold text-xs">Conectar</Text>
							</Pressable>
						))}
					</View>
				)}

				{error && <Text className="text-pastel-rose text-xs text-center px-2">{error}</Text>}
				<CancelButton onPress={onCancel} />
			</View>
		);
	}

	if (phase === 'ERROR') {
		return (
			<View className="flex-1 w-full items-center justify-center gap-3 px-4">
				<Text className="text-4xl">⚠️</Text>
				<Text className="text-slate-100 font-extrabold text-base text-center">
					Não foi possível abrir a conexão
				</Text>
				<Text className="text-pastel-rose text-xs text-center leading-5">
					{error ?? 'Verifique se o Bluetooth está ligado e se as permissões foram concedidas.'}
				</Text>
				<CancelButton label="Tentar de novo" onPress={onCancel} />
			</View>
		);
	}

	return (
		<View className="flex-1 w-full items-center justify-center gap-3 px-2">
			<Text className="text-4xl">👥</Text>
			<Text className="text-slate-100 font-extrabold text-base text-center">
				Um celular por jogador
			</Text>
			<Text className="text-slate-400 text-xs text-center leading-5 px-2">
				A conexão é direta entre os aparelhos, sem internet. Cada um vê o tabuleiro na própria
				tela e só pode mexer na sua vez.
			</Text>

			<Pressable
				onPress={onHost}
				className="w-full bg-pastel-lavender py-3.5 rounded-2xl items-center active:opacity-85 mt-2"
			>
				<Text className="text-space-deep font-extrabold text-sm">Criar sala</Text>
			</Pressable>

			<Pressable
				onPress={onJoin}
				className="w-full bg-space-surface border border-pastel-lavender/40 py-3.5 rounded-2xl items-center active:opacity-75"
			>
				<Text className="text-pastel-lavender font-bold text-sm">Entrar em uma sala</Text>
			</Pressable>

			{error && <Text className="text-pastel-rose text-xs text-center px-2">{error}</Text>}
		</View>
	);
}

function CancelButton({ label = 'Cancelar', onPress }: { label?: string; onPress: () => void }) {
	return (
		<Pressable
			onPress={onPress}
			className="bg-space-surface border border-space-border px-4 py-2.5 rounded-xl active:opacity-75 mt-1"
		>
			<Text className="text-slate-300 font-bold text-xs">{label}</Text>
		</Pressable>
	);
}
