# Fiscalização independente da paleta e legibilidade

## Escopo
A versão com identidade por módulo mantém base escura, diferencia Estoque em turquesa, Clientes em lavanda, Caixa em dourado e operação de venda em verde. Cores semânticas de sucesso, alerta e erro foram revistas sem substituir etiquetas de texto. Usamos dados fictícios em memória.

## Ciclos
1. A versão-base foi medida em 104 etapas, sem falhas de contraste textual, com contornos de campos que ofereciam contraste aproximado de apenas 1,33–1,75:1.
2. A primeira medição da paleta identificou um texto auxiliar no gradiente verde do painel com contraste mínimo de 4,43:1 e bordas de campo insuficientemente destacadas em alguns fundos. O responsável clareou o texto para `#e1f5e7`, adotou o contorno `#8ba09a` e corrigiu a especificidade dos seletores de SELECT. Repetimos a medição depois de cada correção.
3. Um alerta inicialmente apontado na mensagem flutuante era causado pelo instante de transição de opacidade; a medição final estabiliza essa transição exclusivamente dentro do ambiente de teste para medir o texto visível.

## Método
- `qa/palette-contrast-qt.js` usa estilos computados do motor QtWebEngine/Chromium 83 e a fórmula de contraste de luminância relativa sRGB. Para gradientes, compara todos os pontos de cor explícitos como possíveis fundos; para transparências, compõe a cor sobre os fundos ancestrais. O cálculo é aproximado.
- Limiar de 4,5:1 para texto comum e campos, 3:1 para texto grande e ícones informativos. Contorno/fundo de campos: comparação a 3:1 contra a superfície circundante para facilitar reconhecimento.
- Tamanhos 320×568, 390×844, 430×932 e 1280×800. Telas principais, navegação, painel, estoque, clientes, financeiro, vendas, ajustes, modais e estados de pagamento, mensagens de sucesso/erro, filtros e valores.
- O teste geométrico complementar usa `qa/layout-audit-qt.js` para a mesma versão final.

## Limitações
O motor antigo e o ambiente em iframe oculto permitem medição real de estilos computados e caixas de layout, mas não uma certificação WCAG, prova de aparência no Safari atual ou iPhone, validação exaustiva de estados de foco/hover do aparelho ou teste de tecnologias assistivas. A análise recolhe estados renderizados e amostras de dados sintéticos, e não produz screenshots. A revisão física em iPhone permanece recomendada.
