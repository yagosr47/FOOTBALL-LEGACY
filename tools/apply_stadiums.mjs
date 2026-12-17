// tools/apply_stadiums.mjs — aplica a lista de estádios (nome + capacidade) dos159 clubes
// jogáveis em tools/data/club_facts.json. Fonte: curadoria do projeto (lista fornecida pelo
// usuário em15/12/2026), registrada em _meta.sources.stadiums. Idempotente.
//   node tools/apply_stadiums.mjs
import { readFileSync, writeFileSync } from 'fs';
import { WORLD_DATA } from '../js/data/world.js';

// clube → [estádio, capacidade, commonName?, notaDeCapacidade?]
const TABLE = {
  // --- Premier League ---
  'AFC Bournemouth': ['Vitality Stadium', 11307],
  'Arsenal FC': ['Emirates Stadium', 60704],
  'Aston Villa FC': ['Villa Park', 42640],
  'Brentford FC': ['Gtech Community Stadium', 17250],
  'Brighton & Hove Albion FC': ['Amex Stadium', 31876],
  'Chelsea FC': ['Stamford Bridge', 40343],
  'Coventry City FC': ['Coventry Building Society Arena', 32609],
  'Crystal Palace FC': ['Selhurst Park', 25486],
  'Everton FC': ['Hill Dickinson Stadium', 52888, 'Bramley-Moore Dock'],
  'Fulham FC': ['Craven Cottage', 24500],
  'Hull City AFC': ['MKM Stadium', 25586],
  'Ipswich Town FC': ['Portman Road', 29673],
  'Leeds United FC': ['Elland Road', 37645],
  'Liverpool FC': ['Anfield', 61276],
  'Manchester City FC': ['Etihad Stadium', 53400],
  'Manchester United FC': ['Old Trafford', 74310],
  'Newcastle United FC': ["St James' Park", 52305],
  'Nottingham Forest FC': ['City Ground', 30404],
  'Sunderland AFC': ['Stadium of Light', 49000],
  'Tottenham Hotspur FC': ['Tottenham Hotspur Stadium', 62850],
  // --- LaLiga ---
  'Athletic Club': ['San Mamés', 53331],
  'CA Osasuna': ['El Sadar', 23576],
  'Club Atlético de Madrid': ['Riyadh Air Metropolitano', 70460],
  'Deportivo Alavés': ['Mendizorrotza', 19840],
  'Elche CF': ['Martínez Valero', 31388],
  'FC Barcelona': ['Spotify Camp Nou', 105000, 0, 'Capacidade final pós-reforma; ~62.000 em operação parcial'],
  'Getafe CF': ['Coliseum', 16500],
  'Levante UD': ['Ciutat de València', 26354],
  'Málaga CF': ['La Rosaleda', 30044],
  'RC Celta de Vigo': ['Abanca-Balaídos', 24870],
  'RCD Espanyol de Barcelona': ['Stage Front Stadium', 40000, 'RCDE Stadium'],
  'Rayo Vallecano de Madrid': ['Estadio de Vallecas', 14708],
  'Real Betis Balompié': ['Benito Villamarín', 60721],
  'Real Madrid CF': ['Santiago Bernabéu', 83186],
  'Real Sociedad de Fútbol': ['Reale Arena', 39313, 'Anoeta'],
  'Sevilla FC': ['Ramón Sánchez-Pizjuán', 43883],
  'Valencia CF': ['Mestalla', 49430],
  'Villarreal CF': ['Estadio de la Cerámica', 23008],
  // --- Serie A ---
  'AC Milan': ['San Siro', 75817, 'Giuseppe Meazza'],
  'AC Monza': ['U-Power Stadium', 17102],
  'ACF Fiorentina': ['Artemio Franchi', 43147, 0, 'Capacidade total; reduzida durante reformas'],
  'AS Roma': ['Stadio Olimpico', 70634],
  'Atalanta BC': ['Gewiss Stadium', 24950],
  'Bologna FC 1909': ["Renato Dall'Ara", 36462],
  'Cagliari Calcio': ['Unipol Domus', 16416],
  'FC Internazionale Milano': ['San Siro', 75817, 'Giuseppe Meazza'],
  'Genoa CFC': ['Luigi Ferraris', 33205],
  'Juventus FC': ['Allianz Stadium', 41507],
  'Parma Calcio 1913': ['Ennio Tardini', 22352],
  'SS Lazio': ['Stadio Olimpico', 70634],
  'SSC Napoli': ['Diego Armando Maradona', 54726],
  'Torino FC': ['Stadio Olimpico Grande Torino', 28177],
  'US Lecce': ['Via del Mare', 31533],
  'US Sassuolo Calcio': ['Mapei Stadium', 21525],
  'Udinese Calcio': ['Bluenergy Stadium', 25132],
  'Venezia FC': ['Pier Luigi Penzo', 11150],
  // --- Bundesliga ---
  '1. FC Köln': ['RheinEnergieStadion', 50000],
  '1. FC Union Berlin': ['Stadion An der Alten Försterei', 22012],
  '1. FSV Mainz 05': ['Mewa Arena', 33305],
  'Bayer 04 Leverkusen': ['BayArena', 30210],
  'Borussia Dortmund': ['Signal Iduna Park', 81365],
  'Borussia Mönchengladbach': ['Borussia-Park', 54042],
  'Eintracht Frankfurt': ['Deutsche Bank Park', 58000],
  'FC Augsburg': ['WWK Arena', 30660],
  'FC Bayern München': ['Allianz Arena', 75024],
  'FC Schalke 04': ['Veltins-Arena', 62271],
  'Hamburger SV': ['Volksparkstadion', 57000],
  'RB Leipzig': ['Red Bull Arena', 47069],
  'SC Freiburg': ['Europa-Park Stadion', 34700],
  'SC Paderborn 07': ['Home Deluxe Arena', 15000],
  'SV Werder Bremen': ['Weserstadion', 42100],
  'TSG 1899 Hoffenheim': ['PreZero Arena', 30150],
  'VfB Stuttgart': ['MHPArena', 60058],
  // --- Ligue 1 ---
  'AJ Auxerre': ["Stade de l'Abbé-Deschamps", 18541],
  'AS Monaco FC': ['Stade Louis II', 16360],
  'Angers SCO': ['Stade Raymond Kopa', 19800],
  'ES Troyes AC': ["Stade de l'Aube", 20400],
  'FC Lorient': ['Stade du Moustoir', 18890],
  'Le Havre AC': ['Stade Océane', 25178],
  'Lille OSC': ['Decathlon Arena', 50186, 'Pierre-Mauroy'],
  'OGC Nice': ['Allianz Riviera', 36178],
  'Olympique Lyonnais': ['Groupama Stadium', 59186],
  'Olympique de Marseille': ['Orange Vélodrome', 67394],
  'Paris FC': ['Stade Charléty', 19151, 0, 'Alternativa: Stade Jean-Bouin (20.000)'],
  'Paris Saint-Germain FC': ['Parc des Princes', 47929],
  'RC Strasbourg Alsace': ['Stade de la Meinau', 26109],
  'Racing Club de Lens': ['Stade Bollaert-Delelis', 38223],
  'Stade Brestois 29': ['Stade Francis-Le Blé', 15220],
  'Stade Rennais FC 1901': ['Roazhon Park', 29778],
  'Toulouse FC': ['Stadium de Toulouse', 33150],
  // --- Primeira Liga ---
  'CD Santa Clara': ['Estádio de São Miguel', 12500],
  'CS Marítimo': ['Estádio do Marítimo', 10600],
  'FC Arouca': ['Estádio Municipal de Arouca', 5600],
  'FC Famalicão': ['Estádio Municipal22 de Junho', 5186],
  'FC Porto': ['Estádio do Dragão', 50033],
  'GD Estoril Praia': ['Estádio António Coimbra da Mota', 5100],
  'Gil Vicente FC': ['Estádio Cidade de Barcelos', 12046],
  'Moreirense FC': ['Parque Joaquim de Almeida Freitas', 6153],
  'Sport Lisboa e Benfica': ['Estádio da Luz', 64642],
  'Sporting Clube de Braga': ['Estádio Municipal de Braga', 30286],
  'Sporting Clube de Portugal': ['Estádio José Alvalade', 50095],
  'Vitória Guimarães': ['Estádio D. Afonso Henriques', 30029],
  // --- Eredivisie ---
  'AFC Ajax': ['Johan Cruijff ArenA', 55865],
  'AZ': ['AFAS Stadion', 19478],
  'FC Groningen': ['Euroborg', 22550],
  "FC Twente '65": ['De Grolsch Veste', 30205],
  'FC Utrecht': ['Stadion Galgenwaard', 23750],
  'Feyenoord Rotterdam': ['De Kuip', 47500],
  'Fortuna Sittard': ['Fortuna Sittard Stadion', 12500],
  'Go Ahead Eagles': ['De Adelaarshorst', 10000],
  'PEC Zwolle': ['MAC³PARK Stadion', 14000],
  'PSV': ['Philips Stadion', 35000],
  'SC Cambuur-Leeuwarden': ['Kooi Stadion', 15000],
  'SC Heerenveen': ['Abe Lenstra Stadion', 27224],
  'Sparta Rotterdam': ['Sparta Stadion Het Kasteel', 11026],
  'Willem II Tilburg': ['Koning Willem II Stadion', 14700],
  // --- Brasileirão ---
  'Botafogo FR': ['Estádio Nilton Santos', 44661, 'Engenhão'],
  'CA Mineiro': ['Arena MRV', 44892],
  'CA Paranaense': ['Ligga Arena', 42372, 'Arena da Baixada'],
  'CR Flamengo': ['Maracanã', 78838, 'Estádio Jornalista Mário Filho'],
  'CR Vasco da Gama': ['São Januário', 21880, 'Estádio Vasco da Gama'],
  'Chapecoense AF': ['Arena Condá', 20089],
  'Cruzeiro EC': ['Mineirão', 61927],
  'EC Bahia': ['Casa de Apostas Arena Fonte Nova', 47915],
  'Fluminense FC': ['Maracanã', 78838, 'Estádio Jornalista Mário Filho'],
  'Grêmio FBPA': ['Arena do Grêmio', 55662],
  'RB Bragantino': ['Nabi Abi Chedid', 15010, 0, 'Alternativa durante obras: Estádio Cícero de Souza Marques (~12.000)'],
  'SC Corinthians Paulista': ['Neo Química Arena', 48905],
  'SC Internacional': ['Beira-Rio', 50842],
  'SE Palmeiras': ['Allianz Parque', 43713],
  'Santos FC': ['Vila Belmiro', 16068, 'Urbano Caldeira'],
  'São Paulo FC': ['MorumBIS', 66795, 'Morumbi'],
  // --- Major League Soccer ---
  'Atlanta United': ['Mercedes-Benz Stadium', 42500, 0, 'Configuração MLS;71.000 máxima'],
  'Austin FC': ['Q2 Stadium', 20738],
  'CF Montréal': ['Stade Saputo', 19619],
  'Chicago Fire': ['Soldier Field', 24955, 0, 'Configuração reduzida MLS;61.500 total'],
  'Columbus Crew': ['Lower.com Field', 20371],
  'Colorado Rapids': ["Dick's Sporting Goods Park", 18061],
  'D.C. United': ['Audi Field', 20000],
  'FC Cincinnati': ['TQL Stadium', 26000],
  'FC Dallas': ['Toyota Stadium', 19096],
  'Houston Dynamo': ['Shell Energy Stadium', 22039],
  'Inter Miami': ['Miami Freedom Park', 25000, 0, 'Alternativa: Chase Stadium (21.550)'],
  'LA Galaxy': ['Dignity Health Sports Park', 27000],
  'LAFC': ['BMO Stadium', 22000],
  'Minnesota United': ['Allianz Field', 19400],
  'Nashville SC': ['Geodis Park', 30109],
  'New England Revolution': ['Gillette Stadium', 20000, 0, 'Configuração reduzida MLS;65.878 total'],
  'NYCFC': ['Yankee Stadium', 30321, 0, 'Configuração futebol; Etihad Park previsto para2027'],
  'Orlando City': ['Inter&Co Stadium', 25500],
  'Philadelphia Union': ['Subaru Park', 18500],
  'Portland Timbers': ['Providence Park', 25218],
  'Real Salt Lake': ['America First Field', 20213],
  'Red Bull New York': ['Sports Illustrated Stadium', 25000, 'Red Bull Arena'],
  'SJ Earthquakes': ['PayPal Park', 18000],
  'Seattle Sounders': ['Lumen Field', 37722, 0, 'Configuração MLS;68.740 máxima'],
  'Sporting Kansas City': ["Children's Mercy Park", 18467],
  'Toronto FC': ['BMO Field', 28351, 0, 'Padrão;45.736 expandido'],
  'Vancouver Whitecaps': ['BC Place', 22120, 0, 'Configuração MLS;54.500 máxima'],
};

