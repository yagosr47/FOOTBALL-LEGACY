# ⚽ FOOTBALL LEGACY — Ultimate Club Simulator

Simulador **original** de gestão de clube de futebol: carreira contínua, cartas colecionáveis,
mercado de transferências, categorias de base, finanças, competições completas e uma engine
própria de partidas com três modos de acompanhamento.

> Jogo 100% funcional — HTML5 + CSS3 + JavaScript (ES Modules), sem frameworks, sem backend.
> Dados guardados localmente (IndexedDB com fallback em localStorage).

---

## ▶ Como jogar

```bash
# na raiz do projeto
npm run start            # sobe um servidor estático em http://localhost:8000
# ou
python3 -m http.server 8000
```

Abra `http://localhost:8000` no navegador (funciona também em celular, layout responsivo).

> É preciso rodar por servidor HTTP (módulos ES não carregam via `file://`).

---

## 🎮 O que está implementado (todo o núcleo é jogável)

| Sistema | Detalhes |
|---|---|
| **Modo carreira** | Escolher clube existente (88 clubes, 4 países, 2 divisões) ou **criar seu próprio clube** (nome, cores, uniforme, estádio, orçamento, dificuldade). Temporadas contínuas sem limite artificial. |
| **Mundo simulado** | 1548 jogadores fictícios com atributos completos, + regeneração geracional (aposentadorias e novas promessas a cada temporada). Clubes de IA jogam, negociam e evoluem. |
| **Partidas** | Engine determinística própria: **simulação rápida**, **minuto a minuto com narração** e **modo visual em canvas**. Pausa, velocidades 1×–8×, substituições, estatísticas (posse, finalizações, passes, desarmes, faltas, cartões, escanteios, impedimentos), pênaltis em mata-mata. |
| **Competições** | Liga de 1ª e 2ª divisão (ida e volta), Copa Nacional (5 fases), Supercopa, Copa dos Continentes (da temporada 2 em diante), artilharia, assistências, rebaixamento/promoção. |
| **Táticas** | 7 formações, mentalidade, pressão, linha, ritmo, passe, transição, instruções individuais, entrosamento, escalação automática e manual por posição. |
| **Mercado** | Compra com negociação (a IA avalia preço, necessidade e contrato), venda para clubes da IA, empréstimos, renovações, propostas recebidas, lista de observação, janelas de transferência. |
| **Base** | Olheiros por país (contratação, nível, salário), descoberta mensal de promessas 16-18 anos, eventos de grande descoberta, promoção ao profissional. |
| **Treino e comissão** | 6 cargos contratações (preparador físico, goleiros, analista, olheiro, médico, auxiliar), foco de treino individual, evolução de atributos, fadiga e risco de lesão. |
| **Finanças** | Caixa, folha salarial, crédito com juros, bilheteria (preço do ingresso ajustável), patrocínio, TV, sócios, manutenção, premiação, livro caixa com filtros. |
| **Diretoria / torcida / reputação** | Objetivos com avaliação, confiança, demissão (com ofertas de novo emprego), satisfação da torcida, prestígio nacional/internacional. |
| **Cartas colecionáveis** | 8 raridades (Bronze → Ultimate), pacotes padrão/premium/lenda, pacote grátis periódico, duplicatas com nível, coleções e desafios com recompensas em moedas. |
| **Retratos individuais** | Banco `assets/players/` com **1548 retratos únicos** (SVG, fundo transparente) gerados deterministicamente por ID + manifest JSON com busca por nome/ID. **Editor de cartas**: upload de foto, remoção de fundo (flood-fill → PNG transparente), zoom, posicionamento (object-position), restaurar padrão. |
| **Notícias** | Jornal interno gerado a partir do estado real (transferências, lesões, títulos, crises, base, rivalidade). |
| **Conquistas e história** | 16 conquistas com recompensas, página de história (temporadas, títulos, artilheiros, evolução do patrimônio). |
| **Persistência** | Salvamento automático, slots múltiplos, exportar/importar JSON, migração de versão, verificação de checksum. |
| **Multiplayer (arquitetura)** | PeerJS/WebRTC (online, via CDN) + **modo determinístico por código**: escalação em snapshot + seed compartilhada; qualquer adulteração do resultado é detectada na verificação. |
| **Segurança** | `escapeHTML`/`textContent` em toda saída, `clampAttr`, validação de transferências (propriedade, saldo, janela, elenco), validação de moedas, validação de mensagens P2P, registro central de timers, tratamento de erros globais. |

