// Texts of the new look of 7/12/2026 (owner 6/12/2026: «ΕΓΚΡΙΝΩ ΣΧΕΔΙΟ ΕΦΑΡΜΟΓΗΣ LOOK»), the same words as the Hub's new
// look (sites/gwh/public/hub-look.js, lessons L282) in the 12 languages: the product card ("View product", "+ Save",
// "Price checked"), «Picked from N Gear Worlds» on Home (4 at a time, with arrows), and "My list" for the saved products.
// A list, never a basket: no quantity, no total, never "shop", "cart", "deals" or "sale" (lessons L101, L107).
export const LOOK_KEYS = [
  'viewProduct', 'saveCard', 'savedCard', 'cardChecked', 'picksTitle', 'picksSub', 'picksAll', 'picksPrev', 'picksNext', 'myList'
] as const;

export type LookKey = (typeof LOOK_KEYS)[number];

export const LOOK_STRINGS: Record<string, Record<LookKey, string>> = {
  'en-GB': {
    viewProduct: 'View product', saveCard: '+ Save', savedCard: '✓ Saved', cardChecked: 'Price checked {date}',
    picksTitle: 'Picked from {count} of our sites',
    picksSub: 'From the Gear World sites, for your country. You buy at the retailer, at its price.',
    picksAll: 'All',
    picksPrev: 'Previous products', picksNext: 'Next products', myList: 'My list'
  },
  'el-GR': {
    viewProduct: 'Δείτε το προϊόν', saveCard: '+ Αποθήκευση', savedCard: '✓ Αποθηκεύτηκε', cardChecked: 'Έλεγχος τιμής {date}',
    picksTitle: 'Επιλογές από {count} ιστοσελίδες μας',
    picksSub: 'Από τις ιστοσελίδες του Gear World, για τη χώρα σας. Αγοράζετε από το κατάστημα, στη δική του τιμή.',
    picksAll: 'Όλα',
    picksPrev: 'Προηγούμενα προϊόντα', picksNext: 'Επόμενα προϊόντα', myList: 'Η λίστα μου'
  },
  'de-DE': {
    viewProduct: 'Produkt ansehen', saveCard: '+ Merken', savedCard: '✓ Gemerkt', cardChecked: 'Preis geprüft am {date}',
    picksTitle: 'Ausgewählt aus {count} unserer Websites',
    picksSub: 'Von den Gear-World-Seiten, für Ihr Land. Sie kaufen beim Händler, zu dessen Preis.',
    picksAll: 'Alle',
    picksPrev: 'Vorherige Produkte', picksNext: 'Nächste Produkte', myList: 'Meine Liste'
  },
  'fr-FR': {
    viewProduct: 'Voir le produit', saveCard: '+ Enregistrer', savedCard: '✓ Enregistré', cardChecked: 'Prix vérifié le {date}',
    picksTitle: 'Sélectionnés sur {count} de nos sites',
    picksSub: 'Depuis les sites Gear World, pour votre pays. Vous achetez chez le marchand, à son prix.',
    picksAll: 'Tout',
    picksPrev: 'Produits précédents', picksNext: 'Produits suivants', myList: 'Ma liste'
  },
  'it-IT': {
    viewProduct: 'Vedi il prodotto', saveCard: '+ Salva', savedCard: '✓ Salvato', cardChecked: 'Prezzo controllato il {date}',
    picksTitle: 'Scelti da {count} dei nostri siti',
    picksSub: 'Dai siti Gear World, per il tuo paese. Acquisti dal venditore, al suo prezzo.',
    picksAll: 'Tutti',
    picksPrev: 'Prodotti precedenti', picksNext: 'Prodotti successivi', myList: 'La mia lista'
  },
  'es-ES': {
    viewProduct: 'Ver el producto', saveCard: '+ Guardar', savedCard: '✓ Guardado', cardChecked: 'Precio comprobado el {date}',
    picksTitle: 'Elegidos de {count} de nuestros sitios',
    picksSub: 'De los sitios Gear World, para tu país. Compras al vendedor, a su precio.',
    picksAll: 'Todo',
    picksPrev: 'Productos anteriores', picksNext: 'Productos siguientes', myList: 'Mi lista'
  },
  'pt-PT': {
    viewProduct: 'Ver o produto', saveCard: '+ Guardar', savedCard: '✓ Guardado', cardChecked: 'Preço verificado a {date}',
    picksTitle: 'Escolhidos de {count} dos nossos sites',
    picksSub: 'Dos sites Gear World, para o seu país. Compra ao vendedor, ao preço dele.',
    picksAll: 'Tudo',
    picksPrev: 'Produtos anteriores', picksNext: 'Produtos seguintes', myList: 'A minha lista'
  },
  'nl-NL': {
    viewProduct: 'Bekijk product', saveCard: '+ Bewaren', savedCard: '✓ Bewaard', cardChecked: 'Prijs gecontroleerd op {date}',
    picksTitle: 'Gekozen uit {count} van onze websites',
    picksSub: 'Van de Gear World-sites, voor uw land. U koopt bij de verkoper, tegen diens prijs.',
    picksAll: 'Alles',
    picksPrev: 'Vorige producten', picksNext: 'Volgende producten', myList: 'Mijn lijst'
  },
  'sq-AL': {
    viewProduct: 'Shiko produktin', saveCard: '+ Ruaj', savedCard: '✓ U ruajt', cardChecked: 'Çmimi u kontrollua më {date}',
    picksTitle: 'Të zgjedhura nga {count} faqe tona',
    picksSub: 'Nga faqet Gear World, për vendin tuaj. Blini te shitësi, me çmimin e tij.',
    picksAll: 'Të gjitha',
    picksPrev: 'Produktet e mëparshme', picksNext: 'Produktet e radhës', myList: 'Lista ime'
  },
  'ro-RO': {
    viewProduct: 'Vezi produsul', saveCard: '+ Salvează', savedCard: '✓ Salvat', cardChecked: 'Preț verificat pe {date}',
    picksTitle: 'Alese de pe {count} dintre site-urile noastre',
    picksSub: 'De pe site-urile Gear World, pentru țara dumneavoastră. Cumpărați de la comerciant, la prețul lui.',
    picksAll: 'Toate',
    picksPrev: 'Produsele anterioare', picksNext: 'Produsele următoare', myList: 'Lista mea'
  },
  'ru-RU': {
    viewProduct: 'Смотреть товар', saveCard: '+ Сохранить', savedCard: '✓ Сохранено', cardChecked: 'Цена проверена {date}',
    picksTitle: 'Подборка с {count} наших сайтов',
    picksSub: 'С сайтов Gear World, для вашей страны. Вы покупаете у продавца по его цене.',
    picksAll: 'Все',
    picksPrev: 'Предыдущие товары', picksNext: 'Следующие товары', myList: 'Мой список'
  },
  'pl-PL': {
    viewProduct: 'Zobacz produkt', saveCard: '+ Zapisz', savedCard: '✓ Zapisano', cardChecked: 'Cena sprawdzona {date}',
    picksTitle: 'Wybrane z {count} naszych stron',
    picksSub: 'Ze stron Gear World, dla Twojego kraju. Kupujesz u sprzedawcy, po jego cenie.',
    picksAll: 'Wszystkie',
    picksPrev: 'Poprzednie produkty', picksNext: 'Następne produkty', myList: 'Moja lista'
  }
};
