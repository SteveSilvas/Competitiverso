import { GAMES_CATALOG } from '@/constants/games';
import type { RoomGameApi } from '@/net/room/useRoomGame';
import { AUTO_RECONNECT_ATTEMPTS } from '@/net/room/roomTypes';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

interface RoomGateProps {
        room: RoomGameApi;
        gameId: string;
        /** Aviso da partida (ex.: o oponente saiu) mostrado junto do estado da sala. */
        notice?: string | null;
}

function GateShell({ icon, title, children }: { icon: string; title: string; children: ReactNode }) {
        return (
                <View className="flex-1 w-full items-center justify-center px-4">
                        <View className="w-full max-w-md bg-space-surface border border-space-border rounded-2xl px-5 py-6 items-center gap-3">
                                <Text className="text-3xl">{icon}</Text>
                                <Text className="text-slate-100 font-extrabold text-base text-center">{title}</Text>
                                {children}
                        </View>
                </View>
        );
}

function PrimaryButton({ label, onPress }: { label: string; onPress: () => void }) {
        return (
                <Pressable
                        onPress={onPress}
                        accessibilityRole="button"
                        className="w-full bg-pastel-lavender py-3 rounded-xl active:opacity-85"
                >
                        <Text className="text-center text-space-deep font-extrabold text-xs">{label}</Text>
                </Pressable>
        );
}

function GhostButton({ label, onPress }: { label: string; onPress: () => void }) {
        return (
                <Pressable
                        onPress={onPress}
                        accessibilityRole="button"
                        className="w-full py-3 rounded-xl border border-space-border active:opacity-75"
                >
                        <Text className="text-center text-slate-300 font-bold text-xs">{label}</Text>
                </Pressable>
        );
}

function ParticipantList({ room }: { room: RoomGameApi }) {
        return (
                <View className="w-full gap-1.5">
                        {room.participants.map((participant) => {
                                const offline = room.offline.includes(participant.id);
                                const inGame = room.entered.includes(participant.id);
                                return (
                                        <View key={participant.id} className="flex-row items-center gap-2">
                                                <Text className="text-xs">{offline ? '📴' : inGame ? '✅' : '⏳'}</Text>
                                                <Text className="text-slate-300 text-xs font-semibold flex-1">{participant.name}</Text>
                                                <Text
                                                        className={`text-[10px] font-bold ${
                                                                offline ? 'text-pastel-coral' : inGame ? 'text-pastel-mint' : 'text-slate-500'
                                                        }`}
                                                >
                                                        {offline ? 'FORA' : inGame ? 'NO JOGO' : 'A CAMINHO'}
                                                </Text>
                                        </View>
                                );
                        })}
                </View>
        );
}

