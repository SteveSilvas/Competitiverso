import { BackButton } from '@/components/BackButton';
import { ScreenContainer } from '@/components/ScreenContainer';
import { ScrollView, Text, View } from 'react-native';

const UPDATED_AT = '19 de dezembro de 2026';
const CONTACT_EMAIL = 'contato@competitiverso.app';

const SECTIONS = [
	{
		title: 'Resumo',
		body: 'O Competitiverso é um aplicativo de jogos de tabuleiro que funciona inteiramente no seu aparelho. Não existe cadastro, login, anúncio ou rastreamento. Nenhum dado pessoal é coletado, transmitido ou compartilhado. O modo de dois celulares usa Bluetooth direto entre os aparelhos, sem servidor.',
	},
	{
		title: 'Quais dados coletamos',
		body: 'Nenhum. O aplicativo não pede nome, e-mail, telefone, data de nascimento ou qualquer outro dado pessoal. Não há analytics, não há publicidade e não há integração com redes sociais.',
	},
	{
		title: 'O que fica guardado',
		body: 'O estado das partidas (tabuleiro, lances, placar) existe apenas na memória do aplicativo e é descartado quando você fecha a tela ou o app. Nada é gravado em banco de dados, arquivo ou armazenamento do aparelho.',
	},
	{
		title: 'Modo dois celulares (Bluetooth)',
		body: 'No modo online, os dois aparelhos se conectam diretamente pelo Google Nearby Connections. O que trafega é só a partida: jogadas, estado do tabuleiro, sua mão de cartas e o placar. Nada é enviado para servidores, nem para nós, nem para terceiros. A conexão termina quando você sai da tela ou fecha o app.',
	},
	{
		title: 'Permissões',
		body: 'O aplicativo não acessa câmera, microfone, contatos, fotos, arquivos ou armazenamento. Ao abrir uma partida online, o Android pede permissão de Bluetooth (procurar, conectar e anunciar), de dispositivos próximos por Wi-Fi no Android 13 ou superior e de localização aproximada — esta última é exigida pelo próprio Android para descobrir aparelhos por perto. Nenhuma dessas permissões é usada para saber onde você está, e elas não são pedidas nas partidas contra o bot.',
	},
	{
		title: 'Crianças',
		body: 'O aplicativo não é direcionado a menores de 13 anos e, como não coleta dados de nenhum usuário, também não coleta dados de crianças.',
	},
	{
		title: 'Versão web',
		body: 'A versão web é servida como arquivos estáticos. O servidor que hospeda o site pode registrar dados técnicos de acesso (endereço IP, data e hora) em seus próprios logs, como qualquer servidor web. Esses registros não são usados pelo aplicativo.',
	},
	{
		title: 'Seus direitos (LGPD)',
		body: 'Como não coletamos dados pessoais, não há dados para acessar, corrigir, portar ou excluir. Se você tiver qualquer dúvida sobre este ponto, fale com a gente pelo e-mail abaixo.',
	},
	{
		title: 'Mudanças nesta política',
		body: 'Se o aplicativo passar a coletar algum dado, esta página será atualizada antes da mudança e a data de revisão no topo será alterada.',
	},
];

export default function PrivacidadeScreen() {
	return (
		<ScreenContainer className="flex-1 bg-space-bg items-center">
			<View className="flex-1 w-full max-w-md self-center px-5 pt-4 pb-8">
				<View className="self-start">
					<BackButton />
				</View>

				<Text className="text-slate-100 text-2xl font-extrabold text-center mt-4">
					Política de Privacidade
				</Text>
				<Text className="text-slate-400 text-xs text-center mt-1">
					Última atualização: {UPDATED_AT}
				</Text>

				<ScrollView className="flex-1 mt-4" showsVerticalScrollIndicator={false}>
					{SECTIONS.map((section) => (
						<View
							key={section.title}
							className="bg-space-surface border border-space-border rounded-2xl px-4 py-3 mb-3"
						>
							<Text className="text-pastel-lavender font-bold text-xs tracking-wider">
								{section.title.toUpperCase()}
							</Text>
							<Text className="text-slate-200 text-sm leading-5 mt-1.5">{section.body}</Text>
						</View>
					))}

					<View className="bg-space-surface border border-space-border rounded-2xl px-4 py-3 mb-6">
						<Text className="text-pastel-lavender font-bold text-xs tracking-wider">CONTATO</Text>
						<Text className="text-slate-200 text-sm leading-5 mt-1.5">{CONTACT_EMAIL}</Text>
					</View>
				</ScrollView>
			</View>
		</ScreenContainer>
	);
}
