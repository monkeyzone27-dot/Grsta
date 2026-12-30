# Monkey Zone — Central de gestão

> **Versão atual: estoque por marca e ranking, 29/12/2026.** Estoque em níveis, adicionar/renomear/apagar marca, modelo e sabor, ranking de clientes em ciclos de 30 dias e mais fluidez. Leia `NOTAS-DA-VERSAO.md` antes de publicar. O formato do banco e dos backups é compatível nos dois sentidos com a versão anterior.
>
> Os arquivos `QA-*.md`, `MOBILE-QA.md`, `RELATORIO-TESTES.md` e a pasta `qa/` são o registro das revisões anteriores.

Sistema web responsivo, local-first, que integra estoque, vendas, financeiro e CRM. É uma nova aplicação: os arquivos ZIP originais não são modificados. Os registros reais dependem de importar os backups JSON dos programas antigos.

## Começar

1. Extraia este ZIP para uma pasta. Abra um terminal **na pasta que contém `index.html`**.
2. Com Python 3 instalado, execute:

   ```bash
   python3 -m http.server 8000 --bind 127.0.0.1
   ```

   No Windows, se necessário, use `py -m http.server 8000 --bind 127.0.0.1`.
3. Abra **http://127.0.0.1:8000** no navegador. Não abra diretamente o arquivo pelo Finder/Explorador se quiser instalação PWA e funcionamento offline.
4. Para acessar de um iPhone ou de outros computadores, publique os arquivos estáticos do aplicativo em um domínio **HTTPS**. O servidor de teste acima fica restrito ao computador local; não é servidor de produção.

### Instalar o aplicativo

- Android/Chrome e Chrome/Edge no computador: menu do navegador → instalar aplicativo ou adicionar à tela inicial, se disponível.
- iPhone/Safari: abra o endereço HTTPS → Compartilhar → Adicionar à Tela de Início. **Se já há dados no Safari, salve o backup antes**: o app instalado usa um armazenamento separado e começa vazio; importe o backup nele. Prefira o app instalado, porque o Safari pode apagar os dados de um site depois de 7 dias sem uso.
- O service worker guarda uma versão completa da interface por endereço de instalação. Depois que a primeira visita terminar e o cache estiver disponível, o aplicativo local poderá ser usado offline. Quando há uma versão nova publicada, o Início mostra "Nova versão disponível" e ela só entra ao tocar em Atualizar agora, ou quando todas as janelas do aplicativo são fechadas; nunca no meio de uma venda. Sem internet, operações no servidor de sincronização não estão disponíveis.
- O armazenamento é por origem: alterar domínio, protocolo, porta, perfil, navegador ou utilizar outro dispositivo cria um espaço local independente. Exporte um backup antes de mudar o endereço.

## Operação diária

| Área | Fluxo |
|---|---|
| Painel | Indicadores gerais e da janela móvel dos últimos 30 dias. |
| Estoque | Toque na marca para ver os modelos e no modelo para ver os sabores. Em cada nível dá para adicionar, renomear e apagar. Defina custo unitário, preço e mínimo; ajuste quantidades em entradas/saídas; consulte histórico. |
| Clientes | Cadastre nome/telefone, acompanhe clientes ativos, novos, recorrentes e arquivados/inativos. Abra a ficha para consultar compras, produtos, unidades, valores e última compra. |
| Vendas | Selecione um cliente e um ou mais itens existentes no estoque, indique quantidades e valores e confirme uma única vez. O mesmo registro produz efeitos no estoque, financeiro e CRM. |
| Caixa | Veja o resultado por dia, mês ou ano e o total recebido por forma de pagamento. Consulte vendas e lançamentos próprios, com filtros. Uma venda do sistema já aparece no financeiro: não duplique como receita manual. |
| Configurações/backup | Exporte os dados completos e importe arquivos compatíveis. Sincronização é opcional e exige servidor configurado. |