// clube → chave de venue existente (mantém QID Wikidata, foto P18, cidade, inauguração)
const REUSE = {
  'Chelsea FC': 'Q171458', 'Liverpool FC': 'Q45671', 'Manchester City FC': 'Q48159',
  'Manchester United FC': 'Q83457', 'Tottenham Hotspur FC': 'Q55074091',
  'Athletic Club': 'Q182864', 'Club Atlético de Madrid': 'Q1369687', 'FC Barcelona': 'Q159848',
  'Real Madrid CF': 'Q164027', 'Sevilla FC': 'Q275429',
  'AC Milan': 'Q133566', 'FC Internazionale Milano': 'Q133566',
  'AS Roma': 'Q159884', 'SS Lazio': 'Q159884', // Stadio Olimpico: compartilhado
  'Juventus FC': 'Q62149', 'SSC Napoli': 'Q82709',
  'Bayer 04 Leverkusen': 'Q15663', 'Borussia Dortmund': 'Q150928', 'FC Bayern München': 'Q127429',
  'RB Leipzig': 'Q210466',
  'Sport Lisboa e Benfica': 'Q7875112', 'FC Porto': 'Q271454', 'Sporting Clube de Portugal': 'Q287359',
  'AFC Ajax': 'Q207109', 'PSV': 'Q500972', 'Feyenoord Rotterdam': 'Q330298',
  'Olympique de Marseille': 'Q202150', 'Paris Saint-Germain FC': 'Q193431',
  'Olympique Lyonnais': 'Q8507', 'AS Monaco FC': 'Q318851',
  'CR Flamengo': 'Q155174', 'Fluminense FC': 'Q155174', // Maracanã: compartilhado
  'SE Palmeiras': 'Q4788902', 'SC Corinthians Paulista': 'Q1362236', 'São Paulo FC': 'Q821761',
  'Santos FC': 'Q741755', 'Grêmio FBPA': 'Q655753', 'SC Internacional': 'Q1050224',
  'CA Mineiro': 'Q97177489', 'Botafogo FR': 'Q17489', 'Cruzeiro EC': 'Q910370',
  'CR Vasco da Gama': 'Q721419', 'LA Galaxy': 'Q200684',
};

