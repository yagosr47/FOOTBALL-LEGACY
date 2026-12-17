# Auditoria anti-alucinação — MLS (EUA) — 2026-12-15

Escopo seguindo o padrão aprovado (as 9 ligas anteriores, sem nova objeção):
**completo** — elencos da MLS = fonte worldfootball 2026/27 por inteiro (26–42 por clube, sem cap
da fonte); remover fora dos elencos atuais, mover quem está na fonte em outro clube, adicionar os atuais
ausentes com OVR do modelo do jogo. Ids existentes preservados; ids novos só para ausentes; teste **§22**.

## 1. Fonte

- **worldfootball.net** — MLS (`co73`, temporada **se112297**), squads
  `teams/te{id}/{slug}/squad` (Goalkeeper/Defence/Midfield/Forward + coaches; colunas
  `#|nome|país|nascimento`; `totalChunks=0–2` — **atenção**: a URL default `/teams/` da competição
  retorna o quadro dos playoffs (18) e não o de todos os clubes; usar `se112297`).
- Completude por clube: c1 quando termina no header `Manager`/coaches; **c2 obrigatório** para
  New England, NYCFC, Real Salt Lake, Sporting KC e Toronto (c1 cortava staff no meio);
  **3 páginas não têm header `Manager`** (NYCFC, SKC, Toronto) — completude confirmada pelo fim
  das seções (Ass. Coach / Goalkeeper Coach).
- **30 te-ids** na fonte; **27 jogáveis** no jogo (delta §2): te128167 Atlanta · te170332 Austin ·
  te18848 CF Montréal · te169348 Charlotte **(fora)** · te381 Chicago · te406 Colorado · te407
  Columbus · te443 D.C. United · te115792 Cincinnati · te614 Dallas · te1001 Houston · te159283
  Inter Miami · te131257 LAFC · te1244 LA Galaxy · te34911 Minnesota · te133925 Nashville ·
  te1353 New England · te86142 NYCFC · te1354 NY Red Bulls · te39282 Orlando · te32203
  Philadelphia · te17637 Portland · te1548 Real Salt Lake · te329588 San Diego **(fora)** ·
  te1611 San José · te17636 Seattle · te1105 Sporting KC · te183171 St. Louis **(fora)** ·
  te1918 Toronto · te18249 Vancouver.
- Amostra: **875 jogadores** nos 27 clubes (26–42 por clube) → `tools/data/wf_mls.json`
  (formato `[sec,nome,dob,país EN]`, staff excluído, age-gate 0). Consulta **2026-12-15**.

## 2. Delta fonte × jogo (regra de ouro: nada criado)

- **Fonte 30 × jogo 27** — 3 clubes da fonte **fora do jogo** (relatórios, nunca criados):
  **Charlotte FC**, **St. Louis City**, **San Diego FC**. Os 27 do jogo estão todos na fonte ✓.
- **9 divergências slug→id** resolvidas no mapa explícito `KEY2ID`: dc-united→`cl_d-c-united` ·
  inter-miami-cf→`cl_inter-miami` · los-angeles-fc→`cl_lafc` · los-angeles-galaxy→`cl_la-galaxy` ·
  new-york-city-fc→`cl_nycfc` · new-york-rb→`cl_red-bull-new-york` ·
  san-jose-earthquakes→`cl_sj-earthquakes` · atlanta-united-fc→`cl_atlanta-united` ·
  minnesota-united-fc→`cl_minnesota-united` (os outros 18 batem exatos).

## 3. Diagnóstico do mundo pré-correção (485 jogadores = 27×18−11)

- **ver 48 · mov 54 · out 383 · falta 773** (fonte 875).
- INBOUND 57 — transferências da sim para fora dos 27 (ex.: Zimmerman Nashville→Toronto,
  Josef Martínez Atlanta→Columbus) corrigidas por move.
- 3 dobs divergentes (mesmo clube): Andrew Farrell 04-03↔04-02 · Braian Ojeda null↔2000-06-27 ·
  Carlos Harvey null↔2000-02-03 — **mesma pessoa, dado antigo no mundo, mantidos como keep**.