/** O que a tela do jogo mostra enquanto a sala não está pronta para começar. */
export function RoomGate({ room, gameId, notice }: RoomGateProps) {
        const title = GAMES_CATALOG.find((game) => game.id === gameId)?.title ?? 'Jogo';
        const lan = room.transport === 'lan';
        const total = room.participants.length;
        const enteredCount = room.participants.filter((participant) => room.entered.includes(participant.id)).length;
        const goHome = () => {
                room.leaveGame();
                router.replace('/');
        };

        if (!room.supported) {
                return (
                        <GateShell icon="📶" title={lan ? 'Partida por rede só no app' : 'Partida por Bluetooth só no app Android'}>
                                <Text className="text-slate-400 text-xs text-center leading-5">
                                        Aqui no navegador o jogo roda normal contra o bot ou em 2 jogadores no mesmo celular. Para
                                        jogar cada um no seu aparelho, abra o app instalado.
                                </Text>
                                <GhostButton label="Voltar para a home" onPress={() => router.replace('/')} />
                        </GateShell>
                );
        }

        if (room.canReconnect) {
                return (
                        <GateShell icon="📴" title="A conexão caiu">
                                <Text className="text-slate-400 text-xs text-center leading-5">
                                        {room.title} guarda o seu assento por 90 segundos.
                                </Text>
                                {room.reconnectStatus === 'trying' && (
                                        <Text className="text-pastel-lavender text-xs font-bold">
                                                Tentando reconectar… ({room.reconnectAttempt}/{AUTO_RECONNECT_ATTEMPTS})
                                        </Text>
                                )}
                                {room.reconnectStatus === 'failed' && (
                                        <Text className="text-pastel-coral text-xs font-bold">
                                                {lan
                                                        ? 'A conexão caiu. Toque em Reconectar para voltar pelo mesmo IP.'
                                                        : 'Não foi possível reconectar automaticamente. Toque em Reconectar.'}
                                        </Text>
                                )}
                                <ParticipantList room={room} />
                                <PrimaryButton label="Reconectar" onPress={room.reconnect} />
                                <GhostButton label="Sair do jogo" onPress={goHome} />
                        </GateShell>
                );
        }

        if (room.abandoned) {
                const why =
                        room.abandoned.reason === 'timeout'
                                ? `${room.abandoned.byName} não voltou em 90 segundos.`
                                : `${room.abandoned.byName} saiu da partida.`;
                return (
                        <GateShell icon="🏳️" title="Partida encerrada por W.O.">
                                <Text className="text-slate-400 text-xs text-center leading-5">
                                        {why} A partida de {title} foi encerrada e não dá para continuar de onde parou.
                                </Text>
                                <Text className="text-slate-500 text-[11px] text-center leading-4">
                                        Quem ficou pode começar outra partida na sala.
                                </Text>
                                <ParticipantList room={room} />
                                <PrimaryButton label="Voltar à sala" onPress={room.openRoom} />
                                <GhostButton label="Sair do jogo" onPress={goHome} />
                        </GateShell>
                );
        }

        if (room.gate === 'lobby') {
                return (
                        <GateShell icon="📶" title={lan ? 'Modo Rede local' : 'Modo Bluetooth'}>
                                <Text className="text-slate-400 text-xs text-center leading-5">
                                        {lan
                                                ? 'Crie uma sala no Wi-Fi e junte os participantes antes de abrir o jogo. A sala continua aberta quando você navega entre os jogos.'
                                                : 'Crie uma sala e junte os participantes antes de abrir o jogo. A sala continua aberta quando você navega entre os jogos.'}
                                </Text>
                                <PrimaryButton label="Criar ou entrar em sala" onPress={room.openRoom} />
                                <GhostButton label="Voltar para a home" onPress={() => router.replace('/')} />
                        </GateShell>
                );
        }

        if (room.gate === 'too-few') {
                return (
                        <GateShell icon="👥" title={`Faltam participantes para ${title}`}>
                                <Text className="text-slate-400 text-xs text-center leading-5">
                                        A sala tem {total} de {room.minPlayers} participantes. Adicione mais alguém e volte para o
                                        jogo.
                                </Text>
                                <ParticipantList room={room} />
                                <PrimaryButton label="Adicionar membro" onPress={room.openRoom} />
                                <GhostButton label="Sair do jogo" onPress={goHome} />
                        </GateShell>
                );
        }

        if (room.gate === 'too-many') {
                const fitting = GAMES_CATALOG.filter(
                        (game) => game.available && game.online && game.online.min <= total && game.online.max >= total,
                );

                return (
                        <GateShell icon="🚫" title={`${title} não comporta ${total} participantes`}>
                                <Text className="text-slate-400 text-xs text-center leading-5">
                                        {title} é para até {room.maxPlayers} jogadores. Ajuste a sala ou escolha um jogo que caiba
                                        todo mundo.
                                </Text>

                                {fitting.length > 0 ? (
                                        <View className="w-full gap-2">
                                                {fitting.map((game) => (
                                                        <Pressable
                                                                key={game.id}
                                                                onPress={() => router.replace(`/${game.id}/online` as never)}
                                                                accessibilityRole="button"
                                                                className="bg-space-bg border border-pastel-mint/40 rounded-xl px-3 py-2.5 flex-row items-center justify-between active:opacity-80"
                                                        >
                                                                <Text className="text-slate-100 text-xs font-bold">{game.title}</Text>
                                                                <Text className="text-pastel-mint text-[10px] font-extrabold">
                                                                        {game.online?.min}–{game.online?.max} jogadores
                                                                </Text>
                                                        </Pressable>
                                                ))}
                                        </View>
                                ) : (
                                        <Text className="text-slate-500 text-[11px] text-center leading-4">
                                                Nenhum jogo do catálogo comporta {total} participantes ainda. Reduza a sala ou aguarde
                                                os jogos para grupos.
                                        </Text>
                                )}

                                <PrimaryButton label="Adicionar membro" onPress={room.openRoom} />
                                <GhostButton label="Sair do jogo" onPress={goHome} />
                        </GateShell>
                );
        }

        if (room.gate === 'invalid-count') {
                const game = GAMES_CATALOG.find((item) => item.id === gameId);
                const counts = game?.online?.validCounts ?? [];
                const countLabel = counts.join(' ou ');
                return (
                        <GateShell icon="👥" title={`${title} precisa de ${countLabel} participantes`}>
                                <Text className="text-slate-400 text-xs text-center leading-5">
                                        A sala tem {total} participantes. Ajuste a quantidade para {countLabel} e volte para o jogo.
                                </Text>
                                <ParticipantList room={room} />
                                <PrimaryButton label="Adicionar membro" onPress={room.openRoom} />
                                <GhostButton label="Sair do jogo" onPress={goHome} />
                        </GateShell>
                );
        }

        if (room.gate === 'other-game') {
                const roomGame = GAMES_CATALOG.find((game) => game.id === room.roomGameId);
                return (
                        <GateShell icon="🔀" title={`A sala está em ${roomGame?.title ?? 'outro jogo'}`}>
                                <Text className="text-slate-400 text-xs text-center leading-5">
                                        Quem entrou primeiro escolheu o jogo. Entre no mesmo jogo para começar junto, ou saia para
                                        liberar a sala.
                                </Text>
                                {roomGame ? (
                                        <PrimaryButton
                                                label={`Ir para ${roomGame.title}`}
                                                onPress={() => router.replace(`/${roomGame.id}/online` as never)}
                                        />
                                ) : null}
                                <GhostButton label="Sair do jogo" onPress={goHome} />
                        </GateShell>
                );
        }

        return (
                <GateShell icon="⏳" title={`Aguardando a sala para começar ${title}`}>
                        <Text className="text-slate-400 text-xs text-center leading-5">
                                {enteredCount} de {total} participantes já entraram. O jogo começa sozinho quando todos estiverem
                                aqui.
                        </Text>
                        <ParticipantList room={room} />
                        {notice ? (
                                <Text className="text-pastel-coral text-[11px] font-semibold text-center">{notice}</Text>
                        ) : null}
                        <PrimaryButton label="Adicionar membro" onPress={room.openRoom} />
                        <GhostButton label="Sair do jogo" onPress={goHome} />
                </GateShell>
        );
}
