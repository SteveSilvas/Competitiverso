import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
// Caminho relativo de propósito: o alias `@/` é resolvido pelo TypeScript e
// pelo Metro para módulos JS/TS, mas o import de efeito colateral do CSS
// precisa resolver igual no bundler e no editor.
import '../global.css';
import { colors } from '@/theme/colors';

export default function RootLayout() {
	return (
		<SafeAreaProvider>
			<StatusBar style="light" />
			<Stack
				screenOptions={{
					headerShown: false,
					contentStyle: { backgroundColor: colors.spaceBg },
				}}
			/>
		</SafeAreaProvider>
	);
}