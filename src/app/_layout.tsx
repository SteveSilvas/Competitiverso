import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
// Import de efeito colateral do CSS do NativeWind. Caminho relativo de
// propósito: o `_layout.tsx` fica em `src/app/`, o CSS em `src/global.css`.
import '../global.css';
import { RoomProvider } from '@/net/room/RoomProvider';
import { colors } from '@/theme/colors';

export default function RootLayout() {
	return (
		<SafeAreaProvider>
			<StatusBar style="light" />
			<RoomProvider>
				<Stack
					screenOptions={{
						headerShown: false,
						contentStyle: { backgroundColor: colors.spaceBg },
					}}
				/>
			</RoomProvider>
		</SafeAreaProvider>
	);
}