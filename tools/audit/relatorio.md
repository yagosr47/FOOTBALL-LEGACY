# Relatório de Auditoria — Nomes de Jogadores (anti-alucinação)

**FOOTBALL LEGACY · etapa 2–3 da auditoria** · gerado em 2026-12-15 · branch `arena/3905204f-football-legacy`

## 1. Resumo executivo

| Achado | Qtd |
|---|---|
| Jogadores totais no jogo (159 clubes jogáveis) | 3.688 |
| **Slots falsos FIFA22 nos 13 clubes BR** (elenco da Série A do FIFA 22 fictício) | **227** |
| Jogadores REAIS coletados na fonte para substituição (worldfootball, Squad 2026) | 699 |
| Exceção no trio wf26 (Vasco/Cruzeiro/Botafogo = 100% na fonte) | 1 inventado: `Kadir Barria` |
| Nomes FPL abreviados (verbatim da fonte oficial FPL, não inventados) | 4 (1 rename, 2 duplicados p/ remover, 1 ok) |
| **Remoções propostas** (1 inventado + 2 duplicados FPL + 2 pessoas mudaram de clube + 2 stale criados pelo pareamento) | **7** |
| Renomeações propostas (inclui 1 do FPL) | 228 (227 fixes + Gabriel Martinelli) |
| Flag sistêmico: jogáveis com `clubSrc=fifa22` (vínculo 2021/22 × temporada 2026/27) | 2.408 |
| Clubes com elenco < 14 válidos após correção | 0 |

**Causa-raiz:** `tools/data/male_players_22.csv` (base FIFA 22) contém a Série A inteira **fictícia** — 18 jogadores × 20 clubes = 360 registros com nomes sintéticos (dob majoritariamente `*-02-29`). Esses registros entraram nos 13 clubes BR jogáveis via `clubSrc=fifa22`.

## 2. Metodologia da substituição (etapa 4 — proposta)

- **Fonte:** worldfootball.net — Squad 2026 (temporada **2026/27**, mesma fonte/proveniência do `wf_bra.json` já usado pelo build), consulta em 15/12/2026. URL padrão `/teams/teXXX/{slug}/squad`; identidade do clube conferida em cada página.
- **Arquivo de dados:** `tools/data/wf_bra_13.json` (699 linhas: seção, nome, nascimento, país).
- **Regra de pareamento (por clube):** slots `clubSrc=fifa22` ordenados por **OVR desc** × reservas reais da **mesma seção (GOL/ZAG-MEI-ATA)** ordenadas por **nascimento asc** (proxy de senioridade → titularidade). Cada real usado no máximo 1×.
- **Preservado (constraint):** `id`, `pos`, `oa`, `pot`, `attrs`, `agr`, `valueEur`, `wageEur` — ratings continuam sendo **avaliação própria do jogo**, não estatística oficial.
- **Substituído:** `name`, `short`, `dob`, `nat` (fonte) e `age` recalculado (mesma fórmula do build: `2026 − ano − (1 se aniversário > 15/12)`).
- **Limitação declarada:** a fonte traz apenas a **seção** (GOL/Defesa/Medianeiro/Atacante); a posição granular (CB/LB/RB/DM/…) permanece a do slot — portanto pode haver desencaixe fino (ex.: zagueiro exibido como lateral). Nível/senioridade são compatíveis; posição exata, não garantida.
- **Aplicação:** `tools/data/roster_fixes.json` (id → {name,dob,nat}) + passe de rename no `tools/build_real_data.py` antes de gravar `world.js`/`world.json` → rebuild → suíte de testes. O loop wf26 atual não é alterado.

## 3. Tabelas de substituição (227 slots)

### CA Mineiro — 17 slots

| Pos | OVR | Idade | Nome fictício (removido) | Nome real proposto | Nascimento | País |
|---|---|---|---|---|---|---|
| GK | 73 | 34 | Frederico Peter Cabral Bardini | **Éverson** | 1990-07-22 | BRA |
| CB | 81 | 30 | Juan Everton Mestres de Mesquita | **Vitor Hugo** | 1991-05-20 | BRA |
| LB | 81 | 26 | Welington Kauê Dano Nascimento | **Léo Duarte** | 1996-07-17 | BRA |
| RB | 77 | 38 | Alessandro Baia Marques | **Lyanco** | 1997-02-01 | BRA |
| CB | 76 | 38 | Antonaldo David Machado Chagas | **Ángelo Preciado** | 1998-02-18 | ECU |
| CB | 74 | 34 | Eltildo Lucas Correia Pitta | **Renan Lodi** | 1998-04-08 | BRA |
| LB | 72 | 30 | Heitor Edvaldo Barreto Gesser | **Ruan** | 1999-06-07 | BRA |
| DM | 77 | 34 | Rodrigo Éder Vuarte Ruiz | **Dudu** | 1992-01-07 | BRA |
| AM | 76 | 38 | Simão Alvin Acunha Bardini | **Fred** | 1993-03-05 | BRA |
| DM | 76 | 30 | David Jefferson Seijalbo Vaz | **Gustavo Scarpa** | 1994-01-05 | BRA |
| DM | 73 | 30 | Nildo Enaldo Reisão Dinis | **Maycon** | 1997-07-15 | BRA |
| DM | 72 | 30 | Alam Cristian Boas Anjos | **Alan Franco** | 1998-08-21 | ECU |
| CM | 70 | 26 | Paolo Marco Leima Donatelo | **Igor Gomes** | 1999-03-17 | BRA |
| AM | 70 | 26 | Tiago Nathan Pombeira Gesser | **Kevin Castaño** | 2000-09-29 | COL |
| ST | 77 | 30 | Nuno Ailton Padrenda Mendes | **Bernard** | 1992-09-08 | BRA |
| ST | 75 | 34 | Estevão Daniel Formoso Serpa | **Mateo Cassierra** | 1997-04-13 | COL |
| ST | 72 | 30 | Evandro Sérgio Rochedo Paulino | **Tomás Cuello** | 2000-03-05 | ARG |

