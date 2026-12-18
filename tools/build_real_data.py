#!/usr/bin/env python3
"""
build_real_data.py — monta o mundo REAL do FOOTBALL LEGACY a partir de fontes verificáveis.

Fontes (todas locais, baixadas de repositórios/páginas públicas):
  - tools/data/male_players_22.csv      EA SPORTS FIFA 22 (sofifa) — atributos detalhados, pés, altura, dob, nacionalidade  [snapshot 2021/22]
  - tools/data/sofifa_sample.csv        SoFIFA FC 26 (top 100) — OA, clube, posições, foto, valor  [snapshot 2025/26]
  - tools/data/fc27_top.csv             SoFIFA FC 27 (transcrição das páginas consultadas) — OA/clube atuais  [dez/2026]
  - tools/data/wc26_squads.csv          Rising Transfers — Copa do Mundo 2026 (1363 jogadores, clube ATUAL)  [jun/2026] (CC BY 4.0)
  - tools/data/fpl_gw38.csv             Fantasy Premier League 25/26 — elencos PL atuais  [mai/2026]
  - tools/data/leagues_raw.json         openfootball/football.json + openfootball/brazil — clubes reais 2026/27 (CC0)
  - MLS 2026 (FBref, transcrição)

Regras: NUNCA inventa atleta. Quem não tem fonte atual de clube não recebe clube
inventado (aparece como livre/aguardando). Proveniência por campo fica em `src`.
"""
import csv, json, re, unicodedata, hashlib, os, sys
from collections import defaultdict, Counter

csv.field_size_limit(10 ** 9)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, 'tools', 'data')

