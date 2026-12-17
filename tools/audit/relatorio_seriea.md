# Auditoria anti-alucinação — Serie A (Itália) — 2026-12-15/16

Escopo seguindo o padrão aprovado no Portugal (sem nova objeção): **completo** — elencos da Serie A =
fonte worldfootball 2026/27 por inteiro (28–38 por clube, sem cap da fonte); remover fora dos elencos
atuais, mover quem está no fonte em outro clube, adicionar os atuais ausentes com OVR do modelo do jogo.
Ids existentes preservados; ids novos só para ausentes; teste **§16**.

##1. Fonte

- **worldfootball.net** — Serie A (`co111`, temporada `se…` 2026/27), squads
  `teams/te{id}/{slug}/squad` (Goalkeeper/Defence/Midfield/Forward/Manager; colunas `#|nome|país|nascimento`).
- **18 te-ids** mapeados: te1052 Inter · te1094 Juventus · te43 Milan · te1794 Napoli · te138 Roma ·
  te155 Atalanta · te249 Bologna · te312 Cagliari · te626 Genoa · te1187 Lazio · te1458 Parma ·
  te1916 Torino · te1983 Udinese · te2020 Lecce · te13744 Sassuolo · te17626 Venezia · te13760 Monza ·
  te48 Fiorentina.
- Amostra: **619 jogadores** nos 18 clubes (28–38 por clube) → `tools/data/wf_seriea.json`
  (formato `[sec,nome,dob,país EN]`, staff excluído). Consulta **2026-12-15/16**.

##2. Delta fonte × jogo (regra de ouro: nada criado)

- Fonte tem **20 clubes**; o jogo tem **18 jogáveis** (`ita`).
- **Como1907 (te17583) e Frosinone (te840) não existem no jogo** (não criados, não removidos —
  nenhuma liga/clube inventado). Eles estão fora do mundo e por isso fora desta correção.
- **6 divergências de nome** fonte↔jogo resolvidas no mapa explícito `KEY2ID`:
  Atalanta BC↔Atalanta · Bologna FC 1909↔Bologna FC · FC Internazionale Milano↔Inter ·
  Juventus FC↔Juventus · SS Lazio↔Lazio Roma · US Sassuolo Calcio↔US Sassuolo.

##3. Diagnóstico do mundo pré-correção (322 jogadores = 16×18 + 2×17)

| clube | ver | mov | out | missing | mundo | | clube | ver | mov | out | missing | mundo |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| inter | 7 | 0 | 11 | 21 | 18 | | parma | 2 | 1 | 15 | 29 | 18 |
| juventus | 5 | 1 | 12 | 27 | 18 | | torino | 4 | 3 | 11 | 25 | 18 |
| ac-milan | 5 | 1 | 12 | 29 | 18 | | udinese | 1 | 1 | 16 | 21 | 18 |
| ssc-napoli | 7 | 2 | 9 | 19 | 18 | | us-lecce | 2 | 1 | 15 | 34 | 18 |
| as-roma | 5 | 5 | 7 | 25 | 17 | | us-sassuolo | 3 | 3 | 12 | 33 | 18 |
| atalanta | 4 | 3 | 10 | 30 | 17 | | venezia | 1 | 1 | 16 | 33 | 18 |
| bologna | 3 | 0 | 15 | 29 | 18 | | ac-monza | 0 | 1 | 17 | 29 | 18 |
| cagliari | 1 | 2 | 15 | 28 | 18 | | acf-fiorentina | 3 | 2 | 13 | 30 | 18 |
| genoa | 2 | 2 | 14 | 32 | 18 | | **TOTAL** | **58** | **29** | **235** | **499** | **322** |
| lazio | 3 | 0 | 15 | 25 | 18 | | | | | | | |

`out` = **235 com vínculo FIFA22/wc26/fc26 de temporadas atrás** (ex.: Giroud e Romagnoli "no Milan",
Di Gregório "no Monza", Vlahović "na Fiorentina"). `missing` = **499 atuais ausentes** do mundo.
Match nomes longos FIFA22 × curtos da fonte via **tokens+dob** (ex.: *Christian Mate Pulisic*↔*Pulišić*,
*David De Gea Quintana*↔*De Gea*); dob divergente no mesmo clube = mesma pessoa (Locatelli).