const slug = (s) => 'v_' + s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const facts = JSON.parse(readFileSync('tools/data/club_facts.json', 'utf8'));

//0) correção: fatos do Monaco estavam no clube contêiner; move para o clube jogável
if (facts.clubs.cl_monaco && !facts.clubs['cl_as-monaco-fc']) {
  facts.clubs['cl_as-monaco-fc'] = facts.clubs.cl_monaco;
  delete facts.clubs.cl_monaco;
  console.log('movido: cl_monaco → cl_as-monaco-fc');
}

//1) fonte documentada
facts._meta.sources.stadiums = {
  label: 'Lista de estádios dos clubes jogáveis — nome oficial + capacidade mais recente (reformas e capacidades parciais em capacityNote) — curadoria do projeto',
  reliability: 'média-alta — valores manuais conferidos um a um; notas de operação parcial preservadas',
  checked: '2026-12-15',
};

//2) aplica a tabela
const byName = new Map(WORLD_DATA.clubs.filter((c) => c.playable && !c.container).map((c) => [c.name, c]));
const missing = [];
let reused = 0, created = 0;
for (const [clubName, [stName, cap, common, capNote]] of Object.entries(TABLE)) {
  const c = byName.get(clubName);
  if (!c) { missing.push(clubName); continue; }
  if (!Number.isInteger(cap) || cap <= 0) throw new Error(`capacidade inválida: ${clubName}`);
  let key = REUSE[clubName];
  if (key) {
    const v = (facts.venues[key] = facts.venues[key] || { name: stName });
    // nome antigo vira commonName quando é outro nome do MESMO estádio (não substring)
    const oldName = v.name;
    v.name = stName;
    if (common) v.commonName = common;
    else if (oldName && oldName !== stName && !stName.toLowerCase().includes(oldName.toLowerCase())) v.commonName = oldName;
    v.capacity = cap;
    if (capNote) v.capacityNote = capNote;
    else delete v.capacityNote;
    v.capSrc = 'stadiums_list';
    reused++;
  } else {
    key = slug(stName);
    if (facts.venues[key] && facts.venues[key].name !== stName) throw new Error(`slug em conflito: ${key}`);
    facts.venues[key] = {
      name: stName, capacity: cap, capSrc: 'stadiums_list',
      ...(common ? { commonName: common } : {}),
      ...(capNote ? { capacityNote: capNote } : {}),
    };
    created++;
  }
  const f = (facts.clubs[c.id] = facts.clubs[c.id] || {});
  f.venue = key;
  delete f.financeOnly; // deixou de ser "só finanças": agora tem estádio documentado
}

