// tools/apply_club_staff.mjs — aplica presidente (ou cargo equivalente) e técnico
// atual dos159 clubes jogáveis em tools/data/club_facts.json. Fonte: curadoria do
// projeto (lista fornecida pelo usuário em15/12/2026), _meta.sources.people.
// Notas de transição/interino ficam no próprio texto (nada é inventado).
//   node tools/apply_club_staff.mjs
import { readFileSync, writeFileSync } from 'fs';
import { WORLD_DATA } from '../js/data/world.js';

// clube → [presidente (string completa, com qualificadores), técnico atual]
const S = {
  // --- Premier League ---
  'AFC Bournemouth': ['Bill Foley (Chairman / Proprietário via Black Knight Football Club)', 'Marco Rose'],
  'Arsenal FC': ['Stan Kroenke e Josh Kroenke (Co-Chairmen)', 'Mikel Arteta'],
  'Aston Villa FC': ['Nassef Sawiris e Wes Edens (Co-Chairmen / V Sports)', 'Unai Emery'],
  'Brentford FC': ['Cliff Crown (Chairman) / Matthew Benham (Proprietário majoritário)', 'Keith Andrews'],
  'Brighton & Hove Albion FC': ['Tony Bloom (Chairman / Proprietário)', 'Fabian Hürzeler'],
  'Chelsea FC': ['Sem chairman isolado após a saída de Todd Boehly em setembro de 2026; comando liderado pela Clearlake Capital (Behdad Eghbali e José E. Feliciano)', 'Xabi Alonso'],
  'Coventry City FC': ['Doug King (Chairman / Proprietário)', 'Frank Lampard'],
  'Crystal Palace FC': ['Steve Parish (Chairman)', 'Thomas Frank (assumiu em novembro de 2026 no lugar de Pierre Sage)'],
  'Everton FC': ['Dan Friedkin (Chairman) e Marc Watts (Executive Chairman)', 'David Moyes'],
  'Fulham FC': ['Shahid Khan (Chairman / Proprietário)', 'Álvaro Arbeloa'],
  'Hull City AFC': ['Acun Ilıcalı (Chairman / Proprietário)', 'Sergej Jakirović'],
  'Ipswich Town FC': ['Mark Ashton (Chairman / CEO)', "Gary O'Neil"],
  'Leeds United FC': ['Paraag Marathe (Chairman)', 'Daniel Farke'],
  'Liverpool FC': ['Tom Werner (Chairman) / John W. Henry (Proprietário principal — Fenway Sports Group)', 'Andoni Iraola'],
  'Manchester City FC': ['Khaldoon Al Mubarak (Chairman)', 'Enzo Maresca'],
  'Manchester United FC': ['Joel Glazer e Avram Glazer (Executive Co-Chairmen) / Sir Jim Ratcliffe (coproprietário que lidera a operação de futebol)', 'Mauricio Pochettino (assumiu em novembro de 2026 no lugar de Michael Carrick)'],
  'Newcastle United FC': ['Yasir Al-Rumayyan (Chairman)', 'Matthias Jaissle'],
  'Nottingham Forest FC': ['Nicholas Randall (Chairman) / Evangelos Marinakis (Proprietário)', 'Oliver Glasner'],
  'Sunderland AFC': ['Kyril Louis-Dreyfus (Chairman / Proprietário majoritário)', 'Régis Le Bris'],
  'Tottenham Hotspur FC': ['Peter Charrington (Non-Executive Chairman; sucedeu Daniel Levy)', 'Roberto De Zerbi'],
  // --- LaLiga ---
  'Athletic Club': ['Jon Uriarte', 'Edin Terzić'],
  'CA Osasuna': ['Luis Sabalza', 'Luis Miguel Ramis'],
  'Club Atlético de Madrid': ['Enrique Cerezo', 'Diego Simeone'],
  'Deportivo Alavés': ['Alfonso Fernández de Trocóniz', 'Quique Sánchez Flores'],
  'Elche CF': ['Joaquín Buitrago Marhuenda', 'Martín Anselmi'],
  'FC Barcelona': ['Joan Laporta', 'Hansi Flick'],
  'Getafe CF': ['Ángel Torres Sánchez', 'José Bordalás'],
  'Levante UD': ['Pablo Sánchez', 'Luís Castro'],
  'Málaga CF': ['José María Muñoz (administrador judicial; proprietário majoritário Abdullah Al Thani)', 'Paco López (anunciado em 15/12/2026 no lugar de Juanfran Funes)'],
  'RC Celta de Vigo': ['Marián Mouriño', 'Claudio Giráldez'],
  'RCD Espanyol de Barcelona': ['Alan Pace', 'Eder Sarabia (assumiu em outubro de 2026 após a saída de Manolo González)'],
  'Rayo Vallecano de Madrid': ['Raúl Martín Presa', 'Beñat San José'],
  'Real Betis Balompié': ['Ángel Haro García', 'Manuel Pellegrini'],
  'Real Madrid CF': ['Florentino Pérez', 'José Mourinho'],
  'Real Sociedad de Fútbol': ['Jokin Aperribay', 'Pellegrino Matarazzo'],
  'Sevilla FC': ['José María del Nido Carrasco', 'Luis García Plaza'],
  'Valencia CF': ['Kiat Lim', 'Javier Aguirre (assumiu em setembro/outubro de 2026 no lugar de Carlos Corberán)'],
  'Villarreal CF': ['Fernando Roig', 'Iñigo Pérez'],
  // --- Serie A ---
  'AC Milan': ['Paolo Scaroni', 'Ruben Amorim'],
  'AC Monza': ['Lauren Crampsie', 'Ivan Jurić'],
  'ACF Fiorentina': ['Giuseppe Commisso', 'Paolo Vanoli'],
  'AS Roma': ['Dan Friedkin', 'Gian Piero Gasperini'],
  'Atalanta BC': ['Antonio Percassi', 'Maurizio Sarri'],
  'Bologna FC 1909': ['Joey Saputo', 'Raffaele Palladino'],
  'Cagliari Calcio': ['Tommaso Giulini', 'Fabio Pisacane'],
  'FC Internazionale Milano': ['Giuseppe Marotta', 'Cristian Chivu'],
  'Genoa CFC': ['Dan Șucu', 'Daniele De Rossi'],
  'Juventus FC': ['Gianluca Ferrero', 'Luciano Spalletti'],
  'Parma Calcio 1913': ['Kyle Krause', 'Alberto Gilardino'],
  'SS Lazio': ['Claudio Lotito', 'Gennaro Gattuso'],
  'SSC Napoli': ['Aurelio De Laurentiis', 'Massimiliano Allegri'],
  'Torino FC': ['Urbano Cairo', 'Ignazio Abate'],
  'US Lecce': ['Saverio Sticchi Damiani', 'Eusebio Di Francesco'],
  'US Sassuolo Calcio': ['Carlo Rossi', "Roberto D'Aversa"],
  'Udinese Calcio': ['Franco Soldati', 'Paolo Zanetti'],
  'Venezia FC': ['Francesca Bodie', 'Davide Nicola'],
  // --- Bundesliga ---
  '1. FC Köln': ['Jörn Stobbe', 'René Wagner'],
  '1. FC Union Berlin': ['Dirk Zingler', 'Jess Thorup (assumiu no fim de novembro de 2026 no lugar de Mauro Lustrinelli)'],
  '1. FSV Mainz 05': ['Stefan Hofmann', 'Urs Fischer'],
  'Bayer 04 Leverkusen': ['Fernando Carro (Presidente / CEO)', 'Carles Martínez Novell'],
  'Borussia Dortmund': ['Hans-Joachim Watzke (CEO: Carsten Cramer)', 'Niko Kovač'],
  'Borussia Mönchengladbach': ['Rainer Bonhof (anunciou saída prevista da presidência para a reformulação de 2027)', 'Alexander Blessin'],
  'Eintracht Frankfurt': ['Mathias Beck (CEO: Axel Hellmann)', 'Adi Hütter'],
  'FC Augsburg': ['Markus Krapf', 'Manuel Baum'],
  'FC Bayern München': ['Herbert Hainer (CEO: Jan-Christian Dreesen)', 'Vincent Kompany'],
  'FC Schalke 04': ['Axel Hefer (Presidente do Conselho / Chairman; CEO: Matthias Tillmann)', 'Miron Muslic'],
  'Hamburger SV': ['Henrik Köncke', 'Merlin Polzin'],
  'RB Leipzig': ['Tatjana Haenni (Presidente / CEO)', 'Martín Demichelis'],
  'SC Freiburg': ['Eberhard Fugmann', 'Julian Schuster'],
  'SC Paderborn 07': ['Thomas Sagel', 'Ralf Kettemann'],
  'SV Werder Bremen': ['Philipp Mehrtens', 'Daniel Thioune'],
  'TSG 1899 Hoffenheim': ['Jörg Albrecht (Proprietário majoritário: Dietmar Hopp)', 'Christian Ilzer'],
  'VfB Stuttgart': ['Dietmar Allgaier (CEO: Alexander Wehrle)', 'Sebastian Hoeneß'],
  // --- Ligue 1 ---
  'AJ Auxerre': ['Baptiste Malherbe (Proprietário: James Zhou)', 'Will Still'],
  'AS Monaco FC': ['Dmitri Rybolovlev', 'Filipe Luís'],
  'Angers SCO': ['Jérôme Negroni (Presidente do Diretório; Saïd Chabane é o Presidente do Conselho de Vigilância / Proprietário)', 'Stéphane Gilli'],
  'ES Troyes AC': ['Edwin Pindi (Presidente executivo; propriedade do City Football Group)', 'Stéphane Dumont'],
  'FC Lorient': ['Loïc Féry', 'Alexandre Dujeux'],
  'Le Havre AC': ['Jean-Michel Roussier (Proprietário: Blue Crow Sports Group)', 'Valérien Ismaël (assumiu em novembro de 2026 no lugar de Didier Digard)'],
  'Lille OSC': ['Olivier Létang', 'Davide Ancelotti'],
  'OGC Nice': ['Maurice Cohen (Proprietário: INEOS)', 'Olivier Pantaloni'],
  'Olympique Lyonnais': ['Michele Kang', 'Carlos Vicens'],
  'Olympique de Marseille': ['Stéphane Richard (Proprietário: Frank McCourt)', 'Bruno Genesio'],
  'Paris FC': ['Antoine Arnault (assumiu em novembro de 2026 sucedendo Pierre Ferracci)', 'Liam Rosenior'],
  'Paris Saint-Germain FC': ['Nasser al-Khelaïfi', 'Luis Enrique'],
  'RC Strasbourg Alsace': ['Marc Keller (Proprietário: BlueCo)', 'Vitor Matos (assumiu em novembro de 2026 no lugar de Hugo Oliveira)'],
  'Racing Club de Lens': ['Joseph Oughourlian (Diretor-Geral: Benjamin Parrot)', 'Didier Digard (assumiu em novembro de 2026)'],
  'Stade Brestois 29': ['Denis Le Saint', 'Julien Lachuer'],
  'Stade Rennais FC 1901': ['Olivier Cloarec (nomeado Presidente Delegado em 14/12/2026 para suceder Arnaud Pouille; Nicolas de Tavernost responde interinamente como PDG durante a transição)', 'Walid Regragui (oficializado em 14/12/2026 no lugar de Franck Haise)'],
  'Toulouse FC': ['Richard Declaude (nomeado em 14/12/2026 para suceder Olivier Cloarec)', 'Jens Berthel Askou'],
  // --- Primeira Liga ---
  'CD Santa Clara': ['Klauss Câmara (Presidente da SAD; Ricardo Pacheco preside ao Clube)', 'Petit'],
  'CS Marítimo': ['Carlos André Gomes', 'João Pereira (assumiu em dezembro de 2026 no lugar de Mitchell van der Gaag)'],
  'FC Arouca': ['Carlos Pinho', 'Vítor Severino (assumiu em outubro de 2026 no lugar de Vasco Seabra)'],
  'FC Famalicão': ['Miguel Ribeiro (Presidente da SAD)', 'Ricardo Silva (efetivado em novembro de 2026 após a saída de Hugo Oliveira)'],
  'FC Porto': ['André Villas-Boas', 'Francesco Farioli'],
  'GD Estoril Praia': ['Maria Begoña Santiago Ramos (SAD; Rui Costa preside ao Clube)', 'João Gião (assumiu em novembro de 2026 após o interino Sérgio Raimundo e Vasco Matos)'],
  'Gil Vicente FC': ['Rui Silva', 'Luís Pinto'],
  'Moreirense FC': ['Vítor Magalhães', 'Vasco Botelho da Costa'],
  'Sport Lisboa e Benfica': ['Rui Costa', 'Marco Silva'],
  'Sporting Clube de Braga': ['António Salvador', 'Franclim Carvalho (assumiu em outubro de 2026 no lugar de Carlos Vicens)'],
  'Sporting Clube de Portugal': ['Frederico Varandas', 'Paulo Fonseca (assumiu em novembro de 2026 no lugar de Rui Borges)'],
  'Vitória Guimarães': ['António Miguel Cardoso', 'Álvaro Pacheco (regressou em dezembro de 2026 no lugar de Tiago Margarido)'],
  // --- Eredivisie (últimos registros confirmados — ver _meta.sources.people) ---
  'AFC Ajax': ['Ernst Boekhorst (Presidente da Associação) / Menno Geelen (Algemeen Directeur)', 'Francesco Farioli (último registro confirmado até o fim de 2024/25; cargo sujeito a atualização na temporada 2026/27)'],
  'AZ': ['René Neelissen (Presidente do Conselho) / Merijn Zeeman (Algemeen Directeur)', 'Maarten Martens (último registro confirmado; sujeito a atualização em 2026/27)'],
  'FC Groningen': ['Frank van Mosselveld (Algemeen Directeur)', 'Dick Lukkien (último registro confirmado; sujeito a atualização em 2026/27)'],
  "FC Twente '65": ['Dominique Scholten (Algemeen Directeur)', 'Joseph Oosting (último registro confirmado; sujeito a atualização em 2026/27)'],
  'FC Utrecht': ['Thijs van Es (Algemeen Directeur) / Frans van Seumeren (Proprietário)', 'Ron Jans (último registro confirmado; sujeito a atualização em 2026/27)'],
  'Feyenoord Rotterdam': ['Toon van Bodegom (Presidente do Conselho) / Dennis te Kloese (Algemeen Directeur)', 'Robin van Persie (último registro confirmado; sujeito a atualização em 2026/27)'],
  'Fortuna Sittard': ['Işıtan Gün (Presidente / Proprietário) / Martijn Merks (Algemeen Directeur)', 'Danny Buijs (último registro confirmado; sujeito a atualização em 2026/27)'],
  'Go Ahead Eagles': ['Jan Willem van Dop (Algemeen Directeur)', 'Paul Simonis (último registro confirmado; sujeito a atualização em 2026/27)'],
  'PEC Zwolle': ['Xander Czaikowski (Algemeen Directeur)', 'Johnny Jansen (último registro confirmado até 2024/25; sujeito a atualização em 2026/27)'],
  'PSV': ['Robert van der Wallen (Presidente do Conselho) / Marcel Brands (Algemeen Directeur)', 'Peter Bosz (último registro confirmado; sujeito a atualização em 2026/27)'],
  'SC Cambuur-Leeuwarden': ['Ard de Graaf (Algemeen Directeur)', 'Henk de Jong (último registro confirmado; sujeito a atualização em 2026/27)'],
  'SC Heerenveen': ['Ferry de Haan (Algemeen Directeur)', 'Robin Veldman (último registro confirmado; sujeito a atualização em 2026/27)'],
  'Sparta Rotterdam': ['Leo Ruijs (Presidente) / Manfred Laros (Algemeen Directeur)', 'Maurice Steijn (último registro confirmado; sujeito a atualização em 2026/27)'],
  'Willem II Tilburg': ['Merijn Goris (Algemeen Directeur)', 'Peter Maes (último registro confirmado; sujeito a atualização em 2026/27)'],
  // --- Brasileirão ---
  'Botafogo FR': ['João Paulo Magalhães Lins (Associação; SAF em transição com a GDA Luma após saída de John Textor)', 'Tite'],
  'CA Mineiro': ['Sérgio Coelho', 'Eduardo Domínguez'],
  'CA Paranaense': ['Mario Celso Petraglia', 'Odair Hellmann'],
  'CR Flamengo': ['Luiz Eduardo Baptista (Bap)', 'Joaquín Papa (anunciado em 14/12/2026 para substituir Leonardo Jardim)'],
  'CR Vasco da Gama': ['Pedrinho', 'Pedro Emanuel'],
  'Chapecoense AF': ['Alex Passos', 'Rafael Lacerda'],
  'Cruzeiro EC': ['Pedro Lourenço (SAF)', 'Artur Jorge'],
  'EC Bahia': ['Emerson Ferretti (Associação até o fim de 2026; Paulo Tavares eleito em 12/12/2026 para 2027–2029)', 'Rogério Ceni (confirmado para 2027)'],
  'Fluminense FC': ['Mattheus Montenegro (mandato 2026–2028)', 'Marcão / Luis Zubeldía (atuaram no Brasileirão 2026; comando para 2027 em definição)'],
  'Grêmio FBPA': ['Odorico Roman', 'Renato Gaúcho'],
  'RB Bragantino': ['gestão corporativa Red Bull (sem presidente associativo)', 'Vagner Mancini (contrato encerrou ao fim de 2026, em negociação para renovar)'],
  'SC Corinthians Paulista': ['Armando Mendonça (interino durante licença de Osmar Stabile; posse do eleito Sérgio Janikian suspensa pela Justiça em 10/12/2026)', 'Fernando Diniz'],
  'SC Internacional': ['Alessandro Barcellos (até 31/12/2026; Roberto Melo eleito em 12/12/2026 para assumir em 01/01/2027)', 'Jair Ventura (anunciado em 15/12/2026)'],
  'SE Palmeiras': ['Leila Pereira', 'Abel Ferreira'],
  'Santos FC': ['Marcelo Teixeira', 'Cuca (renovado até o fim de 2027)'],
  'São Paulo FC': ['Harry Massis Júnior (interino após impeachment de Julio Casares; Marcelo Portugal Gouvêa eleito em 10/12/2026 para assumir em janeiro de 2027)', 'Roger Machado (comandou no Brasileirão 2026; nova diretoria definindo 2027)'],
  // --- Major League Soccer ---
  'Atlanta United': ['Arthur Blank (Proprietário principal e Chairman)', 'Gerardo "Tata" Martino'],
  'Austin FC': ['Anthony Precourt (Chairman e Proprietário majoritário)', 'Jim Curtin (assumiu em 01/12/2026 no lugar do interino Davy Arnaud)'],
  'CF Montréal': ['Joey Saputo (Chairman / Proprietário; clube em processo de venda aberto em novembro de 2026) e Gabriel Gervais (Presidente e CEO)', 'Juan Guerra (apresentado em 10/12/2026 no lugar do interino Philippe Eullaffroy)'],
  'Chicago Fire': ['Joe Mansueto (Proprietário e Chairman)', 'Gregg Berhalter'],
  'Columbus Crew': ['Dee e Jimmy Haslam (Haslam Sports Group) / Dr. Pete Edwards (Investor-Operator)', 'Laurent Courtois (interino desde maio de 2026 após a saída de Henrik Rydström)'],
  'Colorado Rapids': ['Pádraig Smith (Presidente) / E. Stanley Kroenke (Proprietário e Chairman)', 'Matt Wells'],
  'D.C. United': ['Jason Levien (Co-Chairman e CEO) e Stephen Kaplan (Co-Chairman)', 'Óscar Pareja (anunciado em 14/11/2026 para assumir a partir da temporada 2027, sucedendo René Weiler)'],
  'FC Cincinnati': ['Carl H. Lindner III (Proprietário controlador)', 'Pat Noonan'],
  'FC Dallas': ['Dan Hunt (Presidente) / Clark Hunt (Chairman e CEO)', 'Eric Quill'],
  'Houston Dynamo': ['Ted Segal (Proprietário majoritário e Chairman)', 'Ben Olsen'],
  'Inter Miami': ['Jorge Mas (Managing Owner), David Beckham e Jose Mas (Co-Owners)', 'Kily González'],
  'LA Galaxy': ['Philip F. Anschutz (Proprietário — Anschutz Entertainment Group)', 'Greg Vanney'],
  'LAFC': ['Bennett Rosenthal (Lead Managing Owner), Brandon Beck (Co-Managing Owner) e Peter Guber (Executive Chairman)', 'Wilfried Nancy (apresentado em 09/12/2026 para iniciar na temporada 2027, sucedendo o interino Xavi Tamarit)'],
  'Minnesota United': ['Dr. Bill McGuire (Managing Partner / Proprietário majoritário)', 'Cameron Knowles'],
  'Nashville SC': ['John Ingram (Principal Owner)', 'B. J. Callaghan'],
  'New England Revolution': ['Brian Bilello (Presidente) / Robert K. Kraft e Jonathan A. Kraft (Investor-Operators)', 'Marko Mitrović'],
  'NYCFC': ['City Football Group (80%, com Yankee Global Enterprises e Marcelo Claure como sócios minoritários)', 'Pascal Jansen'],
  'Orlando City': ['Mark Wilf (Chairman e Proprietário majoritário) / Jarrod Dillon (Presidente de Operações de Negócios)', 'Cargo vago após a saída do interino Martín Perelman em 23/11/2026 (há acordo verbal noticiado em dezembro de 2026 com o brasileiro André Jardine, ainda pendente de oficialização)'],
  'Philadelphia Union': ['Jay Sugarman (Chairman e Proprietário principal)', 'Ryan Richter (efetivado em 09/12/2026 após atuar como interino)'],
  'Portland Timbers': ['Merritt Paulson (Proprietário)', 'Martí Cifuentes'],
  'Real Salt Lake': ['Steve Miller (Chairman e Governor — Miller Sports + Entertainment) e David Blitzer (Sócio e Alternate Governor)', 'Pablo Mastroeni'],
  'Red Bull New York': ['Red Bull GmbH (Proprietária)', 'Michael Bradley'],
  'SJ Earthquakes': ['John J. Fisher (em processo de transferência de controle para Heath Freeman, aprovado pela MLS em novembro de 2026)', 'Bruce Arena'],
  'Seattle Sounders': ['Adrian Hanauer (Proprietário majoritário)', 'Brian Schmetzer'],
  'Sporting Kansas City': ['Sporting Club / Peter Mallouk (acionista majoritário a partir de 2026)', 'Raphaël Wicky'],
  'Toronto FC': ['Maple Leaf Sports & Entertainment (MLSE, controlada pela Rogers; presidência do clube vaga em 2026)', 'Robin Fraser'],
  'Vancouver Whitecaps': ['Jeff Mallett (Co-Owner e Executive Chair; clube em processo de venda)', 'Jesper Sørensen'],
};