### CA Paranaense — 18 slots

| Pos | OVR | Idade | Nome fictício (removido) | Nome real proposto | Nascimento | País |
|---|---|---|---|---|---|---|
| GK | 76 | 34 | Fred Marcos Aníbal Dias | **Santos** | 1990-03-17 | BRA |
| GK | 75 | 34 | Alexandre Jonas Santos Fernandes | **Mycael Pontes** | 2004-03-12 | BRA |
| CB | 75 | 30 | Duirval Hélton Diniz Cabral | **Gilberto** | 1993-03-07 | BRA |
| CB | 75 | 34 | Cristian Also Laranjeiro Sá | **Gastón Benavídez** | 1995-10-23 | ARG |
| RB | 74 | 30 | Benjamin Chris Meseira Zonta | **Leo** | 1996-03-06 | BRA |
| LB | 73 | 26 | Vágner Joshua Corraldo Santoso | **Juan Aguirre** | 1996-08-29 | COL |
| LB | 73 | 30 | Jonas Welson Damasto Orsi | **Carlos Terán** | 2000-09-24 | COL |
| RB | 73 | 30 | Márcio Anderson Tramontino Sá | **Lucas Esquivel** | 2001-10-14 | ARG |
| LB | 69 | 34 | Kaio Fabiano Figueiras Guerra | **Gilberto Leite** | 2005-03-27 | BRA |
| AM | 74 | 34 | Danilo Manuel Aldair Rochela | **Luiz Gustavo** | 1987-07-23 | BRA |
| DM | 73 | 26 | Luis David Couprins Acuna | **John Mendoza** | 1992-06-27 | COL |
| AM | 72 | 26 | Sebastião Erick Couteira Baía | **Jádson** | 1993-08-30 | BRA |
| DM | 70 | 26 | Saberto Josué Botelho Rios | **Lima** | 1995-11-01 | BRA |
| AM | 70 | 30 | Heltinho Melo Chaves | **Juan Camilo Portilla** | 1998-09-12 | COL |
| AM | 69 | 34 | Sandro Nelson Maceira Nascimento | **Alejandro García** | 2001-02-28 | COL |
| AM | 68 | 34 | Melvin Luan Regalo Sousa | **Filipinho** | 2001-10-18 | BRA |
| ST | 74 | 34 | Erick Ronaldo Gameira Carvalho | **Leozinho** | 1998-12-05 | BRA |
| ST | 69 | 30 | Adão Dênis Salvador Vidigal | **Romeo Benítez** | 2002-11-14 | PAR |

### CR Flamengo — 17 slots

| Pos | OVR | Idade | Nome fictício (removido) | Nome real proposto | Nascimento | País |
|---|---|---|---|---|---|---|
| GK | 80 | 30 | Héniton Enaldo Pires Tramontino | **Agustín Rossi** | 1995-08-21 | ARG |
| GK | 74 | 34 | Enzo Wellington Marteiro Santoso | **Andrew Ventura** | 2001-07-01 | BRA |
| CB | 78 | 30 | Vincente Filho Dourado Hermes | **Alex Sandro** | 1991-01-26 | BRA |
| RB | 78 | 38 | Wellingt. Edson Sabrão Rolim | **Danilo** | 1991-07-15 | BRA |
| RB | 75 | 30 | Estevão Danilo Candeira Inácio | **Guillermo Varela** | 1993-03-24 | URU |
| CB | 74 | 30 | Estevão Danilo Baldeiro Lopes | **Léo Ortiz** | 1996-01-03 | BRA |
| CB | 74 | 34 | Gérson Adriano Damesio Figueiras | **Léo Pereira** | 1996-01-31 | BRA |
| LB | 74 | 38 | Douglas Arthur Carvalheira Peixoto | **Ayrton Lucas** | 1997-06-19 | BRA |
| LB | 72 | 34 | Guto Ramón Milazar Coimbra | **Emerson Royal** | 1999-01-14 | BRA |
| CM | 78 | 26 | Arturo Adolfo Inálcio Dutra | **Jorginho** | 1991-12-20 | ITA |
| DM | 77 | 30 | Jadson José Meireles Correia | **Erick Pulgar** | 1994-01-15 | CHI |
| DM | 75 | 38 | Daniel Clayton Fachini Lobato | **Giorgian de Arrascaeta** | 1994-06-01 | URU |
| DM | 73 | 34 | Michel David Cruceiro Muscato | **Saúl Ñíguez** | 1994-11-21 | ESP |
| ST | 81 | 34 | Marvin Oswaldo Rangel Azevedo | **Bruno Henrique** | 1990-12-30 | BRA |
| LW | 78 | 26 | Jonathan Prazeres Conradi | **Luiz Araújo** | 1996-06-02 | BRA |
| ST | 74 | 34 | Diego Hugo Ramos Calado | **Pedro** | 1997-06-20 | BRA |
| RW | 73 | 34 | Fabrício Sandro Arnoia Sepa | **Anthony Valencia** | 2003-07-21 | ECU |