##4. Correções aplicadas (`tools/data/ita_fixes.json`, passe multi-liga pós-fallback)

- **235 remoções** — fora dos elencos atuais (vínculo antigo falso).
- **63 moves** — re-vinculados ao clube da fonte com **id/pos/OVR/attrs preservados**
  (29 intra-Serie A + 34 vindos de fora: Pavard e Stones→Inter, Kessié→Atalanta, Estupiñán e
  Chukwueze→Milan, Thuram e Kolo Muani→Juventus, Gollini e Balerdi→Roma, Miranda→Bologna,
  Mina→Cagliari, de Roon→Roma, Spence→Inter, Anguissa e Beukema→Napoli, etc.).
  Moves também **preenchem campos quebrados** da fonte (dob/nat) sem tocar em id/pos/OVR/attrs.
- **58 keeps** — confirmados no elenco atual, `clubSrc=wf26`.
- **499 adds → 498 criados** — OA do modelo posicional+idade (`modelo-wf26`, clamp 45–78) e attrs do
  modelo (nada inventado); **1 recusado pelo gate de idade**: Thomas Musella (2012-04-23, 14 anos).
- Cap **18 por clube** no assembly → **324 jogadores finais (18×18)**.
- Identidade: **121 ids `p-` preservados** (keeps/moves com OVR real: Mkhitaryan oa83, Locatelli oa82,
  Spinazzola oa83…) · **203 ids `x-` novos** só para ausentes. `valueEur` só nos existentes (121);
  203 modelo ficam com valor nulo (nada inventado).

##5. Conflitos de fonte e casos documentados

- **Dois Mohamed Kaba**: wf Portugal (2002-09-07, Mali) @Gil Vicente × wf Serie A (2001-10-27, France)
  @Lecce — dobs e nacionalidades diferentes → tratados como **pessoas distintas** (sem merge por nome);
  ambos representados em seus clubes. (O fallback por nome sem dob foi removido do gerador por isto.)
- **Rafik Belghali**: o mundo pré tinha `x2b0d62c8` (dob null, nat OUT, wc26, Hellas Verona — clube fora
  do jogo) e a fonte traz Belghali 2002-06-07, Algeria @Torino → **add novo em Torino** com os dados
  da fonte; o registro pré-existente em Verona (fora do jogo) permanece intacto.
- **Locatelli**: fonte 1998-01-09 × mundo 1998-01-08 (mesmo nome, mesmo clube) → keep; a linha da fonte
  não gera add (guarda nome+clube) — divergência de1 dia documentada.
- Linhas órfãs antes do header GK (ex.: Monza — Ferre/Lala) e staff (Manager/Ass. Coach) ignoradas.

##6. Testes e resultado

- **§16** em `tools/test-clubs.mjs`:18 clubes jogáveis ·324 =18×18 · todo `clubSrc=wf26` ·
  ids/nat resolvidos · membership por clube com regra tolerante (tokens+dob) = **0 fora** ·
  integridade235/63/58/499 · spot-checks (Mkhitaryan OVR83, Locatelli OVR82, De Gea@Fiorentina nat ESP,
  Yeboah@Venezia nat ECU, Como/Frosinone não criados).
- **§8** limiar de referência FIFA22 ajustado `>2800` → **`>2600`** (contador caiu para2719 por remoção
  legítima de vínculos stale; guarda de destruição em massa mantida).
- `npm test` **EXIT=0** — BOOT10 · main36 · UI37+46 · UI2 21 · P2P11 · LONG9 · **CLUBES801** · CLUBES-UI40.
- Mundo final: **3.679 jogadores**, **159 clubes jogáveis /9 ligas**, todas as ligas com elencos na
  faixa 14–18, `por=216` intacto (211+5+5+390 do PT preservados via claims globais).

##7. Ferramentas

- `node tools/audit/compare_league.mjs ita` — classificação (por liga via argv).
- `node tools/audit/gen_league_fixes.mjs ita` — gera `ita_fixes.json` (usa `EN_PT` do build p/ `nat`).
- `python3 tools/build_real_data.py` — passe `*_fixes.json` com `_meta.league` + claims globais
  (remoção/filtro de uma liga nunca apaga alvo de move/keep de outra).
- Fontes: squad pages `co111` (consulta 2026-12-15/16); NATIONS/EN_PT do próprio build.