const facts = JSON.parse(readFileSync('tools/data/club_facts.json', 'utf8'));

facts._meta.sources.people = {
  label: 'Presidentes (ou cargo equivalente: Chairman/CEO/proprietário) e técnicos atuais dos clubes jogáveis — curadoria do projeto (lista fornecida em 15/12/2026)',
  reliability: 'média-alta — manual; transições, interinos e cargos vagos preservados no texto. Eredivisie: últimos registros confirmados da base histórica, sujeitos a trocas na temporada 2026/27',
  checked: '2026-12-15',
};

const byName = new Map(WORLD_DATA.clubs.filter((c) => c.playable && !c.container).map((c) => [c.name, c]));
const missing = [];
const mudou = [];
let n = 0;

for (const [clubName, [pres, coach]] of Object.entries(S)) {
  const c = byName.get(clubName);
  if (!c) { missing.push(clubName); continue; }
  const f = (facts.clubs[c.id] = facts.clubs[c.id] || {});
  if (f.president && f.president !== pres) mudou.push(`presidente ${clubName}: "${f.president}" → "${pres.slice(0, 80)}${pres.length > 80 ? '…' : ''}"`);
  else if (!f.president) mudou.push(`presidente ${clubName}: (vazio) → "${pres.slice(0, 80)}${pres.length > 80 ? '…' : ''}"`);
  if (f.coach && f.coach !== coach) mudou.push(`técnico ${clubName}: "${f.coach}" → "${coach.slice(0, 80)}${coach.length > 80 ? '…' : ''}"`);
  else if (!f.coach) mudou.push(`técnico ${clubName}: (vazio) → "${coach.slice(0, 80)}${coach.length > 80 ? '…' : ''}"`);
  f.president = pres;
  f.coach = coach;
  delete f.coachNote; // nota antiga do Wikidata sobre dado ausente não se aplica mais
  n++;
}

if (missing.length) throw new Error('sem match: ' + missing.join(', '));
if (n !== 159) throw new Error(`esperado159, aplicados ${n}`);
for (const [id, f] of Object.entries(facts.clubs)) {
  if (!f.venue) continue;
  if (!f.president || !f.coach) throw new Error(`staff incompleto ${id}`);
}

writeFileSync('tools/data/club_facts.json', JSON.stringify(facts, null, 2) + '\n', 'utf8');
console.log(`OK — presidente+técnico aplicados em ${n} clubes (${mudou.length} campos novos/corrigidos)`);
for (const l of mudou) console.log('  ~', l);
