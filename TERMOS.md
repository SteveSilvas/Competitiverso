# Termos de Uso — Competitiverso

**Última atualização:** 20 de dezembro de 2026
**Contato:** contato@competitiverso.app

Estes termos valem para o aplicativo Competitiverso para Android (APK distribuído nas [Releases](https://github.com/SteveSilvas/Competitiverso/releases)) e para a versão web do mesmo app. Ao instalar ou usar o app, você concorda com o que está aqui. Se não concordar, não use o app.

---

## 1. O que o Competitiverso é

Um aplicativo gratuito de jogos de tabuleiro e de cartas: ludo, dominó, damas, jogo da velha, batalha naval, xadrez, pife, tranca, truco, cartas e cores, 21, jogo da memória, cobrinha e disco voador. Cada jogo roda no próprio aparelho, contra um bot ou com duas pessoas no mesmo celular; todos, menos a cobrinha e o disco voador, também podem ser jogados em até quatro aparelhos próximos por Bluetooth ou na mesma rede Wi-Fi local.

O app não tem cadastro, login, assinatura, compra dentro do app, anúncio ou rastreamento.

## 2. Como o app é distribuído

* O APK publicado nas Releases é assinado com a chave de debug do projeto e serve para instalar e testar em aparelhos Android 7.0 ou superior, com o Google Play Services atualizado. Ele **não** é a versão de loja.
* A versão web é servida como arquivos estáticos e pode ser hospedada por qualquer pessoa, inclusive por conta própria, porque o código é aberto.
* O código-fonte está sob a licença MIT (arquivo [LICENSE](LICENSE)). A licença vale para o código; estes termos valem para o uso do app publicado.

## 3. Uso permitido

Você pode usar o app para jogar, quantas vezes quiser, inclusive com outras pessoas. Você não pode:

* usar o app para atividades ilegais ou para assediar, ofender ou constranger outras pessoas durante uma partida;
* redistribuir o APK modificado como se fosse a versão oficial do Competitiverso, ou usar o nome e a identidade visual do projeto de forma que sugira autoria ou endosso que você não tem;
* tentar explorar falhas dos modos de sala local (Bluetooth ou Wi-Fi) para acessar dados de aparelhos de terceiros.

O código é livre: você pode estudar, alterar e publicar a sua própria versão, desde que mantenha o aviso de licença e não use a marca do projeto para identificar a sua versão.

## 4. Sala local: Bluetooth ou Wi-Fi (até 4 celulares)

O modo de sala local conecta os aparelhos diretamente, sem servidor e sem internet. Há duas opções:

* **Bluetooth**, no app Android, usando o Google Nearby Connections: a conexão acontece entre aparelhos próximos que estejam com o mesmo código de sala e que aceitem a conexão. Depende do Bluetooth, da localização aproximada (exigida pelo Android para descoberta de dispositivos) e do Google Play Services.
* **Rede local (Wi-Fi)**, no app Android ou iOS: o anfitrião abre um servidor TCP no próprio aparelho e mostra o IP; os convidados entram com esse IP e o código da sala. Todos precisam estar na mesma rede Wi-Fi. Não há descoberta automática nem tráfego para fora da rede local.

Em ambos os casos:

* os dados trocados são apenas os da sala e da partida (apelido de cada participante, código da sala, jogadas, estado do tabuleiro, mão de cartas, placar) — nada é enviado para servidores nossos ou de terceiros;
* você é responsável por quem convida para a sua sala. Não aceite conexões de desconhecidos em ambientes públicos ou em redes Wi-Fi abertas;
* falhas de Bluetooth, de Wi-Fi, do roteador ou do sistema podem impedir ou interromper a partida, e o app não tem como contornar isso.

## 5. Dados pessoais

O app não tem cadastro, conta, analytics, publicidade ou integração com redes sociais, e não envia dados para servidores nossos ou de terceiros.

Os dados que podem ficar guardados são o apelido que você escolhe digitar no perfil ou na sala local, o histórico local de partidas (jogo, resultado, modo e data) e o recorde do modo solo (maior pontuação de cada jogo). O apelido é salvo apenas no seu aparelho — no navegador, no `sessionStorage` daquela aba, apagado quando a aba fecha; no Android e no iOS, num arquivo do diretório de cache do app, que o sistema pode apagar quando precisar de espaço. Ele serve para identificar você no perfil e na sala e dar nome a ela ("Sala do Steve") e é compartilhado com os aparelhos da mesma sala, por Bluetooth ou pela rede local. O histórico fica no `localStorage` no navegador e num arquivo do diretório de documentos no Android/iOS; ele não é enviado a servidor. Para apagar o apelido, limpe o campo no perfil ou na sala local, feche a aba ou desinstale o app. Histórico e recordes podem ser apagados em Ranking local → Limpar histórico e recordes.

O estado das partidas (tabuleiro, lances, placar) fica na memória do aplicativo e é descartado ao sair da tela ou fechar o app. O detalhamento está na [Política de Privacidade](src/app/privacidade/index.tsx), que faz parte destes termos.

## 6. Regras dos jogos

As regras implementadas seguem as versões tradicionais e populares de cada jogo, com adaptações para dois jogadores, para a sala de até quatro e para o bot. Onde há mais de uma variante (truco, pife, cartas e cores), vale a que está descrita na tela **Ver detalhes** do jogo dentro do app. Os nomes dos jogos são de domínio público, genéricos ou marcas de terceiros usadas apenas para identificar o jogo; o projeto não tem vínculo com seus titulares. Cartas e Cores é um nome e um visual originais do projeto.

## 7. Disponibilidade e garantias

O app é fornecido **como está**, sem garantia de funcionamento ininterrupto ou livre de erros. Não garantimos que uma partida em andamento seja preservada: fechar o app ou trocar de tela encerra a partida, e falhas de Bluetooth ou de Wi-Fi podem interrompê-la; quando possível, a sala tenta reconectar e guarda o assento por 90 segundos. Correções e versões novas são publicadas quando possível, sem prazo definido.

## 8. Limitação de responsabilidade

Na medida permitida pela lei, o projeto e seus colaboradores não respondem por danos indiretos, perda de dados de partidas, lucros cessantes ou prejuízos decorrentes do uso ou da impossibilidade de uso do app. Nada aqui afasta direitos que o Código de Defesa do Consumidor garante a você.

## 9. Crianças e adolescentes

O app não é direcionado a menores de 13 anos. Como não há cadastro e os dados guardados são um apelido opcional e um histórico local no próprio aparelho, nenhum dado de criança ou adolescente é coletado pelo app. A supervisão do uso do aparelho é responsabilidade dos responsáveis legais.

## 10. Mudanças nestes termos

Se o app passar a oferecer novos recursos que mudem estas condições — por exemplo, ranking público com nome de jogador, conta, anúncios ou partidas por internet —, este arquivo será atualizado antes da mudança e a data no topo será alterada. O histórico de alterações fica no Git do projeto.

## 11. Lei aplicável

Estes termos seguem a legislação brasileira, em especial o Marco Civil da Internet (Lei 12.965/2014) e a LGPD (Lei 13.709/2018). Dúvidas, pedidos e reclamações podem ser enviados para o e-mail de contato acima.
