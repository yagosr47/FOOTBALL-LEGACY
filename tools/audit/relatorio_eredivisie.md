# Auditoria anti-alucinação — Eredivisie (Holanda) — 2026-12-15

Escopo seguindo o padrão aprovado (PT/Serie A/LaLiga/Ligue 1/Bundesliga, sem nova objeção): **completo** —
elencos da Eredivisie = fonte worldfootball 2026/27 por inteiro (27–39 por clube, sem cap da fonte); remover
fora dos elencos atuais, mover quem está no fonte em outro clube, adicionar os atuais ausentes com OVR do
modelo do jogo. Ids existentes preservados; ids novos só para ausentes; teste **§20**.

## 1. Fonte

- **worldfootball.net** — Eredivisie (`co37`, temporada 2026/27), squads
  `teams/te{id}/{slug}/squad` (Goalkeeper/Defence/Midfield/Forward/Manager; colunas `#|nome|país|nascimento`;
  `totalChunks=2–3`; c1 basta quando termina no header Manager/Ass. Coach — c2 só quando corta staff no meio).
- **18 te-ids** mapeados: te60 ADO Den Haag · te64 Ajax · te181 AZ · te631 Groningen · te1965 Twente ·
  te711 Utrecht · te736 Feyenoord · te828 Fortuna Sittard · te899 Go Ahead Eagles · te1347 N.E.C. ·
  te729 PEC Zwolle · te1502 PSV · te577 SBV Excelsior · te315 Cambuur · te1644 Heerenveen · te1762 Sparta ·
  te1831 Telstar · te2146 Willem II.
- Amostra: **442 jogadores** nos 14 clubes jogáveis (27–39 por clube) → `tools/data/wf_ned.json`
  (formato `[sec,nome,dob,país EN]`, staff excluído). Consulta **2026-12-15**.

## 2. Delta fonte × jogo (regra de ouro: nada criado)

- Fonte tem **18 clubes**; o jogo tem **14 jogáveis** (`ned`).
- **4 clubes da fonte não existem no jogo** (não criados, não removidos — nenhuma liga/clube inventado);
  só reportados (igual Elversberg/Le Mans/Deportivo/Racing): **ADO Den Haag (te60) · N.E.C. (te1347) ·
  SBV Excelsior (te577) · Telstar (te1831)**.
- **6 divergências de nome** fonte↔jogo resolvidas no mapa explícito `KEY2ID`: AZ Alkmaar↔cl_az ·
  FC Twente↔cl_fc-twente-65 · Feyenoord↔cl_feyenoord-rotterdam · PSV Eindhoven↔cl_psv ·
  SC Cambuur↔cl_sc-cambuur-leeuwarden · Willem II↔cl_willem-ii-tilburg (demais batem exatos).

## 3. Diagnóstico do mundo pré-correção (251 jogadores = 14×18−1)

- **ver 27 · mov 16 · out 208 · falta 396** (compare `ned`); dob divergente no mesmo clube: 3 (null
  pré-existente, mantidos).
- Elencos do jogo cheios mas com **vínculos antigos** de FIFA22/OUTRO clube: ex. Tsygankov, Bissouma,
  Adingra, Weghorst (em Ajax), Drommel (PSV), Martins Indi (AZ), Toornstra (Feyenoord).

## 4. Correções aplicadas (`tools/data/ned_fixes.json`)

- **removals 208** · **moves 22** · **keep 27** · **adds 396** · **agegate 0** · **nat não resolvidos 0**.
- Dois jogadores da fonte **excluídos por nascimento indisponível** (regra: não inventar): Senne Stempher
  (Go Ahead Eagles) e Tjalling van Keimpema (Cambuur) — registrados em `wf_ned.json._excluidos`.
- Adds com OA do modelo `clamp(45..78, base+(2 se 24–30)−(2 se <22 ou >33))`, pot+6, attrs `model_attrs`,
  `oaSrc=modelo-wf26`, valueEur nulo; cap18 por clube (SQUAD_CAP) na build.
- Passe do build aplicado via `sorted(*_fixes.json)`: `[ned] 208+110 removidos, 22 movidos, 27 re-verificados, 395 criados`.

## 5. Verificação pós-build

- **14 × 18 = 252** jogadores na Eredivisie · mov 0 · out 0 (todos na fonte do próprio clube) ·
  **clubSrc wf26 = 252/252**.
- Mundo: **3653 players · 467 clubs · 159 jogáveis** · OUT nat 5 (pré-existentes de ilhas: GUM/CPN/LBY).
- Spot-checks: Perišić@PSV (dob fonte) · Paes@Ajax nat INA · Weghorst@Twente · Dani de Wit movido
  AZ→Utrecht · Toornstra movido Feyenoord→Sparta · Kirayno Schaken (2009)@Heerenveen no age-gate ·
  Chido Obi-Martin@Willem II nat DEN · excluídos da fonte ausentes do mundo.
- Managers confirmados na fonte: Míchel (Ajax) · Echteld (AZ) · Lukkien (Groningen) · Van den Brom
  (Twente) · Otten (Utrecht) · Hulshoff (Feyenoord) · Bosz (PSV) · Buijs (Fortuna) · Oosting (Go Ahead) ·
  Pastoor (PEC) · Plat (Cambuur) · Veldman (Heerenveen) · Meijer (Sparta) · Streppel (Willem II).

## 6. Testes

- **§20** criada em `tools/test-clubs.mjs`: 14 clubes · 252=14×18 · membership×fonte (0 fora) ·
  fixes 208/22/27/396 íntegros · 2 excluídos por dob · 8 spot-checks · delta de 4 clubes fora do jogo.
- **§8 recalibrada `>1900` → `>1800`** (refs fifa22 com valueEur caíram 2060→1858 com o passe ned).
- `npm test` **EXIT=0 — CLUBES 878 passaram/0 falharam · UI 40**.

## 7. Arquivos alterados

- `tools/data/wf_ned.json` (fonte) · `tools/data/ned_fixes.json` (correções) ·
  `tools/audit/compare_league.mjs` + `gen_league_fixes.mjs` (CONFIG `ned`) ·
  `tools/test-clubs.mjs` (§20 + §8) · `js/data/world.json` + `js/data/world.js` (mundo reconstruído).

## 8. Números finais

| Métrica | Valor |
|---|---|
| Clubes auditados | 14 (jogáveis) — 4 da fonte fora do jogo só reportados |
| Jogadores na liga | **252 = 14×18** |
| Fonte lida | 442 (14 clubes) + 2 excluídos (dob indisponível) |
| removals / moves / keep / adds | 208 / 22 / 27 / 396 |
| clubSrc wf26 | 252/252 (100%) |
| npm test | EXIT=0 — CLUBES 878/0 · UI 40 |
