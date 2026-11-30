// The words Yadore searches for each category, per market and site (lessons L235): at most 2 per category, the first one
// the most typical product of the category. Greek market first: ONLY the categories of the Manager's list of 25 Nov 2026,
// the ones with no Greek retailer in the Greek view (their pages there show retailers that deliver mostly to the UK):
// CGW, Pets, Gaming, Biker, Sporty, Travel, Tech, AGW without tyres, GGW furniture / buildings and storage / power garden
// tools, HGW Smart Home, KGW Kids Tech. A category with no words here never gets the box (MGW, WGW and the other
// categories of HGW, KGW and GGW have Greek retailers). A new category = a new line, with the Manager's decision.
// Checked against the live API with the read-only tools/yadore.ps1 -Step plan (offers and stores per word).
export const YADORE_WORDS = Object.freeze({
  gr: Object.freeze({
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
      'garden-buildings-fencing-storage': ['αποθήκη κήπου', 'περίφραξη']
    },
    hgw: {
      'smart-home': ['έξυπνη λάμπα', 'κάμερα ασφαλείας wifi']
    },
    kgw: {
      'kids-tech': ['παιδικό smartwatch', 'παιδικό tablet']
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
      'safety-winter': ['αλυσίδες χιονιού', 'τρίγωνο ασφαλείας']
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
  // -Market uk. No UK box before YADORE_STORES has a uk list and YADORE_MARKETS has GB (the owner's choice of stores).
  uk: Object.freeze({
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
      'garden-buildings-fencing-storage': ['garden shed', 'garden storage box']
    },
    hgw: {
      'smart-home': ['smart bulb', 'wifi security camera']
    },
    kgw: {
      'kids-tech': ['kids smartwatch', 'kids tablet']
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
      'safety-winter': ['snow chains', 'warning triangle']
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