As vendas guardam seus próprios preços e custos no lançamento, portanto alterações posteriores do catálogo não devem reescrever o lucro das vendas anteriores. A edição/cancelamento de uma venda deve reverter seus efeitos sobre estoque e indicadores antes de aplicar os novos efeitos. Cancelar não é apagar o histórico.

### Renomear e apagar no estoque

- Renomear vale para o cadastro e para as próximas vendas. Vendas e movimentos já registrados guardam o nome da época.
- Apagar um sabor sem vendas o remove. Se ele já foi vendido, vai para Arquivados, porque a venda aponta para ele; o saldo restante sai com o motivo "Retirado do estoque ao apagar". O caixa não muda.
- Apagar uma marca ou um modelo faz isso com todos os seus sabores. Antes, uma cópia é guardada em Ajustes → Cópias automáticas.
- Cadastrar de novo um sabor arquivado traz de volta o mesmo registro, com o histórico.

### Ranking de clientes

- Fica em Clientes → Ranking e considera vendas confirmadas com cliente vinculado; vendas avulsas não entram. Ordena por valor, unidades ou número de compras.
- O período é um ciclo fixo de 30 dias, que recomeça do zero sozinho no 31º dia. O primeiro ciclo começa na data da venda mais antiga. "Zerar agora" recomeça a contagem hoje.
- O resultado do ciclo anterior continua à vista. Zerar o ranking não apaga vendas nem o histórico do cliente.
- É diferente dos indicadores da carteira, que usam uma janela móvel dos últimos 30 dias.

### CRM: o que significa cada indicador

- A janela de 30 dias é móvel, incluindo a data atual e os 29 dias civis anteriores; não equivale necessariamente ao mês de calendário.
- Ativos: clientes com vendas confirmadas dentro dessa janela. Inativos/arquivados: clientes com uma compra conhecida anterior à janela. Cadastros sem compra registrada têm uma classificação separada. Arquivar é uma classificação reversível, não exclusão.
- Novos: clientes cadastrados dentro da janela. Recorrentes: clientes ativos com duas ou mais vendas confirmadas no histórico completo. Um cliente antigo pode voltar a aparecer como ativo ao comprar novamente.
- As quantidades e valores individuais dos últimos 30 dias são calculados com as vendas do período. As fichas preservam o histórico completo já registrado no novo programa.
- Datas, unidades, itens e valores ausentes de antigos cartões de fidelidade não são inferidos nem inventados.

## Migração dos três projetos

**Os ZIPs de código não são os bancos de dados da loja.** Os seus registros antigos estão no armazenamento do navegador/dispositivo onde cada programa foi utilizado. Exporte cada backup no aplicativo antigo antes de iniciar a migração.

1. No **Estoque 10**, abra Configurações e exporte o backup JSON (`monkey-estoque-backup-AAAA-MM-DD.json`).
2. Na **Contabilidade 15**, use Exportar backup JSON (`monkey-contabilidade-backup.json`).
3. No **Fidelidade Sininho**, use Exportar dados JSON (`fidelidade-monkey-backup.json`). O CSV original (`fidelidade-monkey-clientes.csv`) também é aceito. Também são aceitos CSVs de contatos com Nome e Telefone/Número (vírgula ou ponto e vírgula), sem inventar compras ou datas de cadastro. Prefira o JSON para conservar os identificadores originais.
4. No sistema novo, faça um backup do estado atual, mesmo que vazio.
5. Importe os arquivos **um por vez**, conferindo a origem e os resultados. Comece pelo estoque, depois fidelidade e finalmente contabilidade. Guarde os três backups originais sem alterações.
6. Compare as quantidades por item, custos, cadastros e somatórios de períodos com os programas antigos. Havendo divergência, mantenha os originais intactos e restaure o backup pré-importação antes de uma nova tentativa.

