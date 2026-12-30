# Notas da versão: auditoria completa, 30/12/2026

## Antes de publicar

1. No app, abra Ajustes e toque em Salvar backup.
2. Envie os arquivos do pacote de atualização todos juntos, por cima dos que já estão lá. O app confere cada um: se faltar algum, ele continua na versão atual e tenta de novo depois.
3. Abra o app e toque em Atualizar agora. Se não aparecer, feche o app por completo e abra de novo.

O formato dos dados não mudou: backups antigos abrem aqui, e a versão anterior abre os backups desta.

## O que foi corrigido

Dinheiro e datas
- Produto sem preço era vendido por R$ 0,00 sem aviso. Agora aparece "Sem preço" e a venda pede confirmação.
- Venda aberta à noite e confirmada depois da meia-noite era gravada no dia anterior, e o Caixa continuava no mês passado.
- Pedido recuperado com o preço apagado voltava valendo R$ 0,00. Agora volta com o preço do produto.
- Mudar o custo por um sabor trocava também o preço e o mínimo padrão do modelo inteiro.
- O estoque mínimo do modelo agora vale para os sabores que usavam o padrão.
- Lançamento de R$ 0,00 no Caixa é recusado.

Segurança dos dados
- Se os dados sumissem do aparelho, a cópia automática não podia ser restaurada. Agora o Início oferece a cópia mais recente.
- Experimentar várias cópias em seguida podia eliminar o estado atual.
- Apagar marca ou modelo só promete "desfazer" quando a cópia foi mesmo guardada.
- Cancelar o menu Compartilhar depois de dois toques contava como backup feito.
- Um emoji em um nome podia dobrar o espaço ocupado pelo banco inteiro no iPhone.
- Uma atualização publicada pela metade misturava versões e ficava assim. Agora ela é recusada.
- Texto malicioso em um arquivo de backup podia virar um link falso na ficha do produto.
- No GitHub Pages, a parte de sincronização com servidor não aparece mais: lá ela não funciona, e a chave seria enviada à toa.

Uso
- O gesto de voltar no meio da edição de uma venda descartava as alterações sem perguntar.
- Tocar duas vezes em Salvar abria sem querer o item da tela de trás.
- A seta de voltar de Vendas e Ajustes leva para onde a pessoa estava, como o gesto do iPhone.
- As telas lembram a posição ao voltar, e tocar na aba atual sobe ao começo.
- A pergunta ao cancelar uma venda ficou clara: antes, tocar em "Cancelar" não cancelava.
- Movimentos do produto mostravam os mais antigos do dia primeiro.
- Planilha do Windows mantém os acentos; telefone estragado pelo Excel e linha sem nome são explicados.

Telas
- Prejuízo aparecia em verde. O valor grande no Caixa agora diz que é lucro.
- Caixa, sabor, estoque mínimo e preço de venda têm um nome só no app inteiro.
- A última unidade no pedido não parece mais ter falhado.
- "Excluir" não fica mais encostado em "Editar". Ajustes de encaixe em telas estreitas, deitadas e no tablet.

## O que foi conferido e está certo

- Estoque, receita, custo, frete e lucro: 15 mil operações sorteadas nesta versão, comparadas com um cálculo independente, sem diferença.
- As ações do app foram acionadas com toques; nenhuma duplicou venda.
- Velocidade igual à da versão anterior (Chromium com processador 4 vezes mais lento, 1.500 vendas).

## Limites conhecidos

- Tudo foi testado em Chromium simulando o iPhone, não em um aparelho.
- O armazenamento do navegador, de cerca de 5 MB, comporta por volta de 5 mil vendas. O app avisa em 75%.
- Devolução pela tela de estoque devolve a unidade, mas não mexe no dinheiro. Para devolver uma venda, edite ou cancele a venda.

## Para quem mexer no código

Depois de alterar qualquer arquivo do app, rode `node versao.cjs` e publique tudo junto. Sem isso, a atualização é recusada. `pwa-release-test.cjs` acusa se faltar.

