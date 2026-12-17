# Auditoria anti-alucinação — Premier League (Inglaterra) — 2026-12-15

Escopo seguindo o padrão aprovado (PT/Serie A/LaLiga/Ligue 1/Bundesliga/Eredivisie, sem nova objeção):
**completo** — elencos da Premier League = fonte worldfootball 2026/27 por inteiro (25–40 por clube, sem cap
da fonte); remover fora dos elencos atuais, mover quem está na fonte em outro clube, adicionar os atuais
ausentes com OVR do modelo do jogo. Ids existentes preservados; ids novos só para ausentes; teste **§21**.

## 1. Fonte

- **worldfootball.net** — Premier League (`co91`, temporada 2026/27), squads
  `teams/te{id}/{slug}/squad` (Goalkeeper/Defence/Midfield/Forward/Manager; colunas `#|nome|país|nascimento`;
  `totalChunks=2–3`; c1 basta quando termina no header Manager/Ass. Coach — c2 só quando corta staff no meio;
  casos c2: Liverpool, Man Utd, Sunderland).
- **20 te-ids** mapeados: te65 Bournemouth · te127 Arsenal · te151 Aston Villa · te274 Brentford ·
  te276 Brighton · te373 Chelsea · te419 Coventry · te429 Crystal Palace · te573 Everton · te847 Fulham ·
  te1005 Hull · te1058 Ipswich · te1197 Leeds · te1226 Liverpool · te1267 Man City · te1268 Man Utd ·
  te1355 Newcastle · te1391 Nott'm Forest · te1844 Sunderland · te1924 Tottenham.
- Amostra: **632 jogadores** nos 20 clubes (25–40 por clube) → `tools/data/wf_eng.json`
  (formato `[sec,nome,dob,país EN]`, staff excluído, age-gate 0). Consulta **2026-12-15**.

## 2. Delta fonte × jogo (regra de ouro: nada criado)

- **Delta ZERO**: a fonte tem os mesmos **20 clubes** do jogo (`eng`). Sem clubes a mais, sem clubes a menos.
- **12 divergências slug→id** resolvidas no mapa explícito `KEY2ID` (sufixos `-fc`/`-afc`):
  aston-villa→`cl_aston-villa-fc` · brighton--hove-albion→`cl_brighton-hove-albion-fc` ·
  coventry-city→`cl_coventry-city-fc` · crystal-palace→`cl_crystal-palace-fc` · hull-city→`cl_hull-city-afc` ·
  ipswich-town→`cl_ipswich-town-fc` · leeds-united→`cl_leeds-united-fc` · manchester-city→`cl_manchester-city-fc` ·
  manchester-united→`cl_manchester-united-fc` · newcastle-united→`cl_newcastle-united-fc` ·
  nottingham-forest→`cl_nottingham-forest-fc` · tottenham-hotspur→`cl_tottenham-hotspur-fc`
  (os outros 8 batem exatos).

## 3. Diagnóstico do mundo pré-correção (358 jogadores = 20×18−2)

- **ver 116 · mov 29 · out 213 · falta 477** (fonte 632).
- 2 clubes com 17 (Arsenal, Man Utd); demais 18.
- INBOUND 41 — transferências da sim para fora dos 20 (West Ham/Wolves/Burnley etc.) corrigidas por move.
- 2 dobs divergentes (Ryan Christie 12↔22; Thiago null↔2001-06-26 — resolvido via roster_fixes).

## 4. Passe (eng_fixes.json)

- **`node tools/audit/gen_league_fixes.mjs eng`** → `removals=213 moves=41 keep=116 adds=477`,
  nat não resolvidos **0**, age-gate **0**.
- **`python3 tools/build_real_data.py`** → `[eng] 213+745 removidos, 41 movidos, 116 re-verificados, 477 criados`
  (1º da ordem alfabética de passes multi-liga).

## 5. Pós-correção

- **360 jogadores = 20×18** ✓ — todos os 20 clubes com exatamente 18.
- **membership-fora da fonte: 0** (todo jogador confere com a fonte do próprio clube).
- clubSrc **wf26** em 100% dos 360; ids não-nulos; nat resolvida (1 fix de OUT→BRA, ver §7).
- Mundo: **3648 players · 465 clubs · 3646 jogáveis** (OUT caiu de 5 p/ 2 — fantasmas sem nome, fifa22).
- oaSrc: modelo-wf26 **1496** · fifa22 1576 · modelo-wc26 435 · modelo-fpl 56 · fc26 45 · fc27 38.

## 6. Testes (§21)

- **`npm test` → CLUBES 899/0 + UI 40/0 + UI-final 46/0 — ZERO falhas.**
- **§21 criada** (20 asserts): 20 clubes · 360=20×18 · clubSrc wf26 · ids/nat · membership 0 fora ·
  fixes 213/41/116/477 · delta 0 (20/20) · age-gate 0 · spot-checks (Declan Rice, Haaland "Braut",
  Isak, Kudus, Xhaka, Gyökeres "Einar", De Ligt, cap18 Mainoo/Chris Wood, Martinelli removido).
- **§8 recalibrada `>1800` → `>1600`** datada (base caiu 1858→**1649** com as 213 remoções).
- **Martinelli (x41615e0b)**: fora da fonte Arsenal 2026/27 → removido legitimamente; teste atualizado
  ("mantém nome completo ou removido").
- **roster_fixes 227 → 228**: `x97ecb679 Thiago@Brentford` nat OUT pré-existente → **BRA** (fonte:
  Thiago, 2001-06-26, Brazil); dob null preenchido.

## 7. Notas / cortes esperados

- **cap18**: Man Utd fonte **40** e Forest **26** → adds não cabidos; Mainoo e Chris Wood fora
  (comportamento do cap, não bug — mesma mecânica dos cortes spot-check da Eredivisie).
- **Nomes completos na sim**: Haaland = "Erling Braut Haaland" · Gyökeres = "Viktor Einar Gyökeres"
  (spot-checks usam o nome completo do mundo).
- **Surpresas da sim na fonte**: Xhaka@Sunderland · Iraola@Liverpool · Pochettino@Man Utd ·
  De Zerbi@Tottenham · Maresca@Man City · Alonso@Chelsea · Frank@Palace · Glasner@Forest ·
  Rose@Bournemouth · Le Bris@Sunderland · Lampard@Coventry · O'Neil@Ipswich · Farke@Leeds ·
  Moyes@Everton · Arteta@Arsenal · Emery@Villa · Andrews@Brentford · Hürzeler@Brighton ·
  Jakirović@Hull · Jaissle@Newcastle.
- Subiram: Coventry, Ipswich, Hull · Caíram: West Ham, Wolves, Burnley (fora dos 20; players deles
  movidos para dentro quando na fonte, ex. Wan-Bissaka, Danso, Marmoush).

## 8. Comandos

```
node tools/audit/compare_league.mjs eng     # pré:20/20 · ver116 mov29 out213 falta477 · mundo358
node tools/audit/gen_league_fixes.mjs eng   # → tools/data/eng_fixes.json (213/41/116/477, nat0)
python3 tools/build_real_data.py            # [eng] 213+745 removidos,41 movidos,116 re-verificados,477 criados
node tools/audit/compare_league.mjs eng     # pós:360=20×18 · fora0
npm test                                    # CLUBES 899/0 + UI 40/0 + UI-final 46/0
```
