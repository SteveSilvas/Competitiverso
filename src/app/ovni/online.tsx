import { BluetoothHeader } from '@/components/BluetoothHeader';
import { GameSetupModal } from '@/components/GameSetupModal';
import { Hexagon } from '@/components/Hexagon';
import { OvniField } from '@/components/OvniField';
import { RoomGate } from '@/components/RoomGate';
import { ScreenContainer } from '@/components/ScreenContainer';
import { VictoryModal } from '@/components/VictoryModal';
import { OVNI_SHIPS, findOvniShip } from '@/constants/ovniShips';
import {
	OvniState,
	createOvniState,
	currentPhase,
	setOvniThrust,
	stepOvni,
	toggleOvniPause,
} from '@/engines/ovni/ovniEngine';
import { useViewportSize } from '@/hooks/useViewportSize';
import {
	OvniRun,
	PROTOCOL_VERSION,
	decodeMessage,
	encodeMessage,
	ovniDuelWinner,
	ovniRunFromState,
} from '@/net/ovniProtocol';
import { useRoomGame } from '@/net/room/useRoomGame';
import { colors } from '@/theme/colors';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GestureResponderEvent, Image, Platform, Pressable, Text, View } from 'react-native';

const FRAME_MS = 33;
/** Toque rápido segura o motor por este tempo: sem isso o disco nem sai do lugar. */
const MIN_THRUST_MS = 240;

/**
 * Ovni na sala. Não é um campo compartilhado: cada aparelho voa a própria
 * travessia com o motor local — o empuxo no dedo não pode depender da rede — e
 * os dois trocam só a contagem de colunas. Quem passar mais colunas vence,
 * completar a fase é a linha de chegada e bater encerra a corrida do lado.
 */
