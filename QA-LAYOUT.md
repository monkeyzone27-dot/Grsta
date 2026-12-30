# Revisão de layout — Monkey Gestão Integrada
Base: **Contabilidade-4-main.zip**, o último projeto enviado pelo proprietário, intacto.
SHA-256 do ZIP original: `425af5b3e777708063071582d72cdfceb2b3654321256dc251006040830a5f38`.

## Escopo
A revisão é exclusivamente de apresentação, organização visual, responsividade e acessibilidade dos controles. A base de dados, chave de armazenamento, cálculo, importação, servidor, PWA e fluxos de vendas foram preservados; a versão do cache PWA foi atualizada para que a folha de estilos nova seja carregada. Não há dados de clientes reais no ZIP nem foram usados dados reais para testes.

## Correções
- Sistema uniforme de margens, espaçamentos, alinhamento e hierarquia visual em todas as telas.
- Grade de cartões e indicadores adaptável a larguras diferentes, inclusive textos e valores grandes.
- Listas, filtros, catálogo de estoque, ações e fichas permitem quebra de linha, sem encolher o texto para esconder problemas.
- Diálogos em coluna com cabeçalho e corpo rolável independente; checkout, totais e confirmação no fluxo do conteúdo, em vez de dois rodapés sticky concorrentes.
- Área de toque, teclado, campos de valor e datas, seletor de produtos, carrinho, controle de quantidade, pagamento, recibos e cadastro inline revisados.
- Navegação inferior em telas estreitas e paisagem de celular; lateral no desktop com altura suficiente. Compatibilidade com reserva de safe area.
- Adaptação do modal ao visualViewport onde suportado, com limite de deslocamento para impedir que o scroll seja interpretado como altura do teclado, suporte a orientação horizontal, e sem forçar a posição em pinch zoom.
- Fallback para propriedades CSS de posicionamento físico onde a propriedade shorthand `inset` não está disponível.

## Equipe e método
Designer executor alterou CSS; fiscal mobile auditou rotas, fichas e formulários com casos extremos; segundo fiscal realizou auditoria independente de geometria; chefia integrou as correções, acompanhou os resultados e verificou a preservação do código de negócio. Os agentes executaram tarefas reais neste ambiente, sem alegação de funcionários humanos.

## Verificação reproduzível
```sh
node --test tests.cjs ui-v3-test.cjs layout-viewport-test.cjs
node mobile-audit.cjs --static
node layout-audit-mobile.cjs --template
python3 -m unittest -q test_server.py
# Em um computador com Playwright e Chromium instalado:
node layout-audit-mobile.cjs --browser
node browser-v3.cjs
```

## Resultados desta revisão (28/12/2026)
- 32/32 testes Node (regressão + simulação de visualViewport) aprovados.
- 4/4 testes HTTP do servidor de sincronização aprovados.
- Auditoria de templates: sete rotas e 28 estados/fichas/formulários com dados fictícios extremos, aprovados.
- Auditor independente de desktop e responsividade: 338/338 estados de interface em 13 tamanhos, zero violações geométricas, falhas de fluxo ou exceções JS detectadas na segunda rodada. A primeira rodada detectou posicionamento fora da área devido a compatibilidade CSS e deslocamento de viewport; corrigido e retestado.
- Auditor independente mobile: 210/210 estados em sete dimensões, zero falhas após a correção. Medição de limites de caixas, overflow horizontal, hit-test com rolagem, intersecções entre irmãos, alvos de toque e fonte de controles.
- Prévia local: navegação em todas as rotas, venda de teste/baixa do estoque, recibo e reset da demonstração em DOM simulado; sem comunicação externa.

### Limites da aprovação
O navegador atual do Playwright não estava disponível. Para não restringir a revisão à análise estática, os fiscais executaram medições reais com QtWebEngine 5.15.2/Chromium 83 embutido em Slicer, em viewport de iframe com dimensões controladas. O harness aplica polyfills de compatibilidade do motor antigo exclusivamente durante o teste e usa armazenamento fictício. Não equivale a Safari atual, captura visual em iPhone físico ou teste com teclado e safe areas reais. As verificações de elementos e colisões se restringem às telas, dimensões e dados testados: não são garantia absoluta para qualquer conteúdo futuro. Recomenda-se uma última inspeção no Safari/iPhone real antes de substituir a versão em uso. O arquivo original e eventuais dados do usuário não foram modificados.
