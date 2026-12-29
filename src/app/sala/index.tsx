import { BackButton } from '@/components/BackButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { lanAvailable } from '@/constants/gameModes';
import { roomLinkTarget } from '@/net/lanDiscovery';
import { useRoom } from '@/net/room/roomContext';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Pressable, Text, View } from 'react-native';

/**
 * Link de convite da sala: `competitiverso://sala?lan=192.168.0.10:45455&code=1234`.
 * Abre o modal já conectando, para ninguém precisar digitar IP e código.
 */
export default function SalaLinkScreen() {
	const params = useLocalSearchParams<{ lan?: string; code?: string }>();
	const room = useRoom();
	const available = lanAvailable();
	const target = roomLinkTarget(params.lan, params.code);
	const started = useRef(false);

	useEffect(() => {
		if (!available || !target || started.current) return;
		started.current = true;
		room.selectTransport('lan');
		room.openModal();
		room.joinRoom(target.code, target.address);
		router.replace('/');
	}, [available, room, target]);

	const openRoom = () => {
		room.openModal();
		router.replace('/');
	};

	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-8">
				<View className="self-start">
					<BackButton />
				</View>

				<Text className="text-slate-100 text-2xl font-extrabold text-center mt-4">
					{target ? `Sala ${target.code}` : 'Link da sala'}
				</Text>
				<Text className="text-slate-400 text-xs text-center mt-1">
					{!available
						? 'Abra este link no celular para conectar.'
						: target
							? 'Conectando pelo link do convite…'
							: 'Falta o endereço ou o código no link.'}
				</Text>

				<View testID="sala-link" className="mt-4 bg-space-surface border border-space-border rounded-2xl px-4 py-3">
					<Text className="text-pastel-lavender text-[10px] font-bold tracking-widest">
						{available ? 'LINK INCOMPLETO' : 'SÓ NO APP'}
					</Text>
					<Text className="text-slate-300 text-xs leading-5 mt-1">
						{!available
							? 'A sala por rede local só existe no app Android ou iOS. Abra este link no celular, com os dois aparelhos no mesmo Wi-Fi.'
							: 'O link precisa do endereço do anfitrião e do código de 4 dígitos. Peça um link novo para o anfitrião, ou entre pelo código no modal da sala.'}
					</Text>
				</View>

				<Pressable
					onPress={openRoom}
					accessibilityRole="button"
					accessibilityLabel="Abrir a sala"
					className="mt-4 bg-pastel-lavender py-3 rounded-xl active:opacity-85"
				>
					<Text className="text-center text-space-deep font-extrabold text-sm">Abrir a sala</Text>
				</Pressable>
			</View>
		</ScreenContainer>
	);
}
