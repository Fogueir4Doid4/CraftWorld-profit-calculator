# Craft World Profit Calculator

**Um painel Web3 que transforma cotações da Ronin em estimativas de lucro para a economia de Craft World.** Desenvolvi um backend em Node.js para integrar dados de pools de liquidez e um painel interativo para cruzar preços com receitas, nível das fábricas, bônus, taxas e energia. O resultado é um simulador de margem por unidade e por hora para **29 recursos do jogo**.

Projeto independente de **Fogueir4Doid4**, preservado como estudo de caso da **Beta 2.7**. A demonstração pública abre com preços fictícios para reproduzir os cálculos daquela versão no navegador.

![Painel de lucro com os filtros de recursos, parâmetros de produção e resultados em COIN por hora](docs/dashboard.png)

## O problema que eu queria resolver

Construí a ferramenta para responder a uma pergunta de produção. Com os preços disponíveis e a configuração da minha fábrica, quanto sobra por hora depois de comprar insumos, pagar taxas e consumir energia? Uma alta no preço de MUD pode melhorar a margem de quem fabrica MUD e encarecer o CLAY de quem compra MUD como insumo. Relacionar cada cotação à cadeia de receitas permite ver os dois efeitos no mesmo painel.

## Integração Web3 e dados de mercado

As cotações vêm de pools de liquidez da Ronin, rede voltada a jogos que concluiu sua migração para uma camada 2 da Ethereum em maio de 2026. O servidor consulta dados dessas pools por meio de APIs que indexam negociações em exchanges descentralizadas. [Documentação da Ronin](https://docs.roninchain.com/basics/introduction) · [Anúncio da migração](https://blog.roninchain.com/p/ronin-is-home)

```mermaid
flowchart LR
    A["Pools de liquidez na Ronin"] --> B["GeckoTerminal e DEX Screener"]
    B --> C["Node.js · normalização e cache"]
    C --> D["JavaScript · simulação de produção"]
    E["Receitas, bônus, taxas e energia"] --> D
    D --> F["Tabela de lucro e mapa de calor"]
```

- **Coleta por endereço.** O backend consulta pools em lote no GeckoTerminal e usa o DEX Screener para complementar os resultados e buscar pares que ficaram sem cotação. O mapeamento usa endereços de contratos e pools. [API do GeckoTerminal](https://api.geckoterminal.com/docs/index.html) · [API do DEX Screener](https://docs.dexscreener.com/api/reference)
- **Normalização dos preços.** O servidor padroniza os preços dos recursos em **COIN**, incluindo pares com a ordem dos tokens invertida. A pool **COIN/USDC** fornece a referência para exibir valores aproximados em USD. Quando essa conversão está indisponível, as estimativas em COIN continuam para os recursos com preço válido.
- **Atualização e tratamento de falhas.** O modo de mercado consulta a API ao abrir o painel, atualiza a cada 30 minutos e permite forçar uma consulta. O servidor usa cache em memória e consolida pedidos simultâneos de atualização. Se nenhuma pool retornar cotação, ele reaproveita a última resposta disponível e o painel indica que os preços são anteriores. Preços ausentes ficam identificados no diagnóstico e deixam as margens correspondentes sem valor na tabela e na matriz.

## Visualização e simulação

Na interface, preço de mercado e margem de produção aparecem lado a lado. As setas de **1h e 24h** indicam como a cotação se moveu quando o provedor disponibiliza esses dados. Os valores de **margem por unidade e por hora** mostram o resultado do cenário que você configurou.

| Tela | O que ela permite analisar |
| --- | --- |
| Tabelas de Lucro | Comparar preço, variação, custo de Power e margem. Ajustar nível, Mastery, Workers, Workshop, boosts e taxas. Filtrar por cadeia de produção ou favoritos. |
| Matriz de Fábricas | Comparar a margem por recurso e nível, do 1 ao 50 quando há receita cadastrada. O mapa de calor usa verde para lucro, vermelho para prejuízo e exibe o valor de cada célula. A intensidade da cor usa o percentil 90 dos valores absolutos como referência para preservar diferenças visuais entre as margens menores. |
| Calculadora de Power | Visualizar a composição da produção diária de energia e comparar plantas passivas, plantas ativas e packs em COIN por 100 mil unidades de Power. |
| Obra-prima | Montar uma lista de contribuições e estimar pontos, XP e custo de mercado. |
| Upgrade | Somar os insumos de uma faixa de níveis e detalhar os requisitos de cada etapa. |

## Rodar e experimentar

Use [Node.js 24 LTS](https://nodejs.org/en/download). O aplicativo usa JavaScript, HTML e CSS e o servidor usa os módulos nativos do Node.js. Basta abrir um terminal na raiz do projeto.

```sh
npm start
```

Abra o endereço informado no terminal, normalmente `http://127.0.0.1:8787`. O modo demonstração funciona sem internet, conta ou instalação de pacotes.

Para ver o cálculo em ação, filtre **Terra**, procure a linha **MUD** e ajuste a quantidade para **1 fábrica**. No nível 1, com os demais ajustes padrão, um ciclo de 10 segundos transforma 3 EARTH em 1 MUD. Com os preços fictícios, a margem de um ciclo é `0,053 − (3 × 0,012) = 0,017 COIN`. Em 360 ciclos por hora, são **6,12 COIN/h**. Mude o nível da fábrica ou acione o 2x geral para observar o efeito na tabela. Use o painel de perfis para salvar o cenário no próprio navegador.

## Como foi construído

- **Modelo histórico.** `public/data.js` reúne os 29 recursos com suas receitas, tabelas de Power, etapas de upgrade e pontuação. `public/economy.js` concentra as regras compartilhadas de taxas, slippage e custo de energia.
- **Simulação no navegador.** `public/index.html` calcula e exibe a tabela principal. `public/advanced.js` monta as quatro calculadoras complementares. A configuração e os perfis são gravados em `localStorage`.
- **Dados de entrada.** `server.js` expõe as cotações normalizadas em `GET /api/prices`. `public/demo-prices.js` fornece o cenário fixo usado na demonstração.
- **Testes.** `npm test` roda sem rede. A suíte compara 495 receitas com uma referência extraída da planilha original e verifica cálculos de produção, taxas, Power, persistência dos perfis e o tratamento de cotação ausente na tabela de lucro. O GitHub Actions está configurado para executar a suíte em Node.js 22 e 24.

## Escopo histórico e fontes

Receitas, tokens, níveis, consumos e taxas representam a base antiga da Beta 2.7. Os resultados descrevem aquele modelo. No servidor local, acrescente `?market=live` ao endereço para experimentar as integrações com as pools antigas. A cobertura das cotações depende dos provedores e das pools disponíveis. No GitHub Pages, a aplicação funciona com o cenário fictício.

Craft World é um jogo da Angry Dynomites Lab. RAWRTools serviu como referência para a organização das tabelas e para a validação de valores históricos de Power. Craftworld.tips foi referência para a calculadora de upgrades. A interface desta edição usa ícones próprios. [Wiki de Craft World](https://angry-dynomites-lab.notion.site/3362dab2811a47038b6dcede54573ae7?v=eb3c13d11c3e4831945ee5483bf152e9) · [RAWRTools](https://www.rawrtools.com/) · [Craftworld.tips](https://craftworld.tips/)
