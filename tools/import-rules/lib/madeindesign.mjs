// The place on Home Gear World of a Made in Design product (madeindesign.co.uk, .de and .com: Daisycon 19887, 19885, 19884).
// Chat 3, 30 Nov 2026 (lessons L256). The shop names every product the same way in all three languages:
//   "<Brand> - <Type> <Model> - <Colour> - <Material> - Designer <Name>"
// e.g. "DCW éditions - Drehbare Wandleuchte Lampes Gras - Schwarz - Stahl - Designer Bernard-Albin Gras".
// The general word lists read the WHOLE name, so the model, the material and the designer decided the place in the import
// of 30 Nov 2026: "Gras" (the designer) and "Binsengras" (rush) made lamps and sofas "Artificial Plants", "Perforated steel
// sheet" made chairs "Bed Linen", "Blumentopf" (flower pot) was cookware, "Türstopper" a mattress topper, and "Zubehör"
// (a spare part of a chair or a sofa) a lighting accessory. Here only the TYPE segment is read, against the lists below;
// the earliest type word wins (the model name comes after it), a tie goes to the longest word. A type that is not in the
// lists stays out (no guess).
const FU = 'Furniture', LI = 'Lighting', HD = 'Home Decor', KD = 'Kitchen & Dining', ST = 'Storage & Organisation';
const BB = 'Bedding & Bath', HA = 'Home Appliances', HO = 'Home Office', CL = 'Cleaning & Laundry';

