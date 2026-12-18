import { useEffect, useState } from 'react';
import { Animated, Text, View } from 'react-native';
import { colors } from '@/theme/colors';

type Props = {
	/** Nome de quem joga agora: "Sua vez", "Bot", "Brancas"... */
	label: string;
	/** Cor de acento do jogador (token de `@/theme/colors`). */
	color: string;
	/** Instrução curta do que ele pode fazer agora. */
	hint?: string;
	/** Símbolo dentro do avatar: "X", "♔", "🤖". Sem ícone vira uma bolinha. */
	icon?: string;
	/** Informação curta à direita: "Turno 3", "Vale 3". */
	meta?: string;
	/** Jogador sem ação no momento (bot pensando, partida encerrada). */
	muted?: boolean;
	/** Sobrescreve o rótulo pequeno acima do nome ("JOGADOR DA VEZ"). */
	kicker?: string;
	className?: string;
};

// Faixa do jogador da vez: em todos os jogos o turno é a informação mais
// importante da tela, então ela ganha cor, avatar pulsando e a dica de ação.
export function TurnBanner({
	label,
	color,
	hint,
	icon,
	meta,
	muted = false,
	kicker,
	className = '',
}: Props) {
	const [pulse] = useState(() => new Animated.Value(1));

	useEffect(() => {
		if (muted) {
			pulse.setValue(1);
			return;
		}

		const loop = Animated.loop(
			Animated.sequence([
				Animated.timing(pulse, { toValue: 1.14, duration: 700, useNativeDriver: false }),
				Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: false }),
			])
		);
		loop.start();

		return () => loop.stop();
	}, [muted, pulse]);

	const accent = muted ? colors.border : color;

	return (
		<View
			accessibilityRole="text"
			accessibilityLabel={`Jogador da vez: ${label}`}
			className={`w-full flex-row items-center gap-3 rounded-2xl border px-3.5 py-2.5 ${className}`}
			style={{ borderColor: accent, backgroundColor: muted ? colors.surface : `${color}1F` }}
		>
			<Animated.View
				className="w-9 h-9 rounded-full items-center justify-center"
				style={{ backgroundColor: muted ? colors.border : color, transform: [{ scale: pulse }] }}
			>
				{icon ? (
					<Text className="text-base font-black" style={{ color: colors.spaceDeep }}>
						{icon}
					</Text>
				) : (
					<View className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: colors.spaceDeep }} />
				)}
			</Animated.View>

			<View className="flex-1">
				<Text
					className="text-[9px] font-bold tracking-[1.5px]"
					style={{ color: muted ? colors.textSecondary : color }}
				>
					{kicker ?? (muted ? 'AGUARDE' : 'JOGADOR DA VEZ')}
				</Text>
				<Text numberOfLines={1} className="text-slate-50 font-extrabold text-sm">
					{label}
				</Text>
				{hint ? (
					<Text numberOfLines={2} className="text-slate-400 text-[11px] font-semibold mt-0.5">
						{hint}
					</Text>
				) : null}
			</View>

			{meta ? (
				<Text className="text-slate-400 text-[10px] font-bold uppercase">{meta}</Text>
			) : null}
		</View>
	);
}