# ---------------------------------------------------------------- utilidades
def norm(s):
    s = unicodedata.normalize('NFKD', s or '').encode('ascii', 'ignore').decode().lower()
    s = re.sub(r'[^a-z0-9]+', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()

GENERIC = {'fc','cf','sc','ac','afc','ec','ca','se','cr','sfc','cfc','bc','bsv','tsg','vfl','vfb',
           'vfr','sv','ssc','sd','cd','sk','afc','if','bk','ak','fk','jk','lk','ok','ik','de','do','da','das','el','la','los','cd'}

def ckey(name):
    """Chave canônica de clube para comparação tolerante."""
    toks = norm(name).split()
    while toks and (toks[0] in GENERIC or toks[0].isdigit()):
        toks.pop(0)
    while toks and toks[-1] in GENERIC:
        toks.pop()
    return ' '.join(toks)

# Aliases explícitos: nome-da-fonte -> nome do registro (openfootball/FBref)
ALIASES = {
    'inter': 'inter milan', 'internazionale': 'inter milan',
    'atlético de madrid': 'atlético madrid', 'atletico de madrid': 'atlético madrid',
    'manchester utd': 'manchester united',
    'tottenham hotspur': 'tottenham hotspur', 'spurs': 'tottenham hotspur',
    'wolves': 'wolverhampton wanderers', 'wolverhampton': 'wolverhampton wanderers',
    'brighton & hove albion': 'brighton and hove albion',
    'psv eindhoven': 'psv', 'psv ': 'psv',
    'olympique de marseille': 'marseille', 'marseille': 'marseille',
    'olympique lyonnais': 'lyon', 'lyon': 'lyon',
    'paris saint germain': 'paris saint germain', 'psg': 'paris saint germain',
    'sl benfica': 'benfica', 'sporting cp': 'sporting cp', 'fc porto': 'porto',
    'inter miami cf': 'inter miami',
    'club de foot montreal': 'cf montréal', 'cf montreal': 'cf montréal',
    'new york red bull': 'red bull new york', 'new york red bulls': 'red bull new york',
    'red bull ny': 'red bull new york',
    'los angeles fc': 'lafc', 'lafc': 'lafc',
    'sport club corinthians paulista': 'corinthians', 'sc corinthians paulista': 'corinthians',
    'corinthians paulista': 'corinthians',
    'cr flamengo': 'flamengo', 'flamengo': 'flamengo',
    'se palmeiras': 'palmeiras', 'palmeiras': 'palmeiras',
    'são paulo fc': 'são paulo', 'sao paulo fc': 'sao paulo',
    'grêmio fbpa': 'grêmio', 'gremio fbpa': 'gremio',
    'sc internacional': 'internacional',
    'ca mineiro': 'atlético mineiro', 'atlético clube mineiro': 'atlético mineiro',
    'atlético mineiro': 'atlético mineiro',
    'cr vasco da gama': 'vasco da gama', 'vasco': 'vasco da gama',
    'ec bahia': 'bahia', 'ec vitória': 'vitória', 'vitória': 'vitória',
    'clube do remo': 'remo',
    'sc corinthians': 'corinthians',
    'santos fc': 'santos',
    'botafogo fr': 'botafogo',
    'ca paranaense': 'athletico paranaense', 'athletico paranaense': 'athletico paranaense',
    'paranaense': 'athletico paranaense',
    'athletic mg': 'athletic mg',
    'rb bragantino': 'bragantino', 'red bull bragantino': 'bragantino',
    'fluminense fc': 'fluminense',
    'fortaleza ec': 'fortaleza', 'fortaleza': 'fortaleza',
    'goiás ec': 'goiás', 'goias ec': 'goias',
    'juventude': 'juventude',
    'sport recife': 'sport', 'sport club recife': 'sport',
    'ceará sc': 'ceará', 'ceara sc': 'ceara',
    'america mg': 'américa mg', 'americana mg': 'américa mg',
    'miami': 'inter miami',
    'atlanta united fc': 'atlanta united',
    'toronto fc': 'toronto fc',
    'cf montréal': 'cf montréal',
    'dc united': 'd.c. united',
    'chicago fire fc': 'chicago fire', 'chicago fire football club': 'chicago fire',
    'charlotte fc': 'charlotte fc',
    'nashville sc': 'nashville sc',
    'columbus crew sc': 'columbus crew',
    'real salt lake': 'real salt lake',
    'sporting kc': 'sporting kansas city',
    'san jose earthquakes': 'sj earthquakes',
    'houston dynamo fc': 'houston dynamo',
    'vancouver whitecaps fc': 'vancouver whitecaps',
    'portland timbers': 'portland timbers',
    'minnesota united fc': 'minnesota united',
    'st. louis city sc': 'st. louis city', 'st louis city sc': 'st. louis city',
    'san diego fc': 'san diego fc',
    'new england revolution': 'new england revolution',
    'fc cincinnati': 'fc cincinnati',
    'philadelphia union': 'philadelphia union',
    'colorado rapids': 'colorado rapids',
    'la galaxy': 'la galaxy',
    'fc dallas': 'fc dallas',
    'seattle sounders fc': 'seattle sounders',
    'orlando city sc': 'orlando city', 'orlando city soccer club': 'orlando city',
    'new york city fc': 'nycfc',
    'fc barcelona': 'barcelona', 'barcelona': 'barcelona',
    'real madrid cf': 'real madrid', 'real madrid': 'real madrid',
    'fc bayern münchen': 'bayern münchen', 'bayern munchen': 'bayern münchen',
    'bayern': 'bayern münchen',
    'borussia dortmund': 'dortmund', 'dortmund': 'dortmund',
    'bayer 04 leverkusen': 'leverkusen', 'bayer leverkusen': 'leverkusen',
    'rasenballsport leipzig': 'rb leipzig', 'rb leipzig': 'rb leipzig',
    'juventus fc': 'juventus', 'juventus': 'juventus',
    'ac milan': 'milan', 'milan': 'milan',
    'as roma': 'roma', 'roma': 'roma',
    'ssc napoli': 'napoli', 'napoli': 'napoli',
    'atalanta bc': 'atalanta',
    'internacional': 'internacional',
    'ajax ajax': 'ajax', 'ajax amsterdam': 'ajax',
    'feyenoord rotterdam': 'feyenoord',
    'benfica': 'benfica',
    'liverpool': 'liverpool', 'liverpool fc': 'liverpool',
    'manchester city': 'manchester city', 'man city': 'manchester city',
    'arsenal': 'arsenal', 'arsenal fc': 'arsenal',
    'chelsea': 'chelsea', 'chelsea fc': 'chelsea',
    'newcastle united': 'newcastle united', 'newcastle utd': 'newcastle united',
    'aston villa': 'aston villa', 'avilla': 'aston villa',
    'west ham united': 'west ham', 'west ham utd': 'west ham',
    'brighton': 'brighton and hove albion',
    'crystal palace': 'crystal palace',
    'fulham': 'fulham', 'fulham fc': 'fulham',
    'brentford': 'brentford', 'brentford fc': 'brentford',
    'everton': 'everton', 'everton fc': 'everton',
    'nottingham forest': 'nottingham forest', "nott'm forest": 'nottingham forest',
    'burnley': 'burnley', 'leeds': 'leeds united', 'leeds utd': 'leeds united',
    'ipswich': 'ipswich town', 'coventry': 'coventry city',
    'sunderland': 'sunderland', 'sunderland afc': 'sunderland',
    'wichita?': None,
}

# normaliza chaves e valores do ALIASES para forma ascii (norm())
_ALIASES_RAW = dict(ALIASES)
ALIASES = {}
for _k, _v in _ALIASES_RAW.items():
    ALIASES[norm(_k)] = (norm(_v) if _v else None)
# aliases extras (nomes completos do openfootball -> chave da fonte)
_extra = {
    'sport lisboa e benfica': 'benfica',
    'sporting clube de portugal': 'sporting cp',
    'sporting clube de braga': 'braga',
    'fc internazionale milano': 'inter milan',
    'club atletico de madrid': 'atletico madrid',
    'atletico de madrid': 'atletico madrid',
    'lille osc': 'lille',
    'olimpique de marseille': 'marseille',
    'vitoria guimaraes': 'guimaraes',
    'stade rennais fc 1901': 'rennes',
    'racing club de lens': 'lens',
    'paris saint germain fc': 'paris saint germain',
    'real sociedad de futbol': 'real sociedad',
    'real betis balompié': 'real betis',
    'deportivo alaves': 'alaves',
    'rc celta de vigo': 'celta de vigo',
    'rcd espanyol de barcelona': 'espanyol',
    'athletic club': 'athletic bilbao',
    'real sporting de gijon': 'sporting gijon',
    'hamburger sv': 'hamburg',
    'sv werder bremen': 'werder bremen',
    'borussia monchengladbach': 'gladbach',
    '1 fc koln': 'koln',
    '1 fc union berlin': 'union berlin',
    '1 fsv mainz 05': 'mainz',
    'vfb stuttgart': 'stuttgart',
    'tsg 1899 hoffenheim': 'hoffenheim',
    'fc augsburg': 'augsburg',
    'sc freiburg': 'freiburg',
    'fc schalke 04': 'schalke',
    'ac milan': 'milan',
    'as roma': 'roma',
    'ssc napoli': 'napoli',
    'atalanta bc': 'atalanta',
    'bologna fc 1909': 'bologna',
    'cagliari calcio': 'cagliari',
    'us lecce': 'lecce',
    'us sassuolo calcio': 'sassuolo',
    'parma calcio 1913': 'parma',
    'frosinone calcio': 'frosinone',
    'hellas verona fc': 'verona',
    'genoa cfc': 'genoa',
    'acf fiorentina': 'fiorentina',
    'ss lazio': 'lazio',
    'torino fc': 'torino',
    'juventus fc': 'juventus',
    'inter miami cf': 'inter miami',
    'club de foot montreal': 'cf montreal',
    'red bull new york': 'red bull new york',
    'new york red bulls': 'red bull new york',
    'nyFC': 'nycfc',
    'new york city fc': 'nycfc',
    'sporting kc': 'sporting kansas city',
    'sj earthquakes': 'sj earthquakes',
    'san jose earthquakes': 'sj earthquakes',
    'st louis city': 'st louis city',
    'st. louis city': 'st louis city',
    'colorado rapids': 'colorado rapids',
    'new england revolution': 'new england revolution',
    'atlanta united fc': 'atlanta united',
    'dc united': 'dc united',
    'd.c. united': 'dc united',
    'chicago fire fc': 'chicago fire',
    'chicago fire football club': 'chicago fire',
    'cf montreal': 'cf montreal',
    'vancouver whitecaps fc': 'vancouver whitecaps',
    'seattle sounders fc': 'seattle sounders',
    'portland timbers': 'portland timbers',
    'minnesota united fc': 'minnesota united',
    'houston dynamo fc': 'houston dynamo',
    'real salt lake': 'real salt lake',
    'fc dallas': 'fc dallas',
    'la galaxy': 'la galaxy',
    'los angeles fc': 'lafc',
    'charlotte fc': 'charlotte fc',
    'nashville sc': 'nashville sc',
    'fc cincinnati': 'fc cincinnati',
    'philadelphia union': 'philadelphia union',
    'orlando city sc': 'orlando city',
    'orlando city soccer club': 'orlando city',
    'columbus crew sc': 'columbus crew',
    'toronto fc': 'toronto fc',
    'austin fc': 'austin fc',
    'san diego fc': 'san diego fc',
    'atlanta united': 'atlanta united',
    'new england': 'new england revolution',
    'leeds': 'leeds united',
    'leeds utd': 'leeds united',
    'wolves': 'wolverhampton wanderers',
    'tottenham': 'tottenham hotspur',
    'spurs': 'tottenham hotspur',
    'man utd': 'manchester united',
    'manchester utd': 'manchester united',
    'newcastle utd': 'newcastle united',
    'west ham utd': 'west ham',
    'nottingham forest': 'nottingham forest',
    "nott'm forest": 'nottingham forest',
    'brighton': 'brighton and hove albion',
    'brighton & hove albion': 'brighton and hove albion',
    'wolverhampton': 'wolverhampton wanderers',
    'psv eindhoven': 'psv',
    'az': 'az alkmaar',
    'fc twente 65': 'twente',
    "fc twente '65": 'twente',
    'feyenoord rotterdam': 'feyenoord',
    'ajax ajax': 'ajax',
    'sbv excelsior': 'excelsior',
    'nec nijmegen': 'nec',
    'willem ii tilburg': 'willem ii',
    'ado den haag': 'ado den haag',
    'sc cambuur-leeuwarden': 'cambuur',
    'telstar 1963': 'telstar',
    'cd nacional': 'nacional',
    'cf estrela da amadora': 'estrela',
    'cs maritimo': 'maritimo',
    'casa pia ac': 'casa pia',
    'fc alverca': 'alverca',
    'fc famalicao': 'famalicao',
    'gd estoril praia': 'estoril',
    'rio ave fc': 'rio ave',
    'academico de viseu fc': 'viseu',
    'vitoria guimaraes': 'guimaraes',
    'botafogo fr': 'botafogo',
    'ca mineiro': 'atletico mineiro',
    'atlético clube mineiro': 'atletico mineiro',
    'ca paranaense': 'athletico paranaense',
    'cr vasco da gama': 'vasco da gama',
    'chapecoense af': 'chapecoense',
    'clube do remo': 'remo',
    'coritiba fbc': 'coritiba',
    'cruzeiro ec': 'cruzeiro',
    'ec bahia': 'bahia',
    'ec vitoria': 'vitoria',
    'fluminense fc': 'fluminense',
    'gremio fbpa': 'gremio',
    'sc internacional': 'internacional',
    'se palmeiras': 'palmeiras',
    'sao paulo fc': 'sao paulo',
    'sc corinthians paulista': 'corinthians',
    'sport club corinthians paulista': 'corinthians',
    'santos fc': 'santos',
    'rb bragantino': 'bragantino',
    'atletico goianiense': 'atletico goianiense',
    'goias ec': 'goias',
    'fortaleza ec': 'fortaleza',
    'sport recife': 'sport',
    'sport club recife': 'sport',
    'ceara sc': 'ceara',
    'america mg': 'america mg',
    'atletico tolimense': 'atletico tolimense',
    'sport-club freiburg': 'freiburg',
    'sport club freiburg': 'freiburg',
    'toulouse football club': 'toulouse',
    'stade rennais fc 1901': 'rennes',
    'stade rennais': 'rennes',
    'u s sassuolo calcio': 'sassuolo',
    'torino f c': 'torino',
    'athletic club de bilbao': 'athletic bilbao',
    'levante union deportiva': 'levante ud',
    'levante unión deportiva': 'levante ud',
    'rayo vallecano': 'rayo vallecano de madrid',
    'losc lille': 'lille',
    'estac troyes': 'es troyes',
    'clube sport maritimo': 'maritimo',
    'futebol clube de famalicao': 'famalicao',
    'associacao chapecoense de futebol': 'chapecoense',
    'vitoria de guimaraes': 'guimaraes',
    'clube atletico mineiro': 'atletico mineiro',
    'club athletico paranaense': 'athletico paranaense',
    'atletico clube goianiense': 'atletico goianiense',
    'cd nacional': 'nacional',
    'nacional': 'nacional',
    'nec nijmegen': 'nec',
    'nec': 'nec',
    'sparta rotterdam': 'sparta rotterdam',
    'go ahead eagles': 'go ahead eagles',
    'heracles almelo': 'heracles',
    'pzc excelsior': 'excelsior',
    'sbv excelsior': 'excelsior',
    'fortuna sittard': 'fortuna sittard',
    'rkc waalwijk': 'rkc waalwijk',
    'nec b': 'nec',
    'fc twente': 'twente',
    'twente': 'twente',
    'az alkmaar': 'az alkmaar',
    'sc cambuur': 'cambuur',
    'cambuur lee uwarden': 'cambuur',
    'telstar': 'telstar',
    'ado den haag': 'ado den haag',
    'gv vv': 'gvvv',
    'fc dordrecht': 'dordrecht',
    'jong ajax': 'jong ajax',
    'jong psv': 'jong psv',
    'jong az': 'jong az',
    'de graafschap': 'de graafschap',
    'fc emmen': 'emmen',
    'helmond sport': 'helmond sport',
    'mvv maastricht': 'maastricht',
    'fc volendam': 'volendam',
    'rkc': 'rkc waalwijk',
    'almere city fc': 'almere city',
    'fc oss': 'oss',
    'top oss': 'oss',
    'dordrecht': 'dordrecht',
    'vvv venlo': 'vvv venlo',
    'nac breda': 'nac breda',
    'fortuna sittard sittard': 'fortuna sittard',
    'sbv excelsior rotterdam': 'excelsior',
    'sparta': 'sparta rotterdam',
    'pec zwolle': 'zwolle',
    'go ahead eagles deventer': 'go ahead eagles',
    'heracles': 'heracles',
    'az': 'az alkmaar',
    'fc utrecht': 'utrecht',
    'fc groningen': 'groningen',
    'heerenveen': 'heerenveen',
    'willem ii': 'willem ii',
    'nec nijmegen nec': 'nec',
    'borussia monchengladbach': 'gladbach',
    'borussia mg': 'gladbach',
    'sv elversberg': 'elversberg',
    'sv 07 elversberg': 'elversberg',
    '1 fc koln': 'koln',
    'fc koln': 'koln',
    'hannover 96': 'hannover',
    'karlsruher sc': 'karlsruher',
    '1 fc nurnberg': 'nurnberg',
    '1. fc nürnberg': 'nurnberg',
    'fortuna dusseldorf': 'fortuna dusseldorf',
    'preston': 'preston north end',
    'st mirren': 'st mirren',
    'hibernian': 'hibernian',
    'heart of midlothian': 'hearts',
    'dundee united': 'dundee united',
    'ross county': 'ross county',
    'kilmarnock': 'kilmarnock',
    'livingston': 'livingston',
    'st johnstone': 'st johnstone',
    'motherwell': 'motherwell',
    'aberdeen': 'aberdeen',
    'celtic': 'celtic',
    'rangers': 'rangers',
    'fc celtic': 'celtic',
    'parma calcio 1913': 'parma',
    'calcio lecce': 'lecce',
    'us lecce': 'lecce',
    'cagliari calcio': 'cagliari',
    'hellas verona': 'verona',
    'hellas verona fc': 'verona',
    'genoa cfc': 'genoa',
    'acf fiorentina': 'fiorentina',
    'ss lazio': 'lazio',
    'bologna fc 1909': 'bologna',
    'como 1907': 'como',
    'frosinone calcio': 'frosinone',
    'us sassuolo': 'sassuolo',
    'ac monza': 'monza',
    'us salernitana': 'salernitana',
    'spezia calcio': 'spezia',
    'venezia fc': 'venezia',
    'empoli fc': 'empoli',
    'lecce': 'lecce',
    'cagliari': 'cagliari',
    'torino': 'torino',
    'sassuolo': 'sassuolo',
    'bologna': 'bologna',
    'genoa': 'genoa',
    'fiorentina': 'fiorentina',
    'lazio': 'lazio',
    'verona': 'verona',
    'parma': 'parma',
    'como': 'como',
    'frosinone': 'frosinone',
    'salernitana': 'salernitana',
    'spezia': 'spezia',
    'venezia': 'venezia',
    'empoli': 'empoli',
    'monza': 'monza',
    'real racing club': 'racing santander',
    'racing santander': 'racing santander',
    'deportivo la coruna': 'deportivo la coruna',
    'rc deportivo la coruna': 'deportivo la coruna',
    'real sociedad de futbol': 'real sociedad',
    'real betis balompi': 'real betis',
    'rcd espanyol': 'espanyol',
    'rcd espanyol de barcelona': 'espanyol',
    'celta de vigo': 'celta de vigo',
    'rc celta': 'celta de vigo',
    'getafe cf': 'getafe',
    'elche cf': 'elche',
    'ca osasuna': 'osasuna',
    'ud las palmas': 'las palmas',
    'real valladolid cf': 'valladolid',
    'real oviedo': 'oviedo',
    'cd leganes': 'leganes',
    'gd estoril praia': 'estoril',
    'estoril praia': 'estoril',
    'rio ave fc': 'rio ave',
    'casa pia ac': 'casa pia',
    'cf estrela da amadora': 'estrela',
    'fc alverca': 'alverca',
    'academico de viseu': 'viseu',
    'cd nacional': 'nacional',
    'moreirense fc': 'moreirense',
    'gd chaves': 'chaves',
    'fc penafiel': 'penafiel',
    'gil vicente fc': 'gil vicente',
    'sc farense': 'farense',
    'fc porto b': 'porto b',
    'sporting b': 'sporting b',
    'sevilla fc': 'sevilla',
    'valencia cf': 'valencia',
    'villarreal cf': 'villarreal',
    'athletic bilbao': 'athletic bilbao',
    'ca osasuna': 'osasuna',
    'getafe': 'getafe',
    'elche': 'elche',
    'las palmas': 'las palmas',
    'valladolid': 'valladolid',
    'leganes': 'leganes',
    'oviedo': 'oviedo',
    'alaves': 'alaves',
    'espanyol': 'espanyol',
    'racing santander': 'racing santander',
    'levante': 'levante ud',
    'levante ud': 'levante ud',
    'deportivo la coruna': 'deportivo la coruna',
    'málaga cf': 'malaga',
    'malaga cf': 'malaga',
    'malaga': 'malaga',
    'real zaragoza': 'zaragoza',
    'sporting gijon': 'sporting gijon',
    'real sporting de gijon': 'sporting gijon',
    'cd tenerife': 'tenerife',
    'real burgos': 'burgos',
    'sd eibar': 'eibar',
    'real oviedo': 'oviedo',
    'bordeaux': 'bordeaux',
    'saint-etienne': 'saint-etienne',
    'saint etienne': 'saint-etienne',
    'as saint-etienne': 'saint-etienne',
    'fc metz': 'metz',
    'afc ajaccio': 'ajaccio',
    'ac ajaccio': 'ajaccio',
    'havre ac': 'le havre',
    'le havre ac': 'le havre',
    'fc nantes': 'nantes',
    'stade brestois 29': 'brest',
    'paris fc': 'paris fc',
    'fc lorient': 'lorient',
    'angers sco': 'angers',
    'toulouse fc': 'toulouse',
    'clermont foot': 'clermont',
    'montpellier hsc': 'montpellier',
    'rc strasbourg alsace': 'strasbourg',
    'racing club de lens': 'lens',
    'ogc nice': 'nice',
    'asm monaco': 'monaco',
    'as monaco': 'monono'
}
for _k, _v in _extra.items():
    ALIASES[norm(_k)] = norm(_v)

def club_canon(name):
    n = norm(name)
    if n in ALIASES:
        a = ALIASES[n]
        return ckey(a) if a else None
    c = ckey(name)
    if c in ALIASES:
        a = ALIASES[c]
        return ckey(a) if a else None
    return c

# ---------------------------------------------------------------- ligas reais
LEAGUES = [
    {'id': 'eng', 'name': 'Premier League', 'country': 'eng', 'tier': 1, 'file': 'en.1'},
    {'id': 'esp', 'name': 'LaLiga',        'country': 'esp', 'tier': 1, 'file': 'es.1'},
    {'id': 'ita', 'name': 'Serie A',       'country': 'ita', 'tier': 1, 'file': 'it.1'},
    {'id': 'ger', 'name': 'Bundesliga',    'country': 'ger', 'tier': 1, 'file': 'de.1'},
    {'id': 'fra', 'name': 'Ligue 1',       'country': 'fra', 'tier': 1, 'file': 'fr.1'},
    {'id': 'por', 'name': 'Primeira Liga', 'country': 'por', 'tier': 1, 'file': 'pt.1'},
    {'id': 'ned', 'name': 'Eredivisie',    'country': 'ned', 'tier': 1, 'file': 'nl.1'},
    {'id': 'bra', 'name': 'Brasileirão Série A', 'country': 'bra', 'tier': 1, 'file': 'br.1'},
    {'id': 'brb', 'name': 'Brasileirão Série B', 'country': 'bra', 'tier': 2, 'file': 'br.2'},
    {'id': 'mls', 'name': 'Major League Soccer', 'country': 'usa', 'tier': 1, 'file': None},
]

MLS_EAST = ['Nashville SC','Inter Miami','New England Revolution','Chicago Fire','Charlotte FC',
            'Philadelphia Union','Columbus Crew','Orlando City','FC Cincinnati','Red Bull New York',
            'NYCFC','Toronto FC','Atlanta United','D.C. United','CF Montréal']
MLS_WEST = ['Vancouver Whitecaps','FC Dallas','St. Louis City','SJ Earthquakes','Houston Dynamo',
            'LAFC','Portland Timbers','Seattle Sounders','Real Salt Lake','Minnesota United',
            'LA Galaxy','Colorado Rapids','San Diego FC','Austin FC','Sporting Kansas City']

# ---------------------------------------------------------------- países (PT-BR)
# code3: nome em PT-BR, emoji de bandeira, força (tier cosmético de estilo IA)
NATIONS = {
 'BRA':('Brasil','🇧🇷',1.00),'ARG':('Argentina','🇦🇷',0.99),'FRA':('França','🇫🇷',0.99),
 'ENG':('Inglaterra','🏴󠁧󠁢󠁥󠁮󠁧󠁿',0.98),'ESP':('Espanha','🇪🇸',0.98),'GER':('Alemanha','🇩🇪',0.98),
 'ITA':('Itália','🇮🇹',0.96),'POR':('Portugal','🇵🇹',0.95),'NED':('Holanda','🇳🇱',0.95),
 'BEL':('Bélgica','🇧🇪',0.94),'CRO':('Croácia','🇭🇷',0.92),'URU':('Uruguai','🇺🇾',0.92),
 'MAR':('Marrocos','🇲🇦',0.90),'USA':('Estados Unidos','🇺🇸',0.88),'MEX':('México','🇲🇽',0.88),
 'COL':('Colômbia','🇨🇴',0.89),'CHI':('Chile','🇨🇱',0.85),'ECU':('Equador','🇪🇨',0.85),
 'PAR':('Paraguai','🇵🇾',0.83),'PER':('Peru','🇵🇪',0.82),'BOL':('Bolívia','🇧🇴',0.78),
 'VEN':('Venezuela','🇻🇪',0.80),'RSA':('África do Sul','🇿🇦',0.82),'SEN':('Senegal','🇸🇳',0.87),
 'NGA':('Nigéria','🇳🇬',0.86),'CMR':('Camarões','🇨🇲',0.84),'GHA':('Gana','🇬🇭',0.83),
 'CIV':('Costa do Marfim','🇨🇮',0.85),'EGY':('Egito','🇪🇬',0.84),'ALG':('Argélia','🇩🇿',0.84),
 'TUN':('Tunísia','🇹🇳',0.82),'JPN':('Japão','🇯🇵',0.86),'KOR':('Coreia do Sul','🇰🇷',0.85),
 'AUS':('Austrália','🇦🇺',0.83),'IRN':('Irã','🇮🇷',0.82),'KSA':('Arábia Saudita','🇸🇦',0.80),
 'QAT':('Catar','🇶🇦',0.76),'UAE':('Emirados Árabes','🇦🇪',0.74),'TUR':('Turquia','🇹🇷',0.86),
 'SUI':('Suíça','🇨🇭',0.88),'AUT':('Áustria','🇦🇹',0.87),'DEN':('Dinamarca','🇩🇰',0.87),
 'SWE':('Suécia','🇸🇪',0.85),'NOR':('Noruega','🇳🇴',0.87),'POL':('Polônia','🇵🇱',0.85),
 'SRB':('Sérvia','🇷🇸',0.85),'UKR':('Ucrânia','🇺🇦',0.84),'RUS':('Rússia','🇷🇺',0.84),
 'CZE':('Tchéquia','🇨🇿',0.84),'ROU':('Romênia','🇷🇴',0.82),'HUN':('Hungria','🇭🇺',0.82),
 'GRE':('Grécia','🇬🇷',0.82),'SCO':('Escócia','🏴󠁧󠁢󠁳󠁣󠁴󠁿',0.84),'IRL':('Irlanda','🇮🇪',0.80),
 'WAL':('País de Gales','🏴󠁧󠁢󠁷󠁬󠁳󠁿',0.82),'NIR':('Irlanda do Norte','🇬🇧',0.76),
 'ISL':('Islândia','🇮🇸',0.76),'FIN':('Finlândia','🇫🇮',0.76),'SVK':('Eslováquia','🇸🇰',0.79),
 'SVN':('Eslovênia','🇸🇮',0.83),'BUL':('Bulgária','🇧🇬',0.78),'ISR':('Israel','🇮🇱',0.78),
 'GEO':('Geórgia','🇬🇪',0.83),'ARM':('Armênia','🇦🇲',0.76),'AZE':('Azerbaijão','🇦🇿',0.74),
 'KAZ':('Cazaquistão','🇰🇿',0.74),'UZB':('Uzbequistão','🇺🇿',0.76),'CHN':('China','🇨🇳',0.76),
 'IND':('Índia','🇮🇳',0.70),'THA':('Tailândia','🇹🇭',0.72),'VIE':('Vietnã','🇻🇳',0.72),
 'PHI':('Filipinas','🇵🇭',0.68),'INA':('Indonésia','🇮🇩',0.70),'MAS':('Malásia','🇲🇾',0.70),
 'SIN':('Singapura','🇸🇬',0.66),'IRQ':('Iraque','🇮🇶',0.76),'SYR':('Síria','🇸🇾',0.72),
 'JOR':('Jordânia','🇯🇴',0.72),'OMA':('Omã','🇴🇲',0.70),'KUW':('Kuwait','🇰🇼',0.68),
 'BHR':('Bahrein','🇧🇭',0.68),'PAN':('Panamá','🇵🇦',0.76),'CRC':('Costa Rica','🇨🇷',0.76),
 'JAM':('Jamaica','🇯🇲',0.74),'HON':('Honduras','🇭🇳',0.72),'GUA':('Guatemala','🇬🇹',0.70),
 'SLV':('El Salvador','🇸🇻',0.68),'NIC':('Nicarágua','🇳🇮',0.66),'CUB':('Cuba','🇨🇺',0.68),
 'HAI':('Haiti','🇭🇹',0.66),'TRI':('Trinidad e Tobago','🇹🇹',0.68),'CAN':('Canadá','🇨🇦',0.84),
 'NZL':('Nova Zelândia','🇳🇿',0.72),'PNG':('Papua-Nova Guiné','🇵🇬',0.60),'SOL':('Ilhas Salomão','🇸🇧',0.58),
 'VAN':('Vanuatu','🇻🇺',0.58),'FIJ':('Fiji','🇫🇯',0.58),'TAH':('Taiti','🇵🇫',0.58),
 'NZ':('Nova Zelândia','🇳🇿',0.72),
 'GBR':('Grã-Bretanha','🇬🇧',0.90),
 'COD':('RDC','🇨🇩',0.80),'MLI':('Mali','🇲🇱',0.82),'BFA':('Burkina Faso','🇧🇫',0.79),
 'GUI':('Guiné','🇬🇳',0.79),'GNB':('Guiné-Bissau','🇬🇼',0.74),'CPV':('Cabo Verde','🇨🇻',0.76),
 'SLE':('Serra Leoa','🇸🇱',0.68),
 'DOM':('República Dominicana','🇩🇴',0.46),'LUX':('Luxemburgo','🇱🇺',0.34),
 'MTQ':('Martinique','🇲🇶',0.40),'COG':('Congo','🇨🇬',0.44),
 'GLP':('Guadeloupe','🇬🇱',0.44),'GAM':('Gâmbia','🇬🇲',0.72),
 'MOZ':('Moçambique','🇲🇿',0.74),'ZAM':('Zâmbia','🇿🇲',0.76),'ZIM':('Zimbábue','🇿🇼',0.74),
 'UGA':('Uganda','🇺🇬',0.72),'KEN':('Quênia','🇰🇪',0.73),'ETH':('Etiópia','🇪🇹',0.70),
 'BDI':('Burundi','🇧🇮',0.68),'RWA':('Ruanda','🇷🇼',0.68),'TAN':('Tanzânia','🇹🇿',0.71),
 'CGO':('Congo','🇨🇬',0.74),'GAB':('Gabão','🇬🇦',0.74),'EQG':('Guiné Equatorial','🇬🇶',0.74),
 'TOG':('Togo','🇹🇬',0.74),'BEN':('Benim','🇧🇯',0.72),'NIG':('Níger','🇳🇪',0.68),
 'CHA':('Chade','🇹🇩',0.68),'MAD':('Madagascar','🇲🇬',0.70),'MRI':('Maurício','🇲🇺',0.66),
 'COM':('Comores','🇰🇲',0.66),'LES':('Lesoto','🇱🇸',0.66),'SWZ':('Essuatíni','🇸🇿',0.66),
 'BOT':('Botsuana','🇧🇼',0.66),'NAM':('Namíbia','🇳🇦',0.68),'RSA2':('África do Sul','🇿🇦',0.82),
 'ANG':('Angola','🇦🇴',0.76),'GNQ':('Guiné Equatorial','🇬🇶',0.74),
 'BRU':('Brunei','🇧🇳',0.58),'LAO':('Laos','🇱🇦',0.60),'MYA':('Mianmar','🇲🇲',0.62),
 'BAN':('Bangladesh','🇧🇩',0.62),'PAK':('Paquistão','🇵🇰',0.66),'SRI':('Sri Lanka','🇱🇰',0.62),
 'NEP':('Nepal','🇳🇵',0.60),'TLS':('Timor-Leste','🇹🇱',0.60),'MDV':('Maldivas','🇲🇻',0.58),
 'PLE':('Palestina','🇵🇸',0.70),'LIB':('Líbano','🇱🇧',0.70),'YEM':('Iêmen','🇾🇪',0.64),
 'AFG':('Afeganistão','🇦🇫',0.62),'TKM':('Turcomenistão','🇹🇲',0.66),'KGZ':('Quirguistão','🇰🇬',0.66),
 'TJK':('Tajiquistão','🇹🇯',0.64),'HKG':('Hong Kong','🇭🇰',0.62),'TPE':('Taiwan','🇹🇼',0.64),
 'PRK':('Coreia do Norte','🇰🇵',0.70),'MGL':('Mongólia','🇲🇳',0.60),
 'AND':('Andorra','🇦🇩',0.60),'SMR':('San Marino','🇸🇲',0.56),'GIB':('Gibraltar','🇬🇮',0.56),
 'LIE':('Liechtenstein','🇱🇮',0.56),'MLT':('Malta','🇲🇹',0.62),'CYP':('Chipre','🇨🇾',0.66),
 'EST':('Estônia','🇪🇪',0.68),'LVA':('Letônia','🇱🇻',0.68),'LTU':('Lituânia','🇱🇹',0.68),
 'BLR':('Bielorrússia','🇧🇾',0.72),'MDA':('Moldávia','🇲🇩',0.70),'ALB':('Albânia','🇦🇱',0.74),
 'MKD':('Macedônia do Norte','🇲🇰',0.72),'BIH':('Bósnia','🇧🇦',0.78),'MNE':('Montenegro','🇲🇪',0.74),
 'KOS':('Kosovo','🇽🇰',0.74),'GUA2':('Guatemala','🇬🇹',0.70),
 'CHN2':('China','🇨🇳',0.76),'TPE2':('Taiwan','🇹🇼',0.64),
 'CUB2':('Cuba','🇨🇺',0.68),'BER':('Bermuda','🇧🇲',0.58),'PUR':('Porto Rico','🇵🇷',0.62),
 'SKN':('São Cristóvão e Nevis','🇰🇳',0.60),'LCA':('Santa Lúcia','🇱🇨',0.60),
 'GRD':('Granada','🇬🇩',0.60),'DMA':('Dominica','🇩🇲',0.60),'ATG':('Antígua e Barbuda','🇦🇬',0.60),
 'VGB':('Ilhas Virgens Britânicas','🇻🇬',0.56),'CUW':('Curaçao','🇨🇼',0.64),
 'ARU':('Aruba','🇦🇼',0.62),'GUF':('Guiana Francesa','🇬🇫',0.64),'SUR':('Suriname','🇸🇷',0.64),
 'GUY':('Guiana','🇬🇾',0.64),'BLZ':('Belize','🇧🇿',0.62),
 'MLT2':('Malta','🇲🇹',0.62),
 'CAF':('República Centro-Africana','🇨🇫',0.62),'MTN':('Mauritânia','🇲🇷',0.66),
 'OUT':('Internacional','🌍',0.80),
}

# Códigos alternativos de nacionalidade usados pelas fontes fc27/wc26 → código NATIONS
# (ex.: fc27 manda URY/NLD/PRT/DEU/CHE; wc26 manda DZA/HTI/PRY/ZAF — sem o alias o
#  jogador caía em nat=OUT mesmo sendo nacionalidade real resolvível)
ALT3 = {'CHE':'SUI','DEU':'GER','NLD':'NED','PRT':'POR','URY':'URU',
        'DZA':'ALG','HTI':'HAI','PRY':'PAR','ZAF':'RSA'}

# Fallback de cores por clube (cosmético para emblema original — cores reais quando conhecidas)
CLUB_COLORS = {
    'real madrid': ('#ffffff', '#febe10'),
    'barcelona': ('#a50044', '#004d98'),
    'atlético madrid': ('#cb3524', '#ffffff'),
    'athletic club': ('#ee2523', '#ffffff'),
    'sevilla': ('#ffffff', '#d81140'),
    'real betis': ('#00954c', '#ffffff'),
    'villarreal': ('#ffe667', '#005187'),
    'valencia': ('#ffffff', '#ee3524'),
    'real sociedad': ('#0067b1', '#ffffff'),
    'girona': ('#ffffff', '#cd2534'),
    'arsenal': ('#ef0107', '#ffffff'),
    'chelsea': ('#034694', '#ffffff'),
    'manchester city': ('#6cabdd', '#1c2c5b'),
    'manchester united': ('#da291c', '#fbe122'),
    'liverpool': ('#c8102e', '#00b2a9'),
    'tottenham hotspur': ('#ffffff', '#132257'),
    'newcastle united': ('#241f20', '#ffffff'),
    'aston villa': ('#95bfe5', '#670e36'),
    'brighton and hove albion': ('#0057b8', '#ffcd00'),
    'west ham': ('#7a263a', '#1bb1e7'),
    'crystal palace': ('#1b458f', '#c4122e'),
    'everton': ('#003399', '#ffffff'),
    'leeds united': ('#ffffff', '#f9eb02'),
    'leicester city': ('#003090', '#fdb913'),
    'bayern münchen': ('#dc052d', '#ffffff'),
    'dortmund': ('#fde100', '#000000'),
    'leverkusen': ('#e32221', '#000000'),
    'rb leipzig': ('#dd0741', '#001f47'),
    'wolfsburg': ('#65b32e', '#ffffff'),
    'eintracht frankfurt': ('#000000', '#e1000f'),
    'stuttgart': ('#ffffff', '#e32219'),
    'werder bremen': ('#1d9053', '#ffffff'),
    'schalke 04': ('#004b93', '#ffffff'),
    'hamburg': ('#ffffff', '#0a3f86'),
    'koln': ('#ed1c24', '#ffffff'),
    'paris saint germain': ('#004170', '#da291c'),
    'marseille': ('#2faee0', '#ffffff'),
    'lyon': ('#ffffff', '#da291c'),
    'monaco': ('#e51b22', '#ffffff'),
    'lille': ('#e01e13', '#ffffff'),
    'rennes': ('#e2001a', '#000000'),
    'lens': ('#ffdd00', '#e2001a'),
    'nantes': ('#fbdf00', '#00954c'),
    'inter milan': ('#0068a8', '#000000'),
    'milan': ('#fb090b', '#000000'),
    'juventus': ('#ffffff', '#000000'),
    'napoli': ('#12a0d7', '#ffffff'),
    'roma': ('#8e1f2f', '#f0bc42'),
    'atalanta': ('#1d71b8', '#000000'),
    'lazio': ('#87d8f7', '#ffffff'),
    'fiorentina': ('#592c82', '#ffffff'),
    'torino': ('#8a1538', '#ffffff'),
    'bologna': ('#1a2f48', '#a41e34'),
    'benfica': ('#e30613', '#ffffff'),
    'porto': ('#0055a5', '#ffffff'),
    'sporting cp': ('#008057', '#ffffff'),
    'braga': ('#e30613', '#ffffff'),
    'feyenoord': ('#e30613', '#ffffff'),
    'ajax': ('#d2122e', '#ffffff'),
    'psv': ('#ed1c24', '#ffffff'),
    'az alkmaar': ('#e30613', '#ffffff'),
    'flamengo': ('#c52613', '#000000'),
    'palmeiras': ('#006437', '#ffffff'),
    'corinthians': ('#000000', '#ffffff'),
    'são paulo': ('#ffffff', '#e30613'),
    'santos': ('#ffffff', '#000000'),
    'grêmio': ('#0d80bf', '#ffffff'),
    'internacional': ('#e30613', '#ffffff'),
    'atlético mineiro': ('#000000', '#ffffff'),
    'botafogo': ('#000000', '#ffffff'),
    'fluminense': ('#7a1f3d', '#00613c'),
    'vasco da gama': ('#000000', '#ffffff'),
    'bahia': ('#005ba9', '#ffffff'),
    'sport': ('#000000', '#e30613'),
    'fortaleza': ('#005ba9', '#ffffff'),
    'bragantino': ('#ffffff', '#e30613'),
    'athletico paranaense': ('#c8102e', '#000000'),
    'cruzeiro': ('#005ba9', '#ffffff'),
    'inter miami': ('#f7b5cd', '#231f20'),
    'la galaxy': ('#00245d', '#fdb913'),
    'lafc': ('#000000', '#c39e6d'),
    'seattle sounders': ('#5d9732', '#005595'),
    'portland timbers': ('#00482b', '#d69a00'),
    'vancouver whitecaps': ('#002f6c', '#ffffff'),
    'fc dallas': ('#bf0d3e', '#002f6c'),
    'houston dynamo': ('#f68a1f', '#000000'),
    'austin fc': ('#00b140', '#000000'),
    'nashville sc': ('#ece83d', '#001e3e'),
    'atlanta united': ('#80000a', '#a19060'),
    'toronto fc': ('#e2001a', '#000000'),
    'columbus crew': ('#fff200', '#000000'),
    'orlando city': ('#61259e', '#ffffff'),
    'new york city fc': ('#6caddf', '#041e42'),
    'red bull new york': ('#e2001a', '#ffffff'),
    'new england revolution': ('#0a2240', '#e2001a'),
    'philadelphia union': ('#071b2c', '#b19b69'),
    'chicago fire': ('#000000', '#e2001a'),
    'dc united': ('#000000', '#e2001a'),
    'cf montréal': ('#0033a0', '#e2001a'),
    'charlotte fc': ('#007f3e', '#1b1b1b'),
    'fc cincinnati': ('#f05323', '#003366'),
    'st. louis city': ('#cb2f40', '#00579d'),
    'san diego fc': ('#0d213f', '#c39e6d'),
    'real salt lake': ('#ba1832', '#1b2d5c'),
    'colorado rapids': ('#862633', '#ffffff'),
    'minnesota united': ('#52545c', '#8cd2f4'),
    'sporting kansas city': ('#005ba9', '#ffffff'),
    'trabzonspor': ('#7e1212', '#5ab0e6'),
    'al nassr': ('#ffd700', '#005ba9'),
    'al hilal': ('#005ba9', '#ffffff'),
    'boca juniors': ('#001a5e', '#ffd700'),
    'river plate': ('#ffffff', '#e2001a'),
}

def club_colors(name):
    c = CLUB_COLORS.get(ckey(name)) or CLUB_COLORS.get(norm(name))
    if isinstance(c, tuple):
        return {'primary': c[0], 'secondary': c[1]}
    h = int(hashlib.md5(ckey(name).encode()).hexdigest(), 16)
    pal = [('#1e3a8a','#f8fafc'),('#7f1d1d','#fbbf24'),('#14532d','#f8fafc'),
           ('#3b0764','#c4b5fd'),('#0f172a','#f59e0b'),('#0c4a6e','#f97316'),
           ('#831843','#fce7f3'),('#365314','#fde047')]
    p = pal[h % len(pal)]
    return {'primary': p[0], 'secondary': p[1]}

# ---------------------------------------------------------------- leitura das fontes
def read_csv(path, delim=',', enc='utf-8-sig'):
    with open(path, encoding=enc, newline='') as f:
        return list(csv.DictReader(f, delimiter=delim))

def apply_doc_attrs(data, league, csv_name, src_tag, wf_key_map=None, wf_file='wf_laliga.json'):
    """Sobrepõe atributos do documento do usuário sobre os jogadores de uma liga
    (CSV em tools/data/: 324 linhas × 22 atributos + geral + disciplina +
    agressividade + posicao). Idempotente e determinística.

    Jogador é casado por nome exato ou por subconjunto de tokens (nomes abreviados
    no doc, ex.: 'Marcus Thuram' × 'Marcus Lilian Thuram-Ulien'; hífens contam
    como separador). Só aceita correspondência única.

    Posições SÓ são aplicadas quando há `wf_key_map` (fonte worldfootball com a
    linha GK/DF/MF/FW), pela regra segura da análise jogo × wf × doc:
      1. mesma posição → nada;
      2. mesma LINHA (ex.: ST→LW, CB→RB, CM→DM) → aplica o documento
         (mantém a estrutura dos elencos e alinha o OVR ao 'geral' do doc);
      3. LINHA diferente → só aplica se o worldfootball concordar com a linha do
         documento; senão mantém a posição do jogo (ex.: doc errou os3 goleiros;
         wf confirmou o jogo em17/18 casos).
    Sem fonte (Serie A): divergências de posição são apenas contadas (`pos_diff`),
    nunca aplicadas — o pedido foi de atributos."""
    path = os.path.join(D, csv_name)
    if not os.path.exists(path):
        return {'attrs': 0, 'pos_applied': 0, 'pos_kept': 0, 'pos_diff': 0}

    def _norm(s):
        s = unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode().lower()
        return ' '.join(s.replace('-', ' ').split())

    # chave do atributo no jogo ← coluna do documento
    COL = {'fin': 'finalizacao', 'pas': 'passe', 'dri': 'drible', 'cro': 'cruzamento',
           'pow': 'poder_de_chute', 'hd': 'cabeceio', 'mar': 'marcacao', 'tlv': 'tiro_livre',
           'def': 'defesa', 'vel': 'velocidade', 'acc': 'aceleracao', 'agt': 'agilidade',
           'jmp': 'salto', 'phy': 'fisico', 'sta': 'resistencia', 'pos': 'posicionamento',
           'vis': 'visao', 'cmp': 'frialdade', 'con': 'concentracao', 'ref': 'reflexos',
           'gkh': 'manuseio', 'gkv': 'mergulho'}
    ids = {}
    for c in data['clubs']:
        if c.get('league') == league and c.get('playable') and not c.get('container'):
            ids[_norm(c['name'])] = c['id']

    def club_id(cc):
        n = _norm(cc)
        if n in ids:
            return ids[n]
        for nm, cid in ids.items():
            if n in nm or nm in n:
                return cid
        return None

    by_club = defaultdict(list)
    for p in data['players']:
        if p.get('club'):
            by_club[p['club']].append(p)

    # --- posições: documento → código do jogo + linha + fonte worldfootball ---
    DOC_POS = {'GOL': 'GK', 'ZAG': 'CB', 'LD': 'RB', 'LE': 'LB', 'VOL': 'DM',
               'MC': 'CM', 'MEI': 'AM', 'PD': 'RW', 'PE': 'LW', 'ATA': 'ST'}
    LINE = {'GK': 'GK', 'CB': 'DF', 'LB': 'DF', 'RB': 'DF', 'DM': 'MF', 'CM': 'MF',
            'AM': 'MF', 'LW': 'FW', 'RW': 'FW', 'ST': 'FW'}
    wf_line = {}
    if wf_key_map:
        wf_path = os.path.join(D, wf_file)
        if os.path.exists(wf_path):
            with open(wf_path, encoding='utf-8') as f:
                for ck, wrows in json.load(f).items():
                    if ck.startswith('_'):
                        continue
                    for wr in wrows:
                        wf_line[(ck, _norm(wr[1]))] = wr[0]  # linha: GK/DF/MF/FW

    applied = 0
    pos_applied = 0
    pos_kept = 0
    pos_diff = 0
    used = set()
    with open(path, encoding='utf-8-sig', newline='') as f:
        for r in csv.DictReader(f):
            cid = club_id(r['clube'])
            if not cid:
                continue
            nname = _norm(r['jogador'])
            pool = [p for p in by_club.get(cid, []) if id(p) not in used]
            cands = [p for p in pool if _norm(p['name']) == nname]
            if not cands:  # nome abreviado no doc → subconjunto de tokens (único)
                toks = set(nname.split())
                cands = [p for p in pool if toks <= set(_norm(p['name']).split())]
            if len(cands) != 1:
                continue
            p = cands[0]
            used.add(id(p))
            p['attrs'] = {k: int(r[c]) for k, c in COL.items()}
            oa = int(r['geral'])
            p['oa'] = oa
            p['pot'] = max(oa, p.get('pot') or oa)
            p['agr'] = int(r['agressividade'])
            p['disc'] = int(r['disciplina'])
            p['oaSrc'] = 'attrs-' + src_tag
            p['attrsSrc'] = 'attrs-' + src_tag
            applied += 1
            # posição: aplica só com fonte de linha (regra 1–3 do docstring);
            # sem fonte, apenas conta a divergência (pedido = atributos)
            doc_pos = DOC_POS.get(r['posicao'])
            if doc_pos and doc_pos != p.get('pos'):
                pos_diff += 1
                if wf_key_map:
                    if LINE.get(p.get('pos')) == LINE.get(doc_pos):
                        p['pos'] = doc_pos
                        pos_applied += 1
                    else:
                        wl = wf_line.get((wf_key_map.get(cid, ''), nname))
                        if wl == LINE.get(doc_pos):
                            p['pos'] = doc_pos
                            pos_applied += 1
                        else:
                            pos_kept += 1
    return {'attrs': applied, 'pos_applied': pos_applied, 'pos_kept': pos_kept, 'pos_diff': pos_diff}


def main():
    report = []
    leagues_raw = json.load(open(os.path.join(D, 'leagues_raw.json'), encoding='utf-8'))

    # --- clubes do registro (jogáveis) -------------------------------------------------
    clubs = []
    club_by_ckey = {}
    def add_club(name, league_id, country, playable=True, container=False):
        k = club_canon(name)
        if k is None: return None
        if k in club_by_ckey:
            return club_by_ckey[k]
        slug = re.sub(r'[^a-z0-9]+', '-', norm(name)).strip('-')
        cid = f'cl_{slug[:28].rstrip("-")}'
        i = 1
        while any(c['id'] == cid for c in clubs):
            i += 1; cid = f"{re.sub(r'[^a-z0-9]+','-',norm(name)).strip('-')[:24]}-{i}"
        used = {c['short'] for c in clubs}
        short = ''
        words = [w for w in norm(name).split() if w not in GENERIC]
        cand = ''.join(w[0] for w in words).upper()[:3] or norm(name)[:3].upper()
        short = cand
        n = 1
        while short in used:
            n += 1; short = (cand[:2] + str(n)).upper()
        club = {
            'id': cid, 'key': k, 'name': name, 'short': short, 'league': league_id,
            'country': country, 'playable': playable, 'container': container,
            'colors': club_colors(name),
            'reputation': 50, 'budget': 0, 'credit': 0,
            'board': {'confidence': 65, 'objectives': [], 'firedLastSeason': False},
            'fans': {'satisfaction': 60},
            'reputationNat': 50, 'reputationInt': 30,
            'titles': {'league': 0, 'cup': 0, 'continental': 0},
            'aiManager': '—',
            'crest': {'seed': int(hashlib.md5(cid.encode()).hexdigest()[:8], 16) % 100000},
            'finances': {'wageBudget': 0, 'lastBalance': 0},
            'stadium': {'name': '—', 'capacity': 30000},
        }
        clubs.append(club); club_by_ckey[k] = club
        return club

    # registra por liga (openfootball)
    file_map = {l['file']: l for l in LEAGUES if l['file']}
    for key, names in leagues_raw.items():
        lg = file_map.get(key)
        if not lg: continue
        for nm in names:
            add_club(nm, lg['id'], lg['country'])
    # MLS
    for nm in MLS_EAST + MLS_WEST:
        add_club(nm, 'mls', 'usa')
    playable_keys = set(club_by_ckey.keys())

    # --- FIFA22 base -------------------------------------------------------------------
    fifa = read_csv(os.path.join(D, 'male_players_22.csv'))
    f_by_id = {r['sofifa_id']: r for r in fifa}
    f_by_surname = defaultdict(list)
    for r in fifa:
        ln = norm(r['long_name']).split()
        if ln: f_by_surname[ln[-1]].append(r)

    # --- FC27 (transcrição) ------------------------------------------------------------
    fc27 = read_csv(os.path.join(D, 'fc27_top.csv'))
    fc27_by_id = {r['sofifa_id']: r for r in fc27}
    fc27_by_name = {norm(r['name']): r for r in fc27}

    # --- FC26 sample -------------------------------------------------------------------
    fc26 = read_csv(os.path.join(D, 'sofifa_sample.csv'))
    fc26_by_id = {r['player_id']: r for r in fc26}

    # --- WC26 --------------------------------------------------------------------------
    wc26 = read_csv(os.path.join(D, 'wc26_squads.csv'))
    wc_by_name = defaultdict(list)
    for r in wc26: wc_by_name[norm(r['player_name'])].append(r)

    # --- FPL ----------------------------------------------------------------------------
    fpl = read_csv(os.path.join(D, 'fpl_gw38.csv'), delim=';')
    fpl_by_name = defaultdict(list)
    for r in fpl: fpl_by_name[norm(r['player_name'])].append(r)

    # --- mapa de clube corrente ---------------------------------------------------------
    def resolve_club(name):
        """-> club dict (registry ou container criado) ou None."""
        if not name or not name.strip(): return None
        k = club_canon(name)
        if k is None: return None
        if k in club_by_ckey: return club_by_ckey[k]
        # criamos container (clube real fora das ligas jogáveis) só para WC26
        return None

    def container_for(name, source_country='xxx'):
        k = club_canon(name)
        if k is None: return None
        if k in club_by_ckey: return club_by_ckey[k]
        return add_club(name, None, source_country, playable=False, container=True)

    # --- montagem de jogadores -----------------------------------------------------------
    players = {}
    skipped = {'sem_fonte_atual': 0, 'duplicado': 0}
    flags = []

    POS_MAP = {'CDM':'DM','CAM':'AM','LM':'LW','RM':'RW','CF':'ST','LF':'ST','RF':'ST',
               'GK':'GK','CB':'CB','LB':'LB','RB':'RB','CM':'CM','LW':'LW','RW':'RW','ST':'ST'}

    def map_pos(p):
        p = (p or '').strip().upper()
        return POS_MAP.get(p, 'CM')

    def primary_positions(posstr):
        parts = [map_pos(x) for x in re.split(r'[,\s]+', posstr or '') if x.strip()]
        seen, out = set(), []
        for p in parts:
            if p and p not in seen:
                seen.add(p); out.append(p)
        return out or ['CM']

    F = lambda r, k, d=None: (r.get(k) or d) if r else d

    def upsert(pid, **fields):
        if pid in players:
            p = players[pid]
            # prioridade de preenchimento: src_rank menor vence por campo
            for k, v in fields.items():
                if v is None: continue
                rank = fields.pop('_rank', 99) if False else None
            return p
        players[pid] = fields
        return fields

    # 1) FIFA22: base completa (sem clube ainda — clube só se mapear)
    fifa_assigned = {}
    for r in fifa:
        age26 = None
        try:
            by, bm, bd = map(int, r['dob'].split('-'))
            age26 = 2026 - by - (1 if (bm, bd) > (12, 15) else 0)
        except Exception:
            age26 = int(r['age']) + 5 if r.get('age') else None
        if age26 is None or age26 < 16 or age26 > 41:
            continue  # fora da janela de atividade em dez/2026
        k = club_canon(r['club_name'])
        if k in playable_keys:
            fifa_assigned[r['sofifa_id']] = k

    def attrs_from_fifa(r):
        g = lambda *ks: round(sum(float(r.get(k) or 0) for k in ks) / len(ks))
        posstr = r.get('player_positions') or r.get('positions') or ''
        if 'GK' in posstr.upper().split(',')[0]:
            return {
                'vel': g('movement_acceleration','movement_sprint_speed'),
                'fin': g('attacking_finishing','mentality_penalties'),
                'pas': g('attacking_short_passing','skill_long_passing','skill_curve'),
                'dri': g('skill_dribbling','movement_agility','movement_balance'),
                'def': g('goalkeeping_diving','goalkeeping_handling','goalkeeping_positioning','goalkeeping_reflexes'),
                'phy': g('movement_reactions','power_strength','mentality_aggression'),
                'sta': g('power_stamina','mentality_aggression'),
            }
        return {
            'vel': g('movement_acceleration','movement_sprint_speed'),
            'fin': g('attacking_finishing','attacking_volleys','attacking_heading_accuracy'),
            'pas': g('attacking_short_passing','skill_long_passing','mentality_vision','attacking_crossing'),
            'dri': g('skill_dribbling','skill_ball_control','movement_agility','movement_balance'),
            'def': g('defending_standing_tackle','defending_sliding_tackle','defending_marking_awareness','mentality_interceptions'),
            'phy': g('power_strength','mentality_aggression','power_jumping'),
            'sta': g('power_stamina','mentality_aggression'),
        }

    def base_from_fifa(r):
        posl = primary_positions(r['player_positions'])
        nat = r['nationality_name']
        def _euro(x):
            try:
                return int(float(str(x).replace(',', ''))) if str(x).strip() else None
            except Exception:
                return None
        return {
            'sofifa': r['sofifa_id'],
            'valueEur': _euro(r.get('value_eur')),
            'wageEur': _euro(r.get('wage_eur')),
            'name': r['long_name'] or r['short_name'],
            'shortName': r['short_name'],
            'age': int(r['age']) + 5 if r.get('age') else 26,   # idade em dez/2026
            'oa': int(r['overall']),
            'oaSrc': 'fifa22',
            'pot': int(r['potential']),
            'positions': posl,
            'nation': nat,
            'height': int(r['height_cm']) if r.get('height_cm') else None,
            'weight': int(r['weight_kg']) if r.get('weight_kg') else None,
            'foot': 'Esquerdo' if (r.get('preferred_foot') or '').lower().startswith('l') else 'Direito',
            'dob': r['dob'] or None,
            'attrs': attrs_from_fifa(r),
            'aggression': int(float(r['mentality_aggression'] or 55)) if r.get('mentality_aggression') else 55,
            'clubKey': None, 'clubSrc': None,
            'src': 'fifa22',
        }

    # cria jogadores FIFA22 elegíveis (apenas os que têm clube mapeável OU vamos decidir depois)
    # (mantemos todos elegíveis por idade; clube pode vir das fontes atuais)
    eligible_fifa = {}
    for r in fifa:
        try:
            by, bm, bd = map(int, r['dob'].split('-'))
            age26 = 2026 - by - (1 if (bm, bd) > (12, 15) else 0)
        except Exception:
            age26 = None
        if age26 is None or age26 < 16 or age26 > 41: continue
        eligible_fifa[r['sofifa_id']] = r

    # 2) aplica fontes atuais por cima (cria quem não está no FIFA22)
    def nid_from_sofifa(sid): return f'p{sid}'
    def nid_fallback(name, club):
        h = hashlib.md5((norm(name) + '|' + norm(club or '')).encode()).hexdigest()[:8]
        return f'x{h}'

    def ensure_player(key, name, sofifa_id=None):
        """key: id estável. Retorna registro base."""
        if key in players: return players[key]
        base = None
        if sofifa_id and sofifa_id in eligible_fifa:
            base = base_from_fifa(eligible_fifa[sofifa_id])
            base['src'] = 'fifa22'
        else:
            base = {
                'sofifa': sofifa_id, 'name': name, 'shortName': name,
                'age': None, 'oa': None, 'oaSrc': None, 'pot': None,
                'positions': ['CM'], 'nation': None, 'height': None, 'weight': None,
                'foot': None, 'dob': None, 'attrs': None, 'aggression': 55,
                'clubKey': None, 'clubSrc': None, 'src': 'pos-fifa22',
            }
        base['id'] = key
        players[key] = base
        return base

    # BASE: todos os jogadores FIFA22 elegíveis (fonte de atributos e de elencos)
    for sid, r in eligible_fifa.items():
        key = nid_from_sofifa(sid)
        if key not in players:
            b = base_from_fifa(r)
            b['id'] = key
            players[key] = b

    applied = {'fc27': 0, 'fc26': 0, 'wc26': 0, 'fpl': 0}

    # FC27 — prioridade máxima (dez/2026)
    for r in fc27:
        sid = r['sofifa_id']
        key = nid_from_sofifa(sid)
        p = ensure_player(key, r['name'], sid)
        p['name'] = r['name']; p['shortName'] = r['name']
        p['age'] = int(r['age']); p['oa'] = int(r['oa']); p['oaSrc'] = 'fc27'
        p['pot'] = int(r['pot'])
        p['positions'] = primary_positions(r['positions'])
        p['clubKey'] = club_canon(r['club']); p['clubSrc'] = 'fc27'
        _nc = ALT3.get(r['nation'], r['nation'])
        p['nation'] = _nc
        p['nationCode'] = _nc if _nc in NATIONS else None
        if sid in eligible_fifa:
            p['height'] = p.get('height') or (int(eligible_fifa[sid]['height_cm']) if eligible_fifa[sid].get('height_cm') else None)
            p['weight'] = p.get('weight') or (int(eligible_fifa[sid]['weight_kg']) if eligible_fifa[sid].get('weight_kg') else None)
            p['dob'] = p.get('dob') or eligible_fifa[sid]['dob']
            if not p.get('attrs'): p['attrs'] = attrs_from_fifa(eligible_fifa[sid])
            p['foot'] = 'Esquerdo' if (eligible_fifa[sid].get('preferred_foot') or '').lower().startswith('l') else 'Direito'
        p['src'] = 'fc27' if p['src'] == 'pos-fifa22' else p['src']
        applied['fc27'] += 1

    # FC26 sample — OA/clube secundário
    for r in fc26:
        sid = r['player_id']
        key = nid_from_sofifa(sid)
        p = ensure_player(key, r['full_name'] or r['name'], sid)
        if p.get('oaSrc') in (None, 'fifa22'):
            p['oa'] = int(r['overall_rating']); p['oaSrc'] = 'fc26'
            p['pot'] = int(r['potential'])
        if not p.get('clubKey'):
            p['clubKey'] = club_canon(r['club_name']); p['clubSrc'] = 'fc26'
        if not p.get('age') and r.get('dob'):
            by = int(r['dob'][:4]); p['age'] = 2026 - by - (1 if r['dob'][5:7] > '12' else 0)
        if not p.get('dob'): p['dob'] = r['dob'] or None
        if not p.get('height') and r.get('height_cm'): p['height'] = int(r['height_cm'])
        if not p.get('weight') and r.get('weight_kg'): p['weight'] = int(r['weight_kg'])
        if not p.get('positions'): p['positions'] = primary_positions(r['positions'])
        if p.get('foot') is None: p['foot'] = 'Esquerdo' if r['preferred_foot'].lower().startswith('l') else 'Direito'
        if not p.get('attrs'): p['attrs'] = attrs_from_fifa(r)
        if p.get('nation') is None and r.get('country_name'):
            p['nation'] = r['country_name']
        applied['fc26'] += 1

    # WC26 — clube atual (jun/2026) + nacionalidade + idade
    NATION_BY_FIFA = {}
    for r in fifa:
        NATION_BY_FIFA.setdefault(norm(r['nationality_name']), r['nationality_name'])
    CODE3_TO_PT = {}
    # monta nome PT a partir do NATIONS + procura no FIFA22 por semelhança
    pt_by_ascii = {norm(v[0]): k for k, v in NATIONS.items()}
    for code, (pt, flag, st) in NATIONS.items():
        CODE3_TO_PT[code] = pt
    # código WC (3 letras) -> nation name PT: usa NATIONS direto quando igual ao code
    wc_miss = set()
    wc_applied_club = 0
    for r in wc26:
        nm = norm(r['player_name'])
        cands = wc_by_name[nm]
        # acha candidato FIFA22/registro pelo nome completo
        sofifa_id = None
        # 1) FC27/FC26 por nome
        for k, fr in fc27_by_name.items():
            if k == nm or k.startswith(nm) or nm.startswith(k):
                sofifa_id = fr['sofifa_id']; break
        if sofifa_id is None:
            for fr in fc26:
                if norm(fr['full_name']) == nm or norm(fr['name']) == nm:
                    sofifa_id = fr['player_id']; break
        if sofifa_id is None:
            # 2) sobrenome no FIFA22
            toks = nm.split()
            if toks:
                for cand in f_by_surname.get(toks[-1], []):
                    ln = norm(cand['long_name'])
                    if ln == nm or ln.endswith(nm) or nm.endswith(ln) or (toks[-1] in ln and toks[0] in ln):
                        sofifa_id = cand['sofifa_id']; break
        key = nid_from_sofifa(sofifa_id) if sofifa_id else nid_fallback(r['player_name'], r['club'])
        p = ensure_player(key, r['player_name'], sofifa_id)
        # nome completo só se vier do FIFA22
        if sofifa_id in eligible_fifa and p['src'] in ('fifa22','pos-fifa22'):
            p['name'] = eligible_fifa[sofifa_id]['long_name'] or p['name']
        if p.get('age') is None and str(r.get('age') or '').strip().isdigit():
            p['age'] = int(r['age'])
        if p.get('nation') is None:
            cc = ALT3.get(r['country_code'], r['country_code'])
            p['nation'] = CODE3_TO_PT.get(cc, cc)
            p['nationCode'] = cc
        if not p.get('clubKey'):
            if not (r.get('club') or '').strip():
                p['clubSrc'] = 'livre'   # sem clube na fonte = agente livre real
            else:
                nat_for_club = p.get('nationCode') if p.get('nationCode') in NATIONS else 'OUT'
                c = resolve_club(r['club']) or container_for(r['club'], nat_for_club)
                if c is not None:
                    p['clubKey'] = c['key']; p['clubSrc'] = 'wc26'
                    wc_applied_club += 1
        if not p.get('positions') or p['positions'] == ['CM']:
            p['positions'] = {'GK':['GK'],'DF':['CB'],'MF':['CM'],'FW':['ST']}.get(r['position'], ['CM'])
        applied['wc26'] += 1

    # FPL — clube atual PL (mai/2026)
    fpl_applied = 0
    for r in fpl:
        nm = norm(r['player_name'])
        league_pl = club_canon(r['team_name'])
        sofifa_id = None
        # nome completo no FIFA22
        for cand in fifa:
            ln = norm(cand['long_name'])
            if ln and (ln == nm or ln.endswith(' ' + nm) or nm.endswith(' ' + ln)):
                sofifa_id = cand['sofifa_id']; break
        # sobrenome apenas quando é único no FIFA22 (evita associação errada)
        if sofifa_id is None:
            cands = f_by_surname.get(nm.split()[-1], [])
            if len(cands) == 1:
                sofifa_id = cands[0]['sofifa_id']
        if sofifa_id is None:
            for fr in fc26:
                if norm(fr['name']) == nm or norm(fr['full_name']) == nm:
                    sofifa_id = fr['player_id']; break
        key = nid_from_sofifa(sofifa_id) if sofifa_id else nid_fallback(r['player_name'], r['team_name'])
        p = players.get(key)
        if p is None:
            p = ensure_player(key, r['player_name'], sofifa_id)
            if p.get('oa') is None:
                try:
                    cost = float(r.get('now_cost') or 0)
                except Exception:
                    cost = 0
                if cost > 0:
                    # MODELO documentado: OA ≈ clamp(40 + 4×preço FPL, 45, 90)
                    p['oa'] = max(45, min(90, round(40 + 4 * cost)))
                    p['oaSrc'] = 'modelo-fpl'
                    p['pot'] = p['oa']
        if not p.get('clubKey') or p.get('clubSrc') in ('fifa22', None):
            c = resolve_club(r['team_name'])
            if c is not None:
                p['clubKey'] = c['key']; p['clubSrc'] = 'fpl'
                fpl_applied += 1
        if p.get('age') is None and sofifa_id in eligible_fifa:
            by = int(eligible_fifa[sofifa_id]['dob'][:4]); p['age'] = 2026 - by
        if p.get('nation') is None and sofifa_id in eligible_fifa:
            p['nation'] = eligible_fifa[sofifa_id]['nationality_name']
        posmap = {'Goalkeeper':'GK','Defender':'CB','Midfielder':'CM','Forward':'ST'}
        if p.get('positions') in (None, ['CM']):
            p['positions'] = [posmap.get(r['position'], 'CM')]
        applied['fpl'] += 1

    # WF26 — elencos reais atuais (worldfootball.net, dez/2026) para clubes incompletos
    wf26_count = 0
    wf26_matched = 0
    wf_en2pt = {'brazil': 'brasil', 'argentina': 'argentina', 'uruguay': 'uruguai',
                'colombia': 'colômbia', 'ecuador': 'equador', 'venezuela': 'venezuela',
                'paraguay': 'paraguai', 'angola': 'angola', 'panama': 'panamá',
                'portugal': 'portugal'}
    try:
        with open(os.path.join(D, 'wf_bra.json'), encoding='utf-8') as fh:
            wf_bra = json.load(fh)
    except Exception:
        wf_bra = {}
    wf_sec_pos = {'GK': ['GK'], 'DF': ['CB'], 'MF': ['CM'], 'FW': ['ST']}
    for ckey_wf, rows in wf_bra.items():
        c = club_by_ckey.get(ckey_wf) or next(
            (x for x in clubs if norm(x.get('name') or '') == ckey_wf
             or (x.get('key') or '').startswith(ckey_wf + ' ')), None)
        if c is None:
            continue
        for sec, wname, dob, wnat in rows:
            nm = norm(wname)
            found = None
            for pp in players.values():
                if norm(pp.get('name') or '') == nm and pp.get('clubKey') == c['key']:
                    found = pp
                    break
            if found is not None:
                p = found
                wf26_matched += 1
            else:
                key = nid_fallback(wname + ' ' + dob, ckey_wf)
                p = ensure_player(key, wname, None)
            p['dob'] = dob
            y, m, d = int(dob[:4]), int(dob[5:7]), int(dob[8:10])
            p['age'] = 2026 - y - (1 if (m, d) > (12, 15) else 0)
            p['nation'] = wf_en2pt.get(norm(wnat), wnat)
            p['positions'] = list(wf_sec_pos.get(sec, ['CM']))
            p['clubKey'] = c['key']
            p['clubSrc'] = 'wf26'
            p['clubId'] = None
            if p.get('oa') is None:
                base = {'GK': 58, 'DF': 57, 'MF': 58, 'FW': 60}.get(sec, 57)
                if 24 <= p['age'] <= 30:
                    base += 2
                elif p['age'] < 22 or p['age'] > 33:
                    base -= 2
                p['oa'] = max(45, min(78, base))
                p['oaSrc'] = 'modelo-wf26'
                p['pot'] = max(p['oa'], min(95, p['oa'] + 6))
            wf26_count += 1
    applied['wf26'] = wf26_count

    # 3) FIFA22 fallback de clube (apenas se o clube da fonte FIFA22 está no registro)
    fifa_club_applied = 0
    for key, p in list(players.items()):
        if p.get('clubKey'): continue
        sid = p.get('sofifa')
        if sid and sid in fifa_assigned:
            p['clubKey'] = fifa_assigned[sid]
            p['clubSrc'] = 'fifa22'
            fifa_club_applied += 1

    # (g) Auditoria anti-alucinação MULTI-LIGA — tools/data/*_fixes.json com _meta.league
    # (pt_fixes=por, ita_fixes=ita; gerados por gen_league_fixes.mjs/gen_pt_fixes.mjs em
    # world.json × wf_<liga>.json, 2026-12-15/16). Roda DEPOIS do fallback (todos com
    # clube atribuído): remove de qualquer clube da liga quem não está nos elencos
    # atuais da fonte worldfootball — cobre também os cortados pelo cap que o fallback
    # reatribuía —, move os que estão no fonte em outro clube, fixa os confirmados e
    # cria os atuais ausentes (OA: modelo posicional+idade — avaliação própria do jogo;
    # atributos: modelo da seção4). id/pos/OVR de existentes preservados.
    # roster_fixes.json (Bra) não tem _meta.league → aplicado no passe próprio acima.
    import glob as _glob
    # claims globais: ids reivindicados por QUALQUER arquivo de correção (moves+keep)
    # não podem ser removidos nem pulados por outra liga — quem os fonteou vai
    # movê-los/manter. Evita que o filtro da ita apague alvo de move do por (e vice-versa).
    _gclaim = set()
    for _fp2 in sorted(_glob.glob(os.path.join(D, '*_fixes.json'))):
        with open(_fp2, encoding='utf-8') as _fh2:
            _f2 = json.load(_fh2)
        if not (_f2.get('_meta') or {}).get('league'):
            continue
        _gclaim |= {m['id'] for m in (_f2.get('moves') or [])}
        _gclaim |= {(k['id'] if isinstance(k, dict) else k) for k in (_f2.get('keep') or [])}
    for _fixpath in sorted(_glob.glob(os.path.join(D, '*_fixes.json'))):
        with open(_fixpath, encoding='utf-8') as fh:
            _ptf = json.load(fh)
        _lg = (_ptf.get('_meta') or {}).get('league')
        if not _lg:
            continue  # roster_fixes (sem league) já aplicado
        print(f'[passe {os.path.basename(_fixpath)}] liga={_lg} '
              f'removals={len(_ptf.get("removals") or [])} moves={len(_ptf.get("moves") or [])} '
              f'keep={len(_ptf.get("keep") or [])} adds={len(_ptf.get("adds") or [])}')
        _club_by_id = {c['id']: c for c in clubs}
        _pt_keys = {c['key'] for c in clubs if c.get('league') == _lg}
        _rem = set(_ptf.get('removals') or [])
        for _id in _rem:
            if _id in _gclaim:
                continue  # outra liga vai mover/manter este jogador
            players.pop(_id, None)
        _mv = 0
        for _m in _ptf.get('moves') or []:
            _p = players.get(_m['id'])
            _cmv = _club_by_id.get(_m['club'])
            if _p is not None and _cmv is not None:
                _p['clubKey'] = _cmv['key']
                _p['clubSrc'] = 'wf26'
                _p['clubId'] = None
                # dados da fonte preenchem campos quebrados/ausentes (ex.: dob null,
                # nat OUT em import wc26) — id/pos/OVR/attrs permanecem intactos
                if not _p.get('dob') and _m.get('dob'):
                    _p['dob'] = _m['dob']
                    try:
                        _y2, _m3, _d2 = int(_m['dob'][:4]), int(_m['dob'][5:7]), int(_m['dob'][8:10])
                        _p['age'] = 2026 - _y2 - (1 if (_m3, _d2) > (12, 15) else 0)
                    except Exception:
                        pass
                if _m.get('nation') and (not _p.get('nation') or _p.get('nationCode') in (None, 'OUT')):
                    _p['nation'] = _m['nation']
                    if _m.get('nat'):
                        _p['nationCode'] = _m['nat']
                _mv += 1
        _keep = set()
        for _k in _ptf.get('keep') or []:
            _kid = _k['id'] if isinstance(_k, dict) else _k
            _p = players.get(_kid)
            if _p is None:
                continue
            _ck = _club_by_id.get(_k['club']) if isinstance(_k, dict) else None
            if _ck is not None:
                _p['clubKey'] = _ck['key']
            _p['clubSrc'] = 'wf26'
            _keep.add(_kid)
        # filtro dinâmico: qualquer jogador em clube da liga fora da whitelist não está no
        # elenco atual da fonte (vínculo antigo falso) → removido.
        _wl = _keep | {m['id'] for m in (_ptf.get('moves') or [])}
        _dyn = 0
        for _k, _p in list(players.items()):
            if _p.get('clubKey') in _pt_keys and _k not in _wl and _k not in _gclaim:
                players.pop(_k)
                _dyn += 1
        _sec_pos = {'GK': ['GK'], 'DF': ['CB'], 'MF': ['CM'], 'FW': ['ST']}
        _add = 0
        for _a in _ptf.get('adds') or []:
            _c = _club_by_id.get(_a['club'])
            if _c is None:
                continue
            _key = 'x' + hashlib.md5((norm(_a['name']) + '|' + norm(_a['club'])).encode()).hexdigest()[:8]
            if _key in players:
                continue
            try:
                _y, _m2, _d = int(_a['dob'][:4]), int(_a['dob'][5:7]), int(_a['dob'][8:10])
            except Exception:
                continue
            _age = 2026 - _y - (1 if (_m2, _d) > (12, 15) else 0)
            if _age < 15 or _age > 41:
                continue
            _sec = _a['sec']
            _base = {'GK': 58, 'DF': 57, 'MF': 58, 'FW': 60}.get(_sec, 57)
            if 24 <= _age <= 30:
                _base += 2
            elif _age < 22 or _age > 33:
                _base -= 2
            _oa = max(45, min(78, _base))
            players[_key] = {
                'id': _key,
                'sofifa': None, 'name': _a['name'], 'shortName': _a['name'],
                'age': _age, 'oa': _oa, 'oaSrc': 'modelo-wf26',
                'pot': max(_oa, min(95, _oa + 6)),
                'positions': list(_sec_pos.get(_sec, ['CM'])),
                'nation': _a.get('nation'), 'nationCode': _a.get('nat'),
                'height': None, 'weight': None, 'foot': None, 'dob': _a['dob'],
                'attrs': None, 'aggression': 55,
                'clubKey': _c['key'], 'clubSrc': 'wf26', 'clubId': None, 'src': 'wf26',
            }
            _add += 1
        print(f'  [{_lg}] {_rem and len(_rem) or 0}+{_dyn} removidos, {_mv} movidos, {len(_keep)} re-verificados, {_add} criados')


    # (f) sem avaliação: mantém quem a fonte confirmou no clube (OA documentado
    # por modelo posicional+idade) e exclui apenas quem não tem clube nem OA.
    sem_oa = [k for k, p in players.items() if p.get('oa') is None]
    wc_excluded = 0
    wc_modeled = 0
    for k in sem_oa:
        pp = players[k]
        if pp.get('clubKey'):
            sec0 = (pp.get('positions') or ['CM'])[0]
            base = {'GK': 56, 'CB': 55, 'LB': 55, 'RB': 55, 'DM': 56, 'CM': 57,
                    'AM': 58, 'LW': 58, 'RW': 58, 'ST': 59}.get(sec0, 56)
            age0 = pp.get('age') or 25
            if 24 <= age0 <= 30:
                base += 2
            elif age0 < 22 or age0 > 33:
                base -= 2
            pp['oa'] = max(45, min(76, base))
            pp['oaSrc'] = 'modelo-wc26'
            pp['pot'] = max(pp['oa'], min(95, pp['oa'] + 7))
            wc_modeled += 1
        else:
            players.pop(k)
            wc_excluded += 1

    # 4) limpa atributos/faltas: cria attrs para quem não tem (modelo posicional)
    def model_attrs(oa, positions, seed_str):
        h = int(hashlib.md5(seed_str.encode()).hexdigest(), 16)
        rnd = [((h >> (i * 5)) & 31) - 15 for i in range(22)]
        prof = {
            'GK': {'vel':-18,'fin':-38,'pas':-6,'dri':-20,'def':30,'phy':2,'sta':-4,'ref':26,'hd':-14,'pow':-8,'vis':-6,'pos':0,'cro':-10,'mar':2,'tlv':-6,'acc':0,'agt':1,'jmp':2,'cmp':2,'con':4,'gkh':14,'gkv':12},
            'CB': {'vel':-4,'fin':-24,'pas':-8,'dri':-12,'def':24,'phy':14,'sta':0,'hd':10,'pos':2,'pow':2,'vis':-6,'ref':1,'cro':-4,'mar':8,'tlv':2,'acc':0,'agt':-3,'jmp':6,'cmp':1,'con':3,'gkh':-20,'gkv':-18},
            'LB': {'vel':8,'fin':-14,'pas':2,'dri':2,'def':8,'phy':-2,'sta':8,'hd':-2,'pos':3,'pow':2,'vis':2,'ref':0,'cro':6,'mar':4,'tlv':3,'acc':4,'agt':2,'jmp':-1,'cmp':0,'con':2,'gkh':-20,'gkv':-18},
            'RB': {'vel':8,'fin':-14,'pas':2,'dri':2,'def':8,'phy':-2,'sta':8,'hd':-2,'pos':3,'pow':2,'vis':2,'ref':0,'cro':6,'mar':4,'tlv':3,'acc':4,'agt':2,'jmp':-1,'cmp':0,'con':2,'gkh':-20,'gkv':-18},
            'DM': {'vel':-2,'fin':-16,'pas':6,'dri':-2,'def':14,'phy':8,'sta':4,'hd':0,'pos':4,'pow':0,'vis':4,'ref':0,'cro':1,'mar':6,'tlv':2,'acc':0,'agt':0,'jmp':0,'cmp':2,'con':4,'gkh':-20,'gkv':-18},
            'CM': {'vel':0,'fin':-8,'pas':12,'dri':4,'def':2,'phy':0,'sta':8,'hd':-2,'pos':4,'pow':1,'vis':6,'ref':0,'cro':3,'mar':1,'tlv':4,'acc':1,'agt':2,'jmp':-1,'cmp':3,'con':4,'gkh':-20,'gkv':-18},
            'AM': {'vel':4,'fin':6,'pas':12,'dri':12,'def':-12,'phy':-6,'sta':2,'hd':-6,'pos':7,'pow':4,'vis':8,'ref':0,'cro':3,'mar':-4,'tlv':4,'acc':3,'agt':4,'jmp':-3,'cmp':5,'con':2,'gkh':-20,'gkv':-18},
            'LW': {'vel':12,'fin':6,'pas':2,'dri':14,'def':-14,'phy':-6,'sta':6,'hd':-6,'pos':6,'pow':5,'vis':4,'ref':0,'cro':7,'mar':-5,'tlv':3,'acc':5,'agt':5,'jmp':-3,'cmp':2,'con':1,'gkh':-20,'gkv':-18},
            'RW': {'vel':12,'fin':6,'pas':2,'dri':14,'def':-14,'phy':-6,'sta':6,'hd':-6,'pos':6,'pow':5,'vis':4,'ref':0,'cro':7,'mar':-5,'tlv':3,'acc':5,'agt':5,'jmp':-3,'cmp':2,'con':1,'gkh':-20,'gkv':-18},
            'ST': {'vel':8,'fin':18,'pas':-4,'dri':8,'def':-16,'phy':4,'sta':2,'hd':9,'pos':8,'pow':8,'vis':-3,'ref':0,'cro':-2,'mar':-6,'tlv':3,'acc':3,'agt':2,'jmp':6,'cmp':5,'con':2,'gkh':-20,'gkv':-18},
        }.get(positions[0] if positions else 'CM', {})
        attrs = {}
        for i, k in enumerate(['vel','fin','pas','dri','def','phy','sta','hd','pos','pow','vis','ref',
                               'cro','mar','tlv','acc','agt','jmp','cmp','con','gkh','gkv']):
            attrs[k] = max(20, min(96, oa + prof.get(k, 0) + rnd[i]))
        return attrs

    missing_attrs = 0
    for key, p in players.items():
        if not p.get('attrs'):
            p['attrs'] = model_attrs(p.get('oa') or 60, p.get('positions') or ['CM'], key)
            p['attrsSrc'] = 'modelo'
            missing_attrs += 1
        else:
            p.setdefault('attrsSrc', 'fifa22')

    # 5) escolhe elencos: registra jogadores em clubes; cap por elenco
    SQUAD_CAP = 18
    by_club = defaultdict(list)
    loose = []
    for key, p in players.items():
        if p.get('clubKey') and p['clubKey'] in club_by_ckey:
            by_club[p['clubKey']].append(p)
        else:
            loose.append(p)

    # ordena por (fonte atual primeiro, reais antes dos modelados, oa desc, idade asc)
    for k in by_club:
        by_club[k].sort(key=lambda p: (0 if p.get('clubSrc') == 'wf26' else 1,
                                         1 if p.get('src') == 'wf26' else 0,
                                         -(p.get('oa') or 50), p.get('age') or 30))

    def balance(squad, cap):
        """Elenco equilibrado: ≥2 GK + cobertura por linha, depois os melhores (OA)."""
        want = [('GK', 2), ('CB', 3), ('LB', 1), ('RB', 1), ('DM', 1), ('CM', 2),
                ('AM', 1), ('LW', 1), ('RW', 1), ('ST', 2)]
        sel = []

        def add(pos, n):
            for x in squad:
                if len(sel) >= cap:
                    return
                if x['positions'][0] == pos and x not in sel:
                    sel.append(x)
                    if sum(1 for y in sel if y['positions'][0] == pos) >= n:
                        return

        for pos, n in want:
            add(pos, n)
        for x in squad:
            if len(sel) >= cap:
                break
            if x not in sel:
                sel.append(x)
        return sel

    # equilibra todos os elencos primeiro, depois descarta clubes <14 jogadores
    squads = {}
    for c in clubs:
        if c['playable']:
            squads[c['key']] = balance(by_club.get(c['key'], []), SQUAD_CAP)
    short_clubs = []
    dropped_clubs = []
    for c in clubs:
        if c['playable'] and len(squads[c['key']]) < 14:
            short_clubs.append((c['name'], c['league'], len(squads[c['key']])))
            dropped_clubs.append(c['name'])
            c['playable'] = False
            c['container'] = False
            c['dropped'] = True
    # liga com <6 clubes jogáveis é descartada por inteiro (ex.: Série B 2025 defasada)
    lg_count = Counter(
        c['league'] for c in clubs if c['playable'] and c.get('league'))
    leagues_gone = [l for l, n in lg_count.items() if n < 6]
    for c in clubs:
        if c['playable'] and c.get('league') in leagues_gone:
            short_clubs.append((c['name'], c['league'], len(squads.get(c['key'], []))))
            dropped_clubs.append(c['name'])
            c['playable'] = False
            c['container'] = False
            c['dropped'] = True
    used_keys = set()
    final_players = []
    for c in clubs:
        if c.get('dropped'):
            continue
        if not c['playable'] and not c['container']:
            continue
        squad = squads[c['key']] if c['playable'] else by_club.get(c['key'], [])[:40]
        for p in squad:
            p['clubId'] = c['id']
            used_keys.add(p.get('id'))
            final_players.append(p)

    # livres: apenas quem a fonte atual mostra SEM clube (factual) ou ficou sem clube após filtros
    free_agents = [p for p in loose
                   if p.get('clubSrc') == 'livre' and (p.get('oa') or 0) >= 40]
    free_agents.sort(key=lambda p: -(p.get('oa') or 50))
    free_agents = free_agents[:80]
    for p in free_agents:
        p['clubId'] = None
        used_keys.add(p.get('id'))
        final_players.append(p)

    # --------------------------------------------------- correção de nomes (auditoria anti-alucinação)
    # Fonte: tools/data/roster_fixes.json (gerado em tools/audit/relatorio.md, 2026-12-15).
    # Substitui identidade (name/dob/nation/nat/age) dos slots FIFA22 fictícios da Série A
    # pelos jogadores reais de worldfootball.net (Squad 2026/27), remove duplicados/stale e
    # limpa sofifa (foto não corresponderia à pessoa). id/pos/oa/pot/attrs NÃO são alterados:
    # o overall continua sendo avaliação própria do jogo.
    rf_path = os.path.join(D, 'roster_fixes.json')
    if os.path.exists(rf_path):
        with open(rf_path, encoding='utf-8') as fh:
            _rf = json.load(fh)
        _removals = set(_rf.get('removals') or [])
        if _removals:
            final_players = [p for p in final_players if p.get('id') not in _removals]
        _fx_all = {}
        _fx_all.update(_rf.get('fixes') or {})
        _fx_all.update(_rf.get('renames') or {})
        _applied = 0
        for p in final_players:
            fx = _fx_all.get(p.get('id'))
            if not fx:
                continue
            p['name'] = fx['name']
            p['shortName'] = fx['name']
            if fx.get('nation'):
                p['nation'] = fx['nation']
            if fx.get('nat'):
                p['nationCode'] = fx['nat']
            if fx.get('dob'):
                p['dob'] = fx['dob']
                _y, _m, _d = int(fx['dob'][:4]), int(fx['dob'][5:7]), int(fx['dob'][8:10])
                p['age'] = 2026 - _y - (1 if (_m, _d) > (12, 15) else 0)
            if p.get('clubSrc') == 'fifa22':
                # clube + identidade agora verificados pela fonte wf26 (2026/27)
                p['clubSrc'] = 'wf26'
            p['sofifa'] = None  # id FIFA22 pertencia ao jogador fictício — foto ficaria errada
            _applied += 1
        print(f'[roster_fixes] {_applied} renomeados, {len(_removals)} removidos (fonte: {os.path.basename(rf_path)})')

    # ---------------------------------------------------------------- saída
    def nation_of(p):
        n = p.get('nation')
        if not n: return 'OUT'
        if n in NATIONS: return n
        k = norm(n)
        for code, (pt, flag, st) in NATIONS.items():
            if norm(pt) == k: return code
        pt2a = {norm(v[0]): k for k, v in NATIONS.items()}
        if k in pt2a: return pt2a[k]
        # procura no FIFA22 (nome em inglês)
        en2pt = {norm(r['nationality_name']): None for r in fifa}
        return 'OUT'

    # mapa en->code: constrói a partir do FIFA22 com tradução manual para achar
    EN2CODE = {}
    for r in fifa:
        nm = norm(r['nationality_name'])
        EN2CODE.setdefault(nm, None)
    # tradução comum en->pt (usa NATIONS pt)
    EN_PT = {
        'brazil':'BRA','argentina':'ARG','france':'FRA','england':'ENG','spain':'ESP','germany':'GER',
        'italy':'ITA','portugal':'POR','netherlands':'NED','belgium':'BEL','croatia':'CRO','uruguay':'URU',
        'morocco':'MAR','united states':'USA','usa':'USA','mexico':'MEX','colombia':'COL','chile':'CHI',
        'ecuador':'ECU','paraguay':'PAR','peru':'PER','bolivia':'BOL','venezuela':'VEN',
        'south africa':'RSA','senegal':'SEN','nigeria':'NGA','cameroon':'CMR','ghana':'GHA',
        "cote d'ivoire":'CIV','ivory coast':'CIV','egypt':'EGY','algeria':'ALG','tunisia':'TUN',
        'japan':'JPN','south korea':'KOR','korea republic':'KOR','australia':'AUS','iran':'IRN',
        'saudi arabia':'KSA','qatar':'QAT','united arab emirates':'UAE','turkey':'TUR','türkiye':'TUR',
        'switzerland':'SUI','austria':'AUT','denmark':'DEN','sweden':'SWE','norway':'NOR','poland':'POL',
        'serbia':'SRB','ukraine':'UKR','russia':'RUS','czech republic':'CZE','czechia':'CZE',
        'romania':'ROU','hungary':'HUN','greece':'GRE','scotland':'SCO','republic of ireland':'IRL',
        'ireland':'IRL','wales':'WAL','northern ireland':'NIR','iceland':'ISL','finland':'FIN',
        'slovakia':'SVK','slovenia':'SVN','bulgaria':'BUL','israel':'ISR','georgia':'GEO',
        'armenia':'ARM','azerbaijan':'AZE','kazakhstan':'KAZ','uzbekistan':'UZB','china':'CHN',
        'india':'IND','thailand':'THA','vietnam':'VIE','philippines':'PHI','indonesia':'INA',
        'iraq':'IRQ','syria':'SYR','jordan':'JOR','oman':'OMA','kuwait':'KUW','bahrain':'BHR',
        'panama':'PAN','costa rica':'CRC','jamaica':'JAM','honduras':'HON','guatemala':'GUA',
        'el salvador':'SLV','nicaragua':'NIC','cuba':'CUB','haiti':'HAI','trinidad and tobago':'TRI',
        'canada':'CAN','new zealand':'NZL','papua new guinea':'PNG','solomon islands':'SOL',
        'vanuatu':'VAN','fiji':'FIJ','tahiti':'TAH','dr congo':'COD','democratic republic of the congo':'COD',
        'mali':'MLI','burkina faso':'BFA','guinea':'GUI','guinea-bissau':'GNB','cape verde':'CPV',
        'cabo verde':'CPV','mozambique':'MOZ','zambia':'ZAM','zimbabwe':'ZIM','uganda':'UGA',
        'kenya':'KEN','ethiopia':'ETH','burundi':'BDI','rwanda':'RWA','tanzania':'TAN',
        'congo':'CGO','gabon':'GAB','equatorial guinea':'EQG','togo':'TOG','benin':'BEN',
        'niger':'NIG','chad':'CHA','madagascar':'MAD','mauritius':'MRI','comoros':'COM',
        'lesotho':'LES','eswatini':'SWZ','botswana':'BOT','namibia':'NAM','angola':'ANG',
        'kosovo':'KOS','albania':'ALB','bosnia and herzegovina':'BIH','bosnia':'BIH',
        'north macedonia':'MKD','macedonia':'MKD','montenegro':'MNE','belarus':'BLR',
        'moldova':'MDA','estonia':'EST','latvia':'LVA','lithuania':'LTU','cyprus':'CYP',
        'malta':'MLT','gibraltar':'GIB','andorra':'AND','san marino':'SMR','liechtenstein':'LIE',
        'hong kong':'HKG','taiwan':'TPE','north korea':'PRK','mongolia':'MGL','palestine':'PLE',
        'lebanon':'LIB','yemen':'YEM','afghanistan':'AFG','turkmenistan':'TKM','kyrgyzstan':'KGZ',
        'tajikistan':'TJK','myanmar':'MYA','bangladesh':'BAN','pakistan':'PAK','sri lanka':'SRI',
        'nepal':'NEP','east timor':'TLS','timor-leste':'TLS','maldives':'MDV','brunei':'BRU',
        'laos':'LAO','macau':'HKG','burma':'MYA','côte d\'ivoire':'CIV','cape verde islands':'CPV',
        'china pr':'CHN','korea north':'PRK','saudi':'KSA','usa ii':'USA','united states ii':'USA',
        'new south wales':'AUS','victoria':'AUS','queensland':'AUS','scotland ii':'SCO',
        'england ii':'ENG','rep. of ireland':'IRL','trinidad & tobago':'TRI','st. kitts and nevis':'SKN',
        'sao tome and principe':'STP','st. lucia':'LCA','saint lucia':'LCA','st. vincent and the grenadines':'VCT',
        'antigua and barbuda':'ATG','dominica':'DMA','grenada':'GRD','barbados':'BRB',
        'bermuda':'BER','puerto rico':'PUR','cayman islands':'CYM','curacao':'CUW','aruba':'ARU',
        'french guiana':'GUF','suriname':'SUR','guyana':'GUY','belize':'BLZ','bahamas':'BAH',
        'gambia':'GAM','senegal ii':'SEN','liberia':'LBR','sierra leone':'SLE','guinea bissau':'GNB',
        'sudan':'SDN','south sudan':'SSD','libya':'LBY','somalia':'SOM','eritrea':'ERI',
        'djibouti':'DJI','central african republic':'CAF','chad ii':'CHA','sao tome':'STP',
        'malawi':'MWI','rwanda ii':'RWA','burundi ii':'BDI','seychelles':'SYC','mauritania':'MTN',
        'nigeria ii':'NGA','germany ii':'GER','germany west':'GER','soviet union':'RUS',
        'czechoslovakia':'CZE','yugoslavia':'SRB','ussr':'RUS','west germany':'GER',
        'holland':'NED','republic of ireland ii':'IRL','northern ireland ii':'NIR',
        'ivorycoast':'CIV','cotedivoire':'CIV','ivory coast':'CIV',"côte d'ivoire":'CIV',
        'bosnia and herzegovina':'BIH','bosnia-herzegovina':'BIH','dominican republic':'DOM',
        'luxembourg':'LUX','martinique':'MTQ','congo':'COG','republic of the congo':'COG',
        'guadeloupe':'GLP',
        'korea':'KOR','ir iran':'IRN',
        'brunei darussalam':'BRU','macao':'HKG','china pr ii':'CHN','pfk':'TAH',
        'st kitts and nevis':'SKN','st lucia':'LCA','st vincent and the grenadines':'VCT',
        'cape verde islands':'CPN','netherlands antilles':'CUW','serbia and montenegro':'SRB',
        'turks and caicos islands':'TCA','virgin islands':'VGB','us virgin islands':'VGB',
        'greenland':'GRL','faroe islands':'FRO','isle of man':'IMN','jersey':'JEY','guernsey':'GGY',
        'montserrat':'MSR','anguilla':'AIA','british virgin islands':'VGB',
        'equatorial guinea ii':'EQG','sao tome and príncipe':'STP','st.pierre and miquelon':'SPM',
        'wallis and futuna':'WLF','samoa':'SAM','american samoa':'ASA','guam':'GUM',
        'northern mariana islands':'MNP','tonga':'TON','kiribati':'KIR','micronesia':'FSM',
        'palau':'PLW','nauru':'NRU','marshall islands':'MHL',
    }

    EN_PT_N = {norm(kk): vv for kk, vv in EN_PT.items()}
    out_players = []
    used_ids = set()
    photo_manifest = {}
    for p in final_players:
        pid = p.get('id')
        if pid in used_ids:
            continue
        used_ids.add(pid)
        nat_code = 'OUT'
        _nc = ALT3.get(p.get('nationCode'), p.get('nationCode'))
        if _nc and _nc in NATIONS:
            nat_code = _nc
        elif p.get('nation'):
            k = norm(p['nation'])
            if k in EN_PT_N: nat_code = EN_PT_N[k]
            elif k in EN_PT: nat_code = EN_PT[k]
            else:
                for code,(pt,fl,st) in NATIONS.items():
                    if norm(pt) == k: nat_code = code; break
        oa = p.get('oa') or 50
        out_players.append({
            'id': pid,
            'name': p.get('name') or '—',
            'short': p.get('shortName') or p.get('name') or '—',
            'age': p.get('age') or 25,
            'pos': (p.get('positions') or ['CM'])[0],
            'sec': (p.get('positions') or ['CM'])[1:4],
            'oa': oa,
            'pot': max(oa, p.get('pot') or oa),
            'nat': nat_code,
            'club': p.get('clubId'),
            'h': p.get('height'),
            'w': p.get('weight'),
            'foot': p.get('foot') or 'Direito',
            'dob': p.get('dob'),
            'attrs': p.get('attrs'),
            'agr': p.get('aggression') or 55,
            'src': p.get('src'),
            'oaSrc': p.get('oaSrc'),
            'clubSrc': p.get('clubSrc'),
            'attrsSrc': p.get('attrsSrc', 'fifa22'),
            'sofifa': p.get('sofifa'),
            'valueEur': p.get('valueEur'),
            'wageEur': p.get('wageEur'),
        })

    # clubes finais (com contagem)
    squad_count = defaultdict(int)
    for p in out_players:
        if p['club']: squad_count[p['club']] += 1
    out_clubs = []
    for c in clubs:
        if c['league'] is None and not c['container']:
            continue
        if c.get('dropped'):
            continue
        if c['league'] is None and c['container']:
            # mantém apenas containers com jogadores
            if squad_count.get(c['id'], 0) == 0: continue
        cc = dict(c)
        cc['n'] = squad_count.get(c['id'], 0)
        out_clubs.append(cc)

    leagues_out = []
    for l in LEAGUES:
        n = sum(1 for c in out_clubs if c['league'] == l['id'] and c.get('playable'))
        if n == 0:
            continue
        leagues_out.append({k: l[k] for k in ('id','name','country','tier')} | {'clubs': n})

    nations_out = {code: {'name': pt, 'flag': flag, 'strength': st}
                   for code, (pt, flag, st) in NATIONS.items()}

    stats = {
        'players': len(out_players),
        'clubs': len(out_clubs),
        'playable_clubs': sum(1 for c in out_clubs if c['playable']),
        'free_agents': sum(1 for p in out_players if not p['club']),
        'by_src': {},
        'by_oaSrc': {},
        'by_clubSrc': {},
        'by_attrsSrc': {},
        'short_clubs': short_clubs,
        'clubes_fora': dropped_clubs,
        'ligas_fora': leagues_gone,
        'wf26_applied': wf26_count,
        'wf26_matched': wf26_matched,
        'modelo_wc26': wc_modeled,
        'applied': applied,
        'fifa_club_applied': fifa_club_applied,
        'wc_club_applied': wc_applied_club,
        'fpl_applied': fpl_applied,
        'missing_attrs_model': missing_attrs,
        'excluidos_sem_avaliacao': wc_excluded,
        'oa_range': [min(p['oa'] for p in out_players), max(p['oa'] for p in out_players)],
    }
    for p in out_players:
        stats['by_src'][p['src']] = stats['by_src'].get(p['src'], 0) + 1
        stats['by_oaSrc'][p.get('oaSrc') or '—'] = stats['by_oaSrc'].get(p.get('oaSrc') or '—', 0) + 1
        stats['by_clubSrc'][p.get('clubSrc') or 'sem_clube'] = stats['by_clubSrc'].get(p.get('clubSrc') or 'sem_clube', 0) + 1
        stats['by_attrsSrc'][p.get('attrsSrc') or '—'] = stats['by_attrsSrc'].get(p.get('attrsSrc') or '—', 0) + 1

    # --- dados reais de estádio (club_facts.json) -----------------------------------
    club_facts = None
    _cf_path = os.path.join(D, 'club_facts.json')
    if os.path.exists(_cf_path):
        with open(_cf_path, encoding='utf-8') as fh:
            club_facts = json.load(fh)
        by_cid = {c['id']: c for c in clubs}
        _st_real = 0
        for _cid, _f in club_facts.get('clubs', {}).items():
            _c = by_cid.get(_cid)
            if not _c:
                continue
            _v = club_facts.get('venues', {}).get(_f.get('venue') or '')
            if not _v:
                continue
            _cap = _v.get('capacity')
            _vkey = str(_f.get('venue') or '')
            _c['stadium'].update({
                'name': _v.get('name') or '—',
                # capacidade real quando documentada; senão mantém default de simulação
                'capacity': _cap if isinstance(_cap, (int, float)) else 30000,
                'capacityReal': _cap if isinstance(_cap, (int, float)) else None,
                'sourced': True,
                'city': _v.get('city'),
                'opened': _v.get('opened'),
                'photo': _v.get('photo'),
                # venueQ só quando é item Wikidata real (chaves slug do projeto ficam null)
                'venueQ': _vkey if re.fullmatch(r'Q\d+', _vkey) else None,
                'commonName': _v.get('commonName'),
            })
            _st_real += 1
        stats['stadiums_real'] = _st_real
        stats['facts_clubs'] = sum(1 for _cid in club_facts.get('clubs', {}) if _cid in by_cid)

    data = {
        'meta': {
            'generated': '2026-12-15',
            'season': '2026/27',
            'sources': [
                'EA SPORTS FIFA 22 via sofifa (atributos, pés, altura, nascimento) — snapshot 2021/22',
                'SoFIFA FC 26 top-100 — snapshot 2025/26',
                'SoFIFA FC 27 (páginas consultadas em dez/2026) — overall/clube atuais',
                'Rising Transfers Copa do Mundo 2026 (CC BY 4.0) — clube atual jun/2026',
                'Fantasy Premier League 25/26 — elencos PL mai/2026',
                'openfootball football.json + openfootball/brazil (CC0) — clubes 2026/27',
                'FBref — clubes MLS 2026',
                'worldfootball.net — elencos reais Botafogo/Vasco/Cruzeiro (dez/2026)',
                'Wikidata — estádios, capacidades, fundação, presidentes e técnicos (consulta 15/12/2026)',
                'Lista de estádios dos clubes jogáveis — nome + capacidade (curadoria do projeto, consulta15/12/2026)',
                'Deloitte Football Money League 2026 — receitas temporada 2024/25 (€ milhões)',
                'Forbes — Most Valuable Soccer Teams 2026 (mai/2026, estimativa; US$ bilhões)',
                'Atributos LaLiga (22 por jogador + geral/disciplina/agressividade + posições) — documento do usuário laliga_atributos_324_jogadores (v2/v3, dez/2026); posições seguras aplicadas pela regra linha-mantida/worldfootball-confirma',
                'Atributos Serie A (22 por jogador + geral/disciplina/agressividade + posições) — documento do usuário serie_a_324_jogadores.csv (dez/2026); posições seguras pela regra linha-mantida/worldfootball-confirma (fonte wf_seriea.json, worldfootball.net co111)',
                'Atributos Bundesliga (22 por jogador + geral/disciplina/agressividade + posições) — documento do usuário bundesliga_atributos_306_jogadores.csv (dez/2026; typo do doc "Lochoshoshvili" corrigido p/ Lochoshvili); posições seguras pela regra linha-mantida/worldfootball-confirma (fonte wf_ger.json)',
                'Atributos Ligue 1 (22 por jogador + geral/disciplina/agressividade + posições) — documento do usuário ligue_1_atributos_305_jogadores.csv (dez/2026; duplicata Moïse Bombito sem dob removida do jogo via fra_fixes); posições seguras pela regra linha-mantida/worldfootball-confirma (fonte wf_fra.json)',
            ],
            'stats': stats,
        },
        'nations': nations_out,
        'leagues': leagues_out,
        'clubs': out_clubs,
        'players': out_players,
    }

    # documento da LaLiga (sobrepõe attrs/geral/disciplina/agressividade + posições seguras)
    _laliga = apply_doc_attrs(data, 'esp', 'laliga_atributos.csv', 'laliga',
                              wf_key_map={
                                  'cl_fc-barcelona': 'fc-barcelona', 'cl_real-madrid-cf': 'real-madrid',
                                  'cl_club-atletico-de-madrid': 'atletico-madrid', 'cl_athletic-club': 'athletic-club',
                                  'cl_real-sociedad-de-futbol': 'real-sociedad', 'cl_real-betis-balompie': 'real-betis',
                                  'cl_sevilla-fc': 'sevilla-fc', 'cl_villarreal-cf': 'villarreal-cf',
                                  'cl_rc-celta-de-vigo': 'celta-de-vigo', 'cl_valencia-cf': 'valencia-cf',
                                  'cl_getafe-cf': 'getafe-cf', 'cl_ca-osasuna': 'ca-osasuna',
                                  'cl_rayo-vallecano-de-madrid': 'rayo-vallecano', 'cl_deportivo-alaves': 'deportivo-alaves',
                                  'cl_rcd-espanyol-de-barcelona': 'rcd-espanyol-de-barcelona', 'cl_malaga-cf': 'malaga-cf',
                                  'cl_levante-ud': 'levante-ud', 'cl_elche-cf': 'elche-cf'})
    stats['laliga_attrs_doc'] = _laliga['attrs']
    stats['laliga_pos_doc'] = _laliga['pos_applied']
    stats['laliga_pos_mantidas'] = _laliga['pos_kept']
    # documento Serie A (atributos + posições seguras — mesma regra da LaLiga,
    # árbitro = worldfootball Itália em tools/data/wf_seriea.json)
    _seriea = apply_doc_attrs(data, 'ita', 'serie_a_324_jogadores.csv', 'seriea',
                              wf_key_map={
                                  'cl_ac-milan': 'ac-milan', 'cl_ac-monza': 'ac-monza',
                                  'cl_acf-fiorentina': 'acf-fiorentina', 'cl_as-roma': 'as-roma',
                                  'cl_atalanta-bc': 'atalanta', 'cl_bologna-fc-1909': 'bologna-fc',
                                  'cl_cagliari-calcio': 'cagliari-calcio', 'cl_fc-internazionale-milano': 'inter',
                                  'cl_genoa-cfc': 'genoa-cfc', 'cl_juventus-fc': 'juventus',
                                  'cl_parma-calcio-1913': 'parma-calcio-1913', 'cl_ss-lazio': 'lazio-roma',
                                  'cl_ssc-napoli': 'ssc-napoli', 'cl_torino-fc': 'torino-fc',
                                  'cl_us-lecce': 'us-lecce', 'cl_us-sassuolo-calcio': 'us-sassuolo',
                                  'cl_udinese-calcio': 'udinese-calcio', 'cl_venezia-fc': 'venezia-fc'},
                              wf_file='wf_seriea.json')
    stats['seriea_attrs_doc'] = _seriea['attrs']
    stats['seriea_pos_doc'] = _seriea['pos_applied']
    stats['seriea_pos_mantidas'] = _seriea['pos_kept']
    stats['seriea_pos_divergentes'] = _seriea['pos_diff']
    # documento Bundesliga (atributos + posições seguras — árbitro wf_ger.json)
    _ger = apply_doc_attrs(data, 'ger', 'bundesliga_atributos_306_jogadores.csv', 'bundesliga',
                           wf_key_map={
                               'cl_1-fc-koln': '1-fc-koeln', 'cl_1-fc-union-berlin': '1-fc-union-berlin',
                               'cl_1-fsv-mainz-05': '1-fsv-mainz-05', 'cl_bayer-04-leverkusen': 'bayer-leverkusen',
                               'cl_borussia-dortmund': 'borussia-dortmund',
                               'cl_borussia-monchengladbach': 'bor-moenchengladbach',
                               'cl_eintracht-frankfurt': 'eintracht-frankfurt', 'cl_fc-augsburg': 'fc-augsburg',
                               'cl_fc-bayern-munchen': 'bayern-munich', 'cl_fc-schalke-04': 'fc-schalke-04',
                               'cl_hamburger-sv': 'hamburger-sv', 'cl_rb-leipzig': 'rb-leipzig',
                               'cl_sc-freiburg': 'sc-freiburg', 'cl_sc-paderborn-07': 'sc-paderborn-07',
                               'cl_sv-werder-bremen': 'werder-bremen', 'cl_tsg-1899-hoffenheim': 'tsg-hoffenheim',
                               'cl_vfb-stuttgart': 'vfb-stuttgart'},
                           wf_file='wf_ger.json')
    stats['bundesliga_attrs_doc'] = _ger['attrs']
    stats['bundesliga_pos_doc'] = _ger['pos_applied']
    stats['bundesliga_pos_mantidas'] = _ger['pos_kept']
    stats['bundesliga_pos_divergentes'] = _ger['pos_diff']
    # documento Ligue 1 (atributos + posições seguras — árbitro wf_fra.json)
    _fra = apply_doc_attrs(data, 'fra', 'ligue_1_atributos_305_jogadores.csv', 'ligue1',
                           wf_key_map={
                               'cl_aj-auxerre': 'aj-auxerre', 'cl_as-monaco-fc': 'as-monaco-fc',
                               'cl_angers-sco': 'angers-sco', 'cl_es-troyes-ac': 'es-troyes-ac',
                               'cl_fc-lorient': 'fc-lorient', 'cl_le-havre-ac': 'le-havre-ac',
                               'cl_lille-osc': 'lille-osc', 'cl_ogc-nice': 'ogc-nice',
                               'cl_olympique-lyonnais': 'olympique-lyonnais',
                               'cl_olympique-de-marseille': 'olympique-de-marseille',
                               'cl_paris-fc': 'paris-fc', 'cl_paris-saint-germain-fc': 'paris-saint-germain-fc',
                               'cl_rc-strasbourg-alsace': 'rc-strasbourg-alsace',
                               'cl_racing-club-de-lens': 'racing-club-de-lens',
                               'cl_stade-brestois-29': 'stade-brestois-29',
                               'cl_stade-rennais-fc-1901': 'stade-rennais-fc-1901',
                               'cl_toulouse-fc': 'toulouse-fc'},
                           wf_file='wf_fra.json')
    stats['ligue1_attrs_doc'] = _fra['attrs']
    stats['ligue1_pos_doc'] = _fra['pos_applied']
    stats['ligue1_pos_mantidas'] = _fra['pos_kept']
    stats['ligue1_pos_divergentes'] = _fra['pos_diff']

    os.makedirs(os.path.join(ROOT, 'js', 'data'), exist_ok=True)
    out_js = os.path.join(ROOT, 'js', 'data', 'world.js')
    with open(out_js, 'w', encoding='utf-8') as f:
        f.write('// GERADO POR tools/build_real_data.py — NÃO EDITAR MANUALMENTE.\n')
        f.write('// Fontes e proveniência: meta.sources (mesmo arquivo).\n')
        f.write('export const WORLD_DATA = ')
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
        f.write(';\n')
    out_json = os.path.join(ROOT, 'js', 'data', 'world.json')
    with open(out_json, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))

    # módulo ES com fatos reais dos clubes (fontes em _meta)
    if club_facts:
        out_cf = os.path.join(ROOT, 'js', 'data', 'club_facts.js')
        with open(out_cf, 'w', encoding='utf-8') as f:
            f.write('// GERADO POR tools/build_real_data.py a partir de tools/data/club_facts.json — NÃO EDITAR.\n')
            f.write('export const FACTS_META = ')
            json.dump(club_facts.get('_meta', {}), f, ensure_ascii=False, separators=(',', ':'))
            f.write(';\nexport const CLUB_FACTS = ')
            json.dump(club_facts.get('clubs', {}), f, ensure_ascii=False, separators=(',', ':'))
            f.write(';\nexport const VENUES = ')
            json.dump(club_facts.get('venues', {}), f, ensure_ascii=False, separators=(',', ':'))
            f.write(';\nexport const CLUB_FINANCE = ')
            json.dump(club_facts.get('finance', {}), f, ensure_ascii=False, separators=(',', ':'))
            f.write(';\n')

    # relatório
    print(json.dumps(stats, ensure_ascii=False, indent=1)[:4000])
    print('\nClubes com elenco <14:', len(short_clubs))
    for s in short_clubs[:60]:
        print('  ', s)

if __name__ == '__main__':
    main()
