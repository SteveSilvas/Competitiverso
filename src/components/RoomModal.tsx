import { useWaitingGame } from '@/components/RoomGameBanner';
import { useRoom } from '@/net/room/roomContext';
import { AUTO_RECONNECT_ATTEMPTS } from '@/net/room/roomTypes';
import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

/**
 * Sala Bluetooth: criar, entrar pelo código e acompanhar quem está dentro.
 * A conexão vive no `RoomProvider`, então fechar o modal não derruba a sala.
 */
export function RoomModal() {
	const room = useRoom();
	const [codeInput, setCodeInput] = useState('');
	const [showHint, setShowHint] = useState(false);

	const waitingGame = useWaitingGame();
	const inRoom = room.phase === 'HOSTING' || room.phase === 'CONNECTED';
	const searching = room.phase === 'SEARCHING' || room.phase === 'CONNECTING';
	const full = room.participants.length >= room.maxParticipants;
	const reconnecting = room.canReconnect && !inRoom;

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
						{room.snapshot ? room.title : 'Sala Bluetooth'}
					</Text>
					<Pressable
						onPress={() => {
							room.closeModal();
							router.push('/ajuda');
						}}
						accessibilityRole="button"
						accessibilityLabel="Como funciona a sala Bluetooth"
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
							A sala por Bluetooth só existe no app Android. No navegador, jogue contra o bot ou em dois
							jogadores no mesmo aparelho.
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
										Um celular cria a sala, os outros entram com o código. Todos precisam estar com o
										app aberto e o Bluetooth ligado.
									</Text>

									<Pressable
										onPress={() => room.createRoom()}
										accessibilityRole="button"
										className="bg-pastel-lavender py-3 rounded-xl active:opacity-85"
									>
										<Text className="text-center text-space-deep font-extrabold text-sm">
											Criar sala
										</Text>
									</Pressable>

									<View className="flex-row items-center gap-2 my-4">
										<View className="flex-1 h-px bg-space-border" />
										<Text className="text-slate-500 text-[10px] font-bold">OU ENTRE COM O CÓDIGO</Text>
										<View className="flex-1 h-px bg-space-border" />
									</View>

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
											onPress={() => codeInput.length === 4 && room.joinRoom(codeInput)}
											disabled={codeInput.length !== 4}
											accessibilityRole="button"
											className={`px-5 rounded-xl items-center justify-center ${
												codeInput.length === 4
													? 'bg-pastel-mint active:opacity-85'
													: 'bg-space-bg border border-space-border opacity-50'
											}`}
										>
											<Text
												className={`font-extrabold text-xs ${
													codeInput.length === 4 ? 'text-space-deep' : 'text-slate-400'
												}`}
											>
												Procurar
											</Text>
										</Pressable>
									</View>
								</>
							)}

							{searching && (
								<>
									<Text className="text-slate-400 text-xs mb-3">
										{room.phase === 'CONNECTING'
											? 'Conectando…'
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
												? 'Deixe a sala aberta. No outro celular, toque em Sala Bluetooth e digite este código.'
												: 'Você entrou na sala do anfitrião. Se a conexão cair, procure o código de novo.'}
										</Text>
									</View>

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
												  ? 'A sala continua anunciando enquanto este app estiver aberto. No celular novo, abra Sala Bluetooth e procure o código.'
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
