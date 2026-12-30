# Fiscalização independente de layout — resultado da segunda rodada

**APROVADO nos critérios geométricos avaliados.** A auditoria percorreu 13 dimensões e 26 estados em cada uma, totalizando 338 estados e 4.069 inspeções de controles; nenhuma falha de fluxo, nenhuma exceção JavaScript e nenhum problema geométrico pelos critérios instrumentados.

## Evidência e metodologia

O Chromium executável normal/Playwright não estava instalado neste ambiente (o arquivo /usr/bin/chromium era um wrapper cujo binário alvo não existia). Em vez de declarar testes não executados como aprovados, usamos o motor real QtWebEngine 5.15.2, Chromium 83.0.4103.122, incorporado no Slicer 5.12.4, em modo sem compositor. Renderizamos o código real do aplicativo em um iframe com dimensões explícitas. Foram medidos getBoundingClientRect, dimensões de rolagem, Range.getClientRects para textos e interseção de controles não aninhados. O primeiro ensaio identificou 208 estados com diálogos deslocados: CSS usava shorthand inset, não suportado no Chromium 83. O designer acrescentou fallback top/right/bottom/left e a chefia limitou a compensação do visualViewport. Repetimos o ensaio completo, com o mesmo cenário extremo, e o segundo resultado é o presente relatório.

Apenas dentro da instrumentação (não no código entregue), foram adicionados polyfills para Object.hasOwn e Array.prototype.at, substituído o operador ??= por semântica equivalente na cópia temporária de core.js e usado localStorage simulado para uma base fictícia, composta por seis produtos/clientes, nomes extensos e sequências sem espaço, valores monetários altos, venda, lançamento e legado. Não foi aberta nem alterada base da loja.

## Dimensões

320×568, 375×667, 390×844, 430×932, 480×800, 768×1024, 800×800, 1024×768, 1120×800, 1280×800, 1440×900, 640×400 (janela compacta/zoom equivalente), 844×390 (paisagem).

## Estados

Início, clientes, estoque, histórico de vendas, caixa, ajustes e mais recursos; novo cliente, ficha e edição; novo produto, marca, modelo, edição de modelo, variação, detalhes e edição de produto; entrada e saída de estoque; detalhes da venda, novo checkout vazio, carrinho mais cadastro inline e edição de venda; novo lançamento financeiro, edição de lançamento e lançamento legado.

## Verificações

- Limites horizontais da página e controles;
- Extravasamento horizontal de cartões, métricas, listas, formulários e contêineres;
- Limites dos textos medidos pelo motor, inclusive palavras sem espaço;
- Interseção de controles não aninhados, excluindo componentes deliberadamente fixos;
- Dimensões e posicionamento dos diálogos dentro da viewport;
- Possibilidade de alcançar o último controle de diálogo pela área interna de rolagem;
- Alvos de toque avaliados em largura inferior a 800 px e fonte mínima dos campos;
- Abertura de cada estado sem exceções JS.

O arquivo `resultado-layout-qt.json` contém o resultado bruto dos 338 estados e a contagem por etapa. Execute `bash qa/run-layout-audit-qt.sh` somente se tiver ambiente compatível com Slicer + QtWebEngine. É uma auditoria opcional, não uma dependência do PWA.

## Limitações honestas

Motor Chromium 83 anterior a APIs e propriedades atuais de Safari/iOS, incluindo flex-gap, dvh e :has. Sem captura gráfica, pois não havia compositor OpenGL disponível. Portanto não é certificação do Safari/iPhone físico, nem da aparência exata em navegadores modernos. Teclado físico/virtual, recorte superior, indicador de início, zoom real, interação tátil e renderização por compositor permanecem verificações complementares. A suíte geométrica não substitui testes de regras de negócio e fluxos de persistência.

## Regressão após revisão de paleta

**APROVADO na reexecução da edição com novas cores.** Repetimos o ensaio completo em 13 dimensões, com os mesmos 338 estados e 4.069 inspeções de controles. O resultado foi zero falhas de fluxo, zero exceções JavaScript e zero problemas de geometria. A lista de estados, o número de controles e a contagem de ocorrências de cada etapa são idênticos à rodada anterior homologada. O resultado bruto atualizado está em `resultado-layout-paleta-qt.json`.

Arquivos auditados (SHA-256):

- `style.css`: `869a70aa293f9e7152b83dbeab5afae3bd0b3582c5f80bff96b43a38d2986f0f`
- `ui.js`: `7740dc8d5953d70ef02cb19d599285fcada7245ac3dd2b2bda76a73b939976d8`
- `core.js`: `97730e621ce80cb15a802cb26114eb233c4c9968d12923959561b8deba5c27c4`

A metodologia e as limitações do motor, compositor e aparelho físico continuam as mesmas. Esta aprovação é geométrica, não uma análise de contraste ou fidelidade cromática.
