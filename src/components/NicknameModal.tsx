import { MAX_NAME_LENGTH } from '@/net/room/roomTypes';
import { useState } from 'react';
import { Modal, Pressable, Text, TextInput, View } from 'react-native';

type Props = {
	onSave: (name: string) => void;
	onDismiss: () => void;
};

/**
 * Pedido de apelido no primeiro acesso: a home monta este campo quando a sessão
 * não tem nome, então o estado do input nasce vazio a cada abertura.
 */
export function NicknameModal({ onSave, onDismiss }: Props) {
	const [name, setName] = useState('');
	const cleaned = name.trim();

	return (
		<Modal visible transparent animationType="fade" onRequestClose={onDismiss}>
			<View className="flex-1 items-center justify-center px-4">
				<View className="absolute inset-0 bg-space-deep/85" />

				<View className="w-full max-w-md bg-space-surface border border-pastel-lavender/50 rounded-3xl px-5 py-5">
					<Text className="text-slate-100 text-lg font-extrabold">Como te chamamos?</Text>
					<Text className="text-slate-400 text-[11px] mt-1 leading-4">
						O apelido aparece no seu perfil, na sala Bluetooth e no nome dela (&quot;Sala do Steve&quot;). Fica salvo só no seu
						aparelho.
					</Text>

					<TextInput
						value={name}
						onChangeText={setName}
						placeholder="Ex.: Steve"
						placeholderTextColor="#64748B"
						maxLength={MAX_NAME_LENGTH}
						autoFocus
						returnKeyType="done"
						onSubmitEditing={() => cleaned && onSave(cleaned)}
						accessibilityLabel="Seu apelido"
						className="mt-4 bg-space-bg border border-space-border rounded-xl px-4 py-3 text-slate-100 text-base font-bold"
					/>

					<Pressable
						onPress={() => onSave(cleaned)}
						disabled={!cleaned}
						accessibilityRole="button"
						accessibilityLabel="Salvar apelido"
						accessibilityState={{ disabled: !cleaned }}
						className={`mt-4 py-3 rounded-xl ${cleaned ? 'bg-pastel-lavender/20 border border-pastel-lavender/60 active:opacity-80' : 'bg-space-bg border border-space-border'}`}
					>
						<Text className={`text-center font-extrabold text-xs ${cleaned ? 'text-pastel-lavender' : 'text-slate-500'}`}>
							Salvar
						</Text>
					</Pressable>

					<Pressable
						onPress={onDismiss}
						accessibilityRole="button"
						className="mt-2 py-2 active:opacity-70"
					>
						<Text className="text-center text-slate-500 text-[11px] font-bold">Depois</Text>
					</Pressable>
				</View>
			</View>
		</Modal>
	);
}
