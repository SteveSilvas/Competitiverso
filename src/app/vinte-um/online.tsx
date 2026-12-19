import { BlackjackHand } from '@/components/BlackjackTable';
import { BluetoothHeader } from '@/components/BluetoothHeader';
import { NearbyLobby } from '@/components/NearbyLobby';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { VINTE_UM_MATCH_POINTS } from '@/engines/vinte-um/vinteUmEngine';
import { DuelSeat, DuelState, RoundResult } from '@/engines/vinte-um/vinteUmDuelEngine';
import {
	PROTOCOL_VERSION,
	ROOM_SERVICE,
	VinteUmView,
	applyRemoteHit,
	applyRemoteNextRound,
	applyRemoteStand,
	buildView,
	createMatch,
	decodeMessage,
	encodeMessage,
} from '@/net/vinteUmProtocol';
import { useNearbyRoom } from '@/net/useNearbyRoom';
import { colors } from '@/theme/colors';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

const RESULT_LABEL: Record<RoundResult, string> = {
	WIN: 'levou',
	LOSS: 'perdeu',
	PUSH: 'empatou',
};

export default function VinteUmOnlineScreen() {
	// O host guarda as duas mãos; o convidado recebe só a mão dele.
	const [game, setGame] = useState<DuelState>(createMatch);
	const [remoteView, setRemoteView] = useState<VinteUmView>(() => buildView(createMatch(), 'GUEST'));
	const [notice, setNotice] = useState<string | null>(null);

	const gameRef = useRef(game);

	const room = useNearbyRoom({
		roomName: ROOM_SERVICE,
		onMessage: (text) => handleMessage(text),
		onConnected: (_peer, seat) => {
			setNotice(null);
			if (seat === 'HOST') publish(createMatch());
		},
		onDisconnected: () => setNotice('O oponente saiu da partida.'),
	});

	const isHost = room.seat === 'HOST';
	const mySeat: DuelSeat = room.seat;
	const view = isHost ? buildView(game, 'HOST') : remoteView;
	const opponentName = room.peer?.name ?? 'Oponente';
	const myTurn = view.phase === 'PLAYERS' && view.turn === mySeat && view.myStatus === 'PLAYING';
	const roundOver = view.phase === 'ROUND_END';
	const matchOver = Boolean(view.matchWinner);
	const myResult = view.roundResults[mySeat];

	function publish(next: DuelState) {
		gameRef.current = next;
		setGame(next);
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'VIEW', view: buildView(next, 'GUEST') }));
	}

	function handleMessage(text: string) {
		const message = decodeMessage(text);
		if (!message) return;

		if (!isHost) {
			if (message.t === 'VIEW') setRemoteView(message.view);
			return;
		}

		const current = gameRef.current;
		switch (message.t) {
			case 'HIT': {
				const next = applyRemoteHit(current, 'GUEST');
				if (next) publish(next);
				break;
			}
			case 'STAND': {
				const next = applyRemoteStand(current, 'GUEST');
				if (next) publish(next);
				break;
			}
			case 'NEXT_ROUND': {
				const next = applyRemoteNextRound(current);
				if (next) publish(next);
				break;
			}
			case 'RESTART':
				publish(createMatch());
				break;
			default:
				break;
		}
	}

	function hitAsMe() {
		if (!myTurn) return;
		if (isHost) {
			const next = applyRemoteHit(gameRef.current, 'HOST');
			if (next) publish(next);
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'HIT' }));
	}

	function standAsMe() {
		if (!myTurn) return;
		if (isHost) {
			const next = applyRemoteStand(gameRef.current, 'HOST');
			if (next) publish(next);
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'STAND' }));
	}

	function requestNextRound() {
		if (isHost) {
			const next = applyRemoteNextRound(gameRef.current);
			if (next) publish(next);
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'NEXT_ROUND' }));
	}

	function requestRestart() {
		if (isHost) {
			publish(createMatch());
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'RESTART' }));
	}

	const status = (() => {
		if (matchOver) {
			return view.matchWinner === mySeat
				? `Você venceu a partida por ${view.scores[mySeat]} x ${view.scores[mySeat === 'HOST' ? 'GUEST' : 'HOST']}.`
				: `${opponentName} venceu a partida.`;
		}
		if (roundOver) {
			if (myResult === 'WIN') return 'Você levou a rodada.';
			if (myResult === 'LOSS') return `${opponentName} levou a rodada.`;
			return 'Rodada empatada.';
		}
		if (view.myStatus === 'STOOD') return 'Você parou. Aguardando o oponente.';
		if (!myTurn) return `${opponentName} está jogando…`;
		return view.lastAction;
	})();

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-6">
				<BluetoothHeader connected={room.phase === 'CONNECTED'} onLeave={room.leave} />

				{room.phase !== 'CONNECTED' ? (
					<NearbyLobby
						phase={room.phase}
						peers={room.peers}
						error={room.error ?? notice}
						supported={room.supported}
						onHost={room.host}
						onJoin={room.join}
						onConnect={room.connect}
						onCancel={room.leave}
					/>
				) : (
					<ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
						<View className="items-center mt-3">
							<Text className="text-slate-100 text-2xl font-extrabold mb-1">21</Text>
							<Text className="text-slate-500 text-[11px] font-semibold mb-3">
								Chegue perto de 21 sem estourar
							</Text>

							<View className="flex-row w-full gap-3">
								<View className="flex-1 bg-space-surface border border-pastel-rose/40 rounded-2xl p-3 items-center">
									<Text className="text-pastel-rose font-extrabold text-xs">VOCÊ</Text>
									<Text className="text-slate-100 text-xl font-black mt-1">
										{view.scores[mySeat]}
									</Text>
								</View>

								<View className="flex-1 bg-space-surface border border-pastel-mint/40 rounded-2xl p-3 items-center">
									<Text
										className="text-pastel-mint font-extrabold text-xs"
										numberOfLines={1}
										style={{ maxWidth: '100%' }}
									>
										{opponentName.toUpperCase()}
									</Text>
									<Text className="text-slate-100 text-xl font-black mt-1">
										{view.scores[mySeat === 'HOST' ? 'GUEST' : 'HOST']}
									</Text>
								</View>

								<View className="flex-1 bg-space-surface border border-space-border rounded-2xl p-3 items-center">
									<Text className="text-slate-400 font-extrabold text-xs">RODADA</Text>
									<Text className="text-slate-100 text-xl font-black mt-1">{view.round}</Text>
								</View>
							</View>
						</View>

						<TurnBanner
							className="mt-3"
							color={myTurn ? colors.pastelRose : colors.pastelMint}
							icon={myTurn ? '♠' : '📶'}
							label={
								matchOver
									? 'Fim de jogo'
									: roundOver
										? 'Fim da rodada'
										: myTurn
											? 'Sua vez'
											: `${opponentName} joga`
							}
							hint={status}
							kicker={matchOver ? 'FIM DE JOGO' : roundOver ? 'RODADA ENCERRADA' : undefined}
							muted={!myTurn}
						/>

						<View className="bg-space-surface/80 border-2 border-space-border rounded-3xl px-4 py-3 mt-3">
							<BlackjackHand
								label="Banca"
								hand={view.dealerHand}
								hideAfterFirst={view.dealerTotal === null}
								tone="mint"
								shownTotal={view.dealerTotal}
							/>

							<View className="h-px bg-space-border my-3" />

							<BlackjackHand label="Você" hand={view.myHand} tone="rose" />

							<View className="h-px bg-space-border my-3" />

							<View className="items-center">
								<Text className="text-slate-400 text-[10px] font-bold tracking-widest mb-1">
									{opponentName.toUpperCase()} · {view.theirHandCount}{' '}
									{view.theirHandCount === 1 ? 'CARTA' : 'CARTAS'}
								</Text>
								<Text className="text-pastel-mint font-black text-lg">
									{view.theirTotal === null
										? 'escondido'
										: `${view.theirTotal}${view.theirStatus === 'BUSTED' ? ' (estourou)' : ''}`}
								</Text>
								{roundOver && view.roundResults[mySeat === 'HOST' ? 'GUEST' : 'HOST'] && (
									<Text className="text-slate-400 text-[11px] font-semibold mt-1">
										{RESULT_LABEL[view.roundResults[mySeat === 'HOST' ? 'GUEST' : 'HOST'] as RoundResult]} a
										rodada
									</Text>
								)}
							</View>
						</View>

						<View className="flex-row items-center justify-between mt-3">
							<Text className="text-slate-300 font-bold text-xs">
								Primeiro a {VINTE_UM_MATCH_POINTS} rodadas vence
							</Text>
							<Text className="text-slate-500 text-[11px] font-semibold">
								{room.peer ? `com ${room.peer.name}` : 'Conectando…'}
							</Text>
						</View>
					</ScrollView>
				)}

				{room.phase === 'CONNECTED' && (
					<View className="pt-3">
						{myTurn && (
							<View className="flex-row gap-3">
								<Pressable
									onPress={hitAsMe}
									className="flex-1 bg-pastel-mint py-3 rounded-2xl items-center active:opacity-80"
								>
									<Text className="text-space-deep font-extrabold text-sm">Pedir carta</Text>
								</Pressable>
								<Pressable
									onPress={standAsMe}
									className="flex-1 bg-space-surface border border-pastel-coral py-3 rounded-2xl items-center active:opacity-80"
								>
									<Text className="text-pastel-coral font-extrabold text-sm">Parar</Text>
								</Pressable>
							</View>
						)}

						{!myTurn && !roundOver && (
							<View className="bg-space-surface border border-space-border py-3 rounded-2xl items-center">
								<Text className="text-slate-400 font-bold text-sm">
									{view.myStatus === 'BUSTED' ? 'Você estourou — aguardando' : `${opponentName} jogando...`}
								</Text>
							</View>
						)}

						{roundOver && (
							<Pressable
								onPress={requestNextRound}
								className="bg-pastel-lavender py-3 rounded-2xl items-center active:opacity-80"
							>
								<Text className="text-space-deep font-extrabold text-sm">Próxima Rodada</Text>
							</Pressable>
						)}

						{matchOver && (
							<Pressable
								onPress={requestRestart}
								className="bg-pastel-lavender py-3 rounded-2xl items-center active:opacity-80"
							>
								<Text className="text-space-deep font-extrabold text-sm">Nova Partida</Text>
							</Pressable>
						)}
					</View>
				)}

				<VictoryModal
					visible={matchOver}
					outcome={view.matchWinner === mySeat ? 'win' : 'loss'}
					title={view.matchWinner === mySeat ? 'Você venceu!' : `${opponentName} venceu`}
					subtitle={`Placar final ${view.scores[mySeat]} × ${view.scores[mySeat === 'HOST' ? 'GUEST' : 'HOST']}`}
					detail={status}
					primaryLabel="Nova Partida"
					onPrimary={requestRestart}
				/>
			</View>
		</ScreenContainer>
	);
}
