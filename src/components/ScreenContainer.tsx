import { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = {
	children: ReactNode;
	className?: string;
};

// O app roda em edge-to-edge no Android: sem os insets o conteúdo fica embaixo
// da barra de status e da barra de navegação.
export function ScreenContainer({ children, className }: Props) {
	const insets = useSafeAreaInsets();

	return (
		<View
			className={className}
			style={{
				paddingTop: insets.top,
				paddingBottom: insets.bottom,
				paddingLeft: insets.left,
				paddingRight: insets.right,
			}}
		>
			{children}
		</View>
	);
}
