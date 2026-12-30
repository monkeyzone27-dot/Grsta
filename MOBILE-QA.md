# Auditoria de usabilidade — Monkey Gestão V3

## Critérios
- Quatro destinos inferiores (Início, Estoque, Clientes e Caixa) + ação central Vender, com Ajustes no topo e histórico em Início e Caixa.
- Venda nova: toque em Vender, escolha produtos, ajuste as quantidades, vincule cliente se houver (novo cliente pode ser cadastrado no mesmo fluxo), informe pagamento e confirme. Uma única gravação; o estoque e os indicadores resultam do mesmo estado.
- Cadastro inline só é salvo se a venda também for válida. Não alterar saldo diretamente a partir de formulário de venda.
- Edição e cancelamento revertem corretamente o estoque e recalculam histórico e financeiro. Venda avulsa não gera atividade fictícia no CRM.
- Busca preserva foco; produto e cliente levam à ficha individual; estoque em um nível de expansão por modelo.
- Layout sem rolagem horizontal, botões essenciais de toque de pelo menos 44 px, campos editáveis de 16 px, safe area, barra inferior acessível e confirmação do checkout sem sobreposição. Testar um iPhone físico com teclado aberto e modo standalone.

## Comandos de verificação
```sh
node --test tests.cjs ui-v3-test.cjs
node mobile-audit.cjs --static
# Instale Playwright e o navegador se ainda não existirem:
npm install --no-save playwright
npx playwright install chromium
node browser-v3.cjs
# ou CHROMIUM_PATH=/caminho/do/chromium node browser-v3.cjs
cd sync && python3 -m unittest -q test_server.py
```

A suíte do navegador usa contextos isolados com dados fictícios em 320×568, 375×667, 390×844, 430×932 e 1280×800, e verifica geometria, alvos de toque, venda completa e recarga offline. Os testes simulados de Node não substituem esse teste gráfico. Safari e iPhone real devem ser verificados separadamente.

## Limitações desta sessão
O binário Chromium do ambiente estava ausente (o wrapper retornou código 127); a suíte de navegador foi preparada, mas não executada até o fim. Resultados de sintaxe, regressão, templates e DOM simulado não comprovam o alinhamento visual no aparelho. A qualidade visual foi revisada por inspeção estática de markup/CSS. Nenhuma credencial, backup ou estado real da loja foi criado ou sobrescrito pela demonstração.