// [category, subcategory, words]. German words match the END of a compound ("Bad-Wandlampe" is a "wandlampe"), English
// and French words match whole words (with a plural s/es/x).
const DE = [
  [LI, 'Table Lamp', ['tischleuchte', 'tischlampe', 'schreibtischlampe', 'schreibtischleuchte', 'schnurlosleuchte', 'schnurlose leuchte', 'kabellose', 'schnurlose',
    'öllampe', 'klemmlampe', 'nachttischlampe', 'nachttischleuchte', 'leuchte', 'lampe']],
  [LI, 'Pendant Light', ['pendelleuchte', 'pendellampe', 'hängeleuchte', 'hängelampe', 'suspension']],
  [LI, 'Floor Lamp', ['stehleuchte', 'stehlampe', 'bogenstehleuchte', 'bodenleuchte', 'leselampe', 'leseleuchte']],
  [LI, 'Wall Light', ['wandleuchte', 'wandlampe', 'wandlicht']],
  [LI, 'Ceiling Light', ['deckenleuchte', 'deckenlampe', 'deckeneinbauleuchte', 'einbau-spot', 'einbauleuchte', 'spot']],
  [LI, 'Chandelier', ['kronleuchter', 'lüster']],
  [LI, 'Lampshade', ['lampenschirm']],
  [LI, 'Light Bulb', ['glühbirne', 'led-glühbirne', 'leuchtmittel', 'glühlampe', 'led-lampe', 'led-birne', 'e27', 'e14', 'gu10']],
  [LI, 'Lighting Accessories', ['kabel', 'textilkabel', 'fassung', 'baldachin', 'deckenbaldachin', 'lichterkette']],
  [FU, 'Side Table', ['beistelltisch', 'satz-tische', 'satztisch', 'satztische', 'nachttisch-beistelltisch']],
  [FU, 'Coffee Table', ['couchtisch', 'sofatisch']],
  [FU, 'Dining Table', ['esstisch', 'tisch', 'klapptisch', 'stehtisch']],
  [HO, 'Office Desk', ['schreibtisch', 'sekretär']],
  [FU, 'Bedside Table', ['nachttisch', 'nachtkästchen']],
  [FU, 'Console Table', ['konsole', 'konsolentisch', 'wandkonsole']],
  [FU, 'Sideboard', ['anrichte', 'sideboard', 'highboard']],
  [FU, 'Chest Of Drawers', ['kommode']],
  [FU, 'Wardrobe', ['kleiderschrank']],
  [FU, 'Display Cabinet', ['vitrine', 'wandvitrine', 'glasvitrine']],
  [ST, 'Storage Unit', ['ablage', 'schrank', 'geschirrschrank', 'aufbewahrungsmöbel', 'wandschrank', 'hängeschrank']],
  [FU, 'TV Unit', ['tv-möbel', 'tv-schrank', 'tv-bank', 'lowboard']],
  [FU, 'Drinks Trolley', ['servierwagen', 'barwagen', 'rollwagen']],
  [HO, 'Filing Cabinet', ['rollcontainer']],
  [FU, 'Sofa', ['sofa', 'schlafsofa', 'ecksofa', 'modulsofa', 'chaiselongue', 'récamiere', 'seitenelement', 'eckelement', 'sofamodul']],
  [FU, 'Armchair', ['sessel', 'lounge-sessel', 'loungesessel', 'drehsessel', 'klappsessel', 'schlafsessel', 'kindersessel', 'chauffeuse', 'schaukelstuhl', 'ohrensessel']],
  [HO, 'Office Chair', ['bürosessel', 'bürostuhl', 'drehstuhl', 'schreibtischstuhl']],
  [FU, 'Dining Chair', ['stuhl', 'stühle', 'stuhlset', 'armlehnstuhl', 'klappstuhl', 'kinderstuhl', 'hochstuhl', 'esssessel', 'esszimmerstuhl', 'stapelstuhl']],
  [FU, 'Bar Stool', ['barhocker', 'tresenhocker', 'barstuhl']],
  [FU, 'Footstool', ['hocker', 'kinderhocker', 'fußstütze', 'fusshocker', 'fußhocker', 'pouf', 'sitzpouf', 'klapphocker', 'tritt']],
  [FU, 'Bench', ['bank', 'sitzbank', 'kinderbank', 'garderobenbank']],
  [FU, 'Bed Frame', ['bett', 'doppelbett', 'einzelbett', 'kinderbett', 'hochbett', 'etagenbett', 'tagesbett', 'bettgestell']],
  [FU, 'Mattress', ['matratze', 'futonmatratze', 'futon']],
  [FU, 'Headboard', ['kopfteil']],
  [FU, 'Bookcase', ['bücherregal', 'wand-bücherregal', 'kinder-bücherregal', 'bücherschrank']],
  [ST, 'Shelving Unit', ['regal', 'wandregal', 'regalsystem', 'regalelement', 'eck-regal', 'bilderrahmen-regal', 'wandablage']],
  [ST, 'Storage Rack', ['flaschenregal', 'weinregal', 'zeitungsständer', 'schirmständer', 'zeitschriftenhalter']],
  [ST, 'Coat Stand', ['garderobe', 'wandgarderobe', 'kleiderständer', 'garderobenständer', 'wandhaken', 'haken', 'hakenleiste', 'kleiderbügel', 'herrendiener']],
  [ST, 'Storage Basket', ['korb', 'körbe', 'papierkorb', 'holzkorb', 'stapelkorb', 'aufbewahrungskorb']],
  [CL, 'Laundry Basket', ['wäschekorb', 'wäschesammler']],
  [ST, 'Storage Box', ['kiste', 'box', 'stapelbox', 'aufbewahrungsbox', 'schachtel', 'aufbewahrungsbehälter', 'truhe']],
  [HD, 'Mirror', ['spiegel', 'wandspiegel', 'stellspiegel', 'hand-spiegel', 'handspiegel', 'leuchtspiegel', 'standspiegel']],
  [HD, 'Vase', ['vase', 'vasen', 'wandvase', 'soliflora', 'blumentopf', 'wand-blumentopf', 'übertopf', 'pflanzgefäß', 'blumenampel', 'pflanzentopf']],
  [HD, 'Cushion', ['kissen', 'kissenbezüge', 'sitzkissen', 'kissenüberzug', 'bodenkissen', 'kissenset', 'kissenhülle', 'sitzauflage']],
  [HD, 'Throw', ['decke', 'kinderdecke', 'plaid', 'wolldecke', 'überwurf']],
  [HD, 'Rug', ['teppich', 'spielteppich', 'kinderteppich', 'läufer', 'fußmatte', 'fussmatte']],
  [BB, 'Bath Mat', ['badteppich', 'badematte', 'badvorleger']],
  [HD, 'Clock', ['uhr', 'wanduhr', 'standuhr', 'tischuhr']],
  [HD, 'Wall Art', ['poster', 'bild', 'wandbild', 'druck', 'eingerahmter', 'bilderrahmen']],
  [HD, 'Home Fragrance', ['kerze', 'kerzen', 'blockkerze', 'langkerze', 'duftkerze', 'parfumierte', 'raumduft', 'duftdiffusor', 'stabkerze']],
  [HD, 'Ornament', ['kerzenleuchter', 'kerzenhalter', 'wand-kerzenhalter', 'windlicht', 'dekoration', 'wanddekoration', 'skulptur', 'figur', 'krippenfigur',
    'tischgesteck', 'buchstütze', 'spielfigur', 'miniatur', 'türstopper', 'deko-objekt', 'dekoobjekt', 'aschenbecher', 'teelichthalter']],
  [HD, 'Christmas', ['weihnachtskugel', 'weihnachtsdeko', 'tannenbaumspitze', 'krippe', 'adventskranz', 'weihnachtsbaum', 'christbaumkugel']],
  [HD, 'Curtain', ['vorhang', 'duschvorhang', 'gardine']],
  [KD, 'Tableware', ['teller', 'dessertteller', 'suppenteller', 'glasteller', 'platzteller', 'pizzateller', 'pizzatelller', 'schale', 'schalen', 'schälchen', 'dessertschale', 'obstschale',
    'schüssel', 'salatschüssel', 'tablett', 'stapeltablett', 'servierplatte', 'platte', 'tortenplatte', 'eierbecher', 'untersetzer', 'topfuntersetzer',
    'glasuntersetzer', 'geschirr-set', 'geschirrset', 'geschirr', 'kochgeschirr-set', 'servierschale', 'etagere', 'bonbonniere', 'panettone-form']],
  [KD, 'Drinkware', ['becher', 'tasse', 'tassen', 'untertassen', 'kaffeetasse', 'espressotasse', 'teetasse', 'mokkatasse', 'latte-tasse', 'cappuccino-tasse', 'iso-tasse', 'untertasse',
    'thermobecher', 'isolierkrug', 'isolierkanne', 'krug', 'kanne', 'teekanne', 'kaffeekanne', 'trinkflasche', 'eisbecher', 'milchkännchen']],
  [KD, 'Glassware', ['glas', 'gläser', 'weinglas', 'rotweinglas', 'weißweinglas', 'sektgläser', 'sektglas', 'wasserglas', 'cocktailglas', 'longdrink',
    'longdrinkglas', 'kelch', 'champagnerglas', 'champagnerschale', 'whiskyglas']],
  [KD, 'Bar Accessories', ['karaffe', 'karaffen', 'weinkaraffe', 'korkenzieher', 'eiskühler', 'sektkühler', 'champagner-kühler', 'thermos-sektkühler', 'weinkühler',
    'flaschenöffner', 'cocktailshaker', 'shaker', 'cocktailspieß', 'eiswürfelbehälter', 'flaschenverschluss']],
  [KD, 'Cutlery', ['besteck', 'besteckgarnitur', 'salatbesteck', 'löffel', 'kaffeelöffel', 'espressolöffel', 'teelöffel', 'suppenlöffel', 'servierlöffel',
    'gabel', 'messer', 'tafelmesser', 'kuchengabel']],
  [KD, 'Kitchen Utensil', ['gewürzmühle', 'salz-', 'pfeffer-', 'pfeffermühle', 'salzmühle', 'mühle', 'reibe', 'zange', 'eiszange', 'toasterzange', 'schöpfkelle',
    'kelle', 'zitruspresse', 'milchaufschäumer', 'utensilien', 'utensilienhalter', 'küchenrolle-halter', 'küchenrollenhalter', 'eieruhr', 'nussknacker',
    'ölständer', 'menage', 'kerzenlöscher', 'trichter', 'sieb']],
  [KD, 'Chopping Board', ['schneidebrett', 'schneidbrett', 'servierbrett', 'käsebrett']],
  [KD, 'Food Storage', ['vorratsdose', 'dose', 'dosen', 'keksdose', 'butterdose', 'zuckerdose', 'deckel', 'brotkasten', 'brotdose', 'fruchtbehälter', 'hermetisch',
    'vorratsglas', 'lunchbox', 'kaffeekapsel-spender']],
  [KD, 'Cookware', ['kochtopf', 'milchtopf', 'bräter', 'auflaufform', 'kochgeschirr', 'schmortopf', 'backform']],
  [KD, 'Frying Pan', ['pfanne', 'bratpfanne']],
  [KD, 'Table Linen', ['tisch-set', 'tischset', 'platzset', 'serviette', 'servietten', 'tischdecke', 'tischläufer', 'serviettenring']],
  [HA, 'Kettle', ['wasserkocher', 'wasserkessel', 'teekessel']],
  [HA, 'Toaster', ['toaster']],
  [HA, 'Coffee Machine', ['kaffeemaschine', 'druckkolben-kaffeemaschine', 'kaffeevollautomat', 'kapselkaffeemaschine', 'espressomaschine', 'espressokocher']],
  [HA, 'Blender', ['stabmixer', 'mixer', 'standmixer']],
  [HA, 'Vacuum Cleaner', ['staubsauger', 'handstaubsauger']],
  [BB, 'Towel', ['badetuch', 'badelaken', 'handtuch', 'gästetuch', 'gästehandtuch', 'saunatuch']],
  [BB, 'Bathroom Accessories', ['seifenspender', 'seifenhalter', 'seifenschale', 'toilettenpapierhalter', 'toilettenpapierhalterung', 'handtuchhalter',
    'wandtuchhalter', 'handtuchstange', 'badezimmereimer', 'wc', 'wc-bürste', 'zahnbürstenhalter', 'zahnputzbecher', 'badaccessoire']],
  [BB, 'Bed Linen', ['bettbezug', 'bettwäsche', 'tagesdecke', 'bettüberwurf']],
  [BB, 'Pillow', ['kissenbezug', 'kopfkissenbezug', 'kopfkissen']]
];