if (missing.length) throw new Error('sem match: ' + missing.join(', '));

//3) poda venues não referenciados
const used = new Set(Object.values(facts.clubs).map((f) => f.venue).filter(Boolean));
for (const k of Object.keys(facts.venues)) if (!used.has(k)) delete facts.venues[k];

//4) validações
const playable = [...byName.values()];
const semVenue = playable.filter((c) => !facts.clubs[c.id]?.venue);
if (playable.length !== 159) throw new Error(`esperado159 jogáveis, ${playable.length}`);
if (semVenue.length) throw new Error('sem venue: ' + semVenue.map((c) => c.name).join(', '));
for (const [id, f] of Object.entries(facts.clubs)) {
  if (!facts.venues[f.venue]) throw new Error(`venue ausente ${f.venue} (${id})`);
}
const grupos = {};
for (const [id, f] of Object.entries(facts.clubs)) (grupos[f.venue] ||= []).push(id);
const shared = Object.entries(grupos).filter(([, ids]) => ids.length > 1);
const sharedEsperado = {
  Q133566: ['cl_ac-milan', 'cl_fc-internazionale-milano'],
  Q155174: ['cl_cr-flamengo', 'cl_fluminense-fc'],
  Q159884: ['cl_as-roma', facts.clubs['cl_ss-lazio'] ? 'cl_ss-lazio' : '?'],
};
if (shared.length !== 3) throw new Error('compartilhados !=3: ' + JSON.stringify(shared));
for (const [k, ids] of shared) {
  const got = [...(grupos[k])].sort();
  const want = [...(sharedEsperado[k] || [])].sort();
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`membros ${k}: ${got} != ${want}`);
}

writeFileSync('tools/data/club_facts.json', JSON.stringify(facts, null, 2) + '\n', 'utf8');
console.log(`OK — reutilizadas:${reused} criadas:${created} | venues:${Object.keys(facts.venues).length} | clubs com venue:${Object.values(facts.clubs).filter((f) => f.venue).length} | compartilhados:3`);
