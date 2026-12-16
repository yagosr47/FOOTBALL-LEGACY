# Auditoria anti-alucinação — Primeira Liga (Portugal) — 2026-12-15

Escopo aprovado pelo usuário: **completo** — elencos PT = fonte worldfootball 2026/27 por inteiro
(27–37 por clube, sem cap da fonte); remover fora dos elencos atuais, mover quem está no fonte em
outro clube, adicionar os atuais ausentes com OVR do modelo do jogo. Ids existentes preservados;
ids novos só para ausentes; teste §15.

##1. Fonte

- **worldfootball.net** — Primeira Liga (`co123`, temporada `se123649`, 2026/27), squads
  `teams/te{id}/{slug}/squad` (Goalkeeper/Defence/Midfield/Forward; colunas `#|nome|país|nascimento`).
- Amostra: **400 jogadores** nos 12 clubes (27–37 por clube) → `tools/data/wf_pt.json`.

## 2. Diagnóstico do mundo pré-correção (216 jogadores =18×12)

| clube (id) | te-id | wf26 | fifa22 | wc26 | OUT-mundo | missing na fonte |
|---|---|---|---|---|---|---|
| FC Porto | te686 | 2 | 15 | 1 | 0 | 34 |
| Benfica | te1731 | 1 | 16 | 1 | 0 | 30 |
| Sporting | te1776 | 0 | 18 | 0 | 0 | 37 |
| Santa Clara | te349 | 0 | 18 | 0 | 0 | 33 |
| Arouca | te25428 | 0 | 18 | 0 | 0 | 29 |
| Braga | te1773 | 0 | 18 | 0 | 0 | 31 |
| Gil Vicente | te884 | 0 | 18 | 0 | 0 | 33 |
| Famalicão | te18773 | 1 | 17 | 0 | 0 | 27 |
| Moreirense | te1317 | 0 | 18 | 0 | 0 | 34 |
| Vitória SC | te2109 | 1 | 17 | 0 | 0 | 36 |
| Marítimo | te432 | 0 | 18 | 0 | 0 | 33 |
| Estoril | te864 | 0 | 18 | 0 | 0 | 33 |
| **TOTAL** | | **5** | **206** | **5** | **0** | **390** |

`OUT-mundo` = presentes no mundo e ausentes do fonte = **0** — ou seja, o problema dominante foi
**206 com vínculo FIFA22 2021/22** (snapshot de4–5 temporadas atrás) + **390 atuais ausentes**.

### Movimentações detectadas (no fonte, em outro clube =5)

| id | nome | no mundo estava em | fonte 2026/27 |
|---|---|---|---|
| p189881 | David Carmo | Olympiacos (container) | **FC Porto** |
| p262473 | Vangelis Pavlidis | AZ (Eredivisie) | **Benfica** |
| p229188 | Elmo Karouani | Utrecht (Eredivisie) | **Benfica** |
| p264191 | Isak Lagerbielke | Sporting Braga (container wc26) | **SC Braga** |
| p243169 | Ilias Begraoui | Toulouse (Ligue1) | **Estoril** |

+ Smalling (Roma→Porto) já havia ido no wf26 anteriormente; `p264191` também existia no wf26
mas no container errado.

## 3. Correção aplicada — `tools/data/pt_fixes.json`

| ação | qtd | regra |
|---|---|---|
| `removals` | **211** | no mundo com clube PT e fora dos12 elencos atuais (vínculo FIFA22 2021/22) |
| `moves` | **5** | no fonte com dob idêntico em OUTRO clube → `clubId/clubKey` do clube da fonte |
| `keep` | **5** | confirmados no próprio clube → `clubSrc='wf26'` |
| `adds` | **390** | linha do fonte sem idêntico → id novo (`x`+md5), nome/dob/nat do fonte |

- **Nacionalidades**: código F4 (`nationCode`) a partir do país EN do fonte (275→279 mapeamentos;
  adicionados `DOM/LUX/MTQ/COG` ao `NATIONS` e normalização EN→código para nomes com acento
  ex.: *Côte d'Ivoire*). Nenhum `nat=OUT` restou no PT.
- **OVR/atributos dos novos** (avaliação própria do jogo — não estatística oficial):
  `oa = clamp(45..78, base_sec + idade)` — base GK58/DF57/MF58/FW60; +2 se24–30 anos; −2 se
  <22 ou >33; `pot = oa+6`; atributos = `model_attrs(oa, posição, seed md5(id))` (mesmo modelo da
  seção4); `oaSrc='modelo-wf26'` → rótulo da UI: *"avaliação do jogo (modelo próprio, base
  worldfootball)"*; `valueEur=null` (sem valor FIFA22 inventado).
- **Seleção para o cap18**: fonte atual primeiro, **reais antes dos modelados**, depois OVR desc
  e idade — `src`/`clubSrc='wf26'`.

## 4. Pipeline do build (`tools/build_real_data.py`, passe `[pt_fixes]`)

1. Roda **depois do fallback FIFA22** (todo mundo já com clube atribuído).
2. Aplica `removals` → `moves` → `keep`.
3. **Filtro dinâmico**: remove de qualquer clube PT quem não está na whitelist
   (`keep ∪ moves`) — pega os cortados pelo cap que o fallback reatribuiria (ex.: Sagna).
4. Cria os `adds` (id/nome/dob/nat/fonte; OVR e atributos pelo modelo).
5. Balanceamento e cap18 por cota de posição (seção5).

Saída do build: `[pt_fixes] 211+125 removidos, 5 movidos, 5 re-verificados, 390 criados`.

## 5. Resultado verificado (pós-build)

- **216 jogadores PT =18×12**, todos `clubSrc='wf26'`, **0 fora da fonte** (nome+dob ∈ elenco do
  próprio clube),0 `nat=OUT`,0 ids nulos,0 remoções presentes,5 moves no clube certo.
- Liga `por` íntegra:12 clubes jogáveis,9 ligas/159 clubes no total,3.680 jogadores.
- Spot-checks: Diogo Costa@Porto (1999-09-19, POR), Smalling@Porto, Lagerbielke@Braga,
  Pavlidis/Karouani@Benfica, Begraoui@Estoril, 守田英正 ausente (fora do elenco atual).

## 6. Testes

- **§15** em `tools/test-clubs.mjs`:12 clubes, 18×12, `clubSrc=wf26`, membership na fonte,
  211 remoções ausentes,5 moves,5 keeps,390 adds, sem nomes stale, spot-checks.
- Limiar do §8 recalibrado `>3000` → `>2800` (PT sem valueEur FIFA22 — nada inventado).
- `npm test` → **EXIT=0,997 testes** (BOOT10 · main36 · UI37+46 · UI2 21 · P2P11 · LONG9 ·
  CLUBES787 · CLUBES-UI40).

## 7. Nota de sistema (permanente)

O cap de elenco do jogo (18) é **separado** da completude da fonte: a fonte é aplicada por inteiro
e o cap seleciona por cota de posição. Dos390 atuais criados, ~206 entram nos18 por clube; os
demais permanecem fora por regra do jogo (não por dado falso). O teste §1 membership garante que
**tudo que está no mundo confere com a fonte** — a limitação é de espaço de elenco, não de
invenção.