---

# Versão anterior: teclado, 30/12/2026

## Antes de publicar

1. No app, abra Ajustes e toque em Salvar backup.
2. Envie `core.js`, `ui.js`, `style.css` e `sw.js` para o mesmo endereço, por cima dos que já estão lá. `core.js` não mudou nesta versão; vai junto para quem ainda não publicou a anterior.
3. Abra o app e toque em Atualizar agora. Se não aparecer, feche o app por completo e abra de novo.

## O que estava errado

Quando o teclado subia, o Safari empurrava a tela e, no fim da animação, o app mudava o tamanho da ficha: dois movimentos seguidos. Quando descia, a ficha demorava a crescer e a tela de trás aparecia no lugar. Quem tocava em outro campo nesse meio-tempo errava o alvo.

## O que mudou

- A ficha não muda mais de tamanho. O teclado passa por cima e o campo já vai para o lugar no próprio toque.
- A tecla do teclado vai para o próximo campo; só no último ela salva.
- Buscas em Clientes, Estoque e Vendas mostram os resultados acima do teclado: abas e totais saem da frente enquanto se digita.
- Números e valores entram selecionados, para digitar por cima. Antes, digitar 5 em Quantidade mínima, que mostra 1, dava 15.
- Se faltar algo ao salvar, a ficha rola até o campo e mostra o aviso, sem saltar.
- "Salvar e adicionar outro" confirma o sabor logo abaixo do campo.

## Medições (Chromium com teclado simulado, não é um iPhone)

| 37 campos em tela de 390x844 | Antes | Agora |
|---|---|---|
| Tela empurrada ao abrir o teclado | 27 | 0 |
| Buraco ao fechar o teclado | 37 | 0 |

Por cerca de 0,2 s depois que o teclado começa a descer, a ficha ainda está voltando ao lugar, e um toque nesse instante pode errar o alvo. Vale também para tocar na forma de pagamento logo depois de escolher o cliente. O tempo de resposta a cada letra digitada não mudou: já era curto.

## Testes

- Novos: `teclado-test.cjs` (26 testes) e `teclado-simulador.cjs`, que imita o teclado do iPhone.
- Falta conferir em um iPhone real: toque longo para colar, girar com o teclado aberto e o iOS 26, que tem um defeito conhecido de deslocar a tela depois que o teclado fecha.

---

# Versão anterior: estoque por marca e ranking, 29/12/2026

## Antes de publicar

1. No app, abra Ajustes e toque em Salvar backup. Confira se o arquivo foi guardado.
2. Se a versão "iPhone" já está publicada, substitua só estes quatro arquivos no mesmo endereço: `core.js`, `ui.js`, `style.css` e `sw.js`. Os outros arquivos alterados são testes e documentação.
3. Abra o app com internet. No Início aparece "Nova versão disponível": toque em Atualizar agora. Se não aparecer, feche o app por completo e abra de novo.

Nunca envie backups nem a lista de clientes para o GitHub, sobretudo com o repositório público.

## O que mudou

- **Estoque em níveis:** a aba abre só com as marcas; a marca abre os modelos; o modelo abre os sabores. O gesto de voltar sobe um nível e devolve o ponto da lista. A busca e os filtros mostram os sabores direto. O resumo ficou abaixo da lista.
- **Adicionar, renomear e apagar** marca, modelo e sabor, cada um na própria tela. "Salvar e adicionar outro" lança vários sabores seguidos.
- **Apagar não quebra o histórico:** sabor já vendido vai para Arquivados; vendas, clientes e caixa não mudam. Antes de apagar marca ou modelo, uma cópia automática é guardada.
- **Ranking de clientes** por valor, unidades ou compras, em ciclos de 30 dias que zeram sozinhos. O ciclo anterior continua à vista.
- **Voltar com uma ficha aberta** fecha a ficha e pergunta antes de descartar o que foi digitado.