### Chapecoense AF — 18 slots

| Pos | OVR | Idade | Nome fictício (removido) | Nome real proposto | Nascimento | País |
|---|---|---|---|---|---|---|
| GK | 73 | 34 | Jaime Tomás Abravanel Mestres | **Rafael Santos** | 1989-03-14 | BRA |
| GK | 72 | 38 | João Fabrício Bruinheira Salvador | **Anderson** | 1998-03-05 | BRA |
| CB | 73 | 30 | Roberto Júnior Soira Souza | **Everton** | 1995-04-10 | BRA |
| CB | 70 | 26 | Allison Alan Sireo Milazar | **Victor Caetano** | 1997-10-19 | BRA |
| LB | 69 | 34 | Jessé Jonas Ferdeira Farias | **Eduardo Doma** | 1998-08-29 | BRA |
| RB | 69 | 34 | Ataúlfo Heitor Anjos Rosan | **Da Silva** | 1999-11-16 | BRA |
| CB | 68 | 34 | Paulo Mauro Fajarda Macedo | **Heitor** | 2000-11-05 | BRA |
| LB | 67 | 26 | Narcisso Elias Mau de Faria | **Mancha** | 2001-02-13 | BRA |
| DM | 71 | 26 | Alex Alessandro Freitas Conceição | **Giovanni Augusto** | 1989-09-05 | BRA |
| AM | 71 | 30 | Clayton Fábio Fildeiras Cachoeira | **Camilo** | 1999-02-23 | BRA |
| AM | 69 | 38 | Allan Norberto Ardaújo Alves | **Bruno Matias** | 1999-02-24 | BRA |
| CM | 68 | 38 | Paulo Fred Mesqueira Serpa | **Rafael Carvalheira** | 1999-05-26 | BRA |
| DM | 68 | 38 | Óscar Santiago Sendinho Pindo | **Fernando** | 1999-09-14 | BRA |
| AM | 67 | 34 | Heitor Edvaldo Mutto Heck | **Rosivan** | 2000-03-20 | BRA |
| AM | 66 | 26 | Breno Vicente Laranjeiro Rosan | **Max** | 2001-05-12 | BRA |
| ST | 70 | 30 | Túlio Sebastião Sandoiro Baumer | **Kevin Ramírez** | 1994-04-01 | URU |
| LW | 69 | 30 | Hedson Robson Porfírio Julião | **Maurício Garcez** | 1997-03-16 | BRA |
| ST | 65 | 34 | Danilo Manuel Sacrio Dano | **Franco Rossi** | 2002-02-26 | URU |

### EC Bahia — 18 slots

| Pos | OVR | Idade | Nome fictício (removido) | Nome real proposto | Nascimento | País |
|---|---|---|---|---|---|---|
| GK | 74 | 26 | Victorino M. Magela Sá | **Léo Vieira** | 1990-09-22 | BRA |
| GK | 67 | 38 | Felipe Melvin Azevedo Lima | **Guido Herrera** | 1992-02-29 | ARG |
| CB | 75 | 26 | Julio Leonardo Dourado de Freitas | **David Duarte** | 1995-01-24 | BRA |
| LB | 74 | 34 | Adolfo Heitor Padilha Alves | **Kanu** | 1997-03-07 | BRA |
| RB | 74 | 26 | Júlio César Pires Feitosa | **Luciano Juba** | 1999-08-29 | BRA |
| CB | 70 | 30 | Heitor Edvaldo Zanon Barros | **Marco Moreno** | 2001-02-20 | ESP |
| RB | 69 | 30 | Anselmo Túlio Meirás Abrão | **Marcos Victor** | 2001-12-26 | BRA |
| LB | 69 | 34 | Frederico Tomás Mutto Heck | **Román Gómez** | 2004-07-14 | ARG |
| CB | 64 | 30 | Allison Alan Peixoto Gomes | **Pedrinho** | 2006-01-19 | BRA |
| DM | 75 | 34 | Emilio Alex Piodão Esser | **Éverton Ribeiro** | 1989-04-10 | BRA |
| DM | 73 | 26 | Marcos Alam Paneira Almeida | **Michel Araújo** | 1996-09-28 | URU |
| AM | 72 | 30 | Pietro Maurício Mendes Abranches | **Erick Luis** | 1997-11-14 | BRA |
| AM | 70 | 34 | Adeilson Daniel Gesser Esser | **Jean Lucas** | 1998-06-22 | BRA |
| AM | 67 | 26 | Dener Adão Rolim Leal | **Caio Alexandre** | 1999-02-24 | BRA |
| DM | 66 | 34 | Nazario Otávio Serpe Cachoeira | **Nicolás Acevedo** | 1999-04-14 | URU |
| ST | 72 | 30 | Santiago André da Bruma Reis | **Everaldo** | 1991-07-05 | BRA |
| LW | 71 | 26 | Macario André Louro Padilha | **Willian José** | 1991-11-23 | BRA |
| ST | 67 | 30 | Enzio Leandro Julião Morrinhos | **Ademir** | 1995-02-16 | BRA |

