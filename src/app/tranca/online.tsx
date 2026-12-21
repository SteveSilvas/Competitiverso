import { BluetoothHeader } from '@/components/BluetoothHeader';
import { RoomGate } from '@/components/RoomGate';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TrancaHand, TrancaMelds, TrancaPiles } from '@/components/TrancaTable';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import {
        TrancaState,
        addToMeld,
        createInitialTrancaState,
        createMeld,
        discardCard,
        drawFromDeck,
        isBlackThree,
        startNextHand,
        takeDeadPile,
        takeDiscard,
} from '@/engines/tranca/trancaEngine';
import {
        PROTOCOL_VERSION,
        TrancaDrawSource,
        TrancaView,
        applyRemoteNextHand,
        buildView,
        createMatch,
        decodeMessage,
        encodeMessage,
} from '@/net/trancaProtocol';
import { useRoomGame } from '@/net/room/useRoomGame';
import { personalize } from '@/net/seatText';
import { colors } from '@/theme/colors';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

export default function TrancaOnlineScreen() {
        // O anfitrião guarda as duas mãos; o convidado recebe só a visão do assento dele.
        const [game, setGame] = useState<TrancaState>(createMatch);
        const [remoteView, setRemoteView] = useState<TrancaView>(() => buildView(createInitialTrancaState(), 'GUEST'));
        // A seleção vale para o turno atual: quando o turno muda, ela é descartada sozinha.
        const [selection, setSelection] = useState<{ turn: string; ids: string[]; meldId: string | null }>({
                turn: '',
                ids: [],
                meldId: null,
        });
        const [notice, setNotice] = useState<string | null>(null);

        const gameRef = useRef(game);

        const room = useRoomGame('tranca', {
                onMessage: (text) => handleMessage(text),
                onConnected: (_peer, seat) => {
                        setNotice(null);
                        updateSelection({ ids: [] });
                        updateSelection({ meldId: null });
                        if (seat === 'HOST') publish(createMatch());
                },
                onDisconnected: () => setNotice('O oponente saiu da partida.'),
        });

        const isHost = room.seat === 'HOST';
        const view = isHost ? buildView(game, 'HOST') : remoteView;
        const opponentName = room.peer?.name ?? 'Oponente';
        const myTurn = view.turn === room.seat && !view.winner;
        const canDraw = myTurn && view.phase === 'DRAW';
        const canPlay = myTurn && view.phase === 'PLAY';
        const canTakeDiscard =
                canDraw &&
                view.discardTop !== null &&
                view.discardCount > 0 &&
                !isBlackThree(view.discardTop) &&
                !view.discardTop.isWild;
        const canTakeDead = canDraw && view.deadCount > 0 && !view.myGotDead && view.canastra;

        const selectionActive = selection.turn === view.turn;
        const selectedIds = selectionActive ? selection.ids : [];
        const selectedMeldId = selectionActive ? selection.meldId : null;

        const updateSelection = (next: { ids?: string[]; meldId?: string | null }) => {
                setSelection((prev) => {
                        const base =
                                prev.turn === view.turn
                                        ? prev
                                        : { turn: view.turn, ids: [] as string[], meldId: null as string | null };
                        return {
                                turn: view.turn,
                                ids: next.ids ?? base.ids,
                                meldId: next.meldId !== undefined ? next.meldId : base.meldId,
                        };
                });
        };

        function publish(next: TrancaState) {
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
                        case 'DRAW': {
                                const next =
                                        message.source === 'DEAD'
                                                ? takeDeadPile(current, 'BOT')
                                                : message.source === 'DISCARD'
                                                        ? takeDiscard(current, 'BOT')
                                                        : drawFromDeck(current, 'BOT');
                                publish(next);
                                break;
                        }
                        case 'MELD':
                                publish(createMeld(current, 'BOT', message.cardIds));
                                break;
                        case 'ADD':
                                publish(addToMeld(current, 'BOT', message.meldId, message.cardIds));
                                break;
                        case 'DISCARD':
                                publish(discardCard(current, 'BOT', message.cardId));
                                break;
                        case 'NEXT_HAND': {
                                const next = applyRemoteNextHand(current);
                                if (next) publish(next);
                                break;
                        }
                        default:
                                break;
                }
        }

        function drawAsMe(source: TrancaDrawSource) {
                if (!canDraw) return;
                updateSelection({ ids: [] });
                updateSelection({ meldId: null });
                setNotice(null);

                if (isHost) {
                        const next =
                                source === 'DEAD'
                                        ? takeDeadPile(gameRef.current, 'PLAYER')
                                        : source === 'DISCARD'
                                                ? takeDiscard(gameRef.current, 'PLAYER')
                                                : drawFromDeck(gameRef.current, 'PLAYER');
                        publish(next);
                        return;
                }

                room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'DRAW', source }));
        }

        function createMeldAsMe() {
                if (!canPlay) return;
                if (selectedIds.length < 3) {
                        setNotice('Selecione pelo menos 3 cartas para baixar um jogo.');
                        return;
                }

                const ids = selectedIds;
                updateSelection({ ids: [] });
                updateSelection({ meldId: null });
                setNotice(null);

                if (isHost) {
                        publish(createMeld(gameRef.current, 'PLAYER', ids));
                        return;
                }

                room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'MELD', cardIds: ids }));
        }

        function addAsMe() {
                if (!canPlay || !selectedMeldId) return;
                if (selectedIds.length === 0) {
                        setNotice('Selecione as cartas que continuam o jogo.');
                        return;
                }

                const ids = selectedIds;
                const meldId = selectedMeldId;
                updateSelection({ ids: [] });
                updateSelection({ meldId: null });
                setNotice(null);

                if (isHost) {
                        publish(addToMeld(gameRef.current, 'PLAYER', meldId, ids));
                        return;
                }

                room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'ADD', meldId, cardIds: ids }));
        }

        function discardAsMe() {
                if (!canPlay || selectedIds.length !== 1) return;

                const cardId = selectedIds[0];
                updateSelection({ ids: [] });
                updateSelection({ meldId: null });
                setNotice(null);

                if (isHost) {
                        publish(discardCard(gameRef.current, 'PLAYER', cardId));
                        return;
                }

                room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'DISCARD', cardId }));
        }

        function requestNextHand() {
                if (!view.winner) return;
                updateSelection({ ids: [] });
                updateSelection({ meldId: null });

                if (isHost) {
                        publish(startNextHand(gameRef.current));
                        return;
                }

                room.send(encodeMessage({ v: PROTOCOL_VERSION, t: 'NEXT_HAND' }));
        }

        const toggleCard = (cardId: string) => {
                if (!canPlay) return;
                setSelection((prev) => {
                        const base =
                                prev.turn === view.turn
                                        ? prev
                                        : { turn: view.turn, ids: [] as string[], meldId: null as string | null };
                        return {
                                ...base,
                                ids: base.ids.includes(cardId)
                                        ? base.ids.filter((id) => id !== cardId)
                                        : [...base.ids, cardId],
                        };
                });
                setNotice(null);
        };

        const status = (() => {
                if (view.winner) return personalize(view.winReason, room.seat, opponentName);
                if (!myTurn) return `${opponentName} joga…`;
                if (view.phase === 'DRAW') return 'Compre do monte, do lixo ou do morto.';
                if (selectedIds.length > 0) {
                        return `${selectedIds.length} carta(s) selecionada(s). Baixe um jogo, acrescente ou descarte.`;
                }
                return personalize(view.lastAction, room.seat, opponentName);
        })();

        const winnerTitle =
                view.winner === 'DRAW'
                        ? 'Empate'
                        : view.winner === room.seat
                                ? 'Você venceu!'
                                : `${opponentName} venceu`;

        return (
                <ScreenContainer className="flex-1 bg-space-bg items-center">
                        <View className="flex-1 w-full max-w-md self-center px-4 pt-4 pb-4">
                                <BluetoothHeader connected={room.phase === 'CONNECTED'} onLeave={room.leave} />

                                {room.phase !== 'CONNECTED' || Boolean(room.abandoned) ? (
                                        <RoomGate room={room} gameId="tranca" notice={notice} />
                                ) : (
                                        <>
                                                <ScrollView
                                                                className="flex-1 mt-3"
                                                                contentContainerStyle={{ paddingBottom: 12 }}
                                                                showsVerticalScrollIndicator={false}
                                                        >
                                                        <View className="items-center">
                                                                <Text className="text-slate-100 text-2xl font-extrabold">Tranca</Text>
                                                                <Text className="text-slate-500 text-[11px] font-semibold mb-3">
                                                                        Canastra, lixo e morto — bata primeiro
                                                                </Text>

                                                                <View className="flex-row w-full gap-3">
                                                                        <View className="flex-1 bg-space-surface border border-pastel-peach/40 rounded-2xl p-3 items-center">
                                                                                <Text className="text-pastel-peach font-extrabold text-[10px]">
                                                                                        VOCÊ
                                                                                </Text>
                                                                                <Text className="text-slate-100 text-xl font-black mt-1">
                                                                                        {view.myWins}
                                                                                </Text>
                                                                        </View>

                                                                        <View className="flex-1 bg-space-surface border border-pastel-mint/40 rounded-2xl p-3 items-center">
                                                                                <Text
                                                                                        className="text-pastel-mint font-extrabold text-[10px]"
                                                                                        numberOfLines={1}
                                                                                        style={{ maxWidth: '100%' }}
                                                                                >
                                                                                        {opponentName.toUpperCase()}
                                                                                </Text>
                                                                                <Text className="text-slate-100 text-xl font-black mt-1">
                                                                                        {view.theirWins}
                                                                                </Text>
                                                                        </View>

                                                                        <View className="flex-1 bg-space-surface border border-space-border rounded-2xl p-3 items-center">
                                                                                <Text className="text-slate-400 font-extrabold text-[10px]">
                                                                                        MONTE
                                                                                </Text>
                                                                                <Text className="text-slate-100 text-xl font-black mt-1">
                                                                                        {view.deckCount}
                                                                                </Text>
                                                                        </View>
                                                                </View>
                                                        </View>

                                                        <TurnBanner
                                                                className="mt-3"
                                                                color={myTurn ? colors.pastelPeach : colors.pastelMint}
                                                                icon={myTurn ? '🂡' : '📶'}
                                                                label={
                                                                        view.winner
                                                                                ? 'Mão encerrada'
                                                                                : myTurn
                                                                                        ? 'Sua vez'
                                                                                        : `${opponentName} joga`
                                                                }
                                                                hint={status}
                                                                kicker={view.winner ? 'MÃO ENCERRADA' : undefined}
                                                                meta={view.winner ? undefined : `Monte ${view.deckCount}`}
                                                                muted={!myTurn || Boolean(view.winner)}
                                                        />

                                                        <TrancaPiles
                                                                deckCount={view.deckCount}
                                                                discardTop={view.discardTop}
                                                                discardCount={view.discardCount}
                                                                deadCount={view.deadCount}
                                                                canDraw={canDraw}
                                                                canTakeDiscard={canTakeDiscard}
                                                                canTakeDead={canTakeDead}
                                                                onDraw={() => drawAsMe('DECK')}
                                                                onTakeDiscard={() => drawAsMe('DISCARD')}
                                                                onTakeDead={() => drawAsMe('DEAD')}
                                                        />

                                                        <View className="gap-3 mt-2">
                                                                <TrancaMelds
                                                                        melds={view.theirMelds}
                                                                        ownerLabel={opponentName}
                                                                        accentColor={colors.pastelMint}
                                                                        emptyHint="Nenhum jogo baixado ainda."
                                                                        note={`${view.theirHandCount} carta(s) na mão · ${view.theirRedThrees} vermelho(s) 3`}
                                                                />

                                                                <View className="h-px bg-space-border" />

                                                                <TrancaMelds
                                                                        melds={view.myMelds}
                                                                        ownerLabel="Você"
                                                                        accentColor={colors.pastelPeach}
                                                                        emptyHint="Toque em 3+ cartas da mão e baixe um jogo."
                                                                        note={`${view.myRedThrees} vermelho(s) 3 · ${
                                                                                view.myGotDead
                                                                                        ? 'morto já pego'
                                                                                        : view.canastra
                                                                                                ? 'morto liberado'
                                                                                                : 'morto bloqueado (precisa de canastra)'
                                                                        }`}
                                                                        selectedMeldId={canPlay ? selectedMeldId : null}
                                                                        onSelectMeld={
                                                                                canPlay
                                                                                        ? (meldId) =>
                                                                                                        updateSelection({ meldId: selectedMeldId === meldId ? null : meldId })
                                                                                        : undefined
                                                                        }
                                                                />
                                                        </View>

                                                        <View className="mt-4">
                                                                <View className="flex-row items-center justify-between mb-2">
                                                                        <Text className="text-slate-300 font-bold text-sm">
                                                                                Suas cartas ({view.myHand.length})
                                                                        </Text>
                                                                        {canPlay ? (
                                                                                <Text className="text-slate-500 text-[9px] font-bold tracking-widest">
                                                                                        TOQUE PARA SELECIONAR
                                                                                </Text>
                                                                        ) : null}
                                                                </View>

                                                                <TrancaHand
                                                                        hand={view.myHand}
                                                                        selectedIds={selectedIds}
                                                                        selectable={canPlay}
                                                                        onToggleCard={toggleCard}
                                                                />
                                                        </View>

                                                        {notice ? (
                                                                <Text className="text-pastel-coral text-[11px] font-semibold text-center mt-3">
                                                                        {notice}
                                                                </Text>
                                                        ) : null}

                                                        <Text className="text-slate-500 text-[10px] font-semibold text-center mt-3 leading-4">
                                                                Jogos: 3+ cartas seguidas do mesmo naipe, no máximo 1 curinga (2 ou
                                                                coringa). 7+ cartas formam canastra. O 3 preto tranca o lixo.
                                                        </Text>

                                                        <Text className="text-slate-400 text-[10px] font-semibold text-center mt-3">
                                                                {room.peer ? `Conectado com ${room.peer.name}` : 'Conectando…'}
                                                                {myTurn ? ' • sua vez' : ' • aguardando o oponente'}
                                                        </Text>
                                                </ScrollView>

                                                <View className="pt-3">
                                                        {view.winner ? (
                                                                <Pressable
                                                                        onPress={requestNextHand}
                                                                        className="w-full bg-pastel-lavender py-3.5 rounded-2xl items-center active:opacity-85"
                                                                >
                                                                        <Text className="text-space-deep font-extrabold text-sm">
                                                                                Próxima Mão
                                                                        </Text>
                                                                </Pressable>
                                                        ) : canPlay ? (
                                                                <View>
                                                                        <View className="flex-row gap-2">
                                                                                <Pressable
                                                                                        onPress={createMeldAsMe}
                                                                                        disabled={selectedIds.length < 3}
                                                                                        className={`flex-1 py-3 rounded-xl items-center ${
                                                                                                selectedIds.length >= 3
                                                                                                        ? 'bg-pastel-mint active:opacity-80'
                                                                                                        : 'bg-space-surface border border-space-border'
                                                                                        }`}
                                                                                >
                                                                                        <Text
                                                                                                className={`font-extrabold text-xs ${
                                                                                                        selectedIds.length >= 3
                                                                                                                ? 'text-space-deep'
                                                                                                                : 'text-slate-500'
                                                                                                }`}
                                                                                        >
                                                                                                Baixar jogo
                                                                                        </Text>
                                                                                </Pressable>

                                                                                <Pressable
                                                                                        onPress={addAsMe}
                                                                                        disabled={!selectedMeldId || selectedIds.length === 0}
                                                                                        className={`flex-1 py-3 rounded-xl items-center ${
                                                                                                selectedMeldId && selectedIds.length > 0
                                                                                                        ? 'bg-pastel-lavender active:opacity-80'
                                                                                                        : 'bg-space-surface border border-space-border'
                                                                                        }`}
                                                                                >
                                                                                        <Text
                                                                                                className={`font-extrabold text-xs ${
                                                                                                        selectedMeldId && selectedIds.length > 0
                                                                                                                ? 'text-space-deep'
                                                                                                                : 'text-slate-500'
                                                                                                }`}
                                                                                        >
                                                                                                Adicionar
                                                                                        </Text>
                                                                                </Pressable>

                                                                                <Pressable
                                                                                        onPress={discardAsMe}
                                                                                        disabled={selectedIds.length !== 1}
                                                                                        className={`flex-1 py-3 rounded-xl items-center ${
                                                                                                selectedIds.length === 1
                                                                                                        ? 'bg-pastel-coral active:opacity-80'
                                                                                                        : 'bg-space-surface border border-space-border'
                                                                                        }`}
                                                                                >
                                                                                        <Text
                                                                                                className={`font-extrabold text-xs ${
                                                                                                        selectedIds.length === 1
                                                                                                                ? 'text-space-deep'
                                                                                                                : 'text-slate-500'
                                                                                                }`}
                                                                                        >
                                                                                                Descartar
                                                                                        </Text>
                                                                                </Pressable>
                                                                        </View>

                                                                        <View className="flex-row items-center justify-between mt-2">
                                                                                <Text className="text-slate-500 text-[10px] font-semibold flex-1 mr-2">
                                                                                        {selectedMeldId
                                                                                                ? 'Jogo selecionado: toque nas cartas e em Adicionar.'
                                                                                                : 'Selecione 3+ cartas para baixar ou 1 para descartar.'}
                                                                                </Text>
                                                                                {selectedIds.length > 0 || selectedMeldId ? (
                                                                                        <Pressable
                                                                                                onPress={() => {
                                                                                                        updateSelection({ ids: [], meldId: null });
                                                                                                }}
                                                                                                className="px-3 py-1.5 rounded-lg border border-space-border active:opacity-75"
                                                                                        >
                                                                                                <Text className="text-slate-300 text-[10px] font-bold">
                                                                                                        Limpar
                                                                                                </Text>
                                                                                        </Pressable>
                                                                                ) : null}
                                                                        </View>
                                                                </View>
                                                        ) : (
                                                                <Text className="text-slate-500 text-xs font-semibold text-center py-2">
                                                                        {myTurn
                                                                                ? 'Compre do monte, pegue o lixo ou o morto.'
                                                                                : opponentName + ' está jogando…'}
                                                                </Text>
                                                        )}
                                                </View>
                                        </>
                                )}

                                <VictoryModal
                                        visible={Boolean(view.winner)}
                                        outcome={
                                                view.winner === 'DRAW'
                                                        ? 'draw'
                                                        : view.winner === room.seat
                                                                ? 'win'
                                                                : 'loss'
                                        }
                                        title={winnerTitle}
                                        subtitle={`Placar da partida: ${view.myWins} × ${view.theirWins}`}
                                        detail={personalize(view.winReason, room.seat, opponentName)}
                                        primaryLabel="Próxima Mão"
                                        onPrimary={requestNextHand}
                                />
                        </View>
                </ScreenContainer>
        );
}
