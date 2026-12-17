import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import "@/global.css";
import { colors } from '@/theme/colors';

export default function RootLayout() {
	return (
		<>
			<StatusBar style="light" />
			<Stack
				screenOptions={{
					headerShown: false,
					contentStyle: { backgroundColor: colors.spaceBg },
				}}
			/>
		</>
	);
}