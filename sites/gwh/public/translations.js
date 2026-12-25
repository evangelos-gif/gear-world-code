(() => {
  "use strict";

  const LOCALES = [
    "en-GB",
    "el-GR",
    "de-DE",
    "fr-FR",
    "it-IT",
    "es-ES",
    "pt-PT",
    "nl-NL",
    "sq-AL",
    "ro-RO",
    "ru-RU",
    "pl-PL"
  ];

  const S = {
    languageLabel: ["Language","Γλώσσα","Sprache","Langue","Lingua","Idioma","Idioma","Taal","Gjuha","Limbă","Язык","Język"],

    navWorlds: ["Our sites","Οι ιστοσελίδες μας","Unsere Websites","Nos sites","I nostri siti","Nuestros sitios","Os nossos sites","Onze websites","Faqet tona","Site-urile noastre","Наши сайты","Nasze strony"],
    // The legal links of the footer (the same words as the legal pages, L176).
    footPrivacy: ["Privacy","Απόρρητο","Datenschutz","Confidentialité","Privacy","Privacidad","Privacidade","Privacy","Privatësia","Confidențialitate","Конфиденциальность","Prywatność"],
    footCookies: ["Cookies","Cookies","Cookies","Cookies","Cookie","Cookies","Cookies","Cookies","Cookies","Cookie-uri","Cookie","Pliki cookie"],
    footTerms: ["Terms","Όροι","Bedingungen","Conditions","Termini","Condiciones","Termos","Voorwaarden","Kushtet","Termeni","Условия","Warunki"],
    footDisclosure: ["Affiliate disclosure","Γνωστοποίηση συνεργασιών","Affiliate-Hinweis","Information sur l'affiliation","Informativa sull'affiliazione","Aviso de afiliación","Divulgação de afiliados","Affiliateverklaring","Deklarata e afiliimit","Declarație de afiliere","Партнёрские ссылки","Informacja o linkach afiliacyjnych"],
    footLegal: ["Legal","Νομικά","Rechtliches","Informations légales","Note legali","Información legal","Informação legal","Juridisch","Informacion ligjor","Informații legale","Правовая информация","Informacje prawne"],
    footContact: ["Contact","Επικοινωνία","Kontakt","Contact","Contatti","Contacto","Contacto","Contact","Kontakt","Contact","Контакты","Kontakt"],
    navAbout: ["About","Σχετικά","Über uns","À propos","Chi siamo","Acerca de","Sobre","Over ons","Rreth nesh","Despre","О нас","O nas"],

    heroEyebrow: [
      "ONE HUB. ALL OUR SITES.",
      "ΕΝΑ HUB. ΟΛΕΣ ΟΙ ΙΣΤΟΣΕΛΙΔΕΣ ΜΑΣ.",
      "EIN HUB. ALLE UNSERE WEBSITES.",
      "UN HUB. TOUS NOS SITES.",
      "UN HUB. TUTTI I NOSTRI SITI.",
      "UN HUB. TODOS NUESTROS SITIOS.",
      "UM HUB. TODOS OS NOSSOS SITES.",
      "ÉÉN HUB. AL ONZE WEBSITES.",
      "NJË HUB. TË GJITHA FAQET TONA.",
      "UN HUB. TOATE SITE-URILE NOASTRE.",
      "ОДИН ХАБ. ВСЕ НАШИ САЙТЫ.",
      "JEDEN HUB. WSZYSTKIE NASZE STRONY."
    ],
    heroTitle1: [
      "What are you",
      "Τι",
      "Wonach",
      "Que",
      "Cosa stai",
      "¿Qué estás",
      "O que",
      "Waar bent u",
      "Çfarë po",
      "Ce",
      "Что вы",
      "Czego"
    ],
    heroTitle2: [
      "looking for?",
      "ψάχνετε;",
      "suchen Sie?",
      "recherchez-vous ?",
      "cercando?",
      "buscando?",
      "procura?",
      "naar op zoek?",
      "kërkoni?",
      "căutați?",
      "ищете?",
      "szukasz?"
    ],
    heroDesc: [
      "Search and compare products for work, style, family, home and garden.",
      "Αναζητήστε και συγκρίνετε προϊόντα για εργασία, στυλ, οικογένεια, σπίτι και κήπο.",
      "Suchen und vergleichen Sie Produkte für Arbeit, Stil, Familie, Zuhause und Garten.",
      "Recherchez et comparez des produits pour le travail, le style, la famille, la maison et le jardin.",
      "Cerca e confronta prodotti per lavoro, stile, famiglia, casa e giardino.",
      "Busca y compara productos para trabajo, estilo, familia, hogar y jardín.",
      "Pesquise e compare produtos para trabalho, estilo, família, casa e jardim.",
      "Zoek en vergelijk producten voor werk, stijl, gezin, wonen en tuin.",
      "Kërkoni dhe krahasoni produkte për punë, stil, familje, shtëpi dhe kopsht.",
      "Căutați și comparați produse pentru muncă, stil, familie, casă și grădină.",
      "Ищите и сравнивайте товары для работы, стиля, семьи, дома и сада.",
      "Wyszukuj i porównuj produkty do pracy, dla stylu, rodziny, domu i ogrodu."
    ],

    // The meta description of the home page (Bing Webmaster Tools, 31/10/2026: 120-160 characters, no number of worlds).
    // Owner, 13/12/2026 (L312): a price-comparison site first; gift ideas are one topic, never the identity.
    metaDesc: [
      "Search and compare prices across all our sites: workwear and tools, tech, home and garden, fashion, kids, travel, car, sport and more. Gift ideas too.",
      "Αναζητήστε και συγκρίνετε τιμές σε όλες τις ιστοσελίδες μας: ρούχα εργασίας και εργαλεία, τεχνολογία, σπίτι και κήπο, μόδα, παιδικά, ταξίδια, αυτοκίνητο, σπορ.",
      "Preise auf allen unseren Websites suchen und vergleichen: Arbeitskleidung und Werkzeug, Technik, Haus und Garten, Mode, Kinder, Reisen, Auto, Sport.",
      "Cherchez et comparez les prix sur tous nos sites : vêtements de travail et outils, high-tech, maison et jardin, mode, enfants, voyage, auto, sport.",
      "Cerca e confronta i prezzi su tutti i nostri siti: abbigliamento da lavoro e attrezzi, tecnologia, casa e giardino, moda, bambini, viaggi, auto, sport.",
      "Busca y compara precios en todos nuestros sitios: ropa de trabajo y herramientas, tecnología, hogar y jardín, moda, niños, viajes, coche, deporte.",
      "Pesquise e compare preços em todos os nossos sites: roupa de trabalho e ferramentas, tecnologia, casa e jardim, moda, crianças, viagens, carro, desporto.",
      "Zoek en vergelijk prijzen op al onze websites: werkkleding en gereedschap, tech, huis en tuin, mode, kinderen, reizen, auto, sport. Ook cadeau-ideeën.",
      "Kërkoni dhe krahasoni çmimet në të gjitha faqet tona: veshje pune dhe vegla, teknologji, shtëpi dhe kopsht, modë, fëmijë, udhëtime, makina, sport.",
      "Căutați și comparați prețuri pe toate site-urile noastre: îmbrăcăminte de lucru și unelte, tehnologie, casă și grădină, modă, copii, călătorii, mașină.",
      "Ищите и сравнивайте цены на всех наших сайтах: спецодежда и инструменты, техника, дом и сад, мода, дети, путешествия, авто, спорт. И идеи подарков.",
      "Wyszukuj i porównuj ceny na wszystkich naszych stronach: odzież robocza i narzędzia, technologia, dom i ogród, moda, dzieci, podróże, auto, sport."
    ],

    searchPlaceholder: [
      "Search products, brands or categories...",
      "Αναζήτηση προϊόντων, μαρκών ή κατηγοριών...",
      "Produkte, Marken oder Kategorien suchen...",
      "Rechercher des produits, marques ou catégories...",
      "Cerca prodotti, marchi o categorie...",
      "Buscar productos, marcas o categorías...",
      "Pesquisar produtos, marcas ou categorias...",
      "Zoek producten, merken of categorieën...",
      "Kërko produkte, marka ose kategori...",
      "Caută produse, branduri sau categorii...",
      "Поиск товаров, брендов или категорий...",
      "Szukaj produktów, marek lub kategorii..."
    ],

    searchButton: ["Search","Αναζήτηση","Suchen","Rechercher","Cerca","Buscar","Pesquisar","Zoeken","Kërko","Caută","Поиск","Szukaj"],
    exploreWorlds: ["Explore our sites","Εξερευνήστε τις ιστοσελίδες μας","Unsere Websites entdecken","Découvrir nos sites","Esplora i nostri siti","Explora nuestros sitios","Explore os nossos sites","Ontdek onze websites","Eksploroni faqet tona","Explorează site-urile noastre","Откройте наши сайты","Odkryj nasze strony"],

    construction: ["Construction","Κατασκευές","Bau","Construction","Edilizia","Construcción","Construção","Bouw","Ndërtim","Construcții","Строительство","Budowa"],
    constructionSub: ["Tools · Workwear · PPE","Εργαλεία · Ρουχισμός εργασίας · PPE","Werkzeuge · Arbeitskleidung · PSA","Outils · Vêtements de travail · EPI","Utensili · Abbigliamento da lavoro · DPI","Herramientas · Ropa de trabajo · EPI","Ferramentas · Roupa de trabalho · EPI","Gereedschap · Werkkleding · PBM","Vegla · Veshje pune · PPE","Unelte · Îmbrăcăminte de lucru · EIP","Инструменты · Спецодежда · СИЗ","Narzędzia · Odzież robocza · Środki ochrony"],

    men: ["Men's","Άνδρες","Herren","Homme","Uomo","Hombre","Homem","Heren","Burra","Bărbați","Мужское","Mężczyźni"],
    menSub: ["Style · Tech · Everyday","Στυλ · Τεχνολογία · Καθημερινά","Stil · Technik · Alltag","Style · Tech · Quotidien","Stile · Tech · Quotidiano","Estilo · Tecnología · Diario","Estilo · Tecnologia · Dia a dia","Stijl · Tech · Dagelijks","Stil · Teknologji · Përditshmëri","Stil · Tehnologie · Cotidian","Стиль · Технологии · На каждый день","Styl · Technologia · Na co dzień"],

    women: ["Women's","Γυναίκες","Damen","Femme","Donna","Mujer","Mulher","Dames","Gra","Femei","Женское","Kobiety"],
    womenSub: ["Fashion · Beauty · Lifestyle","Μόδα · Ομορφιά · Lifestyle","Mode · Beauty · Lifestyle","Mode · Beauté · Lifestyle","Moda · Bellezza · Lifestyle","Moda · Belleza · Estilo de vida","Moda · Beleza · Lifestyle","Mode · Beauty · Lifestyle","Modë · Bukuri · Lifestyle","Modă · Frumusețe · Lifestyle","Мода · Красота · Стиль жизни","Moda · Uroda · Styl życia"],

    kids: ["Kids'","Παιδιά","Kinder","Enfants","Bambini","Niños","Crianças","Kinderen","Fëmijë","Copii","Детское","Dzieci"],
    kidsSub: ["Clothing · Toys · Tech","Ρούχα · Παιχνίδια · Τεχνολογία","Kleidung · Spielzeug · Technik","Vêtements · Jouets · Tech","Abbigliamento · Giochi · Tech","Ropa · Juguetes · Tecnología","Roupa · Brinquedos · Tecnologia","Kleding · Speelgoed · Tech","Veshje · Lodra · Teknologji","Îmbrăcăminte · Jucării · Tehnologie","Одежда · Игрушки · Технологии","Odzież · Zabawki · Technologia"],

    home: ["Home","Σπίτι","Zuhause","Maison","Casa","Hogar","Casa","Wonen","Shtëpi","Casă","Дом","Dom"],
    homeSub: ["Furniture · Decor · Living","Έπιπλα · Διακόσμηση · Σπίτι","Möbel · Deko · Wohnen","Meubles · Déco · Maison","Mobili · Decor · Casa","Muebles · Decoración · Hogar","Mobiliário · Decoração · Casa","Meubels · Decoratie · Wonen","Mobilje · Dekor · Shtëpi","Mobilier · Decor · Casă","Мебель · Декор · Дом","Meble · Dekoracje · Wnętrza"],

    garden: ["Garden","Κήπος","Garten","Jardin","Giardino","Jardín","Jardim","Tuin","Kopsht","Grădină","Сад","Ogród"],
    gardenSub: ["Tools · Outdoor · Garden Living","Εργαλεία · Εξωτερικός χώρος · Κήπος","Werkzeuge · Outdoor · Gartenleben","Outils · Extérieur · Jardin","Utensili · Outdoor · Vita in giardino","Herramientas · Exterior · Jardín","Ferramentas · Exterior · Jardim","Gereedschap · Buiten · Tuinleven","Vegla · Ambient i jashtëm · Kopsht","Unelte · Exterior · Grădină","Инструменты · Улица · Сад","Narzędzia · Na zewnątrz · Życie w ogrodzie"],


    network: ["GEAR WORLD NETWORK","ΔΙΚΤΥΟ GEAR WORLD","GEAR WORLD NETZWERK","RÉSEAU GEAR WORLD","RETE GEAR WORLD","RED GEAR WORLD","REDE GEAR WORLD","GEAR WORLD NETWERK","RRJETI GEAR WORLD","REȚEAUA GEAR WORLD","СЕТЬ GEAR WORLD","SIEĆ GEAR WORLD"],
    centralHub: ["Central Hub","Κεντρικό Hub","Zentraler Hub","Hub central","Hub centrale","Hub central","Hub central","Centrale hub","Hub qendror","Hub central","Центральный хаб","Centralny hub"],
    multiple: ["Multiple","Πολλαπλά","Mehrere","Plusieurs","Multipli","Múltiples","Vários","Meerdere","Shumë","Multiple","Несколько","Wiele"],
    specialistWorlds: ["Specialist sites","Εξειδικευμένες ιστοσελίδες","Spezialisierte Websites","Sites spécialisés","Siti specializzati","Sitios especializados","Sites especializados","Gespecialiseerde websites","Faqe të specializuara","Site-uri specializate","Специализированные сайты","Wyspecjalizowane strony"],
    global: ["Global","Παγκόσμια","Global","Mondial","Globale","Global","Global","Wereldwijd","Global","Global","Глобально","Globalnie"],
    comparisonLabel: ["Price Comparison","Σύγκριση τιμών","Preisvergleich","Comparaison de prix","Confronto prezzi","Comparación de precios","Comparação de preços","Prijsvergelijking","Krahasim çmimesh","Comparare prețuri","Сравнение цен","Porównanie cen"],

    explore: ["EXPLORE","ΕΞΕΡΕΥΝΗΣΤΕ","ENTDECKEN","EXPLORER","ESPLORA","EXPLORAR","EXPLORAR","ONTDEK","EKSPLORO","EXPLOREAZĂ","ИССЛЕДУЙТЕ","ODKRYWAJ"],
    browseInterest: ["Browse by Interest","Εξερεύνηση ανά ενδιαφέρον","Nach Interesse stöbern","Parcourir par intérêt","Sfoglia per interesse","Explorar por interés","Explorar por interesse","Bladeren op interesse","Shfletoni sipas interesit","Răsfoiți după interes","Обзор по интересам","Przeglądaj według zainteresowań"],
    interestDesc: ["Jump straight into the gear and categories that interest you most.","Μεταβείτε απευθείας στα προϊόντα και τις κατηγορίες που σας ενδιαφέρουν περισσότερο.","Direkt zu den Produkten und Kategorien, die Sie am meisten interessieren.","Accédez directement aux produits et catégories qui vous intéressent le plus.","Vai direttamente ai prodotti e alle categorie che ti interessano di più.","Ve directamente a los productos y categorías que más te interesan.","Aceda diretamente aos produtos e categorias que mais lhe interessam.","Ga direct naar de producten en categorieën die u het meest interesseren.","Kaloni direkt te produktet dhe kategoritë që ju interesojnë më shumë.","Accesați direct produsele și categoriile care vă interesează cel mai mult.","Сразу переходите к интересующим вас товарам и категориям.","Przejdź od razu do produktów i kategorii, które interesują cię najbardziej."],

    powerTools: ["Power Tools","Ηλεκτρικά εργαλεία","Elektrowerkzeuge","Outils électriques","Elettroutensili","Herramientas eléctricas","Ferramentas elétricas","Elektrisch gereedschap","Vegla elektrike","Scule electrice","Электроинструменты","Elektronarzędzia"],
    safetyBoots: ["Safety Boots","Μπότες ασφαλείας","Sicherheitsschuhe","Chaussures de sécurité","Scarpe antinfortunistiche","Botas de seguridad","Botas de segurança","Veiligheidsschoenen","Këpucë sigurie","Bocanci de protecție","Защитная обувь","Obuwie robocze"],
    mensShoes: ["Men's Shoes","Ανδρικά παπούτσια","Herrenschuhe","Chaussures homme","Scarpe uomo","Zapatos de hombre","Calçado masculino","Herenschoenen","Këpucë për burra","Pantofi pentru bărbați","Мужская обувь","Obuwie męskie"],
    mensWatches: ["Men's Watches","Ανδρικά ρολόγια","Herrenuhren","Montres homme","Orologi uomo","Relojes de hombre","Relógios masculinos","Herenhorloges","Ora për burra","Ceasuri pentru bărbați","Мужские часы","Zegarki męskie"],
    womensBags: ["Women's Bags","Γυναικείες τσάντες","Damentaschen","Sacs femme","Borse donna","Bolsos de mujer","Malas femininas","Damestassen","Çanta për gra","Genți pentru femei","Женские сумки","Torebki damskie"],
    womensFashion: ["Women's Fashion","Γυναικεία μόδα","Damenmode","Mode femme","Moda donna","Moda femenina","Moda feminina","Damesmode","Modë për gra","Modă pentru femei","Женская мода","Moda damska"],

    whyEyebrow: ["WHY GEAR WORLD HUB","ΓΙΑΤΙ GEAR WORLD HUB","WARUM GEAR WORLD HUB","POURQUOI GEAR WORLD HUB","PERCHÉ GEAR WORLD HUB","POR QUÉ GEAR WORLD HUB","PORQUÊ GEAR WORLD HUB","WAAROM GEAR WORLD HUB","PSE GEAR WORLD HUB","DE CE GEAR WORLD HUB","ПОЧЕМУ GEAR WORLD HUB","DLACZEGO GEAR WORLD HUB"],
    whyTitle: ["One hub. Many specialist sites.","Ένα hub. Πολλές εξειδικευμένες ιστοσελίδες.","Ein Hub. Viele spezialisierte Websites.","Un hub. Plusieurs sites spécialisés.","Un hub. Più siti specializzati.","Un hub. Varios sitios especializados.","Um hub. Vários sites especializados.","Eén hub. Meerdere gespecialiseerde websites.","Një hub. Shumë faqe të specializuara.","Un hub. Mai multe site-uri specializate.","Один хаб. Несколько специализированных сайтов.","Jeden hub. Wiele wyspecjalizowanych stron."],
    whyDesc: ["Discover, search and move between specialist Gear World sites from one central place.","Ανακαλύψτε, αναζητήστε και μετακινηθείτε μεταξύ των εξειδικευμένων ιστοσελίδων του Gear World από ένα κεντρικό σημείο.","Entdecken und durchsuchen Sie spezialisierte Gear World Sites von einem zentralen Ort aus.","Découvrez, recherchez et naviguez entre les sites Gear World spécialisés depuis un point central.","Scopri, cerca e passa tra i siti Gear World specializzati da un unico punto centrale.","Descubre, busca y navega entre sitios Gear World especializados desde un único lugar.","Descubra, pesquise e navegue entre sites Gear World especializados a partir de um único local.","Ontdek, zoek en navigeer tussen gespecialiseerde Gear World-sites vanuit één centrale plek.","Zbuloni, kërkoni dhe kaloni mes faqeve të specializuara Gear World nga një vend qendror.","Descoperiți, căutați și navigați între site-urile Gear World specializate dintr-un singur loc.","Открывайте, ищите и переходите между специализированными сайтами Gear World из одного центра.","Odkrywaj i przeszukuj wyspecjalizowane strony Gear World z jednego centralnego miejsca."],

    oneHub: ["One Central Hub","Ένα κεντρικό Hub","Ein zentraler Hub","Un hub central","Un hub centrale","Un hub central","Um hub central","Eén centrale hub","Një hub qendror","Un hub central","Один центральный хаб","Jeden centralny hub"],
    oneHubDesc: ["Reach all 13 of our sites from one starting point.","Πρόσβαση και στις 13 ιστοσελίδες μας από ένα σημείο.","Alle 13 unserer Websites von einem Ausgangspunkt aus erreichen.","Accédez à nos 13 sites depuis un seul point de départ.","Accedi a tutti i nostri 13 siti da un unico punto di partenza.","Accede a nuestros 13 sitios desde un único punto de partida.","Aceda aos nossos 13 sites a partir de um único ponto de partida.","Bereik al onze 13 websites vanaf één startpunt.","Hyni në të 13 faqet tona nga një pikë e vetme.","Accesați toate cele 13 site-uri ale noastre dintr-un singur punct de plecare.","Доступ ко всем 13 нашим сайтам из одной точки.","Wszystkie 13 naszych stron z jednego miejsca startowego."],

    searchAcross: ["Search across our sites","Αναζήτηση σε όλες τις ιστοσελίδες μας","Unsere Websites durchsuchen","Rechercher sur nos sites","Cerca nei nostri siti","Buscar en nuestros sitios","Pesquisar nos nossos sites","Zoek op onze websites","Kërko në faqet tona","Caută pe site-urile noastre","Поиск по нашим сайтам","Szukaj na naszych stronach"],
    searchAcrossDesc: ["Search products across the live Gear World catalogues from one place.","Αναζητήστε προϊόντα σε όλους τους live καταλόγους Gear World από ένα μέρος.","Durchsuchen Sie die Live-Gear-World-Kataloge von einem Ort aus.","Recherchez des produits dans les catalogues Gear World actifs depuis un seul endroit.","Cerca prodotti nei cataloghi Gear World live da un unico posto.","Busca productos en los catálogos Gear World activos desde un solo lugar.","Pesquise produtos nos catálogos Gear World ativos a partir de um só lugar.","Zoek producten in de live Gear World-catalogi vanaf één plek.","Kërkoni produkte në katalogët live Gear World nga një vend.","Căutați produse în cataloagele Gear World live dintr-un singur loc.","Ищите товары во всех активных каталогах Gear World из одного места.","Przeszukuj aktualne katalogi Gear World z jednego miejsca."],

    growing: ["Growing Network","Αναπτυσσόμενο δίκτυο","Wachsendes Netzwerk","Réseau en croissance","Rete in crescita","Red en crecimiento","Rede em crescimento","Groeiend netwerk","Rrjet në rritje","Rețea în creștere","Растущая сеть","Rosnąca sieć"],
    growingDesc: ["The Gear World network now has 13 specialist price-comparison sites.","Το δίκτυο Gear World έχει πλέον 13 εξειδικευμένες ιστοσελίδες σύγκρισης τιμών.","Das Gear World Netzwerk hat jetzt 13 spezialisierte Preisvergleichsseiten.","Le réseau Gear World compte désormais 13 sites spécialisés de comparaison de prix.","La rete Gear World conta ora 13 siti specializzati di confronto prezzi.","La red Gear World ya cuenta con 13 sitios especializados de comparación de precios.","A rede Gear World tem agora 13 sites especializados de comparação de preços.","Het Gear World-netwerk telt nu 13 gespecialiseerde prijsvergelijkingssites.","Rrjeti Gear World tani ka 13 faqe të specializuara krahasimi çmimesh.","Rețeaua Gear World are acum 13 site-uri specializate de comparare a prețurilor.","В сети Gear World теперь 13 специализированных сайтов сравнения цен.","Sieć Gear World ma teraz 13 wyspecjalizowanych porównywarek cen."],

    idea: ["THE IDEA","Η ΙΔΕΑ","DIE IDEE","L'IDÉE","L'IDEA","LA IDEA","A IDEIA","HET IDEE","IDEJA","IDEEA","ИДЕЯ","POMYSŁ"],
    aboutTitle: ["Independent product search and price comparison.","Ανεξάρτητη αναζήτηση προϊόντων και σύγκριση τιμών.","Unabhängige Produktsuche und Preisvergleich.","Recherche de produits et comparaison de prix indépendantes.","Ricerca prodotti e confronto prezzi indipendenti.","Búsqueda de productos y comparación de precios independientes.","Pesquisa de produtos e comparação de preços independentes.","Onafhankelijk producten zoeken en prijzen vergelijken.","Kërkim i pavarur produktesh dhe krahasim çmimesh.","Căutare independentă de produse și comparare a prețurilor.","Независимый поиск товаров и сравнение цен.","Niezależna wyszukiwarka produktów i porównywarka cen."],
    aboutDesc: ["Gear World Hub searches all our sites at once. Each one is a product search and price-comparison site for one topic: every product shows the retailer that sells it, and you buy on that retailer's website.","Το Gear World Hub ψάχνει σε όλες τις ιστοσελίδες μας μαζί. Καθεμία είναι ιστοσελίδα αναζήτησης προϊόντων και σύγκρισης τιμών για ένα θέμα: κάθε προϊόν δείχνει το κατάστημα που το πουλά, και αγοράζετε στην ιστοσελίδα αυτού του καταστήματος.","Gear World Hub durchsucht alle unsere Websites auf einmal. Jede davon ist eine Produktsuche mit Preisvergleich für ein Thema: Jedes Produkt zeigt den Händler, der es verkauft, und Sie kaufen auf der Website dieses Händlers.","Gear World Hub recherche sur tous nos sites à la fois. Chacun est un site de recherche de produits et de comparaison de prix sur un thème : chaque produit indique le marchand qui le vend, et vous achetez sur le site de ce marchand.","Gear World Hub cerca in tutti i nostri siti insieme. Ognuno è un sito di ricerca prodotti e confronto prezzi su un tema: ogni prodotto mostra il negozio che lo vende, e acquisti sul sito di quel negozio.","Gear World Hub busca en todos nuestros sitios a la vez. Cada uno es un sitio de búsqueda de productos y comparación de precios sobre un tema: cada producto muestra la tienda que lo vende, y compras en la web de esa tienda.","O Gear World Hub pesquisa em todos os nossos sites ao mesmo tempo. Cada um é um site de pesquisa de produtos e comparação de preços sobre um tema: cada produto mostra a loja que o vende, e compra no site dessa loja.","Gear World Hub zoekt op al onze websites tegelijk. Elk daarvan is een site om producten te zoeken en prijzen te vergelijken voor één onderwerp: bij elk product staat de winkel die het verkoopt, en u koopt op de website van die winkel.","Gear World Hub kërkon në të gjitha faqet tona njëherësh. Secila është një faqe kërkimi produktesh dhe krahasimi çmimesh për një temë: çdo produkt tregon dyqanin që e shet, dhe ju blini në faqen e atij dyqani.","Gear World Hub caută pe toate site-urile noastre deodată. Fiecare este un site de căutare de produse și comparare a prețurilor pe o temă: fiecare produs arată magazinul care îl vinde, iar cumpărați pe site-ul acelui magazin.","Gear World Hub ищет сразу на всех наших сайтах. Каждый из них — это сайт поиска товаров и сравнения цен по одной теме: у каждого товара указан магазин, который его продаёт, а покупка происходит на сайте этого магазина.","Gear World Hub przeszukuje naraz wszystkie nasze strony. Każda z nich to wyszukiwarka produktów z porównaniem cen dla jednego tematu: przy każdym produkcie widać sprzedawcę, który go oferuje, a zakupu dokonujesz na stronie tego sprzedawcy."],

    footerRights: ["Gear World · Run by Evangelos Kalogerakis, United Kingdom · We don't sell products: we link to retailers and may earn a commission.","Gear World · Διαχείριση: Evangelos Kalogerakis, Ηνωμένο Βασίλειο · Δεν πουλάμε προϊόντα: σας οδηγούμε στα καταστήματα και μπορεί να κερδίσουμε προμήθεια.","Gear World · Betrieben von Evangelos Kalogerakis, Vereinigtes Königreich · Wir verkaufen keine Produkte: Wir verlinken auf Händler und erhalten möglicherweise eine Provision.","Gear World · Géré par Evangelos Kalogerakis, Royaume-Uni · Nous ne vendons pas de produits : nous renvoyons vers des marchands et pouvons percevoir une commission.","Gear World · Gestito da Evangelos Kalogerakis, Regno Unito · Non vendiamo prodotti: rimandiamo ai negozi e possiamo ricevere una commissione.","Gear World · Gestionado por Evangelos Kalogerakis, Reino Unido · No vendemos productos: enlazamos con tiendas y podemos ganar una comisión.","Gear World · Gerido por Evangelos Kalogerakis, Reino Unido · Não vendemos produtos: ligamos a lojas e podemos receber uma comissão.","Gear World · Gerund door Evangelos Kalogerakis, Verenigd Koninkrijk · We verkopen geen producten: we linken naar winkels en kunnen een commissie verdienen.","Gear World · Drejtohet nga Evangelos Kalogerakis, Mbretëria e Bashkuar · Nuk shesim produkte: ju dërgojmë te dyqanet dhe mund të fitojmë një komision.","Gear World · Administrat de Evangelos Kalogerakis, Regatul Unit · Nu vindem produse: trimitem către magazine și putem primi un comision.","Gear World · Управляет Evangelos Kalogerakis, Великобритания · Мы не продаём товары: мы даём ссылки на магазины и можем получать комиссию.","Gear World · Prowadzi Evangelos Kalogerakis, Wielka Brytania · Nie sprzedajemy produktów: kierujemy do sprzedawców i możemy otrzymać prowizję."],

    checkPrice: ["Check price","Δείτε τιμή","Preis prüfen","Voir le prix","Controlla il prezzo","Ver precio","Ver preço","Bekijk prijs","Shiko çmimin","Vezi prețul","Узнать цену","Sprawdź cenę"],
    min2: ["Please enter at least 2 characters.","Εισαγάγετε τουλάχιστον 2 χαρακτήρες.","Bitte geben Sie mindestens 2 Zeichen ein.","Veuillez saisir au moins 2 caractères.","Inserisci almeno 2 caratteri.","Introduce al menos 2 caracteres.","Introduza pelo menos 2 caracteres.","Voer minimaal 2 tekens in.","Vendosni të paktën 2 karaktere.","Introduceți cel puțin 2 caractere.","Введите не менее 2 символов.","Wpisz co najmniej 2 znaki."],

    searchingAll: ["Searching all our sites for \"{query}\"...","Αναζήτηση σε όλες τις ιστοσελίδες μας για \"{query}\"...","Alle unsere Websites werden nach \"{query}\" durchsucht...","Recherche de \"{query}\" sur tous nos sites...","Ricerca di \"{query}\" in tutti i nostri siti...","Buscando \"{query}\" en todos nuestros sitios...","A pesquisar \"{query}\" em todos os nossos sites...","Al onze websites doorzoeken naar \"{query}\"...","Po kërkohet \"{query}\" në të gjitha faqet tona...","Se caută \"{query}\" pe toate site-urile noastre...","Поиск \"{query}\" на всех наших сайтах...","Przeszukujemy wszystkie nasze strony: \"{query}\"..."],

    searchingWorlds: ["Searching all our sites...","Αναζήτηση σε όλες τις ιστοσελίδες μας...","Alle unsere Websites werden durchsucht...","Recherche sur tous nos sites...","Ricerca in tutti i nostri siti...","Buscando en todos nuestros sitios...","A pesquisar em todos os nossos sites...","Al onze websites doorzoeken...","Po kërkohet në të gjitha faqet tona...","Se caută pe toate site-urile noastre...","Поиск на всех наших сайтах...","Przeszukujemy wszystkie nasze strony..."],

    searchFailed: ["Search failed","Η αναζήτηση απέτυχε","Suche fehlgeschlagen","Échec de la recherche","Ricerca non riuscita","La búsqueda ha fallado","A pesquisa falhou","Zoeken mislukt","Kërkimi dështoi","Căutarea a eșuat","Ошибка поиска","Wyszukiwanie nie powiodło się"],
    noProductsFor: ["No products found for \"{query}\".","Δεν βρέθηκαν προϊόντα για \"{query}\".","Keine Produkte für \"{query}\" gefunden.","Aucun produit trouvé pour \"{query}\".","Nessun prodotto trovato per \"{query}\".","No se encontraron productos para \"{query}\".","Não foram encontrados produtos para \"{query}\".","Geen producten gevonden voor \"{query}\".","Nuk u gjetën produkte për \"{query}\".","Nu s-au găsit produse pentru \"{query}\".","Товары по запросу \"{query}\" не найдены.","Nie znaleziono produktów dla \"{query}\"."],
    noProductsAcross: ["No products found on our sites.","Δεν βρέθηκαν προϊόντα στις ιστοσελίδες μας.","Keine Produkte auf unseren Websites gefunden.","Aucun produit trouvé sur nos sites.","Nessun prodotto trovato nei nostri siti.","No se encontraron productos en nuestros sitios.","Não foram encontrados produtos nos nossos sites.","Geen producten gevonden op onze websites.","Nuk u gjetën produkte në faqet tona.","Nu s-au găsit produse pe site-urile noastre.","На наших сайтах товары не найдены.","Nie znaleziono produktów na naszych stronach."],
    // GWH-DELIVERY-BADGES (lessons L153): the words of the sites' own dictionaries ("{0} delivers to", "Worldwide").
    deliversTo: ["{retailer} delivers to","Το {retailer} παραδίδει σε","{retailer} liefert nach","{retailer} livre vers","{retailer} spedisce in","{retailer} envía a","{retailer} envia para","{retailer} levert naar","{retailer} dërgon në","{retailer} livrează în","{retailer} доставляет в","{retailer} dostarcza do"],
    worldwide: ["Worldwide","Παγκοσμίως","Weltweit","Monde entier","Tutto il mondo","Todo el mundo","Todo o mundo","Wereldwijd","Mbarë botën","Toată lumea","По всему миру","Na cały świat"],
    productsFound: ["{count} products found across {worlds} active Gear World sites.","Βρέθηκαν {count} προϊόντα σε {worlds} ενεργές ιστοσελίδες του Gear World.","{count} Produkte auf {worlds} aktiven Gear World Sites gefunden.","{count} produits trouvés sur {worlds} sites Gear World actifs.","Trovati {count} prodotti su {worlds} siti Gear World attivi.","Se encontraron {count} productos en {worlds} sitios Gear World activos.","Foram encontrados {count} produtos em {worlds} sites Gear World ativos.","{count} producten gevonden op {worlds} actieve Gear World-sites.","U gjetën {count} produkte në {worlds} faqe aktive Gear World.","Au fost găsite {count} produse pe {worlds} site-uri Gear World active.","Найдено {count} товаров на {worlds} активных сайтах Gear World.","Znaleziono {count} produktów na {worlds} aktywnych stronach Gear World."]
  };

  Object.assign(S, {
    noImage: [
      "No image",
      "Χωρίς εικόνα",
      "Kein Bild",
      "Pas d'image",
      "Nessuna immagine",
      "Sin imagen",
      "Sem imagem",
      "Geen afbeelding",
      "Pa imazh",
      "Fără imagine",
      "Нет изображения",
      "Brak zdjęcia"
    ],

    viewProduct: [
      "View Product",
      "Δείτε το προϊόν",
      "Produkt ansehen",
      "Voir le produit",
      "Vedi prodotto",
      "Ver producto",
      "Ver produto",
      "Bekijk product",
      "Shiko produktin",
      "Vezi produsul",
      "Посмотреть товар",
      "Zobacz produkt"
    ],

    showingResults: [
      "Showing {count} results for “{query}”",
      "Εμφανίζονται {count} αποτελέσματα για «{query}»",
      "{count} Ergebnisse für „{query}“",
      "{count} résultats pour « {query} »",
      "{count} risultati per “{query}”",
      "Mostrando {count} resultados para «{query}»",
      "A mostrar {count} resultados para “{query}”",
      "{count} resultaten voor “{query}”",
      "Po shfaqen {count} rezultate për “{query}”",
      "Se afișează {count} rezultate pentru „{query}”",
      "Показано {count} результатов по запросу «{query}»",
      "{count} wyników dla „{query}”"
    ],

    // GWH-UNDERSTAND-V1 (Idea 9, lessons L180): the line above the results when a search typed as a sentence was read.
    understoodLabel: ["Searching for:","Ψάχνουμε:","Suche nach:","Recherche :","Ricerca:","Buscando:","A pesquisar:","Zoeken naar:","Po kërkojmë:","Căutăm:","Ищем:","Szukamy:"],
    priceUnder: ["under {price}","έως {price}","bis {price}","jusqu'à {price}","fino a {price}","hasta {price}","até {price}","tot {price}","deri në {price}","până la {price}","до {price}","poniżej {price}"],
    priceOver: ["over {price}","από {price}","ab {price}","à partir de {price}","da {price}","desde {price}","a partir de {price}","vanaf {price}","nga {price}","de la {price}","от {price}","powyżej {price}"],
    priceBetween: ["{min} – {max}","{min} – {max}","{min} – {max}","{min} – {max}","{min} – {max}","{min} – {max}","{min} – {max}","{min} – {max}","{min} – {max}","{min} – {max}","{min} – {max}","{min} – {max}"],
    forKids: ["for kids","για παιδιά","für Kinder","pour enfants","per bambini","para niños","para crianças","voor kinderen","për fëmijë","pentru copii","для детей","dla dzieci"],
    forWomen: ["for women","για γυναίκες","für Frauen","pour femmes","per donne","para mujeres","para mulheres","voor vrouwen","për gra","pentru femei","для женщин","dla kobiet"],
    forMen: ["for men","για άνδρες","für Männer","pour hommes","per uomini","para hombres","para homens","voor mannen","për burra","pentru bărbați","для мужчин","dla mężczyzn"],
    forPets: ["for pets","για κατοικίδια","für Haustiere","pour animaux","per animali","para mascotas","para animais de estimação","voor huisdieren","për kafshët shtëpiake","pentru animale de companie","для питомцев","dla zwierząt"],
    searchExactly: ["Search exactly for “{query}”","Αναζήτηση ακριβώς για «{query}»","Genau nach „{query}“ suchen","Rechercher exactement « {query} »","Cerca esattamente “{query}”","Buscar exactamente «{query}»","Pesquisar exatamente “{query}”","Precies zoeken op “{query}”","Kërko saktësisht “{query}”","Caută exact „{query}”","Искать точно «{query}»","Szukaj dokładnie „{query}”"],

    searchUnavailable: [
      "Product search is temporarily unavailable.",
      "Η αναζήτηση προϊόντων δεν είναι προσωρινά διαθέσιμη.",
      "Die Produktsuche ist vorübergehend nicht verfügbar.",
      "La recherche de produits est temporairement indisponible.",
      "La ricerca dei prodotti è temporaneamente non disponibile.",
      "La búsqueda de productos no está disponible temporalmente.",
      "A pesquisa de produtos está temporariamente indisponível.",
      "Productzoeken is tijdelijk niet beschikbaar.",
      "Kërkimi i produkteve nuk është përkohësisht i disponueshëm.",
      "Căutarea produselor este temporar indisponibilă.",
      "Поиск товаров временно недоступен.",
      "Wyszukiwanie produktów jest chwilowo niedostępne."
    ],

    loadError: [
      "We couldn't load product results. Please try again.",
      "Δεν ήταν δυνατή η φόρτωση των αποτελεσμάτων. Δοκιμάστε ξανά.",
      "Die Produktergebnisse konnten nicht geladen werden. Bitte versuchen Sie es erneut.",
      "Impossible de charger les résultats. Veuillez réessayer.",
      "Impossibile caricare i risultati. Riprova.",
      "No se pudieron cargar los resultados. Inténtelo de nuevo.",
      "Não foi possível carregar os resultados. Tente novamente.",
      "De resultaten konden niet worden geladen. Probeer opnieuw.",
      "Rezultatet nuk mund të ngarkoheshin. Provoni përsëri.",
      "Rezultatele nu au putut fi încărcate. Încercați din nou.",
      "Не удалось загрузить результаты. Попробуйте ещё раз.",
      "Nie udało się wczytać wyników. Spróbuj ponownie."
    ],

    resultsAria: [
      "Product search results",
      "Αποτελέσματα αναζήτησης προϊόντων",
      "Produktsuchergebnisse",
      "Résultats de recherche de produits",
      "Risultati della ricerca prodotti",
      "Resultados de búsqueda de productos",
      "Resultados da pesquisa de produtos",
      "Productzoekresultaten",
      "Rezultatet e kërkimit të produkteve",
      "Rezultatele căutării produselor",
      "Результаты поиска товаров",
      "Wyniki wyszukiwania produktów"
    ]
  });

  let currentLocale = null;
  try { currentLocale = localStorage.getItem("gwh-language"); } catch (_) { currentLocale = null; }

  // Lessons L175: without a language of their own, the visitor gets the language of their country, which the Worker
  // names on <html data-country-lang>; it is saved only when the visitor picks a language in the menu. Before L175 this
  // page saved "en-GB" on every visit, so a saved English counts as a choice only with the mark the menu sets.
  let chosenMark = false;
  try { chosenMark = localStorage.getItem("gwh-language-chosen") === "1"; } catch (_) { chosenMark = false; }
  let chosenLocale = LOCALES.includes(currentLocale) && (currentLocale !== "en-GB" || chosenMark);
  if (!chosenLocale) {
    const root = document.documentElement;
    const byCountry = root && root.getAttribute ? root.getAttribute("data-country-lang") : "";
    currentLocale = LOCALES.includes(byCountry) ? byCountry : "en-GB";
  }

  // L293: on gearworld.gr (<html data-gw-edition="gr">, from the Worker) the Greek texts name only «Gear World» and the
  // title is the Greek title of that page (the same as worker.js GR_TITLE).
  const GR_EDITION = (() => { try { return document.documentElement.getAttribute("data-gw-edition") === "gr"; } catch (_) { return false; } })();
  const GR_TITLE = "Gear World \u2013 \u03a3\u03cd\u03b3\u03ba\u03c1\u03b9\u03c3\u03b7 \u03c4\u03b9\u03bc\u03ce\u03bd \u03b3\u03b9\u03b1 \u03cc,\u03c4\u03b9 \u03c8\u03ac\u03c7\u03bd\u03b5\u03c4\u03b5";
  const GR_TEXTS = {
    heroEyebrow: "ΜΙΑ ΑΝΑΖΗΤΗΣΗ. ΟΛΕΣ ΟΙ ΙΣΤΟΣΕΛΙΔΕΣ ΜΑΣ.",
    centralHub: "Κεντρική αναζήτηση",
    whyEyebrow: "ΓΙΑΤΙ GEAR WORLD",
    whyTitle: "Μία αναζήτηση. Πολλές εξειδικευμένες ιστοσελίδες.",
    oneHub: "Ένα σημείο για όλα"
  };

  const localeIndex = () => {
    const i = LOCALES.indexOf(currentLocale);
    return i >= 0 ? i : 0;
  };

  function tr(key, vars = {}) {
    const list = S[key];
    let value = Array.isArray(list)
      ? (list[localeIndex()] ?? list[0] ?? key)
      : key;

    if (GR_EDITION && currentLocale === "el-GR") {
      if (Object.prototype.hasOwnProperty.call(GR_TEXTS, key)) value = GR_TEXTS[key];
      else value = String(value).replace(/Gear World Hub/g, "Gear World");
    }

    for (const [name, replacement] of Object.entries(vars)) {
      value = value.replaceAll(`{${name}}`, String(replacement));
    }

    return value;
  }

  function setText(selector, key) {
    const el = document.querySelector(selector);
    if (el) el.textContent = tr(key);
  }

  function applyLanguage(locale, save = true) {
    if (!LOCALES.includes(locale)) locale = "en-GB";

    currentLocale = locale;
    if (save) { try { localStorage.setItem("gwh-language", locale); } catch (_) { /* private mode */ } }

    document.documentElement.lang = locale;

    const select = document.getElementById("gwhLanguage");
    if (select) {
      select.value = locale;
      select.setAttribute("aria-label", tr("languageLabel"));
    }

    document.title = GR_EDITION && locale === "el-GR" ? GR_TITLE : "Gear World Hub \u2013 Compare Prices Across All Our Sites";

    const meta = document.querySelector('meta[name="description"]');
    if (meta) {
      meta.setAttribute(
        "content",
        tr("metaDesc")
      );
    }

    setText('.main-nav a[href="#worlds"]', "navWorlds");
    setText('.main-nav a[href="/about/"]', "navAbout");
    setText('.footer-legal a[href="/privacy/"]', "footPrivacy");
    setText('.footer-legal a[href="/cookies/"]', "footCookies");
    setText('.footer-legal a[href="/terms/"]', "footTerms");
    setText('.footer-legal a[href="/affiliate-disclosure/"]', "footDisclosure");
    setText('.footer-legal a[href="/contact/"]', "footContact");
    const footLegal = document.querySelector(".footer-legal");
    if (footLegal) footLegal.setAttribute("aria-label", tr("footLegal"));

    setText(".hero-copy > .eyebrow", "heroEyebrow");

    const heroTitle = document.querySelector(".hero-copy h1");
    if (heroTitle) {
      heroTitle.innerHTML =
        `${tr("heroTitle1")} <span>${tr("heroTitle2")}</span>`;
    }

    setText(".hero-copy > p", "heroDesc");

    const input = document.getElementById("hubSearchInput");
    if (input) {
      input.placeholder = tr("searchPlaceholder");
      input.setAttribute("aria-label", tr("searchPlaceholder"));
    }

    setText('#hubSearch button[type="submit"]', "searchButton");

    const quick = document.querySelector(".gwh-quick-worlds");
    if (quick) quick.setAttribute("aria-label", tr("exploreWorlds"));

    const worldMap = {
      CGW: ["construction", "constructionSub"],
      MGW: ["men", "menSub"],
      WGW: ["women", "womenSub"],
      KGW: ["kids", "kidsSub"],
      HGW: ["home", "homeSub"],
      GGW: ["garden", "gardenSub"]
    };

    document.querySelectorAll(".gwh-quick-world").forEach(card => {
      const code = card.querySelector(".gwh-quick-code")?.textContent.trim();
      const keys = worldMap[code];

      if (!keys) return;

      const strong = card.querySelector("strong");
      const small = card.querySelector("small");

      if (strong) strong.textContent = tr(keys[0]);
      if (small) small.textContent = tr(keys[1]);
    });

    setText(".hero-panel .panel-label", "network");

    const stats = document.querySelectorAll(".hero-panel .stat");

    if (stats[0]) {
      const span = stats[0].querySelector("span");
      if (span) span.textContent = tr("centralHub");
    }

    if (stats[1]) {
      const strong = stats[1].querySelector("strong");
      const span = stats[1].querySelector("span");
      if (strong) strong.textContent = tr("multiple");
      if (span) span.textContent = tr("specialistWorlds");
    }

    if (stats[2]) {
      const strong = stats[2].querySelector("strong");
      const span = stats[2].querySelector("span");
      if (strong) strong.textContent = tr("global");
      if (span) span.textContent = tr("comparisonLabel");
    }

    const interests = document.querySelector("#worlds");

    if (interests) {
      const heading = interests.querySelector(".section-heading");

      if (heading) {
        const eyebrow = heading.querySelector(".eyebrow");
        const h2 = heading.querySelector("h2");
        const p = heading.querySelector("p");

        if (eyebrow) eyebrow.textContent = tr("explore");
        if (h2) h2.textContent = tr("browseInterest");
        if (p) p.textContent = tr("interestDesc");
      }

      const keys = [
        "powerTools",
        "safetyBoots",
        "mensShoes",
        "mensWatches",
        "womensBags",
        "womensFashion"
      ];

      interests.querySelectorAll(".interest-card").forEach((card, index) => {
        const strong = card.querySelector("strong");
        if (strong && keys[index]) strong.textContent = tr(keys[index]);
      });
    }

    const why = document.querySelector(".why-hub-section");

    if (why) {
      const heading = why.querySelector(".section-heading");

      if (heading) {
        const eyebrow = heading.querySelector(".eyebrow");
        const h2 = heading.querySelector("h2");
        const p = heading.querySelector("p");

        if (eyebrow) eyebrow.textContent = tr("whyEyebrow");
        if (h2) h2.textContent = tr("whyTitle");
        if (p) p.textContent = tr("whyDesc");
      }

      const cards = why.querySelectorAll(".why-hub-card");

      if (cards[0]) {
        const h3 = cards[0].querySelector("h3");
        const p = cards[0].querySelector("p");
        if (h3) h3.textContent = tr("oneHub");
        if (p) p.textContent = tr("oneHubDesc");
      }

      if (cards[1]) {
        const h3 = cards[1].querySelector("h3");
        const p = cards[1].querySelector("p");
        if (h3) h3.textContent = tr("searchAcross");
        if (p) p.textContent = tr("searchAcrossDesc");
      }

      if (cards[2]) {
        const h3 = cards[2].querySelector("h3");
        const p = cards[2].querySelector("p");
        if (h3) h3.textContent = tr("growing");
        if (p) p.textContent = tr("growingDesc");
      }
    }

    const about = document.querySelector(".about-section");

    if (about) {
      const eyebrow = about.querySelector(".eyebrow");
      const h2 = about.querySelector("h2");
      const p = about.querySelector(".about-box > p");

      if (eyebrow) eyebrow.textContent = tr("idea");
      if (h2) h2.textContent = tr("aboutTitle");
      if (p) p.textContent = tr("aboutDesc");
    }

    const footerText = document.querySelector(".footer-inner > span");

    if (footerText) {
      const year = document.getElementById("year");
      const currentYear = year?.textContent || new Date().getFullYear();

      footerText.innerHTML =
        `&copy; <span id="year">${currentYear}</span> ${tr("footerRights")}`;
    }

    window.dispatchEvent(
      new CustomEvent("gwh-language-change", {
        detail: { locale }
      })
    );
  }

  window.GWH_t = tr;
  window.GWH_getLocale = () => currentLocale;

  // GWH-DELIVERY-BADGES (lessons L151, L153): "<retailer> delivers to: <countries>" under every product card of the
  // search, the gift finder and the photo search, from the site's own delivery countries (delivers_to of /api/search).
  // The retailer name stays untranslated (translate="no"); the country names come from the browser in the visitor's
  // language (Intl.DisplayNames), at most 3, then "+n". Nothing when the site did not say where the retailer delivers.
  const escHtml = s => String(s === null || s === undefined ? "" : s)
    .replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const EN_REGIONS = { GB: "United Kingdom", EU: "European Union", US: "United States" };
  function regionName(code) {
    try {
      const n = new Intl.DisplayNames([currentLocale, "en-GB"], { type: "region" }).of(code);
      if (n && n !== code) return n;
    } catch (_) { /* a browser without Intl.DisplayNames */ }
    return EN_REGIONS[code] || code;
  }
  function deliveryHtml(product) {
    const codes = Array.isArray(product && product.delivers_to)
      ? product.delivers_to.map(String).filter(c => /^(?:[A-Z]{2}|WORLD)$/.test(c))
      : [];
    const retailer = String((product && product.retailer) || "").trim();
    if (!codes.length || !retailer) return "";
    const world = codes.includes("WORLD");
    const names = world ? [tr("worldwide")] : codes.slice(0, 3).map(regionName);
    const more = world ? 0 : codes.length - 3;
    const label = escHtml(tr("deliversTo")).replace("{retailer}", `<span translate="no">${escHtml(retailer)}</span>`);
    return `<div class="gwh-search-ship" data-ship="${escHtml(world ? "WORLD" : codes.join(" "))}">${label}: ${names.map(escHtml).join(", ")}${more > 0 ? ` +${more}` : ""}</div>`;
  }
  window.GWH_deliveryHtml = deliveryHtml;
  window.GWH_applyLanguage = applyLanguage;

  const selector = document.getElementById("gwhLanguage");

  if (selector) {
    selector.addEventListener("change", event => {
      applyLanguage(event.target.value);
      chosenLocale = true;
      try { localStorage.setItem("gwh-language-chosen", "1"); } catch (_) { /* private mode */ }
    });
  }

  // L174/L175: hub-v2.js passes the language to the sites only when the visitor chose it.
  // L293: on gearworld.gr Greek counts as chosen, so the links to the Gear World sites open them in Greek (?lang=el-GR).
  window.GWH_languageChosen = () => chosenLocale || (GR_EDITION && currentLocale === "el-GR");
  applyLanguage(currentLocale, chosenLocale);
})();

