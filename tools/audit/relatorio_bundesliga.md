# Auditoria anti-alucinação — Bundesliga (Alemanha) — 2026-12-15/17

Escopo seguindo o padrão aprovado (PT/Serie A/LaLiga/Ligue 1, sem nova objeção): **completo** — elencos
da Bundesliga = fonte worldfootball 2026/27 por inteiro (28–35 por clube, sem cap da fonte); remover fora
dos elencos atuais, mover quem está no fonte em outro clube, adicionar os atuais ausentes com OVR do modelo
do jogo. Ids existentes preservados; ids novos só para ausentes; teste **§19**.

## 1. Fonte

- **worldfootball.net** — Bundesliga (`co12`, temporada 2026/27), squads
  `teams/te{id}/{slug}/squad` (Goalkeeper/Defence/Midfield/Forward/Manager; colunas `#|nome|país|nascimento`;
  `totalChunks=2–3`; c1 basta quando termina no header Manager/Ass. Coach — c2 só quando corta staff no meio).
- **18 te-ids** mapeados: te9 Köln · te19 Union · te21 Mainz · te205 Leverkusen · te209 Bayern ·
  te253 Gladbach · te258 Dortmund · te530 Frankfurt · te594 Augsburg · te694 Schalke · te943 Hamburg ·
  te29680 Leipzig · te1639 Freiburg · te1651 Paderborn · **te13214 SV07 Elversberg (fora do jogo)** ·
  te24 Hoffenheim · te2076 Stuttgart · te2134 Bremen.
- Amostra: **533 jogadores** nos 17 clubes (28–35 por clube) → `tools/data/wf_ger.json`
  (formato `[sec,nome,dob,país EN]`, staff excluído). Consulta **2026-12-15/17**.

## 2. Delta fonte × jogo (regra de ouro: nada criado)

- Fonte tem **18 clubes**; o jogo tem **17 jogáveis** (`ger`).
- **SV07 Elversberg (te13214) não existe no jogo** (não criado, não removido — nenhuma liga/clube
  inventado); só reportado (igual Le Mans/Deportivo/Racing).
- **6 divergências de nome** fonte↔jogo resolvidas no mapa explícito `KEY2ID`: 1. FC Köln↔cl_1-fc-koln ·
  Bayer Leverkusen↔cl_bayer-04-leverkusen · Bayern Munich↔cl_fc-bayern-munchen · Bor. Mönchengladbach↔
  cl_borussia-monchengladbach · TSG Hoffenheim↔cl_tsg-1899-hoffenheim · Werder Bremen↔cl_sv-werder-bremen
  (demais batem exatos).

## 3. Diagnóstico do mundo pré-correção (306 jogadores = 17×18)

- **VERIFIED 67 · MOVED 28 · OUT 211 · MISSING 412 · INBOUND 55** (compare `ger`).
- `dob` divergente no mesmo clube (keep, não atualizado): Bilal El Khannouss (null na fonte do mundo).
- Vínculos antigos fifa22/wc26 desatualizados: saídas de mercado 2022–26 (ex.: Nkunku@Chelsea,
  Atubolu@Freiburg, Prömel@Union) — vínculo antigo falso.

## 4. Fixes (`tools/data/ger_fixes.json`)

- **removals 211** (fora dos elencos atuais) · **moves 55** (no fonte em outro clube) · **keep 67**
  (confirmados, `clubSrc` → wf26) · **adds 412** (atuais ausentes; OA modelo na build) · `_agegate 0` ·
  `_excluidos 0` — nenhum <15 e nenhuma dob incompleta na fonte (jovens2010: Minutillo/Leverkusen,
  Iličević/Frankfurt, Güther/Union = 16 anos ✓).
- Passe multi-liga do build aplicou em ordem alfabética (esp, fra, **ger**, ita, por):
  `211+190 removidos, 55 movidos, 67 re-verificados, 412 criados`.

## 5. Nacionalidades novas resolvidas

- **11 nações** ausentes do mundo pré-ger: Suriname · Sierra Leone · Indonesia · Guinea-Bissau · Gambia ·
  Comoros · Zambia · Estonia · Bulgaria · Togo · Philippines. **10 já mapeadas** em `EN_PT`+`NATIONS`;
  **SLE (Serra Leoa)** — único código faltante — adicionada ao `NATIONS` do build. `nat não resolvidos: 0`
  no gen. Spot-checks: Daka→ZAM · Karl Hein→EST · Obermair→PHI · Diks→INA ✓.

## 6. Estado pós-build

- **17 jogáveis × 18 = 306** (cap18 do jogo) · `mov 0 · out 0` · `clubSrc wf26` em100% · `nat OUT 0` ·
  Elversberg ausente ✓ · mundo: **3653 players · 467 clubs · 159 jogáveis**.
- **§8 recalibrado** `>2200 → >1900` (refs FIFA22:2269→2060 — remoções da Bundesliga); comentado datado.

## 7. Teste §19 + regressão

- **§19 criada**:17 clubes ·306=17×18 · membership×fonte (0 fora) · fixes211/55/67/412 íntegros ·
  spot-checks (Musiala, Nkunku, Džeko, Ljubičić, Daka, Hein, Obermair, Diks) · Elversberg só reportado.
- `npm test` **EXIT=0 — CLUBES 856 passaram / 0 falharam · UI 40**.

## 8. Entregas

- `tools/data/wf_ger.json` (533) · `tools/data/ger_fixes.json` · CONFIG `ger` em
  `compare_league.mjs`+`gen_league_fixes.mjs` · `build_real_data.py` (SLE) · `test-clubs.mjs` (§19, §8) ·
  `js/data/world.json`+`world.js` · este relatório.
