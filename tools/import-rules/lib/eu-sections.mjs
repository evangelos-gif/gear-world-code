// Feeds in German, Dutch, French, Spanish, Italian, Polish and Danish on the new-engine sites (TGW, SGW, PGW, AGW, BGW,
// VGW, ZGW): Priority B of «Λείπουν 28-11» (chat 7 and the owner, 28 Nov 2026: «να μπουν Α και Β»; chat 3, lessons L165,
// L247, L248). The sites' own rules (sites/<site>/category-rules.js) read English names and folders only: "Laufschuhe für Herren",
// "Telefoonhoesjes voor Samsung", "Neumáticos de verano" match none of their words. sources.json "sections": "eu" with
// "language": "de" (nl, fr, es, it, pl, da) sends a row here (tools/tgw-import-plan.mjs): the English words for what the
// product IS are found in its name and in the shop's folders and added after them, and the site's own classify() decides
// with them, with all its yes and no lists (L14). The name the visitor sees stays as the shop wrote it: these shops are
// seen only where their language is spoken (deliversTo.languages, L165).
//  - Only the kind of product is translated (shoe, case, charger, helmet ...), never the brand or the model.
//  - German, Dutch and Danish glue words together ("Laufschuhe", "Telefoonhoesje", "Cykelhjelm"): the LAST part of a word
//    is what it is, so those lists are word endings. French, Spanish, Italian and Polish keep words apart (with endings for
//    the plural and the case): their lists are word beginnings.
//  - A UK site's checks that only make sense for UK buyers (a "EU" plug, a QWERTZ keyboard: "not for UK buyers", L64) do
//    not apply to a shop seen only in its own country: the words "EU", "Schuko", "QWERTZ", "AZERTY" and a country's name
//    are taken out of the text the rules read (never out of the name shown).
//  - The subcategory: the shop's last folder in English when this list knows it, else as the shop wrote it.

const ESC = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// German, Dutch, Danish: a word that ENDS with one of the stems ("Laufschuhe" ends with "schuhe").
const ENDS = stems => new RegExp(`(?:^|[^\\p{L}\\d])[\\p{L}\\d-]*?(?:${stems.join('|')})(?=$|[^\\p{L}\\d])`, 'iu');
// French, Spanish, Italian, Polish: a word that BEGINS with one of the stems ("zapatillas" begins with "zapatill").
const BEGINS = stems => new RegExp(`(?<![\\p{L}\\d])(?:${stems.join('|')})[\\p{L}]*`, 'iu');
const COMPOUND = new Set(['de', 'nl', 'da']);

