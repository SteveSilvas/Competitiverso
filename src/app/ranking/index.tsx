import { BackButton } from '@/components/BackButton';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ScreenContainer } from '@/components/ScreenContainer';
import { GAMES_CATALOG } from '@/constants/games';
import {
        clearHistory,
        readHistory,
        type MatchHistory,
        type MatchMode,
        type MatchOutcome,
} from '@/storage/history';
import { clearRecords, readRecords, type SoloRecords } from '@/storage/records';
import { colors } from '@/theme/colors';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

const OUTCOME_LABEL: Record<MatchOutcome, string> = {
        win: 'Vitória',
        loss: 'Derrota',
        draw: 'Empate',
};

const OUTCOME_GLYPH: Record<MatchOutcome, string> = {
        win: '★',
        loss: '✕',
        draw: '◎',
};

const OUTCOME_BOX: Record<MatchOutcome, string> = {
        win: 'bg-pastel-mint/15 border-pastel-mint/40',
        loss: 'bg-pastel-coral/15 border-pastel-coral/40',
        draw: 'bg-slate-500/15 border-slate-500/40',
};

const OUTCOME_TEXT: Record<MatchOutcome, string> = {
        win: 'text-pastel-mint',
        loss: 'text-pastel-coral',
        draw: 'text-slate-300',
};

const MODE_LABEL: Record<MatchMode, string> = {
        bot: 'No aparelho',
        online: 'Sala Bluetooth',
};

interface GameSummary {
        gameId: string;
        gameTitle: string;
        total: number;
        wins: number;
        losses: number;
        draws: number;
        rate: number;
}

function pad(value: number): string {
        return String(value).padStart(2, '0');
}

