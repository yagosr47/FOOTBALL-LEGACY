# Auditoria anti-alucinação — LaLiga (Espanha) — 2026-12-15/17

Escopo seguindo o padrão aprovado no Portugal/Serie A (sem nova objeção): **completo** — elencos da
LaLiga = fonte worldfootball 2026/27 por inteiro (29–38 por clube, sem cap da fonte); remover fora dos
elencos atuais, mover quem está no fonte em outro clube, adicionar os atuais ausentes com OVR do modelo
do jogo. Ids existentes preservados; ids novos só para ausentes; teste **§17**.

##1. Fonte

- **worldfootball.net** — LaLiga (`co97`, temporada 2026/27), squads
  `teams/te{id}/{slug}/squad` (Goalkeeper/Defence/Midfield/Forward/Manager; colunas `#|nome|país|nascimento`;
  `totalChunks=3`, c0+c1 bastam quando c1 termina no header Manager — c2 só quando falta).
- **20 te-ids** mapeados: te597 Barcelona · te1545 Real Madrid · te162 Atlético · te156 Athletic ·
  te1550 Real Sociedad · te1543 Betis · te1681 Sevilla · te2102 Villarreal · te355 Celta · te2041 Valencia ·
  te880 Getafe · te306 Osasuna · te1535 Rayo · te327 Alavés · te560 Espanyol · te1262 Málaga ·
  te1207 Levante · te538 Elche · **te469 Deportivo La Coruña (fora do jogo)** · **te1517 Racing Santander (fora do jogo)**.
- Amostra: **604 jogadores** nos 18 clubes (29–38 por clube) → `tools/data/wf_laliga.json`
  (formato `[sec,nome,dob,país EN]`, staff excluído). Consulta **2026-12-15/17**.

##2. Delta fonte × jogo (regra de ouro: nada criado)

- Fonte tem **20 clubes**; o jogo tem **18 jogáveis** (`esp`).
- **Deportivo La Coruña (te469) e Racing Santander (te1517) não existem no jogo** (não criados, não
  removidos — nenhuma liga/clube inventado); ambos com elenco0 no mundo e listados em `dropped_clubs`.
- **8 divergências de nome** fonte↔jogo resolvidas no mapa explícito `KEY2ID`:
  Real Madrid CF↔Real Madrid · Club Atlético de Madrid↔Atlético Madrid · Real Sociedad de Fútbol↔Real
  Sociedad · Real Betis Balompié↔Real Betis · RC Celta de Vigo↔Celta de Vigo · RCD Espanyol de
  Barcelona↔RCD Espanyol · Rayo Vallecano de Madrid↔Rayo Vallecano · Deportivo Alavés↔CD Alavés.

##3. Diagnóstico do mundo pré-correção (324 jogadores = 18×18)

| clube | ver | mov | out | missing | mundo | | clube | ver | mov | out | missing | mundo |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| fc-barcelona | 6 | 0 | 12 | 27 | 18 | | valencia-cf | 1 | 1 | 16 | 32 | 18 |
| real-madrid | 11 | 0 | 7 | 19 | 18 | | getafe-cf | 1 | 1 | 16 | 33 | 18 |
| atletico-madrid | 4 | 1 | 13 | 26 | 18 | | ca-osasuna | 4 | 0 | 14 | 22 | 18 |
| athletic-club | 4 | 1 | 13 | 28 | 18 | | rayo-vallecano | 4 | 2 | 12 | 25 | 18 |
| real-sociedad | 5 | 3 | 10 | 28 | 18 | | deportivo-alaves | 1 | 2 | 15 | 29 | 18 |
| real-betis | 3 | 1 | 14 | 30 | 18 | | rcd-espanyol | 2 | 4 | 12 | 26 | 18 |
| sevilla-fc | 1 | 2 | 15 | 33 | 18 | | malaga-cf | 1 | 0 | 17 | 30 | 18 |
| villarreal-cf | 4 | 1 | 13 | 25 | 18 | | levante-ud | 1 | 2 | 15 | 30 | 18 |
| celta-de-vigo | 1 | 2 | 15 | 30 | 18 | | elche-cf | 0 | 3 | 15 | 31 | 18 |
| | | | | | | | **TOTAL** | **54** | **26** | **244** | **504** | **324** |

`out` = **244 com vínculo FIFA22/wc26 de temporadas atrás** (ex.: Lewandowski/Koundé "no Barcelona"
segundo a fonte antiga, Oyarzabal "no Manchester United", Antony "no Ajax"). `missing` = **504 atuais
ausentes** do mundo. Match nomes longos FIFA22 × curtos da fonte via **tokens+dob**. Reconciliação da
fonte (604) = 54 keep + 48 moves (26 intra + 22 vindos de fora da liga) + 504 adds − 2 matches ambíguos
(dob null no mundo pré: Pau Cubarsí e Ander Barrenetxea).

##4. Correções aplicadas (`tools/data/esp_fixes.json`, passe multi-liga pós-fallback)

- **244 remoções** — fora dos elencos atuais (vínculo antigo falso).
- **48 moves** — re-vinculados ao clube da fonte com **id/pos/OVR/attrs preservados**
  (26 intra-LaLiga + 22 vindos de fora: Livaković e Christensen e Gabriel Jesus→Barcelona, Konaté,
  Cucurella e Bernardo Silva→Real Madrid, Le Normand e Cristian Romero→Atlético, Oyarzabal, Soler e
  Herrera→Real Sociedad, Antony, Firpo e Llorente→Betis, Agoumé, Fofana, Sangante e Rubén Vargas→Sevilla,
  Gulácsi e Nathan Saliba→Villarreal, Altay Bayındır→Celta, etc.).