## 4. Passe (mls_fixes.json) + 2 correções de ferramenta

- **`node tools/audit/gen_league_fixes.mjs mls`** → `removals=383 moves=57 keep=48 adds=770`,
  nat não resolvidos **0**, age-gate **0**.
- **Correção no gerador** (afeta qualquer liga futura): o Loop B criava *add* mesmo quando o Loop A
  já tinha marcado *keep* (dob divergente no mesmo clube) → **duplicatas** (Ojeda, Harvey, Farrell
  no 1º build). Fix: mesmo nome no MESMO clube com dob divergente = mesma pessoa → pular o add.
  Adds caíram 773→**770**; mundo pós-build sem duplicatas MLS ✓.
- **Correção no build**: `'saint lucia':'LCA'` adicionado ao `EN_PT` (worldfootball escreve
  "Saint Lucia"; o mapa só tinha "st. lucia") — resolve Donavan Phillip (Colorado) com nat LCA.
- **`python3 tools/build_real_data.py`** → passes multi-liga (ordem alfabética: …ita, mls, ned, …).

## 5. Pós-correção

- **486 jogadores = 27×18** ✓ — todos os 27 clubes com exatamente 18.
- **membership-fora da fonte: 0** · MOVED 0 · OUT 0 · INBOUND 0 (compare pós).
- clubSrc **wf26** em 100% dos 486; ids não-nulos; nat resolvida (0 OUT).
- Mundo: **3646 jogáveis** (3648 players · 465 clubs).
- Age-gate: menor idade do mundo **16** (nada <15; nenhum nasc2010+ sobreviveu ao cap18).

## 6. Testes (§22) e recalibração

- **`npm test` → CLUBES 926/0 + UI 40/0 + UI-final 46/0 — ZERO falhas.**
- **§22 criada** (26 asserts): 27 clubes · 486=27×18 · clubSrc wf26 · ids/nat · membership 0 fora ·
  fixes 383/57/48/770 · age-gate 0 · delta 27/27 (3 fora: Charlotte/St. Louis/San Diego) ·
  spot-checks (Messi nome-completo@Miami, Zimmerman mov Nashville→Toronto, Josef Martínez
  Atlanta→Columbus, Osorio/Sargent add@Toronto, Antony@Portland, Blake@Philly, Werner@San José,
  nat novas SYR/ROU/NZL, cortes cap18 Lewandowski/Griezmann/Casemiro, Müller fora do balance,
  <15 nenhum, sem duplicatas).
- **§8 recalibrada `>1600` → `>1200`** datada (base caiu 1649→**1267** com as 383 remoções).

## 7. Notáveis do cap18/balance (design: ≥2 GK + cobertura por linha, depois OA)

- **Cortados pela fonte grande**: Lewandowski (Chicago fonte 30), Griezmann (Orlando 30),
  Casemiro (Miami 35), Thomas Müller (Vancouver 33), Robert Turdean (Chicago, nasc 2010),
  Cavan Sullivan (Philly, nasc 2009) — todos ausentes do mundo por escolha do balance, não por erro.
- **Nações novas resolvidas** no elenco da MLS: SYR (Halbouni), ROU (Munteanu), NZL (Boxall),
  TUN, SLV, GRD, PLE, ZIM, TOG, GAB, JOR, IRQ, SLE, PER, SVN, GNB — nenhuma ficou OUT.
- **São Paulo/Grande-América**: spot-checks incluem Son/Lloris@LAFC, Reus/Puig@Galaxy,
  Messi/Casemiro(fora)/De Paul@Miami, Sargent/Osorio@Toronto, Antony@Portland, Werner@San José,
  Blake@Philly, Ferreira/Rusnák@Seattle, Osorio@Toronto.

## 8. Comandos

```bash
node tools/audit/compare_league.mjs mls      # pré e pós
node tools/audit/gen_league_fixes.mjs mls    # mls_fixes.json
python3 tools/build_real_data.py             # rebuild multi-liga
npm test                                     # §22 + §8 + demais suites
```