### Fluminense FC — 18 slots

| Pos | OVR | Idade | Nome fictício (removido) | Nome real proposto | Nascimento | País |
|---|---|---|---|---|---|---|
| GK | 75 | 30 | Kaíque Osvaldo Castro Rodrigues | **Fábio** | 1980-09-30 | BRA |
| GK | 71 | 30 | Wiliam Carlos Santoso Sampaio | **Vitor Eudes** | 1998-10-21 | BRA |
| LB | 77 | 38 | Andeson Jaime Trigo Gonçalves | **Thiago Silva** | 1984-09-22 | BRA |
| CB | 74 | 30 | Kauê Enaldo Lima Rodrigues | **Samuel Xavier** | 1990-06-06 | BRA |
| RB | 74 | 34 | Vinicius Lúcio Cardenha Caeiro | **Renê** | 1992-09-14 | BRA |
| CB | 72 | 34 | Fabiano Elton Sonta Pessoa | **Igor Rabello** | 1995-04-28 | BRA |
| LB | 71 | 26 | Wagner Mauro Orsi Vasquez | **Ignácio** | 1996-12-01 | BRA |
| CB | 68 | 30 | Kauã Ricardo Zanon Bardini | **Guilherme Arana** | 1997-04-14 | BRA |
| RB | 68 | 30 | Helio Paulo Caldeira Andrade | **Guga** | 1998-08-29 | BRA |
| AM | 80 | 26 | Laureano Thomas Santeiro Marre | **PH Ganso** | 1989-10-12 | BRA |
| DM | 79 | 30 | Everton Jorge Andrade Zanon | **Alisson** | 1993-06-25 | BRA |
| AM | 72 | 30 | Fábio Kel Melo Feijó | **Otávio** | 1994-05-04 | BRA |
| DM | 72 | 30 | Hugo Adryan Rubiães Chaves | **Luciano Acosta** | 1994-05-31 | ARG |
| AM | 71 | 34 | Carleto Adilson Costinha Caldeira | **David Terans** | 1994-08-11 | URU |
| DM | 68 | 30 | Jadson José Castrelo Rios | **Nonato** | 1998-03-03 | BRA |
| AM | 68 | 34 | Antonaldo V. Laforte Beretta | **Hércules** | 2000-10-20 | BRA |
| ST | 74 | 34 | Nicholas Júlio Aldair Leal | **Hulk** | 1986-07-25 | BRA |
| ST | 66 | 34 | Adão Douglas Morrinhos Paes | **Germán Cano** | 1988-02-02 | ARG |

### Grêmio FBPA — 16 slots

| Pos | OVR | Idade | Nome fictício (removido) | Nome real proposto | Nascimento | País |
|---|---|---|---|---|---|---|
| GK | 74 | 34 | Adriano Leandro Soares Scitto | **Wéverton** | 1987-12-13 | BRA |
| GK | 71 | 30 | Nathael Walter Silbeira Caeiro | **Gabriel Chapecó** | 2000-03-29 | BRA |
| CB | 82 | 34 | Josué Durval Chiamulera Vaz | **Marcos Rocha** | 1988-12-11 | BRA |
| RB | 75 | 34 | Jesus Fabrício Andrade Simões | **Walter Kannemann** | 1991-03-14 | ARG |
| LB | 72 | 34 | Alam Cristian Araújo Martins | **João Pedro** | 1996-11-15 | BRA |
| RB | 70 | 30 | Samuel Thomas Carvalho Melo | **Marlon** | 1997-05-20 | BRA |
| CB | 66 | 30 | Chris Antônio Farminhão Dias | **Caio Paulista** | 1998-05-11 | BRA |
| AM | 83 | 34 | Ronaldo Jailson Cabrais Petri | **Filip Krovinović** | 1995-08-29 | CRO |
| DM | 74 | 26 | Rodrigo Éder Serpa Conceição | **Danilo Barbosa** | 1996-02-28 | BRA |
| AM | 74 | 30 | José Emerson Mirazar Coelho | **Dodi** | 1996-04-17 | BRA |
| DM | 73 | 30 | Juliano Wagner Mascarinhas Concp. | **Felipe Carballo** | 1996-10-04 | URU |
| AM | 73 | 30 | Marlon Lourival Nideiro Cintra | **Mathías Villasanti** | 1997-01-24 | PAR |
| AM | 71 | 26 | Raphael William Paneira Rochedo | **José Enamorado** | 1999-01-13 | COL |
| DM | 69 | 34 | Roldão Tony Riso Cardenas | **Juan Ignacio Nardoni** | 2002-07-14 | ARG |
| ST | 72 | 34 | Matheus Jadson Vidigal Morais | **Martin Braithwaite** | 1991-06-05 | DEN |
| ST | 71 | 26 | Paulão Paulo Junqueiras Couto | **Carlos Vinícius** | 1995-03-25 | BRA |