function formatWhen(at: number): string {
        const date = new Date(at);
        return `${pad(date.getDate())}/${pad(date.getMonth() + 1)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function RankingScreen() {
        const [history, setHistory] = useState<MatchHistory>({ matches: [] });
        const [records, setRecords] = useState<SoloRecords>({});
        const [loaded, setLoaded] = useState(false);
        const [confirmClear, setConfirmClear] = useState(false);

        useEffect(() => {
                let alive = true;
                Promise.all([readHistory(), readRecords()])
                        .then(([data, saved]) => {
                                if (!alive) return;
                                setHistory(data);
                                setRecords(saved);
                        })
                        .finally(() => {
                                if (alive) setLoaded(true);
                        });
                return () => {
                        alive = false;
                };
        }, []);

        const totals = useMemo(
                () =>
                        history.matches.reduce(
                                (acc, match) => {
                                        acc.total += 1;
                                        acc[match.outcome] += 1;
                                        return acc;
                                },
                                { total: 0, win: 0, loss: 0, draw: 0 },
                        ),
                [history],
        );

        const games = useMemo(() => {
                const byGame = new Map<string, GameSummary>();
                for (const match of history.matches) {
                        const current = byGame.get(match.gameId) ?? {
                                gameId: match.gameId,
                                gameTitle: match.gameTitle,
                                total: 0,
                                wins: 0,
                                losses: 0,
                                draws: 0,
                                rate: 0,
                        };
                        current.total += 1;
                        if (match.outcome === 'win') current.wins += 1;
                        if (match.outcome === 'loss') current.losses += 1;
                        if (match.outcome === 'draw') current.draws += 1;
                        current.rate = Math.round((current.wins / current.total) * 100);
                        byGame.set(match.gameId, current);
                }
                return [...byGame.values()].sort((a, b) => b.total - a.total || b.wins - a.wins);
        }, [history]);

        const bests = useMemo(
                () =>
                        Object.entries(records)
                                .map(([gameId, score]) => ({
                                        gameId,
                                        score,
                                        gameTitle: GAMES_CATALOG.find((game) => game.id === gameId)?.title ?? gameId,
                                }))
                                .sort((a, b) => b.score - a.score),
                [records],
        );

        const rate = totals.total ? Math.round((totals.win / totals.total) * 100) : 0;
        const recent = history.matches.slice(0, 15);

        const handleClear = async () => {
                await Promise.all([clearHistory(), clearRecords()]);
                setHistory({ matches: [] });
                setRecords({});
                setConfirmClear(false);
        };

        return (
                <ScreenContainer className="flex-1 bg-space-bg items-center">
                        <View className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-8">
                                <View className="self-start">
                                        <BackButton />
                                </View>

                                <Text className="text-slate-100 text-2xl font-extrabold text-center mt-4">Ranking local</Text>
                                <Text className="text-slate-400 text-xs text-center mt-1">
                                        Partidas contra o bot e pela sala Bluetooth neste aparelho, com os recordes do modo solo.
                                </Text>

                                <ScrollView className="flex-1 mt-4" showsVerticalScrollIndicator={false}>
                                        {!loaded && (
                                                <Text className="text-slate-500 text-xs text-center py-8">Carregando histórico…</Text>
                                        )}

                                        {loaded && bests.length > 0 && (
                                                <>
                                                        <Text className="text-pastel-rose text-[10px] font-bold tracking-widest mt-4 mb-2">
                                                                RECORDES SOLO
                                                        </Text>
                                                        {bests.map((record) => (
                                                                <View
                                                                        key={record.gameId}
                                                                        className="flex-row items-center gap-3 bg-space-surface border border-pastel-rose/30 rounded-2xl px-4 py-3 mb-2"
                                                                >
                                                                        <MaterialCommunityIcons
                                                                                name="trophy-outline"
                                                                                size={20}
                                                                                color={colors.pastelRose}
                                                                        />
                                                                        <View className="flex-1">
                                                                                <Text className="text-slate-100 text-xs font-extrabold">
                                                                                        {record.gameTitle}
                                                                                </Text>
                                                                                <Text className="text-slate-500 text-[10px] mt-0.5">Modo solo</Text>
                                                                        </View>
                                                                        <Text className="text-pastel-rose text-sm font-black">
                                                                                {record.score} pts
                                                                        </Text>
                                                                </View>
                                                        ))}
                                                </>
                                        )}

                                        {loaded && history.matches.length === 0 && bests.length === 0 && (
                                                <View className="mt-4 bg-space-surface border border-space-border rounded-3xl px-5 py-8 items-center">
                                                        <MaterialCommunityIcons name="flag-checkered" size={34} color={colors.pastelLavender} />
                                                        <Text className="text-slate-100 text-base font-extrabold mt-3">
                                                                Ainda sem partidas
                                                        </Text>
                                                        <Text className="text-slate-400 text-xs text-center leading-5 mt-2">
                                                                Jogue contra o bot ou pela sala Bluetooth para começar o histórico. Partidas versus no
                                                                mesmo aparelho não entram no ranking; no modo solo fica guardado só o recorde.
                                                        </Text>
                                                </View>
                                        )}

                                        {loaded && history.matches.length > 0 && (
                                                <>
                                                        <View className="bg-space-surface border border-space-border rounded-3xl px-5 py-5">
                                                                <Text className="text-slate-500 text-[10px] font-bold tracking-widest">
                                                                        APROVEITAMENTO
                                                                </Text>
                                                                <View className="flex-row items-end gap-2 mt-1">
                                                                        <Text className="text-pastel-mint text-4xl font-black">{rate}%</Text>
                                                                        <Text className="text-slate-400 text-xs font-semibold mb-1">
                                                                                {totals.win} vitória{totals.win === 1 ? '' : 's'}
                                                                        </Text>
                                                                </View>

                                                                <View className="flex-row gap-2 mt-4">
                                                                        <View className="flex-1 bg-space-bg border border-space-border rounded-xl px-3 py-2">
                                                                                <Text className="text-slate-500 text-[10px] font-bold">PARTIDAS</Text>
                                                                                <Text className="text-slate-100 text-lg font-black mt-0.5">{totals.total}</Text>
                                                                        </View>
                                                                        <View className="flex-1 bg-space-bg border border-pastel-mint/30 rounded-xl px-3 py-2">
                                                                                <Text className="text-pastel-mint text-[10px] font-bold">VITÓRIAS</Text>
                                                                                <Text className="text-pastel-mint text-lg font-black mt-0.5">{totals.win}</Text>
                                                                        </View>
                                                                        <View className="flex-1 bg-space-bg border border-pastel-coral/30 rounded-xl px-3 py-2">
                                                                                <Text className="text-pastel-coral text-[10px] font-bold">DERROTAS</Text>
                                                                                <Text className="text-pastel-coral text-lg font-black mt-0.5">{totals.loss}</Text>
                                                                        </View>
                                                                </View>

                                                                <Text className="text-slate-500 text-[10px] mt-3">
                                                                        Empates: {totals.draw}
                                                                </Text>
                                                        </View>

                                                        <Text className="text-pastel-lavender text-[10px] font-bold tracking-widest mt-6 mb-2">
                                                                POR JOGO
                                                        </Text>

                                                        {games.map((game) => (
                                                                <View
                                                                        key={game.gameId}
                                                                        className="bg-space-surface border border-space-border rounded-2xl px-4 py-3 mb-2"
                                                                >
                                                                        <View className="flex-row items-center justify-between gap-3">
                                                                                <Text className="text-slate-100 text-sm font-extrabold flex-1">
                                                                                        {game.gameTitle}
                                                                                </Text>
                                                                                <Text className="text-pastel-mint text-sm font-black">{game.rate}%</Text>
                                                                        </View>
                                                                        <View className="h-1.5 rounded-full bg-space-bg mt-2 overflow-hidden">
                                                                                <View
                                                                                        className="h-full rounded-full bg-pastel-mint"
                                                                                        style={{ width: `${game.rate}%` }}
                                                                                />
                                                                        </View>
                                                                        <Text className="text-slate-500 text-[10px] mt-1.5">
                                                                                {game.total} partida{game.total === 1 ? '' : 's'} · {game.wins}V ·{' '}
                                                                                {game.losses}D · {game.draws}E
                                                                        </Text>
                                                                </View>
                                                        ))}

                                                        <Text className="text-pastel-lavender text-[10px] font-bold tracking-widest mt-6 mb-2">
                                                                ÚLTIMAS PARTIDAS
                                                        </Text>

                                                        {recent.map((match) => (
                                                                <View
                                                                        key={match.id}
                                                                        className="flex-row items-center gap-3 bg-space-surface border border-space-border rounded-2xl px-4 py-3 mb-2"
                                                                >
                                                                        <View
                                                                                className={`w-9 h-9 rounded-xl border items-center justify-center ${OUTCOME_BOX[match.outcome]}`}
                                                                        >
                                                                                <Text className={`text-sm font-black ${OUTCOME_TEXT[match.outcome]}`}>{OUTCOME_GLYPH[match.outcome]}</Text>
                                                                        </View>
                                                                        <View className="flex-1">
                                                                                <Text className="text-slate-100 text-xs font-extrabold">{match.gameTitle}</Text>
                                                                                <Text className="text-slate-500 text-[10px] mt-0.5">
                                                                                        {MODE_LABEL[match.mode]} · {formatWhen(match.at)}
                                                                                </Text>
                                                                        </View>
                                                                        <Text className={`text-[10px] font-extrabold ${OUTCOME_TEXT[match.outcome]}`}>
                                                                                {OUTCOME_LABEL[match.outcome]}
                                                                        </Text>
                                                                </View>
                                                        ))}

                                                </>
                                        )}

                                        {loaded && (history.matches.length > 0 || bests.length > 0) && (
                                                <>
                                                        {confirmClear ? (
                                                                <View className="mt-3 bg-space-surface border border-pastel-coral/40 rounded-2xl px-4 py-4">
                                                                        <Text className="text-slate-100 text-sm font-extrabold text-center">
                                                                                Apagar histórico e recordes?
                                                                        </Text>
                                                                        <Text className="text-slate-400 text-[11px] text-center mt-1">
                                                                                Essa ação não pode ser desfeita.
                                                                        </Text>
                                                                        <View className="flex-row gap-2 mt-3">
                                                                                <Pressable
                                                                                        onPress={() => setConfirmClear(false)}
                                                                                        accessibilityRole="button"
                                                                                        className="flex-1 py-2.5 rounded-xl border border-space-border active:opacity-75"
                                                                                >
                                                                                        <Text className="text-center text-slate-300 text-xs font-bold">Cancelar</Text>
                                                                                </Pressable>
                                                                                <Pressable
                                                                                        onPress={handleClear}
                                                                                        accessibilityRole="button"
                                                                                        className="flex-1 py-2.5 rounded-xl bg-pastel-coral/20 border border-pastel-coral/60 active:opacity-80"
                                                                                >
                                                                                        <Text className="text-center text-pastel-coral text-xs font-extrabold">Apagar</Text>
                                                                                </Pressable>
                                                                        </View>
                                                                </View>
                                                        ) : (
                                                                <Pressable
                                                                        onPress={() => setConfirmClear(true)}
                                                                        accessibilityRole="button"
                                                                        className="mt-3 py-3 active:opacity-60"
                                                                >
                                                                        <Text className="text-center text-slate-500 text-[11px] font-bold">
                                                                                Limpar histórico e recordes
                                                                        </Text>
                                                                </Pressable>
                                                        )}
                                                </>
                                        )}
                                </ScrollView>
                        </View>
                </ScreenContainer>
        );
}
