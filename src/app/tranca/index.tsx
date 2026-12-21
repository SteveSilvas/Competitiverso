import {
        TrancaPlayer,
        TrancaState,
        addToMeld,
        createInitialTrancaState,
        createMeld,
        discardCard,
        drawFromDeck,
        hasCanastra,
        isDiscardLocked,
        playBotTurn,
        startNextHand,
        takeDeadPile,
        takeDiscard,
} from '@/engines/tranca/trancaEngine';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { BackButton } from '@/components/BackButton';
import { GameModeSelector } from '@/components/GameModePicker';
import { ScreenContainer } from '@/components/ScreenContainer';
import { TrancaHand, TrancaMelds, TrancaPiles } from '@/components/TrancaTable';
import { TurnBanner } from '@/components/TurnBanner';
import { VictoryModal } from '@/components/VictoryModal';
import { GameMode } from '@/constants/gameModes';
import { resolveLocalMode, setPreferredMode, useGameModePreference } from '@/hooks/useGameModePreference';
import { personalize } from '@/net/seatText';
import { colors } from '@/theme/colors';

export default function TrancaScreen() {
        const [game, setGame] = useState<TrancaState>(createInitialTrancaState);
        const [selectedIds, setSelectedIds] = useState<string[]>([]);
        const [selectedMeldId, setSelectedMeldId] = useState<string | null>(null);
        const [notice, setNotice] = useState<string | null>(null);

        const { mode: modeParam } = useLocalSearchParams<{ mode?: string }>();
        const mode = resolveLocalMode('tranca', modeParam, useGameModePreference());
        const vsBot = mode !== 'versus';

        // No modo versus cada jogador vê a própria mão: o slot ativo é quem joga.
        const handSlot: TrancaPlayer = vsBot ? 'PLAYER' : game.turn;
        const active = handSlot === 'PLAYER' ? game.player : game.bot;
        const opponent = handSlot === 'PLAYER' ? game.bot : game.player;
        const activeDeadPile = game.deadPiles[handSlot === 'PLAYER' ? 0 : 1] ?? [];

        const gameOver = Boolean(game.winner) || game.phase === 'GAMEOVER';
        const canAct = !gameOver && (!vsBot || game.turn === 'PLAYER');
        const canDraw = canAct && game.phase === 'DRAW';
        const canPlay = canAct && game.phase === 'PLAY';
        const canTakeDiscard = canDraw && game.discard.length > 0 && !isDiscardLocked(game.discard);
        const canTakeDead =
                canDraw && activeDeadPile.length > 0 && !active.gotDead && hasCanastra(active);

        const playerLabel = vsBot ? 'Você' : 'Jogador 1';
        const opponentLabel = vsBot ? 'Bot' : 'Jogador 2';
        const activeLabel = handSlot === 'PLAYER' ? playerLabel : opponentLabel;

        const displayText = (text: string) => {
                if (vsBot) return text;
                const viewer = handSlot === 'PLAYER' ? 'HOST' : 'GUEST';
                const opponentName = handSlot === 'PLAYER' ? 'Jogador 2' : 'Jogador 1';
                return personalize(text, viewer, opponentName);
        };

        // Turno do bot: compra, baixa os jogos e descarta sozinho.
        useEffect(() => {
                if (!vsBot || gameOver || game.turn !== 'BOT' || game.phase !== 'DRAW') return;

                const timer = setTimeout(() => setGame((prev) => playBotTurn(prev)), 800);
                return () => clearTimeout(timer);
        }, [game, vsBot, gameOver]);

        const clearSelection = () => {
                setSelectedIds([]);
                setSelectedMeldId(null);
        };

        const handleModeChange = (next: GameMode) => {
                setPreferredMode(next);
                router.setParams({ mode: next });
                clearSelection();
                setNotice(null);
                setGame(createInitialTrancaState());
        };

        const handleReset = () => {
                clearSelection();
                setNotice(null);
                setGame((prev) => ({
                        ...createInitialTrancaState(),
                        playerWins: prev.playerWins,
                        botWins: prev.botWins,
                }));
        };

        const handleNextHand = () => {
                clearSelection();
                setNotice(null);
                setGame((prev) => startNextHand(prev));
        };

        const handleDraw = (source: 'DECK' | 'DISCARD' | 'DEAD') => {
                if (!canDraw) return;

                const next =
                        source === 'DECK'
                                ? drawFromDeck(game, handSlot)
                                : source === 'DISCARD'
                                        ? takeDiscard(game, handSlot)
                                        : takeDeadPile(game, handSlot);

                if (next === game) return;
                clearSelection();
                setNotice(null);
                setGame(next);
        };

        const toggleCard = (cardId: string) => {
                if (!canPlay) return;
                setSelectedIds((prev) =>
                        prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
                );
                setNotice(null);
        };

        const handleCreateMeld = () => {
                if (!canPlay) return;
                if (selectedIds.length < 3) {
                        setNotice('Selecione pelo menos 3 cartas para baixar um jogo.');
                        return;
                }

                const before = active.melds.length;
                const next = createMeld(game, handSlot, selectedIds);
                const after = (handSlot === 'PLAYER' ? next.player : next.bot).melds.length;

                if (!next.winner && after === before) {
                        setNotice(next.lastAction);
                        return;
                }

                clearSelection();
                setNotice(null);
                setGame(next);
        };

        const handleAddToMeld = () => {
                if (!canPlay || !selectedMeldId) {
                        setNotice('Toque em um jogo seu para escolher onde encaixar as cartas.');
                        return;
                }
                if (selectedIds.length === 0) {
                        setNotice('Selecione as cartas que continuam o jogo.');
                        return;
                }

                const before = active.hand.length;
                const next = addToMeld(game, handSlot, selectedMeldId, selectedIds);
                const after = (handSlot === 'PLAYER' ? next.player : next.bot).hand.length;

                if (!next.winner && after === before) {
                        setNotice(next.lastAction);
                        return;
                }

                clearSelection();
                setNotice(null);
                setGame(next);
        };

        const handleDiscard = () => {
                if (!canPlay) return;
                if (selectedIds.length !== 1) {
                        setNotice('Selecione exatamente 1 carta para descartar.');
                        return;
                }

                const next = discardCard(game, handSlot, selectedIds[0]);
                if (next === game) {
                        setNotice('Escolha uma carta da mão.');
                        return;
                }

                clearSelection();
                setNotice(null);
                setGame(next);
        };

        const getStatus = () => {
                if (gameOver) return displayText(game.winReason);
                if (!vsBot && game.phase === 'DRAW') {
                        return 'Compre do monte, do lixo ou do morto.';
                }
                if (vsBot && game.turn === 'BOT') return 'Bot jogando...';
                if (game.phase === 'PLAY' && selectedIds.length > 0) {
                        return `${selectedIds.length} carta(s) selecionada(s). Baixe um jogo, acrescente ou descarte.`;
                }
                return displayText(game.lastAction);
        };

        const turnLabel = gameOver
                ? 'Mão encerrada'
                : vsBot
                        ? game.turn === 'PLAYER'
                                ? 'Sua vez'
                                : 'Bot jogando'
                        : `Vez do ${activeLabel}`;

        const winnerTitle = game.winner === 'DRAW'
                ? 'Empate'
                : vsBot
                        ? game.winner === 'PLAYER'
                                ? 'Você venceu!'
                                : 'O bot venceu'
                        : game.winner === 'PLAYER'
                                ? 'Jogador 1 venceu!'
                                : 'Jogador 2 venceu!';

        const activeMeldNote = `${active.redThrees.length} vermelho(s) 3 · ${
                active.gotDead
                        ? 'morto já pego'
                        : hasCanastra(active)
                                ? 'morto liberado'
                                : 'morto bloqueado (precisa de canastra)'
        }`;

        const opponentMeldNote = `${opponent.hand.length} carta(s) na mão · ${opponent.redThrees.length} vermelho(s) 3`;

        return (
                <ScreenContainer className="flex-1 bg-space-bg items-center">
                        <View className="flex-1 w-full max-w-md self-center px-4 pt-4 pb-4">
                                <ScrollView
                                                className="flex-1"
                                                contentContainerStyle={{ paddingBottom: 12 }}
                                                showsVerticalScrollIndicator={false}
                                        >
                                        <View className="flex-row items-center justify-between">
                                                <BackButton />

                                                <View className="flex-row gap-2">
                                                        <GameModeSelector gameId="tranca" mode={mode} onChange={handleModeChange} />

                                                        <Pressable
                                                                onPress={handleReset}
                                                                className="bg-space-surface border border-pastel-lavender/40 px-4 py-2 rounded-xl active:opacity-75"
                                                        >
                                                                <Text className="text-pastel-lavender font-bold text-xs">
                                                                        ↻ Reiniciar
                                                                </Text>
                                                        </Pressable>
                                                </View>
                                        </View>

                                        <View className="items-center mt-3">
                                                <Text className="text-slate-100 text-2xl font-extrabold">Tranca</Text>
                                                <Text className="text-slate-500 text-[11px] font-semibold mb-3">
                                                        Canastra, lixo e morto — bata primeiro
                                                </Text>

                                                <View className="flex-row w-full gap-3">
                                                        <View className="flex-1 bg-space-surface border border-pastel-peach/40 rounded-2xl p-3 items-center">
                                                                <Text
                                                                        className="text-pastel-peach font-extrabold text-[10px]"
                                                                        numberOfLines={1}
                                                                >
                                                                        {playerLabel.toUpperCase()}
                                                                </Text>
                                                                <Text className="text-slate-100 text-xl font-black mt-1">
                                                                        {game.playerWins}
                                                                </Text>
                                                        </View>

                                                        <View className="flex-1 bg-space-surface border border-pastel-sky/40 rounded-2xl p-3 items-center">
                                                                <Text
                                                                        className="text-pastel-sky font-extrabold text-[10px]"
                                                                        numberOfLines={1}
                                                                >
                                                                        {opponentLabel.toUpperCase()}
                                                                </Text>
                                                                <Text className="text-slate-100 text-xl font-black mt-1">
                                                                        {game.botWins}
                                                                </Text>
                                                        </View>

                                                        <View className="flex-1 bg-space-surface border border-space-border rounded-2xl p-3 items-center">
                                                                <Text className="text-slate-400 font-extrabold text-[10px]">
                                                                        MONTE
                                                                </Text>
                                                                <Text className="text-slate-100 text-xl font-black mt-1">
                                                                        {game.deck.length}
                                                                </Text>
                                                        </View>
                                                </View>
                                        </View>

                                        <TurnBanner
                                                className="mt-3"
                                                color={
                                                        vsBot
                                                                ? game.turn === 'PLAYER'
                                                                        ? colors.pastelPeach
                                                                        : colors.pastelMint
                                                                : handSlot === 'PLAYER'
                                                                        ? colors.pastelPeach
                                                                        : colors.pastelSky
                                                }
                                                icon={vsBot && game.turn === 'BOT' ? '🤖' : '🂡'}
                                                label={turnLabel}
                                                hint={getStatus()}
                                                kicker={gameOver ? 'MÃO ENCERRADA' : undefined}
                                                muted={gameOver || (vsBot && game.turn === 'BOT')}
                                        />

                                        <TrancaPiles
                                                deckCount={game.deck.length}
                                                discardTop={game.discard[game.discard.length - 1] ?? null}
                                                discardCount={game.discard.length}
                                                deadCount={activeDeadPile.length}
                                                canDraw={canDraw}
                                                canTakeDiscard={canTakeDiscard}
                                                canTakeDead={canTakeDead}
                                                onDraw={() => handleDraw('DECK')}
                                                onTakeDiscard={() => handleDraw('DISCARD')}
                                                onTakeDead={() => handleDraw('DEAD')}
                                        />

                                        <View className="gap-3 mt-2">
                                                <TrancaMelds
                                                        melds={opponent.melds}
                                                        ownerLabel={opponentLabel}
                                                        accentColor={
                                                                vsBot
                                                                        ? colors.pastelMint
                                                                        : handSlot === 'PLAYER'
                                                                                ? colors.pastelSky
                                                                                : colors.pastelPeach
                                                        }
                                                        emptyHint="Nenhum jogo baixado ainda."
                                                        note={opponentMeldNote}
                                                />

                                                <View className="h-px bg-space-border" />

                                                <TrancaMelds
                                                        melds={active.melds}
                                                        ownerLabel={activeLabel}
                                                        accentColor={handSlot === 'PLAYER' ? colors.pastelPeach : colors.pastelSky}
                                                        emptyHint="Toque em 3+ cartas da mão e baixe um jogo."
                                                        note={activeMeldNote}
                                                        selectedMeldId={canPlay ? selectedMeldId : null}
                                                        onSelectMeld={
                                                                canPlay
                                                                        ? (meldId) =>
                                                                                        setSelectedMeldId((prev) =>
                                                                                                prev === meldId ? null : meldId
                                                                                        )
                                                                        : undefined
                                                        }
                                                />
                                        </View>

                                        <View className="mt-4">
                                                <View className="flex-row items-center justify-between mb-2">
                                                        <Text className="text-slate-300 font-bold text-sm">
                                                                {vsBot ? 'Sua mão' : `Mão do ${activeLabel}`} ({active.hand.length})
                                                        </Text>
                                                        {canPlay ? (
                                                                <Text className="text-slate-500 text-[9px] font-bold tracking-widest">
                                                                        TOQUE PARA SELECIONAR
                                                                </Text>
                                                        ) : null}
                                                </View>

                                                <TrancaHand
                                                        hand={active.hand}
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
                                </ScrollView>

                                <View className="pt-3">
                                        {gameOver ? (
                                                <Pressable
                                                        onPress={handleNextHand}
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
                                                                        onPress={handleCreateMeld}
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
                                                                        onPress={handleAddToMeld}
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
                                                                        onPress={handleDiscard}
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
                                                                                onPress={clearSelection}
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
                                                        {vsBot && game.turn === 'BOT'
                                                                ? 'O bot está jogando…'
                                                                : 'Compre do monte, pegue o lixo ou o morto.'}
                                                </Text>
                                        )}
                                </View>

                                <VictoryModal
                                        visible={gameOver}
                                        outcome={
                                                game.winner === 'DRAW'
                                                        ? 'draw'
                                                        : vsBot
                                                                ? game.winner === 'PLAYER'
                                                                        ? 'win'
                                                                        : 'loss'
                                                                : 'win'
                                        }
                                        accentColor={
                                                vsBot || game.winner === 'DRAW' || !game.winner
                                                        ? undefined
                                                        : game.winner === 'PLAYER'
                                                                ? colors.pastelPeach
                                                                : colors.pastelSky
                                        }
                                        kicker={vsBot ? undefined : 'FIM DE JOGO'}
                                        title={winnerTitle}
                                        subtitle={`Placar da partida: ${game.playerWins} × ${game.botWins}`}
                                        detail={displayText(game.winReason)}
                                        primaryLabel="Próxima Mão"
                                        onPrimary={handleNextHand}
                                />
                        </View>
                </ScreenContainer>
        );
}