## Fluidez

O que travava: a cada gravação o app conferia o banco inteiro cinco vezes, lia o armazenamento quatro vezes, recriava centenas de formatadores de data e valor e desenhava a tela duas vezes. A barra inferior também desfocava o fundo durante a rolagem.

Tempo em que a tela fica presa, com os cadastros da loja, vendas simuladas e processador limitado a 1/4 (Chromium, não iPhone):

| Toque | 300 vendas | 3.000 vendas |
|---|---|---|
| Confirmar venda | 219 → 43 ms | 631 → 141 ms |
| Ajustar estoque | 177 → 31 ms | 580 → 103 ms |

A cópia automática diária agora espera 15 segundos sem gravações, ou a saída do app, para não disputar com o toque seguinte.

## Compatibilidade verificada

- `core.js` mudou. Mais de 4.000 operações aleatórias foram executadas na versão anterior e nesta, com resultado idêntico, inclusive nas recusas, fora as duas diferenças abaixo.
- Backups antigos abrem nesta versão e os desta abrem na anterior. Os campos novos são opcionais: `ranking`, `catalog.hiddenBrands` e `archived` em modelos. A primeira venda registrada grava `ranking`. Na versão anterior, uma marca apagada que tenha histórico volta a aparecer.
- Cadastrar um sabor que está em Arquivados agora o reativa; antes, o cadastro era recusado.

## Testes

- Novo: `estoque-ranking-test.cjs` (12 testes de regras). `browser-iphone.cjs` ganhou 5.
- Os testes que contavam com a lista de estoque aberta de uma vez foram adaptados aos níveis.

---

# Versão anterior: iPhone, 29/12/2026

## Antes de publicar

1. Na versão atual, abra Ajustes e baixe o backup. No app instalado no iPhone o arquivo abre em uma prévia: toque em Compartilhar e em Salvar em Arquivos. Confira se ele está lá.
2. Substitua **todos** os arquivos do site, no mesmo endereço. Há um arquivo novo, `vault.js`; sem ele as cópias automáticas não funcionam e o uso sem internet não é instalado.
3. No iPhone, feche o app por completo e abra de novo. Se ainda aparecer o layout antigo, repita uma vez. Da próxima atualização em diante haverá um botão "Atualizar agora".

Não limpe os dados do site e não mude o endereço: os registros ficam presos a ele.

## Defeitos corrigidos

Todos foram reproduzidos em navegador na versão anterior e verificados de novo nesta.

| Defeito | Agora |
|---|---|
| Tocar em "Buscar" no teclado, na tela de venda, registrava a venda sem confirmação | A tecla só fecha o teclado; a venda depende do botão Confirmar |
| O pedido em andamento sumia quando o iPhone descartava o app ao trocar para o banco ou o WhatsApp | O pedido fica guardado por 24 horas e o Início oferece Continuar |
| O gesto de voltar descartava o pedido sem perguntar | O pedido é guardado |
| "x10 menta" não encontrava AURORA X10 MENTA GELADA | As palavras são buscadas em qualquer ordem |
| Telefone digitado só com números não encontrava o cliente | Encontra com ou sem formatação |
| Fechar um cadastro preenchido descartava tudo sem perguntar | Pergunta antes |
| Memória cheia mostrava uma mensagem técnica em inglês | Mensagem em português; nada é alterado e o pedido continua na tela |
| No app instalado, o conteúdo rolava por baixo do relógio | Há uma faixa atrás do relógio e da bateria |
| Botões ficavam "acesos" depois do toque | Realce só com mouse |
| O ícone de ajustes podia virar emoji | Desenho próprio |
| Valores a partir de R$ 100.000,00 quebravam no meio do número | A letra se ajusta ao tamanho do valor |
| "Hoje" ficava no dia anterior se o app dormisse aberto | A data é conferida ao voltar |

## Uso no iPhone