### RB Bragantino — 18 slots

| Pos | OVR | Idade | Nome fictício (removido) | Nome real proposto | Nascimento | País |
|---|---|---|---|---|---|---|
| GK | 82 | 38 | Raphael William Anjos Rochedo | **Tiago Volpi** | 1990-12-19 | BRA |
| GK | 69 | 34 | Miguel Kaíque Acuna Mutto | **Cleiton** | 1997-08-19 | BRA |
| RB | 78 | 26 | Everton Jorge Simão Resende | **Juninho Capixaba** | 1997-07-06 | BRA |
| CB | 75 | 26 | Rafael Jorgino Cachoira Rebelo | **Ariel Sant'Anna** | 1997-09-27 | URU |
| CB | 73 | 26 | Osvaldo Murilo Lodeiro Ferreira | **Eduardo Santos** | 1997-11-28 | BRA |
| LB | 73 | 34 | Jeff Nazario Meire Costinho | **Alix Vinicius** | 1999-11-06 | BRA |
| CB | 72 | 34 | Éder Marvin Oliveira Simão | **Guzmán Rodríguez** | 2000-02-08 | URU |
| CM | 81 | 34 | Adryan Juliano Zonta Torres | **Gabriel** | 1992-07-10 | BRA |
| DM | 79 | 26 | Melvin Luan Parrela Porfírio | **Matheus Fernandes** | 1998-06-30 | BRA |
| DM | 76 | 34 | Gabriel Jairo Aníbal Rangel | **Ramires** | 2000-08-10 | BRA |
| AM | 71 | 26 | Jessé Martin Ledeiro Serra | **Lucas Barbosa** | 2001-02-22 | BRA |
| AM | 71 | 34 | Mauro Guilherme Ribeiro Rangel | **Fabinho** | 2002-04-09 | BRA |
| AM | 70 | 34 | Marlion Rômulo Rolim Nascimento | **Caetano** | 2002-05-04 | BRA |
| DM | 69 | 26 | Alan Jonathan Patrício Botelho | **Bruninho** | 2003-03-14 | BRA |
| ST | 81 | 34 | Lourival Adnan Beretta Barbosa | **Eduardo Sasha** | 1992-02-24 | BRA |
| LW | 72 | 30 | Vicemte Ernesto Tófoli Laranjeiras | **Fernando** | 1999-03-01 | BRA |
| ST | 72 | 26 | Leandro Freddy Vivenço Morais | **Isidro Pitta** | 1999-08-14 | PAR |
| ST | 71 | 34 | Thiago Claudnei Almeida Reis | **Henry Mosquera** | 2001-11-15 | COL |

### SC Corinthians Paulista — 17 slots

| Pos | OVR | Idade | Nome fictício (removido) | Nome real proposto | Nascimento | País |
|---|---|---|---|---|---|---|
| GK | 75 | 30 | Simão Alvin Donatinho Garcia | **Hugo Souza** | 1999-01-31 | BRA |
| GK | 71 | 26 | Eduardo Flávio Fonseira Meire | **Kauê** | 2004-02-08 | BRA |
| RB | 80 | 30 | Maikel Renan Catarino Fagundes | **Gabriel Paulista** | 1990-11-26 | BRA |
| CB | 74 | 34 | Fernando Elton Meireles Petri | **André Ramalho** | 1992-02-16 | BRA |
| LB | 73 | 30 | Paulson Otávio Junqueira Gonçalves | **Gustavo Henrique** | 1993-03-24 | BRA |
| CB | 71 | 38 | Marcelo Emanuel Morais Silva | **Fabrizio Angileri** | 1994-03-15 | ARG |
| CB | 67 | 30 | Adriano Davi Junqueiras Duarte | **Hugo** | 1997-08-29 | BRA |
| DM | 81 | 26 | Rosberto J. Dourado Santos | **André Carrillo** | 1991-06-14 | PER |
| CM | 73 | 26 | Nathan Walter Neves Bessa | **Jesse Lingard** | 1992-12-15 | ENG |
| DM | 72 | 30 | Timoteo Samuel Triano Branco | **Alex Santana** | 1995-05-13 | BUL |
| CM | 71 | 38 | Germano Wilson Monico Salvador | **Charles** | 1996-06-19 | BRA |
| AM | 70 | 26 | Luan Vágner Simões Eustáquio | **Raniele** | 1996-12-31 | BRA |
| CM | 67 | 34 | Silas Antonaldo Taffarel Araújo | **Allan** | 1997-03-03 | BRA |
| CM | 67 | 38 | Jadenilson Nuno Baia Paneira | **Rodrigo Garro** | 1998-01-04 | ARG |
| ST | 73 | 26 | Nuno Caio Lisareda Abravanel | **Zakaria Labyad** | 1993-03-09 | MAR |
| RW | 71 | 30 | Luis Claudinei Peixoto Álvares | **Vitinho** | 1993-10-09 | BRA |
| LW | 70 | 30 | Nuno Jorgino Moldeiro Vaz | **Pedro Raúl** | 1996-11-05 | BRA |

