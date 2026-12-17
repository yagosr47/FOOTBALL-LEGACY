# Auditoria anti-alucinação — Ligue 1 (França) — 2026-12-15/17

Escopo seguindo o padrão aprovado (PT/Serie A/LaLiga, sem nova objeção): **completo** — elencos da
Ligue 1 = fonte worldfootball 2026/27 por inteiro (26–36 por clube, sem cap da fonte); remover fora dos
elencos atuais, mover quem está no fonte em outro clube, adicionar os atuais ausentes com OVR do modelo
do jogo. Ids existentes preservados; ids novos só para ausentes; teste **§18**.

## 1. Fonte

- **worldfootball.net** — Ligue 1 (`co71`, temporada 2026/27), squads
  `teams/te{id}/{slug}/squad` (Goalkeeper/Defence/Midfield/Forward/Manager; colunas `#|nome|país|nascimento`;
  `totalChunks=2–3`; c1 basta quando termina no header Manager/Ass. Coach — c2 só quando corta staff no meio).
- **18 te-ids** mapeados: te75 Auxerre · te104 Angers · te136 Monaco · te562 Troyes · te663 Lorient ·
  te1190 Havre · **te1191 Le Mans (fora do jogo)** · te1435 Lille · te1408 Nice · te1421 Marseille ·
  te1420 Lyon · te1456 Paris FC · te1457 PSG · te1540 Racing Strasbourg · te1539 RC Lens · te1806 Brest ·
  te1811 Rennes · te1925 Toulouse.
- Amostra: **520 jogadores** nos 17 clubes (26–36 por clube) → `tools/data/wf_fra.json`
  (formato `[sec,nome,dob,país EN]`, staff excluído). Consulta **2026-12-15/17**.

## 2. Delta fonte × jogo (regra de ouro: nada criado)

- Fonte tem **18 clubes**; o jogo tem **17 jogáveis** (`fra`).
- **Le Mans FC (te1191) não existe no jogo** (não criado, não removido — nenhuma liga/clube
  inventado); elenco0 no mundo — só reportado (igual Deportivo/Racing na LaLiga).
- **6 divergências de nome** fonte↔jogo resolvidas no mapa explícito `KEY2ID`: Racing Strasbourg↔RC
  Strasbourg Alsace · Stade Rennais FC 1901↔Stade Rennais · Paris Saint-Germain↔PSG · RC Lens↔Racing
  Club de Lens · AS Monaco↔AS Monaco FC · Havre AC↔Le Havre AC (demais batem exatos).

## 3. Diagnóstico do mundo pré-correção (306 jogadores = 17×18)

- **VERIFIED 27 · MOVED 26 · OUT 253 · MISSING 436 · INBOUND 59** (compare `fra`).
- `dob` divergente no mesmo clube (keep, não atualizado): Moïse Bombito, Saud Abdulhamid (null na fonte).
- Elencos de origem fifa22 desatualizados: saídas de mercado 2022–26 (Ben Yedder, Kevin Volland,
  Wissam Ben Yedder, Majecki…) — vínculo antigo falso.

## 4. Fixes (`tools/data/fra_fixes.json`)

- **removals 253** (fora dos elencos atuais) · **moves 57** (no fonte em outro clube) · **keep 27**
  (confirmados, `clubSrc` → wf26) · **adds 438** (atuais ausentes; OA modelo na build) · `_agegate 0` ·
  `_excluidos 0` — nenhum <15 e nenhuma dob incompleta na fonte.
- **Bug de match corrigido durante a Ligue 1**: `nameMatch` casava strings vazias — nomes CJK
  (菅原 由勢) normalizam para `''` e `endsWith('')` é true, o que gerou 2 moves falsos
  (row "Igor Paixão" ↔ Sugawara por dob igual). Guard `if (!a || !b) return false` adicionado em
  `compare_league.mjs` e `gen_league_fixes.mjs`; fra regenerado (moves 59→57, adds 436→438) e
  mundo reconstruído: **Igor Paixão add@Marseille** ✓ · **Sugawara permanece Cagliari/JPN** ✓.

## 5. Resultado do mundo (pós-build)

- **17×18 = 306** jogadores Ligue 1, todos `clubSrc=wf26`, nat resolvida, membership = fonte ✓.
- Nativos novos resolvidos no build: `NATIONS` +`CAF` (República Centro-Africana) e `MTN`
  (Mauritânia) — EN_PT já os tinha;67/67 nações da fonte resolvem.
- Age-gate: nenhum excluído; mínimos do mundo: Mamadou Diallo (2010-04-05) e Yanis Kharbouch
  (2010-03-20) e Arthur Bar (2010-01-25) = 16 anos ✓.
- **Cap18 documentado**: PSG fonte30 →12 cortados na build (Arthur Bar, Longoni, Mouak, Vignaud,
  David Boly, Dimitri Lucea, Marquinhos, Dro Fernández, Younes Idder, Senny Mayulu, Warren
  Zaïre-Emery, Mika Godts ficaram de fora) — padrão aceito desde a Serie A (elencos do jogo = 18).
- Teste **§18** escrita: 17 jogáveis · 306 · membership tolerante · fixes (253/57/27/438) · spots
  (Mamadou Diallo, Kharbouch, Lopes OVR82, Tuanzebe, Paixão, Sugawara/JPN, Trapp OVR82, Le Mans fora,
  idade<15=0).

## 6. Testes

- `npm test` **EXIT=0** — CLUBES **837** ✓ · BOOT10 · main36 · UI37+46 · UI2 21 · P2P11 · LONG9 ·
  CLUBES-UI40.
- **§8 recalibrada `>2200`** (base ~2269; Ligue 1 removeu ~250 refs fifa22 — datado no teste,
  margem para as próximas ligas da fila).

## 7. Fila restante

Bundesliga (268) → Eredivisie (238) → Premier League (160) → MLS (467).
