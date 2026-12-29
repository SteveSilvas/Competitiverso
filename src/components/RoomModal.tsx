import { useWaitingGame } from '@/components/RoomGameBanner';
import { buildRoomLink, type LanRoomInfo } from '@/net/lanDiscovery';
import { useRoom } from '@/net/room/roomContext';
import { AUTO_RECONNECT_ATTEMPTS } from '@/net/room/roomTypes';
import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';

/**
 * Sala local (Bluetooth ou Wi-Fi): criar, entrar pelo código e acompanhar quem está dentro.
 * A conexão vive no `RoomProvider`, então fechar o modal não derruba a sala.
 */
export function RoomModal() {
	const room = useRoom();
	const [codeInput, setCodeInput] = useState('');
	const [showHint, setShowHint] = useState(false);
	const [addressInput, setAddressInput] = useState('');
	const [searchingNet, setSearchingNet] = useState(false);
	const [netRooms, setNetRooms] = useState<LanRoomInfo[]>([]);
	const [netScanDone, setNetScanDone] = useState(false);

	const waitingGame = useWaitingGame();
	const lan = room.transport === 'lan';
	const inRoom = room.phase === 'HOSTING' || room.phase === 'CONNECTED';
	const searching = room.phase === 'SEARCHING' || room.phase === 'CONNECTING';
	const full = room.participants.length >= room.maxParticipants;
	const reconnecting = room.canReconnect && !inRoom;

	const scanNetwork = async () => {
		setSearchingNet(true);
		setNetScanDone(false);
		try {
			setNetRooms(await room.scanRooms());
		} catch {
			setNetRooms([]);
		} finally {
			setSearchingNet(false);
			setNetScanDone(true);
		}
	};

	const shareRoom = () => {
		if (!room.lanAddress) return;
		const link = buildRoomLink(room.lanAddress, room.code);
		Share.share({
			title: `Sala ${room.code} no Competitiverso`,
			message: `Sala ${room.code} no Competitiverso. Abra no mesmo Wi-Fi: ${link}\nEndereço: ${room.lanAddress}`,
		}).catch(() => {});
	};

	return (
		<Modal visible={room.modalOpen} transparent animationType="fade" onRequestClose={room.closeModal}>
			<View className="flex-1 justify-end bg-black/70">
				<Pressable
					className="absolute inset-0"
					onPress={room.closeModal}
					accessibilityRole="button"
					accessibilityLabel="Fechar sala"
				/>

				<View className="w-full max-w-md self-center bg-space-surface border-t border-space-border rounded-t-3xl px-5 pt-3 pb-6">
					<View className="self-center w-10 h-1 rounded-full bg-space-border mb-4" />

					<Text className="text-slate-100 text-lg font-extrabold">
						{room.snapshot ? room.title : lan ? 'Sala por rede local' : 'Sala Bluetooth'}
					</Text>
					<Pressable
						onPress={() => {
							room.closeModal();
							router.push('/ajuda');
						}}
						accessibilityRole="button"
						accessibilityLabel="Como funciona a sala local"
						className="self-start mt-1 active:opacity-70"
					>
						<Text className="text-pastel-lavender text-[11px] font-bold">Como funciona</Text>
					</Pressable>

					<View className="mt-3">
						<Text className="text-slate-500 text-[10px] font-bold tracking-widest mb-1">SEU APELIDO</Text>
						<TextInput
							value={room.nickname}
							onChangeText={room.setNickname}
							placeholder="Ex.: Steve"
							placeholderTextColor="#64748B"
							maxLength={24}
							accessibilityLabel="Seu apelido"
							className="bg-space-bg border border-space-border rounded-xl px-4 py-2.5 text-slate-100 text-sm font-bold"
						/>
						<Text className="text-slate-500 text-[10px] mt-1 leading-4">
							Aparece na sala e no nome dela (&quot;Sala do Steve&quot;). Fica salvo só no seu aparelho.
						</Text>
					</View>

					{!room.supported ? (
						<Text className="text-slate-400 text-xs mt-3 leading-5">
							{lan
								? 'A sala por rede local só existe no app Android ou iOS. No navegador, jogue contra o bot ou em dois jogadores no mesmo aparelho.'
								: 'A sala por Bluetooth só existe no app Android. No navegador, jogue contra o bot ou em dois jogadores no mesmo aparelho.'}
						</Text>
					) : (
						<ScrollView className="mt-3" contentContainerStyle={{ paddingBottom: 8 }}>
							{reconnecting && (
							<>
								<View className="bg-space-bg border border-pastel-coral/40 rounded-2xl px-4 py-3 mb-3">
									<Text className="text-pastel-coral text-xs font-extrabold">Conexão caiu</Text>
									<Text className="text-slate-400 text-[11px] mt-1 leading-4">
										{room.title} · código {room.code}. Seu assento fica guardado por 90 segundos.
									</Text>
									{room.reconnectStatus === 'trying' && (
										<Text className="text-pastel-lavender text-[11px] font-bold mt-1">
											Tentando reconectar… ({room.reconnectAttempt}/{AUTO_RECONNECT_ATTEMPTS})
										</Text>
									)}
									{room.reconnectStatus === 'failed' && (
										<Text className="text-pastel-coral text-[11px] font-bold mt-1">
											Não foi possível reconectar automaticamente.
										</Text>
									)}
								</View>

								<Pressable
									onPress={() => room.reconnect()}
									accessibilityRole="button"
									className="bg-pastel-mint py-3 rounded-xl active:opacity-85"
								>
									<Text className="text-center text-space-deep font-extrabold text-sm">Reconectar</Text>
								</Pressable>

								<Pressable
									onPress={() => room.leaveRoom()}
									accessibilityRole="button"
									className="mt-2 py-3 rounded-xl border border-space-border active:opacity-75"
								>
									<Text className="text-center text-slate-300 font-bold text-xs">Sair da sala</Text>
								</Pressable>
							</>
						)}

						{!inRoom && !searching && !reconnecting && (
								<>
									<Text className="text-slate-500 text-xs mb-3 leading-4">
										{lan
											? 'Um celular cria a sala e mostra o IP e o link. No outro, toque em Procurar salas na rede — ou entre pelo IP e o código. Todos no mesmo Wi-Fi.'
											: 'Um celular cria a sala, os outros entram com o código. Todos precisam estar com o app aberto e o Bluetooth ligado.'}
									</Text>

									<Pressable
										onPress={() => room.createRoom(undefined, room.transport)}
										accessibilityRole="button"
										className="bg-pastel-lavender py-3 rounded-xl active:opacity-85"
									>
										<Text className="text-center text-space-deep font-extrabold text-sm">
											Criar sala
										</Text>
									</Pressable>

									{lan && (
										<View className="mt-3">
											<Pressable
												testID="room-scan"
												onPress={scanNetwork}
												disabled={searchingNet}
												accessibilityRole="button"
												accessibilityLabel="Procurar salas na rede"
												className="py-3 rounded-xl border border-pastel-sky/50 bg-pastel-sky/10 active:opacity-80"
											>
												<Text className="text-center text-pastel-sky font-extrabold text-sm">
													{searchingNet ? 'Procurando no Wi-Fi…' : 'Procurar salas na rede'}
												</Text>
											</Pressable>

											{netRooms.map((found) => (
												<Pressable
													key={found.address}
													testID={`room-scan-${found.code}`}
													onPress={() => room.joinRoom(found.code, found.address)}
													accessibilityRole="button"
													accessibilityLabel={`Entrar na sala ${found.code}`}
													className="mt-2 bg-space-bg border border-pastel-mint/40 rounded-xl px-4 py-3 flex-row items-center justify-between active:opacity-80"
												>
													<View>
														<Text className="text-slate-100 text-sm font-bold">
															Sala {found.code}
														</Text>
														<Text className="text-slate-500 text-[10px] mt-0.5">
															{found.address}
														</Text>
													</View>
													<Text className="text-pastel-mint text-xs font-extrabold">Entrar</Text>
												</Pressable>
											))}

											{netScanDone && !searchingNet && netRooms.length === 0 && (
												<Text className="text-slate-500 text-[11px] mt-2 leading-4">
													Nenhuma sala encontrada nesta rede. Confira se o anfitrião abriu a sala e se os dois estão
													no mesmo Wi-Fi. Dá para entrar pelo IP abaixo.
												</Text>
											)}
										</View>
									)}

									<View className="flex-row items-center gap-2 my-4">
										<View className="flex-1 h-px bg-space-border" />
										<Text className="text-slate-500 text-[10px] font-bold">OU ENTRE COM O CÓDIGO</Text>
										<View className="flex-1 h-px bg-space-border" />
									</View>

									{lan && (
										<TextInput
											value={addressInput}
											onChangeText={setAddressInput}
											placeholder="IP do anfitrião (ex.: 192.168.0.10:45455)"
											placeholderTextColor="#64748B"
											keyboardType="numbers-and-punctuation"
											autoCapitalize="none"
											autoCorrect={false}
											accessibilityLabel="IP do anfitrião"
											className="bg-space-bg border border-space-border rounded-xl px-4 py-3 text-slate-100 text-sm font-bold mb-2"
										/>
									)}

									<View className="flex-row gap-2">
										<TextInput
											value={codeInput}
											onChangeText={(text) => setCodeInput(text.replace(/[^0-9]/g, '').slice(0, 4))}
											placeholder="0000"
											placeholderTextColor="#64748B"
											keyboardType="number-pad"
											maxLength={4}
											accessibilityLabel="Código da sala"
											className="flex-1 bg-space-bg border border-space-border rounded-xl px-4 py-3 text-slate-100 text-base font-extrabold tracking-[6px]"
										/>
										<Pressable
											onPress={() =>
												codeInput.length === 4 &&
												(!lan || addressInput.trim().length > 0) &&
												room.joinRoom(codeInput, lan ? addressInput : undefined)
											}
											disabled={codeInput.length !== 4 || (lan && addressInput.trim().length === 0)}
											accessibilityRole="button"
											className={`px-5 rounded-xl items-center justify-center ${
												codeInput.length === 4 && (!lan || addressInput.trim().length > 0)
													? 'bg-pastel-mint active:opacity-85'
													: 'bg-space-bg border border-space-border opacity-50'
											}`}
										>
											<Text
												className={`font-extrabold text-xs ${
													codeInput.length === 4 && (!lan || addressInput.trim().length > 0)
														? 'text-space-deep'
														: 'text-slate-400'
												}`}
											>
												{lan ? 'Conectar' : 'Procurar'}
											</Text>
										</Pressable>
									</View>
								</>
							)}

							{searching && (
								<>
									<Text className="text-slate-400 text-xs mb-3">
										{room.phase === 'CONNECTING'
											? lan
												? `Conectando a ${addressInput || room.lanAddress || 'sala'}…`
												: 'Conectando…'
											: `Procurando salas com o código ${room.code}…`}
									</Text>

									{room.peers.map((peer) => (
										<Pressable
											key={peer.peerId}
											onPress={() => room.connectTo(peer)}
											accessibilityRole="button"
											className="bg-space-bg border border-pastel-lavender/40 rounded-xl px-4 py-3 mb-2 flex-row items-center justify-between active:opacity-80"
										>
											<Text className="text-slate-100 text-sm font-bold">
												{peer.name || 'Sala encontrada'}
											</Text>
											<Text className="text-pastel-lavender text-xs font-extrabold">Entrar</Text>
										</Pressable>
									))}

									{room.peers.length === 0 && room.phase === 'SEARCHING' && (
										<Text className="text-slate-500 text-[11px] leading-4">
											Nenhuma sala encontrada ainda. Confirme o código e se o outro celular está com a
											sala aberta.
										</Text>
									)}

									<Pressable
										onPress={() => room.leaveRoom()}
										accessibilityRole="button"
										className="mt-3 py-3 rounded-xl border border-space-border active:opacity-75"
									>
										<Text className="text-center text-slate-300 font-bold text-xs">Cancelar</Text>
									</Pressable>
								</>
							)}

							{inRoom && (
								<>
									<View className="bg-space-bg border border-space-border rounded-2xl px-4 py-3 mb-3">
										<Text className="text-slate-500 text-[10px] font-bold tracking-widest">
											CÓDIGO DA SALA
										</Text>
										<Text className="text-pastel-lavender text-3xl font-black tracking-[6px] mt-1">
											{room.code}
										</Text>
										<Text className="text-slate-400 text-[11px] mt-2 leading-4">
											{room.seat === 'HOST'
												? lan
													? 'Deixe a sala aberta. No outro celular, toque em Procurar salas na rede, ou mande o link do convite.'
													: 'Deixe a sala aberta. No outro celular, toque em Sala Bluetooth e digite este código.'
												: lan
													? 'Você entrou pela rede local. Se a conexão cair, reconecte pelo mesmo IP.'
													: 'Você entrou na sala do anfitrião. Se a conexão cair, procure o código de novo.'}
										</Text>
									</View>

									{lan && room.lanAddress && (
										<View className="bg-space-bg border border-pastel-sky/40 rounded-2xl px-4 py-3 mb-3">
											<Text className="text-slate-500 text-[10px] font-bold tracking-widest">
												IP DA SALA
											</Text>
											<Text className="text-pastel-sky text-base font-black mt-1">
												{room.lanAddress}
											</Text>
											<Text className="text-slate-400 text-[11px] mt-2 leading-4">
												{room.seat === 'HOST'
													? 'Mostre este IP para quem vai entrar, ou mande o link: ele já vem com o endereço e o código.'
													: 'Guarde este IP para reconectar se a conexão cair.'}
											</Text>
											{room.seat === 'HOST' && (
												<Pressable
													testID="room-share"
													onPress={shareRoom}
													accessibilityRole="button"
													accessibilityLabel="Compartilhar link da sala"
													className="mt-2 py-2.5 rounded-xl border border-pastel-sky/50 bg-pastel-sky/10 active:opacity-80"
												>
													<Text className="text-center text-pastel-sky font-extrabold text-xs">
														Compartilhar link da sala
													</Text>
												</Pressable>
											)}
										</View>
									)}

									<Text className="text-slate-500 text-[10px] font-bold tracking-widest mb-2">
										NA SALA ({room.participants.length}/{room.maxParticipants})
									</Text>

									{room.participants.map((participant) => (
										<View key={participant.id} className="flex-row items-center gap-2.5 py-1.5">
											<View className="w-7 h-7 rounded-full bg-pastel-lavender/15 items-center justify-center">
												<Text className="text-pastel-lavender text-xs">👤</Text>
											</View>
											<Text className="text-slate-200 text-sm font-semibold flex-1">
												{participant.name}
												{participant.id === room.selfId ? ' (você)' : ''}
											</Text>
											{room.offline.includes(participant.id) ? (
												<Text className="text-pastel-coral text-[10px] font-bold">FORA</Text>
											) : (
												room.gameId &&
												room.entered.includes(participant.id) && (
													<Text className="text-pastel-mint text-[10px] font-bold">NO JOGO</Text>
												)
											)}
										</View>
									))}

									{waitingGame && (
										<Pressable
											onPress={() => {
												room.closeModal();
												router.push(`${waitingGame.route}/online` as any);
											}}
											accessibilityRole="button"
											className="mt-3 py-3 rounded-xl border border-pastel-mint/50 bg-pastel-mint/15 active:opacity-80"
										>
											<Text className="text-center text-pastel-mint font-extrabold text-xs">
												Ir para {waitingGame.title}
											</Text>
										</Pressable>
									)}

									<Pressable
										onPress={() => !full && setShowHint((prev) => !prev)}
										disabled={full}
										accessibilityRole="button"
										accessibilityState={{ disabled: full }}
										className={`mt-3 py-3 rounded-xl border active:opacity-80 ${
											full
												? 'border-space-border bg-space-bg opacity-60'
												: 'border-pastel-mint/40 bg-pastel-mint/10'
										}`}
									>
										<Text
											className={`text-center font-extrabold text-xs ${
												full ? 'text-slate-500' : 'text-pastel-mint'
											}`}
										>
											{full
												? `Sala cheia (${room.participants.length}/${room.maxParticipants})`
												: 'Adicionar membro'}
										</Text>
									</Pressable>

									{(full || showHint) && (
										<Text className="text-slate-400 text-[11px] mt-2 leading-4">
											{full
												? `A sala aceita no máximo ${room.maxParticipants} aparelhos. Peça para alguém sair para liberar espaço.`
												: room.seat === 'HOST'
												  ? lan
													  ? 'A sala continua aberta enquanto este app estiver aberto. No celular novo, abra Rede local e digite o IP e o código.'
													  : 'A sala continua anunciando enquanto este app estiver aberto. No celular novo, abra Sala Bluetooth e procure o código.'
												  : lan
													  ? 'Quem adiciona é o anfitrião: peça o IP e o código da sala e mantenha os dois no mesmo Wi-Fi.'
													  : 'Quem adiciona é o anfitrião: peça para ele manter a sala aberta e para o novo celular procurar o código.'}
										</Text>
									)}

									<Pressable
										onPress={() => room.leaveRoom()}
										accessibilityRole="button"
										className="mt-3 py-3 rounded-xl border border-space-border active:opacity-75"
									>
										<Text className="text-center text-slate-300 font-bold text-xs">
											{room.seat === 'HOST' ? 'Encerrar sala' : 'Sair da sala'}
										</Text>
									</Pressable>
								</>
							)}

							{room.error && (
								<Text className="text-pastel-coral text-[11px] font-semibold mt-3">{room.error}</Text>
							)}
						</ScrollView>
					)}

					<Pressable
						onPress={room.closeModal}
						accessibilityRole="button"
						className="mt-3 py-3 rounded-xl border border-space-border active:opacity-75"
					>
						<Text className="text-center text-slate-300 font-bold text-xs">Fechar</Text>
					</Pressable>
				</View>
			</View>
		</Modal>
	);
}
