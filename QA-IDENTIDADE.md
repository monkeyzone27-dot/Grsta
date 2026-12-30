# Revisão de identidade Monkey Zone — 29/12/2026

## Alterações
- Paleta preto/grafite, verde floresta, verde folha e sálvia, com intensidades diferentes entre Estoque, Clientes e Financeiro. Verde vivo destaca valores e ações. Âmbar e vermelho são usados apenas para alertas, estoque crítico e erros/despesas; custo normal tem tratamento neutro. Nenhum acento roxo, azul ou marrom arbitrário.
- Cada sabor tem cartão independente, fundo sólido, contorno de 1 px, raio de 13 px, espaçamento de 10 px e botões de entrada, saída e detalhes conservados. Quantidade e selo continuam legíveis.
- JPEG original entregue pela loja copiado byte a byte (1536 × 1536); ícones 180, 192 e 512 px redimensionados proporcionalmente, sem redesenho ou recorte. Cabeçalhos usam o logo original. O iOS aplica sua própria máscara de ícone.
- PWA: apple-touch-icon, favicon, manifesto e cache offline atualizados. Servidor opcional também serve os novos arquivos, inclusive quando o ZIP é extraído no formato plano.
- Sem mudança no formato de banco de dados, regras de venda, estoque, CRM ou financeiro. A estrutura de telas e informações permanece.

## Verificações
- 33 testes Node (regras de negócio, integração, UI, PWA, paleta e layout estático).
- 5 testes HTTP Python, incluindo entrega byte a byte dos novos arquivos de marca.
- Testes de templates móveis com valores grandes e nomes longos; navegação e fluxo de venda na prévia com dados fictícios.
- Agente fiscal independente: 338 estados em 13 tamanhos de viewport no QtWebEngine Chromium 83; sem falhas geométricas. Relatório `qa/resultado-identidade-layout-qt.json`.
- Fiscalização dirigida: cinco sabores no mesmo modelo em seis larguras (320, 375, 390, 430, 800 e 1280 px), espaçamento medido de 10 px, bordas, controles e logo verificados. Relatório `qa/resultado-identidade-variantes-qt.json`.
- Auditoria de contraste em 116 estados; relatório `qa/resultado-identidade-contraste-qt.json`. Campo de estoque recebeu contorno mais claro depois da primeira medição.

Reproduzir testes: `node --test tests.cjs ui-v3-test.cjs layout-viewport-test.cjs palette-test.cjs`, `python3 -m unittest -v test_server.py`. Auditorias Qt precisam do Slicer/QtWebEngine (veja o script em qa). A auditoria de variantes usa a fixture específica `qa/brand-variants-qt.py` e o JS `qa/brand-variants-qt.js` com variáveis LAYOUT_PROJECT, LAYOUT_OUTPUT e LAYOUT_JS. 

Limitações: não houve teste físico em Safari/iPhone. Motor de geometria é Chromium Qt 83 e não substitui Safari. A prévia é uma demonstração isolada, sem os registros reais e sem importação/sincronização. Se o ícone instalado não atualizar, exporte backup antes de remover e reinstalar o atalho. Sincronização online depende da configuração segura do servidor pelo proprietário.