const EN = [
  [LI, 'Table Lamp', ['table lamp', 'desk lamp', 'bedside lamp', 'wireless lamp', 'wireless table lamp', 'cordless lamp', 'portable lamp', 'clip lamp', 'oil lamp',
    'lamp', 'smartlamp', 'wake-up light', 'reading light']],
  [LI, 'Pendant Light', ['pendant', 'pendant light', 'pendant lamp', 'suspension', 'hanging lamp', 'hanging light']],
  [LI, 'Floor Lamp', ['floor lamp', 'standing lamp', 'arc lamp', 'reading lamp', 'floor light']],
  [LI, 'Wall Light', ['wall light', 'wall lamp', 'sconce', 'wall sconce', 'bathroom wall light']],
  [LI, 'Ceiling Light', ['ceiling light', 'ceiling lamp', 'spotlight', 'spot light', 'flush light', 'recessed light']],
  [LI, 'Chandelier', ['chandelier']],
  [LI, 'Lampshade', ['lampshade', 'lamp shade']],
  [LI, 'Light Bulb', ['bulb', 'light bulb', 'led bulb', 'filament bulb']],
  [LI, 'Lighting Accessories', ['rosace', 'ceiling rose', 'ceiling cup', 'electrical cable', 'electrical cord', 'cord set', 'electrical system', 'cable', 'lamp holder', 'luminous garland', 'light garland', 'string lights']],
  [FU, 'Coffee Table', ['coffee table', 'low table']],
  [FU, 'Side Table', ['end table', 'side table', 'small table', 'nested tables', 'nesting tables', 'nested table', 'occasional table', 'pedestal table']],
  [FU, 'Bedside Table', ['bedside table', 'night stand', 'nightstand', 'bedside']],
  [FU, 'Console Table', ['console', 'console table']],
  [FU, 'Dining Table', ['dining table', 'table', 'extending table', 'extendable table', 'folding table', 'bistro table', 'high table']],
  [HO, 'Office Desk', ['desk', 'writing desk', 'secretary desk', 'wall-mounted desk', 'wall desk']],
  [FU, 'Dressing Table', ['dressing table']],
  [FU, 'TV Unit', ['tv unit', 'tv stand', 'tv cabinet', 'tv bench', 'tv']],
  [FU, 'Drinks Trolley', ['trolley', 'drinks trolley', 'serving trolley', 'bar cart']],
  [FU, 'Sideboard', ['sideboard', 'dresser', 'buffet', 'chiffonier']],
  [FU, 'Chest Of Drawers', ['chest of drawers', 'chest', 'drawer unit']],
  [FU, 'Wardrobe', ['wardrobe']],
  [FU, 'Display Cabinet', ['display cabinet', 'showcase', 'glass cabinet', 'vitrine']],
  [ST, 'Storage Unit', ['cabinet', 'storage unit', 'storage cabinet', 'kitchen cabinet', 'cupboard', 'storage furniture', 'storage', 'mobile container', 'storage chest', 'storage system']],
  [FU, 'Sofa', ['sofa', 'sofa bed', '2-seater', '3-seater', '2-seater sofa', '3-seater sofa', 'modular sofa', 'daybed', 'chaise longue', 'corner sofa', 'settee']],
  [FU, 'Armchair', ['armchair', 'lounge chair', 'easy chair', 'rocking chair', 'bridge armchair', 'low chair', 'fireside chair', 'club chair']],
  [FU, 'Recliner', ['reclining chair', 'recliner', 'reclining armchair']],
  [HO, 'Office Chair', ['office chair', 'desk chair', 'task chair']],
  [FU, 'Dining Chair', ['chair', 'dining chair', 'stackable chair', 'stacking chair', 'folding chair', 'high chair', 'children chair', 'children\'s chair']],
  [FU, 'Bar Stool', ['bar stool', 'high stool', 'counter stool', 'bar chair', 'barstool']],
  [FU, 'Footstool', ['stool', 'footstool', 'footrest', 'pouf', 'ottoman', 'step stool', 'children stool']],
  [FU, 'Bench', ['bench', 'children\'s bench', 'children bench']],
  [FU, 'Bed Frame', ['bed', 'double bed', 'single bed', 'bunk bed', 'children\'s bed', 'children bed', 'folding bed', 'cot bed', 'convertible bed']],
  [FU, 'Mattress', ['mattress', 'futon', 'futon mattress', 'folding mattress']],
  [FU, 'Headboard', ['headboard']],
  [FU, 'Bookcase', ['bookcase', 'bookshelf', 'book shelf', 'bookshelves']],
  [ST, 'Shelving Unit', ['shelf', 'shelves', 'shelving', 'shelving unit', 'shelving system', 'wall shelf', 'storage shelf', 'shelf unit', 'etagere']],
  [ST, 'Storage Rack', ['rack', 'wine rack', 'bottle rack', 'magazine rack', 'umbrella stand', 'magazine holder']],
  [ST, 'Coat Stand', ['coat rack', 'coat stand', 'coat hook', 'hook', 'wall hook', 'hooks', 'valet', 'clothes rail', 'hanger', 'standing coat rack']],
  [ST, 'Shoe Rack', ['shoe rack', 'shoe cabinet']],
  [ST, 'Storage Basket', ['basket', 'storage basket', 'wastepaper basket', 'paper basket', 'log basket', 'waste paper basket']],
  [CL, 'Laundry Basket', ['laundry basket', 'laundry bin', 'laundry hamper']],
  [ST, 'Storage Box', ['storage box', 'box', 'crate', 'storage crate', 'trunk', 'storage bag']],
  [HD, 'Mirror', ['mirror', 'wall mirror', 'free-standing mirror', 'free standing mirror', 'standing mirror', 'hand mirror', 'illuminated mirror']],
  [HD, 'Vase', ['vase', 'bud vase', 'soliflore', 'flowerpot', 'flower-pot', 'flower pot', 'plant pot', 'pot cover', 'planter', 'wall vase']],
  [HD, 'Cushion', ['cushion', 'floor cushion', 'seat cushion', 'cushion cover', 'seat pad', 'chair pad', 'chair cushion', 'bench cushion']],
  [HD, 'Throw', ['plaid', 'throw', 'blanket']],
  [HD, 'Rug', ['rug', 'runner', 'hallway runner', 'doormat', 'door mat', 'play mat', 'carpet']],
  [HD, 'Clock', ['clock', 'wall clock', 'alarm clock', 'table clock', 'desk clock']],
  [HD, 'Wall Art', ['poster', 'framed print', 'framed', 'print', 'photo frame', 'frame', 'wall decoration', 'canvas']],
  [HD, 'Home Fragrance', ['candle', 'scented candle', 'block candle', 'pillar candle', 'diffuser', 'home fragrance', 'room spray']],
  [HD, 'Ornament', ['candlestick', 'candle holder', 'candelabra', 'tealight holder', 'lantern', 'tray', 'catch-all', 'catch-all tray', 'catch all', 'catchall',
    'centrepiece', 'centerpiece', 'decoration', 'decorative object', 'sculpture', 'figurine', 'bird', 'bookend', 'bookends', 'ornament', 'ashtray', 'door stop',
    'doorstop', 'trinket dish', 'decorative bowl']],
  [HD, 'Christmas', ['christmas', 'bauble', 'christmas tree', 'nativity', 'christmas decoration', 'advent calendar', 'tree topper', 'christmas tree crest']],
  [HD, 'Curtain', ['curtain', 'shower curtain']],
  [KD, 'Tableware', ['plate', 'dessert plate', 'soup plate', 'dinner plate', 'serving plate', 'presentation plate', 'dish', 'serving dish', 'platter', 'cake stand',
    'cake plate', 'tableware', 'dinner set', 'egg cup', 'eggcup', 'butter dish', 'sugar bowl', 'salad bowl', 'bowl', 'serving bowl', 'fruit bowl', 'pizza plate',
    'charger plate', 'trivet', 'coaster', 'coasters', 'pasta plate', 'soup bowl', 'candy dish', 'ice-cream cup', 'ice cream cup', 'salad']],
  [KD, 'Drinkware', ['mug', 'cup', 'teacup', 'espresso cup', 'coffee cup', 'cup and saucer', 'saucer', 'thermal mug', 'travel mug', 'insulated bottle', 'water bottle',
    'bottle', 'jug', 'pitcher', 'milk jug', 'milk pot', 'cream jug', 'teapot', 'coffee pot', 'flask', 'insulated jug', 'tumbler', 'insulated mug', 'creamer']],
  [KD, 'Glassware', ['glass', 'glasses', 'wine glass', 'water glass', 'champagne glass', 'champagne flute', 'flute', 'cocktail glass', 'whisky glass', 'goblet']],
  [KD, 'Bar Accessories', ['carafe', 'decanter', 'corkscrew', 'ice bucket', 'champagne bucket', 'champagne cooler', 'bottle opener', 'cocktail shaker', 'shaker',
    'wine cooler', 'bottle stopper', 'ice cube tray', 'cocktail set', 'liqueur glass']],
  [KD, 'Cutlery', ['cutlery', 'cutlery set', 'fork', 'spoon', 'knife', 'knives', 'salad servers', 'salad server', 'serving spoon', 'teaspoon', 'coffee spoon',
    'cake server', 'flatware']],
  [KD, 'Chopping Board', ['chopping board', 'cutting board', 'serving board', 'cheese board']],
  [KD, 'Kitchen Knives', ['kitchen knife', 'chef knife', 'chef\'s knife', 'bread knife', 'knife block']],
  [KD, 'Kitchen Utensil', ['spice mill', 'salt mill', 'pepper mill', 'salt and pepper', 'salt & pepper', 'grinder', 'mill', 'grater', 'ladle', 'tongs', 'utensil',
    'utensil holder', 'squeezer', 'citrus squeezer', 'juicer', 'kitchen roll holder', 'kitchenroll holder', 'kitchenroll', 'nutcracker', 'egg timer', 'timer',
    'oil and vinegar', 'vinegar', 'oil cruet', 'cruet', 'candle snuffer', 'milk frother', 'whisk', 'spatula', 'colander', 'sieve', 'funnel', 'nut', 'bottle brush']],
  [KD, 'Food Storage', ['airtight jar', 'storage jar', 'jar', 'canister', 'bread bin', 'bread box', 'biscuit tin', 'biscuit jar', 'lunch box', 'lunchbox', 'lid',
    'container', 'airtight', 'cookie jar', 'butter', 'pod dispenser', 'capsule dispenser']],
  [KD, 'Cookware', ['casserole', 'casserole dish', 'cocotte', 'baking dish', 'oven dish', 'roasting dish', 'cooking pot', 'stockpot']],
  [KD, 'Saucepan', ['saucepan', 'milk pan']],
  [KD, 'Frying Pan', ['frying pan', 'skillet', 'wok']],
  [KD, 'Table Linen', ['placemat', 'place mat', 'tablemat', 'table mat', 'napkin', 'napkins', 'tablecloth', 'table cloth', 'table runner', 'napkin ring']],
  [HA, 'Kettle', ['kettle', 'electric kettle']],
  [HA, 'Toaster', ['toaster']],
  [HA, 'Coffee Machine', ['coffee maker', 'coffee machine', 'capsule coffee machine', 'espresso maker', 'espresso machine', 'french press', 'cafetiere']],
  [HA, 'Blender', ['blender', 'personal blender', 'hand blender']],
  [HA, 'Small Appliances', ['kitchen scales', 'kitchen scale', 'electronic kitchen scales', 'scales']],
  [HA, 'Vacuum Cleaner', ['vacuum', 'vacuum cleaner', 'hand-held vacuum', 'handheld vacuum', 'hand-held vacuum cleaner']],
  [BB, 'Towel', ['towel', 'hand towel', 'bath towel', 'bath sheet', 'guest towel', 'beach towel']],
  [BB, 'Bath Mat', ['bath mat', 'bathmat', 'bath rug']],
  [BB, 'Bathroom Accessories', ['soap dispenser', 'soap dish', 'soap holder', 'toilet brush', 'toilet roll holder', 'toilet paper holder', 'towel rail',
    'towel holder', 'towel rack', 'toothbrush holder', 'bathroom bin', 'wall-mounted towel rail', 'bathroom accessory', 'tumbler holder']],
  [BB, 'Bed Linen', ['bedspread', 'bed linen', 'quilt cover']],
  [BB, 'Duvet', ['duvet cover', 'duvet']],
  [BB, 'Pillow', ['pillowcase', 'pillow case', 'pillow']]
];

