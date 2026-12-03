// The words Yadore searches for each category, per market and site (lessons L235): at most 2 per category, the first one
// the most typical product of the category. Greek market first: ONLY the categories of the Manager's list of 25 Nov 2026,
// the ones with no Greek retailer in the Greek view (their pages there show retailers that deliver mostly to the UK):
// CGW, Pets, Gaming, Biker, Sporty, Travel, Tech, AGW without tyres, GGW furniture / buildings and storage / power garden
// tools, HGW Smart Home, KGW Kids Tech. «ΕΓΚΡΙΝΩ YADORE ΠΑΝΤΟΥ» (owner, 3 Dec 2026, L269): every category of the 13
// sites, in Greek (gr, and cy, whose stores write in Greek) and English (uk); a category with no words never gets the box,
// so every category of every site has its words here (tests/worker/yadore.test.mjs checks it).
// Checked against the live API with the read-only tools/yadore.ps1 -Step plan (offers and stores per word).
export const YADORE_WORDS = Object.freeze({
  gr: Object.freeze({
    wgw: {
      clothing: ['γυναικείο φόρεμα', 'γυναικείο μπουφάν'],
      watches: ['γυναικείο ρολόι', 'smartwatch'],
      jewellery: ['γυναικείο κολιέ', 'σκουλαρίκια'],
      shoes: ['γυναικεία sneakers', 'γυναικείες μπότες'],
      'bags-accessories': ['γυναικεία τσάντα', 'γυναικείο πορτοφόλι'],
      'beauty-fragrances': ['γυναικείο άρωμα', 'κρέμα προσώπου'],
      'everyday-essentials': ['γυναικεία πιτζάμα', 'κάλτσες'],
      'gifts-for-her': ['δώρο για γυναίκα', 'γυναικείο άρωμα']
    },
    mgw: {
      clothing: ['ανδρικό μπουφάν', 'ανδρικό πουκάμισο'],
      watches: ['ανδρικό ρολόι', 'smartwatch'],
      jewellery: ['ανδρικό βραχιόλι', 'ανδρική αλυσίδα'],
      shoes: ['ανδρικά sneakers', 'ανδρικά παπούτσια'],
      'everyday-carry': ['σουγιάς', 'ανδρικό πορτοφόλι'],
      'bags-accessories': ['ανδρικό σακίδιο', 'ανδρική ζώνη'],
      'grooming-fragrances': ['ανδρικό άρωμα', 'ξυριστική μηχανή'],
      'gifts-for-him': ['δώρο για άντρα', 'ανδρικό άρωμα']
    },
    cgw: {
      'power-tools': ['δραπανοκατσάβιδο', 'γωνιακός τροχός'],
      'hand-tools': ['σετ εργαλείων', 'κατσαβίδια'],
      'safety-footwear': ['παπούτσια ασφαλείας'],
      workwear: ['ρούχα εργασίας', 'φόρμα εργασίας'],
      ppe: ['γάντια εργασίας', 'γυαλιά προστασίας'],
      'site-equipment': ['σκάλα αλουμινίου', 'καρότσι μεταφοράς']
    },
    ggw: {
      'power-garden-tools': ['χλοοκοπτική μηχανή', 'θαμνοκοπτικό'],
      'garden-furniture-outdoor-living': ['έπιπλα κήπου', 'ξαπλώστρα'],
      'garden-buildings-fencing-storage': ['αποθήκη κήπου', 'περίφραξη'],
      'garden-tools': ['κλαδευτήρι', 'τσουγκράνα'],
      'bbq-outdoor-cooking': ['ψησταριά κάρβουνου', 'ψησταριά υγραερίου'],
      'watering-irrigation': ['λάστιχο ποτίσματος', 'σύστημα ποτίσματος'],
      'plants-growing-garden-care': ['γλάστρα', 'λίπασμα'],
      'outdoor-lighting-garden-electrical': ['ηλιακά φωτιστικά κήπου', 'φωτιστικό εξωτερικού χώρου']
    },
    hgw: {
      'smart-home': ['έξυπνη λάμπα', 'κάμερα ασφαλείας wifi'],
      furniture: ['καναπές', 'τραπεζαρία'],
      'kitchen-dining': ['σετ μαχαιριών', 'αντικολλητικό τηγάνι'],
      'home-appliances': ['air fryer', 'σκούπα'],
      'bedding-bath': ['σεντόνια', 'πετσέτες μπάνιου'],
      'home-decor': ['καθρέφτης τοίχου', 'χαλί'],
      lighting: ['φωτιστικό οροφής', 'επιτραπέζιο φωτιστικό'],
      'storage-organisation': ['κουτιά αποθήκευσης', 'ραφιέρα'],
      'cleaning-laundry': ['ρομποτική σκούπα', 'σίδερο ατμού'],
      'home-office': ['καρέκλα γραφείου', 'γραφείο']
    },
    kgw: {
      'kids-tech': ['παιδικό smartwatch', 'παιδικό tablet'],
      clothing: ['παιδικό μπουφάν', 'παιδικές φόρμες'],
      'baby-toddler': ['καρότσι μωρού', 'κάθισμα αυτοκινήτου παιδικό'],
      'toys-games': ['lego', 'επιτραπέζιο παιχνίδι'],
      'sports-outdoors': ['παιδικό ποδήλατο', 'πατίνι παιδικό'],
      'bedroom-home': ['παιδικό κρεβάτι', 'παιδικά σεντόνια'],
      accessories: ['παιδικό καπέλο', 'παιδικό παγούρι'],
      shoes: ['παιδικά παπούτσια', 'παιδικά sneakers'],
      'gifts-for-kids': ['παιχνίδι δώρο', 'lego'],
      'school-backpacks': ['σχολική τσάντα', 'κασετίνα']
    },
    agw: {
      'garage-tools-equipment': ['γρύλος αυτοκινήτου', 'κομπρεσέρ αέρος'],
      'diagnostics-battery': ['φορτιστής μπαταρίας αυτοκινήτου', 'διαγνωστικό obd'],
      'parts-maintenance': ['λάδι κινητήρα', 'υαλοκαθαριστήρες'],
      'car-care-detailing': ['κερί αυτοκινήτου', 'καθαριστικό αυτοκινήτου'],
      'car-electronics': ['κάμερα αυτοκινήτου', 'βάση κινητού αυτοκινήτου'],
      'interior-comfort': ['πατάκια αυτοκινήτου', 'καλύμματα καθισμάτων αυτοκινήτου'],
      'roof-towing-exterior': ['μπαγκαζιέρα οροφής', 'μπάρες οροφής'],
      'ev-charging': ['φορτιστής ηλεκτρικού αυτοκινήτου'],
      'safety-winter': ['αλυσίδες χιονιού', 'τρίγωνο ασφαλείας'],
      'tyres-wheels': ['ελαστικά αυτοκινήτου', 'ζάντες αλουμινίου']
    },
    bgw: {
      helmets: ['κράνος μηχανής'],
      'jackets-trousers': ['μπουφάν μηχανής'],
      'boots-gloves': ['γάντια μηχανής', 'μπότες μηχανής'],
      'parts-maintenance': ['λάδι μοτοσυκλέτας', 'μπαταρία μοτοσυκλέτας'],
      'luggage-security': ['βαλίτσα μηχανής', 'κλειδαριά δισκόφρενου'],
      electronics: ['ενδοεπικοινωνία κράνους', 'βάση κινητού μηχανής'],
      'electric-scooters': ['ηλεκτρικό πατίνι'],
      'kick-scooters': ['πατίνι'],
      'electric-motorbikes': ['ηλεκτρικό σκούτερ', 'ηλεκτρική μοτοσυκλέτα'],
      protection: ['προστατευτικά μηχανής', 'ανακλαστικό γιλέκο']
    },
    tgw: {
      'laptops-computing': ['laptop', 'mini pc'],
      'phones-smartwatches': ['smartphone', 'smartwatch'],
      audio: ['ακουστικά bluetooth', 'ηχείο bluetooth'],
      gaming: ['playstation 5', 'nintendo switch'],
      'cameras-drones': ['drone', 'action camera'],
      'tv-home-cinema': ['τηλεόραση 55', 'soundbar'],
      'smart-home-wifi': ['router wifi', 'έξυπνη πρίζα'],
      'accessories-storage': ['εξωτερικός σκληρός δίσκος', 'power bank']
    },
    vgw: {
      'luggage-suitcases': ['βαλίτσα καμπίνας', 'βαλίτσα'],
      'travel-bags-backpacks': ['σακίδιο ταξιδιού', 'σακ βουαγιάζ'],
      'travel-accessories': ['αντάπτορας ταξιδιού', 'μαξιλάρι ταξιδιού'],
      'comfort-sleep': ['μαξιλάρι αυχένα', 'μάσκα ύπνου'],
      'documents-security': ['θήκη διαβατηρίου', 'λουκέτο βαλίτσας'],
      'travel-tech': ['ζυγαριά αποσκευών', 'power bank'],
      'camping-outdoor': ['σκηνή camping', 'υπνόσακος'],
      'beach-holiday': ['πετσέτα θαλάσσης', 'ομπρέλα θαλάσσης']
    },
    sgw: {
      'fitness-gym': ['αλτήρες', 'διάδρομος γυμναστικής'],
      running: ['παπούτσια τρεξίματος'],
      cycling: ['ποδήλατο', 'κράνος ποδηλάτου'],
      'football-team-sports': ['μπάλα ποδοσφαίρου', 'παπούτσια ποδοσφαίρου'],
      'racket-sports': ['ρακέτα τένις', 'ρακέτα padel'],
      'water-sports': ['μάσκα κατάδυσης', 'μαγιό'],
      'hiking-climbing-winter': ['ορειβατικά παπούτσια', 'μπατόν πεζοπορίας'],
      'nutrition-hydration': ['πρωτεΐνη whey', 'παγούρι'],
      'sportswear-shoes-bags': ['αθλητικά παπούτσια', 'αθλητική τσάντα'],
      'golf-skate-more': ['skateboard', 'μπάλες γκολφ']
    },
    pgw: {
      'games-cards': ['παιχνίδι ps5', 'παιχνίδι nintendo switch'],
      controllers: ['χειριστήριο ps5', 'τιμονιέρα'],
      consoles: ['κονσόλα', 'playstation 5'],
      'pcs-laptops': ['gaming laptop', 'gaming pc'],
      monitors: ['gaming οθόνη', 'οθόνη 144hz'],
      'mice-keyboards': ['gaming ποντίκι', 'gaming πληκτρολόγιο'],
      headsets: ['gaming ακουστικά'],
      'chairs-desks': ['gaming καρέκλα', 'gaming γραφείο'],
      streaming: ['webcam', 'μικρόφωνο usb'],
      components: ['κάρτα γραφικών', 'ssd nvme']
    },
    zgw: {
      'beds-crates': ['κρεβάτι σκύλου', 'κλουβί μεταφοράς σκύλου'],
      walking: ['λουρί σκύλου', 'περιλαίμιο σκύλου'],
      toys: ['παιχνίδι σκύλου', 'παιχνίδι γάτας'],
      food: ['τροφή σκύλου', 'τροφή γάτας'],
      cats: ['ονυχοδρόμιο', 'άμμος γάτας'],
      grooming: ['βούρτσα σκύλου', 'σαμπουάν σκύλου'],
      feeding: ['μπολ σκύλου', 'αυτόματη ταΐστρα'],
      travel: ['τσάντα μεταφοράς σκύλου', 'κλουβί μεταφοράς γάτας'],
      'small-pets': ['ενυδρείο', 'κλουβί κουνελιού'],
      birds: ['κλουβί πουλιών', 'τροφή πουλιών'],
      horse: ['σέλα αλόγου', 'ιππασία']
    }
  }),
  // UK market (uk), the owner's decision of 30 Nov 2026 ("Greece, Cyprus and the UK at the start, then every open market if
  // it goes well"): the same categories as the Greek market, in English, for the read-only plan of tools/yadore.ps1
  // -Market uk. Live from Wed 2 Dec 2026 18:00 with the UK stores of YADORE_STORES.uk (the owner, 30 Nov 2026).
  uk: Object.freeze({
    wgw: {
      clothing: ['womens dress', 'womens coat'],
      watches: ['womens watch', 'smartwatch'],
      jewellery: ['womens necklace', 'earrings'],
      shoes: ['womens trainers', 'womens boots'],
      'bags-accessories': ['womens handbag', 'womens purse'],
      'beauty-fragrances': ['womens perfume', 'face cream'],
      'everyday-essentials': ['womens pyjamas', 'socks'],
      'gifts-for-her': ['gift for her', 'womens perfume']
    },
    mgw: {
      clothing: ['mens jacket', 'mens shirt'],
      watches: ['mens watch', 'smartwatch'],
      jewellery: ['mens bracelet', 'mens chain necklace'],
      shoes: ['mens trainers', 'mens boots'],
      'everyday-carry': ['pocket knife', 'mens wallet'],
      'bags-accessories': ['mens backpack', 'mens belt'],
      'grooming-fragrances': ['mens aftershave', 'beard trimmer'],
      'gifts-for-him': ['gift for him', 'mens aftershave']
    },
    cgw: {
      'power-tools': ['cordless drill', 'angle grinder'],
      'hand-tools': ['tool set', 'screwdriver set'],
      'safety-footwear': ['safety boots'],
      workwear: ['work trousers', 'work jacket'],
      ppe: ['work gloves', 'safety glasses'],
      'site-equipment': ['aluminium ladder', 'sack truck']
    },
    ggw: {
      'power-garden-tools': ['lawn mower', 'hedge trimmer'],
      'garden-furniture-outdoor-living': ['garden furniture set', 'sun lounger'],
      'garden-buildings-fencing-storage': ['garden shed', 'garden storage box'],
      'garden-tools': ['secateurs', 'garden rake'],
      'bbq-outdoor-cooking': ['charcoal bbq', 'gas bbq'],
      'watering-irrigation': ['garden hose', 'watering system'],
      'plants-growing-garden-care': ['plant pot', 'plant feed'],
      'outdoor-lighting-garden-electrical': ['solar garden lights', 'outdoor wall light']
    },
    hgw: {
      'smart-home': ['smart bulb', 'wifi security camera'],
      furniture: ['sofa', 'dining table'],
      'kitchen-dining': ['knife set', 'non stick frying pan'],
      'home-appliances': ['air fryer', 'vacuum cleaner'],
      'bedding-bath': ['duvet cover set', 'bath towels'],
      'home-decor': ['wall mirror', 'rug'],
      lighting: ['ceiling light', 'table lamp'],
      'storage-organisation': ['storage boxes', 'shelving unit'],
      'cleaning-laundry': ['robot vacuum', 'steam iron'],
      'home-office': ['office chair', 'desk']
    },
    kgw: {
      'kids-tech': ['kids smartwatch', 'kids tablet'],
      clothing: ['kids coat', 'kids tracksuit'],
      'baby-toddler': ['pushchair', 'baby car seat'],
      'toys-games': ['lego', 'board game'],
      'sports-outdoors': ['kids bike', 'kids scooter'],
      'bedroom-home': ['kids bed', 'kids bedding'],
      accessories: ['kids hat', 'kids water bottle'],
      shoes: ['kids shoes', 'kids trainers'],
      'gifts-for-kids': ['toy gift', 'lego'],
      'school-backpacks': ['school bag', 'pencil case']
    },
    agw: {
      'garage-tools-equipment': ['trolley jack', 'air compressor'],
      'diagnostics-battery': ['car battery charger', 'obd2 scanner'],
      'parts-maintenance': ['engine oil', 'wiper blades'],
      'car-care-detailing': ['car wax', 'car shampoo'],
      'car-electronics': ['dash cam', 'car phone holder'],
      'interior-comfort': ['car mats', 'car seat covers'],
      'roof-towing-exterior': ['roof box', 'roof bars'],
      'ev-charging': ['ev charger'],
      'safety-winter': ['snow chains', 'warning triangle'],
      'tyres-wheels': ['car tyres', 'alloy wheels']
    },
    bgw: {
      helmets: ['motorcycle helmet'],
      'jackets-trousers': ['motorcycle jacket'],
      'boots-gloves': ['motorcycle gloves', 'motorcycle boots'],
      'parts-maintenance': ['motorcycle oil', 'motorcycle battery'],
      'luggage-security': ['motorcycle top box', 'disc lock'],
      electronics: ['helmet intercom', 'motorcycle phone mount'],
      'electric-scooters': ['electric scooter'],
      'kick-scooters': ['kick scooter'],
      'electric-motorbikes': ['electric moped', 'electric motorcycle'],
      protection: ['motorcycle armour', 'hi vis vest']
    },
    tgw: {
      'laptops-computing': ['laptop', 'mini pc'],
      'phones-smartwatches': ['smartphone', 'smartwatch'],
      audio: ['bluetooth headphones', 'bluetooth speaker'],
      gaming: ['playstation 5', 'nintendo switch'],
      'cameras-drones': ['drone', 'action camera'],
      'tv-home-cinema': ['55 inch tv', 'soundbar'],
      'smart-home-wifi': ['wifi router', 'smart plug'],
      'accessories-storage': ['external hard drive', 'power bank']
    },
    vgw: {
      'luggage-suitcases': ['cabin suitcase', 'suitcase'],
      'travel-bags-backpacks': ['travel backpack', 'holdall'],
      'travel-accessories': ['travel adapter', 'travel pillow'],
      'comfort-sleep': ['neck pillow', 'sleep mask'],
      'documents-security': ['passport holder', 'luggage lock'],
      'travel-tech': ['luggage scale', 'power bank'],
      'camping-outdoor': ['camping tent', 'sleeping bag'],
      'beach-holiday': ['beach towel', 'beach umbrella']
    },
    sgw: {
      'fitness-gym': ['dumbbells', 'treadmill'],
      running: ['running shoes'],
      cycling: ['bike', 'bike helmet'],
      'football-team-sports': ['football', 'football boots'],
      'racket-sports': ['tennis racket', 'padel racket'],
      'water-sports': ['snorkel mask', 'swimsuit'],
      'hiking-climbing-winter': ['hiking boots', 'walking poles'],
      'nutrition-hydration': ['whey protein', 'water bottle'],
      'sportswear-shoes-bags': ['trainers', 'gym bag'],
      'golf-skate-more': ['skateboard', 'golf balls']
    },
    pgw: {
      'games-cards': ['ps5 game', 'nintendo switch game'],
      controllers: ['ps5 controller', 'racing wheel'],
      consoles: ['games console', 'playstation 5'],
      'pcs-laptops': ['gaming laptop', 'gaming pc'],
      monitors: ['gaming monitor', '144hz monitor'],
      'mice-keyboards': ['gaming mouse', 'gaming keyboard'],
      headsets: ['gaming headset'],
      'chairs-desks': ['gaming chair', 'gaming desk'],
      streaming: ['webcam', 'usb microphone'],
      components: ['graphics card', 'nvme ssd']
    },
    zgw: {
      'beds-crates': ['dog bed', 'dog crate'],
      walking: ['dog lead', 'dog collar'],
      toys: ['dog toy', 'cat toy'],
      food: ['dog food', 'cat food'],
      cats: ['cat scratching post', 'cat litter'],
      grooming: ['dog brush', 'dog shampoo'],
      feeding: ['dog bowl', 'automatic pet feeder'],
      travel: ['dog carrier', 'cat carrier'],
      'small-pets': ['aquarium', 'rabbit hutch'],
      birds: ['bird cage', 'bird seed'],
      horse: ['horse saddle', 'horse rug']
    }
  })
});
