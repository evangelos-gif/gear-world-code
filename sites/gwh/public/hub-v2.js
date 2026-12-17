/* Gear World Hub V2 ("Συνδυασμός", 27/10/2026): campaigns with arrows, photo button, gift finder, deals and the
   search dock of the phone. It only adds to the page: search, voice, camera, sign-up and consent keep their own
   scripts. Nothing moves, blinks or turns by itself: slides change only with the arrows (lessons L35: no red or
   green). Texts of the 12 languages are here; the older texts stay in translations.js. */
(() => {
  "use strict";

  const LOCALES = ["en-GB", "el-GR", "de-DE", "fr-FR", "it-IT", "es-ES", "pt-PT", "nl-NL", "sq-AL", "ro-RO", "ru-RU", "pl-PL"];

  // One line per text, in the order of LOCALES. {name} is filled in by the page.
  const T = {
    lead: ["Type it, say it or take a photo. We search all 13 Gear Worlds at once.", "Γράψτε το, πείτε το ή φωτογραφίστε το. Ψάχνουμε σε όλα τα 13 Gear Worlds μαζί.", "Tippen, sprechen oder fotografieren. Wir durchsuchen alle 13 Gear Worlds auf einmal.", "Tapez-le, dites-le ou prenez-le en photo. Nous cherchons dans les 13 Gear Worlds à la fois.", "Scrivilo, dillo o fotografalo. Cerchiamo in tutti i 13 Gear Worlds insieme.", "Escríbelo, dilo o hazle una foto. Buscamos en los 13 Gear Worlds a la vez.", "Escreva, diga ou tire uma foto. Pesquisamos nos 13 Gear Worlds ao mesmo tempo.", "Typ het, zeg het of maak een foto. We zoeken in alle 13 Gear Worlds tegelijk.", "Shkruaje, thuaje ose bëji një foto. Kërkojmë në të 13 Gear Worlds njëherësh.", "Scrieți, spuneți sau faceți o fotografie. Căutăm în toate cele 13 Gear Worlds deodată.", "Напишите, скажите или сфотографируйте. Мы ищем сразу во всех 13 Gear Worlds.", "Wpisz, powiedz albo zrób zdjęcie. Szukamy naraz we wszystkich 13 Gear Worlds."],
    photoBtn: ["Search with a photo", "Αναζήτηση με φωτογραφία", "Mit Foto suchen", "Rechercher par photo", "Cerca con una foto", "Buscar con una foto", "Pesquisar com uma foto", "Zoeken met een foto", "Kërko me foto", "Caută cu o fotografie", "Поиск по фото", "Szukaj zdjęciem"],
    dockPhoto: ["Photo", "Φωτογραφία", "Foto", "Photo", "Foto", "Foto", "Foto", "Foto", "Foto", "Foto", "Фото", "Zdjęcie"],
    popular: ["Popular:", "Δημοφιλή:", "Beliebt:", "Populaire :", "Più cercati:", "Populares:", "Populares:", "Populair:", "Të kërkuarat:", "Populare:", "Популярное:", "Popularne:"],
    navDeals: ["Codes & campaigns", "Κωδικοί & καμπάνιες", "Codes & Aktionen", "Codes et campagnes", "Codici e campagne", "Códigos y campañas", "Códigos e campanhas", "Codes & acties", "Kode e fushata", "Coduri și campanii", "Коды и акции", "Kody i kampanie"],
    navGifts: ["Gift finder", "Ιδέες δώρων", "Geschenkefinder", "Idées cadeaux", "Trova regali", "Buscador de regalos", "Encontrar presentes", "Cadeauzoeker", "Gjej dhuratë", "Găsește un cadou", "Подбор подарков", "Pomysły na prezent"],
    campaigns: ["Campaigns", "Καμπάνιες", "Aktionen", "Campagnes", "Campagne", "Campañas", "Campanhas", "Acties", "Fushata", "Campanii", "Акции", "Kampanie"],
    prev: ["Previous", "Προηγούμενο", "Zurück", "Précédent", "Precedente", "Anterior", "Anterior", "Vorige", "E mëparshmja", "Anterior", "Назад", "Poprzedni"],
    next: ["Next", "Επόμενο", "Weiter", "Suivant", "Successivo", "Siguiente", "Seguinte", "Volgende", "Tjetra", "Următor", "Далее", "Następny"],
    slideAria: ["Campaign {n} of {total}", "Καμπάνια {n} από {total}", "Aktion {n} von {total}", "Campagne {n} sur {total}", "Campagna {n} di {total}", "Campaña {n} de {total}", "Campanha {n} de {total}", "Actie {n} van {total}", "Fushata {n} nga {total}", "Campania {n} din {total}", "Акция {n} из {total}", "Kampania {n} z {total}"],
    bfEyebrow: ["27–30 NOVEMBER", "27–30 ΝΟΕΜΒΡΙΟΥ", "27.–30. NOVEMBER", "27–30 NOVEMBRE", "27–30 NOVEMBRE", "27–30 DE NOVIEMBRE", "27–30 DE NOVEMBRO", "27 T/M 30 NOVEMBER", "27–30 NËNTOR", "27–30 NOIEMBRIE", "27–30 НОЯБРЯ", "27–30 LISTOPADA"],
    bfTitle: ["Black Friday across 13 Gear Worlds", "Black Friday σε 13 Gear Worlds", "Black Friday in 13 Gear Worlds", "Black Friday dans 13 Gear Worlds", "Black Friday in 13 Gear Worlds", "Black Friday en 13 Gear Worlds", "Black Friday em 13 Gear Worlds", "Black Friday in 13 Gear Worlds", "Black Friday në 13 Gear Worlds", "Black Friday în 13 Gear Worlds", "Чёрная пятница в 13 Gear Worlds", "Black Friday w 13 Gear Worlds"],
    bfText: ["The retailers' offers in one place, each with its end date.", "Οι προσφορές των καταστημάτων σε ένα μέρος, η καθεμία με την ημερομηνία λήξης της.", "Die Angebote der Händler an einem Ort, jedes mit Enddatum.", "Les offres des marchands au même endroit, chacune avec sa date de fin.", "Le offerte dei negozi in un unico posto, ognuna con la sua data di fine.", "Las ofertas de las tiendas en un solo lugar, cada una con su fecha de fin.", "As ofertas das lojas num só lugar, cada uma com a sua data de fim.", "De aanbiedingen van de winkels op één plek, elk met een einddatum.", "Ofertat e dyqaneve në një vend, secila me datën e mbarimit.", "Ofertele magazinelor într-un singur loc, fiecare cu data de încheiere.", "Предложения магазинов в одном месте, у каждого указан срок.", "Oferty sprzedawców w jednym miejscu, każda z datą końcową."],
    bfCta: ["See codes and campaigns", "Δείτε κωδικούς και καμπάνιες", "Codes und Aktionen ansehen", "Voir les codes et campagnes", "Vedi codici e campagne", "Ver códigos y campañas", "Ver códigos e campanhas", "Bekijk codes en acties", "Shiko kodet dhe fushatat", "Vezi coduri și campanii", "Смотреть коды и акции", "Zobacz kody i kampanie"],
    soonEyebrow: ["BLACK FRIDAY · 27 NOVEMBER", "BLACK FRIDAY · 27 ΝΟΕΜΒΡΙΟΥ", "BLACK FRIDAY · 27. NOVEMBER", "BLACK FRIDAY · 27 NOVEMBRE", "BLACK FRIDAY · 27 NOVEMBRE", "BLACK FRIDAY · 27 DE NOVIEMBRE", "BLACK FRIDAY · 27 DE NOVEMBRO", "BLACK FRIDAY · VANAF 27 NOVEMBER", "BLACK FRIDAY · 27 NËNTOR", "BLACK FRIDAY · 27 NOIEMBRIE", "ЧЁРНАЯ ПЯТНИЦА · 27 НОЯБРЯ", "BLACK FRIDAY · 27 LISTOPADA"],
    soonTitle: ["Black Friday is coming", "Έρχεται η Black Friday", "Black Friday kommt bald", "Le Black Friday arrive", "Arriva il Black Friday", "Llega el Black Friday", "A Black Friday está a chegar", "Black Friday komt eraan", "Po vjen Black Friday", "Vine Black Friday", "Скоро Чёрная пятница", "Black Friday już wkrótce"],
    soonText: ["Sign up and hear about the offers first.", "Εγγραφείτε και μάθετε πρώτοι τις προσφορές.", "Melden Sie sich an und erfahren Sie die Angebote zuerst.", "Inscrivez-vous et découvrez les offres en premier.", "Iscriviti e scopri per primo le offerte.", "Suscríbete y entérate de las ofertas antes que nadie.", "Inscreva-se e conheça as ofertas primeiro.", "Schrijf u in en hoor als eerste over de aanbiedingen.", "Regjistrohu dhe mëso i pari për ofertat.", "Abonați-vă și aflați primii despre oferte.", "Подпишитесь и узнавайте о предложениях первыми.", "Zapisz się, a powiadomimy cię o ofertach od razu."],
    soonCta: ["Tell me first", "Θέλω να μάθω πρώτος", "Zuerst informieren", "Me prévenir", "Avvisami", "Avísame", "Avise-me", "Houd me op de hoogte", "Më njofto", "Anunță-mă", "Сообщить мне", "Powiadom mnie"],
    xmasEyebrow: ["CHRISTMAS", "ΧΡΙΣΤΟΥΓΕΝΝΑ", "WEIHNACHTEN", "NOËL", "NATALE", "NAVIDAD", "NATAL", "KERST", "KRISHTLINDJE", "CRĂCIUN", "РОЖДЕСТВО", "BOŻE NARODZENIE"],
    xmasTitle: ["Compare prices, for you or as a gift", "Συγκρίνετε τιμές, για εσάς ή για δώρο", "Preise vergleichen, für Sie oder als Geschenk", "Comparez les prix, pour vous ou en cadeau", "Confronta i prezzi, per te o da regalare", "Compara precios, para ti o para regalar", "Compare preços, para si ou para oferecer", "Vergelijk prijzen, voor jezelf of als cadeau", "Krahasoni çmimet, për ju ose si dhuratë", "Comparați prețurile, pentru tine sau cadou", "Сравнивайте цены, для себя или в подарок", "Porównaj ceny, dla siebie lub na prezent"],
    xmasText: ["Ideas by person and budget.", "Ιδέες ανά άτομο και budget.", "Ideen nach Person und Budget.", "Des idées par personne et par budget.", "Idee per persona e budget.", "Ideas por persona y presupuesto.", "Ideias por pessoa e orçamento.", "Ideeën per persoon en budget.", "Ide sipas personit dhe buxhetit.", "Idei după persoană și buget.", "Идеи по получателю и бюджету.", "Pomysły według osoby i budżetu."],
    xmasCta: ["Find a gift", "Βρείτε δώρο", "Geschenk finden", "Trouver un cadeau", "Trova un regalo", "Encontrar un regalo", "Encontrar um presente", "Vind een cadeau", "Gjej një dhuratë", "Găsește un cadou", "Найти подарок", "Znajdź prezent"],
    halloweenEyebrow: ["HALLOWEEN WEEK", "ΕΒΔΟΜΑΔΑ HALLOWEEN", "HALLOWEEN-WOCHE", "SEMAINE D'HALLOWEEN", "SETTIMANA DI HALLOWEEN", "SEMANA DE HALLOWEEN", "SEMANA DO HALLOWEEN", "HALLOWEENWEEK", "JAVA E HALLOWEEN", "SĂPTĂMÂNA DE HALLOWEEN", "НЕДЕЛЯ ХЭЛЛОУИНА", "TYDZIEŃ HALLOWEEN"],
    halloweenTitle: ["Halloween across 13 Gear Worlds", "Halloween σε 13 Gear Worlds", "Halloween in 13 Gear Worlds", "Halloween dans 13 Gear Worlds", "Halloween in 13 Gear Worlds", "Halloween en 13 Gear Worlds", "Halloween em 13 Gear Worlds", "Halloween in 13 Gear Worlds", "Halloween në 13 Gear Worlds", "Halloween în 13 Gear Worlds", "Хэллоуин в 13 Gear Worlds", "Halloween w 13 Gear Worlds"],
    halloweenText: ["Discount codes from retailers listed on Gear World, each with its end date.", "Κωδικοί έκπτωσης από καταστήματα που εμφανίζονται στο Gear World, ο καθένας με ημερομηνία λήξης.", "Rabattcodes von Händlern, die auf Gear World gelistet sind, jeder mit Enddatum.", "Des codes promo de marchands présents sur Gear World, chacun avec sa date de fin.", "Codici sconto da negozi presenti su Gear World, ognuno con la sua data di fine.", "Códigos de descuento de tiendas que aparecen en Gear World, cada uno con su fecha de fin.", "Códigos de desconto de lojas presentes na Gear World, cada um com a sua data de fim.", "Kortingscodes van winkels die op Gear World staan, elk met een einddatum.", "Kode zbritjeje nga dyqanet që shfaqen në Gear World, secili me datë mbarimi.", "Coduri de reducere de la magazine prezente pe Gear World, fiecare cu data de final.", "Промокоды магазинов, представленных на Gear World, у каждого своя дата окончания.", "Kody rabatowe od sprzedawców z Gear World, każdy z datą końcową."],
    salesEyebrow: ["26 DECEMBER – 15 JANUARY", "26 ΔΕΚΕΜΒΡΙΟΥ – 15 ΙΑΝΟΥΑΡΙΟΥ", "26. DEZEMBER – 15. JANUAR", "26 DÉCEMBRE – 15 JANVIER", "26 DICEMBRE – 15 GENNAIO", "26 DE DICIEMBRE – 15 DE ENERO", "26 DE DEZEMBRO – 15 DE JANEIRO", "26 DECEMBER T/M 15 JANUARI", "26 DHJETOR – 15 JANAR", "26 DECEMBRIE – 15 IANUARIE", "26 ДЕКАБРЯ – 15 ЯНВАРЯ", "26 GRUDNIA – 15 STYCZNIA"],
    salesTitle: ["After Christmas across 13 Gear Worlds", "Μετά τα Χριστούγεννα σε 13 Gear Worlds", "Nach Weihnachten in 13 Gear Worlds", "Après Noël dans 13 Gear Worlds", "Dopo Natale in 13 Gear Worlds", "Después de Navidad en 13 Gear Worlds", "Depois do Natal em 13 Gear Worlds", "Na Kerst in 13 Gear Worlds", "Pas Krishtlindjeve në 13 Gear Worlds", "După Crăciun în 13 Gear Worlds", "После Рождества в 13 Gear Worlds", "Po świętach w 13 Gear Worlds"],
    fitnessEyebrow: ["JANUARY", "ΙΑΝΟΥΑΡΙΟΣ", "JANUAR", "JANVIER", "GENNAIO", "ENERO", "JANEIRO", "JANUARI", "JANAR", "IANUARIE", "ЯНВАРЬ", "STYCZEŃ"],
    fitnessTitle: ["New year, new routine", "Νέα χρονιά, νέα ρουτίνα", "Neues Jahr, neue Routine", "Nouvelle année, nouvelle routine", "Anno nuovo, nuova routine", "Año nuevo, nueva rutina", "Ano novo, nova rotina", "Nieuw jaar, nieuwe routine", "Vit i ri, rutinë e re", "An nou, rutină nouă", "Новый год — новые привычки", "Nowy rok, nowe nawyki"],
    fitnessText: ["Fitness, running and home gym, from Sporty Gear World.", "Γυμναστική, τρέξιμο και γυμναστήριο στο σπίτι, από το Sporty Gear World.", "Fitness, Laufen und Heimtraining von Sporty Gear World.", "Fitness, course et salle de sport à la maison, avec Sporty Gear World.", "Fitness, corsa e palestra in casa, da Sporty Gear World.", "Fitness, running y gimnasio en casa, en Sporty Gear World.", "Fitness, corrida e ginásio em casa, na Sporty Gear World.", "Fitness, hardlopen en thuis trainen, bij Sporty Gear World.", "Fitnes, vrapim dhe palestër në shtëpi, nga Sporty Gear World.", "Fitness, alergare și sală acasă, de la Sporty Gear World.", "Фитнес, бег и домашний спортзал от Sporty Gear World.", "Fitness, bieganie i domowa siłownia ze Sporty Gear World."],
    fitnessCta: ["See sport gear", "Δείτε τα αθλητικά", "Sport entdecken", "Voir le sport", "Vedi lo sport", "Ver deporte", "Ver desporto", "Bekijk sport", "Shiko sportin", "Vezi sport", "Смотреть спорт", "Zobacz sprzęt sportowy"],
    valEyebrow: ["VALENTINE'S DAY · 14 FEBRUARY", "ΑΓΙΟΣ ΒΑΛΕΝΤΙΝΟΣ · 14 ΦΕΒΡΟΥΑΡΙΟΥ", "VALENTINSTAG · 14. FEBRUAR", "SAINT-VALENTIN · 14 FÉVRIER", "SAN VALENTINO · 14 FEBBRAIO", "SAN VALENTÍN · 14 DE FEBRERO", "DIA DOS NAMORADOS · 14 DE FEVEREIRO", "VALENTIJNSDAG · 14 FEBRUARI", "SHËN VALENTINI · 14 SHKURT", "ZIUA ÎNDRĂGOSTIȚILOR · 14 FEBRUARIE", "ДЕНЬ СВЯТОГО ВАЛЕНТИНА · 14 ФЕВРАЛЯ", "WALENTYNKI · 14 LUTEGO"],
    valTitle: ["Gifts for him and for her", "Δώρα για εκείνον και για εκείνη", "Geschenke für ihn und für sie", "Des cadeaux pour lui et pour elle", "Regali per lui e per lei", "Regalos para él y para ella", "Presentes para ele e para ela", "Cadeaus voor hem en voor haar", "Dhurata për të dashurin dhe të dashurën", "Cadouri pentru el și pentru ea", "Подарки для него и для неё", "Prezenty dla niego i dla niej"],
    newYearEyebrow: ["NEW YEAR", "ΠΡΩΤΟΧΡΟΝΙΑ", "NEUJAHR", "NOUVEL AN", "CAPODANNO", "AÑO NUEVO", "ANO NOVO", "NIEUWJAAR", "VITI I RI", "ANUL NOU", "НОВЫЙ ГОД", "NOWY ROK"],
    newYearTitle: ["Counting down to New Year {year}", "Αντίστροφη μέτρηση για την Πρωτοχρονιά {year}", "Countdown bis Neujahr {year}", "Compte à rebours jusqu'au Nouvel An {year}", "Conto alla rovescia per il Capodanno {year}", "Cuenta atrás para el Año Nuevo {year}", "Contagem decrescente para o Ano Novo {year}", "Aftellen naar Nieuwjaar {year}", "Numërimi mbrapsht për Vitin e Ri {year}", "Numărătoarea inversă până la Anul Nou {year}", "Обратный отсчёт до Нового {year} года", "Odliczanie do Nowego Roku {year}"],
    newYearCount: ["{d} d {h} h {m} min to go", "Απομένουν {d} ημ. {h} ώρ. {m} λεπ.", "Noch {d} T. {h} Std. {m} Min.", "Encore {d} j {h} h {m} min", "Mancano {d} g {h} h {m} min", "Faltan {d} d {h} h {m} min", "Faltam {d} d {h} h {m} min", "Nog {d} d {h} u {m} min", "Edhe {d} d {h} o {m} min", "Mai sunt {d} z {h} h {m} min", "Осталось {d} д {h} ч {m} мин", "Jeszcze {d} d {h} godz. {m} min"],
    newYearCountHours: ["{h} h {m} min to go", "Απομένουν {h} ώρ. {m} λεπ.", "Noch {h} Std. {m} Min.", "Encore {h} h {m} min", "Mancano {h} h {m} min", "Faltan {h} h {m} min", "Faltam {h} h {m} min", "Nog {h} u {m} min", "Edhe {h} o {m} min", "Mai sunt {h} h {m} min", "Осталось {h} ч {m} мин", "Jeszcze {h} godz. {m} min"],
    newYearHappy: ["Happy New Year {year}!", "Καλή χρονιά! Καλό {year}!", "Frohes neues Jahr {year}!", "Bonne année {year} !", "Buon anno {year}!", "¡Feliz Año Nuevo {year}!", "Feliz Ano Novo {year}!", "Gelukkig nieuwjaar {year}!", "Gëzuar Vitin e Ri {year}!", "La mulți ani {year}!", "С Новым {year} годом!", "Szczęśliwego Nowego Roku {year}!"],
    allEyebrow: ["13 GEAR WORLDS · ONE SEARCH", "13 GEAR WORLDS · ΜΙΑ ΑΝΑΖΗΤΗΣΗ", "13 GEAR WORLDS · EINE SUCHE", "13 GEAR WORLDS · UNE RECHERCHE", "13 GEAR WORLDS · UNA RICERCA", "13 GEAR WORLDS · UNA BÚSQUEDA", "13 GEAR WORLDS · UMA PESQUISA", "13 GEAR WORLDS · ÉÉN ZOEKOPDRACHT", "13 GEAR WORLDS · NJË KËRKIM", "13 GEAR WORLDS · O SINGURĂ CĂUTARE", "13 GEAR WORLDS · ОДИН ПОИСК", "13 GEAR WORLDS · JEDNO WYSZUKIWANIE"],
    allTitle: ["13 price-comparison sites, one search", "13 sites σύγκρισης τιμών, μία αναζήτηση", "13 Preisvergleichsseiten, eine Suche", "13 sites de comparaison de prix, une seule recherche", "13 siti di confronto prezzi, una sola ricerca", "13 comparadores de precios, una sola búsqueda", "13 sites de comparação de preços, uma só pesquisa", "13 prijsvergelijkers, één zoekopdracht", "13 faqe krahasimi çmimesh, një kërkim", "13 site-uri de comparare a prețurilor, o singură căutare", "13 сайтов сравнения цен, один поиск", "13 porównywarek cen, jedno wyszukiwanie"],
    allText: ["Choose a world or search them all at once.", "Διαλέξτε κόσμο ή ψάξτε σε όλους μαζί.", "Wählen Sie eine Welt oder durchsuchen Sie alle auf einmal.", "Choisissez un monde ou cherchez dans tous à la fois.", "Scegli un mondo o cerca in tutti insieme.", "Elige un mundo o busca en todos a la vez.", "Escolha um mundo ou pesquise em todos ao mesmo tempo.", "Kies een wereld of zoek in alle tegelijk.", "Zgjidh një botë ose kërko në të gjitha njëherësh.", "Alegeți o lume sau căutați în toate deodată.", "Выберите мир или ищите сразу во всех.", "Wybierz świat albo przeszukaj wszystkie naraz."],
    allCta: ["Choose a world", "Διαλέξτε κόσμο", "Welt wählen", "Choisir un monde", "Scegli un mondo", "Elegir un mundo", "Escolher um mundo", "Kies een wereld", "Zgjidh një botë", "Alege o lume", "Выбрать мир", "Wybierz świat"],
    worldsSub: ["13 specialist worlds, one network", "13 εξειδικευμένοι κόσμοι, ένα δίκτυο", "13 Fachwelten, ein Netzwerk", "13 mondes spécialisés, un seul réseau", "13 mondi specializzati, una sola rete", "13 mundos especializados, una sola red", "13 mundos especializados, uma só rede", "13 gespecialiseerde werelden, één netwerk", "13 botë të specializuara, një rrjet", "13 lumi de specialitate, o singură rețea", "13 специализированных миров, одна сеть", "13 wyspecjalizowanych światów, jedna sieć"],
    giftDesc: ["Who is it for, and how much do you want to spend? We search the right Gear Worlds.", "Για ποιον είναι και πόσα θέλετε να δώσετε; Ψάχνουμε στα σωστά Gear Worlds.", "Für wen ist es und wie viel möchten Sie ausgeben? Wir suchen in den passenden Gear Worlds.", "Pour qui, et quel budget ? Nous cherchons dans les bons Gear Worlds.", "Per chi è e quanto vuoi spendere? Cerchiamo nei Gear Worlds giusti.", "¿Para quién es y cuánto quieres gastar? Buscamos en los Gear Worlds adecuados.", "Para quem é e quanto quer gastar? Pesquisamos nos Gear Worlds certos.", "Voor wie is het en hoeveel wilt u uitgeven? Wij zoeken in de juiste Gear Worlds.", "Për kë është dhe sa dëshiron të shpenzosh? Kërkojmë në Gear Worlds e duhura.", "Pentru cine este și cât doriți să cheltuiți? Căutăm în Gear Worlds potrivite.", "Для кого подарок и сколько вы готовы потратить? Мы ищем в нужных Gear Worlds.", "Dla kogo i ile chcesz wydać? Przeszukamy właściwe Gear Worlds."],
    giftWho: ["For whom?", "Για ποιον;", "Für wen?", "Pour qui ?", "Per chi?", "¿Para quién?", "Para quem?", "Voor wie?", "Për kë?", "Pentru cine?", "Для кого?", "Dla kogo?"],
    giftBudget: ["Up to how much?", "Μέχρι πόσο;", "Bis wie viel?", "Jusqu'à combien ?", "Fino a quanto?", "¿Hasta cuánto?", "Até quanto?", "Tot hoeveel?", "Deri në sa?", "Până la cât?", "До какой суммы?", "Do jakiej kwoty?"],
    giftAny: ["Any price", "Οποιαδήποτε τιμή", "Jeder Preis", "Tous les prix", "Qualsiasi prezzo", "Cualquier precio", "Qualquer preço", "Elke prijs", "Çdo çmim", "Orice preț", "Любая цена", "Dowolna cena"],
    giftUpTo: ["Up to {price}", "Έως {price}", "Bis {price}", "Jusqu'à {price}", "Fino a {price}", "Hasta {price}", "Até {price}", "Tot {price}", "Deri në {price}", "Până la {price}", "До {price}", "Do {price}"],
    giftIdeas: ["Ideas:", "Ιδέες:", "Ideen:", "Idées :", "Idee:", "Ideas para regalar:", "Ideias:", "Ideeën:", "Ide:", "Idei:", "Идеи:", "Pomysły:"],
    giftGo: ["Show me ideas", "Δείξτε μου ιδέες", "Ideen zeigen", "Voir des idées", "Mostrami idee", "Muéstrame ideas", "Mostrar ideias", "Toon ideeën", "Më trego ide", "Arată-mi idei", "Показать идеи", "Pokaż pomysły"],
    giftSearching: ["Looking for ideas...", "Ψάχνουμε ιδέες...", "Wir suchen Ideen...", "Recherche d'idées...", "Cerchiamo idee...", "Buscando ideas...", "A procurar ideias...", "Ideeën zoeken...", "Po kërkojmë ide...", "Căutăm idei...", "Ищем идеи...", "Szukamy pomysłów..."],
    giftNone: ["Nothing found within this budget. Try another idea or a higher price.", "Δεν βρέθηκε κάτι σε αυτό το budget. Δοκιμάστε άλλη ιδέα ή μεγαλύτερη τιμή.", "In diesem Budget nichts gefunden. Probieren Sie eine andere Idee oder einen höheren Preis.", "Rien trouvé dans ce budget. Essayez une autre idée ou un prix plus élevé.", "Niente in questo budget. Prova un'altra idea o un prezzo più alto.", "No hay nada con este presupuesto. Prueba otra idea o un precio más alto.", "Nada encontrado neste orçamento. Experimente outra ideia ou um preço mais alto.", "Niets gevonden binnen dit budget. Probeer een ander idee of een hogere prijs.", "Nuk u gjet asgjë me këtë buxhet. Provo një ide tjetër ose një çmim më të lartë.", "Nu am găsit nimic în acest buget. Încercați altă idee sau un preț mai mare.", "В этом бюджете ничего не найдено. Попробуйте другую идею или цену повыше.", "Nic nie znaleziono w tym budżecie. Wybierz inny pomysł albo wyższą kwotę."],
    giftError: ["The gift finder is not available right now. Please try again in a moment.", "Η αναζήτηση δώρων δεν είναι διαθέσιμη τώρα. Δοκιμάστε ξανά σε λίγο.", "Der Geschenkefinder ist gerade nicht verfügbar. Bitte versuchen Sie es gleich noch einmal.", "La recherche de cadeaux n'est pas disponible pour le moment. Réessayez dans un instant.", "La ricerca regali non è disponibile ora. Riprova tra poco.", "El buscador de regalos no está disponible ahora. Inténtalo de nuevo en un momento.", "A pesquisa de presentes não está disponível agora. Tente novamente daqui a pouco.", "De cadeauzoeker is nu niet beschikbaar. Probeer het zo opnieuw.", "Kërkimi i dhuratave nuk është i disponueshëm tani. Provo përsëri pas pak.", "Căutarea de cadouri nu este disponibilă acum. Încercați din nou în curând.", "Подбор подарков сейчас недоступен. Попробуйте ещё раз чуть позже.", "Wyszukiwarka prezentów jest teraz niedostępna. Spróbuj ponownie za chwilę."],
    giftFound: ["{count} ideas · {idea} · {budget}", "{count} ιδέες · {idea} · {budget}", "{count} Ideen · {idea} · {budget}", "{count} idées · {idea} · {budget}", "{count} idee · {idea} · {budget}", "{count} ideas para regalar · {idea} · {budget}", "{count} ideias · {idea} · {budget}", "{count} ideeën · {idea} · {budget}", "{count} ide · {idea} · {budget}", "{count} idei · {idea} · {budget}", "Идей: {count} · {idea} · {budget}", "{count} pomysłów · {idea} · {budget}"],
    // Gift guides (4/11/2026): links under the gift finder to /guides/<slug>/ (the guide pages are in English).
    guidesLead: ["Christmas gift guides:", "Οδηγοί δώρων για τα Χριστούγεννα:", "Weihnachtliche Geschenkideen:", "Guides cadeaux de Noël :", "Guide ai regali di Natale:", "Guías de regalos de Navidad:", "Guias de presentes de Natal:", "Kerstcadeaugidsen:", "Udhëzues dhuratash për Krishtlindje:", "Ghiduri de cadouri de Crăciun:", "Подборки подарков к Рождеству:", "Poradniki prezentowe na Boże Narodzenie:"],
    guideHim: ["For him", "Για εκείνον", "Für ihn", "Pour lui", "Per lui", "Para él", "Para ele", "Voor hem", "Për burra", "Pentru el", "Для него", "Dla niego"],
    guideHer: ["For her", "Για εκείνη", "Für sie", "Pour elle", "Per lei", "Para ella", "Para ela", "Voor haar", "Për gra", "Pentru ea", "Для неё", "Dla niej"],
    guideKids: ["For kids", "Για παιδιά", "Für Kinder", "Pour les enfants", "Per bambini", "Para niños", "Para crianças", "Voor kinderen", "Për fëmijë", "Pentru copii", "Для детей", "Dla dzieci"],
    guideDiy: ["For DIY lovers", "Για μάστορες", "Für Heimwerker", "Pour les bricoleurs", "Per chi ama il fai da te", "Para amantes del bricolaje", "Para amantes de bricolage", "Voor klussers", "Për mjeshtrit", "Pentru pasionații de bricolaj", "Для мастеров", "Dla majsterkowiczów"],
    guideTravel: ["For travellers", "Για ταξιδιώτες", "Für Reisende", "Pour les voyageurs", "Per chi viaggia", "Para viajeros", "Para viajantes", "Voor reizigers", "Për udhëtarët", "Pentru călători", "Для путешественников", "Dla podróżników"],
    // The Black Friday 2026 page of the Hub (owner, 18/11/2026, lessons L188): a quiet link, no countdown, no saving.
    bfLead: ["Black Friday, 27 Nov:", "Black Friday, 27 Νοε:", "Black Friday, 27. Nov.:", "Black Friday, 27 nov. :", "Black Friday, 27 nov:", "Black Friday, 27 nov.:", "Black Friday, 27 nov.:", "Black Friday, 27 nov.:", "Black Friday, 27 nën:", "Black Friday, 27 nov.:", "Чёрная пятница, 27 нояб.:", "Black Friday, 27 listopada:"],
    bfLink: ["dates and discount codes", "ημερομηνίες και εκπτωτικοί κωδικοί", "Termine und Rabattcodes", "dates et codes de réduction", "date e codici sconto", "fechas y códigos de descuento", "datas e códigos de desconto", "data en kortingscodes", "datat dhe kodet e zbritjes", "date și coduri de reducere", "даты и промокоды", "daty i kody rabatowe"],
    // "Will it arrive before Christmas?" (30/11/2026, lessons L254): the link under the gift finder, after Cyber Monday
    // in the place of the Black Friday one (the page /black-friday/ stays). The page itself is in English.
    xdLead: ["Christmas delivery:", "Παράδοση για τα Χριστούγεννα:", "Lieferung bis Weihnachten:", "Livraison pour Noël :", "Consegna per Natale:", "Entrega para Navidad:", "Entrega para o Natal:", "Levering voor Kerstmis:", "Dërgesa për Krishtlindje:", "Livrare de Crăciun:", "Доставка к Рождеству:", "Dostawa na święta:"],
    xdLink: ["last order dates by country", "τελευταίες ημερομηνίες παραγγελίας ανά χώρα", "letzte Bestelltermine nach Land", "dernières dates de commande par pays", "ultime date per ordinare, per paese", "últimas fechas de pedido por país", "últimas datas de encomenda por país", "laatste besteldata per land", "datat e fundit të porosisë sipas vendit", "ultimele date de comandă, pe țări", "последние даты заказа по странам", "ostatnie terminy zamówień według kraju"],
    // Stores (16/11/2026, lessons L166): the card after the 13 worlds, to /stores/ (the pages are in English).
    storesTitle: ["Stores", "Καταστήματα", "Händler", "Marchands", "Negozi", "Tiendas", "Lojas", "Winkels", "Dyqanet", "Magazine", "Магазины", "Sklepy"],
    storesDesc: ["Joybuy, Tooled Up, PCHUB.UK and more: codes, campaigns and where to find them.", "Joybuy, Tooled Up, PCHUB.UK και άλλα: κωδικοί, καμπάνιες και πού θα τα βρείτε.", "Joybuy, Tooled Up, PCHUB.UK und mehr: Codes, Kampagnen und wo Sie sie finden.", "Joybuy, Tooled Up, PCHUB.UK et d'autres : codes, campagnes et où les trouver.", "Joybuy, Tooled Up, PCHUB.UK e altri: codici, campagne e dove trovarli.", "Joybuy, Tooled Up, PCHUB.UK y más: códigos, campañas y dónde encontrarlos.", "Joybuy, Tooled Up, PCHUB.UK e mais: códigos, campanhas e onde os encontrar.", "Joybuy, Tooled Up, PCHUB.UK en meer: codes, campagnes en waar je ze vindt.", "Joybuy, Tooled Up, PCHUB.UK dhe të tjera: kode, fushata dhe ku t'i gjeni.", "Joybuy, Tooled Up, PCHUB.UK și altele: coduri, campanii și unde le găsiți.", "Joybuy, Tooled Up, PCHUB.UK и другие: коды, кампании и где их найти.", "Joybuy, Tooled Up, PCHUB.UK i inni: kody, kampanie i gdzie je znaleźć."],
    storesCta: ["See all →", "Δείτε όλα →", "Alle ansehen →", "Tout voir →", "Vedi tutti →", "Ver todas →", "Ver todas →", "Alles bekijken →", "Shiko të gjitha →", "Vezi toate →", "Смотреть все →", "Zobacz wszystkie →"],
    // The Mega Stores bar above everything (owner, 18/11/2026, lessons L192): its line, and the sentence that gives screen
    // readers the store names once ({name}: the names, never translated). "Mega Stores" itself is a name (translate="no").
    // The Gear World app on Google Play (lessons L218): its line, the badge link (Google's own words in each language; Albanian shows the English badge, so its words) and the close button.
    appLine: ["Search every Gear World from your phone.", "Αναζητήστε σε κάθε Gear World από το κινητό σας.", "Durchsuchen Sie jede Gear World mit Ihrem Handy.", "Cherchez dans chaque Gear World depuis votre téléphone.", "Cerca in ogni Gear World dal tuo telefono.", "Busca en todos los Gear World desde tu móvil.", "Pesquise em todos os Gear World a partir do seu telemóvel.", "Zoek in elke Gear World vanaf je telefoon.", "Kërko në çdo Gear World nga telefoni yt.", "Căutați în fiecare Gear World de pe telefon.", "Ищите во всех Gear World прямо с телефона.", "Przeszukuj wszystkie Gear Worlds z telefonu."],
    appBadge: ["Get it on Google Play", "Αποκτήστε το στο Google Play", "Jetzt bei Google Play", "Disponible sur Google Play", "Disponibile su Google Play", "Disponible en Google Play", "Obter no Google Play", "Ontdek het op Google Play", "Get it on Google Play", "Descarcă de pe Google Play", "Скачать из Google Play", "Get it on Google Play"],
    // The App Store badge link (L332): the words of Apple's own badge in each language; Albanian shows the English badge.
    appStore: ["Download on the App Store", "Λήψη στο App Store", "Laden im App Store", "Télécharger dans l’App Store", "Scarica su App Store", "Consíguelo en el App Store", "Descarregar na App Store", "Download in de App Store", "Download on the App Store", "Descărcați de pe App Store", "Загрузите в App Store", "Pobierz w App Store"],
    appClose: ["Close", "Κλείσιμο", "Schließen", "Fermer", "Chiudi", "Cerrar", "Fechar", "Sluiten", "Mbyll", "Închide", "Закрыть", "Zamknij"],
    megaNames: ["Stores: {name}.", "Καταστήματα: {name}.", "Händler: {name}.", "Enseignes : {name}.", "Negozi: {name}.", "Tiendas: {name}.", "Lojas: {name}.", "Winkels: {name}.", "Dyqanet: {name}.", "Magazine: {name}.", "Магазины: {name}.", "Sklepy: {name}."],
    dealsTitle: ["Retailer codes and campaigns", "Κωδικοί και καμπάνιες καταστημάτων", "Codes und Aktionen der Händler", "Codes et campagnes des marchands", "Codici e campagne dei venditori", "Códigos y campañas de los vendedores", "Códigos e campanhas dos vendedores", "Codes en acties van verkopers", "Kode dhe fushata të shitësve", "Coduri și campanii ale comercianților", "Коды и акции продавцов", "Kody i kampanie sprzedawców"],
    dealsSub: ["From retailers listed on Gear World, each with its end date.", "Από καταστήματα που εμφανίζονται στο Gear World, η καθεμία με ημερομηνία λήξης.", "Von Händlern, die auf Gear World gelistet sind, jedes mit Enddatum.", "De marchands présents sur Gear World, chacune avec sa date de fin.", "Da negozi presenti su Gear World, ognuna con la sua data di fine.", "De tiendas que aparecen en Gear World, cada una con su fecha de fin.", "De lojas presentes na Gear World, cada uma com a sua data de fim.", "Van winkels die op Gear World staan, elk met een einddatum.", "Nga dyqane që shfaqen në Gear World, secila me datën e mbarimit.", "De la magazine prezente pe Gear World, fiecare cu data de încheiere.", "От магазинов, представленных на Gear World, у каждого указан срок.", "Od sprzedawców z Gear World, każda z datą końcową."],
    dealCode: ["{off} off when you spend {min} or more", "{off} έκπτωση σε αγορές από {min}", "{off} Rabatt ab {min} Einkaufswert", "{off} de réduction dès {min} d'achat", "{off} di sconto su una spesa di almeno {min}", "{off} de descuento en compras desde {min}", "{off} de desconto em compras a partir de {min}", "{off} korting vanaf {min} besteding", "{off} zbritje për blerje nga {min}", "{off} reducere la cumpărături de minimum {min}", "Скидка {off} при покупке от {min}", "Rabat {off} przy zakupach od {min}"],
    dealCodeNoMin: ["{off} off with a code", "{off} έκπτωση με κωδικό", "{off} Rabatt mit Code", "{off} de réduction avec un code", "{off} di sconto con un codice", "{off} de descuento con un código", "{off} de desconto com um código", "{off} korting met een code", "{off} zbritje me kod", "{off} reducere cu un cod", "Скидка {off} по коду", "Rabat {off} z kodem"],
    dealWithCode: ["With a code", "Με κωδικό", "Mit Code", "Avec un code", "Con un codice", "Con un código", "Com um código", "Met een code", "Me kod", "Cu un cod", "По коду", "Z kodem"],
    // L275 (4/12/2026): a store's own campaign, never the word "sale" in any language (L107).
    dealSale: ["Store campaign", "Καμπάνια καταστήματος", "Kampagne des Händlers", "Campagne du marchand", "Campagna del negozio", "Campaña de la tienda", "Campanha da loja", "Campagne van de winkel", "Fushatë e dyqanit", "Campania magazinului", "Кампания магазина", "Kampania sklepu"],
    dealUntil: ["until {date}", "έως {date}", "bis {date}", "jusqu'au {date}", "fino al {date}", "hasta el {date}", "até {date}", "t/m {date}", "deri më {date}", "până la {date}", "до {date}", "do {date}"],
    // The bar above the header for a visitor outside the UK (the Worker adds it, lessons L107).
    countryBar: ["We're adding retailers for your country. Most retailers below deliver to the UK only. Check delivery before you buy.", "Προσθέτουμε καταστήματα για τη χώρα σας. Τα περισσότερα καταστήματα πιο κάτω παραδίδουν μόνο στο Ηνωμένο Βασίλειο. Ελέγξτε την αποστολή πριν αγοράσετε.", "Wir nehmen gerade Händler für Ihr Land auf. Die meisten Händler unten liefern nur ins Vereinigte Königreich. Prüfen Sie die Lieferung vor dem Kauf.", "Nous ajoutons des marchands pour votre pays. La plupart des marchands ci-dessous ne livrent qu’au Royaume-Uni. Vérifiez la livraison avant d’acheter.", "Stiamo aggiungendo negozi per il tuo paese. La maggior parte dei negozi qui sotto spedisce solo nel Regno Unito. Controlla la consegna prima di acquistare.", "Estamos añadiendo tiendas para tu país. La mayoría de las tiendas de abajo solo envían al Reino Unido. Comprueba el envío antes de comprar.", "Estamos a adicionar lojas para o seu país. A maioria das lojas abaixo só envia para o Reino Unido. Confirme a entrega antes de comprar.", "We voegen winkels voor jouw land toe. De meeste winkels hieronder leveren alleen in het Verenigd Koninkrijk. Controleer de levering voordat je koopt.", "Po shtojmë dyqane për vendin tuaj. Shumica e dyqaneve më poshtë dërgojnë vetëm në Mbretërinë e Bashkuar. Kontrolloni dërgesën para se të blini.", "Adăugăm magazine pentru țara ta. Majoritatea magazinelor de mai jos livrează doar în Regatul Unit. Verifică livrarea înainte să cumperi.", "Мы добавляем магазины для вашей страны. Большинство магазинов ниже доставляют только в Великобританию. Проверьте доставку перед покупкой.", "Dodajemy sprzedawców dla twojego kraju. Większość sprzedawców poniżej dostarcza tylko do Wielkiej Brytanii. Sprawdź dostawę przed zakupem."],
    seasonAria: ["Seasonal banner", "Εποχικό μπάνερ", "Saison-Banner", "Bannière de saison", "Banner di stagione", "Banner de temporada", "Banner da época", "Seizoensbanner", "Baner sezonal", "Banner de sezon", "Сезонный баннер", "Baner sezonowy"],
    seasonHalloween: ["HALLOWEEN", "HALLOWEEN", "HALLOWEEN", "HALLOWEEN", "HALLOWEEN", "HALLOWEEN", "HALLOWEEN", "HALLOWEEN", "HALLOWEEN", "HALLOWEEN", "ХЭЛЛОУИН", "HALLOWEEN"],
    seasonBlackFriday: ["BLACK FRIDAY", "BLACK FRIDAY", "BLACK FRIDAY", "BLACK FRIDAY", "BLACK FRIDAY", "BLACK FRIDAY", "BLACK FRIDAY", "BLACK FRIDAY", "BLACK FRIDAY", "BLACK FRIDAY", "ЧЁРНАЯ ПЯТНИЦА", "BLACK FRIDAY"],
    countdown: ["Ends in {d} d {h} h {m} min", "Λήγει σε {d} ημ. {h} ώρ. {m} λεπ.", "Endet in {d} T. {h} Std. {m} Min.", "Se termine dans {d} j {h} h {m} min", "Termina tra {d} g {h} h {m} min", "Termina en {d} d {h} h {m} min", "Termina em {d} d {h} h {m} min", "Eindigt over {d} d {h} u {m} min", "Mbaron pas {d} d {h} o {m} min", "Se încheie în {d} z {h} h {m} min", "До конца {d} д {h} ч {m} мин", "Koniec za {d} d. {h} godz. {m} min"],
    countdownHours: ["Ends in {h} h {m} min", "Λήγει σε {h} ώρ. {m} λεπ.", "Endet in {h} Std. {m} Min.", "Se termine dans {h} h {m} min", "Termina tra {h} h {m} min", "Termina en {h} h {m} min", "Termina em {h} h {m} min", "Eindigt over {h} u {m} min", "Mbaron pas {h} o {m} min", "Se încheie în {h} h {m} min", "До конца {h} ч {m} мин", "Koniec za {h} godz. {m} min"],
    pause: ["Pause", "Παύση", "Pause", "Pause", "Pausa", "Pausa", "Pausa", "Pauze", "Ndalo", "Pauză", "Пауза", "Pauza"],
    play: ["Play", "Αναπαραγωγή", "Abspielen", "Lecture", "Riproduci", "Reproducir", "Reproduzir", "Afspelen", "Luaj", "Redă", "Воспроизвести", "Odtwórz"],
    dealCta: ["See the offer", "Δείτε την προσφορά", "Zum Angebot", "Voir l'offre", "Vedi l'offerta", "Ver la oferta", "Ver a oferta", "Bekijk de aanbieding", "Shiko ofertën", "Vezi oferta", "Смотреть предложение", "Zobacz ofertę"],
    dock: ["Search all Gear Worlds", "Αναζήτηση σε όλα τα Gear Worlds", "Alle Gear Worlds durchsuchen", "Chercher dans tous les Gear Worlds", "Cerca in tutti i Gear Worlds", "Buscar en todos los Gear Worlds", "Pesquisar em todos os Gear Worlds", "Zoek in alle Gear Worlds", "Kërko në të gjitha Gear Worlds", "Caută în toate Gear Worlds", "Искать во всех Gear Worlds", "Szukaj we wszystkich Gear Worlds"],

    // Gift finder: who the gift is for (they answer "For whom?").
    whoHim: ["Him", "Εκείνον", "Ihn", "Lui", "Lui", "Él", "Ele", "Hem", "Burra", "El", "Ему", "Dla niego"],
    whoHer: ["Her", "Εκείνη", "Sie", "Elle", "Lei", "Ella", "Ela", "Haar", "Gra", "Ea", "Ей", "Dla niej"],
    whoKids: ["Kids", "Παιδιά", "Kinder", "Enfants", "Bambini", "Niños", "Crianças", "Kinderen", "Fëmijë", "Copii", "Детям", "Dla dzieci"],
    whoHome: ["Home & garden", "Σπίτι & κήπο", "Haus & Garten", "Maison & jardin", "Casa e giardino", "Casa y jardín", "Casa e jardim", "Huis & tuin", "Shtëpi & kopsht", "Casă & grădină", "Для дома и сада", "Dom i ogród"],
    whoTech: ["Tech lover", "Λάτρη της τεχνολογίας", "Technikfan", "Fan de tech", "Amante della tecnologia", "Fan de la tecnología", "Fã de tecnologia", "Techliefhebber", "Fans i teknologjisë", "Pasionat de tehnologie", "Любителю техники", "Fan technologii"],
    whoTravel: ["Traveller", "Ταξιδιώτη", "Reisende", "Voyageur", "Viaggiatore", "Viajero", "Viajante", "Reiziger", "Udhëtar", "Călător", "Путешественнику", "Podróżnik"],
    whoSport: ["Sporty type", "Αθλητικό τύπο", "Sportler", "Sportif", "Sportivo", "Deportista", "Desportista", "Sporter", "Sportist", "Sportiv", "Спортсмену", "Sportowiec"],
    whoDiy: ["DIY & car fan", "Μάστορα & οδηγό", "Heimwerker & Autofans", "Bricoleur & auto", "Fai da te e auto", "Bricolaje y coche", "Bricolage e carro", "Klusser & autofan", "Mjeshtër & makina", "Bricolaj & mașină", "Мастеру и автолюбителю", "Majsterkowicz i fan aut"],

    // Gift ideas (the search itself is always in English: the sites' catalogues are in English).
    ideaWatch: ["Watch", "Ρολόι", "Uhr", "Montre", "Orologio", "Reloj", "Relógio", "Horloge", "Orë", "Ceas", "Часы", "Zegarek"],
    ideaAftershave: ["Aftershave", "Λοσιόν ξυρίσματος", "Rasierwasser", "Après-rasage", "Dopobarba", "Loción para después del afeitado", "Loção pós-barba", "Aftershavelotion", "Locion pas rroje", "Loțiune după ras", "Лосьон после бритья", "Woda po goleniu"],
    ideaHeadphones: ["Headphones", "Ακουστικά", "Kopfhörer", "Casque audio", "Cuffie", "Auriculares", "Auscultadores", "Koptelefoon", "Kufje", "Căști", "Наушники", "Słuchawki"],
    ideaHandbag: ["Handbag", "Τσάντα", "Handtasche", "Sac à main", "Borsa", "Bolso", "Mala de mão", "Handtas", "Çantë dore", "Geantă", "Сумка", "Torebka"],
    ideaPerfume: ["Perfume", "Άρωμα", "Parfüm", "Parfum", "Profumo", "Perfume", "Perfume", "Parfum", "Parfum", "Parfum", "Парфюм", "Perfumy"],
    ideaScarf: ["Scarf", "Κασκόλ", "Schal", "Écharpe", "Sciarpa", "Bufanda", "Cachecol", "Sjaal", "Shall", "Eșarfă", "Шарф", "Szalik"],
    ideaBackpack: ["Backpack", "Σακίδιο", "Rucksack", "Sac à dos", "Zaino", "Mochila", "Mochila", "Rugzak", "Çantë shpine", "Rucsac", "Рюкзак", "Plecak"],
    ideaTrainers: ["Trainers", "Αθλητικά παπούτσια", "Turnschuhe", "Chaussures de sport", "Scarpe da ginnastica", "Zapatillas", "Ténis", "Sneakers", "Atlete", "Adidași", "Кроссовки", "Sneakersy"],
    ideaPyjamas: ["Pyjamas", "Πιτζάμες", "Schlafanzug", "Pyjama", "Pigiama", "Pijama", "Pijama", "Pyjama", "Pizhame", "Pijama", "Пижама", "Piżama"],
    ideaLamp: ["Lamp", "Φωτιστικό", "Lampe", "Lampe", "Lampada", "Lámpara", "Candeeiro", "Lamp", "Llambë", "Lampă", "Лампа", "Lampa"],
    ideaCandle: ["Candle", "Κερί", "Kerze", "Bougie", "Candela", "Vela", "Vela", "Kaars", "Qiri", "Lumânare", "Свеча", "Świeca"],
    ideaPlanter: ["Planter", "Γλάστρα", "Pflanzkübel", "Jardinière", "Fioriera", "Macetero", "Floreira", "Plantenbak", "Vazo lulesh", "Jardinieră", "Кашпо", "Doniczka"],
    ideaCharger: ["Charger", "Φορτιστής", "Ladegerät", "Chargeur", "Caricabatterie", "Cargador", "Carregador", "Oplader", "Karikues", "Încărcător", "Зарядное устройство", "Ładowarka"],
    ideaSpeaker: ["Speaker", "Ηχείο", "Lautsprecher", "Enceinte", "Altoparlante", "Altavoz", "Coluna", "Luidspreker", "Altoparlant", "Boxă", "Колонка", "Głośnik"],
    ideaSuitcase: ["Suitcase", "Βαλίτσα", "Koffer", "Valise", "Valigia", "Maleta", "Mala de viagem", "Koffer", "Valixhe", "Valiză", "Чемодан", "Walizka"],
    ideaPackingCubes: ["Packing cubes", "Οργανωτές βαλίτσας", "Packwürfel", "Cubes de rangement", "Organizer da valigia", "Organizadores de maleta", "Organizadores de mala", "Bagage-organizers", "Organizues valixhe", "Organizatoare de bagaj", "Органайзеры для чемодана", "Organizery do walizki"],
    ideaYogaMat: ["Yoga mat", "Στρώμα γιόγκα", "Yogamatte", "Tapis de yoga", "Tappetino yoga", "Esterilla de yoga", "Tapete de ioga", "Yogamat", "Tapet joga", "Saltea de yoga", "Коврик для йоги", "Mata do jogi"],
    ideaWaterBottle: ["Water bottle", "Παγούρι", "Trinkflasche", "Gourde", "Borraccia", "Botella de agua", "Garrafa de água", "Waterfles", "Shishe uji", "Sticlă de apă", "Бутылка для воды", "Bidon"],
    ideaDumbbells: ["Dumbbells", "Αλτήρες", "Hanteln", "Haltères", "Manubri", "Mancuernas", "Halteres", "Halters", "Pesha dore", "Gantere", "Гантели", "Hantle"],
    ideaDrill: ["Drill", "Δράπανο", "Bohrmaschine", "Perceuse", "Trapano", "Taladro", "Berbequim", "Boormachine", "Trapan", "Bormașină", "Дрель", "Wiertarka"],
    ideaWorkGloves: ["Work gloves", "Γάντια εργασίας", "Arbeitshandschuhe", "Gants de travail", "Guanti da lavoro", "Guantes de trabajo", "Luvas de trabalho", "Werkhandschoenen", "Doreza pune", "Mănuși de lucru", "Рабочие перчатки", "Rękawice robocze"],
    ideaDashCam: ["Dash cam", "Κάμερα αυτοκινήτου", "Dashcam", "Caméra embarquée", "Dashcam", "Cámara para coche", "Câmara para carro", "Dashcam", "Kamerë makine", "Cameră auto", "Видеорегистратор", "Wideorejestrator"]
  };

  // Texts that are the same word as in English on purpose (a name, or the same word in that language).
  const SAME_AS_ENGLISH = {
    dockPhoto: ["fr-FR"], ideaPerfume: ["es-ES", "pt-PT"], ideaLamp: ["nl-NL"], pause: ["de-DE", "fr-FR"], appBadge: ["sq-AL", "pl-PL"], appStore: ["sq-AL"],
    seasonHalloween: ["el-GR", "de-DE", "fr-FR", "it-IT", "es-ES", "pt-PT", "nl-NL", "sq-AL", "ro-RO", "pl-PL"],
    seasonBlackFriday: ["el-GR", "de-DE", "fr-FR", "it-IT", "es-ES", "pt-PT", "nl-NL", "sq-AL", "ro-RO", "pl-PL"]
  };

  // Campaign slides: the seasons of the year only (no "new site" slides, the owner's wish of 27/10/2026). They promise
  // no offers that may not be there, and the Hub sells nothing (Google Ads review, lessons L101, L102). Each one shows
  // only between its first and last day (UK time). Nothing turns by itself.
  // Deals slides (href "#deals") speak of the retailers' codes only while hub-deals.json has one running today; without
  // one they show the e-mail sign-up text and button instead (campaignView, lessons L103). Add the next seasons here.
  // Seasons that may show at all (lessons L107): nothing seasonal switches on by its dates alone. Copied from
  // promos/promos.js SEASONS_ON by tools/gwh-deals.mjs (the tests check that both say the same); do not edit here.
  const SEASONS_ON = {"halloween":false,"black-friday":false,"christmas":true,"winter-sales":false,"new-year-fitness":false,"valentines-day":false,"new-year":true}; // gwh-deals.mjs
  // The season switch of each campaign slide ("Black Friday is coming" belongs to Black Friday).
  const CAMPAIGN_SEASON = { "black-friday-soon": "black-friday" };
  const seasonOn = id => SEASONS_ON[CAMPAIGN_SEASON[id] || id] === true;
  const CAMPAIGNS = [
    { id: "halloween", start: "2026-10-20", end: "2026-10-31", art: "halloween", eyebrow: "halloweenEyebrow", title: "halloweenTitle", text: "halloweenText", cta: "bfCta", href: "#deals" },
    { id: "black-friday", start: "2026-11-27", end: "2026-11-30", art: "black-friday", eyebrow: "bfEyebrow", title: "bfTitle", text: "bfText", cta: "bfCta", href: "#deals" },
    { id: "black-friday-soon", start: "2026-11-13", end: "2026-11-26", art: "black-friday-soon", eyebrow: "soonEyebrow", title: "soonTitle", text: "soonText", cta: "soonCta", href: "#newsletter" },
    { id: "christmas", start: "2026-11-01", end: "2026-12-24", art: "christmas", eyebrow: "xmasEyebrow", title: "xmasTitle", text: "allText", cta: "allCta", href: "#worlds" },
    { id: "winter-sales", start: "2026-12-26", end: "2027-01-15", art: "winter-sales", eyebrow: "salesEyebrow", title: "salesTitle", text: "bfText", cta: "bfCta", href: "#deals" },
    { id: "new-year-fitness", start: "2027-01-01", end: "2027-01-31", art: "new-year-fitness", eyebrow: "fitnessEyebrow", title: "fitnessTitle", text: "fitnessText", cta: "fitnessCta", href: "https://sportygearworld.com/" },
    { id: "valentines-day", start: "2027-02-01", end: "2027-02-14", art: "valentines-day", eyebrow: "valEyebrow", title: "valTitle", text: "xmasText", cta: "xmasCta", href: "#gifts" }
  ];
  const FALLBACK_CAMPAIGN = { id: "all-worlds", start: "", end: "", art: "", eyebrow: "allEyebrow", title: "allTitle", text: "allText", cta: "allCta", href: "#worlds" };

  // Gift finder: each idea searches only the Gear Worlds that sell it (fewer requests, better matches).
  const GIFTS = [
    { id: "him", label: "whoHim", ideas: [["ideaWatch", "watch", ["mgw"]], ["ideaAftershave", "aftershave", ["mgw"]], ["ideaHeadphones", "headphones", ["tgw"]]] },
    { id: "her", label: "whoHer", ideas: [["ideaHandbag", "handbag", ["wgw"]], ["ideaPerfume", "perfume", ["wgw"]], ["ideaScarf", "scarf", ["wgw"]]] },
    { id: "kids", label: "whoKids", ideas: [["ideaBackpack", "backpack", ["kgw"]], ["ideaTrainers", "trainers", ["kgw"]], ["ideaPyjamas", "pyjamas", ["kgw"]]] },
    { id: "home", label: "whoHome", ideas: [["ideaLamp", "lamp", ["hgw"]], ["ideaCandle", "candle", ["hgw"]], ["ideaPlanter", "planter", ["ggw", "hgw"]]] },
    { id: "tech", label: "whoTech", ideas: [["ideaHeadphones", "headphones", ["tgw"]], ["ideaCharger", "charger", ["tgw"]], ["ideaSpeaker", "bluetooth speaker", ["tgw"]]] },
    { id: "travel", label: "whoTravel", ideas: [["ideaSuitcase", "suitcase", ["vgw"]], ["ideaBackpack", "travel backpack", ["vgw"]], ["ideaPackingCubes", "packing cubes", ["vgw"]]] },
    { id: "sport", label: "whoSport", ideas: [["ideaYogaMat", "yoga mat", ["sgw"]], ["ideaWaterBottle", "water bottle", ["sgw"]], ["ideaDumbbells", "dumbbell", ["sgw"]]] },
    { id: "diy", label: "whoDiy", ideas: [["ideaDrill", "drill", ["cgw"]], ["ideaWorkGloves", "work gloves", ["cgw"]], ["ideaDashCam", "dash cam", ["agw"]]] }
  ];
  const BUDGETS = [25, 50, 100, 0]; // 0 = any price
  const POPULAR = [["ideaDrill", "cordless drill"], ["ideaBackpack", "backpack"], ["ideaHeadphones", "headphones"], ["ideaDashCam", "dash cam"]];
  const DEALS_SHOWN = 4;

  const locale = () => {
    const l = (window.GWH_getLocale && window.GWH_getLocale()) || "en-GB";
    return LOCALES.includes(l) ? l : "en-GB";
  };

  function tx(key, vars) {
    const list = T[key];
    let value = list ? (list[LOCALES.indexOf(locale())] || list[0]) : key;
    if (vars) for (const name of Object.keys(vars)) value = value.split(`{${name}}`).join(String(vars[name]));
    return value;
  }

  // Today's date in the UK (YYYY-MM-DD): campaigns and deals start and end on UK days, like the sites (lessons L32).
  function ukToday(now) {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now === undefined ? Date.now() : now));
  }

  const DAY = /^\d{4}-\d{2}-\d{2}$/;

  // On the test address only (*.workers.dev or this computer), ?gwh-date=2026-11-28 shows the slides of that day, so
  // the owner can see the Black Friday slide before 27/11. The live gearworldhub.com ignores it.
  function previewDay() {
    try {
      if (typeof location === "undefined" || !/(\.workers\.dev|^127\.0\.0\.1|^localhost)$/.test(location.hostname)) return "";
      const day = new URLSearchParams(location.search).get("gwh-date") || "";
      return DAY.test(day) ? day : "";
    } catch (_) {
      return "";
    }
  }

  function activeCampaigns(now) {
    const today = now === undefined && previewDay() ? previewDay() : ukToday(now);
    const list = CAMPAIGNS.filter(c => seasonOn(c.id) && DAY.test(c.start) && DAY.test(c.end) && c.start <= today && today <= c.end);
    return list.length ? list : [FALLBACK_CAMPAIGN];
  }

  // Deals from hub-deals.json (made from promos/promos.js by tools/gwh-deals.mjs): only those that run today, codes
  // first (smaller minimum spend first), then sales (as listed). A sale says "Store campaign" (L275) and its campaign, never a percentage
  // or a saving (Google Ads compliance, lessons L107). Every link is a retailer page of a site.
  // The campaign name of a deal ("Halloween") once that season is over: not shown, the code itself still runs to its
  // end date (owner, 1/11/2026: the Joybuy codes of the Halloween campaign run to 31/12).
  const SEASON_WORDS = { halloween: /halloween/i, "black-friday": /black ?friday|cyber ?monday/i, christmas: /christmas|xmas/i };
  function campaignLabel(d, now) {
    const name = String((d && d.campaign) || "");
    const today = ukToday(now);
    const year = Number(today.slice(0, 4));
    for (const s of seasonsOf(year)) if (SEASON_WORDS[s.id] && SEASON_WORDS[s.id].test(name) && today > s.end) return "";
    // In the visitor's language when the site's dictionary has it (campaignNames, made by tools/gwh-deals.mjs).
    const names = d && d.campaignNames && typeof d.campaignNames === "object" ? d.campaignNames : null;
    const own = names && typeof names[locale()] === "string" ? names[locale()].trim() : "";
    return own || name;
  }

  function activeDeals(deals, now) {
    const today = ukToday(now);
    return (Array.isArray(deals) ? deals : [])
      .filter(d => d && d.id && d.retailer && DAY.test(d.start || "") && DAY.test(d.end || "") && d.start <= today && today <= d.end)
      .filter(d => /^https:\/\/[a-z0-9.-]+\/discount-codes\/[a-z0-9-]+\/$/.test(String(d.link || "")))
      .filter(d => (d.kind === "code" ? Number(d.off) > 0 : d.kind === "sale" && !("upTo" in d) && Boolean(d.campaign)))
      .sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "code" ? -1 : 1) ||
        (a.kind === "code" ? (Number(a.minSpend) || 0) - (Number(b.minSpend) || 0) : 0));
  }

  // What a campaign slide says. A deals slide (Halloween, Black Friday, the winter slide) speaks of the retailers'
  // codes and sales only when the list has loaded and a code or sale runs today; otherwise, and while the list is
  // still loading, it shows the sign-up text and button, like the button of the seasonal video (lessons L103).
  function hasRealDeals(list, loaded, now) {
    return Boolean(loaded) && activeDeals(list, now).length > 0;
  }
  function campaignView(c, list, loaded, now) {
    if (!c || c.href !== "#deals" || hasRealDeals(list, loaded, now)) return { text: c && c.text, cta: c && c.cta, href: c && c.href };
    return { text: "soonText", cta: "soonCta", href: "#newsletter" };
  }

  // The currency of the gift finder's price chips (GR · Manager 11 Dec 2026: «δώρα σε £» on gearworld.gr, L305): euros
  // on gearworld.gr and for a visitor whose country (the Worker's <html data-country-lang>) pays in euros, else pounds.
  // The search compares the number with the product's own price, so the chip says the visitor's currency.
  const EURO_COUNTRIES = ["AT", "BE", "CY", "DE", "EE", "ES", "FI", "FR", "GR", "HR", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PT", "SI", "SK"];
  function giftCurrency(root) {
    const el = root || (typeof document !== "undefined" ? document.documentElement : null);
    if (!el || !el.getAttribute) return "GBP";
    if (el.getAttribute("data-gw-edition") === "gr") return "EUR";
    const region = String(el.getAttribute("data-country-lang") || "").split("-")[1] || "";
    return EURO_COUNTRIES.includes(region.toUpperCase()) ? "EUR" : "GBP";
  }

  function giftSearchUrl(idea, budget) {
    // photos=1 (L303): only products whose photos load.
    const params = new URLSearchParams({ q: idea[1], worlds: idea[2].join(","), photos: "1" });
    if (budget > 0) params.set("max_price", String(budget));
    return `/api/search?${params.toString()}`;
  }

  // ---------- campaign pictures: drawn here (SVG), one idea per season, no photos of our sites. Things drop in ONCE
  // when the slide opens (about 2 seconds) and then stay still; nothing loops, and with "reduce motion" nothing moves.
  // Colours without red/green (L35): orange, amber, purple, blue, pink, white.
  const svgOpen = (id, top, bottom) => `<svg class="gwh2-art" viewBox="0 0 700 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs><rect width="700" height="260" fill="url(#${id})"/>`;
  // a thing that drops in from above, once (cls: gwh2-drop = with a small bounce, gwh2-fall = softly, with fade-in)
  const once = (cls, delay, x, y, inner, scale) => `<g class="${cls} gwh2-d${delay}"><g transform="translate(${x} ${y})${scale ? ` scale(${scale})` : ""}">${inner}</g></g>`;
  const stars = (list, color) => list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color || "#ffffff"}" opacity=".75"/>`).join("");
  const spider = (len) => `<line x1="0" y1="${-len}" x2="0" y2="-8" stroke="#d9d2f5" stroke-width="1.5"/><g stroke="#e9e4ff" stroke-width="2.4" fill="none" stroke-linecap="round"><path d="M-4 -2 q-12 -12 -22 -6"/><path d="M-5 1 q-14 -3 -24 4"/><path d="M-5 4 q-12 5 -19 15"/><path d="M-3 6 q-8 9 -11 19"/><path d="M4 -2 q12 -12 22 -6"/><path d="M5 1 q14 -3 24 4"/><path d="M5 4 q12 5 19 15"/><path d="M3 6 q8 9 11 19"/></g><circle cy="-6" r="6" fill="#e9e4ff"/><ellipse cy="5" rx="9" ry="10" fill="#e9e4ff"/><circle cx="-2.5" cy="-7" r="1.6" fill="#3a1d5c"/><circle cx="2.5" cy="-7" r="1.6" fill="#3a1d5c"/>`;
  const ghost = `<path d="M-28 34 V-4 a28 28 0 0 1 56 0 V34 l-9 -9 l-9.5 9 l-9.5 -9 l-9.5 9 l-9.5 -9 Z" fill="#f4f1ff"/><ellipse cx="-10" cy="-2" rx="4.5" ry="6.5" fill="#2a1650"/><ellipse cx="10" cy="-2" rx="4.5" ry="6.5" fill="#2a1650"/><ellipse cy="14" rx="5" ry="6" fill="#2a1650"/>`;
  const pumpkin = `<rect x="-3.5" y="-36" width="7" height="12" rx="2.5" fill="#7a5230"/><ellipse rx="36" ry="27" fill="#ff8a1f"/><ellipse cx="-15" rx="15" ry="26" fill="#f27a10"/><ellipse cx="15" rx="15" ry="26" fill="#f27a10"/><ellipse rx="10" ry="27" fill="#ff9a3a"/><path d="M-17 -6 h10 l-5 -9 Z M7 -6 h10 l-5 -9 Z" fill="#ffd36b"/><path d="M-18 6 q18 16 36 0 q-18 7 -36 0 Z" fill="#ffd36b"/>`;
  const bat = `<path d="M0 0 q-6 -8 -16 -6 q4 3 3 7 q-6 -2 -11 2 q8 1 10 6 q8 -4 14 -2 q6 -2 14 2 q2 -5 10 -6 q-5 -4 -11 -2 q-1 -4 3 -7 q-10 -2 -16 6 Z" fill="#120a24"/>`;
  const tag = (fill, text) => `<path d="M0 0 h64 l20 21 l-20 21 h-64 a8 8 0 0 1 -8 -8 v-26 a8 8 0 0 1 8 -8 Z" fill="${fill}"/><circle cx="66" cy="21" r="4.5" fill="#0b1626"/><text x="28" y="31" text-anchor="middle" font-family="Arial, sans-serif" font-size="28" font-weight="900" fill="#06111f">${text}</text>`;
  const bag = (fill, handle) => `<path d="M-14 -40 q0 -18 14 -18 q14 0 14 18" fill="none" stroke="${handle}" stroke-width="5" stroke-linecap="round"/><path d="M-34 -42 h68 l6 62 h-80 Z" fill="${fill}"/><rect x="-40" y="14" width="80" height="6" fill="#000" opacity=".12"/>`;
  const heart = (fill) => `<path d="M0 10 C0 -4 -18 -6 -18 7 C-18 19 0 27 0 34 C0 27 18 19 18 7 C18 -6 0 -4 0 10 Z" fill="${fill}"/>`;
  const snow = (r) => `<g stroke="#ffffff" stroke-width="${r / 3}" stroke-linecap="round"><path d="M0 ${-r} V${r} M${-r} 0 H${r} M${-r * .7} ${-r * .7} L${r * .7} ${r * .7} M${-r * .7} ${r * .7} L${r * .7} ${-r * .7}"/></g>`;
  const giftBox = (box, ribbon) => `<rect x="-30" y="-24" width="60" height="48" rx="4" fill="${box}"/><rect x="-34" y="-34" width="68" height="14" rx="3" fill="${box}"/><rect x="-5" y="-34" width="10" height="58" fill="${ribbon}"/><path d="M0 -34 q-20 -18 -22 -4 q2 6 22 4 q20 2 22 -4 q-2 -14 -22 4" fill="${ribbon}"/>`;

  const ART = {
    halloween: svgOpen("gwh2ArtHw", "#140a2e", "#3d1e60") +
      stars([[60, 30, 1.6], [150, 60, 1.2], [230, 24, 1.8], [300, 70, 1.1], [610, 150, 1.3], [660, 40, 1.6], [420, 30, 1.2]]) +
      `<circle cx="520" cy="80" r="70" fill="#ffe08a" opacity=".12"/><circle cx="520" cy="80" r="44" fill="#ffe7a3"/><circle cx="506" cy="70" r="7" fill="#f2d58a"/><circle cx="534" cy="94" r="5" fill="#f2d58a"/>` +
      `<g transform="translate(470 60)">${bat}</g><g transform="translate(585 112) scale(.75)">${bat}</g>` +
      `<path d="M0 226 Q120 204 240 222 T480 220 T700 226 V260 H0 Z" fill="#0e0720"/>` +
      once("gwh2-fall", 2, 255, 128, ghost) + once("gwh2-fall", 4, 405, 150, ghost, ".75") +
      once("gwh2-drop", 1, 110, 74, spider(240)) + once("gwh2-drop", 3, 330, 52, spider(240), ".85") + once("gwh2-drop", 5, 625, 104, spider(260), ".9") +
      `<g transform="translate(175 214)">${pumpkin}</g><g transform="translate(555 220) scale(.72)">${pumpkin}</g><g transform="translate(250 228) scale(.5)">${pumpkin}</g></svg>`,
    "black-friday": svgOpen("gwh2ArtBf", "#05070c", "#161c2a") +
      `<polygon points="0,190 700,70 700,118 0,238" fill="#ffb400" opacity=".12"/>` +
      stars([[80, 40, 1.5], [200, 30, 1.2], [520, 36, 1.4], [640, 58, 1.2]], "#ffb400") +
      once("gwh2-fall", 1, 96, 40, tag("#ffb400", "%")) + once("gwh2-fall", 3, 520, 26, tag("#f5f7fb", "%"), ".85") + once("gwh2-fall", 5, 600, 120, tag("#6cb6ff", "%"), ".7") +
      once("gwh2-drop", 2, 270, 226, bag("#ffb400", "#ffd36b")) + once("gwh2-drop", 4, 360, 230, bag("#6cb6ff", "#cfe3ff"), ".9") + once("gwh2-drop", 6, 440, 232, bag("#f5f7fb", "#c9d3e3"), ".78") + `</svg>`,
    "black-friday-soon": svgOpen("gwh2ArtSoon", "#0b1430", "#1d2a58") +
      stars([[60, 50, 1.4], [640, 40, 1.6], [580, 210, 1.2], [110, 210, 1.2]], "#ffb400") +
      once("gwh2-drop", 1, 250, 40, `<rect x="0" y="0" width="130" height="150" rx="14" fill="#f5f7fb"/><rect x="0" y="0" width="130" height="40" rx="14" fill="#ffb400"/><rect x="0" y="26" width="130" height="14" fill="#ffb400"/><circle cx="34" cy="0" r="6" fill="#0b1626"/><circle cx="96" cy="0" r="6" fill="#0b1626"/><text x="65" y="122" text-anchor="middle" font-family="Arial, sans-serif" font-size="76" font-weight="900" fill="#0b1626">27</text>`) +
      once("gwh2-drop", 3, 420, 78, `<rect x="0" y="0" width="150" height="100" rx="10" fill="#6cb6ff"/><path d="M6 8 L75 58 L144 8" fill="none" stroke="#0b1430" stroke-width="6" stroke-linejoin="round"/>`) +
      once("gwh2-fall", 5, 120, 120, tag("#ffb400", "%"), ".8") + `</svg>`,
    christmas: svgOpen("gwh2ArtXmas", "#0c1a3a", "#1f4078") +
      stars([[70, 30, 1.4], [190, 50, 1.1], [560, 26, 1.5], [650, 70, 1.2]]) +
      `<path d="M0 222 Q175 200 350 214 T700 210 V260 H0 Z" fill="#e8f0ff"/>` +
      `<g transform="translate(350 40)"><path d="M0 0 L60 70 H34 L80 124 H50 L96 178 H-96 L-50 124 H-80 L-34 70 H-60 Z" fill="#cfe3ff"/><rect x="-12" y="178" width="24" height="18" fill="#7a5230"/><polygon points="0,-22 6,-6 22,-6 9,4 14,20 0,10 -14,20 -9,4 -22,-6 -6,-6" fill="#ffd36b"/><circle cx="-20" cy="96" r="7" fill="#ffb400"/><circle cx="26" cy="138" r="7" fill="#6cb6ff"/><circle cx="-42" cy="152" r="7" fill="#ffb400"/><circle cx="14" cy="64" r="6" fill="#6cb6ff"/><circle cx="50" cy="160" r="6" fill="#ffb400"/></g>` +
      once("gwh2-drop", 2, 205, 200, giftBox("#ffb400", "#0b57b5")) + once("gwh2-drop", 4, 500, 204, giftBox("#6cb6ff", "#ffb400"), ".85") +
      once("gwh2-fall", 1, 90, 90, snow(9)) + once("gwh2-fall", 3, 160, 150, snow(6)) + once("gwh2-fall", 5, 600, 110, snow(9)) + once("gwh2-fall", 2, 640, 180, snow(6)) + once("gwh2-fall", 4, 470, 60, snow(7)) + once("gwh2-fall", 6, 250, 70, snow(5)) + `</svg>`,
    "winter-sales": svgOpen("gwh2ArtSales", "#0e2a4a", "#1d4f82") +
      `<path d="M0 226 Q175 210 350 222 T700 218 V260 H0 Z" fill="#e8f0ff"/>` +
      once("gwh2-fall", 1, 100, 70, snow(10)) + once("gwh2-fall", 3, 610, 60, snow(12)) + once("gwh2-fall", 5, 220, 160, snow(7)) + once("gwh2-fall", 2, 520, 170, snow(7)) +
      once("gwh2-drop", 2, 270, 60, tag("#ffb400", "%")) + once("gwh2-drop", 4, 390, 104, tag("#f5f7fb", "%"), ".9") +
      once("gwh2-drop", 6, 350, 228, bag("#6cb6ff", "#cfe3ff"), ".85") + `</svg>`,
    "new-year-fitness": svgOpen("gwh2ArtFit", "#0b1626", "#163057") +
      once("gwh2-fall", 1, 80, 40, `<rect width="10" height="18" rx="2" fill="#ffb400" transform="rotate(20)"/>`) + once("gwh2-fall", 3, 160, 80, `<rect width="10" height="18" rx="2" fill="#6cb6ff" transform="rotate(-25)"/>`) + once("gwh2-fall", 2, 560, 50, `<rect width="10" height="18" rx="2" fill="#f5f7fb" transform="rotate(35)"/>`) + once("gwh2-fall", 5, 640, 110, `<rect width="10" height="18" rx="2" fill="#ffb400" transform="rotate(-10)"/>`) + once("gwh2-fall", 4, 470, 30, `<circle r="5" fill="#6cb6ff"/>`) + once("gwh2-fall", 6, 230, 34, `<circle r="5" fill="#ffb400"/>`) +
      once("gwh2-drop", 2, 190, 176, `<rect x="-70" y="-6" width="140" height="12" rx="6" fill="#c9d3e3"/><rect x="-70" y="-30" width="20" height="60" rx="5" fill="#ffb400"/><rect x="-92" y="-22" width="20" height="44" rx="5" fill="#ffb400"/><rect x="50" y="-30" width="20" height="60" rx="5" fill="#ffb400"/><rect x="72" y="-22" width="20" height="44" rx="5" fill="#ffb400"/>`) +
      once("gwh2-drop", 4, 470, 150, `<circle r="44" fill="none" stroke="#f5f7fb" stroke-width="8"/><rect x="-8" y="-62" width="16" height="12" rx="3" fill="#f5f7fb"/><path d="M0 0 V-28 M0 0 L20 12" stroke="#ffb400" stroke-width="6" stroke-linecap="round"/>`) +
      once("gwh2-drop", 6, 365, 228, `<path d="M-60 -10 q4 -28 30 -30 l10 14 q16 10 46 14 q30 4 34 18 v8 h-120 Z" fill="#6cb6ff"/><rect x="-62" y="2" width="124" height="10" rx="5" fill="#f5f7fb"/>`, ".8") + `</svg>`,
    "valentines-day": svgOpen("gwh2ArtVal", "#24082e", "#4f1446") +
      stars([[70, 40, 1.4], [620, 30, 1.6], [560, 200, 1.2]], "#ffd1e8") +
      once("gwh2-fall", 1, 110, 50, heart("#ff7ab6")) + once("gwh2-fall", 3, 200, 120, heart("#ffb400"), ".7") + once("gwh2-fall", 5, 560, 60, heart("#f5f7fb"), ".8") + once("gwh2-fall", 2, 630, 140, heart("#ff7ab6"), ".6") + once("gwh2-fall", 4, 470, 24, heart("#ffb400"), ".5") +
      once("gwh2-drop", 2, 300, 190, giftBox("#ff7ab6", "#f5f7fb")) + once("gwh2-drop", 4, 410, 150, `<rect x="0" y="0" width="120" height="80" rx="8" fill="#f5f7fb"/><path d="M4 6 L60 46 L116 6" fill="none" stroke="#4f1446" stroke-width="5" stroke-linejoin="round"/><g transform="translate(60 52) scale(.5)">${heart("#ff7ab6")}</g>`) + `</svg>`
  };
  // Between seasons: the first 10 Gear Worlds side by side (5 x 2 pictures; their own pictures are right for "choose a world").
  const WORLD_PICTURES = ["cgw", "mgw", "wgw", "kgw", "hgw", "ggw", "tgw", "agw", "vgw", "sgw"];
  const mosaic = () => `<div class="gwh2-art gwh2-mosaic" aria-hidden="true">${WORLD_PICTURES.map(w => `<img src="/hub-${w}.jpg" alt="" width="700" height="420" loading="lazy" decoding="async">`).join("")}</div>`;
  // The drawn pictures stay exported (tests check their colours) but the season strip (6/12/2026) shows none.
  const artFor = c => ART[c.art] || mosaic();

  // ---------- the seasons (owner, 27/10/2026). A calendar that repeats every year by itself (UK days):
  //   Halloween 20/10-31/10; Black Friday from 7 days before to 4 days after Black Friday (2026: 20/11-1/12) with a
  //   countdown to the Monday after it, 23:59 UK time (2026: 30/11; November is always GMT); Christmas 1/11-24/12.
  // Since 6/12/2026 (owner, idea A) the Hub shows a season as one line of text under the products, without its video.
  // The video files (gearworld-media repo) stay in public/seasonal/ with this ?v=: the banners of the sites load them
  // from the Hub (src/lib/seasons.js).
  const SEASON_MEDIA_VERSION = "29bd24c";
  function blackFridayDay(year) {
    const firstDay = new Date(Date.UTC(year, 10, 1)).getUTCDay();
    const firstThursday = 1 + ((4 - firstDay + 7) % 7);
    return firstThursday + 22;
  }
  const isoDay = (y, m, d) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
  function seasonsOf(year) {
    const bf = blackFridayDay(year);
    return [
      { id: "halloween", start: `${year}-10-20`, end: `${year}-10-31`, file: "halloween", name: "seasonHalloween", title: "halloweenTitle", mirror: true },
      { id: "black-friday", start: isoDay(year, 11, bf - 7), end: isoDay(year, 11, bf + 4), file: "black-friday", name: "seasonBlackFriday", title: "bfTitle", countdownTo: `${isoDay(year, 11, bf + 3)}T23:59:00Z` },
      // Owner, 1/11/2026: the Christmas video (the fireplace) from 1 November; during Black Friday (listed first) that one shows.
      // Its button opens the gift finder, not the deals (owner, 1/11/2026: "See deals" led to the Joybuy Halloween codes).
      // Its title speaks of gifts, never of offers that may not exist (Google Ads review, 7/11/2026, L101).
      // Owner, 13/12/2026 (L312): Gear World compares prices first, so the title is "Compare prices, for you or as a
      // gift" (under the CHRISTMAS label) and the button opens the 13 Gear Worlds; the 5 gift guides stay beside it as one topic, not the identity.
      { id: "christmas", start: `${year}-11-01`, end: `${year}-12-24`, file: "christmas", name: "xmasEyebrow", title: "xmasTitle", mirror: true, gifts: true },
      // Owner, 6/12/2026: from 25/12 00:00 (UK day) a countdown to New Year, to midnight of 1 January in the visitor's
      // own time (Greece is 2 hours before the UK); its button opens the 13 Gear Worlds. No video or picture.
      { id: "new-year", start: `${year}-12-25`, end: `${year}-12-31`, name: "newYearEyebrow", title: "newYearTitle", newYear: year + 1, worlds: true }
    ];
  }
  function seasonFor(now) {
    const today = now === undefined && previewDay() ? previewDay() : ukToday(now);
    return seasonsOf(Number(today.slice(0, 4))).find(s => seasonOn(s.id) && s.start <= today && today <= s.end) || null;
  }
  // The slides of the hero: the seasonal video first (in its days), then the other running campaigns, without the
  // drawn slide of the same season (owner, 27/10/2026: "this I want in the hero").
  const SEASON_REPLACES = { halloween: ["halloween"], "black-friday": ["black-friday", "black-friday-soon"], christmas: ["christmas"] };
  function heroSlides(now) {
    const season = seasonFor(now);
    const list = activeCampaigns(now);
    if (!season) return list;
    const rest = list.filter(c => c !== FALLBACK_CAMPAIGN && !(SEASON_REPLACES[season.id] || []).includes(c.id));
    return [{ id: `season-${season.id}`, season }, ...rest];
  }
  function seasonNow() {
    const day = previewDay();
    return day ? Date.parse(`${day}T12:00:00Z`) : Date.now();
  }
  // The countdown text, or "" when the countdown is over (or the season has none).
  // Milliseconds left: Black Friday to its UK end; New Year to midnight of 1 January in the visitor's own time.
  function countdownLeft(season, now) {
    if (season && season.newYear) return new Date(season.newYear, 0, 1, 0, 0, 0).getTime() - now;
    if (season && season.countdownTo) return Date.parse(season.countdownTo) - now;
    return NaN;
  }
  function countdownText(season, now) {
    if (!season || !(season.countdownTo || season.newYear)) return "";
    const left = countdownLeft(season, now);
    if (!(left > 0)) return season.newYear ? tx("newYearHappy", { year: season.newYear }) : "";
    const mins = Math.floor(left / 60000);
    const d = Math.floor(mins / 1440), h = Math.floor((mins % 1440) / 60), m = mins % 60;
    if (season.newYear) return d > 0 ? tx("newYearCount", { d, h, m }) : tx("newYearCountHours", { h, m });
    return d > 0 ? tx("countdown", { d, h, m }) : tx("countdownHours", { h, m });
  }

  // Lessons L174 (Linkwise, 17/11/2026): a visitor who reads the Hub in Greek opened a Gear World site in English,
  // because each site keeps its own language. A link to one of the 13 sites now carries the language the visitor
  // CHOSE on the Hub (?lang=, which the sites keep like a choice in their menu, L162), English included. A language the
  // visitor did not choose (the default, or their country's, L175) adds nothing: the site finds the same one itself and
  // does not save it. Added only when the link is used, so the page itself, and what Google reads, keeps the plain
  // addresses; /go/ or /out/ links are never touched. Search results go through the site's /?search= redirect, which
  // keeps ?lang= from L175 of the sites.
  const SITE_HOSTS = ["constructiongearworld.com", "mensgearworld.com", "womensgearworld.com", "kidsgearworld.com",
    "homegearworld.com", "gardengearworld.com", "technologygearworld.com", "cargearworld.com", "travelgearworld.com",
    "sportygearworld.com", "bikergearworld.com", "gaminggearworld.com", "petsgearworld.com"];

  function withLanguage(href, lang, chosen = true) {
    if (!chosen || !LOCALES.includes(lang)) return href;
    let url;
    try { url = new URL(String(href || ""), "https://gearworldhub.com/"); } catch (_) { return href; }
    if (url.protocol !== "https:" || !SITE_HOSTS.includes(url.hostname.replace(/^www\./, ""))) return href;
    if (/^\/(go|out)\//.test(url.pathname)) return href;
    if (url.searchParams.get("lang") === lang) return href;
    url.searchParams.set("lang", lang);
    return url.toString();
  }

  function languageOnLink(event) {
    const link = event.target && event.target.closest ? event.target.closest("a[href]") : null;
    if (!link) return;
    const href = link.getAttribute("href");
    const chosen = typeof window.GWH_languageChosen === "function" ? window.GWH_languageChosen() : false;
    const next = withLanguage(href, locale(), chosen);
    if (next !== href) link.setAttribute("href", next);
  }

  window.GearWorldHubV2 = { siteHosts: SITE_HOSTS, withLanguage, seasonsOn: SEASONS_ON, heroSlides, campaignLabel, seasonFor, seasonsOf, blackFridayDay, countdownText, countdownLeft, seasonMediaVersion: SEASON_MEDIA_VERSION, art: ART, artFor, locales: LOCALES, strings: T, sameAsEnglish: SAME_AS_ENGLISH, campaigns: CAMPAIGNS, fallbackCampaign: FALLBACK_CAMPAIGN, gifts: GIFTS, budgets: BUDGETS, popular: POPULAR, activeCampaigns, activeDeals, campaignView, hasRealDeals, giftSearchUrl, giftCurrency, ukToday };

  // ------------------------------------------------------------ page
  const $ = (selector, root) => (root || document).querySelector(selector);

  function esc(value) {
    return String(value === null || value === undefined ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
  }

  function money(amount, currency) {
    const n = Number(amount);
    if (!Number.isFinite(n)) return "";
    const whole = Math.round(n) === n;
    try {
      return new Intl.NumberFormat(locale(), { style: "currency", currency: String(currency || "GBP").toUpperCase(), minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 }).format(n);
    } catch (_) {
      return `£${whole ? n : n.toFixed(2)}`;
    }
  }

  function longDate(day) {
    try {
      return new Intl.DateTimeFormat(locale(), { day: "numeric", month: "long", timeZone: "Europe/London" }).format(new Date(`${day}T12:00:00Z`));
    } catch (_) {
      return day;
    }
  }

  const reduceMotion = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const cameraButton = () => document.querySelector(".gw-photo-v1-button");

  function scrollToSearch() {
    const form = document.getElementById("hubSearch");
    if (!form) return;
    const top = form.getBoundingClientRect().top + window.pageYOffset - 90;
    window.scrollTo({ top: Math.max(0, top), behavior: reduceMotion() ? "auto" : "smooth" });
  }

  function runSearch(query) {
    const form = document.getElementById("hubSearch");
    const input = document.getElementById("hubSearchInput");
    if (!form || !input) return;
    input.value = query;
    if (typeof form.requestSubmit === "function") form.requestSubmit();
    else form.dispatchEvent(new Event("submit", { cancelable: true }));
  }

  // A text with {name} (a retailer or its website, lessons L103): the name goes in its own <span translate="no">.
  function fillText(el, key) {
    const name = el.getAttribute("data-gwh2-name");
    const text = tx(key);
    if (!name || !text.includes("{name}")) { el.textContent = text; return; }
    el.textContent = "";
    text.split("{name}").forEach((part, i) => {
      if (i) {
        const span = document.createElement("span");
        span.setAttribute("translate", "no");
        span.textContent = name;
        el.appendChild(span);
      }
      if (part) el.appendChild(document.createTextNode(part));
    });
  }

  function applyTexts() {
    document.querySelectorAll("[data-gwh2]").forEach(el => { fillText(el, el.getAttribute("data-gwh2")); });
    document.querySelectorAll("[data-gwh2-aria]").forEach(el => { el.setAttribute("aria-label", tx(el.getAttribute("data-gwh2-aria"))); });
  }

  // ---------- popular searches
  function renderPopular() {
    const box = document.getElementById("gwh2Popular");
    if (!box) return;
    box.innerHTML = POPULAR.map(([label, q]) => `<button type="button" class="gwh2-chip" data-q="${esc(q)}">${esc(tx(label))}</button>`).join("");
  }

  // ---------- campaigns
  let slide = 0;
  const slideNav = (n) => (n > 1 ? `<div class="gwh2-slide-nav">
              <button type="button" class="gwh2-round" data-gwh2-slide="-1" aria-label="${esc(tx("prev"))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
              <span class="gwh2-slide-count" aria-live="polite" aria-label="${esc(tx("slideAria", { n: slide + 1, total: n }))}">${slide + 1} / ${n}</span>
              <button type="button" class="gwh2-round" data-gwh2-slide="1" aria-label="${esc(tx("next"))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
            </div>` : "");

  // The season in one line of text under the products (owner, 6/12/2026, idea A: «text strip»): the season or campaign of
  // the day with its days, its title and its button; arrows when two run. No picture or video any more in the hero (the
  // fireplace card was too dark on the light page). The seasonal files stay in public/seasonal/: the sites' banners use
  // them (src/lib/seasons.js, SEASON_MEDIA_VERSION).
  // The 5 Christmas gift guides of the Hub (owner, 7 Dec 2026): buttons in the season card on the PC (hidden on the phone).
  const GIFT_GUIDES = [{ slug: "him", key: "guideHim" }, { slug: "her", key: "guideHer" }, { slug: "kids", key: "guideKids" },
    { slug: "diy-lovers", key: "guideDiy" }, { slug: "travellers", key: "guideTravel" }];
  // L323 (15 Dec 2026): not on gearworld.gr, where the English guides (£, most products not to Greece) are not offered.
  const guideButtons = () => {
    try { return document.documentElement.getAttribute("data-gw-edition") !== "gr"; } catch (_) { return true; }
  };
  function renderCampaigns() {
    const box = document.getElementById("gwh2Campaigns");
    if (!box) return;
    const list = heroSlides();
    if (slide >= list.length) slide = 0;
    const c = list[slide];
    if (c.season) {
      const season = c.season;
      box.innerHTML = `
      <div class="gwh2-slide gwh2-strip gwh2-strip-season" data-campaign="${esc(c.id)}" data-gwh2-season role="group" aria-label="${esc(tx("seasonAria"))}">
        <span class="gwh2-eyebrow">${esc(`${tx(season.name)} · ${seasonRange(season)}`)}</span>
        <strong class="gwh2-slide-title gwh2-season-title">${esc(tx(season.title, { year: season.newYear || "" }))}</strong>
        <span class="gwh2-season-count" data-gwh2-count hidden></span>
        <div class="gwh2-slide-foot">
          ${season.gifts || season.worlds
            ? `<a class="gwh2-btn" href="#worlds" data-gwh2-jump="#worlds">${esc(tx("allCta"))}</a>`
            : `<a class="gwh2-btn" href="#gwh2Deals" data-gwh2-jump="#gwh2Deals" data-gwh2-season-cta>${esc(hasRealDeals(deals, dealsLoaded) ? tx("bfCta") : tx("soonCta"))}</a>`}
          ${season.gifts && guideButtons() ? `<nav class="gwh2-strip-guides" aria-label="${esc(tx("xmasCta"))}">${GIFT_GUIDES.map(g => `<a class="gwh2-chip" href="/guides/christmas-gifts-for-${g.slug}/">${esc(tx(g.key))}</a>`).join("")}</nav>` : ""}
          ${slideNav(list.length)}
        </div>
      </div>`;
      updateCountdown();
      return;
    }
    const view = campaignView(c, deals, dealsLoaded);
    const external = /^https:\/\//.test(view.href);
    const title = c.title ? tx(c.title) : c.titleText;
    box.innerHTML = `
      <div class="gwh2-slide gwh2-strip" data-campaign="${esc(c.id)}"${c.href === "#deals" ? " data-gwh2-deals-slide" : ""}>
        <span class="gwh2-eyebrow">${esc(tx(c.eyebrow))}</span>
        <strong class="gwh2-slide-title">${esc(title)}</strong>
        <span class="gwh2-slide-text">${esc(tx(view.text))}</span>
        <div class="gwh2-slide-foot">
          <a class="gwh2-btn" href="${esc(view.href)}"${external ? "" : ` data-gwh2-jump="${esc(view.href)}"`}>${esc(tx(view.cta))}</a>
          ${slideNav(list.length)}
        </div>
      </div>`;
  }

  // ---------- deals
  // ---------- the season strip: its countdown (Black Friday), updated each minute
  let dealsLoaded = false;
  const seasonBox = () => document.querySelector("#gwh2Campaigns [data-gwh2-season]");
  let countdownTimer = null;

  function seasonRange(season) {
    const a = new Date(`${season.start}T12:00:00Z`), b = new Date(`${season.end}T12:00:00Z`);
    try {
      const f = new Intl.DateTimeFormat(locale(), { day: "numeric", month: "short", timeZone: "Europe/London" });
      return typeof f.formatRange === "function" ? f.formatRange(a, b) : `${f.format(a)} – ${f.format(b)}`;
    } catch (_) {
      return `${season.start} – ${season.end}`;
    }
  }

  function updateCountdown() {
    if (countdownTimer) { clearTimeout(countdownTimer); countdownTimer = null; }
    const box = seasonBox();
    const el = box && box.querySelector("[data-gwh2-count]");
    const season = seasonFor();
    if (!el || !season) return;
    const text = countdownText(season, seasonNow());
    el.textContent = text;
    el.hidden = !text;
    // The next update at the next full minute (the countdown shows minutes, nothing ticks every second).
    if (countdownLeft(season, seasonNow()) > 0 && !previewDay()) countdownTimer = setTimeout(updateCountdown, 60000 - (Date.now() % 60000) + 50);
  }

  let deals = [];
  function renderDeals() {
    const section = document.getElementById("deals");
    const box = document.getElementById("gwh2Deals");
    if (!section || !box) return;
    const list = activeDeals(deals).slice(0, DEALS_SHOWN);
    section.hidden = list.length === 0;
    const navLink = document.querySelector('.main-nav a[href="#deals"]');
    if (navLink) navLink.hidden = section.hidden;
    // The button of the seasonal video: to the deals, or to the e-mail sign-up when no deal runs.
    const seasonCta = document.querySelector("#gwh2Campaigns [data-gwh2-season-cta]");
    if (seasonCta) seasonCta.textContent = hasRealDeals(deals, dealsLoaded) ? tx("bfCta") : tx("soonCta");
    // A drawn deals slide (no video, so it can be drawn again) follows the list too (lessons L103).
    if (document.querySelector("#gwh2Campaigns [data-gwh2-deals-slide]")) renderCampaigns();
    box.innerHTML = list.map(d => {
      const offer = d.kind === "code"
        ? (Number(d.minSpend) > 0 ? tx("dealCode", { off: money(d.off, d.currency), min: money(d.minSpend, d.currency) }) : tx("dealCodeNoMin", { off: money(d.off, d.currency) }))
        : tx("dealSale");
      const worlds = (Array.isArray(d.sites) ? d.sites : []).filter(s => /^[A-Z]{3}$/.test(s)).join(" · ");
      return `
        <a class="gwh2-deal" href="${esc(d.link)}">
          <span class="gwh2-deal-top"><span class="gwh2-deal-retailer" translate="no">${esc(d.retailer)}</span><span class="gwh2-deal-end">${esc(tx("dealUntil", { date: longDate(d.end) }))}</span></span>
          <strong class="gwh2-deal-offer">${esc(offer)}</strong>
          <span class="gwh2-deal-meta">${d.kind === "code" ? esc(tx("dealWithCode")) + (campaignLabel(d) ? ` · ${esc(campaignLabel(d))}` : "") : esc(campaignLabel(d))}</span>
          <span class="gwh2-deal-worlds">${esc(worlds)}</span>
          <span class="gwh2-deal-cta">${esc(tx("dealCta"))} →</span>
        </a>`;
    }).join("");
  }

  function loadDeals() {
    if (typeof window.fetch !== "function") return;
    fetch("/hub-deals.json", { headers: { Accept: "application/json" }, cache: "no-cache" })
      .then(r => (r.ok ? r.json() : null))
      .then(data => { deals = data && Array.isArray(data.deals) ? data.deals : []; dealsLoaded = true; renderDeals(); })
      .catch(() => { deals = []; dealsLoaded = true; renderDeals(); });
  }

  // ---------- gift finder
  const gift = { who: 0, idea: 0, budget: 1, busy: false, last: null };

  function giftChip(attr, value, label, pressed) {
    return `<button type="button" class="gwh2-chip" ${attr}="${value}" aria-pressed="${pressed ? "true" : "false"}">${esc(label)}</button>`;
  }

  function budgetLabel(b) {
    return b > 0 ? tx("giftUpTo", { price: money(b, giftCurrency()) }) : tx("giftAny");
  }

  function renderGift() {
    const who = document.getElementById("gwh2Who");
    const budget = document.getElementById("gwh2Budget");
    const ideas = document.getElementById("gwh2Ideas");
    if (!who || !budget || !ideas) return;
    who.innerHTML = GIFTS.map((g, i) => giftChip("data-gwh2-who", i, tx(g.label), i === gift.who)).join("");
    budget.innerHTML = BUDGETS.map((b, i) => giftChip("data-gwh2-budget", i, budgetLabel(b), i === gift.budget)).join("");
    ideas.innerHTML = GIFTS[gift.who].ideas.map((idea, i) => giftChip("data-gwh2-idea", i, tx(idea[0]), i === gift.idea)).join("");
    if (gift.last) showGiftResults(gift.last);
  }

  function productCard(p) {
    // The new card of the Hub (hub-look.js, L282): the product's page on its Gear World site, "+ Save" to My list.
    if (typeof window.GWH_card === "function") return window.GWH_card(p);
    const url = /^https:\/\//.test(String(p.product_url || "")) ? p.product_url : "";
    if (!url) return "";
    const img = /^https:\/\//.test(String(p.image_url || ""))
      ? `<img class="gwh-search-image" src="${esc(p.image_url)}" alt="${esc(p.product_name)}" loading="lazy">`
      : `<div class="gwh-search-image-placeholder">${esc(window.GWH_t ? window.GWH_t("noImage") : "No image")}</div>`;
    const code = /^[a-z]{3}$/i.test(String(p.site || "")) ? String(p.site).toUpperCase() : "GEAR WORLD";
    const meta = [p.brand, p.retailer].filter(Boolean).map(esc).join(" · ");
    const view = window.GWH_t ? window.GWH_t("viewProduct") : "View product";
    return `
      <a class="gwh-search-item" href="${esc(url)}">
        ${img}
        <div class="gwh-search-details"><span class="gwh-search-source">${esc(code)}</span><div class="gwh-search-name">${esc(p.product_name)}</div><div class="gwh-search-meta">${meta}</div>${window.GWH_deliveryHtml ? window.GWH_deliveryHtml(p) : ""}</div>
        <div class="gwh-search-price">${esc(money(p.price, p.currency))}<span class="gwh-search-view">${esc(view)} →</span></div>
      </a>`;
  }

  function showGiftResults(state) {
    const box = document.getElementById("gwh2GiftResults");
    if (!box) return;
    box.hidden = false;
    if (state.kind === "busy") { box.innerHTML = `<div class="gwh-search-loading">${esc(tx("giftSearching"))}</div>`; return; }
    if (state.kind === "error") { box.innerHTML = `<div class="gwh-search-error">${esc(tx("giftError"))}</div>`; return; }
    const cards = state.results.map(productCard).filter(Boolean).slice(0, 8);
    if (!cards.length) { box.innerHTML = `<div class="gwh-search-empty">${esc(tx("giftNone"))}</div>`; return; }
    const idea = GIFTS[state.who].ideas[state.idea];
    box.innerHTML = `<div class="gwh-search-summary">${esc(tx("giftFound", { count: cards.length, idea: tx(idea[0]), budget: budgetLabel(BUDGETS[state.budget]) }))}</div>${cards.join("")}`;
  }

  async function runGift() {
    if (gift.busy || typeof window.fetch !== "function") return;
    const idea = GIFTS[gift.who].ideas[gift.idea];
    const state = { who: gift.who, idea: gift.idea, budget: gift.budget };
    gift.busy = true;
    gift.last = { ...state, kind: "busy" };
    showGiftResults(gift.last);
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 20000) : null;
    try {
      const r = await fetch(giftSearchUrl(idea, BUDGETS[gift.budget]), { headers: { Accept: "application/json" }, signal: controller ? controller.signal : undefined });
      const data = r.ok ? await r.json() : null;
      if (!data || !data.ok) throw new Error("gift search failed");
      gift.last = { ...state, kind: "results", results: Array.isArray(data.results) ? data.results : [] };
    } catch (_) {
      gift.last = { ...state, kind: "error" };
    } finally {
      if (timer) clearTimeout(timer);
      gift.busy = false;
    }
    showGiftResults(gift.last);
  }

  // ---------- photo buttons (they press the camera button of gear-world-camera.js)
  function setupPhoto() {
    const big = document.getElementById("gwh2Photo");
    const dockPhoto = document.getElementById("gwh2DockPhoto");
    const show = () => {
      const ready = !!cameraButton();
      const form = document.getElementById("hubSearch");
      if (form) form.classList.toggle("gwh2-has-photo", ready);
      if (big) big.hidden = !ready;
      if (dockPhoto) dockPhoto.hidden = !ready;
      return ready;
    };
    if (!show()) {
      // The camera script may add its button a moment later; without it (old browser) the buttons stay hidden.
      const form = document.getElementById("hubSearch");
      if (form && typeof MutationObserver === "function") {
        const mo = new MutationObserver(() => { if (show()) mo.disconnect(); });
        mo.observe(form, { childList: true, subtree: true });
        setTimeout(() => mo.disconnect(), 10000);
      }
    }
    const press = () => { const b = cameraButton(); if (b && !b.disabled) b.click(); };
    if (big) big.addEventListener("click", press);
    if (dockPhoto) dockPhoto.addEventListener("click", () => { press(); scrollToSearch(); });
  }

  // ---------- phone dock: the search at the bottom when the search at the top is out of sight. It hides while the
  // cookie notice is open, while results are open, while the camera works and while someone types (keyboard open).
  function setupDock() {
    const dock = document.getElementById("gwh2Dock");
    const form = document.getElementById("hubSearch");
    if (!dock || !form || typeof IntersectionObserver !== "function") return;
    let searchInSight = true;
    const consent = document.getElementById("gwhAnalyticsConsent");
    const update = () => {
      const panel = document.getElementById("hubSearchResults");
      const cam = cameraButton();
      const active = document.activeElement;
      const typing = !!(active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName));
      const blocked = (consent && !consent.hidden) || (panel && panel.classList.contains("is-open")) ||
        (cam && cam.getAttribute("aria-busy") === "true") || typing;
      const on = !searchInSight && !blocked;
      dock.hidden = !on;
      document.body.classList.toggle("gwh2-dock-on", on);
    };
    new IntersectionObserver(entries => {
      searchInSight = entries.some(e => e.isIntersecting);
      update();
    }).observe(form);
    if (typeof MutationObserver === "function") {
      const mo = new MutationObserver(update);
      if (consent) mo.observe(consent, { attributes: true, attributeFilter: ["hidden"] });
      mo.observe(form, { attributes: true, subtree: true, attributeFilter: ["class", "aria-busy"] });
    }
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", () => setTimeout(update, 0));
    const go = document.getElementById("gwh2DockSearch");
    if (go) go.addEventListener("click", () => {
      scrollToSearch();
      const input = document.getElementById("hubSearchInput");
      if (input) { try { input.focus({ preventScroll: true }); } catch (_) { input.focus(); } }
    });
    update();
  }

  function onClick(event) {
    const t = event.target;
    if (!t || !t.closest) return;
    const chip = t.closest("#gwh2Popular [data-q]");
    if (chip) { runSearch(chip.getAttribute("data-q")); return; }
    const move = t.closest("[data-gwh2-slide]");
    if (move) {
      const n = heroSlides().length;
      slide = (slide + Number(move.getAttribute("data-gwh2-slide")) + n) % n;
      renderCampaigns();
      const again = document.querySelector(`[data-gwh2-slide="${move.getAttribute("data-gwh2-slide")}"]`);
      if (again) again.focus();
      return;
    }
    const jump = t.closest("[data-gwh2-jump]");
    if (jump) {
      // Black Friday without any deal running: the button goes to the e-mail sign-up instead.
      let target = jump.getAttribute("data-gwh2-jump");
      const deal = document.getElementById("deals");
      if ((target === "#deals" || target === "#gwh2Deals") && (!deal || deal.hidden || !activeDeals(deals).length)) target = "#newsletter";
      const el = document.querySelector(target);
      if (el) {
        event.preventDefault();
        el.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" });
      }
      return;
    }
    const who = t.closest("[data-gwh2-who]");
    if (who) { gift.who = Number(who.getAttribute("data-gwh2-who")); gift.idea = 0; gift.last = null; renderGift(); hideGiftResults(); return; }
    const budget = t.closest("[data-gwh2-budget]");
    if (budget) { gift.budget = Number(budget.getAttribute("data-gwh2-budget")); renderGift(); if (gift.last && gift.last.kind !== "busy") runGift(); return; }
    const idea = t.closest("[data-gwh2-idea]");
    if (idea) { gift.idea = Number(idea.getAttribute("data-gwh2-idea")); renderGift(); runGift(); return; }
    if (t.closest("#gwh2GiftGo")) runGift();
  }

  function hideGiftResults() {
    const box = document.getElementById("gwh2GiftResults");
    if (box) { box.hidden = true; box.innerHTML = ""; }
  }

  // ---------- the Gear World app on the App Store (L332) and Google Play (owner, 22 Nov 2026, lessons L218)
  // The row is in the page, hidden. The Worker takes it out for a visitor from a country of neither store, and the App
  // Store badge for a country of Google Play only (worker.js GWH-APP-COUNTRY); here it shows unless the visitor closed it
  // before, without the Google Play badge on an iPhone or iPad (an iPad that asks for desktop pages says "Macintosh" and
  // has a touch screen) and without the App Store badge on Android; with no badge left, no row. Each badge is its store's
  // own file in the page's language; Albanian keeps English for both, and Polish keeps English for Google Play until a
  // Polish file of Google's is in play/ (L255): its text stays "Get it on Google Play" with it.
  const APP_BADGES = ["el", "de", "fr", "it", "es", "pt", "nl", "ro", "ru"];
  const APP_STORE_BADGES = ["el", "de", "fr", "it", "es", "pt", "nl", "pl", "ro", "ru"];
  const appleMobile = () => {
    const ua = String(navigator.userAgent || "");
    return /\b(iPhone|iPad|iPod)\b/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  };
  const androidPhone = () => /\bAndroid\b/.test(String(navigator.userAgent || ""));
  const appClosed = () => { try { return localStorage.getItem("gwh2-app-closed") === "1"; } catch (_) { return false; } };
  function appBadge() {
    const base = locale().split("-")[0];
    const img = document.querySelector("[data-gwh2-badge]");
    if (img) img.src = img.getAttribute("src").replace(/google-play-[a-z]+\.png/, `google-play-${APP_BADGES.includes(base) ? base : "en"}.png`);
    const apple = document.querySelector("[data-gwh2-store]");
    if (apple) apple.src = apple.getAttribute("src").replace(/app-store-[a-z]+\.svg/, `app-store-${APP_STORE_BADGES.includes(base) ? base : "en"}.svg`);
  }
  function setupApp() {
    const row = document.getElementById("gwh2App");
    if (!row) return;
    if (appClosed()) { row.remove(); return; }
    const drop = (sel, when) => { const el = row.querySelector(sel); if (el && when && el.parentNode) el.parentNode.remove(); };
    drop("[data-gwh2-badge]", appleMobile());
    drop("[data-gwh2-store]", androidPhone());
    if (!row.querySelector("[data-gwh2-badge]") && !row.querySelector("[data-gwh2-store]")) { row.remove(); return; }
    row.hidden = false;
    const close = document.getElementById("gwh2AppClose");
    if (close) close.addEventListener("click", () => {
      try { localStorage.setItem("gwh2-app-closed", "1"); } catch (_) { /* private mode: closed for this page */ }
      row.remove();
    });
  }

  function renderAll() {
    applyTexts();
    appBadge();
    renderPopular();
    renderCampaigns();
    renderDeals();
    renderGift();
  }

  function init() {
    if (!document.body || !document.getElementById("gwh2Campaigns")) return;
    setupApp();
    renderAll();
    loadDeals();
    setupPhoto();
    setupDock();
    document.addEventListener("click", onClick);
    // L174: the Hub's language goes with the link at the moment it is used (tap, click, middle click, long press).
    for (const type of ["pointerdown", "click", "auxclick", "contextmenu"]) document.addEventListener(type, languageOnLink, true);
    window.addEventListener("gwh-language-change", () => setTimeout(renderAll, 0));
    // A search sent from another Gear World page (the search of Mega Stores, L278): /?q=<words> runs it once, as if
    // typed in the Hub's own box (at most 60 characters; nothing for one letter).
    let asked = "";
    try { asked = (new URLSearchParams(location.search).get("q") || "").replace(/\s+/g, " ").trim().slice(0, 60); } catch (e) { asked = ""; }
    if (asked.length >= 2) { runSearch(asked); scrollToSearch(); }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