| Origem | Dados disponíveis | Limite de migração |
|---|---|---|
| Estoque (versão 3) | `products`, `catalog.brands`, `catalog.models`, `history`; custo, quantidade, mínimo por produto; metadados mesmo se marca/modelo sem variantes. | É um **snapshot**, não uma lista de vendas: não se deve somar a quantidade novamente ao reimportar. Histórico de ajustes antigos não identifica clientes/vendas. |
| Fidelidade (JSON versão 2/lista ou CSV original) | ID, nome, telefone, `startDate`, `purchases` (contador do cartão), notificações. | A regra de recompensas foi descontinuada; as antigas notificações de cartões não migram para o CRM. O contador de carimbos e data inicial são referências legadas, não comprovantes de unidades compradas, datas/valores de cada compra ou última compra. Não transformamos carimbos em vendas fictícias; registros de CRM e indicadores podem ficar incompletos antes da migração. |
| Contabilidade | Catálogo `products` (nome, custo, preço, adicionais) e `entries` (produto, data, custo, venda, adicional, frete). | O custo antigo total é custo + adicional + frete e o lucro é venda menos esse custo. Os lançamentos não têm ID de cliente/variante ou quantidade real; portanto não devem baixar estoque nem gerar vendas de CRM retrospectivas. |
| Novo sistema | Estado único versionado, valores monetários em centavos inteiros. | Use o backup geral para transferir/recuperar o estado. O arquivo contém dados pessoais e financeiros. |

O reconhecimento de repetição de um mesmo backup não resolve todas as duplicidades históricas: registros semelhantes podem representar compras diferentes, e números de telefone podem ser compartilhados. Revise casos duvidosos e não importe versões antigas e modificadas indiscriminadamente.

## Backup e privacidade

- Exporte o JSON integral após a operação diária e antes de importar, atualizar ou mudar o endereço do aplicativo.
- Guarde arquivos em armazenamento privado, com senha/criptografia e cópias em pelo menos dois locais. Não envie listas de clientes e valores para hospedagens públicas, repositórios ou grupos de mensagens.
- O aplicativo guarda cópias automáticas no próprio aparelho (as dos últimos 7 dias de uso e as 4 últimas feitas antes de importar ou restaurar), em Ajustes → Cópias automáticas. Elas contêm os mesmos dados pessoais e somem se o app for removido ou os dados do site forem apagados. **Não substituem o backup em arquivo.**
- O navegador limita o banco local a cerca de 5 MB, perto de 5 mil vendas. Ajustes mostra o espaço usado, e o Início avisa a partir de 75%.
- O armazenamento local do navegador não substitui backup: limpar dados, desinstalar, redefinir ou perder o aparelho pode apagar os registros. Evite alterações simultâneas em várias abas do mesmo navegador; faça cópia de segurança antes de conciliar dados.
- O aplicativo local não oferece controle de acesso por funcionário, autenticação do dispositivo, criptografia do banco local ou auditoria à prova de adulteração. Use aparelhos protegidos por senha e perfis de navegador dedicados.
- Não publique os backups junto com os arquivos estáticos da aplicação.
- Use dados pessoais somente para a finalidade adequada da gestão de clientes; mantenha acesso restrito.

## Sincronização opcional com servidor próprio

O aplicativo funciona sem servidor de dados. O código em `server.py` implementa uma referência de sincronização para **uma loja/um estado**, usando Python 3 e SQLite, sem dependências externas. O serviço não é instalado nem publicado automaticamente; nenhuma credencial vem embutida.

A sincronização atual é explícita e utiliza snapshot de estado com controle de versão. **Não é colaboração em tempo real, fusão automática de alterações ou um sistema multiusuário com permissões individuais.** Defina qual aparelho inicia a base remota e coordene operações de outros dispositivos. Não sincronize um aparelho vazio por cima de um servidor com informações.

### Configuração local (teste)

Crie uma senha forte temporária de pelo menos 32 caracteres, preferencialmente com seu gerenciador de senhas. Para gerar uma aleatória no próprio computador:

```bash
python3 -c "import secrets; print(secrets.token_urlsafe(48))"
```

No terminal, armazene-a em uma variável de ambiente (macOS/Linux, sem gravar o segredo no histórico do shell):

```bash
read -rsp "Token de sincronização: " MONKEY_SYNC_TOKEN
export MONKEY_SYNC_TOKEN
echo
python3 server.py
```