const FR = [
  [LI, 'Table Lamp', ['lampe', 'lampe à poser', 'lampe de table', 'lampe de bureau', 'lampe sans fil', 'lampe baladeuse', 'baladeuse', 'lampe de chevet', 'lampe à huile']],
  [LI, 'Pendant Light', ['suspension']],
  [LI, 'Floor Lamp', ['lampadaire', 'liseuse', 'lampadaire liseuse']],
  [LI, 'Wall Light', ['applique', 'applique murale', 'applique avec prise']],
  [LI, 'Ceiling Light', ['plafonnier', 'spot', 'encastré']],
  [LI, 'Chandelier', ['lustre']],
  [LI, 'Lampshade', ['abat-jour']],
  [LI, 'Light Bulb', ['ampoule', 'ampoules']],
  [LI, 'Lighting Accessories', ['rosace', 'cordon électrique', 'câble électrique', 'guirlande lumineuse']],
  [KD, 'Food Storage', ['distributeur de capsules', 'distributeur de capsules de café']],
  [FU, 'Coffee Table', ['table basse']],
  [FU, 'Side Table', ['table d\'appoint', 'bout de canapé', 'guéridon', 'tables gigognes', 'sellette']],
  [FU, 'Bedside Table', ['table de chevet', 'chevet']],
  [FU, 'Console Table', ['console']],
  [FU, 'Dining Table', ['table', 'table de repas', 'table à manger', 'table pliante', 'table haute', 'table extensible']],
  [HO, 'Office Desk', ['bureau', 'secrétaire']],
  [FU, 'Sideboard', ['buffet', 'enfilade', 'bahut']],
  [FU, 'Chest Of Drawers', ['commode', 'chiffonnier']],
  [FU, 'Wardrobe', ['armoire', 'penderie']],
  [FU, 'Display Cabinet', ['vitrine']],
  [FU, 'TV Unit', ['meuble tv', 'meuble télé']],
  [FU, 'Drinks Trolley', ['desserte', 'chariot', 'desserte à roulettes']],
  [FU, 'Sofa', ['canapé', 'méridienne', 'banquette-lit', 'chaise longue', 'daybed', 'canapé d\'angle']],
  [FU, 'Armchair', ['fauteuil', 'chauffeuse', 'rocking-chair', 'fauteuil à bascule', 'fauteuil lounge']],
  [HO, 'Office Chair', ['fauteuil de bureau', 'chaise de bureau']],
  [FU, 'Dining Chair', ['chaise', 'chaise empilable', 'chaise pliante', 'chaise haute']],
  [FU, 'Bar Stool', ['tabouret de bar', 'tabouret haut', 'chaise de bar', 'chaise haute de bar']],
  [FU, 'Footstool', ['tabouret', 'pouf', 'repose-pieds', 'repose pieds', 'marchepied']],
  [FU, 'Bench', ['banc', 'banquette']],
  [FU, 'Bed Frame', ['lit', 'lit double', 'lit enfant', 'lit superposé']],
  [FU, 'Mattress', ['matelas', 'futon']],
  [FU, 'Headboard', ['tête de lit']],
  [FU, 'Bookcase', ['bibliothèque']],
  [ST, 'Shelving Unit', ['étagère', 'étagères', 'étagère murale', 'système d\'étagères']],
  [ST, 'Storage Rack', ['porte-bouteilles', 'casier à bouteilles', 'porte-revues', 'porte-parapluie', 'porte-parapluies']],
  [ST, 'Coat Stand', ['portemanteau', 'porte-manteau', 'patère', 'patères', 'crochet', 'valet', 'cintre']],
  [ST, 'Storage Basket', ['panier', 'corbeille à papier', 'panier à bûches']],
  [CL, 'Laundry Basket', ['panier à linge', 'coffre à linge']],
  [ST, 'Storage Box', ['boîte de rangement', 'caisse', 'coffre']],
  [HD, 'Mirror', ['miroir', 'miroir mural', 'miroir sur pied']],
  [HD, 'Vase', ['vase', 'soliflore', 'cache-pot', 'pot de fleurs', 'jardinière d\'intérieur']],
  [HD, 'Cushion', ['coussin', 'housse de coussin', 'galette', 'galette de chaise', 'coussin de sol']],
  [HD, 'Throw', ['plaid', 'couverture']],
  [HD, 'Rug', ['tapis', 'paillasson', 'tapis de bain']],
  [HD, 'Clock', ['horloge', 'pendule', 'réveil']],
  [HD, 'Wall Art', ['affiche', 'poster', 'cadre', 'cadre photo', 'tableau']],
  [HD, 'Home Fragrance', ['bougie', 'bougie parfumée', 'diffuseur', 'parfum d\'intérieur']],
  [HD, 'Ornament', ['bougeoir', 'photophore', 'chandelier', 'lanterne', 'vide-poche', 'vide-poches', 'centre de table', 'sculpture', 'objet déco', 'objet décoratif',
    'décoration', 'figurine', 'serre-livres', 'cendrier', 'cale-porte', 'butoir de porte']],
  [HD, 'Christmas', ['boule de noël', 'décoration de noël', 'sapin', 'crèche', 'calendrier de l\'avent', 'cimier']],
  [HD, 'Curtain', ['rideau', 'rideau de douche']],
  [KD, 'Tableware', ['assiette', 'sous-assiette', 'assiette à dessert', 'assiette creuse', 'plat', 'plat de service', 'plateau', 'coupe', 'coupelle', 'bol', 'saladier',
    'beurrier', 'coquetier', 'sucrier', 'présentoir', 'corbeille', 'marque-place', 'service', 'dessous de plat', 'dessous de verre', 'ramequin', 'set de vaisselle',
    'vaisselle', 'saucière', 'vide-capsules']],
  [KD, 'Drinkware', ['tasse', 'mug', 'soucoupe', 'théière', 'pichet', 'gourde', 'carafe isotherme', 'bouteille isotherme', 'bouteille', 'pot à lait', 'cruche',
    'tasse à café', 'tasse à thé', 'gobelet isotherme']],
  [KD, 'Glassware', ['verre', 'verres', 'flûte', 'verrine', 'gobelet', 'coupe à champagne', 'verre à vin', 'verre à eau']],
  [KD, 'Bar Accessories', ['carafe', 'décanteur', 'tire-bouchon', 'seau', 'seau à champagne', 'seau à glace', 'ouvre-bouteille', 'décapsuleur', 'shaker',
    'rafraîchisseur', 'bouchon', 'bac à glaçons']],
  [KD, 'Cutlery', ['couverts', 'ménagère', 'couteau', 'couteaux', 'cuillère', 'cuillères', 'fourchette', 'fourchettes', 'pelle à tarte', 'pelle', 'serviteur',
    'couverts à salade', 'cuillère à café']],
  [KD, 'Kitchen Utensil', ['moulin', 'moulin à poivre', 'moulin à sel', 'râpe', 'pince', 'presse-agrumes', 'casse-noix', 'coupe-fromage', 'doseur', 'minuteur',
    'égouttoir', 'porte-rouleau', 'porte-essuie-tout', 'huilier', 'vinaigrier', 'mousseur', 'louche', 'repose-cuillère', 'concasse-piment', 'fouet', 'spatule',
    'passoire', 'entonnoir', 'éteignoir', 'testeur', 'brosse']],
  [KD, 'Chopping Board', ['planche', 'planche à découper', 'planche de service']],
  [KD, 'Food Storage', ['boîte', 'bocal', 'lunch box', 'lunchbox', 'couvercle', 'boîte hermétique', 'pot de conservation', 'boîte à biscuits', 'boîte à pain']],
  [KD, 'Cookware', ['cocotte', 'plat à four', 'faitout', 'marmite']],
  [KD, 'Saucepan', ['casserole']],
  [KD, 'Frying Pan', ['poêle', 'sauteuse', 'wok']],
  [KD, 'Table Linen', ['nappe', 'serviette', 'serviettes', 'set de table', 'chemin de table', 'rond de serviette']],
  [HA, 'Kettle', ['bouilloire']],
  [HA, 'Toaster', ['grille-pain']],
  [HA, 'Coffee Machine', ['cafetière', 'machine à café', 'machine à expresso', 'cafetière à piston', 'cafetière italienne']],
  [HA, 'Blender', ['mixeur', 'blender']],
  [HA, 'Small Appliances', ['balance', 'balance de cuisine']],
  [HA, 'Vacuum Cleaner', ['aspirateur', 'aspirateur à main']],
  [BB, 'Towel', ['serviette de bain', 'drap de bain', 'serviette de toilette', 'essuie-mains', 'gant de toilette']],
  [BB, 'Bathroom Accessories', ['distributeur de savon', 'distributeur', 'porte-savon', 'savon', 'porte-papier toilette', 'brosse wc', 'porte-serviettes',
    'porte-serviette', 'gobelet de salle de bain', 'porte-brosse à dents', 'poubelle de salle de bain']],
  [CL, 'Bins & Bin Bags', ['poubelle']],
  [BB, 'Bed Linen', ['couvre-lit', 'parure de lit', 'housse de couette']],
  [BB, 'Pillow', ['taie d\'oreiller', 'oreiller']]
];

