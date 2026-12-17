// tools/apply_club_identity.mjs — aplica a identidade dos159 clubes jogáveis
// (nome oficial, país de exibição, cidade do estádio, fundação + nota) em
// tools/data/club_facts.json. Fonte: curadoria do projeto (lista fornecida pelo
// usuário em15/12/2026), registrada em _meta.sources.identity. Idempotente.
//   node tools/apply_club_identity.mjs
import { readFileSync, writeFileSync } from 'fs';
import { WORLD_DATA } from '../js/data/world.js';

// clube → [nomeOficial, país, cidade, fundação bruta]
const T = {
  // --- Premier League ---
  'AFC Bournemouth': ['AFC Bournemouth', 'Inglaterra (Reino Unido)', 'Bournemouth', '1899'],
  'Arsenal FC': ['Arsenal Football Club', 'Inglaterra (Reino Unido)', 'Londres', '1886'],
  'Aston Villa FC': ['Aston Villa Football Club', 'Inglaterra (Reino Unido)', 'Birmingham', '1874'],
  'Brentford FC': ['Brentford Football Club', 'Inglaterra (Reino Unido)', 'Londres (Brentford)', '10/10/1889'],
  'Brighton & Hove Albion FC': ['Brighton & Hove Albion Football Club', 'Inglaterra (Reino Unido)', 'Brighton and Hove (Falmer)', '24/06/1901'],
  'Chelsea FC': ['Chelsea Football Club', 'Inglaterra (Reino Unido)', 'Londres', '10/03/1905'],
  'Coventry City FC': ['Coventry City Football Club', 'Inglaterra (Reino Unido)', 'Coventry', '13/08/1883'],
  'Crystal Palace FC': ['Crystal Palace Football Club', 'Inglaterra (Reino Unido)', 'Londres', '10/09/1905'],
  'Everton FC': ['Everton Football Club', 'Inglaterra (Reino Unido)', 'Liverpool', '1878'],
  'Fulham FC': ['Fulham Football Club', 'Inglaterra (Reino Unido)', 'Londres', '1879'],
  'Hull City AFC': ['Hull City Association Football Club', 'Inglaterra (Reino Unido)', 'Kingston upon Hull', '28/06/1904'],
  'Ipswich Town FC': ['Ipswich Town Football Club', 'Inglaterra (Reino Unido)', 'Ipswich', '16/10/1878'],
  'Leeds United FC': ['Leeds United Football Club', 'Inglaterra (Reino Unido)', 'Leeds', '17/10/1919'],
  'Liverpool FC': ['Liverpool Football Club', 'Inglaterra (Reino Unido)', 'Liverpool', '03/06/1892'],
  'Manchester City FC': ['Manchester City Football Club', 'Inglaterra (Reino Unido)', 'Manchester', "1880 (como St. Mark's; 16/04/1894 como Manchester City)"],
  'Manchester United FC': ['Manchester United Football Club', 'Inglaterra (Reino Unido)', 'Manchester (Trafford)', '1878 (como Newton Heath; 24/04/1902 como Manchester United)'],
  'Newcastle United FC': ['Newcastle United Football Club', 'Inglaterra (Reino Unido)', 'Newcastle upon Tyne', '09/12/1892'],
  'Nottingham Forest FC': ['Nottingham Forest Football Club', 'Inglaterra (Reino Unido)', 'Nottingham (West Bridgford)', '1865'],
  'Sunderland AFC': ['Sunderland Association Football Club', 'Inglaterra (Reino Unido)', 'Sunderland', '17/10/1879'],
  'Tottenham Hotspur FC': ['Tottenham Hotspur Football Club', 'Inglaterra (Reino Unido)', 'Londres', '05/09/1882'],
  // --- LaLiga ---
  'Athletic Club': ['Athletic Club', 'Espanha', 'Bilbau', '1898'],
  'CA Osasuna': ['Club Atlético Osasuna', 'Espanha', 'Pamplona', '24/10/1920'],
  'Club Atlético de Madrid': ['Club Atlético de Madrid, S.A.D.', 'Espanha', 'Madri', '26/04/1903'],
  'Deportivo Alavés': ['Deportivo Alavés, S.A.D.', 'Espanha', 'Vitória-Gasteiz', '23/01/1921'],
  'Elche CF': ['Elche Club de Fútbol, S.A.D.', 'Espanha', 'Elche', '28/08/1923'],
  'FC Barcelona': ['Futbol Club Barcelona', 'Espanha', 'Barcelona', '29/11/1899'],
  'Getafe CF': ['Getafe Club de Fútbol, S.A.D.', 'Espanha', 'Getafe', '08/07/1983 (antecessor de 1946)'],
  'Levante UD': ['Levante Unión Deportiva, S.A.D.', 'Espanha', 'Valência', '09/09/1909'],
  'Málaga CF': ['Málaga Club de Fútbol, S.A.D.', 'Espanha', 'Málaga', '03/04/1904 (refundação atual em 1994)'],
  'RC Celta de Vigo': ['Real Club Celta de Vigo, S.A.D.', 'Espanha', 'Vigo', '23/08/1923'],
  'RCD Espanyol de Barcelona': ['Reial Club Deportiu Espanyol de Barcelona, S.A.D.', 'Espanha', 'Cornellà de Llobregat / El Prat de Llobregat', '28/10/1900'],
  'Rayo Vallecano de Madrid': ['Rayo Vallecano de Madrid, S.A.D.', 'Espanha', 'Madri', '29/05/1924'],
  'Real Betis Balompié': ['Real Betis Balompié, S.A.D.', 'Espanha', 'Sevilha', '12/09/1907'],
  'Real Madrid CF': ['Real Madrid Club de Fútbol', 'Espanha', 'Madri', '06/03/1902'],
  'Real Sociedad de Fútbol': ['Real Sociedad de Fútbol, S.A.D.', 'Espanha', 'San Sebastián', '07/09/1909'],
  'Sevilla FC': ['Sevilla Fútbol Club, S.A.D.', 'Espanha', 'Sevilha', '25/01/1890'],
  'Valencia CF': ['Valencia Club de Fútbol, S.A.D.', 'Espanha', 'Valência', '18/03/1919'],
  'Villarreal CF': ['Villarreal Club de Fútbol, S.A.D.', 'Espanha', 'Vila-real', '10/03/1923'],
  // --- Serie A ---
  'AC Milan': ['Associazione Calcio Milan S.p.A.', 'Itália', 'Milão', '16/12/1899'],
  'AC Monza': ['Associazione Calcio Monza S.p.A.', 'Itália', 'Monza', '01/09/1912'],
  'ACF Fiorentina': ['ACF Fiorentina S.r.l.', 'Itália', 'Florença', '29/08/1926'],
  'AS Roma': ['Associazione Sportiva Roma S.p.A.', 'Itália', 'Roma', '07/06/1927'],
  'Atalanta BC': ['Atalanta Bergamasca Calcio S.p.A.', 'Itália', 'Bérgamo', '17/10/1907'],
  'Bologna FC 1909': ['Bologna Football Club 1909 S.p.A.', 'Itália', 'Bolonha', '03/10/1909'],
  'Cagliari Calcio': ['Cagliari Calcio S.p.A.', 'Itália', 'Cagliari', '30/05/1920'],
  'FC Internazionale Milano': ['Football Club Internazionale Milano S.p.A.', 'Itália', 'Milão', '09/03/1908'],
  'Genoa CFC': ['Genoa Cricket and Football Club S.p.A.', 'Itália', 'Gênova', '07/09/1893'],
  'Juventus FC': ['Juventus Football Club S.p.A.', 'Itália', 'Turim', '01/11/1897'],
  'Parma Calcio 1913': ['Parma Calcio 1913 S.r.l.', 'Itália', 'Parma', '27/07/1913'],
  'SS Lazio': ['Società Sportiva Lazio S.p.A.', 'Itália', 'Roma', '09/01/1900'],
  'SSC Napoli': ['Società Sportiva Calcio Napoli S.p.A.', 'Itália', 'Nápoles', '25/08/1926'],
  'Torino FC': ['Torino Football Club S.p.A.', 'Itália', 'Turim', '03/12/1906'],
  'US Lecce': ['Unione Sportiva Lecce S.p.A.', 'Itália', 'Lecce', '15/03/1908'],
  'US Sassuolo Calcio': ['Unione Sportiva Sassuolo Calcio S.r.l.', 'Itália', 'Régio da Emília (sede em Sassuolo)', '17/07/1920'],
  'Udinese Calcio': ['Udinese Calcio S.p.A.', 'Itália', 'Údine', '30/11/1896'],
  'Venezia FC': ['Venezia Football Club S.p.A.', 'Itália', 'Veneza', '14/12/1907'],
  // --- Bundesliga ---
  '1. FC Köln': ['1. Fußball-Club Köln 01/07 e.V.', 'Alemanha', 'Colônia', '13/02/1948'],
  '1. FC Union Berlin': ['1. Fußballclub Union Berlin e.V.', 'Alemanha', 'Berlim', '20/01/1966 (origem em 1906)'],
  '1. FSV Mainz 05': ['1. Fußball- und Sport-Verein Mainz 05 e.V.', 'Alemanha', 'Mainz', '16/03/1905'],
  'Bayer 04 Leverkusen': ['Bayer 04 Leverkusen Fußball GmbH', 'Alemanha', 'Leverkusen', '01/07/1904'],
  'Borussia Dortmund': ['Ballspielverein Borussia 09 e.V. Dortmund', 'Alemanha', 'Dortmund', '19/12/1909'],
  'Borussia Mönchengladbach': ['Borussia Verein für Leibesübungen 1900 e.V. Mönchengladbach', 'Alemanha', 'Mönchengladbach', '01/08/1900'],
  'Eintracht Frankfurt': ['Eintracht Frankfurt e.V.', 'Alemanha', 'Frankfurt am Main', '08/03/1899'],
  'FC Augsburg': ['Fußball-Club Augsburg 1907 e.V.', 'Alemanha', 'Augsburgo', '08/08/1907'],
  'FC Bayern München': ['Fußball-Club Bayern München e.V.', 'Alemanha', 'Munique', '27/02/1900'],
  'FC Schalke 04': ['Fußballclub Gelsenkirchen-Schalke 04 e.V.', 'Alemanha', 'Gelsenkirchen', '04/05/1904'],
  'Hamburger SV': ['Hamburger Sport-Verein e.V.', 'Alemanha', 'Hamburgo', '29/09/1887'],
  'RB Leipzig': ['RasenBallsport Leipzig e.V.', 'Alemanha', 'Leipzig', '19/05/2009'],
  'SC Freiburg': ['Sport-Club Freiburg e.V.', 'Alemanha', 'Friburgo (Freiburg im Breisgau)', '30/05/1904'],
  'SC Paderborn 07': ['Sport-Club Paderborn 07 e.V.', 'Alemanha', 'Paderborn', '1907 (fusão atual em 1985)'],
  'SV Werder Bremen': ['Sport-Verein "Werder" von 1899 e.V.', 'Alemanha', 'Bremen', '04/02/1899'],
  'TSG 1899 Hoffenheim': ['Turn- und Sportgemeinschaft 1899 Hoffenheim e.V.', 'Alemanha', 'Sinsheim (distrito de Hoffenheim)', '01/07/1899'],
  'VfB Stuttgart': ['Verein für Bewegungsspiele Stuttgart 1893 e.V.', 'Alemanha', 'Stuttgart', '09/09/1893'],
  // --- Ligue 1 ---
  'AJ Auxerre': ['Association de la Jeunesse Auxerroise', 'França', 'Auxerre', '29/12/1905'],
  'AS Monaco FC': ['Association Sportive de Monaco Football Club', 'Mônaco (liga francesa)', 'Mônaco (Fontvieille)', '23/08/1924'],
  'Angers SCO': ["Angers Sporting Club de l'Ouest", 'França', 'Angers', '10/10/1919'],
  'ES Troyes AC': ['Espérance Sportive Troyes Aube Champagne', 'França', 'Troyes', '1986 (origem em 1900)'],
  'FC Lorient': ['Football Club Lorient-Bretagne Sud', 'França', 'Lorient', '02/04/1926'],
  'Le Havre AC': ['Le Havre Athletic Club', 'França', 'Le Havre', '1872 (futebol em 1894)'],
  'Lille OSC': ['LOSC Lille (Lille Olympique Sporting Club)', 'França', "Villeneuve-d'Ascq (região de Lille)", '23/09/1944'],
  'OGC Nice': ['Olympique Gymnaste Club de Nice', 'França', 'Nice', '09/07/1904'],
  'Olympique Lyonnais': ['Olympique Lyonnais', 'França', 'Décines-Charpieu (região de Lyon)', '03/08/1950 (origem em 1899)'],
  'Olympique de Marseille': ['Olympique de Marseille', 'França', 'Marselha', '31/08/1899'],
  'Paris FC': ['Paris Football Club', 'França', 'Paris', '01/08/1969'],
  'Paris Saint-Germain FC': ['Paris Saint-Germain Football Club', 'França', 'Paris', '12/08/1970'],
  'RC Strasbourg Alsace': ['Racing Club de Strasbourg Alsace', 'França', 'Estrasburgo', '1906'],
  'Racing Club de Lens': ['Racing Club de Lens', 'França', 'Lens', '1906'],
  'Stade Brestois 29': ['Stade Brestois 29', 'França', 'Brest', '1950'],
  'Stade Rennais FC 1901': ['Stade Rennais Football Club', 'França', 'Rennes', '10/03/1901'],
  'Toulouse FC': ['Toulouse Football Club', 'França', 'Toulouse', '25/05/1970 (origem em 1937)'],
  // --- Primeira Liga ---
  'CD Santa Clara': ['Clube Desportivo Santa Clara', 'Portugal', 'Ponta Delgada (Açores)', '31/01/1921'],
  'CS Marítimo': ['Club Sport Marítimo', 'Portugal', 'Funchal (Madeira)', '20/09/1910'],
  'FC Arouca': ['Futebol Clube de Arouca', 'Portugal', 'Arouca', '25/12/1951'],
  'FC Famalicão': ['Futebol Clube de Famalicão', 'Portugal', 'Vila Nova de Famalicão', '21/08/1931'],
  'FC Porto': ['Futebol Clube do Porto', 'Portugal', 'Porto', '28/09/1893'],
  'GD Estoril Praia': ['Grupo Desportivo Estoril Praia', 'Portugal', 'Estoril (Cascais)', '17/05/1939'],
  'Gil Vicente FC': ['Gil Vicente Futebol Clube', 'Portugal', 'Barcelos', '03/05/1924'],
  'Moreirense FC': ['Moreirense Futebol Clube', 'Portugal', 'Moreira de Cónegos (Guimarães)', '01/11/1938'],
  'Sport Lisboa e Benfica': ['Sport Lisboa e Benfica', 'Portugal', 'Lisboa', '28/02/1904'],
  'Sporting Clube de Braga': ['Sporting Clube de Braga', 'Portugal', 'Braga', '19/01/1921'],
  'Sporting Clube de Portugal': ['Sporting Clube de Portugal', 'Portugal', 'Lisboa', '01/07/1906'],
  'Vitória Guimarães': ['Vitória Sport Clube', 'Portugal', 'Guimarães', '22/09/1922'],
  // --- Eredivisie ---
  'AFC Ajax': ['Amsterdamsche Football Club Ajax', 'Países Baixos (Holanda)', 'Amsterdã', '18/03/1900'],
  'AZ': ['Alkmaar Zaanstreek', 'Países Baixos (Holanda)', 'Alkmaar', '10/05/1967'],
  'FC Groningen': ['Football Club Groningen', 'Países Baixos (Holanda)', 'Groningen', '16/06/1971'],
  "FC Twente '65": ['Football Club Twente', 'Países Baixos (Holanda)', 'Enschede', '01/07/1965'],
  'FC Utrecht': ['Football Club Utrecht', 'Países Baixos (Holanda)', 'Utrecht', '01/07/1970'],
  'Feyenoord Rotterdam': ['Feyenoord Rotterdam', 'Países Baixos (Holanda)', 'Roterdã', '19/07/1908'],
  'Fortuna Sittard': ['Fortuna Sittard', 'Países Baixos (Holanda)', 'Sittard (Sittard-Geleen)', '01/07/1968'],
  'Go Ahead Eagles': ['Go Ahead Eagles', 'Países Baixos (Holanda)', 'Deventer', '02/12/1902'],
  'PEC Zwolle': ['Prins Hendrik Ende Desespereert Nimmer Combinatie Zwolle', 'Países Baixos (Holanda)', 'Zwolle', '12/06/1910'],
  'PSV': ['Philips Sport Vereniging', 'Países Baixos (Holanda)', 'Eindhoven', '31/08/1913'],
  'SC Cambuur-Leeuwarden': ['Sportclub Cambuur', 'Países Baixos (Holanda)', 'Leeuwarden', '19/06/1964'],
  'SC Heerenveen': ['Sportclub Heerenveen', 'Países Baixos (Holanda)', 'Heerenveen', '20/07/1920'],
  'Sparta Rotterdam': ['Sparta Rotterdam', 'Países Baixos (Holanda)', 'Roterdã', '01/04/1888'],
  'Willem II Tilburg': ['Willem II', 'Países Baixos (Holanda)', 'Tilburgo', '12/08/1896'],
  // --- Brasileirão ---
  'Botafogo FR': ['Botafogo de Futebol e Regatas', 'Brasil', 'Rio de Janeiro', '12/08/1904 (futebol; 01/07/1894 regatas)'],
  'CA Mineiro': ['Clube Atlético Mineiro', 'Brasil', 'Belo Horizonte', '25/03/1908'],
  'CA Paranaense': ['Club Athletico Paranaense', 'Brasil', 'Curitiba', '26/03/1924'],
  'CR Flamengo': ['Clube de Regatas do Flamengo', 'Brasil', 'Rio de Janeiro', '17/11/1895'],
  'CR Vasco da Gama': ['Club de Regatas Vasco da Gama', 'Brasil', 'Rio de Janeiro', '21/08/1898'],
  'Chapecoense AF': ['Associação Chapecoense de Futebol', 'Brasil', 'Chapecó', '10/05/1973'],
  'Cruzeiro EC': ['Cruzeiro Esporte Clube', 'Brasil', 'Belo Horizonte', '02/01/1921'],
  'EC Bahia': ['Esporte Clube Bahia', 'Brasil', 'Salvador', '01/01/1931'],
  'Fluminense FC': ['Fluminense Football Club', 'Brasil', 'Rio de Janeiro', '21/07/1902'],
  'Grêmio FBPA': ['Grêmio Foot-Ball Porto Alegrense', 'Brasil', 'Porto Alegre', '15/09/1903'],
  'RB Bragantino': ['Red Bull Bragantino', 'Brasil', 'Bragança Paulista', '08/01/1928'],
  'SC Corinthians Paulista': ['Sport Club Corinthians Paulista', 'Brasil', 'São Paulo', '01/09/1910'],
  'SC Internacional': ['Sport Club Internacional', 'Brasil', 'Porto Alegre', '04/04/1909'],
  'SE Palmeiras': ['Sociedade Esportiva Palmeiras', 'Brasil', 'São Paulo', '26/08/1914'],
  'Santos FC': ['Santos Futebol Clube', 'Brasil', 'Santos', '14/04/1912'],
  'São Paulo FC': ['São Paulo Futebol Clube', 'Brasil', 'São Paulo', '25/01/1930'],
  // --- MLS ---
  'Atlanta United': ['Atlanta United FC', 'Estados Unidos', 'Atlanta', '16/04/2014'],
  'Austin FC': ['Austin FC', 'Estados Unidos', 'Austin', '15/01/2019'],
  'CF Montréal': ['Club de Foot Montréal', 'Canadá', 'Montreal', '07/05/2010 (origem Impact de 1992)'],
  'Chicago Fire': ['Chicago Fire Football Club', 'Estados Unidos', 'Chicago', '08/10/1997'],
  'Columbus Crew': ['Columbus Crew', 'Estados Unidos', 'Columbus', '10/05/1994'],
  'Colorado Rapids': ['Colorado Rapids', 'Estados Unidos', 'Commerce City (região de Denver)', '17/10/1995'],
  'D.C. United': ['D.C. United', 'Estados Unidos', 'Washington, D.C.', '15/06/1994'],
  'FC Cincinnati': ['Football Club Cincinnati', 'Estados Unidos', 'Cincinnati', '12/08/2015'],
  'FC Dallas': ['FC Dallas', 'Estados Unidos', 'Frisco (região de Dallas)', '06/06/1995'],
  'Houston Dynamo': ['Houston Dynamo FC', 'Estados Unidos', 'Houston', '15/12/2005'],
  'Inter Miami': ['Club Internacional de Fútbol Miami', 'Estados Unidos', 'Miami / Fort Lauderdale', '29/01/2018'],
  'LA Galaxy': ['Los Angeles Galaxy', 'Estados Unidos', 'Carson (região de Los Angeles)', '15/06/1994'],
  'LAFC': ['Los Angeles Football Club', 'Estados Unidos', 'Los Angeles', '30/10/2014'],
  'Minnesota United': ['Minnesota United FC', 'Estados Unidos', 'Saint Paul', '2010'],
  'Nashville SC': ['Nashville Soccer Club', 'Estados Unidos', 'Nashville', '20/12/2017 (origem em 2016)'],
  'New England Revolution': ['New England Revolution', 'Estados Unidos', 'Foxborough (região de Boston)', '06/06/1995'],
  'NYCFC': ['New York City Football Club', 'Estados Unidos', 'Nova Iorque', '21/05/2013'],
  'Orlando City': ['Orlando City Soccer Club', 'Estados Unidos', 'Orlando', '25/10/2010 (franquia MLS em 2013)'],
  'Philadelphia Union': ['Philadelphia Union', 'Estados Unidos', 'Chester (região da Filadélfia)', '28/02/2008'],
  'Portland Timbers': ['Portland Timbers', 'Estados Unidos', 'Portland', '20/03/2009 (origem em 1975)'],
  'Real Salt Lake': ['Real Salt Lake', 'Estados Unidos', 'Sandy (região de Salt Lake City)', '14/07/2004'],
  'Red Bull New York': ['New York Red Bulls', 'Estados Unidos', 'Harrison (região de Nova Iorque/Newark)', '1994 (como MetroStars)'],
  'SJ Earthquakes': ['San Jose Earthquakes', 'Estados Unidos', 'San Jose', '15/06/1994 (origem em 1974)'],
  'Seattle Sounders': ['Seattle Sounders FC', 'Estados Unidos', 'Seattle', '13/11/2007 (origem em 1974)'],
  'Sporting Kansas City': ['Sporting Kansas City', 'Estados Unidos', 'Kansas City (Kansas)', '06/06/1995'],
  'Toronto FC': ['Toronto FC', 'Canadá', 'Toronto', '27/10/2005'],
  'Vancouver Whitecaps': ['Vancouver Whitecaps FC', 'Canadá', 'Vancouver', '18/03/2009 (origem em 1974)'],
};