// [English words the site rules know, { language: [stems] }]. Order does not matter: every match adds its words.
const T = [
  // ---------- phones, computers, tech ----------
  ['smartphone mobile phone', { de: ['handy', 'handys', 'smartphone', 'smartphones', 'mobiltelefon', 'mobiltelefone'], nl: ['mobiele telefoon', 'mobiele telefoons', 'smartphone', 'smartphones', 'telefoon', 'telefoons'], fr: ['smartphone', 'téléphone mobile', 'téléphones mobiles', 'portable'], es: ['smartphone', 'teléfono móvil', 'móvil', 'moviles'], it: ['smartphone', 'cellular'], pl: ['smartfon', 'telefon komórkow'], da: ['mobiltelefon', 'smartphone'] }],
  ['phone case', { de: ['hülle', 'hüllen', 'handyhülle', 'schutzhülle', 'case', 'cover', 'backcover', 'klapphülle', 'bookcase', 'tasche für'], nl: ['hoes', 'hoesje', 'hoesjes', 'hoes voor', 'back cover', 'backcover', 'bookcase', 'telefoonhoes', 'telefoonhoesje', 'telefoonhoesjes'], fr: ['coque', 'étui', 'housse'], es: ['funda'], it: ['custodia', 'cover'], pl: ['etui', 'obudow'], da: ['cover', 'etui', 'mobilcover'] }],
  ['screen protector tempered glass', { de: ['schutzfolie', 'displayschutz', 'panzerglas', 'schutzglas', 'displayschutzfolie'], nl: ['screenprotector', 'screen protector', 'beschermglas', 'gehard glas'], fr: ['verre trempé', 'protection écran', 'film protecteur'], es: ['protector de pantalla', 'cristal templado'], it: ['pellicola', 'vetro temperato'], pl: ['szkło hartowan', 'folia ochronn'], da: ['skærmbeskytter', 'beskyttelsesglas'] }],
  ['charger', { de: ['ladegerät', 'ladegeräte', 'netzladegerät', 'ladeadapter', 'netzteil', 'netzteile', 'ladestation', 'kfz-ladegerät', 'schnellladegerät'], nl: ['oplader', 'opladers', 'lader', 'laders', 'adapter', 'adapters', 'laadstation', 'thuislader', 'autolader'], fr: ['chargeur', 'chargeurs'], es: ['cargador', 'cargadores'], it: ['caricabatteri', 'caricatore'], pl: ['ładowark'], da: ['oplader', 'ladere'] }],
  ['cable', { de: ['kabel', 'ladekabel', 'datenkabel', 'hdmi-kabel', 'usb-kabel', 'netzkabel'], nl: ['kabel', 'kabels', 'laadkabel', 'oplaadkabel'], fr: ['câble', 'câbles'], es: ['cable', 'cables'], it: ['cavo', 'cavi'], pl: ['kabel', 'przewód'], da: ['kabel', 'kabler'] }],
  ['power bank', { de: ['powerbank', 'powerbanks'], nl: ['powerbank', 'powerbanks'], fr: ['batterie externe'], es: ['batería externa'], it: ['batteria esterna'], pl: ['powerbank'], da: ['powerbank'] }],
  ['laptop', { de: ['laptop', 'laptops', 'notebook', 'notebooks'], nl: ['laptop', 'laptops', 'notebook'], fr: ['ordinateur portable', 'pc portable'], es: ['portátil', 'portatil'], it: ['notebook', 'portatile'], pl: ['laptop'], da: ['bærbar'] }],
  ['laptop sleeve', { de: ['laptoptasche', 'notebooktasche', 'laptophülle'], nl: ['laptophoes', 'laptophoezen', 'laptoptas', 'laptopsleeve', 'laptop sleeve', 'laptops sleeves'], fr: ['housse pc'], es: ['funda portátil'], it: ['custodia notebook'], pl: ['torba na laptop'], da: ['computertaske'] }],
  ['tablet', { de: ['tablet', 'tablets'], nl: ['tablet', 'tablets'], fr: ['tablette'], es: ['tablet', 'tableta'], it: ['tablet'], pl: ['tablet'], da: ['tablet'] }],
  ['monitor', { de: ['monitor', 'monitore', 'bildschirm', 'bildschirme'], nl: ['monitor', 'monitoren', 'beeldscherm'], fr: ['écran pc', 'moniteur'], es: ['monitor'], it: ['monitor'], pl: ['monitor'], da: ['skærm'] }],
  ['keyboard', { de: ['tastatur', 'tastaturen'], nl: ['toetsenbord', 'toetsenborden'], fr: ['clavier'], es: ['teclado'], it: ['tastiera'], pl: ['klawiatur'], da: ['tastatur'] }],
  ['computer mouse', { de: ['maus', 'mäuse'], nl: ['muis', 'muizen'], fr: ['souris'], es: ['ratón'], it: ['mouse'], pl: ['mysz'], da: ['mus'] }],
  ['printer', { de: ['drucker', 'laserdrucker', 'tintenstrahldrucker'], nl: ['printer', 'printers', 'inkjetprinter', 'inkjetprinters', 'laserprinter', 'laserprinters'], fr: ['imprimante'], es: ['impresora'], it: ['stampante'], pl: ['drukark'], da: ['printer'] }],
  ['ink cartridges', { de: ['patrone', 'patronen', 'druckerpatrone', 'tintenpatrone'], nl: ['cartridge', 'cartridges', 'inktcartridge', 'inktcartridges', 'inktcartridge combinatie'], fr: ['cartouche'], es: ['cartucho'], it: ['cartuccia'], pl: ['tusz'], da: ['blækpatron'] }],
  ['toner', { de: ['toner'], nl: ['toner', 'toner cartridge', 'tonercartridge'], fr: ['toner'], es: ['tóner'], it: ['toner'], pl: ['toner'], da: ['toner'] }],
  ['headphones', { de: ['kopfhörer', 'ohrhörer', 'in-ear-kopfhörer', 'over-ear kopfhörer', 'bluetooth-kopfhörer'], nl: ['koptelefoon', 'koptelefoons', 'hoofdtelefoon', 'hoofdtelefoons', 'hoofdtelefoons met noisecancelling'], fr: ['casque audio', 'écouteurs'], es: ['auriculares', 'cascos'], it: ['cuffie', 'auricolari'], pl: ['słuchawk'], da: ['hovedtelefoner', 'høretelefoner'] }],
  ['earbuds', { de: ['in-ear', 'earbuds'], nl: ['oordopjes', 'oortjes', 'in ear oordopjes', 'in ear oordopjes non apple'], fr: ['écouteurs sans fil'], es: ['auriculares inalámbricos'], it: ['auricolari wireless'], pl: ['słuchawki bezprzewodowe'], da: ['earbuds'] }],
  ['gaming headset', { de: ['gaming-headset', 'headset', 'headsets'], nl: ['gaming headset', 'gaming headsets', 'headset', 'headsets'], fr: ['casque gaming', 'casque gamer'], es: ['auriculares gaming'], it: ['cuffie gaming'], pl: ['słuchawki gamingowe'], da: ['gaming headset'] }],
  ['speakers', { de: ['lautsprecher', 'boxen', 'standlautsprecher', 'regallautsprecher', 'aktivlautsprecher', 'bluetooth-lautsprecher', 'center-lautsprecher', 'on-wall-lautsprecher'], nl: ['speaker', 'speakers', 'luidspreker', 'luidsprekers', 'bluetooth speakers', 'non-party speakers', 'party speakers'], fr: ['enceinte', 'enceintes', 'haut-parleur'], es: ['altavoz', 'altavoces'], it: ['altoparlant', 'cassa bluetooth', 'diffusori'], pl: ['głośnik'], da: ['højttaler', 'højttalere'] }],
  ['soundbar', { de: ['soundbar', 'soundbars'], nl: ['soundbar', 'soundbars'], fr: ['barre de son'], es: ['barra de sonido'], it: ['soundbar'], pl: ['soundbar'], da: ['soundbar'] }],
  ['subwoofer', { de: ['subwoofer'], nl: ['subwoofer', 'subwoofers'], fr: ['caisson de basses'], es: ['subwoofer'], it: ['subwoofer'], pl: ['subwoofer'], da: ['subwoofer'] }],
  ['amplifier hi-fi', { de: ['verstärker', 'vollverstärker', 'stereo-verstärker', 'endstufe', 'endstufen', 'vorstufe', 'vorstufen', 'stereo-vorstufen', 'av-receiver', 'phono-vorverstärker', 'kopfhörerverstärker', 'hifi'], nl: ['versterker', 'versterkers', 'receiver', 'receivers'], fr: ['amplificateur'], es: ['amplificador'], it: ['amplificatore'], pl: ['wzmacniacz'], da: ['forstærker'] }],
  ['turntable', { de: ['plattenspieler', 'plattenspieler mit riemenantrieb', 'plattenspieler mit direktantrieb', 'tonabnehmer'], nl: ['platenspeler', 'platenspelers'], fr: ['platine vinyle'], es: ['tocadiscos'], it: ['giradischi'], pl: ['gramofon'], da: ['pladespiller'] }],
  ['audio receivers hi-fi', { de: ['cd-player', 'netzwerkplayer', 'streamer', 'high-res-streamer', 'dac', 'd/a-wandler', 'tuner', 'digitalradio', 'dab-radio', 'internetradio'], nl: ['dab radio', 'radio', 'radio’s'], fr: ['radio dab'], es: ['radio dab'], it: ['radio dab'], pl: ['radio'], da: ['dab radio'] }],
  ['microphones', { de: ['mikrofon', 'mikrofone'], nl: ['microfoon', 'microfoons'], fr: ['microphone'], es: ['micrófono'], it: ['microfono'], pl: ['mikrofon'], da: ['mikrofon'] }],
  ['televisions', { de: ['fernseher', 'tv-gerät', 'fernsehgerät'], nl: ['televisie', 'televisies'], fr: ['téléviseur', 'télévision'], es: ['televisor', 'televisión'], it: ['televisor'], pl: ['telewizor'], da: ['fjernsyn'] }],
  // A phone's own spare parts (GSMnet's "Service Pack" displays, buttons and glue; iRepairshop): "spare part" is on TGW's no list.
  ['spare part', { de: ['service pack', 'ersatzteil', 'ersatzteile', 'reparatur', 'reparaturset', 'klebstoff', 'kleber', 'platine', 'ladeanschlussplatine', 'flexkabel', 'display mit touchscreen', 'touchscreen-display', 'akkudeckel', 'rückseite', 'rahmen', 'lautstärketaste', 'on-off-taste', 'on-off-knopf', 'kameraglas', 'kamera-glas', 'lautsprecher-modul', 'hörmuschel', 'vibrationsmotor', 'sim-kartenleser', 'sim-tray', 'simkartenhalter'], nl: ['service pack', 'onderdeel', 'onderdelen', 'reparatie', 'reparatieset', 'lijm', 'flexkabel', 'display met touchscreen', 'scherm met touchscreen', 'achterkant', 'behuizing', 'knop', 'oorspeaker', 'luidspreker module', 'simkaartlezer', 'simkaarthouder', 'camera lens glas', 'laadconnector', 'oplaadpoort'], fr: ['pack de service', 'pièce de rechange', 'pièces détachées', 'écran tactile', 'nappe', 'colle', 'bouton on-off', 'bouton volume', 'capteur d’empreinte', 'capteur d’empreintes', 'vitre caméra', 'connecteur de charge', 'carte avec connecteur', 'haut-parleur interne', 'tiroir sim', 'lecteur de carte sim', 'cadre'], es: ['pieza de repuesto', 'repuesto'], it: ['ricambio'], pl: ['część zamienna'], da: ['reservedel'] }],
  ['projectors', { de: ['beamer', 'projektor'], nl: ['beamer', 'beamers', 'projector'], fr: ['projecteur', 'vidéoprojecteur'], es: ['proyector'], it: ['proiettore'], pl: ['projektor'], da: ['projektor'] }],
  ['tv wall mount', { de: ['tv-halterung', 'tv-halterungen', 'wandhalterung', 'tv-wandhalterung'], nl: ['tv beugel', 'tv muurbeugel', 'muurbeugel', 'tv-beugel'], fr: ['support tv'], es: ['soporte tv'], it: ['staffa tv'], pl: ['uchwyt tv'], da: ['tv-vægbeslag'] }],
  ['streaming box', { de: ['receiver', 'sat-receiver', 'dvb-t2', 'kabelreceiver', 'set top box', 'set-top-box', 'ip-receiver', 'iptv'], nl: ['mediaspeler', 'streaming'], fr: ['box tv'], es: ['receptor tv'], it: ['decoder'], pl: ['dekoder'], da: ['tv-boks'] }],
  ['camera', { de: ['kamera', 'kameras', 'digitalkamera', 'systemkamera', 'spiegelreflexkamera', 'fotokamera'], nl: ['camera', 'camera’s', 'fotocamera', 'systeemcamera', 'spiegelreflexcamera', 'csc full frame', 'csc'], fr: ['appareil photo'], es: ['cámara'], it: ['fotocamera'], pl: ['aparat'], da: ['kamera'] }],
  ['action camera', { de: ['actioncam', 'action-cam', 'actionkamera'], nl: ['actiecamera', 'action camera', 'actiecamera’s'], fr: ['caméra sport'], es: ['cámara deportiva'], it: ['action cam'], pl: ['kamera sportowa'], da: ['actionkamera'] }],
  ['trail camera camera', { de: ['wildkamera', 'wildkameras', 'fotofalle', 'außenkameras', 'überwachungskamera für wild'], nl: ['wildcamera'], fr: ['caméra de chasse'], es: ['cámara de caza'], it: ['fototrappola'], pl: ['fotopułapk'], da: ['vildtkamera'] }],
  ['drones', { de: ['drohne', 'drohnen', 'quadrocopter'], nl: ['drone', 'drones', 'drones onder 250gram', 'quadcopter'], fr: ['drone'], es: ['dron', 'drones'], it: ['drone'], pl: ['dron'], da: ['drone', 'droner'] }],
  ['gimbal', { de: ['gimbal'], nl: ['gimbal', 'gimbals'], fr: ['stabilisateur'], es: ['estabilizador'], it: ['stabilizzatore'], pl: ['gimbal'], da: ['gimbal'] }],
  ['security cameras', { de: ['überwachungskamera', 'überwachungskameras', 'ip-kamera', 'sicherheitskamera'], nl: ['ip-camera', 'ip-camera’s', "ip-camera's", 'beveiligingscamera', 'beveiligingscamera’s'], fr: ['caméra de surveillance'], es: ['cámara de vigilancia'], it: ['telecamera di sicurezza'], pl: ['kamera monitoringu'], da: ['overvågningskamera'] }],
  ['video doorbell', { de: ['videotürklingel', 'türklingel'], nl: ['video deurbel', 'deurbel', 'deurbellen'], fr: ['sonnette vidéo'], es: ['timbre'], it: ['videocitofono'], pl: ['wideodomofon'], da: ['dørklokke'] }],
  ['smart light bulbs', { de: ['smarte lampe', 'smart-lampe', 'smarte glühbirne'], nl: ['slimme lamp', 'slimme lampen', 'smart lampen', 'smart lamp'], fr: ['ampoule connectée'], es: ['bombilla inteligente'], it: ['lampadina smart'], pl: ['inteligentna żarówka'], da: ['smart pære'] }],
  ['smart plug', { de: ['smarte steckdose', 'wlan-steckdose'], nl: ['slimme stekker', 'slimme stekkers'], fr: ['prise connectée'], es: ['enchufe inteligente'], it: ['presa smart'], pl: ['inteligentne gniazdko'], da: ['smart stik'] }],
  ['smartwatch', { de: ['smartwatch', 'smartwatches', 'fitnesstracker', 'fitness-tracker'], nl: ['slimme horloges', 'smartwatch', 'smartwatches', 'activity tracker', 'sporthorloge', 'sporthorloges'], fr: ['montre connectée'], es: ['reloj inteligente'], it: ['smartwatch'], pl: ['smartwatch'], da: ['smartwatch'] }],
  ['watch straps', { de: ['armband', 'armbänder', 'uhrenarmband'], nl: ['bandje', 'bandjes', 'horlogeband', 'horlogebandjes'], fr: ['bracelet de montre'], es: ['correa de reloj'], it: ['cinturino'], pl: ['pasek do zegarka'], da: ['urrem'] }],
  ['routers wi-fi', { de: ['router', 'wlan-router', 'mesh', 'repeater', 'wlan'], nl: ['router', 'routers', 'mesh wifi', 'wifi versterker', 'wifi'], fr: ['routeur', 'répéteur'], es: ['router', 'repetidor'], it: ['router', 'ripetitore'], pl: ['router'], da: ['router'] }],
  ['network switch ethernet', { de: ['netzwerk-kabel', 'netzwerkkabel', 'netzwerkswitch', 'netzwerk-switch'], nl: ['netwerkkabel', 'netwerk switch', 'netwerkswitch'], fr: ['câble réseau'], es: ['cable de red'], it: ['cavo di rete'], pl: ['kabel sieciowy'], da: ['netværkskabel'] }],
  ['nas', { nl: ['nas excl. hdd', 'nas'], de: ['nas'] }],
  ['ssd hard drive', { de: ['festplatte', 'festplatten', 'ssd'], nl: ['harde schijf', 'harde schijven', 'ssd'], fr: ['disque dur', 'ssd'], es: ['disco duro'], it: ['disco rigido'], pl: ['dysk'], da: ['harddisk'] }],
  ['memory card', { de: ['speicherkarte', 'speicherkarten', 'microsd'], nl: ['geheugenkaart', 'geheugenkaarten', 'microsd'], fr: ['carte mémoire'], es: ['tarjeta de memoria'], it: ['scheda di memoria'], pl: ['karta pamięci'], da: ['hukommelseskort'] }],
  ['usb flash drive', { de: ['usb-stick'], nl: ['usb-stick', 'usb stick'], fr: ['clé usb'], es: ['memoria usb'], it: ['chiavetta usb'], pl: ['pendrive'], da: ['usb-nøgle'] }],
  ['e-reader', { de: ['e-reader', 'ebook-reader'], nl: ['e-reader', 'e-readers'], fr: ['liseuse'], es: ['lector de libros'], it: ['ebook reader'], pl: ['czytnik'], da: ['e-bogslæser'] }],
  ['batteries', { de: ['akku', 'akkus', 'ersatzakku', 'batterie', 'batterien'], nl: ['accu', 'accu’s', "accu's", 'batterij', 'batterijen'], fr: ['batterie'], es: ['batería'], it: ['batteria'], pl: ['akumulator', 'bateri'], da: ['batteri'] }],
  ['3d printer', { de: ['3d-drucker'], nl: ['3d printer', '3d-printer'], fr: ['imprimante 3d'], es: ['impresora 3d'], it: ['stampante 3d'], pl: ['drukarka 3d'], da: ['3d-printer'] }],
  ['refurbished', { de: ['generalüberholt', 'refurbished'], nl: ['refurbished', 'tweedekans'], fr: ['reconditionné'], es: ['reacondicionado'], it: ['ricondizionato'], pl: ['odnowion'], da: ['istandsat'] }],
  // ---------- gaming ----------
  ['video games', { de: ['spiel', 'spiele', 'videospiel', 'videospiele', 'game'], nl: ['spel', 'game', 'games', 'videogame', 'videogames'], fr: ['jeu vidéo', 'jeux vidéo', 'jeu', 'jeux'], es: ['videojuego', 'juego'], it: ['videogioc', 'gioco'], pl: ['gra', 'gry'], da: ['spil', 'computerspil'] }],
  ['game controller', { de: ['gamecontroller', 'spielecontroller', 'gamepad', 'gamepads'], nl: ['controller', 'controllers'], fr: ['manette'], es: ['mando'], it: ['controller'], pl: ['kontroler'], da: ['controller'] }],
  ['gaming chair', { de: ['gaming-stuhl', 'gamingstuhl'], nl: ['gamestoel', 'gaming stoel'], fr: ['chaise gaming'], es: ['silla gaming'], it: ['sedia gaming'], pl: ['fotel gamingowy'], da: ['gamerstol'] }],
  // ---------- sport ----------
  ['sport', { de: ['sport', 'sportartikel', 'sportbekleidung'], nl: ['sport', 'sportartikelen', 'sportkleding'], fr: ['sport'], es: ['deporte', 'deportiv'], it: ['sport'], pl: ['sport'], da: ['sport'] }],
  ['running sport', { de: ['~(?<!eis|lang|ski|schlitt)laufen', 'laufsport', 'trailrunning', 'laufbekleidung'], nl: ['hardlopen', 'hardloop', 'running', 'trailrunning'], fr: ['course à pied', 'running', 'trail'], es: ['running', 'correr'], it: ['running', 'corsa'], pl: ['bieg'], da: ['løb'] }],
  ['running shoes', { de: ['~(?<!eis|lang|schlitt)laufschuhe?', 'trailrunning-schuhe', 'trailschuhe'], nl: ['hardloopschoen', 'hardloopschoenen', 'trailschoen', 'trailschoenen'], fr: ['chaussures de running', 'chaussure de course'], es: ['zapatillas de running', 'zapatillas de correr'], it: ['scarpe da running', 'scarpe da corsa'], pl: ['buty do biegania'], da: ['løbesko'] }],
  ['shoes', { de: ['schuh', 'schuhe', 'sneaker', 'turnschuhe', 'sportschuhe', 'stiefel', 'sandale', 'sandalen', 'hausschuhe', 'slipper', 'ballerina'], nl: ['schoen', 'schoenen', 'sneaker', 'sneakers', 'laarzen', 'laars', 'sandalen', 'slippers', 'badslippers', 'pantoffels', 'waterschoenen', 'sportschoenen'], fr: ['chaussure', 'baskets', 'bottes', 'sandales', 'tongs'], es: ['zapatill', 'zapato', 'botas', 'sandalias', 'chanclas'], it: ['scarpe', 'scarpa', 'stivali', 'sandali', 'ciabatte'], pl: ['but', 'buty', 'obuwie', 'sandał', 'klapki'], da: ['sko', 'støvler', 'sandaler'] }],
  ['football boots', { de: ['fußballschuh', 'fußballschuhe', 'stollenschuhe'], nl: ['voetbalschoen', 'voetbalschoenen'], fr: ['chaussures de foot', 'crampons'], es: ['botas de fútbol'], it: ['scarpe da calcio'], pl: ['korki'], da: ['fodboldstøvler'] }],
  ['cycling sport', { de: ['radsport', 'fahrrad', 'radfahren', 'rennrad', 'mtb', 'gravel', 'radsportbekleidung', 'fahrradzubehör'], nl: ['fiets', 'fietsen', 'wielrennen', 'mountainbike', 'fietsaccessoires', 'alle fietsaccessoires', 'overige fietsaccessoires', 'wielersport'], fr: ['vélo', 'cyclisme'], es: ['ciclismo', 'bicicleta'], it: ['ciclismo', 'bici'], pl: ['rower'], da: ['cykel', 'cykling'] }],
  ['cycling shoes', { de: ['fahrradschuhe', 'radschuhe', 'rennradschuhe', 'gravel-schuhe', 'mtb-schuhe', 'fahrradschuhe rennrad', 'fahrradschuhe mtb'], nl: ['fietsschoenen', 'wielrenschoenen'], fr: ['chaussures vélo'], es: ['zapatillas ciclismo'], it: ['scarpe ciclismo'], pl: ['buty rowerowe'], da: ['cykelsko'] }],
  ['cycling helmet', { de: ['fahrradhelm', 'fahrradhelme', 'radhelm'], nl: ['fietshelm', 'fietshelmen'], fr: ['casque vélo'], es: ['casco bici'], it: ['casco bici'], pl: ['kask rowerowy'], da: ['cykelhjelm'] }],
  ['cycling glasses', { de: ['fahrradbrille', 'fahrradbrillen', 'radbrille'], nl: ['fietsbril', 'fietsbrillen'], fr: ['lunettes vélo'], es: ['gafas ciclismo'], it: ['occhiali ciclismo'], pl: ['okulary rowerowe'], da: ['cykelbriller'] }],
  ['bike bag pannier', { de: ['fahrradtasche', 'packtasche', 'satteltasche', 'lenkertasche', 'rahmentasche'], nl: ['fietstas', 'fietstassen', 'enkele fietstas', 'dubbele fietstas', 'waterdichte fietstassen', 'stuurtas', 'zadeltas', 'frametas', 'bagagedragertas', 'voorvorktas', 'fietsrugzak', 'rugzak voor fiets', 'fietstasje'], fr: ['sacoche vélo'], es: ['alforja'], it: ['borsa bici'], pl: ['sakwa'], da: ['cykeltaske'] }],
  ['bike lock', { de: ['fahrradschloss', 'bügelschloss', 'kettenschloss', 'faltschloss'], nl: ['fietsslot', 'kettingslot', 'vouwslot', 'beugelslot', 'ringslot'], fr: ['antivol'], es: ['candado bici'], it: ['lucchetto bici'], pl: ['zapięcie rowerowe'], da: ['cykellås'] }],
  ['bike basket', { de: ['fahrradkorb'], nl: ['fietsmand', 'fietskrat', 'fietsmanden'], fr: ['panier vélo'], es: ['cesta bici'], it: ['cestino bici'], pl: ['koszyk rowerowy'], da: ['cykelkurv'] }],
  ['bike tyre', { de: ['fahrradreifen', 'reifen', 'schlauch', 'schläuche'], nl: ['fietsband', 'fietsbanden', 'binnenband'], fr: ['pneu vélo'], es: ['cubierta'], it: ['copertone'], pl: ['opona rowerowa'], da: ['cykeldæk'] }],
  ['bike lights', { de: ['fahrradbeleuchtung', 'fahrradlicht', 'fahrradlampe'], nl: ['fietslamp', 'fietslampen', 'fietsverlichting'], fr: ['éclairage vélo'], es: ['luz bici'], it: ['luce bici'], pl: ['lampka rowerowa'], da: ['cykellygte'] }],
  ['bar tape', { de: ['lenkerband'], nl: ['stuurlint'], fr: ['guidoline'], es: ['cinta de manillar'], it: ['nastro manubrio'], pl: ['owijka'], da: ['styrbånd'] }],
  ['inner tube', { de: ['schlauch', 'schläuche', 'fahrradschlauch', 'schlauchreifen', 'kontinentalrohr'], nl: ['binnenband', 'binnenbanden'], fr: ['chambre à air'], es: ['cámara de aire'], it: ['camera d’aria'], pl: ['dętk'], da: ['slange'] }],
  ['pedals', { de: ['pedal', 'pedale', 'pedalen'], nl: ['pedaal', 'pedalen'], fr: ['pédale'], es: ['pedal'], it: ['pedali'], pl: ['pedał'], da: ['pedal'] }],
  ['chainring crankset', { de: ['kettenblatt', 'kettenblätter', 'kurbel', 'kurbeln', 'kettenblattrotor'], nl: ['kettingblad', 'crankstel'], fr: ['plateau', 'pédalier'], es: ['plato', 'bielas'], it: ['corona', 'guarnitura'], pl: ['zębatk', 'korb'], da: ['klinge', 'krank'] }],
  ['bottom bracket', { de: ['innenlager'], nl: ['trapas'], fr: ['boîtier de pédalier'], es: ['eje de pedalier'], it: ['movimento centrale'], pl: ['suport'], da: ['krankboks'] }],
  ['bike chain', { de: ['kette', 'ketten', 'fahrradkette'], nl: ['ketting', 'fietsketting'], fr: ['chaîne'], es: ['cadena'], it: ['catena'], pl: ['łańcuch'], da: ['kæde'] }],
  ['valve', { de: ['ventil', 'ventile', 'ventilverlängerung', 'feinventile'], nl: ['ventiel', 'ventielen'], fr: ['valve'], es: ['válvula'], it: ['valvola'], pl: ['wentyl'], da: ['ventil'] }],
  ['tyre sealant', { de: ['reifendichtmittel', 'dichtmittel', 'dichtungsflüssigkeit'], nl: ['bandenafdichter'], fr: ['préventif'], es: ['líquido sellante'], it: ['lattice'], pl: ['uszczelniacz'], da: ['dækforsegler'] }],
  ['bike saddle', { de: ['sattel', 'sättel', 'sattelstütze', 'sattelstützen'], nl: ['zadel', 'zadels', 'zadelpen'], fr: ['selle'], es: ['sillín'], it: ['sella'], pl: ['siodełk'], da: ['sadel'] }],
  ['bike pump', { de: ['pumpe', 'luftpumpe', 'standpumpe', 'minipumpe'], nl: ['fietspomp', 'pomp'], fr: ['pompe vélo'], es: ['bomba bici'], it: ['pompa bici'], pl: ['pompk'], da: ['cykelpumpe'] }],
  ['bike computer', { de: ['fahrradcomputer', 'radcomputer'], nl: ['fietscomputer'], fr: ['compteur vélo'], es: ['ciclocomputador'], it: ['ciclocomputer'], pl: ['licznik rowerowy'], da: ['cykelcomputer'] }],
  ['bottle cage', { de: ['flaschenhalter'], nl: ['bidonhouder'], fr: ['porte-bidon'], es: ['portabidón'], it: ['portaborraccia'], pl: ['koszyk na bidon'], da: ['flaskeholder'] }],
  ['bike', { de: ['fahrrad', 'fahrräder', 'e-bike', 'e-bikes', 'mountainbike', 'citybike', 'trekkingrad'], nl: ['fiets', 'fietsen', 'e-bike', 'e-bikes', 'stadsfiets', 'elektrische fiets'], fr: ['vélo'], es: ['bicicleta'], it: ['bicicletta'], pl: ['rower'], da: ['cykel'] }],
  ['swimming water sports', { de: ['schwimmen', 'schwimm', 'neopren', 'badehose', 'badeanzug', 'schwimmbrille'], nl: ['zwemmen', 'zwem', 'zwemuitrusting', 'zwembril', 'zwemkleding', 'badmode', 'zwempak', 'badpak', 'zwembroek', 'zwembroeken'], fr: ['natation', 'maillot de bain', 'lunettes de natation'], es: ['natación', 'bañador'], it: ['nuoto', 'costume'], pl: ['pływ', 'strój kąpielowy'], da: ['svømning', 'badedragt'] }],
  ['swim goggles', { de: ['schwimmbrille', 'schwimmbrillen'], nl: ['zwembril', 'zwembrillen', 'duikbril'], fr: ['lunettes de natation'], es: ['gafas de natación'], it: ['occhialini'], pl: ['okulary do pływania'], da: ['svømmebriller'] }],
  ['wetsuit', { de: ['neoprenanzug'], nl: ['wetsuit', 'wetsuits'], fr: ['combinaison néoprène'], es: ['neopreno'], it: ['muta'], pl: ['pianka'], da: ['våddragt'] }],
  ['hiking outdoor recreation', { de: ['wandern', 'outdoor', 'trekking', 'bergsport'], nl: ['wandelen', 'wandel', 'outdoor', 'trekking'], fr: ['randonnée'], es: ['senderismo', 'montaña'], it: ['escursionismo', 'trekking'], pl: ['turystyk', 'trekking'], da: ['vandring'] }],
  ['hiking boots', { de: ['wanderschuh', 'wanderschuhe', 'bergschuhe', 'trekkingschuhe'], nl: ['wandelschoen', 'wandelschoenen', 'bergschoenen'], fr: ['chaussures de randonnée'], es: ['botas de montaña'], it: ['scarponi'], pl: ['buty trekkingowe'], da: ['vandrestøvler'] }],
  ['ski snowboard winter sports', { de: ['ski', 'skier', 'skibrille', 'skihelm', 'skijacke', 'skihose', 'snowboard', 'wintersport'], nl: ['ski', 'ski’s', 'skibril', 'skihelm', 'skijas', 'skibroek', 'snowboard', 'wintersport', 'snowboards'], fr: ['ski', 'snowboard'], es: ['esquí', 'snowboard'], it: ['sci', 'snowboard'], pl: ['narty', 'narciar', 'snowboard'], da: ['ski', 'snowboard'] }],
  ['thermal base layer', { de: ['funktionsunterwäsche', 'thermounterwäsche'], nl: ['thermo', 'thermokleding', 'thermo shirt', 'baselayer'], fr: ['sous-vêtement thermique'], es: ['térmica'], it: ['termico'], pl: ['termoaktywn'], da: ['skiundertøj'] }],
  ['fitness gym', { de: ['fitness', 'fitnessgeräte', 'krafttraining', 'hantel', 'hanteln', 'kurzhantel', 'kettlebell', 'yogamatte', 'gymnastikmatte', 'trainingsgerät'], nl: ['fitness', 'fitnessapparaten', 'halter', 'halters', 'dumbbell', 'kettlebell', 'yogamat', 'fitnessmat', 'krachttraining'], fr: ['fitness', 'musculation', 'haltère', 'tapis de yoga'], es: ['fitness', 'musculación', 'mancuerna', 'esterilla'], it: ['fitness', 'manubri', 'tappetino yoga'], pl: ['fitness', 'hantl', 'mata do jogi'], da: ['fitness', 'håndvægt', 'yogamåtte'] }],
  ['yoga', { de: ['yoga'], nl: ['yoga'], fr: ['yoga'], es: ['yoga'], it: ['yoga'], pl: ['joga'], da: ['yoga'] }],
  ['football team sports', { de: ['fußball', 'fussball'], nl: ['voetbal', 'voetballen', 'voetbaltenue'], fr: ['football', 'foot'], es: ['fútbol', 'futbol'], it: ['calcio'], pl: ['piłka nożna'], da: ['fodbold'] }],
  ['table football', { de: ['tischfußball', 'tischkicker', 'kicker'], nl: ['voetbaltafel', 'voetbaltafels', 'tafelvoetbal'], fr: ['baby-foot'], es: ['futbolín'], it: ['calciobalilla'], pl: ['piłkarzyki'], da: ['bordfodbold'] }],
  ['table tennis racket sports', { de: ['tischtennis', 'tischtennisplatte', 'tischtennisschläger', 'tischtennisbälle', 'tischtennisbelag', 'tischtennisholz'], nl: ['tafeltennis', 'tafeltennistafel', 'tafeltennistafels', 'tafeltennisbatje', 'pingpong'], fr: ['tennis de table', 'ping-pong'], es: ['tenis de mesa', 'ping pong'], it: ['ping pong', 'tennis tavolo'], pl: ['tenis stołowy'], da: ['bordtennis'] }],
  ['tennis racket sports', { de: ['tennis', 'tennisschläger', 'tennisball'], nl: ['tennis', 'tennisracket', 'tennisballen'], fr: ['tennis'], es: ['tenis'], it: ['tennis'], pl: ['tenis'], da: ['tennis'] }],
  ['padel', { de: ['padel'], nl: ['padel', 'padelracket'], fr: ['padel'], es: ['pádel', 'padel'], it: ['padel'], pl: ['padel'], da: ['padel'] }],
  ['racket', { de: ['schläger'], nl: ['racket', 'rackets', 'batje', 'batjes'], fr: ['raquette'], es: ['raqueta', 'pala'], it: ['racchetta'], pl: ['rakiet'], da: ['ketsjer'] }],
  ['balls', { de: ['ball', 'bälle', 'fußball'], nl: ['bal', 'ballen'], fr: ['ballon', 'balle'], es: ['balón', 'pelota'], it: ['pallone', 'palla'], pl: ['piłk'], da: ['bold', 'bolde'] }],
  ['hockey', { de: ['hockey', 'hockeyschläger'], nl: ['hockey', 'hockeystick', 'hockeysticks'], fr: ['hockey'], es: ['hockey'], it: ['hockey'], pl: ['hokej'], da: ['hockey'] }],
  ['golf', { de: ['golf'], nl: ['golf'], fr: ['golf'], es: ['golf'], it: ['golf'], pl: ['golf'], da: ['golf'] }],
  ['sports nutrition', { de: ['sporternährung', 'energieriegel', 'energiegel', 'energiegetränk', 'proteinriegel'], nl: ['sportvoeding', 'energiereep', 'energiegel'], fr: ['nutrition sportive', 'barre énergétique'], es: ['nutrición deportiva'], it: ['integratori sportivi'], pl: ['odżywki'], da: ['sportsernæring'] }],
  ['water bottle', { de: ['trinkflasche', 'trinkflaschen'], nl: ['bidon', 'bidons', 'drinkfles', 'drinkflessen'], fr: ['gourde', 'bidon'], es: ['bidón', 'botella'], it: ['borraccia'], pl: ['bidon'], da: ['drikkedunk'] }],
  ['sportswear', { de: ['sportbekleidung', 'trikot', 'trikots', 'kurzarmtrikot', 'langarmtrikot', 'radhose', 'radhosen', 'trägerhose', 'laufshirt', 'laufhose', 'kurzarmshirt', 'tight', 'tights'], nl: ['sportkleding', 'sportshirt', 'sport t-shirt', 'sportbroek', 'korte sportbroek', 'korte sportbroeken', 'wielershirt', 'fietsbroek', 'sportlegging', 'kleding voor actieve bezigheden'], fr: ['vêtements de sport', 'maillot', 'cuissard'], es: ['ropa deportiva', 'maillot', 'culotte'], it: ['abbigliamento sportivo', 'maglia ciclismo'], pl: ['odzież sportowa', 'koszulka sportowa'], da: ['sportstøj'] }],
  ['t-shirt', { de: ['t-shirt', 't-shirts', 'shirt', 'shirts'], nl: ['t-shirt', 't-shirts', 'shirt', 'shirts', 'singlet', 'mouwloze shirts', 'polo'], fr: ['t-shirt', 'tee-shirt'], es: ['camiseta'], it: ['maglietta', 't-shirt'], pl: ['koszulk', 't-shirt'], da: ['t-shirt'] }],
  ['shorts', { de: ['shorts', 'kurze hose'], nl: ['korte broek', 'korte broeken', 'short', 'shorts', 'korte joggingbroek', 'korte joggingbroeken'], fr: ['short'], es: ['pantalón corto'], it: ['pantaloncini'], pl: ['spodenki'], da: ['shorts'] }],
  ['trousers joggers', { de: ['hose', 'hosen', 'jogginghose', 'trainingshose'], nl: ['broek', 'broeken', 'joggingbroek', 'joggingbroeken', 'trainingsbroek'], fr: ['pantalon', 'jogging'], es: ['pantalón', 'pantalones'], it: ['pantaloni'], pl: ['spodnie'], da: ['bukser'] }],
  ['jacket', { de: ['jacke', 'jacken', 'windjacke', 'windjacken', 'regenjacke', 'weste', 'westen', 'isolationsweste'], nl: ['jas', 'jassen', 'jack', 'jacks', 'jasje', 'vest', 'vesten', 'regenjas', 'windjack', 'bodywarmer'], fr: ['veste', 'blouson', 'doudoune'], es: ['chaqueta', 'cazadora', 'chaleco'], it: ['giacca', 'giubbotto', 'gilet'], pl: ['kurtk', 'kamizelk'], da: ['jakke', 'vest'] }],
  ['hoodie sweatshirt', { de: ['hoodie', 'kapuzenpullover', 'sweatshirt', 'pullover', 'fleece'], nl: ['hoodie', 'trui', 'truien', 'sweater', 'vest met capuchon', 'fleece'], fr: ['sweat', 'pull'], es: ['sudadera'], it: ['felpa'], pl: ['bluza'], da: ['hættetrøje', 'sweatshirt'] }],
  ['leggings', { de: ['leggings', 'tights'], nl: ['legging', 'leggings', 'baselayer sport legging'], fr: ['legging'], es: ['mallas', 'leggings'], it: ['leggings'], pl: ['legginsy'], da: ['leggings'] }],
  ['socks', { de: ['socke', 'socken', 'sportsocken', 'laufsocken'], nl: ['sok', 'sokken', 'sportsokken'], fr: ['chaussettes'], es: ['calcetines'], it: ['calzini'], pl: ['skarpet'], da: ['strømper'] }],
  ['sports bra', { de: ['sport-bh', 'sport bh'], nl: ['sportbeha', 'sport bh', 'sportbh'], fr: ['brassière'], es: ['sujetador deportivo'], it: ['reggiseno sportivo'], pl: ['biustonosz sportowy'], da: ['sports-bh'] }],
  ['gloves', { de: ['handschuh', 'handschuhe'], nl: ['handschoen', 'handschoenen'], fr: ['gants'], es: ['guantes'], it: ['guanti'], pl: ['rękawic'], da: ['handsker'] }],
  ['cap hat', { de: ['mütze', 'mützen', 'kappe', 'cap', 'stirnband'], nl: ['pet', 'petten', 'muts', 'mutsen', 'hoofdband', 'cap'], fr: ['casquette', 'bonnet'], es: ['gorra', 'gorro'], it: ['cappello', 'berretto'], pl: ['czapk'], da: ['hue', 'kasket'] }],
  ['bag backpack', { de: ['rucksack', 'rucksäcke', 'tasche', 'taschen', 'sporttasche'], nl: ['rugzak', 'rugzakken', 'rugtas', 'tas', 'tassen', 'sporttas', 'schoudertas', 'tassenset'], fr: ['sac à dos', 'sac'], es: ['mochila', 'bolsa'], it: ['zaino', 'borsa'], pl: ['plecak', 'torb'], da: ['rygsæk', 'taske'] }],
  ['helmet', { de: ['helm', 'helme'], nl: ['helm', 'helmen'], fr: ['casque'], es: ['casco'], it: ['casco'], pl: ['kask'], da: ['hjelm'] }],
  ['sunglasses', { de: ['sonnenbrille', 'sonnenbrillen', 'brille', 'brillen'], nl: ['zonnebril', 'zonnebrillen', 'bril', 'brillen'], fr: ['lunettes'], es: ['gafas'], it: ['occhiali'], pl: ['okulary'], da: ['solbriller', 'briller'] }],
  ['kids', { de: ['kinder', 'kind', 'kids', 'junior', 'jungen', 'mädchen', 'baby'], nl: ['kinderen', 'kinder', 'kind', 'kids', 'junior', 'jongens', 'meisjes', 'baby'], fr: ['enfant', 'enfants', 'junior', 'garçon', 'fille', 'bébé'], es: ['niño', 'niña', 'niños', 'infantil', 'junior', 'bebé'], it: ['bambino', 'bambina', 'bambini', 'junior', 'neonato'], pl: ['dziec', 'dziecięc', 'chłop', 'dziewcz', 'niemowl'], da: ['børn', 'barn', 'junior'] }],
  ['women', { de: ['damen', 'frauen'], nl: ['dames', 'vrouwen'], fr: ['femme', 'femmes'], es: ['mujer'], it: ['donna'], pl: ['damsk'], da: ['dame', 'damer', 'kvinder'] }],
  ['men', { de: ['herren', 'männer'], nl: ['heren', 'mannen'], fr: ['homme', 'hommes'], es: ['hombre'], it: ['uomo'], pl: ['męsk'], da: ['herre', 'herrer', 'mænd'] }],
  // ---------- travel ----------
  ['suitcase luggage', { de: ['koffer', 'trolley', 'hartschalenkoffer', 'weichgepäck', 'reisekoffer', 'kofferset', 'handgepäck', 'bordcase'], nl: ['koffer', 'koffers', 'trolley', 'handbagage', 'reiskoffer'], fr: ['valise', 'bagage'], es: ['maleta', 'equipaje'], it: ['valigia', 'trolley'], pl: ['walizk', 'bagaż'], da: ['kuffert'] }],
  ['travel bag', { de: ['reisetasche', 'reisetaschen', 'weekender', 'duffle', 'kulturbeutel', 'kulturtasche', 'packwürfel'], nl: ['reistas', 'reistassen', 'weekendtas', 'toilettas', 'packing cubes'], fr: ['sac de voyage', 'trousse de toilette'], es: ['bolsa de viaje', 'neceser'], it: ['borsa da viaggio', 'beauty case'], pl: ['torba podróżna', 'kosmetyczk'], da: ['rejsetaske', 'toilettaske'] }],
  ['wallet', { de: ['geldbörse', 'geldbörsen', 'portemonnaie', 'brieftasche'], nl: ['portemonnee', 'portemonnees', 'pasjeshouder'], fr: ['portefeuille'], es: ['cartera'], it: ['portafoglio'], pl: ['portfel'], da: ['pung'] }],
  ['camping', { de: ['camping', 'campingbett', 'feldbett', 'isomatte'], nl: ['kamperen', 'camping', 'veldbed'], fr: ['camping'], es: ['camping'], it: ['campeggio'], pl: ['kemping'], da: ['camping'] }],
  ['tent', { de: ['zelt', 'zelte'], nl: ['tent', 'tenten'], fr: ['tente'], es: ['tienda de campaña'], it: ['tenda da campeggio'], pl: ['namiot'], da: ['telt'] }],
  ['sleeping bag', { de: ['schlafsack', 'schlafsäcke'], nl: ['slaapzak', 'slaapzakken'], fr: ['sac de couchage'], es: ['saco de dormir'], it: ['sacco a pelo'], pl: ['śpiwór'], da: ['sovepose'] }],
  ['ice skates', { de: ['eislaufschuh', 'eislaufschuhe', 'schlittschuh', 'schlittschuhe'], nl: ['schaats', 'schaatsen'], fr: ['patin à glace'], es: ['patines de hielo'], it: ['pattini da ghiaccio'], pl: ['łyżwy'], da: ['skøjter'] }],
  ['cross-country ski boots ski', { de: ['langlaufschuh', 'langlaufschuhe', 'langlauf', 'skischuh', 'skischuhe', 'tourenschuh'], nl: ['langlaufschoen', 'skischoen', 'skischoenen'], fr: ['chaussures de ski'], es: ['botas de esquí'], it: ['scarponi da sci'], pl: ['buty narciarskie'], da: ['skistøvler'] }],
  ['bike brakes', { de: ['bremsbelag', 'bremsbeläge', 'metallbremsbeläge', 'bremse', 'bremsen', 'bremsscheibe'], nl: ['remblok', 'remblokken', 'remschijf', 'remmen'], fr: ['plaquettes de frein vélo'], es: ['pastillas de freno'], it: ['pastiglie freno'], pl: ['klocki hamulcowe'], da: ['bremseklodser'] }],
  // ---------- motorbike ----------
  ['motorcycle', { de: ['motorrad', 'motorräder', 'motorradbekleidung', 'motorradzubehör', 'roller'], nl: ['motor', 'motoren', 'motorkleding', 'motoraccessoires', 'scooter'], fr: ['moto'], es: ['moto'], it: ['moto'], pl: ['motocykl'], da: ['motorcykel'] }],
  ['motorcycle helmet', { de: ['motorradhelm', 'motorradhelme', 'integralhelm', 'jethelm', 'klapphelm', 'crosshelm'], nl: ['motorhelm', 'motorhelmen', 'integraalhelm', 'jethelm', 'systeemhelm', 'crosshelm'], fr: ['casque moto'], es: ['casco moto'], it: ['casco moto'], pl: ['kask motocyklowy'], da: ['motorcykelhjelm'] }],
  ['motorcycle jacket', { de: ['motorradjacke', 'motorradjacken', 'lederjacke', 'textiljacke'], nl: ['motorjas', 'motorjassen', 'motorjack', 'leren jas'], fr: ['blouson moto'], es: ['chaqueta moto'], it: ['giacca moto'], pl: ['kurtka motocyklowa'], da: ['motorcykeljakke'] }],
  ['motorcycle race suit leathers', { de: ['anzug', 'kombi', 'lederkombi', 'rennlederkombi', 'einteiler', 'zweiteiler'], nl: ['motorpak', 'leren pak', 'tweedelig pak'], fr: ['combinaison moto'], es: ['mono moto'], it: ['tuta moto'], pl: ['kombinezon'], da: ['motorcykeldragt'] }],
  ['motorcycle trousers', { de: ['motorradhose', 'motorradhosen', 'lederhose', 'textilhose'], nl: ['motorbroek', 'motorbroeken'], fr: ['pantalon moto'], es: ['pantalón moto'], it: ['pantaloni moto'], pl: ['spodnie motocyklowe'], da: ['motorcykelbukser'] }],
  ['motorcycle gloves', { de: ['motorradhandschuhe'], nl: ['motorhandschoenen'], fr: ['gants moto'], es: ['guantes moto'], it: ['guanti moto'], pl: ['rękawice motocyklowe'], da: ['motorcykelhandsker'] }],
  ['motorcycle boots', { de: ['motorradstiefel', 'motorradschuh', 'motorradschuhe'], nl: ['motorlaarzen', 'motorschoenen'], fr: ['bottes moto'], es: ['botas moto'], it: ['stivali moto'], pl: ['buty motocyklowe'], da: ['motorcykelstøvler'] }],
  ['back protector', { de: ['rückenprotektor', 'protektor', 'protektoren'], nl: ['rugprotector', 'protector', 'protectoren'], fr: ['dorsale'], es: ['protector'], it: ['paraschiena'], pl: ['ochraniacz'], da: ['rygskjold'] }],
  ['intercom', { de: ['kommunikationssystem', 'headset'], nl: ['intercom', 'communicatiesysteem'], fr: ['intercom'], es: ['intercomunicador'], it: ['interfono'], pl: ['interkom'], da: ['intercom'] }],
  // ---------- car ----------
  ['tyres', { de: ['reifen', 'sommerreifen', 'winterreifen', 'ganzjahresreifen'], nl: ['banden', 'zomerbanden', 'winterbanden', 'all-season banden'], fr: ['pneu', 'pneus'], es: ['neumático', 'neumáticos'], it: ['pneumatic'], pl: ['opon'], da: ['dæk'] }],
  // ---------- pets ----------
  ['dog', { de: ['hund', 'hunde', 'hundebett', 'hundefutter', 'hundespielzeug'], nl: ['hond', 'honden', 'hondenvoer', 'hondenmand', 'hondenspeelgoed', 'hondenriem'], fr: ['chien'], es: ['perro'], it: ['cane'], pl: ['pies', 'psa', 'psów'], da: ['hund'] }],
  ['cat', { de: ['katze', 'katzen', 'katzenstreu', 'katzenfutter', 'kratzbaum'], nl: ['kat', 'katten', 'kattenvoer', 'kattenbak', 'krabpaal', 'kattenbakvulling'], fr: ['chat'], es: ['gato'], it: ['gatto'], pl: ['kot', 'kota'], da: ['kat'] }],
  ['pet food', { de: ['tiernahrung', 'hundefutter', 'katzenfutter', 'trockenfutter', 'nassfutter', 'leckerli', 'hundesnack', 'katzensnack'], nl: ['dierenvoeding', 'diervoeding', 'hondenvoer', 'kattenvoer', 'visvoer', 'koivoer', 'vijvervoer', 'vogelvoer', 'knaagdiervoer', 'konijnenvoer', 'paardenvoer', 'brokken', 'hondensnack', 'hondensnacks', 'kattensnack', 'kattensnacks'], fr: ['croquettes'], es: ['pienso'], it: ['crocchette'], pl: ['karma'], da: ['foder'] }],
  ['pets', { de: ['haustier', 'haustiere', 'tierbedarf'], nl: ['huisdier', 'huisdieren', 'dieren', 'dierenwinkel', 'dierbenodigdheden', 'dierenartikelen'], fr: ['animaux'], es: ['mascotas'], it: ['animali'], pl: ['zwierzęt'], da: ['kæledyr'] }],
  ['pond pump', { nl: ['pomp', 'pompen', 'vijverpomp', 'luchtpomp', 'vervangpomp', 'filterpomp'], de: ['pumpe', 'teichpumpe', 'luftpumpe'], fr: ['pompe de bassin'], es: ['bomba de estanque'], it: ['pompa laghetto'], pl: ['pompa do oczka'], da: ['dampumpe'] }],
  ['pond filter', { nl: ['filter', 'filters', 'filterschuim', 'filtermateriaal', 'vijverfilter', 'trommelfilter', 'beadfilter'], de: ['filter', 'teichfilter', 'filterschwamm'], fr: ['filtre de bassin'], es: ['filtro de estanque'], it: ['filtro laghetto'], pl: ['filtr do oczka'], da: ['damfilter'] }],
  ['pond uv clarifier', { nl: ['uvc', 'uv-c', 'uv lamp', 'uv-lamp', 'uvc lamp'], de: ['uvc', 'uv-c', 'uv-klärer'], fr: ['clarificateur uv'], es: ['clarificador uv'], it: ['chiarificatore uv'], pl: ['lampa uv'], da: ['uv-lampe'] }],
  ['fish aquarium pond', { de: ['aquarium', 'teich', 'koi', 'fische', 'teichpumpe', 'teichfilter'], nl: ['aquarium', 'vijver', 'koi', 'vissen', 'vijverpomp', 'vijverfilter', 'vijverbenodigdheden', 'visvoer', 'luchtpomp', 'uv-c', 'vijverslang'], fr: ['aquarium', 'bassin'], es: ['acuario', 'estanque'], it: ['acquario', 'laghetto'], pl: ['akwarium', 'oczko wodne'], da: ['akvarie', 'havedam'] }],
  ['bird', { de: ['vogel', 'vögel', 'vogelfutter'], nl: ['vogel', 'vogels', 'vogelvoer'], fr: ['oiseau'], es: ['pájaro'], it: ['uccell'], pl: ['ptak'], da: ['fugl'] }],
  ['rabbit small animal', { de: ['kaninchen', 'nager', 'meerschweinchen'], nl: ['konijn', 'knaagdier', 'knaagdieren', 'cavia'], fr: ['lapin', 'rongeur'], es: ['conejo', 'roedor'], it: ['coniglio', 'roditor'], pl: ['królik', 'gryzoń'], da: ['kanin'] }],
  ['horse', { de: ['pferd', 'pferde'], nl: ['paard', 'paarden'], fr: ['cheval'], es: ['caballo'], it: ['cavallo'], pl: ['koń'], da: ['hest'] }],
  ['leash collar', { de: ['leine', 'halsband', 'geschirr'], nl: ['riem', 'halsband', 'tuig'], fr: ['laisse', 'collier'], es: ['correa', 'collar'], it: ['guinzaglio', 'collare'], pl: ['smycz', 'obroż'], da: ['line', 'halsbånd'] }],
  ['pet bed', { de: ['hundebett', 'katzenbett', 'hundekissen', 'hundekorb', 'katzenkorb'], nl: ['hondenmand', 'kattenmand', 'hondenkussen', 'hondenbed', 'kattenbed'], fr: ['panier'], es: ['cama para perro'], it: ['cuccia'], pl: ['legowisko'], da: ['kurv'] }],
  // Wave K4 (chat 3, 19 Dec 2026, lessons L341): Ultra Premium Direct NL/BE wrote these in Dutch and ZGW found no category.
  ['cat litter', { nl: ['kattenbakvulling', 'kattenbakkorrels', 'kattengrit'] }],
  ['shampoo', { nl: ['shampoo', 'shampoos'] }],
  ['blanket', { nl: ['deken', 'dekens', 'plaid'] }],
  ['treats', { nl: ['snack', 'snacks', 'koekje', 'koekjes', 'kauwstaaf', 'kauwstaven', 'kippennekken', 'zalmreepjes', 'kipreepjes'] }],
  ['ear cleaner', { nl: ['oorreiniger', 'oorreinigingslotion', 'oorreiniging'] }],
  ['supplement', { nl: ['supplement', 'supplementen', 'aanvullend voer', 'aanvullende voeding'] }],
  ['salmon oil', { nl: ['zalmolie'] }],
  ['toy', { de: ['spielzeug'], nl: ['speelgoed', 'speeltje'], fr: ['jouet'], es: ['juguete'], it: ['giocattol'], pl: ['zabawk'], da: ['legetøj'] }]
];