// Never on Home Gear World: outdoor (Garden Gear World), pets (Pets Gear World), toys, books, speakers and other sites' things.
// Words at the START of a word ("Outdoor-Hocker", "Außenteppich", "Gartensofa"), so a model called "Skygarden" stays in.
const OUT = {
  de: /(?<![\p{L}])(?:outdoor|außen|aussen|garten|im freien|sonnenschirm|sonnenliege|hängematte|liegestuhl(?!.*baby)|solar|terrasse|balkon)/iu,
  en: /(?<![\p{L}])(?:outdoor|garden|parasol|sun ?lounger|sunlounger|hammock|deckchair|deck chair|patio|solar|balcony|exterior|al fresco)(?![\p{L}])/iu,
  fr: /(?<![\p{L}])(?:outdoor|extérieur|exterieur|d'extérieur|jardin|parasol|transat|hamac|bain de soleil|solaire|terrasse|balcon|balcony|al fresco)(?![\p{L}])/iu
};
// Brands that make garden furniture and outdoor lamps: their products go to Garden Gear World, not HGW, even when the
// name does not say "outdoor" ("Fermob - Table ronde Bistro").
const OUTDOOR_BRAND = /^(?:fermob|emu|nardi|houe|vincent sheppard|ethimo|unopiu|kettal|dedon|tribù|tribu|royal botania|vondom|serralunga|diabla|sywawa|jardinico|weltevree)(?![\p{L}])/iu;
// Types that never go on HGW: they race with the lists above, so "Cushion cover" stays a cushion and "Dog bed" stays out.
const NOT = {
  de: ['hundebett', 'hundenapf', 'hundekorb', 'katzenbaum', 'katzenkorb', 'futterstelle', 'vogelhaus', 'napf', 'buch', 'bücher', 'puzzle', 'sticker', 'spielzeug',
    'lautsprecher', 'bluetooth-lautsprecher', 'medikamentendispenser', 'taschenlampe', 'baby-mobile', 'gießkanne', 'gutschein', 'geschenkkarte', 'ersatzteil',
    'griff', 'halteclip', 'schutzhülle', 'abdeckhaube', 'promo-pack', 'wandhalter', 'wandhalterung', 'halterung', 'fuß', 'gestell', 'zwischenwand', 'stecker'],
  en: ['dog', 'cat', 'pet', 'dog bed', 'cat tree', 'book', 'puzzle', 'jigsaw', 'sticker', 'toy', 'game', 'backgammon', 'chess', 'speaker', 'bluetooth',
    'bluetooth speaker', 'pill box', 'pill organiser', 'pencil', 'pen', 'bum-bag', 'bag', 'music box', 'baby mobile', 'crib', 'watering can', 'gift card',
    'voucher', 'spare part', 'replacement', 'protective cover', 'protection cover', 'cover', 'maintenance kit', 'handle', 'turntable', 'letter box', 'letterbox',
    'partition', 'wall bracket', 'bracket', 'base', 'leg', 'legs', 'plug'],
  fr: ['chien', 'chat', 'animal', 'livre', 'puzzle', 'sticker', 'jouet', 'enceinte', 'enceinte bluetooth', 'arrosoir', 'carte cadeau', 'pièce détachée',
    'housse de protection', 'housse', 'pied', 'pieds', 'douche', 'bain', 'huile', 'support', 'système', 'piétement', 'fixation']
};
const ACCESSORY = /^(?:zubehör|möbelzubehör|accessory|accessories|accessoire|accessoires)(?![\p{L}])/iu;
const LIGHT_FOLDER = /light|lamp|luminaire|leuchte|lampe|abat-jour|ampoule|bulb|beleuchtung|éclairage/i;
const SET = /^(?:set|lot|pack|ensemble|coffret|satz|promo|set aus|set of|lot de)(?![\p{L}])|^[ø\d]/iu;

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const compile = (list, lang) => list.flatMap(([cat, sub, words]) => words.map(w => ({
  cat, sub, len: w.length,
  re: lang === 'de'
    ? new RegExp(`(?<![\\p{L}\\d-])[\\p{L}\\d-]*?${esc(w)}(?![\\p{L}\\d])`, 'iu')
    : new RegExp(`(?<![\\p{L}\\d])${esc(w)}(?:s|es|x)?(?![\\p{L}\\d])`, 'iu')
})));
const notList = words => [[null, null, words]];
const LISTS = {
  de: compile([...DE, ...notList(NOT.de)], 'de'),
  en: compile([...EN, ...notList(NOT.en)], 'en'),
  fr: compile([...FR, ...notList(NOT.fr)], 'fr')
};

// The type segment: "<Brand> - <Type Model> - ..." -> "<Type Model>". "Set of 4 - Christmas figurines ..." -> both.
export function midType(name) {
  const segs = String(name || '').split(/\s+[-–]\s+/).map(s => s.trim()).filter(Boolean);
  if (segs.length < 2) return segs[0] || '';
  return SET.test(segs[1]) && segs[2] ? `${segs[1]} ${segs[2]}` : segs[1];
}

// The earliest type word of the list in this text (a tie: the longest word), or null.
export function midMatch(text, lang) {
  let best = null;
  for (const e of LISTS[lang] || []) {
    const m = e.re.exec(text);
    if (!m) continue;
    if (!best || m.index < best.index || (m.index === best.index && e.len > best.len)) best = { index: m.index, len: e.len, cat: e.cat, sub: e.sub };
  }
  if (!best) return null;
  return best.cat ? { siteCategory: best.cat, subcategory: best.sub } : { reject: 'not a home product of HGW (pet, toy, book, speaker, part ...)' };
}

// { siteCategory, subcategory } or { reject } of a Made in Design product. lang: 'en', 'de' or 'fr'.
export function midPlace({ name, feedCategory = '', lang }) {
  const n = String(name || '').trim();
  if (!n) return { reject: 'no name' };
  const type = midType(n);
  // The shop's Google folders all start with "Home & Garden" ("Maison et jardin"): that is not an outdoor folder.
  const folder = String(feedCategory || '').replace(/home\s*(?:&|and)\s*garden|maison\s+et\s+jardin|haus\s*(?:&|und)\s*garten|huis\s+en\s+tuin/gi, '');
  if (OUT[lang] && (OUT[lang].test(type) || OUT[lang].test(folder))) return { reject: 'outdoor (Garden Gear World)' };
  if (OUTDOOR_BRAND.test(n)) return { reject: 'a garden furniture brand (Garden Gear World)' };
  // "Outdoor" anywhere in the name, also in the material ("Tissu outdoor", "Outdoor fabric"), lessons L257.
  if (/(?<![\p{L}])outdoor(?![\p{L}])/iu.test(n)) return { reject: 'outdoor (Garden Gear World)' };
  if (ACCESSORY.test(type)) {
    return LIGHT_FOLDER.test(feedCategory) ? { siteCategory: LI, subcategory: 'Lighting Accessories' }
      : { reject: 'accessory or spare part of another product (Zubehör, Accessory)' };
  }
  // No type word ("Serax - Ø 28.5 cm - Set of 2 Delia - ..."): the most specific segment of the shop's folder
  // ("Home & Garden|Kitchen & Dining|Tableware|Dinnerware|Plates"), read with the English and the shop's own lists.
  let p = midMatch(type, lang);
  if (!p) {
    const parts = folder.split(/\s*[|>]\s*/).map(x => x.trim()).filter(Boolean).reverse();
    for (const part of parts) { p = midMatch(part, 'en') || (lang === 'en' ? null : midMatch(part, lang)); if (p) break; }
    if (p && p.reject) p = null;
  }
  if (!p) return { reject: 'a Made in Design type that is not in the HGW lists (lib/madeindesign.mjs)' };
  // "Ablage" is a storage piece, or a porcelain tray in the shop's folder of trays and catch-alls.
  if (p.subcategory === 'Storage Unit' && /plateaux|vide-poche|trays?\b/i.test(feedCategory)) return { siteCategory: HD, subcategory: 'Ornament' };
  return p;
}
