# Revisão dos especialistas — 29/12/2026
Base: Monkey-Gestao-Identidade-Monkey.zip. Esta é uma nova versão; a base aprovada não foi sobrescrita.

## Escopo e decisões
Três agentes independentes analisaram design, layout e integração. A coordenação implementou e validou as correções adicionais. Uma quarta revisão independente fiscalizou o resultado e apontou riscos adicionais da PWA e da leitura de vendas canceladas, corrigidos antes da entrega.

### Design
- Identidade anterior preservada: logo original e ícones 180/192/512 permanecem byte a byte iguais, paleta verde/grafite e cartões individuais de sabores mantidos.
- Navegação inativa neutra, seção ativa em destaque.
- Estoque baixo e zerado tem texto explícito e cor semântica na lista e na ficha; saídas normais deixam de usar cor de advertência.
- Venda cancelada tem selo e valor em segundo plano; ficha informa que os valores originais não compõem o caixa.

### Layout
- Uma única ação Vender no painel inicial, na navegação principal; não remove indicadores. Atalhos contextuais de vendas nas fichas, histórico e recibo são mantidos por terem finalidades diferentes.
- Resumo do pedido durante seleção de produtos com quantidade e valor; aparece apenas quando há itens. Ver pedido rola ao carrinho sem gravar nenhuma venda.
- Mensagem de erro visível dentro do diálogo, sem depender do toast por trás do modal; aviso rolável e tratamento das áreas seguras da tela.

### Integração e dados
- CSV de clientes: Nome e Telefone/Número, com vírgula ou ponto e vírgula, BOM, campos entre aspas, formato Excel `sep=;`, aliases usuais de telefone. Contatos sem compras não viram novos cadastros ou compras fictícias. Duplicatas e telefone conflitante são tratados na transação.
- Indicadores do CRM agrupam vendas ativas de clientes em uma passagem, reusando o cálculo individual; mantêm a janela móvel e os dados legados. Teste de equivalência confirma que canceladas, avulsas e sem compra não mudam de significado. Medição sintética local (500 clientes/10.000 vendas, mediana de 5 execuções Node): 65,7 ms antes, 4,5 ms depois; dados idênticos. Não é garantia de desempenho no iPhone.
- Sincronização: trava contra toques repetidos, checagem da chave e dados durante consulta, bloqueio de envio de base corrompida, restauração remota válida após confirmação e tentativa de preservar backup local original, invalidação das revisões antigas, aviso de alterações posteriores ainda não enviadas. Verificação dos bytes brutos do armazenamento evita restaurar sobre mudanças concorrentes mesmo em base anteriormente corrompida.
- PWA: cache de versão completa por escopo da instalação, não mistura arquivos já precacheados da mesma versão nem remove caches de outros aplicativos/instalações. Atualização aguarda o fechamento das abas antigas; arquivos antigos não são excluídos indiscriminadamente. Não força recarga durante uma venda.
- Mesma chave de dados local e schema 1. Nenhuma credencial inserida. A sincronização ainda é manual, de cópia integral, e não faz fusão automática de vendas simultâneas.

## Verificações finais
- 47 testes Node (core, UI, layout, paleta, releases offline e sincronização simulada). Comando: `node --test tests.cjs ui-v3-test.cjs layout-viewport-test.cjs palette-test.cjs pwa-release-test.cjs sync-ui-test.cjs`.
- 5 testes HTTP locais: `python3 -m unittest -v test_server.py`.
- Auditorias estáticas e templates: `node mobile-audit.cjs --static`; `node layout-audit-mobile.cjs --template`.
- Fiscal independente: geometria QtWebEngine Chromium 83 em 13 viewports, 338 estados, zero erros/falhas; `qa/resultado-expert-fiscal-layout-qt.json`.
- Contraste: 116 estados, 5.482 comparações texto/ícones e 460 bordas de campos; zero abaixo dos critérios medidos. `qa/resultado-expert-fiscal-contraste-qt.json`.
- Fiscalização de fluxo real Qt: cinco larguras, criação de venda, erro de estoque, carrinho, recibo, ficha de cliente, cancelamento e estorno; `qa/resultado-expert-fiscal-fluxos-qt.json` e script `qa/fiscal-expert-focused-qt.js`.
- Auditoria do expert de layout em seis tamanhos, incluindo paisagem: `qa/resultado-expert-layout-fluxos-qt.json` e script `qa/layout-expert-flow-qt.js`.
- Prévia em chat separada, com dados sintéticos; verificada navegação, venda, redução de saldo e reinício.

Limitações: não houve teste em iPhone físico/Safari; o motor Qt é Chromium 83. Testes de sincronização no navegador simulam respostas e o servidor Python foi testado localmente, não publicado. O primeiro carregamento/update depende da hospedagem HTTPS. Faça backup e feche todas as instâncias antes de atualizar, reabra no mesmo domínio para preservar armazenamento local. Confirme que o download do backup foi efetivamente salvo no dispositivo antes de substituir dados importantes. Se trocar domínio/perfil ou remover PWA, exporte backup primeiro.