export default function OvniOnlineScreen() {
	const { width, height } = useViewportSize();
	const [game, setGame] = useState<OvniState>(() => createOvniState());
	const [shipId, setShipId] = useState(OVNI_SHIPS[0].id);
	const [pickedShipId, setPickedShipId] = useState(OVNI_SHIPS[0].id);
	const [setupVisible, setSetupVisible] = useState(false);
	/** Colunas do rival: sobem por `PROGRESS` e param no `DONE` dele. */
	const [rivalPassed, setRivalPassed] = useState(0);
	const [rivalRun, setRivalRun] = useState<OvniRun | null>(null);
	/** A sua corrida travada no fim: o resultado só existe quando as duas chegam. */
	const [myRun, setMyRun] = useState<OvniRun | null>(null);
	const [notice, setNotice] = useState<string | null>(null);

	const sendRef = useRef<(text: string) => void>(() => {});
	const sentPassed = useRef(-1);
	const sentDone = useRef(false);
	const callbacksRef = useRef({
		handleMessage: (_text: string) => {},
		onConnected: (_seat: 'HOST' | 'GUEST') => {},
		onResumed: () => {},
		onDisconnected: () => {},
	});

	const room = useRoomGame('ovni', {
		onMessage: (text) => callbacksRef.current.handleMessage(text),
		onConnected: (_peer, seat) => callbacksRef.current.onConnected(seat),
		onResumed: () => callbacksRef.current.onResumed(),
		onDisconnected: () => callbacksRef.current.onDisconnected(),
	});

	useEffect(() => {
		sendRef.current = room.send;
	}, [room.send]);

	const isHost = room.seat === 'HOST';
	const connected = room.phase === 'CONNECTED' && !room.abandoned;
	const rivalName = room.peer?.name ?? 'Rival';
	const ship = findOvniShip(shipId);
	const phase = currentPhase(game);
	const over = game.status === 'over';
	const cleared = game.result === 'clear';

	/** Corrida nova: zera a travessia dos dois lados e esquece o resultado anterior. */
	const resetRun = useCallback(() => {
		sentPassed.current = -1;
		sentDone.current = false;
		setMyRun(null);
		setRivalRun(null);
		setRivalPassed(0);
		setGame(createOvniState());
	}, []);

	/** O anfitrião abre a corrida: `START` é o único pacote que zera o rival. */
	const openDuel = useCallback(() => {
		resetRun();
		sendRef.current(encodeMessage({ v: PROTOCOL_VERSION, t: 'START' }));
	}, [resetRun]);

	const receiveProgress = useCallback((passed: number) => {
		setRivalPassed((current) => Math.max(current, passed));
	}, []);

	useEffect(() => {
		callbacksRef.current = {
			handleMessage: (text) => {
				const message = decodeMessage(text);
				if (!message) return;

				if (message.t === 'PROGRESS') {
					receiveProgress(message.passed);
					return;
				}
				if (message.t === 'DONE') {
					receiveProgress(message.run.passed);
					setRivalRun(message.run);
					return;
				}
				if (isHost && message.t === 'RESTART') {
					openDuel();
					return;
				}
				if (!isHost && message.t === 'START') resetRun();
			},
			onConnected: (seat) => {
				setNotice(null);
				// Cada conexão nova abre uma corrida, e quem manda o START é o anfitrião.
				if (seat === 'HOST') openDuel();
			},
			onResumed: () => {
				setNotice(null);
				// Quem voltou perdeu os pacotes do meio: o anfitrião reabre a corrida.
				if (isHost) openDuel();
			},
			onDisconnected: () => setNotice('O rival saiu da partida.'),
		};
	});

	// O disco anda sozinho: um quadro a cada 33 ms, como na partida local.
	useEffect(() => {
		if (game.status !== 'running') return;
		let last = Date.now();
		const timer = setInterval(() => {
			const now = Date.now();
			const dt = Math.min(0.05, (now - last) / 1000);
			last = now;
			setGame((state) => stepOvni(state, dt));
		}, FRAME_MS);
		return () => clearInterval(timer);
	}, [game.status]);

	// Só a contagem que muda vai para a rede: o rádio não precisa de 30 pacotes por segundo.
	const passed = game.passed;
	const flying = game.status !== 'idle';
	useEffect(() => {
		if (!connected || !flying || passed === sentPassed.current) return;
		sentPassed.current = passed;
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'PROGRESS', passed }));
	}, [connected, flying, passed, room]);

	// Fim da corrida deste lado: o `DONE` sai uma vez e a tela espera o do rival.
	const run = ovniRunFromState(game);
	useEffect(() => {
		if (!connected || !run || sentDone.current) return;
		sentDone.current = true;
		setMyRun(run);
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'DONE', run }));
	}, [connected, run, room]);

	const releaseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const thrustUntil = useRef(0);
	const pressing = useRef(false);

	const clearRelease = useCallback(() => {
		if (releaseTimer.current) {
			clearTimeout(releaseTimer.current);
			releaseTimer.current = null;
		}
	}, []);

	/** Qualquer toque na tela sobe; `pressing` segura a repetição e o motor liga uma vez só. */
	const pressStart = useCallback(() => {
		if (!connected) return;
		clearRelease();
		thrustUntil.current = Date.now() + MIN_THRUST_MS;
		if (pressing.current) return;
		pressing.current = true;
		setGame((state) => setOvniThrust(state, true));
	}, [clearRelease, connected]);

	/** Só desliga quando o último dedo sai: o toque curto continua valendo por `MIN_THRUST_MS`. */
	const pressEnd = useCallback(
		(event?: GestureResponderEvent) => {
			if ((event?.nativeEvent.touches?.length ?? 0) > 0) return;
			if (!pressing.current) return;
			pressing.current = false;
			clearRelease();
			const remaining = Math.max(0, thrustUntil.current - Date.now());
			releaseTimer.current = setTimeout(() => {
				releaseTimer.current = null;
				setGame((state) => setOvniThrust(state, false));
			}, remaining);
		},
		[clearRelease],
	);

	useEffect(() => clearRelease, [clearRelease]);

	// Teclado no navegador: espaço ou seta para cima, como na partida local.
	useEffect(() => {
		if (Platform.OS !== 'web' || setupVisible || !connected) return;

		const isThrustKey = (event: KeyboardEvent) =>
			event.code === 'Space' || event.key === ' ' || event.key === 'ArrowUp';
		function handleKeyDown(event: KeyboardEvent) {
			if (!isThrustKey(event)) return;
			event.preventDefault();
			if (event.repeat) return;
			pressStart();
		}
		function handleKeyUp(event: KeyboardEvent) {
			if (!isThrustKey(event)) return;
			event.preventDefault();
			pressEnd();
		}

		window.addEventListener('keydown', handleKeyDown);
		window.addEventListener('keyup', handleKeyUp);
		// Soltar o foco com a tecla apertada não pode deixar o motor ligado.
		const handleBlur = () => pressEnd();
		window.addEventListener('blur', handleBlur);
		return () => {
			window.removeEventListener('keydown', handleKeyDown);
			window.removeEventListener('keyup', handleKeyUp);
			window.removeEventListener('blur', handleBlur);
		};
	}, [connected, pressEnd, pressStart, setupVisible]);

	/** Revanche: o anfitrião abre a corrida; o convidado pede e espera o START. */
	function requestRestart() {
		if (isHost) {
			openDuel();
			return;
		}
		room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'RESTART' }));
	}

	function openSetup() {
		clearRelease();
		pressing.current = false;
		thrustUntil.current = 0;
		setPickedShipId(shipId);
		setSetupVisible(true);
	}

	const winner = myRun && rivalRun ? ovniDuelWinner(isHost ? myRun : rivalRun, isHost ? rivalRun : myRun) : null;
	const waiting = over && myRun !== null && rivalRun === null;
	const outcome = winner === null || winner === 'DRAW' ? 'draw' : winner === room.seat ? 'win' : 'loss';
	const primaryLabel = over
		? 'Revanche'
		: game.status === 'running'
			? 'Pausar'
			: game.status === 'paused'
				? 'Continuar'
				: 'Decolar';

	const status = over
		? waiting
			? `Aguardando ${rivalName}…`
			: cleared
				? 'Fase completada — o resultado está na tela.'
				: 'Bateu a nave — o resultado está na tela.'
		: `Corrida de ${phase.goal} colunas: quem passar mais vence.`;

	const fieldWidth = Math.max(240, Math.min(width - 40, 420));
	const fieldHeight = Math.max(260, Math.min(height - 300, fieldWidth * 1.55));

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			{/* A tela inteira é o controle: toque em qualquer ponto liga o motor. Os botões
			    continuam donos dos próprios cliques porque o responder é negociado de dentro
			    para fora. */}
			<View
				testID="ovni-tela"
				onTouchStart={pressStart}
				onTouchEnd={pressEnd}
				onTouchCancel={pressEnd}
				onStartShouldSetResponder={() => true}
				onResponderGrant={pressStart}
				onResponderRelease={pressEnd}
				onResponderTerminate={pressEnd}
				onResponderTerminationRequest={() => false}
				className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-6 justify-between"
			>
				<BluetoothHeader connected={connected} onLeave={room.leave} />

				{!connected ? (
					<RoomGate room={room} gameId="ovni" notice={notice} />
				) : (
					<>
						<View className="flex-row items-center justify-between mt-2">
							<View className="flex-row items-center gap-2">
								<View
									testID="ovni-colunas"
									className="bg-space-surface border border-pastel-lavender/40 rounded-xl px-3 py-1.5 flex-row items-center gap-1.5"
								>
									<Text className="text-slate-500 text-[9px] font-black tracking-widest">VOCÊ</Text>
									<Text className="text-pastel-lavender text-xs font-extrabold">
										{game.passed}/{phase.goal}
									</Text>
								</View>
								<View
									testID="ovni-rival"
									className="bg-space-surface border border-pastel-sky/40 rounded-xl px-3 py-1.5 flex-row items-center gap-1.5"
								>
									<Text className="text-slate-500 text-[9px] font-black tracking-widest">RIVAL</Text>
									<Text className="text-pastel-sky text-xs font-extrabold">{rivalPassed}</Text>
								</View>
							</View>
							{/* A nave é só sua: o rival voa com a que ele escolheu no aparelho dele. */}
							<Pressable
								onPress={openSetup}
								accessibilityRole="button"
								accessibilityLabel={`Trocar nave: ${ship.label}`}
								testID="ovni-nave"
								className="items-center active:opacity-75"
								style={{ width: 50 }}
							>
								<Hexagon width={42} color={ship.accent} fillOpacity={0.16} strokeWidth={1.4}>
									<Image source={ship.image} style={{ width: 26, height: 16 }} resizeMode="contain" />
								</Hexagon>
								<Text numberOfLines={1} className="font-bold mt-1 text-[9px]" style={{ color: ship.accent }}>
									{ship.label}
								</Text>
							</Pressable>
						</View>

						<View className="items-center mt-2">
							<View className="bg-space-surface border border-space-border rounded-xl px-3 py-1.5 flex-row items-center gap-2">
								<Text className="text-slate-500 text-[9px] font-black tracking-widest">FASE {phase.id}</Text>
								<Text className="text-pastel-lavender text-xs font-extrabold">{phase.name}</Text>
							</View>
						</View>

						<View
							accessible
							accessibilityRole="button"
							accessibilityLabel="Campo de jogo. Toque em qualquer lugar para subir, solte para cair."
							testID="ovni-campo"
							className="self-center"
						>
							<OvniField state={game} width={fieldWidth} height={fieldHeight} ship={ship.image} flame={ship.flame} />
						</View>

						<Text
							testID="ovni-status"
							className="text-center text-[11px] font-semibold mt-2"
							style={{ color: over ? colors.pastelRose : colors.textSecondary }}
						>
							{status}
						</Text>


						<View className="flex-row gap-3 mt-3">
							<Pressable
								onPress={() => {
									if (over) {
										requestRestart();
										return;
									}
									setGame((state) => toggleOvniPause(state));
								}}
								accessibilityRole="button"
								className="flex-1 bg-pastel-mint py-4 rounded-2xl items-center active:opacity-85"
							>
								<Text className="text-space-deep font-extrabold text-base">{primaryLabel}</Text>
							</Pressable>
							<Pressable
								onPress={requestRestart}
								accessibilityRole="button"
								className="px-5 py-4 rounded-2xl border border-space-border items-center justify-center active:opacity-75"
							>
								<Text className="text-slate-300 font-extrabold text-base">Reiniciar</Text>
							</Pressable>
						</View>
					</>
				)}

				<VictoryModal
					visible={winner !== null}
					outcome={outcome}
					accentColor={winner === null || winner === 'DRAW' ? undefined : winner === room.seat ? colors.win : colors.loss}
					kicker="FIM DA CORRIDA"
					title={
						winner === null || winner === 'DRAW'
							? 'Empate'
							: winner === room.seat
								? 'Você venceu!'
								: `${rivalName} venceu`
					}
					subtitle={`${myRun?.passed ?? 0} × ${rivalRun?.passed ?? 0} colunas · ${myRun?.score ?? 0} × ${rivalRun?.score ?? 0} pontos`}
					detail={
						winner === null || winner === 'DRAW'
							? 'Mesmas colunas e mesmos pontos: ninguém levou.'
							: winner === room.seat
								? 'Você foi mais longe na travessia.'
								: 'O rival foi mais longe desta vez. A revanche começa do zero.'
					}
					onPrimary={requestRestart}
				/>

				<GameSetupModal
					visible={setupVisible}
					kicker="A SUA NAVE"
					title="Escolha a sua nave"
					subtitle="A cor é só sua nesta corrida: o rival voa com a nave dele."
					options={OVNI_SHIPS}
					selectedId={pickedShipId}
					onSelect={setPickedShipId}
					confirmLabel="Travar esta nave"
					onConfirm={() => {
						setShipId(pickedShipId);
						setSetupVisible(false);
					}}
					onDismiss={() => setSetupVisible(false)}
					dismissLabel="Manter a atual"
					testID="ovni-setup"
				/>
			</View>
		</ScreenContainer>
	);
}