// The UK-buyer words (L64) that mean nothing on a shop seen only in its own country.
const UK_ONLY = /\b(?:eu|euro|schuko|qwertz|azerty|qwerty|de\/eu|eu\/de|deutsch(?:e|es|er)?|german|dutch|nederlands|belgisch|belgian|français|french|espa[nñ]ol|spanish|italian|italiano|polski|polish|dansk|danish)\b/giu;

function compile(lang) {
  const out = [];
  for (const [en, by] of T) {
    const stems = by[lang];
    if (!stems || !stems.length) continue;
    // A stem that starts with "~" is a regular expression ("~(?<!eis|lang)laufschuhe?": not an ice skate or a cross-country boot).
    const list = stems.map(s => (s.startsWith('~') ? s.slice(1) : ESC(s.toLowerCase()).replace(/\s+/g, '\\s+')));
    out.push([COMPOUND.has(lang) ? ENDS(list) : BEGINS(list), en]);
  }
  return out;
}
const CACHE = {};
const tableOf = lang => (CACHE[lang] ||= compile(lang));

// The English words for what a German (Dutch ...) text names, once each, in the order of the list.
// In every language: a game whose name ends with its console ("Mario Kart 8 Deluxe Switch", "Luigi's Mansion 3 Switch",
// Coolblue): a network "switch" never ends that way (it says ports, PoE, gigabit, ethernet).
const CONSOLE_END = /(?:\bswitch(?: 2)?|\bps[45]|\bplaystation [45]|\bxbox series [xs]|\bxbox one)\s*$/i;
const NETWORK = /\b(?:ports?|poort|poe|gigabit|ethernet|lan|netzwerk|netwerk|réseau|unmanaged|managed|kvm|hdmi)\b/i;
export function englishWords(lang, text) {
  const t = String(text || '').toLowerCase();
  if (!t) return '';
  const seen = new Set();
  for (const [re, en] of tableOf(lang)) if (re.test(t)) for (const w of en.split(' ')) seen.add(w);
  if (CONSOLE_END.test(t.trim()) && !NETWORK.test(t)) for (const w of ['nintendo', 'video', 'games']) seen.add(w);
  return [...seen].join(' ');
}

