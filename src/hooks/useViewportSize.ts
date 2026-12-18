import { useEffect, useState } from 'react';
import { Dimensions, Platform } from 'react-native';

type Size = { width: number; height: number };

const isWeb = Platform.OS === 'web';

// Tamanho de um celular comum: garante que o tabuleiro nunca fique com 0px caso
// a medição falhe (SSR, hidratação, viewport ainda não montado).
const FALLBACK: Size = { width: 375, height: 667 };

function readViewport(): Size {
	// No web o `Dimensions` do react-native-web pode ficar em 0 até o primeiro evento
	// de resize — o tabuleiro então era calculado com largura negativa e sumia.
	if (isWeb && typeof window !== 'undefined') {
		const width = window.innerWidth || document.documentElement.clientWidth || FALLBACK.width;
		const height = window.innerHeight || document.documentElement.clientHeight || FALLBACK.height;
		return { width, height };
	}
	const { width, height } = Dimensions.get('window');
	return { width: width || FALLBACK.width, height: height || FALLBACK.height };
}

export function useViewportSize(): Size {
	const [size, setSize] = useState<Size>(readViewport);

	useEffect(() => {
		const update = () => setSize(readViewport());
		update();

		if (isWeb && typeof window !== 'undefined') {
			window.addEventListener('resize', update);
			window.addEventListener('orientationchange', update);
			return () => {
				window.removeEventListener('resize', update);
				window.removeEventListener('orientationchange', update);
			};
		}

		const subscription = Dimensions.addEventListener('change', update);
		return () => subscription.remove();
	}, []);

	return size;
}
