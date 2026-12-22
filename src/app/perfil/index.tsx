import { BackButton } from '@/components/BackButton';
import { Hexagon } from '@/components/Hexagon';
import { profileInitials } from '@/components/ProfileButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { MAX_NAME_LENGTH } from '@/net/room/roomTypes';
import { useRoom } from '@/net/room/roomContext';
import { colors } from '@/theme/colors';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

export default function PerfilScreen() {
        const room = useRoom();
        const [name, setName] = useState(room.nickname);
        const [feedback, setFeedback] = useState<'saved' | 'removed' | null>(null);
        const cleaned = name.replace(/\s+/g, ' ').trim();
        const displayName = room.nickname.trim();
        const canSave = cleaned.length > 0 && cleaned !== room.nickname;

        const handleSave = () => {
                if (!canSave) return;
                room.setNickname(cleaned);
                setName(cleaned);
                setFeedback('saved');
        };

        const handleRemove = () => {
                room.clearNickname();
                setName('');
                setFeedback('removed');
        };

        return (
                <ScreenContainer className="flex-1 bg-space-bg items-center">
                        <View className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-8">
                                <View className="self-start">
                                        <BackButton />
                                </View>

                                <Text className="text-slate-100 text-2xl font-extrabold text-center mt-4">Perfil</Text>
                                <Text className="text-slate-400 text-xs text-center mt-1">
                                        Como você aparece no Competitiverso.
                                </Text>

                                <ScrollView
                                        className="flex-1 mt-4"
                                        showsVerticalScrollIndicator={false}
                                        keyboardShouldPersistTaps="handled"
                                >
                                        <View className="items-center">
                                                <Hexagon
                                                        width={92}
                                                        color={colors.pastelLavender}
                                                        fillOpacity={0.16}
                                                        strokeWidth={1.6}
                                                >
                                                        <Text className="text-pastel-lavender font-black text-3xl">
                                                                {profileInitials(displayName)}
                                                        </Text>
                                                </Hexagon>
                                                <Text numberOfLines={1} className="text-slate-100 font-extrabold text-lg mt-2">
                                                        {displayName || 'Sem nome'}
                                                </Text>
                                                <Text className="text-slate-500 text-[11px] mt-1">
                                                        O apelido fica salvo só neste aparelho.
                                                </Text>
                                                <Pressable
                                                        onPress={() => router.push('/ranking')}
                                                        accessibilityRole="button"
                                                        className="mt-4 px-4 py-2.5 rounded-xl border border-pastel-lavender/40 bg-pastel-lavender/10 active:opacity-80"
                                                >
                                                        <Text className="text-center text-pastel-lavender text-xs font-extrabold">
                                                                Ver ranking e histórico
                                                        </Text>
                                                </Pressable>
                                        </View>

                                        <View className="mt-7 bg-space-surface border border-space-border rounded-2xl px-4 py-4">
                                                <Text className="text-slate-500 text-[10px] font-bold tracking-widest">
                                                        SEU APELIDO
                                                </Text>

                                                <TextInput
                                                        value={name}
                                                        onChangeText={(value) => {
                                                                setName(value);
                                                                setFeedback(null);
                                                        }}
                                                        placeholder="Ex.: Steve"
                                                        placeholderTextColor={colors.textSecondary}
                                                        maxLength={MAX_NAME_LENGTH}
                                                        autoCapitalize="words"
                                                        returnKeyType="done"
                                                        onSubmitEditing={handleSave}
                                                        accessibilityLabel="Seu apelido"
                                                        className="mt-2 bg-space-bg border border-space-border rounded-xl px-4 py-3 text-slate-100 text-base font-bold"
                                                />
                                                <Text className="text-slate-500 text-[10px] mt-1">
                                                        {cleaned.length}/{MAX_NAME_LENGTH} caracteres
                                                </Text>

                                                <Pressable
                                                        onPress={handleSave}
                                                        disabled={!canSave}
                                                        accessibilityRole="button"
                                                        accessibilityLabel="Salvar apelido"
                                                        accessibilityState={{ disabled: !canSave }}
                                                        className={`mt-3 py-3 rounded-xl ${canSave
                                                                        ? 'bg-pastel-lavender/20 border border-pastel-lavender/60 active:opacity-80'
                                                                        : 'bg-space-bg border border-space-border'
                                                                }`}
                                                >
                                                        <Text
                                                                className={`text-center font-extrabold text-xs ${canSave ? 'text-pastel-lavender' : 'text-slate-500'
                                                                        }`}
                                                        >
                                                                Salvar
                                                        </Text>
                                                </Pressable>

                                                {feedback === 'saved' && (
                                                        <Text className="text-pastel-mint text-[11px] text-center mt-2">
                                                                Apelido salvo.
                                                        </Text>
                                                )}
                                                {feedback === 'removed' && (
                                                        <Text className="text-pastel-mint text-[11px] text-center mt-2">
                                                                Apelido removido.
                                                        </Text>
                                                )}

                                                {displayName && (
                                                        <Pressable
                                                                onPress={handleRemove}
                                                                accessibilityRole="button"
                                                                accessibilityLabel="Remover apelido"
                                                                className="mt-3 py-2 active:opacity-60"
                                                        >
                                                                <Text className="text-center text-slate-500 text-[11px] font-bold">
                                                                        Remover apelido
                                                                </Text>
                                                        </Pressable>
                                                )}
                                        </View>

                                        <Text className="text-slate-500 text-[11px] leading-4 mt-4 px-1">
                                                O nome aparece no botão do perfil, na sala Bluetooth e no nome dela. Não há conta nem
                                                envio para servidores; o ranking e o histórico ficam só neste aparelho.
                                        </Text>
                                </ScrollView>
                        </View>
                </ScreenContainer>
        );
}
