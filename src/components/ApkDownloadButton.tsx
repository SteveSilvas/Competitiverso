import { Hexagon } from '@/components/Hexagon';
import { APK_DOWNLOAD_URL } from '@/constants/appLinks';
import { colors } from '@/theme/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Linking, Pressable, Text, View } from 'react-native';

/** Verde do robô do Android, o mesmo da marca. */
const ANDROID_GREEN = '#3DDC84';

const APK_ACCESSIBILITY_LABEL = 'Baixar o APK do Android';

function openApk() {
	void Linking.openURL(APK_DOWNLOAD_URL);
}

/**
 * Hexágono do APK no cabeçalho da home (desktop), no mesmo formato do modo de
 * jogo e do perfil: ícone dentro, robô verde e o rótulo embaixo.
 */
export function ApkHexButton() {
	return (
		<Pressable
			onPress={openApk}
			accessibilityRole="link"
			accessibilityLabel={APK_ACCESSIBILITY_LABEL}
			testID="baixar-apk"
			className="items-center active:opacity-75"
			style={{ width: 72 }}
		>
			<Hexagon width={50} color={colors.pastelMint} fillOpacity={0.16} strokeWidth={1.4}>
				<MaterialCommunityIcons name="download" size={23} color={colors.pastelMint} />
			</Hexagon>
			<View className="flex-row items-center justify-center gap-1 mt-1">
				<MaterialCommunityIcons name="android" size={11} color={ANDROID_GREEN} />
				<Text numberOfLines={1} className="text-pastel-mint font-bold text-[9px]">
					Baixar APK
				</Text>
			</View>
		</Pressable>
	);
}

/** Versão larga para a home estreita (navegador no celular), onde o hexágono não cabe. */
export function ApkDownloadCard() {
	return (
		<Pressable
			onPress={openApk}
			accessibilityRole="link"
			accessibilityLabel={APK_ACCESSIBILITY_LABEL}
			testID="baixar-apk-card"
			className="mb-4 self-start flex-row items-center gap-3 bg-space-surface border border-pastel-mint/50 rounded-xl px-3.5 py-2.5 active:opacity-75"
		>
			<MaterialCommunityIcons name="android" size={20} color={ANDROID_GREEN} />
			<View>
				<Text className="text-slate-100 text-xs font-extrabold">Baixar o APK (Android)</Text>
				<Text className="text-slate-500 text-[10px] mt-0.5">Última versão, APK universal — ~130 MB</Text>
			</View>
		</Pressable>
	);
}