- **54 keeps** — confirmados no elenco atual, `clubSrc=wf26` (Unai Simón oa85, Laporte oa86, Yamal…).
- **504 adds → 222 criados** — OA do modelo posicional+idade (`modelo-wf26`, clamp 45–78) e attrs do
  modelo (nada inventado); **1 recusado pelo gate de idade**: Gonzalo Segura (2013-04-14, 13 anos);
  **281 cortados pelo cap 18 por clube** (invariantes > presença: Isco, Gavi, Balde, Szczęsny, Endrick…
  ficaram de fora do mundo final por não haver vaga — cada clube fecha com exatamente 18).
- Cap **18 por clube** no assembly → **324 jogadores finais (18×18)**, todos `clubSrc=wf26`.
- Identidade: **102 ids `p-` preservados** (keeps/moves com OVR real: Lemar oa83, Lejeune oa77,
  Bernardo Silva oa86, Gabriel Jesus oa83…) · **222 ids `x-` novos** só para ausentes. `valueEur` só nos
  existentes; os222 modelo ficam com valor nulo (nada inventado).

##5. Conflitos de fonte, dados indisponíveis e casos documentados

- **Dob incompleta na fonte → excluído (informação não disponível)** —4 casos, todos conferidos também
  na página da pessoa do worldfootball, sem data completa: **Mady** (Getafe, só o ano "2007"),
  **Jan Peries** (Espanyol, só "2007"), **Ibón Martínez** (Alavés, vazio), **Mínguez** (Elche, vazio).
  Nenhum mês/dia inventado; registrados em `wf_laliga.json._excluidos`; Getafe fecha com 38 e Elche 33.
- **Nações novas no NATIONS/EN_PT do build**: `GLP` Guadeloupe (Thomas Lemar@Elche) e `GAM` Gâmbia
  (Ebrahima Drammeh@Getafe) adicionadas — as65 nações da fonte resolvem (verificação automática).
- **Bug pré-existente de nat=OUT corrigido**: o mundo tinha **118 jogadores com `nat=OUT`** por códigos
  alternativos das fontes fc27/wc26 (`URY/NLD/PRT/DEU/CHE` e `DZA/HTI/PRY/ZAF`) que não batem com o
  NATIONS (`URU/NED/POR/GER/SUI/ALG/HAI/PRY→PAR/RSA`). Alias **`ALT3`** aplicado nos três pontos de
  resolução do build → **OUT caiu para 58** e Valverde (keep do Real Madrid) passou a `URU`. Nenhuma
  nacionalidade inventada — apenas código alternativo mapeado para o código correto já conhecido.
- **dob null pré-existente mantida**: Pau Cubarsí e Ander Barrenetxea (mundo pré sem data) seguem com
  dob null mesmo com a fonte trazendo a data — keep preserva o registro; documentado, sem efeito nas
  contagens (membership aceita nome exato no mesmo clube).
- **Deportivo La Coruña e Racing Santander** (fonte, fora do jogo): elencos não criados; clubes
  permanecem com 0 jogadores e fora dos jogáveis.
- Linhas órfãs antes do header GK e staff (Manager/Ass. Coach/Goalkeeper Coach) ignoradas.

##6. Testes e resultado

- **§17** em `tools/test-clubs.mjs`:18 clubes jogáveis ·324 =18×18 · todo `clubSrc=wf26` ·
  ids/nat resolvidos · membership por clube com regra tolerante (tokens+dob) = **0 fora** ·
  integridade244/48/54/504 · spot-checks (Lemar nat GLP, Lejeune OVR77, Unai Simón OVR85,
  Raphinha@Barcelona wf26, Borja Mayoral@Getafe dob da fonte, Deportivo/Racing não criados,
  exclusões por dob indisponível ausentes, Segura fora por age-gate).
- **§8** limiar de referência FIFA22 ajustado `>2600` → **`>2400`** (contador caiu para 2495 por
  remoção legítima de vínculos stale da LaLiga; guarda de destruição em massa mantida).
- `npm test` **EXIT=0** — BOOT10 · main36 · UI37+46 · UI2 21 · P2P11 · LONG9 · **CLUBES818** · CLUBES-UI40.
- Mundo final: **3.677 jogadores**, **159 clubes jogáveis / 9 ligas**, todas as ligas com elencos na
  faixa 14–18, `por=216` e `ita=324` intactos (claims globais preservados).

##7. Ferramentas

- `node tools/audit/compare_league.mjs esp` — classificação (por liga via argv; CONFIG `esp` adicionado).
- `node tools/audit/gen_league_fixes.mjs esp` — gera `esp_fixes.json` (usa `EN_PT` do build p/ `nat`).
- `python3 tools/build_real_data.py` — passe `*_fixes.json` com `_meta.league` + claims globais;
  alias `ALT3` + `GLP`/`GAM` no NATIONS/EN_PT.
- Fontes: squad pages `co97` (consulta 2026-12-15/17); páginas de pessoa p/ dobs incompletas.