function parseFounded(raw) {
  const i = raw.indexOf(' (');
  const main = i === -1 ? raw : raw.slice(0, i);
  const note = i === -1 ? null : raw.slice(i + 2, -1);
  let iso = null;
  const dm = main.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (dm) iso = `${dm[3]}-${dm[2]}-${dm[1]}`;
  else if (/^\d{4}$/.test(main)) iso = main;
  else throw new Error(`fundação não reconhecida: ${raw}`);
  return { iso, year: iso.slice(0, 4), note };
}

const facts = JSON.parse(readFileSync('tools/data/club_facts.json', 'utf8'));

facts._meta.sources.identity = {
  label: 'Identidade dos clubes jogáveis — nome oficial, país, cidade do estádio e fundação (com notas de refundação/origem) — curadoria do projeto',
  reliability: 'média-alta — lista manual conferida clube a clube; notas preservadas quando a data tem qualifier',
  checked: '2026-12-15',
};

const byName = new Map(WORLD_DATA.clubs.filter((c) => c.playable && !c.container).map((c) => [c.name, c]));
const missing = [];
const mudancas = { founded: [], city: [] };
let n = 0;

for (const [clubName, [official, country, city, foundedRaw]] of Object.entries(T)) {
  const c = byName.get(clubName);
  if (!c) { missing.push(clubName); continue; }
  const f = (facts.clubs[c.id] = facts.clubs[c.id] || {});
  const { iso, year, note } = parseFounded(foundedRaw);

  // fundação: data completa da lista vence; ano só mantém data cheia existente do
  // mesmo ano (Wikidata), mas substitui placeholder -01-01 e anos divergentes
  const old = f.founded;
  let novo;
  if (iso.length === 10) novo = iso;
  else if (old && old.startsWith(year) && !old.endsWith('-01-01')) novo = old;
  else novo = year;
  if (old && old !== novo) mudancas.founded.push(`${clubName}: ${old} → ${novo}${note ? ' (+nota)' : ''}`);
  f.founded = novo;
  if (note) f.foundedNote = note; else delete f.foundedNote;
  f.officialName = official;
  f.country = country;

  const v = facts.venues[f.venue];
  if (!v) throw new Error(`venue ausente para ${clubName}`);
  if (v.city && v.city !== city) mudancas.city.push(`${clubName}: "${v.city}" → "${city}"`);
  v.city = city;
  n++;
}

if (missing.length) throw new Error('sem match: ' + missing.join(', '));
if (n !== 159) throw new Error(`esperado159, aplicados ${n}`);

// validação de fundações
for (const [id, f] of Object.entries(facts.clubs)) {
  if (!f.venue) continue;
  if (!/^\d{4}(-\d{2}-\d{2})?$/.test(String(f.founded || ''))) throw new Error(`founded inválido ${id}: ${f.founded}`);
  if (!f.officialName || !f.country) throw new Error(`identidade incompleta ${id}`);
  if (!facts.venues[f.venue].city) throw new Error(`cidade ausente ${f.venue}`);
}
// cidades dos compartilhados coerentes (mesmo venue = mesma cidade, já é por construção)

writeFileSync('tools/data/club_facts.json', JSON.stringify(facts, null, 2) + '\n', 'utf8');
console.log(`OK — identidade aplicada em ${n} clubes`);
console.log(`fundações alteradas: ${mudancas.founded.length}`);
for (const l of mudancas.founded) console.log('  ~', l);
console.log(`cidades corrigidas: ${mudancas.city.length}`);
for (const l of mudancas.city.slice(0, 30)) console.log('  ~', l);