### SC Internacional — 18 slots

| Pos | OVR | Idade | Nome fictício (removido) | Nome real proposto | Nascimento | País |
|---|---|---|---|---|---|---|
| GK | 79 | 34 | Bernard Gabriel Prestão Chaves | **Sergio Rochet** | 1993-03-23 | URU |
| GK | 70 | 26 | Jairo Ralph Farnias Almeida | **Matheus Cunha** | 2001-05-24 | BRA |
| CB | 80 | 38 | Tony Josimar Abranjes Meneses | **Gabriel Mercado** | 1987-03-18 | ARG |
| RB | 79 | 34 | Adnan Claudiano Vidual Machado | **Guillermo Maripán** | 1994-05-06 | CHI |
| CB | 78 | 26 | A. Benjamin Chiamuloira Paes | **Juninho** | 1995-02-01 | BRA |
| LB | 78 | 26 | Gérson Adriano Gutierres Serra | **Félix Torres** | 1997-01-11 | ECU |
| LB | 73 | 30 | Enzo Diogo Merques Gomes | **Matheus Bahia** | 1999-08-11 | BRA |
| RB | 71 | 30 | Dagoberto Josué Pinho Parrela | **Brian Aguirre** | 2000-07-28 | ARG |
| CB | 70 | 34 | Elton Matheus Marques Paiva | **Alexandro Bernabei** | 2000-09-24 | ARG |
| DM | 77 | 34 | Sidney Adrián Pessoa Vidigal | **Bruno Henrique** | 1989-10-21 | BRA |
| DM | 74 | 30 | Elias Thiago Fontoira Marques | **Alan Patrick** | 1991-05-13 | BRA |
| AM | 73 | 26 | Nicolás Júlio Formido Paiva | **Niclas Eliasson** | 1995-12-07 | SWE |
| AM | 73 | 34 | Fabrio Sandro Farinha Donatelo | **Ronaldo** | 1996-10-23 | BRA |
| AM | 72 | 26 | Gustavo Rafael Lobateiro Gomes | **Paulinho** | 1997-01-08 | BRA |
| AM | 70 | 30 | Martin Victor Cordeia Damasco | **Thiago Maia** | 1997-03-23 | BRA |
| DM | 70 | 34 | Luan Vágner Sendeiro Zanon | **Calebe** | 2000-04-30 | BRA |
| ST | 72 | 34 | Hélton Luiz Celanova Vieira | **Antonio Sanabria** | 1996-03-04 | PAR |
| ST | 71 | 30 | Gustavo Rafael Outomouro Tófoli | **Vitinho** | 1999-04-01 | BRA |

### SE Palmeiras — 17 slots

| Pos | OVR | Idade | Nome fictício (removido) | Nome real proposto | Nascimento | País |
|---|---|---|---|---|---|---|
| GK | 77 | 26 | Lucas Luciano Mantela Patrício | **Marcelo Lomba** | 1986-12-18 | BRA |
| GK | 72 | 30 | Túlio Sebastião Changas Tramontino | **Bruno Bertinato** | 1998-05-31 | BRA |
| LB | 77 | 34 | Enzo Leandro Chissano Baia | **Gustavo Gómez** | 1993-05-06 | PAR |
| RB | 77 | 30 | Victor Martin Maia Padilha | **Alexander Barboza** | 1995-03-16 | ARG |
| CB | 74 | 34 | Otávio Alberto Cairinho Monteiro | **Murilo Cerqueira** | 1997-03-27 | BRA |
| LB | 74 | 30 | Oswaldo Germano Cuba Correia | **Joaquín Piquerez** | 1998-08-24 | URU |
| CB | 73 | 34 | Jorge Renato Praceira Diniz | **Bruno Fuchs** | 1999-04-01 | BRA |
| CB | 73 | 38 | Guto Ramón Costinho Ribeiro | **Khellven** | 2001-02-25 | BRA |
| LB | 71 | 26 | Antonaldo Luiz Vaz Stein | **Jefté** | 2003-12-21 | BRA |
| AM | 77 | 30 | Claudio Nuno Coíntra Calegari | **Marlon** | 1995-03-27 | BRA |
| DM | 74 | 30 | Claudiano G. Sobrino Guevara | **Lucas Evangelista** | 1995-05-06 | BRA |
| CM | 70 | 34 | Lourival Adnan Rodeiro Reis | **Andreas Pereira** | 1996-01-01 | BRA |
| ST | 78 | 38 | Fred Claudinei Tófoli Vilela | **Felipe Anderson** | 1993-04-15 | BRA |
| LW | 77 | 26 | Murilo Kauê Cadete Teixeira | **Jhon Arias** | 1997-09-21 | COL |
| RW | 75 | 30 | Elias Thiago Petri Taffarel | **Ramón Sosa** | 1999-08-31 | PAR |
| ST | 72 | 34 | Gérson Fábio Noalha Rochela | **Paulinho** | 2000-07-15 | BRA |
| RW | 72 | 34 | Dersan Jaime Dinis Abravanel | **José Manuel López** | 2000-12-06 | ARG |