// What the site rules read: the shop's text without the UK-buyer words, then the English words found in it.
export function euText(lang, text) {
  const s = String(text || '');
  const en = englishWords(lang, s);
  const clean = s.replace(UK_ONLY, ' ').replace(/\s{2,}/g, ' ').trim();
  return en ? `${clean} ${en}` : clean;
}

// The English name of the shop's last folder when the list knows it ("Laufschuhe für Herren" -> "Running shoes").
const FOLDER = {
  de: [['laufschuh', 'Running shoes'], ['fahrradschuh', 'Cycling shoes'], ['radschuh', 'Cycling shoes'], ['fahrradhelm', 'Cycling helmets'], ['fahrradbrille', 'Cycling glasses'],
    ['radsportbekleidung', 'Cycling clothing'], ['kopfhörer', 'Headphones'], ['lautsprecher', 'Speakers'], ['ladegerät', 'Chargers'], ['kabel', 'Cables'], ['akku', 'Batteries'],
    ['hülle', 'Phone cases'], ['schutzfolie', 'Screen protectors'], ['koffer', 'Suitcases'], ['rucksack', 'Backpacks'], ['reisetasche', 'Travel bags'], ['socken', 'Socks'],
    ['jacke', 'Jackets'], ['helm', 'Helmets'], ['handschuh', 'Gloves'], ['stiefel', 'Boots'], ['hose', 'Trousers'], ['verstärker', 'Amplifiers'], ['plattenspieler', 'Turntables'],
    ['subwoofer', 'Subwoofers'], ['wanderschuh', 'Hiking boots'], ['sneaker', 'Sneakers'], ['sandale', 'Sandals'], ['ernährung', 'Sports nutrition'], ['schwimmen', 'Swimming'],
    ['tischtennis', 'Table tennis'], ['laufen', 'Running'], ['radsport', 'Cycling']],
  nl: [['hardloopschoen', 'Running shoes'], ['fietstas', 'Bike bags'], ['fietsslot', 'Bike locks'], ['fietsmand', 'Bike baskets'], ['stuurtas', 'Handlebar bags'], ['zadeltas', 'Saddle bags'],
    ['frametas', 'Frame bags'], ['rugzak', 'Backpacks'], ['koptelefoon', 'Headphones'], ['hoofdtelefoon', 'Headphones'], ['oordopjes', 'Earbuds'], ['speaker', 'Speakers'],
    ['oplader', 'Chargers'], ['kabel', 'Cables'], ['hoes', 'Cases'], ['screenprotector', 'Screen protectors'], ['televisie', 'TVs'], ['monitor', 'Monitors'], ['laptop', 'Laptops'],
    ['tablet', 'Tablets'], ['smartphone', 'Smartphones'], ['mobiele telefoon', 'Mobile phones'], ['sokken', 'Socks'], ['jas', 'Jackets'], ['broek', 'Trousers'], ['shirt', 'Shirts'],
    ['zwem', 'Swimming'], ['tafeltennis', 'Table tennis'], ['voetbaltafel', 'Table football'], ['ski', 'Skiing'], ['snowboard', 'Snowboarding'], ['helm', 'Helmets'], ['handschoen', 'Gloves']],
  fr: [['coque', 'Phone cases'], ['chargeur', 'Chargers'], ['câble', 'Cables'], ['écouteurs', 'Earbuds'], ['casque', 'Headphones'], ['enceinte', 'Speakers']],
  es: [['zapatill', 'Shoes'], ['camiset', 'T-shirts'], ['sudadera', 'Hoodies'], ['chaqueta', 'Jackets'], ['pantal', 'Trousers'], ['mochila', 'Backpacks'], ['calcetin', 'Socks']],
  it: [], pl: [['but', 'Shoes']], da: []
};
export function englishFolder(lang, folder) {
  const f = String(folder || '').toLowerCase();
  for (const [stem, en] of FOLDER[lang] || []) if (f.includes(stem)) return en;
  return '';
}

// The planner's call for a "sections": "eu" shop: the site's own classify() on the shop's text with the English words.
export function euSection(classify, name, merchantCategory, categoryPaths, source) {
  const lang = String((source && source.language) || '').toLowerCase();
  if (!lang || !tableOf(lang).length) return { ok: false, reason: `sections "eu": no word list for language "${lang}"` };
  const cls = classify(euText(lang, name), euText(lang, merchantCategory), euText(lang, categoryPaths), source);
  if (!cls || !cls.ok) return cls;
  const parts = String(merchantCategory || '').split(/\s*(?:>|\/|\|)\s*/).map(s => s.trim()).filter(Boolean);
  const sub = cls.sub || englishFolder(lang, parts[parts.length - 1] || '') || '';
  return sub ? { ...cls, sub } : cls;
}