/* GWH-COMPACT-V2-TRANSLATIONS-START */

(() => {
  "use strict";

  const V2 = {
    "en-GB": {
      choose: "WHAT ARE YOU LOOKING FOR?",
      searchAll: "SEARCH ALL OUR SITES",
      explore: "Explore →",

      titles: [
        "Tools & Workwear",
        "Men",
        "Women",
        "Kids & Teens",
        "Home",
        "Garden",
        "Technology",
        "Car",
        "Travel",
        "Sport",
        "Motorbike & Scooter",
        "Gaming",
        "Pets"
      ],

      descriptions: [
        "Tools, workwear and site equipment.",
        "Clothing, footwear and accessories.",
        "Fashion, footwear and accessories.",
        "Clothing, footwear and everyday essentials.",
        "Furniture, lighting and home accessories.",
        "Garden tools and outdoor essentials.",
        "Laptops, phones, audio and gaming tech.",
        "Garage tools, parts, car care and dash cams.",
        "Luggage, travel bags, accessories and camping gear.",
        "Fitness, running, cycling, team sports and nutrition.",
        "Helmets, riding gear, parts, scooters and e-motorbikes.",
        "Consoles, gaming PCs, monitors, headsets and chairs.",
        "Food, beds, leads, toys and cat trees for pets."
      ],

      howLabel: "HOW IT WORKS",
      howTitle:
        "Choose a site. Browse products. Buy directly from the retailer.",

      steps: [
        "Choose a site",
        "Browse products",
        "Buy from the retailer"
      ],

      disclosure:
        "Purchases are completed directly on the retailer's website. Gear World may earn a commission from qualifying affiliate purchases at no extra cost to you."
    },

    "el-GR": {
      choose: "ΤΙ ΨΑΧΝΕΤΕ;",
      searchAll: "ΑΝΑΖΗΤΗΣΗ ΣΕ ΟΛΕΣ ΤΙΣ ΙΣΤΟΣΕΛΙΔΕΣ ΜΑΣ",
      explore: "Εξερεύνηση →",

      titles: [
        "Εργαλεία & Ρούχα Εργασίας",
        "Άνδρες",
        "Γυναίκες",
        "Παιδιά & Έφηβοι",
        "Σπίτι",
        "Κήπος",
        "Τεχνολογία",
        "Αυτοκίνητο",
        "Ταξίδι",
        "Αθλητισμός",
        "Μηχανή & πατίνι",
        "Gaming",
        "Κατοικίδια"
      ],

      descriptions: [
        "Εργαλεία, ρούχα εργασίας και εξοπλισμός εργοταξίου.",
        "Ρούχα, παπούτσια και αξεσουάρ.",
        "Μόδα, παπούτσια και αξεσουάρ.",
        "Ρούχα, παπούτσια και καθημερινά είδη.",
        "Έπιπλα, φωτισμός και αξεσουάρ σπιτιού.",
        "Εργαλεία κήπου και είδη εξωτερικού χώρου.",
        "Φορητοί υπολογιστές, κινητά, ήχος και παιχνίδια.",
        "Εργαλεία συνεργείου, ανταλλακτικά, περιποίηση και κάμερες.",
        "Βαλίτσες, τσάντες ταξιδιού, αξεσουάρ και εξοπλισμός κάμπινγκ.",
        "Γυμναστική, τρέξιμο, ποδήλατο, ομαδικά αθλήματα και διατροφή.",
        "Κράνη, ρούχα αναβάτη, ανταλλακτικά, πατίνια και ηλεκτρικές μηχανές.",
        "Κονσόλες, υπολογιστές για παιχνίδια, οθόνες, ακουστικά και καρέκλες.",
        "Τροφές, κρεβάτια, λουριά, παιχνίδια και ονυχοδρόμια."
      ],

      howLabel: "ΠΩΣ ΛΕΙΤΟΥΡΓΕΙ",
      howTitle:
        "Διαλέξτε ιστοσελίδα. Περιηγηθείτε στα προϊόντα. Αγοράστε απευθείας από το κατάστημα.",

      steps: [
        "Διαλέξτε ιστοσελίδα",
        "Περιηγηθείτε στα προϊόντα",
        "Αγοράστε από το κατάστημα"
      ],

      disclosure:
        "Οι αγορές ολοκληρώνονται απευθείας στην ιστοσελίδα του καταστήματος. Το Gear World μπορεί να λαμβάνει προμήθεια από επιλέξιμες αγορές μέσω συνδέσμων συνεργασίας, χωρίς επιπλέον κόστος για εσάς."
    },

    "de-DE": {
      choose: "WAS SUCHEN SIE?",
      searchAll: "ALLE UNSERE WEBSITES DURCHSUCHEN",
      explore: "Entdecken →",

      titles: [
        "Werkzeug & Arbeitskleidung",
        "Herren",
        "Damen",
        "Kinder & Teens",
        "Wohnen",
        "Garten",
        "Technik",
        "Auto",
        "Reisen",
        "Sport",
        "Motorrad & Roller",
        "Gaming",
        "Haustiere"
      ],

      descriptions: [
        "Werkzeuge, Arbeitskleidung und Baustellenausrüstung.",
        "Kleidung, Schuhe und Accessoires.",
        "Mode, Schuhe und Accessoires.",
        "Kleidung, Schuhe und Alltagsartikel.",
        "Möbel, Beleuchtung und Wohnaccessoires.",
        "Gartenwerkzeuge und Outdoor-Zubehör.",
        "Laptops, Handys, Audio und Gaming.",
        "Werkstattwerkzeug, Teile, Autopflege und Dashcams.",
        "Koffer, Reisetaschen, Zubehör und Campingausrüstung.",
        "Fitness, Laufen, Radsport, Teamsport und Sporternährung.",
        "Helme, Motorradbekleidung, Teile, Roller und E-Motorräder.",
        "Konsolen, Gaming-PCs, Monitore, Headsets und Stühle.",
        "Futter, Betten, Leinen, Spielzeug und Kratzbäume."
      ],

      howLabel: "SO FUNKTIONIERT ES",
      howTitle:
        "Website wählen. Produkte entdecken. Direkt beim Händler kaufen.",

      steps: [
        "Website wählen",
        "Produkte entdecken",
        "Beim Händler kaufen"
      ],

      disclosure:
        "Der Kauf wird direkt auf der Website des Händlers abgeschlossen. Gear World kann für qualifizierte Käufe über Affiliate-Links eine Provision erhalten, ohne zusätzliche Kosten für Sie."
    },

    "fr-FR": {
      choose: "QUE CHERCHEZ-VOUS ?",
      searchAll: "RECHERCHER SUR TOUS NOS SITES",
      explore: "Découvrir →",

      titles: [
        "Outils & vêtements de travail",
        "Hommes",
        "Femmes",
        "Enfants & ados",
        "Maison",
        "Jardin",
        "Technologie",
        "Auto",
        "Voyage",
        "Sport",
        "Moto & trottinette",
        "Gaming",
        "Animaux"
      ],

      descriptions: [
        "Outils, vêtements de travail et équipement de chantier.",
        "Vêtements, chaussures et accessoires.",
        "Mode, chaussures et accessoires.",
        "Vêtements, chaussures et essentiels du quotidien.",
        "Meubles, éclairage et accessoires pour la maison.",
        "Outils de jardin et essentiels pour l'extérieur.",
        "Ordinateurs portables, téléphones, audio et gaming.",
        "Outils de garage, pièces, entretien et dashcams.",
        "Valises, sacs de voyage, accessoires et matériel de camping.",
        "Fitness, course à pied, vélo, sports collectifs et nutrition.",
        "Casques, équipement moto, pièces, trottinettes et motos électriques.",
        "Consoles, PC gaming, écrans, casques et chaises.",
        "Nourriture, couchages, laisses, jouets et arbres à chat."
      ],

      howLabel: "COMMENT ÇA MARCHE",
      howTitle:
        "Choisissez un site. Parcourez les produits. Achetez directement chez le marchand.",

      steps: [
        "Choisissez un site",
        "Parcourez les produits",
        "Achetez chez le marchand"
      ],

      disclosure:
        "Les achats sont finalisés directement sur le site du marchand. Gear World peut recevoir une commission sur les achats éligibles effectués via des liens affiliés, sans coût supplémentaire pour vous."
    },

    "it-IT": {
      choose: "COSA STAI CERCANDO?",
      searchAll: "CERCA IN TUTTI I NOSTRI SITI",
      explore: "Esplora →",

      titles: [
        "Utensili & abbigliamento da lavoro",
        "Uomo",
        "Donna",
        "Bambini & ragazzi",
        "Casa",
        "Giardino",
        "Tecnologia",
        "Auto",
        "Viaggio",
        "Sport",
        "Moto & monopattino",
        "Gaming",
        "Animali"
      ],

      descriptions: [
        "Utensili, abbigliamento da lavoro e attrezzature da cantiere.",
        "Abbigliamento, calzature e accessori.",
        "Moda, calzature e accessori.",
        "Abbigliamento, calzature ed essenziali quotidiani.",
        "Mobili, illuminazione e accessori per la casa.",
        "Attrezzi da giardino ed essenziali per l'esterno.",
        "Laptop, smartphone, audio e gaming.",
        "Attrezzi da officina, ricambi, cura auto e dash cam.",
        "Valigie, borse da viaggio, accessori e attrezzatura da campeggio.",
        "Fitness, corsa, ciclismo, sport di squadra e nutrizione.",
        "Caschi, abbigliamento moto, ricambi, monopattini e moto elettriche.",
        "Console, PC gaming, monitor, cuffie e sedie.",
        "Cibo, cucce, guinzagli, giochi e tiragraffi."
      ],

      howLabel: "COME FUNZIONA",
      howTitle:
        "Scegli un sito. Sfoglia i prodotti. Acquista direttamente dal rivenditore.",

      steps: [
        "Scegli un sito",
        "Sfoglia i prodotti",
        "Acquista dal rivenditore"
      ],

      disclosure:
        "Gli acquisti vengono completati direttamente sul sito del negozio. Gear World può ricevere una commissione dagli acquisti idonei effettuati tramite link affiliati, senza costi aggiuntivi per te."
    },

    "es-ES": {
      choose: "¿QUÉ ESTÁS BUSCANDO?",
      searchAll: "BUSCAR EN TODOS NUESTROS SITIOS",
      explore: "Explorar →",

      titles: [
        "Herramientas y ropa de trabajo",
        "Hombre",
        "Mujer",
        "Niños y adolescentes",
        "Hogar",
        "Jardín",
        "Tecnología",
        "Coche",
        "Viaje",
        "Deporte",
        "Moto y patinete",
        "Gaming",
        "Mascotas"
      ],

      descriptions: [
        "Herramientas, ropa de trabajo y equipo de obra.",
        "Ropa, calzado y accesorios.",
        "Moda, calzado y accesorios.",
        "Ropa, calzado y artículos esenciales.",
        "Muebles, iluminación y accesorios para el hogar.",
        "Herramientas de jardín y esenciales de exterior.",
        "Portátiles, móviles, audio y gaming.",
        "Herramientas de taller, recambios, cuidado y cámaras.",
        "Maletas, bolsas de viaje, accesorios y equipo de camping.",
        "Fitness, running, ciclismo, deportes de equipo y nutrición.",
        "Cascos, equipación de moto, recambios, patinetes y motos eléctricas.",
        "Consolas, PC gaming, monitores, auriculares y sillas.",
        "Comida, camas, correas, juguetes y rascadores."
      ],

      howLabel: "CÓMO FUNCIONA",
      howTitle:
        "Elige un sitio. Explora productos. Compra directamente en la tienda.",

      steps: [
        "Elige un sitio",
        "Explora productos",
        "Compra en la tienda"
      ],

      disclosure:
        "Las compras se completan directamente en la web de la tienda. Gear World puede recibir una comisión por compras válidas realizadas mediante enlaces de afiliado, sin coste adicional para ti."
    },

    "pt-PT": {
      choose: "O QUE PROCURA?",
      searchAll: "PESQUISAR EM TODOS OS NOSSOS SITES",
      explore: "Explorar →",

      titles: [
        "Ferramentas e roupa de trabalho",
        "Homem",
        "Mulher",
        "Crianças e adolescentes",
        "Casa",
        "Jardim",
        "Tecnologia",
        "Automóvel",
        "Viagem",
        "Desporto",
        "Mota e trotinete",
        "Gaming",
        "Animais"
      ],

      descriptions: [
        "Ferramentas, roupa de trabalho e equipamento de obra.",
        "Roupa, calçado e acessórios.",
        "Moda, calçado e acessórios.",
        "Roupa, calçado e essenciais do dia a dia.",
        "Mobiliário, iluminação e acessórios para casa.",
        "Ferramentas de jardim e essenciais para exterior.",
        "Portáteis, telemóveis, áudio e gaming.",
        "Ferramentas de oficina, peças, cuidado e câmaras.",
        "Malas, sacos de viagem, acessórios e equipamento de campismo.",
        "Fitness, corrida, ciclismo, desportos coletivos e nutrição.",
        "Capacetes, equipamento de mota, peças, trotinetes e motas elétricas.",
        "Consolas, PCs gaming, monitores, headsets e cadeiras.",
        "Comida, camas, trelas, brinquedos e arranhadores."
      ],

      howLabel: "COMO FUNCIONA",
      howTitle:
        "Escolha um site. Explore produtos. Compre diretamente na loja.",

      steps: [
        "Escolha um site",
        "Explore produtos",
        "Compre na loja"
      ],

      disclosure:
        "As compras são concluídas diretamente no site da loja. A Gear World pode receber uma comissão por compras elegíveis feitas através de links de afiliado, sem custo adicional para si."
    },

    "nl-NL": {
      choose: "WAAR BENT U NAAR OP ZOEK?",
      searchAll: "ZOEK OP AL ONZE WEBSITES",
      explore: "Bekijk →",

      titles: [
        "Gereedschap & werkkleding",
        "Heren",
        "Dames",
        "Kinderen & tieners",
        "Wonen",
        "Tuin",
        "Technologie",
        "Auto",
        "Reizen",
        "Sport",
        "Motor & step",
        "Gaming",
        "Huisdieren"
      ],

      descriptions: [
        "Gereedschap, werkkleding en bouwplaatsuitrusting.",
        "Kleding, schoenen en accessoires.",
        "Mode, schoenen en accessoires.",
        "Kleding, schoenen en dagelijkse benodigdheden.",
        "Meubels, verlichting en woonaccessoires.",
        "Tuingereedschap en outdoorbenodigdheden.",
        "Laptops, telefoons, audio en gaming.",
        "Garagegereedschap, onderdelen, autoverzorging en dashcams.",
        "Koffers, reistassen, accessoires en kampeeruitrusting.",
        "Fitness, hardlopen, fietsen, teamsporten en sportvoeding.",
        "Helmen, motorkleding, onderdelen, steps en elektrische motoren.",
        "Consoles, gaming-pc’s, monitoren, headsets en stoelen.",
        "Voer, manden, riemen, speelgoed en krabpalen."
      ],

      howLabel: "HOE HET WERKT",
      howTitle:
        "Kies een website. Bekijk producten. Koop rechtstreeks bij de winkel.",

      steps: [
        "Kies een website",
        "Bekijk producten",
        "Koop bij de winkel"
      ],

      disclosure:
        "Aankopen worden rechtstreeks op de website van de retailer afgerond. Gear World kan commissie ontvangen op in aanmerking komende aankopen via affiliatelinks, zonder extra kosten voor u."
    },

    "sq-AL": {
      choose: "ÇFARË KËRKONI?",
      searchAll: "KËRKONI NË TË GJITHA FAQET TONA",
      explore: "Shfleto →",

      titles: [
        "Vegla & veshje pune",
        "Burra",
        "Gra",
        "Fëmijë & adoleshentë",
        "Shtëpi",
        "Kopsht",
        "Teknologji",
        "Makina",
        "Udhëtim",
        "Sport",
        "Motor & patinë",
        "Gaming",
        "Kafshë shtëpiake"
      ],

      descriptions: [
        "Vegla, veshje pune dhe pajisje kantieri.",
        "Veshje, këpucë dhe aksesorë.",
        "Modë, këpucë dhe aksesorë.",
        "Veshje, këpucë dhe artikuj të përditshëm.",
        "Mobilje, ndriçim dhe aksesorë shtëpie.",
        "Vegla kopshti dhe pajisje për ambiente të jashtme.",
        "Laptopë, telefona, audio dhe gaming.",
        "Vegla garazhi, pjesë, kujdes makine dhe kamera.",
        "Valixhe, çanta udhëtimi, aksesorë dhe pajisje kampingu.",
        "Fitnes, vrapim, çiklizëm, sporte ekipore dhe ushqyerje sportive.",
        "Helmeta, veshje motoristi, pjesë, patina dhe motoçikleta elektrike.",
        "Konsola, PC gaming, monitorë, kufje dhe karrige.",
        "Ushqim, shtretër, rripa, lodra dhe gërvishtëse për mace."
      ],

      howLabel: "SI FUNKSIONON",
      howTitle:
        "Zgjidhni një faqe. Shfletoni produktet. Blini drejtpërdrejt te shitësi.",

      steps: [
        "Zgjidhni një faqe",
        "Shfletoni produktet",
        "Blini te shitësi"
      ],

      disclosure:
        "Blerjet përfundojnë drejtpërdrejt në faqen e dyqanit. Gear World mund të marrë komision nga blerjet e kualifikuara përmes lidhjeve affiliate, pa kosto shtesë për ju."
    },

    "ro-RO": {
      choose: "CE CĂUTAȚI?",
      searchAll: "CĂUTAȚI PE TOATE SITE-URILE NOASTRE",
      explore: "Explorează →",

      titles: [
        "Unelte & îmbrăcăminte de lucru",
        "Bărbați",
        "Femei",
        "Copii & adolescenți",
        "Casă",
        "Grădină",
        "Tehnologie",
        "Auto",
        "Călătorii",
        "Sport",
        "Moto & trotinetă",
        "Gaming",
        "Animale de companie"
      ],

      descriptions: [
        "Unelte, îmbrăcăminte de lucru și echipamente de șantier.",
        "Îmbrăcăminte, încălțăminte și accesorii.",
        "Modă, încălțăminte și accesorii.",
        "Îmbrăcăminte, încălțăminte și articole esențiale.",
        "Mobilier, iluminat și accesorii pentru casă.",
        "Unelte de grădină și articole pentru exterior.",
        "Laptopuri, telefoane, audio și gaming.",
        "Scule de garaj, piese, îngrijire auto și camere.",
        "Valize, genți de călătorie, accesorii și echipament de camping.",
        "Fitness, alergare, ciclism, sporturi de echipă și nutriție.",
        "Căști, echipament moto, piese, trotinete și motociclete electrice.",
        "Console, PC-uri de gaming, monitoare, căști și scaune.",
        "Hrană, culcușuri, lese, jucării și stâlpi de zgâriat."
      ],

      howLabel: "CUM FUNCȚIONEAZĂ",
      howTitle:
        "Alegeți un site. Explorați produsele. Cumpărați direct de la comerciant.",

      steps: [
        "Alegeți un site",
        "Explorați produsele",
        "Cumpărați de la comerciant"
      ],

      disclosure:
        "Achizițiile sunt finalizate direct pe site-ul magazinului. Gear World poate primi un comision pentru achizițiile eligibile realizate prin linkuri afiliate, fără costuri suplimentare pentru dvs."
    },

    "ru-RU": {
      choose: "ЧТО ВЫ ИЩЕТЕ?",
      searchAll: "ПОИСК ПО ВСЕМ НАШИМ САЙТАМ",
      explore: "Смотреть →",

      titles: [
        "Инструменты и спецодежда",
        "Для мужчин",
        "Для женщин",
        "Детям и подросткам",
        "Дом",
        "Сад",
        "Технологии",
        "Авто",
        "Путешествия",
        "Спорт",
        "Мото и самокаты",
        "Гейминг",
        "Питомцы"
      ],

      descriptions: [
        "Инструменты, рабочая одежда и оборудование для стройки.",
        "Одежда, обувь и аксессуары.",
        "Мода, обувь и аксессуары.",
        "Одежда, обувь и товары на каждый день.",
        "Мебель, освещение и аксессуары для дома.",
        "Садовые инструменты и товары для улицы.",
        "Ноутбуки, телефоны, аудио и игры.",
        "Гаражный инструмент, запчасти, уход и видеорегистраторы.",
        "Чемоданы, дорожные сумки, аксессуары и снаряжение для кемпинга.",
        "Фитнес, бег, велоспорт, командные виды спорта и спортивное питание.",
        "Шлемы, мотоэкипировка, запчасти, самокаты и электромотоциклы.",
        "Консоли, игровые ПК, мониторы, гарнитуры и кресла.",
        "Корм, лежанки, поводки, игрушки и когтеточки."
      ],

      howLabel: "КАК ЭТО РАБОТАЕТ",
      howTitle:
        "Выберите сайт. Просмотрите товары. Купите напрямую у продавца.",

      steps: [
        "Выберите сайт",
        "Просмотрите товары",
        "Купите у продавца"
      ],

      disclosure:
        "Покупка оформляется непосредственно на сайте продавца. Gear World может получать комиссию за соответствующие покупки по партнёрским ссылкам без дополнительных расходов для вас."
    },

    "pl-PL": {
      choose: "CZEGO SZUKASZ?",
      searchAll: "SZUKAJ NA WSZYSTKICH NASZYCH STRONACH",
      explore: "Odkryj →",

      titles: [
        "Narzędzia i odzież robocza",
        "Mężczyźni",
        "Kobiety",
        "Dzieci i nastolatki",
        "Dom",
        "Ogród",
        "Technologia",
        "Samochód",
        "Podróże",
        "Sport",
        "Motocykle i skutery",
        "Gry",
        "Zwierzęta"
      ],

      descriptions: [
        "Narzędzia, odzież robocza i wyposażenie budowy.",
        "Odzież, obuwie i akcesoria.",
        "Moda, obuwie i akcesoria.",
        "Odzież, obuwie i rzeczy na co dzień.",
        "Meble, oświetlenie i dodatki do domu.",
        "Narzędzia ogrodowe i wszystko na zewnątrz.",
        "Laptopy, telefony, audio i sprzęt do gier.",
        "Narzędzia do garażu, części, pielęgnacja auta i wideorejestratory.",
        "Walizki, torby podróżne, akcesoria i sprzęt kempingowy.",
        "Fitness, bieganie, rower, sporty drużynowe i odżywki.",
        "Kaski, odzież motocyklowa, części, skutery i e-motocykle.",
        "Konsole, komputery do gier, monitory, zestawy słuchawkowe i fotele.",
        "Karma, legowiska, smycze, zabawki i drapaki dla zwierząt."
      ],

      howLabel: "JAK TO DZIAŁA",
      howTitle:
        "Wybierz stronę. Przeglądaj produkty. Kupuj bezpośrednio u sprzedawcy.",

      steps: [
        "Wybierz stronę",
        "Przeglądaj produkty",
        "Kup u sprzedawcy"
      ],

      disclosure:
        "Zakupu dokonujesz bezpośrednio na stronie sprzedawcy. Gear World może otrzymać prowizję od kwalifikujących się zakupów z linków afiliacyjnych, bez dodatkowych kosztów dla ciebie."
    }
  };


  function getLocale() {
    const select = document.getElementById("gwhLanguage");

    if (
      select &&
      Object.prototype.hasOwnProperty.call(V2, select.value)
    ) {
      return select.value;
    }

    return "en-GB";
  }


  function applyCompactV2Translations() {
    const body = document.body;

    if (
      !body ||
      body.dataset.gwhCompactV2 !== "true"
    ) {
      return;
    }

    const data = V2[getLocale()] || V2["en-GB"];

    const choose =
      document.querySelector(".gwh-choose-world-label");

    if (choose) {
      choose.textContent = data.choose;
    }


    const cards =
      document.querySelectorAll(".gwh-image-world");

    cards.forEach((card, index) => {
      const title =
        card.querySelector(".gwh-image-world-title");

      const description =
        card.querySelector(".gwh-image-world-description");

      const cta =
        card.querySelector(".gwh-image-world-cta");

      if (title && data.titles[index]) {
        title.textContent = data.titles[index];
      }

      if (description && data.descriptions[index]) {
        description.textContent =
          data.descriptions[index];
      }

      if (cta) {
        cta.textContent = data.explore;
      }

      if (data.titles[index]) {
        card.setAttribute(
          "aria-label",
          data.titles[index]
        );
      }
    });


    const searchAll =
      document.querySelector(
        ".gwh-secondary-search-label"
      );

    if (searchAll) {
      searchAll.textContent = data.searchAll;
    }


    const howLabel =
      document.querySelector(
        ".gwh-compact-how .eyebrow"
      );

    if (howLabel) {
      howLabel.textContent = data.howLabel;
    }


    const howTitle =
      document.querySelector(
        ".gwh-compact-how-heading h2"
      );

    if (howTitle) {
      howTitle.textContent = data.howTitle;
    }


    const steps =
      document.querySelectorAll(
        ".gwh-compact-how-grid > div > span"
      );

    steps.forEach((step, index) => {
      if (data.steps[index]) {
        step.textContent = data.steps[index];
      }
    });


    const disclosure =
      document.querySelector(
        ".gwh-compact-disclosure"
      );

    if (disclosure) {
      disclosure.textContent =
        data.disclosure;
    }
  }


  window.addEventListener(
    "gwh-language-change",
    () => {
      setTimeout(
        applyCompactV2Translations,
        0
      );
    }
  );


  const selector =
    document.getElementById("gwhLanguage");

  if (selector) {
    selector.addEventListener(
      "change",
      () => {
        setTimeout(
          applyCompactV2Translations,
          0
        );
      }
    );
  }


  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      applyCompactV2Translations,
      { once: true }
    );
  }
  else {
    applyCompactV2Translations();
  }

})();

/* GWH-COMPACT-V2-TRANSLATIONS-END */
