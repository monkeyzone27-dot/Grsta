# Revisão cromática — Monkey Gestão Integrada

Base: Monkey-Gestao-Layout-Revisado.zip (layout revisado e homologado na etapa anterior). Esta edição é uma nova versão independente. O código de persistência, armazenamento, importação, cálculo, sincronização e os fluxos de operação foram preservados.

## Sistema de cores
- Preto e verde: identidade principal, painel inicial, ação de vender, confirmação e valores positivos.
- Turquesa: estoque, produtos, quantidade e catálogo.
- Lavanda: CRM, cadastro e indicadores de clientes.
- Dourado: caixa e valores de referência financeira.
- Âmbar: atenção e custos; coral: falta de estoque, cancelamento, erro e valores negativos; cinza: arquivados e ajustes.
- O nome da área, indicador e estado continua escrito. Não se exige que o usuário reconheça apenas a cor para identificar uma função.
- O cabeçalho, a aba selecionada, o fundo da abertura do módulo, os cards, os atalhos e os modais se distinguem sem modificar as dimensões. O cartão de Hoje foi mantido verde.
- Contornos de campos mais perceptíveis e texto auxiliar sobre o extremo claro do gradiente verde clareado após fiscalização.
- A classe/atributo de apresentação não participa da persistência. O service worker recebeu novo identificador de cache.

## Testes
- 33 testes Node aprovados, incluindo teste de identificação cromática por rota, métrica e modal sem gravação de dados.
- 4 testes HTTP do servidor aprovados.
- 28 estados de templates e auditoria estática aprovados.
- Prévia interativa isolada testada com dados fictícios: navegação, venda, baixa do estoque, recibo e reinicialização.

## Limites
As medições de interface foram feitas com QtWebEngine/Chromium 83, e a fiscalização de contraste usa estilos computados e estimativas WCAG, não uma certificação de acessibilidade integral. Não foi possível conferir a captura gráfica ou testar Safari/iPhone físico. Os dados reais do usuário não foram acessados; a versão anterior fica intacta. Exporte um backup antes de atualizar a instalação.

## Fiscalização
A regressão geométrica do motor real passou 338/338 estados em 13 dimensões, com 4.069 inspeções de controles, sem falhas. A revisão seguinte de contraste mediu 116 etapas e 5.510 comparações, sem textos/ícones abaixo do limiar; identificou apenas a especificidade de borda dos campos SELECT, corrigida na folha final. A última rodada foi iniciada mas o agente não conseguiu entregar o JSON final antes do limite da sessão. Os resultados recuperados estão documentados em qa/; não se apresenta a última rodada como confirmação independente. A alteração final é somente cromática.
