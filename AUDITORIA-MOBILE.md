# Fiscalização independente — responsividade móvel

## Escopo e ciclos
Auditoria sobre o ZIP oficial `Contabilidade-4-main.zip`, em cópia de trabalho, sem importar dados reais. Os registros de stress foram gerados sinteticamente: nome muito longo, caracteres contínuos sem espaços, estoque alto/baixo/zerado, produto arquivado, valores altos em reais, vendas confirmadas e canceladas, cliente com histórico antigo, despesa e lançamento legado.

1. Inspeção de toda a cascata CSS, telas e formulários. Encontramos risco de sobreposição nos rodapés sticky, campos encobertos por teclado e falta de quebra/limites em listas, valores e quantidade. O designer corrigiu a estrutura para cabeçalho e corpo rolável separados, controles no fluxo sem rodapé fixo sobre os campos, grids responsivos e flex de elementos longos.
2. Na primeira medição alternativa, a auditoria irmã apontou diálogos fora da viewport. Repassamos ao responsável: shorthand `inset` incompatível no motor antigo e offsets de visualViewport extraordinários na simulação em iframe. O projeto passou a usar coordenadas físicas e o deslocamento do diálogo passou a ser limitado à área útil. O primeiro procedimento de hit-testing também rolava a página ao medir o menu fixo e deslocava o cabeçalho Ajustes na simulação; separamos medição do cabeçalho no topo de página.
3. Repetimos toda a medição do mesmo projeto após as correções.

## Resultados executados
- `node layout-audit-mobile.cjs --template`: **28 etapas de DOM simulado aprovadas**, incluindo IDs únicos, controles com nome, ausência de controles interativos aninhados; não mede geometria.
- `node --test tests.cjs ui-v3-test.cjs`: 31 testes aprovados na rodada do fiscal durante a correção. Testes posteriores podem acrescentar casos.
- QtWebEngine 5.15.2 (Chromium 83) em iframe dimensionado, renderização de DOM/CSS real, contexto isolado e banco fictício em memória. **210/210 etapas aprovadas**, zero violações detectadas na segunda rodada. Tamanhos: 320×568, 375×667, 390×844, 430×932, 480×854, 667×375 (paisagem) e 390×360 (altura reduzida, aproximação do teclado). Trinta etapas por tamanho:
  - Painel, estoque, clientes, vendas, caixa, ajustes e mais, com painéis expansíveis.
  - Produto novo, detalhes, edição, entrada, saída, marca, modelo, variante, edição de modelo; movimentos e arquivados.
  - Novo cliente, ficha, edição.
  - Detalhe/edição de venda; lançamento novo, edição e legado; caixa anual.
  - Venda vazia, venda preenchida com cliente inline e pagamento, recibo.
- Critérios geométricos: ausência de overflow horizontal da página e do corpo de diálogo, limites do diálogo dentro da viewport, retângulos de controles de pelo menos 44×44 CSS px, fontes dos campos de pelo menos 16 CSS px, ausência de intersecção relevante entre elementos irmãos dos grupos principais e detecção de obstrução por outro elemento quando o motor retornou um alvo em hit-testing.
- O arquivo `auditoria-mobile-qt.json` preserva o resultado da execução final. A diferença de 15 px de largura útil é a barra de rolagem desktop do motor antigo (o teste acabou mais estreito que a dimensão nominal).

## Limitações
O Playwright está instalado, mas o executável Chromium apontado neste ambiente não existe; a suíte Playwright de geometria e capturas (`node layout-audit-mobile.cjs --browser`) está preparada, mas não foi executada com sucesso. A execução alternativa usou um motor antigo, em iframe oculto, com polyfills de compatibilidade somente no ambiente de teste, e não produziu screenshots. Hit-testing verificou os resultados não nulos; um motor oculto pode não reportar alvo em todas as coordenadas. Não equivale ao Safari atual, ao teclado real de iOS, nem a um iPhone físico em modo PWA. A revisão visual por screenshots e o teste em dispositivo real permanecem recomendados.

Nenhum dado real, credencial, estado de produção ou backup do usuário foi alterado.