### Santos FC — 17 slots

| Pos | OVR | Idade | Nome fictício (removido) | Nome real proposto | Nascimento | País |
|---|---|---|---|---|---|---|
| GK | 71 | 26 | Ailton Nuno Cardenhas Macedo | **João Paulo** | 1995-06-29 | BRA |
| CB | 77 | 38 | Danilo Manuel Vieira Espíndola | **Rodinei** | 1992-01-29 | BRA |
| LB | 75 | 30 | Joshua Eduardo Sá Madeira | **Luan Peres** | 1994-07-19 | BRA |
| RB | 73 | 30 | Thomas Nicolas Silva Rangel | **Lucas Veríssimo** | 1995-07-02 | BRA |
| CB | 72 | 26 | M. Vanderlei Paulino Kenedy | **Hayner** | 1995-10-02 | BRA |
| LB | 72 | 34 | Flávio Raphael Rebeilo Mestres | **Zé Ivaldo** | 1997-02-21 | BRA |
| RB | 70 | 30 | Daniel Clayton Branco Julião | **Gonzalo Escobar** | 1997-03-16 | ARG |
| CB | 65 | 30 | Luis Benjamin Paes Soares | **Igor Vinicius** | 1997-04-01 | BRA |
| AM | 76 | 34 | Adilson Patrick Edrada Pereira | **Willian Arão** | 1992-03-12 | BRA |
| DM | 75 | 34 | Pascoal Simão Muscato Vieira | **João Schmidt** | 1993-05-19 | BRA |
| DM | 73 | 34 | Leonardo Luis Sandelas Junior | **Thaciano** | 1995-05-12 | BRA |
| AM | 72 | 26 | Manuel Leonardo Conceição Paes | **Christian Oliva** | 1996-06-01 | URU |
| AM | 72 | 34 | Marcos Alam Bastos Domingues | **Arthur Melo** | 1996-08-12 | BRA |
| DM | 68 | 30 | Tomás Nicolas Nuninho Alfaro | **Gabriel Menino** | 2000-09-29 | BRA |
| AM | 68 | 34 | Davide Maurício Eustáquio Silva | **Hyan** | 2004-03-24 | BRA |
| ST | 79 | 26 | Luan Vágner Boas Macedo | **Éverton Cebolinha** | 1996-03-22 | BRA |
| ST | 70 | 30 | Douglas Arthur Silbeira Martins | **Gabriel Barbosa** | 1996-08-30 | BRA |

### São Paulo FC — 18 slots

| Pos | OVR | Idade | Nome fictício (removido) | Nome real proposto | Nascimento | País |
|---|---|---|---|---|---|---|
| GK | 72 | 30 | André Mikael Milazar Santoso | **Rafael Monteiro** | 1989-06-23 | BRA |
| LB | 75 | 30 | Leôncio Roger Vimieiro Madeira | **Rafael Tolói** | 1990-10-10 | ITA |
| RB | 75 | 30 | Kaíqundo Calado Dimas | **Cédric** | 1991-08-31 | POR |
| CB | 74 | 34 | Lino Francisco Essier Simão | **Robert Arboleda** | 1991-10-22 | ECU |
| RB | 74 | 34 | Maurício Wilson Borghes Caeiro | **Wendell** | 1993-07-20 | BRA |
| LB | 73 | 38 | Caio Welson Chissano Dourado | **Lucas Ramon** | 1994-03-07 | BRA |
| CB | 72 | 34 | Ailton Jonas Valpaços Salazar | **Domingos Duarte** | 1995-03-10 | POR |
| CB | 69 | 30 | Césario Marco Pesso Limberg | **Enzo Díaz** | 1995-12-07 | ARG |
| CM | 76 | 30 | Nicolás Evandro Filheiro Stein | **Victor Sá** | 1994-03-27 | BRA |
| AM | 74 | 34 | Michael Renan Dimeira Couto | **Danielzinho** | 1994-11-04 | BRA |
| CM | 73 | 34 | Lúcio Anselmo Calegario Pitta | **Cauly** | 1995-09-15 | BRA |
| LW | 78 | 34 | Alberto Marcelo Dutra Cirino | **Lucas Moura** | 1992-08-13 | BRA |
| RW | 76 | 38 | Rubem Thomas Esteiro Branco | **Luciano** | 1993-05-18 | BRA |
| LW | 74 | 34 | Ailton Diogo Coelho Barbosa | **Jonathan Calleri** | 1993-09-23 | ARG |
| ST | 73 | 30 | Dago Filipe Esteiro Cortejo | **André Silva** | 1997-06-03 | BRA |
| RW | 73 | 38 | Claudiano Igor Paes Neto | **Ferreira** | 1997-12-31 | BRA |
| RW | 72 | 30 | Igor Paolo Madinha Eustáquio | **Artur** | 1998-02-15 | BRA |
| ST | 71 | 26 | Rômulo Roberto Calsede Caiado | **Ryan Rodrigues** | 2006-11-21 | BRA |

