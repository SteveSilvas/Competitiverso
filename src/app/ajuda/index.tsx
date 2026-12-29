import { BackButton } from '@/components/BackButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { bluetoothAvailable, lanAvailable } from '@/constants/gameModes';
import { useRoom } from '@/net/room/roomContext';
import { ROOM_MAX_PARTICIPANTS } from '@/net/room/roomTypes';
import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';

const STEPS = [
        {
                title: 'Escolha o tipo de sala',
                body: 'No seletor de modo, escolha Sala Bluetooth (aparelhos por perto) ou Rede local (mesmo Wi-Fi). Nenhuma das duas usa internet nem servidor.',
        },
        {
                title: 'Crie a sala',
                body: 'Toque em Criar sala. No Bluetooth aparece um código de 4 dígitos; na rede local aparecem o código, o IP e o botão de compartilhar o link do convite (ele já leva endereço e código).',
        },
        {
                title: 'Entre pelo código',
                body: 'No Bluetooth, digite o código e toque em Procurar. Na rede local, toque em Procurar salas na rede e entre na sala que aparecer na lista — ou abra o link do convite que o anfitrião mandou. O IP e o código continuam valendo para quem preferir digitar. Todos precisam estar no mesmo Wi-Fi.',
        },
        {
                title: 'Adicione mais gente',
                body: `O anfitrião mantém a sala aberta e cada novo celular usa o mesmo código. A sala aceita no máximo ${ROOM_MAX_PARTICIPANTS} aparelhos (o anfitrião + ${ROOM_MAX_PARTICIPANTS - 1} convidados). Ludo, pife e dominó aceitam de 2 a 4 pessoas; truco, 2 ou 4; os outros jogos, 2.`,
        },
        {
                title: 'Escolham o jogo',
                body: 'Todos tocam no mesmo jogo. A tela espera quem ainda não entrou; o aviso Ir para o jogo aparece na home e no modal da sala.',
        },
        {
                title: 'Encerre a sala',
                body: 'O anfitrião toca em Encerrar sala; os convidados podem sair pelo modal. Fechar o app também derruba a conexão.',
        },
];

const TROUBLES = [
        {
                title: 'A sala não aparece',
                body: 'No Bluetooth, confirme o código, o Bluetooth ligado e as permissões de dispositivos próximos e localização. Na rede local, confirme se os dois aparelhos estão no mesmo Wi-Fi — a varredura só acha a sala se o roteador não isolar os aparelhos (AP isolation); com a rede isolada, entre pelo IP do anfitrião.',
        },
        {
                title: 'O modo não aparece',
                body: 'A sala Bluetooth existe só no app Android. A rede local existe no app Android e iOS, mas não no navegador. O Expo Go não tem os módulos nativos: use o APK ou um development build.',
        },
        {
                title: 'O jogo não começa',
                body: 'Todos os participantes da sala precisam entrar no mesmo jogo. Quem ainda não entrou vê o aviso Ir para o jogo na home e no modal da sala.',
        },
        {
                title: 'Alguém saiu no meio',
                body: 'A partida é encerrada por W.O. para todos: quem saiu da tela do jogo ou não voltou nos 90 segundos de reconexão não pode continuar. Quem ficou volta à sala e começa outra partida.',
        },
        {
                title: 'A sala está cheia',
                body: `A sala aceita no máximo ${ROOM_MAX_PARTICIPANTS} aparelhos. Quem tentar entrar depois disso vê o aviso de sala cheia; peça para alguém sair para liberar um lugar.`,
        },
        {
                title: 'A conexão caiu',
                body: 'No Bluetooth, o app tenta reconectar sozinho até 3 vezes. Na rede local, toque em Reconectar pelo mesmo IP. O anfitrião guarda seu assento por 90 segundos; se o prazo passar, entre de novo com o código.',
        },
];

export default function AjudaScreen() {
        const room = useRoom();
        const canNetwork = bluetoothAvailable() || lanAvailable();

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
                                        Como jogar com vários celulares
                                </Text>
                                <Text className="text-slate-400 text-xs text-center mt-1">
                                        Bluetooth ou Wi-Fi local, sem internet e sem servidor.
                                </Text>

                                {!canNetwork && (
                                        <View className="mt-4 bg-space-surface border border-pastel-coral/40 rounded-2xl px-4 py-3">
                                                <Text className="text-pastel-coral text-xs font-extrabold">SÓ NO APP</Text>
                                                <Text className="text-slate-300 text-xs leading-5 mt-1">
                                                        No navegador as salas Bluetooth e de rede local não estão disponíveis. Você pode ler o
                                                        passo a passo, mas para jogar use o app Android ou iOS.
                                                </Text>
                                        </View>
                                )}

                                <ScrollView className="flex-1 mt-4" showsVerticalScrollIndicator={false}>
                                        {STEPS.map((step, index) => (
                                                <View key={step.title} className="flex-row gap-3 mb-3">
                                                        <View className="w-7 h-7 rounded-full bg-pastel-lavender/15 items-center justify-center">
                                                                <Text className="text-pastel-lavender text-xs font-black">{index + 1}</Text>
                                                        </View>
                                                        <View className="flex-1 bg-space-surface border border-space-border rounded-2xl px-4 py-3">
                                                                <Text className="text-slate-100 text-sm font-extrabold">{step.title}</Text>
                                                                <Text className="text-slate-300 text-xs leading-5 mt-1">{step.body}</Text>
                                                        </View>
                                                </View>
                                        ))}

                                        <Text className="text-pastel-lavender text-[10px] font-bold tracking-widest mt-2 mb-2">
                                                PROBLEMAS COMUNS
                                        </Text>

                                        {TROUBLES.map((item) => (
                                                <View
                                                        key={item.title}
                                                        className="bg-space-surface border border-space-border rounded-2xl px-4 py-3 mb-3"
                                                >
                                                        <Text className="text-slate-100 text-xs font-extrabold">{item.title}</Text>
                                                        <Text className="text-slate-300 text-xs leading-5 mt-1">{item.body}</Text>
                                                </View>
                                        ))}

                                        <View className="bg-space-surface border border-space-border rounded-2xl px-4 py-3 mb-4">
                                                <Text className="text-pastel-lavender text-[10px] font-bold tracking-widest">
                                                        PRIVACIDADE
                                                </Text>
                                                <Text className="text-slate-300 text-xs leading-5 mt-1">
                                                        A sala é uma conexão direta entre os aparelhos. O apelido, o código, as jogadas e o
                                                        estado da partida viajam só entre os celulares da sala; nada é enviado para servidores.
                                                </Text>
                                        </View>

                                        {canNetwork ? (
                                                <Pressable
                                                        onPress={openRoom}
                                                        accessibilityRole="button"
                                                        accessibilityLabel="Criar ou entrar numa sala local"
                                                        className="bg-pastel-lavender py-3 rounded-xl active:opacity-85"
                                                >
                                                        <Text className="text-center text-space-deep font-extrabold text-sm">
                                                                Criar ou entrar numa sala
                                                        </Text>
                                                </Pressable>
                                        ) : (
                                                <Text className="text-slate-500 text-[11px] text-center leading-4 mb-2">
                                                        Abra o app Android ou iOS para criar ou entrar numa sala local.
                                                </Text>
                                        )}

                                        <Pressable
                                                onPress={() => router.push('/privacidade')}
                                                accessibilityRole="button"
                                                className="self-center py-3 active:opacity-60"
                                        >
                                                <Text className="text-slate-500 text-xs font-semibold">Política de Privacidade</Text>
                                        </Pressable>
                                </ScrollView>
                        </View>
                </ScreenContainer>
        );
}