Abra **http://localhost:8080**. Informe o token em Ajustes → Sincronização online. A API `/api/state` usa a mesma origem automaticamente. Não reutilize este token de teste em produção.

O servidor usa:

- `MONKEY_SYNC_TOKEN`: segredo aleatório obrigatório; concede acesso de leitura/escrita a todo o estado.
- `MONKEY_SYNC_PORT`: porta local (padrão 8080).
- `MONKEY_SYNC_DB`: caminho absoluto do banco SQLite, fora da pasta pública (padrão `~/.monkey-sync/state.sqlite3`).
- `MONKEY_SYNC_ORIGIN`: origem HTTPS exata em produção, como `https://seu-dominio.com`, sem barra ao final.

A API é servida na mesma origem do aplicativo e não oferece CORS para origens de terceiros. O token é enviado no cabeçalho de autorização; não use parâmetros de URL para segredos. A sincronização com outro endereço só deve ser configurada quando o serviço e o navegador aceitarem a mesma origem e o transporte for HTTPS.

### Servidor de produção (requer administração)

1. Hospede a pasta do aplicativo em seu servidor privado. Crie um usuário de sistema sem privilégios e dê acesso apenas à pasta do aplicativo e ao banco.
2. Configure as variáveis de ambiente com o segredo protegido. Não grave token em código-fonte, JavaScript, ZIP ou repositório.
3. Mantenha o Python em loopback (`127.0.0.1`), execute por gerenciador de serviços e exponha somente o proxy HTTPS. Coloque `MONKEY_SYNC_ORIGIN` com o domínio real.
4. Configure TLS, firewall, proteção contra abusos e backups do servidor. Exemplo de proxy com Caddy, substituindo o domínio:

   ```caddy
   seu-dominio.com {
       reverse_proxy 127.0.0.1:8080
   }
   ```

5. Visite a aplicação pelo domínio HTTPS no aparelho que contém o estado correto; exporte seu backup, envie o estado inicial e confira no servidor. Para um segundo aparelho, baixe o estado remoto antes de editar.
6. Se a API retornar conflito, **não force sobrescrita**: faça backup local, compare os registros com a versão remota, decida qual informação deve ser preservada e reconcilie as alterações antes de enviar novamente.
7. Para revogar um acesso, troque o token no servidor e reinicie o serviço; será necessário fornecê-lo de novo a todos os aparelhos autorizados. O token compartilhado não permite revogar apenas um usuário.

O servidor guarda também os 20 estados anteriores na tabela `history` (`revision`, `payload`, `replaced_at`), criada automaticamente em bancos já existentes. Ela serve para o administrador desfazer um envio errado; não há acesso a ela pela API.

SQLite usa transação exclusiva de escrita para comparar e incrementar revisão. Para backup do banco no servidor use uma cópia consistente (por exemplo, `sqlite3 caminho/state.sqlite3 ".backup caminho/backup.sqlite3"`), ou desligue o serviço antes da cópia. O banco contém JSON em texto legível: use criptografia em repouso no disco/servidor e restrinja permissões do arquivo.

### Contrato HTTP

```text
GET /api/state
Authorization: Bearer <token>
→ 200 {"revision":0,"data":null}       # servidor ainda vazio
→ 200 {"revision":17,"data":{...}}     # estado salvo

PUT /api/state
Content-Type: application/json
Authorization: Bearer <token>
{"revision":17,"data":{...}}
→ 200 {"revision":18,"data":{...}}
→ 409 {"error":"revision_conflict","revision":18}

401: autenticação inválida
403: origem recusada
400/411/413/415: solicitação inválida ou limite de payload (20 MiB)
503: armazenamento indisponível
```

A revisão é metadado do servidor, não a versão do formato do arquivo. O servidor rejeita estrutura mínima incompatível com o formato de dados da versão 1. A validação detalhada dos registros e regras de negócio ocorre no aplicativo; o token de administrador permite enviar o estado inteiro, portanto deve permanecer protegido. A API não recebe credenciais de terceiros e não se conecta a serviços de nuvem automaticamente.