- **Vender:** mais vendidos primeiro, filtro por marca com um toque, quantidade no próprio produto, total e Confirmar sempre visíveis. Com o teclado aberto, esse rodapé recolhe.
- **Teclado certo por campo:** números com vírgula para valores (tocar seleciona tudo), maiúsculas para produtos, sem autocorreção em nomes e marcas.
- **Caixa:** visão por dia, setas para mudar o período e total por forma de pagamento.
- **Cliente:** WhatsApp e ligação direto da ficha.
- **Comprovante:** envio pelo menu Compartilhar, sem custo nem lucro.
- **Estoque:** entrada e saída na própria linha, motivos prontos e saldo previsto. Tocar no produto abre os detalhes; + Marca e + Modelo ficam no fim da lista.
- **Listas longas:** 30 itens por vez, separados por dia. Com 3.000 vendas e processador limitado a 1/4, abrir o histórico caiu de 1.966 ms para 99 ms no computador de teste.

## Aparência

Mantidos: logo, ícones, paleta de verdes e grafite, tom de cada módulo, âmbar e vermelho só para atenção, cartões individuais de produtos, clientes e caixa. Mudaram a hierarquia, o espaço e a densidade. As cinco camadas de estilo que se sobrescreviam (1.135 linhas) viraram uma folha única, com cerca de metade do tamanho.

## Proteção dos dados

- Cópias automáticas no aparelho: uma por dia de uso (7) e uma antes de cada importação ou restauração (4), com botão Restaurar.
- Backup pelo menu Compartilhar no iPhone. No app instalado, o download comum abre só uma prévia.
- Lembrete após 7 dias sem backup, aviso de instalação e medidor de espaço.
- Se o sistema apagar o armazenamento com o app aberto, a próxima gravação recupera tudo.
- Restaurar mostra quantos registros entram e quantos saem. Importar o mesmo arquivo de novo avisa que nada mudou.

## Segurança e servidor

- Política de conteúdo restrita: só roda código do próprio site.
- O servidor envia a mesma política, encerra conexões paradas em 30 segundos, fecha o banco a cada pedido e guarda os 20 estados anteriores.
- Sincronização com limite de 30 segundos e mensagens claras. Em conflito, a cópia local é preservada.

## Compatibilidade verificada

- `core.js`, `manifest.json`, logo e ícones idênticos byte a byte aos anteriores.
- Atualização por cima do app antigo instalado: banco e indicadores iguais.
- Backup antigo restaurado na versão nova e backup novo restaurado na antiga.
- Uma venda gravada pela versão nova tem exatamente os mesmos campos.
- Banco SQLite antigo aberto pelo servidor novo.

As chaves novas no navegador (`monkey-sale-draft-v1`, `monkey-central-prefs-v1`, `monkey-central-copias-v1`) guardam só rascunho, preferências e cópias. Não entram no banco nem no backup.

## Mudanças nos testes existentes

- `browser-v3.cjs` nunca tinha sido executado e esperava um lucro errado: o custo pertence ao modelo, não à variante, como explica o README. A expectativa foi corrigida; a regra de negócio não mudou.
- Ajustados também o formato do preço (`120,00` em vez de `120.00`), o nome do cache, a inclusão do `vault.js` e a faixa de marcas, que rola na horizontal.
- `test_server.py` ganhou 3 testes, e `browser-iphone.cjs` é novo, com 15.

## Limites conhecidos

- Não houve teste em iPhone físico nem no Safari. Teclado, compartilhamento e áreas seguras foram simulados no Chromium. Confira no aparelho: uma venda completa, o teclado em Vender, Salvar backup e a abertura sem internet.
- O banco local comporta cerca de 5 MB, perto de 5 mil vendas. O app avisa, mas ainda não há como arquivar vendas antigas. É a próxima evolução recomendada: levar o banco para IndexedDB.
- O aplicativo não tem senha nem usuários separados. Proteja o iPhone com código.
- A sincronização continua manual e de cópia inteira.