---

## 📁 Estrutura

```
index.html            # shell da aplicação
styles.css            # tema escuro azul-marinho/dourado, cartas, responsivo
js/
  main.js             # boot, autosave, erros globais
  app.js              # estado ativo, roteamento, toasts, modais
  ui.js               # topbar, delegação de ações, modais (jogador, editor, p2p…)
  screens.js          # visão geral, elenco, táticas, calendário
  screens2.js         # competições, mercado, base, finanças, diretória, história, cartas, stats
  matchView.js        # centro de partida (3 modos + canvas)
  setup.js            # menu principal e assistente de criação
  gameState.js        # estrutura do estado / snapshots
  database.js         # geração determinística do mundo (clubes, jogadores)
  players.js          # modelo de jogador: valor, evolução, lesões, aposentadoria
  playerCards.js      # cartas e raridades
  portraits.js        # retratos: banco, gerador SVG, editor de fotos
  clubManager.js      # escudo SVG, uniformes, objetivos, avaliação da diretoria
  tactics.js          # formações, escalações, modificadores táticos
  matchEngine.js      # engine de partida (determinística)
  competitions.js     # ligas, copas, continental, tabelas, simulação da IA
  seasonEngine.js     # calendário, avanço de dias, fim de temporada
  transfers.js        # mercado: compra/venda/empréstimo/contratos/IA
  youthAcademy.js     # olheiros e promessas
  staff.js / training.js
  finances.js         # receitas, despesas, folha, prêmios
  careerMode.js       # criação de carreira, demissão, novo emprego
  market.js           # pacotes e coleções de cartas
  achievements.js     # conquistas
  news.js             # jornal interno
  p2pNetwork.js       # multiplayer: PeerJS + desafio determinístico
  storage.js          # IndexedDB/localStorage, slots, migração
  security.js         # validações, timers, checksum
  utils.js            # RNG, escape, formatação
assets/players/       # 1548 retratos únicos + manifest.json
tools/                # gerador de retratos e suíte de testes
```

---

## 🧪 Testes

```bash
npm test          # suíte completa
npm run check     # sintaxe de todos os módulos
npm run test:logic   # carreira completa headless (36 asserções)
npm run test:ui      # interface jsdom: telas, ações, partida ao vivo (66 asserções)
npm run test:long    # 4 temporadas de estabilidade (elencos, NaN, save)
npm run test:p2p     # determinismo e anti-manipulação de desafios
npm run gen:players  # regenera o banco de retratos
```

---

## 🧠 Design de longo prazo (a "dinastia")

- Gastar demais → caixa negativo → crédito com juros → crise → diretoria pressiona.
- Formar jovens → vender caro → reinvestir → contratar estrelas → títulos → reputação.
- Resultados ruins → torcida insatisfeita → confiança baixa → demissão → nova proposta.
- Aposentadorias e contratos expirando forçam renovação geracional constante.
- Tudo dentro de um universo simulado independente: 88 clubes disputando, negociando e evoluindo.

---

## 🔧 Notas técnicas

- **Determinismo**: partidas usam `mulberry32` com seed derivada do ID do jogo + temporada;
  a mesma entrada produz a mesma saída (base do multiplayer e dos testes).
- **Sem APIs externas obrigatórias**: PeerJS é carregado de CDN apenas quando o usuário
  abre o multiplayer; sem internet o modo código de desafio continua 100% funcional.
- **Retratos**: gerados deterministicamente por ID (ilustrações originais, nunca reutilizadas).
  Fotos reais só entram pela edição do usuário (com tratamento local, sem upload externo).
