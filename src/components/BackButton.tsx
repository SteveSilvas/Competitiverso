import { router, useCanGoBack } from 'expo-router';
import { Pressable, Text } from 'react-native';

/**
 * Volta para a tela anterior. Sem histórico — link direto, refresh no navegador
 * ou deep link — o `router.back()` não tem para onde ir e o botão parecia morto,
 * então nesse caso a home substitui a rota atual.
 */
export function BackButton() {
	const canGoBack = useCanGoBack();

	return (
		<Pressable
			onPress={() => (canGoBack ? router.back() : router.replace('/'))}
			hitSlop={8}
			accessibilityRole="button"
			accessibilityLabel="Voltar"
			className="bg-space-surface border border-space-border px-4 py-2 rounded-xl active:opacity-75"
		>
			<Text className="text-slate-200 font-semibold text-sm">← Voltar</Text>
		</Pressable>
	);
}