## Testes

```bash
# Regras de negócio, interface simulada, cache offline e sincronização (só Node.js)
node --test tests.cjs estoque-ranking-test.cjs ui-v3-test.cjs layout-viewport-test.cjs palette-test.cjs pwa-release-test.cjs sync-ui-test.cjs
node mobile-audit.cjs --static
node layout-audit-mobile.cjs --template

# Servidor opcional
python3 -m unittest -v test_server.py

# Navegador real: npm install --no-save playwright && npx playwright install chromium
node --test browser-iphone.cjs            # situações de uso no iPhone
node --test teclado-test.cjs              # subida e descida do teclado, campo a campo
node --test auditoria-test.cjs            # um teste para cada defeito da auditoria de 30/12/2026
node browser-v3.cjs                       # venda completa em 5 tamanhos de tela
node layout-audit-mobile.cjs --browser    # geometria de 296 telas e estados
```

Os testes de navegador usam Chromium em modo celular. Eles não substituem uma conferência no Safari de um iPhone.

## Organização do código

| Arquivo | Papel |
|---|---|
| `core.js` | Regras de negócio, validação, importação e formato do banco. Sem interface. |
| `vault.js` | Cópias automáticas neste aparelho (IndexedDB). |
| `ui.js` | Telas, formulários, navegação, backup e sincronização. |
| `style.css` | Folha única: valores, base, estrutura, peças, telas, diálogos e computador. |
| `sw.js` | Uso sem internet e troca de versão. Guarda a impressão digital de cada arquivo e recusa publicação incompleta. |
| `versao.cjs` | Prepara a publicação: rode `node versao.cjs` depois de mudar qualquer arquivo do app. |
| `server.py` | Servidor opcional de sincronização. |

## Limitações

- A versão fornecida é independente e não acessa automaticamente o armazenamento dos aplicativos antigos em outros domínios.
- Valores, datas e unidades não presentes nos backups legados permanecem desconhecidos. Não há como reconstruir o passado completo somente com os ZIPs de código.
- O aplicativo offline usa o navegador para armazenar dados; não deve ser tratado como banco corporativo sem política de backup.
- A publicação HTTPS, instalação em aparelhos reais, disponibilidade do servidor e configuração de domínio dependerão da infraestrutura escolhida.
- O sincronizador opcional é uma base de implantação para uma loja, não uma auditoria de segurança ou serviço gerenciado. Antes de expor informações pessoais na internet, configure e valide a proteção do ambiente.

### Atalhos de abertura local

Use `iniciar-mac.command` no macOS (ou execute o comando Python manualmente se o sistema bloquear o atalho) e `iniciar-windows.bat` no Windows. Os atalhos exigem Python 3, abrem `http://127.0.0.1:8000` e só servem no próprio computador. Mantenha a janela do servidor aberta. Use sempre o mesmo endereço para acessar o armazenamento existente.

### Preços e identidade na migração

O catálogo antigo de contabilidade fica visível no Financeiro. Quando o nome do produto contábil corresponde exatamente à união de marca e modelo no estoque, o sistema aproveita o preço de venda para preencher preços ainda zerados; não substitui preços definidos, custo de estoque ou saldos. Nomes sem correspondência exata ficam somente na referência histórica. O valor adicional antigo é preservado como referência, não é automaticamente cobrado por unidade nas novas vendas. A alteração explícita do preço padrão de um modelo atualiza as variantes que usavam o padrão anterior, preservando preços personalizados. Custo do modelo é compartilhado entre variantes; vendas já lançadas mantêm seus snapshots.

Nomes iguais sem telefone e com IDs antigos diferentes podem corresponder a pessoas distintas e são preservados separadamente. CSV não contém ID de cliente; pode ser ambíguo para homônimos. Em caso de telefone compartilhado com nomes divergentes, a importação recusa o conflito para revisão, sem alterações parciais. Não importe o mesmo estoque antigo novamente após começar as vendas, salvo o mesmo backup exato (idempotente).