## 4. Correções extras (fora dos 227)

### 4.1 Remoções (7)

| id | Nome | Clube atual | Motivo |
|---|---|---|---|
| `x1ac6581e` | Kadir Barria | Botafogo FR | **Inventado** no import wf26 (não existe na fonte). Botafogo não tem reserva FW não-usada na fonte (todas já alocadas) → remove-se o slot; elenco Botafogo = 17 (≥14). |
| `xc3a637cc` | Raya | Arsenal FC | **Duplicado**: o registro atual `David Raya Martin` (fc27) já está no Arsenal; este foi criado porque a FPL usa nome abreviado. |
| `x5c581443` | B.Fernandes | Manchester United | **Duplicado**: `Bruno Miguel Borges Fernandes` (fc27) já está no clube (mesma causa FPL). |
| `p246033` | Santiago Sosa | Atlanta United | **Stale**: a pessoa está no Vasco da Gama (wf26, dob igual1999-05-03). Registro FIFA22 ficou no clube antigo. |
| `p244363` | Daniel Cerântula Fuzato | AS Roma | **Stale**: `Daniel Fuzato` está no Vasco (wf26). |
| `p187598` | Rafael Tolói | Atalanta BC | **Stale** (criado pelo pareamento): fonte coloca Tolói no São Paulo 2026; registro FIFA22 ficou na Atalanta. |
| `p198640` | Zakaria Labyad | AFC Ajax | **Stale** (criado pelo pareamento): fonte coloca Labyad no Corinthians 2026; registro FIFA22 ficou na Ajax. |

Após remoções, todos os clubes afetados ficam com ≥15 jogadores (restrição ≥14 preservada). Os ids não são referenciados em stats/histórico (verificado:1 ocorrência cada, só no array de jogadores).

### 4.2 Renomeações FPL (fonte oficial, verbatim)

| id | No jogo | Ação | Motivo |
|---|---|---|---|
| `x41615e0b` | Martinelli (Arsenal) | **renomear → Gabriel Martinelli** (+nat BRA) | FPL traz só o sobrenome; Gabriel Martinelli é o jogador do Arsenal (fato público verificável). Não há outro registro dele no jogo. |
| `x97ecb679` | Thiago (Brentford) | manter | Nome verbatim da FPL; não há duplicado nem forma completa na fonte. Marcado para revisão. |

## 5. Demais achados da varredura (etapa 1 — `tools/audit/scan_report.json`)

- **Dob `*-02-29` (229):** quase todos = artefato dos falsos FIFA22 da Série A (corrigido pelos227) + poucos reais (Ferran Torres, Balenziaga — jogadores reais nascidos em ano bissexto, **não** corrigir).
- **Nomes CJK / nome único / terminação -ão:** falsos positivos do scanner (`norm()` remove não-a-z; regex de placeholder casa "Mannone"; `-ão` em Militão/Trincão/João Moutinho são reais).
- **Atributos modelo (74):** padrão de atributos em atletas reais (Pau Cubarsí, Barcola, James Rodríguez) — marcação de proveniência, não nome falso.
- **Cross-club:** único duplicado real = Santiago Sosa (tratado). `Liam Kelly` Coventry×Rangers = homônimos reais distintos. Agrupamento "原口 元気 ×15" era bug do `norm()`.
- **Vínculo sistêmico (flag, fora do escopo desta correção):** **2.408** jogadores com `clubSrc=fifa22` — nome/atributos reais de2021/22 mas clube desatualizado vs temporada2026/27. As pontes (FC27>WC26>FPL>FC26>FIFA22>wf26) só atualizaram quem acharam nas fontes atuais. Exemplos conprovados nesta auditoria: Tolói, Labyad, Sosa, Fuzato.

## 6. Verificações de sanidade — APLICADO EM 2026-12-15

- [x] Todo real usado no máximo1× por clube/seção; nenhum fix cria nome+dob duplicado ativo (2 colisões descobertas → Tolói/Labyad resolvidas com remoção do stale).
- [x] Elencos ≥14 em todos os clubes afetados (mínimo17).
- [x] Nenhum id removido é referenciado fora do array de jogadores.
- [x] `country` do clube não é alterado (constraint mecânica).
- [x] oa/pos/attrs preservados (rating = avaliação própria do jogo).

**Resultado da aplicação:** build (`[roster_fixes]228 renomeados,7 removidos`), mundo com **3.681** jogadores, **0** `clubSrc=fifa22` nos16 clubes BR, `sofifa` limpo nos renomeados (evita foto de outra pessoa), `clubSrc` fifa22→wf26 nos227. **Suíte `npm test` EXIT=0 —984 asserts** (CLUBES774, inclui nova §14 "Auditoria anti-alucinação": fonte-membership wf26, lista wc26 confirmada, integridade dos227 fixes +7 remoções, ≥14 universal).

## 7. Próximo passo

Commit/PR desta correção. Pendente opcional: flag sistêmica dos2.408 `clubSrc=fifa22` (vínculo de clube2021/22 ×2026/27) — fora do escopo desta etapa, registrado na §5.