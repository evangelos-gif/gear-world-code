// Buying guides of Construction Gear World (/guides/), approved by the owner on 28 Oct 2026 (Docs "Gear World:
// Οδηγοί αγοράς"). Facts only from the shops' listings, the brands' own pages and the site's own prices: no
// "tested", no scores (lessons L82). Prices and stock are read from the database when the page opens; `prices` is
// what each product cost when the guide was written, so the page can say when something has changed since.
// Whole sentences only, no link inside a sentence, so every language can translate them (lessons L24).
// Lessons L107 (9 Nov 2026): the words never quote a price, a difference in price or a price per ml; those come only
// from the database, in the tables and cards, so they are never out of date.

const MAKITA_XGT = 'https://www.makitatools.com/company/press-releases/2019/makita-offers-vision-of-cordless-future-with-expanded-lxt-and-new-xgt';
const DEWALT_FLEXVOLT = 'https://www.dewalt.ie/en-ie/product/dcb546-xj/54v-xr-flexvolt-6ah-battery';

export default [
  {
    slug: 'makita-vs-dewalt',
    title: 'Makita vs DeWalt: which 18V cordless system should you buy?',
    description: 'Makita LXT or DeWalt XR? Twin kits, impact drivers and batteries from both brands compared on what is in the box and price at Tooled Up and My Tool Shed.',
    written: '2026-10-28',
    prices: { 875: 259.95, 29689: 259.95, 1008: 329.95, 33217: 329.95, 856: 79.95, 23577: 79.95, 1603: 99.99, 37527: 99.99, 26479: 49.95, 37328: 59.95 },
    lead: [
      'If you already own 18V batteries from one of the two brands, stay with that brand, because a battery only fits tools from its own brand.',
      'If you are starting from zero, look at the two twin kits first: the DeWalt DCK266P2 and the Makita DLX2180TJ are both a brushless combi drill and impact driver with two 5 Ah batteries, a charger and a case. Their prices today are in the tables below.'
    ],
    howWeChose: 'We have not tested these tools, and we do not score them. We picked three like-for-like pairs from the Makita and DeWalt tools sold by Tooled Up and My Tool Shed: a twin kit, an impact driver without battery, and a spare battery. We compared them on facts the retailers list (what is in the box, voltage, battery size, torque where listed) and on price. Every product was in stock when we checked.',
    blocks: [
      {
        type: 'table',
        heading: 'The difference at a glance',
        head: ['', { text: 'Makita', keep: true }, { text: 'DeWalt', keep: true }],
        rows: [
          ['18V range', 'LXT', 'XR'],
          ['Batteries fit', 'Makita 18V LXT tools', 'DeWalt 18V XR tools'],
          ['Higher-voltage range',
            { text: '40V Max XGT, a separate system with its own batteries and chargers', source: { name: 'Makita', url: MAKITA_XGT } },
            { text: '54V FLEXVOLT; DeWalt says its FLEXVOLT batteries also fit 18V XR tools', source: { name: 'DeWalt', url: DEWALT_FLEXVOLT } }],
          ['Twin kit, 2 × 5 Ah', { lowest: [1008, 33217] }, { lowest: [875, 29689] }],
          ['Impact driver, no battery', { lowest: [1603, 37527] }, { lowest: [856, 23577] }],
          ['Spare 18V battery', { lowest: [37328], text: '(5 Ah)' }, { lowest: [26479], text: '(4 Ah)' }]
        ]
      },
      {
        type: 'offers',
        heading: 'The six products we picked',
        columns: ['Product', 'Type', 'Specs (as the retailer lists them)'],
        shops: ['My Tool Shed', 'Tooled Up'],
        rows: [
          { name: 'DeWalt DCK266P2 Twin Kit', cells: ['Twin kit', '18 V XR; brushless combi drill + impact driver; 2 × 5 Ah, charger, ToughSystem case'], offers: { 'My Tool Shed': 29689, 'Tooled Up': 875 } },
          { name: 'Makita DLX2180TJ Twin Kit', cells: ['Twin kit', '18 V LXT; brushless combi drill + impact driver; 2 × 5 Ah, charger, case'], offers: { 'My Tool Shed': 33217, 'Tooled Up': 1008 } },
          { name: 'DeWalt DCF887 Impact Driver', cells: ['Impact driver, no battery', '18 V XR; brushless; 205 Nm'], offers: { 'My Tool Shed': 23577, 'Tooled Up': 856 } },
          { name: 'Makita DTD157 Impact Driver', cells: ['Impact driver, no battery', '18 V LXT; brushless; 140 Nm; 3,000 rpm'], offers: { 'My Tool Shed': 37527, 'Tooled Up': 1603 } },
          { name: 'DeWalt DCB182 Battery', cells: ['Battery', '18 V XR; 4 Ah; Li-ion'], offers: { 'My Tool Shed': 26479 } },
          { name: 'Makita BL1850B Battery', cells: ['Battery', '18 V LXT; 5 Ah; Li-ion'], offers: { 'My Tool Shed': 37328 } }
        ],
        notes: ['An empty cell means that retailer does not list the product in the feeds we compare.']
      },
      {
        type: 'picks',
        heading: 'Twin kits',
        items: [
          {
            name: 'DeWalt DCK266P2 18V XR Brushless Combi Drill and Impact Driver Kit', ids: [875, 29689],
            pros: 'the same contents as the Makita kit: two brushless tools, two 5 Ah batteries, a charger and a ToughSystem case.',
            cons: 'the retailers do not list torque, speed or weight for the two tools in this kit.',
            forWho: 'anyone starting a cordless set from zero who wants a drill and a driver.',
            skip: 'anyone who already owns Makita LXT batteries.'
          },
          {
            name: 'Makita DLX2180TJ 18V LXT Brushless Combi Drill and Impact Driver Kit', ids: [1008, 33217],
            pros: 'two brushless tools, two 5 Ah batteries, a charger and a case; the batteries also fit the Makita impact driver and battery below.',
            cons: 'the retailers do not list torque, speed or weight for the two tools in this kit.',
            forWho: 'anyone who has chosen the Makita LXT range, or already has LXT tools.',
            skip: 'anyone who already owns DeWalt 18V XR batteries.'
          }
        ]
      },
      {
        type: 'picks',
        heading: 'Impact drivers, no battery',
        start: 3,
        items: [
          {
            name: 'DeWalt DCF887 18V XR Brushless Impact Driver', ids: [856, 23577],
            pros: '205 Nm listed, the higher of the two drivers.',
            cons: 'no battery, no charger and no case.',
            forWho: 'owners of DeWalt 18V XR or FLEXVOLT batteries.',
            skip: 'anyone with no DeWalt batteries.'
          },
          {
            name: 'Makita DTD157 18V LXT Brushless Impact Driver', ids: [1603, 37527],
            pros: 'brushless; 3,000 rpm and 140 Nm listed.',
            cons: 'lower listed torque than the DCF887 (140 Nm against 205 Nm); no battery, no charger and no case.',
            forWho: 'owners of Makita 18V LXT batteries.',
            skip: 'anyone with no Makita batteries.'
          }
        ]
      },
      {
        type: 'picks',
        heading: 'Spare batteries',
        start: 5,
        items: [
          {
            name: 'DeWalt DCB182 18V XR 4 Ah Battery', ids: [26479],
            pros: 'fits DeWalt 18V XR tools.',
            cons: '4 Ah, 1 Ah less than the Makita battery; one retailer only (My Tool Shed), so there is no second price to compare.',
            forWho: 'a second battery for a DeWalt 18V XR kit.',
            skip: 'anyone who wants the longest run time per battery.'
          },
          {
            name: 'Makita BL1850B 18V LXT 5 Ah Battery', ids: [37328],
            pros: '5 Ah, the bigger of the two batteries; fits Makita 18V LXT tools.',
            cons: 'one retailer only (My Tool Shed), so there is no second price to compare.',
            forWho: 'a second battery for a Makita LXT kit.',
            skip: 'DeWalt owners; it does not fit their tools.'
          }
        ]
      },
      {
        type: 'text',
        heading: 'Same product, different retailers',
        paragraphs: [
          'The four tools above are sold by both My Tool Shed and Tooled Up, with the same barcode, so the table shows the price at each retailer. The two batteries are sold by My Tool Shed only. Delivery costs can change the total, so check the final price at checkout.'
        ]
      }
    ]
  },
  // L349 (owner, 19 Dec 2026): «Σετ» on Construction Gear World, two kits, each from ONE retailer (GS Workwear) in three
  // tiers. Product ids chosen on 21 Dec 2026 from the live database (read-only SELECTs: active, in stock, GBP, GS Workwear,
  // a single item, not a pack or a case). A tier shows only while all its items do (src/pages/guides.js kitTier).
  {
    slug: 'arc-flash-kit',
    title: 'Arc flash PPE kit in three tiers',
    description: 'Arc flash PPE in three tiers (Essential, Standard, Premium), all from GS Workwear: the price of each item, the day we checked it and the total.',
    written: '2026-12-21',
    prices: {},
    lead: [
      'Three arc flash kits, from a coverall with an arc flash helmet, gloves and a balaclava, to a full set of layers with arc protection.',
      'Every item is from GS Workwear, so the whole kit comes from one place. Each tier shows the price of every item, the day we last checked it and the total of the items.'
    ],
    howWeChose: 'We have not tested these products, and we do not score them. We picked items with arc protection that GS Workwear lists, in three tiers, and every item was in stock when we checked it. The price shown for clothing is for the size we last checked: open each item to choose your size.',
    blocks: [
      {
        type: 'kit',
        heading: 'The three arc flash kits',
        retailer: 'GS Workwear',
        currency: 'GBP',
        tiers: [
          { name: 'Essential', items: [
            { label: 'Coverall with arc protection', id: 110942 },
            { label: 'Arc flash helmet with visor', id: 116555 },
            { label: 'Arc flash gloves', id: 116709 },
            { label: 'Balaclava with arc protection', id: 117851 }
          ] },
          { name: 'Standard', items: [
            { label: 'Trousers with arc protection', id: 110947 },
            { label: 'Polo shirt with arc protection', id: 110952 },
            { label: 'Sweatshirt with arc protection', id: 110941 },
            { label: 'Arc flash helmet with visor', id: 116555 },
            { label: 'Arc flash gloves', id: 116709 },
            { label: 'Balaclava with arc protection', id: 117851 }
          ] },
          { name: 'Premium', items: [
            { label: 'Hi-vis coverall with arc protection', id: 118111 },
            { label: 'Woven jacket with arc protection', id: 110939 },
            { label: 'Base layer top with arc protection', id: 117674 },
            { label: 'Base layer long johns with arc protection', id: 117740 },
            { label: 'Arc protection hood', id: 119781 },
            { label: 'Arc flash helmet with visor', id: 116555 },
            { label: 'Arc flash gloves', id: 116709 }
          ] }
        ],
        notes: [
          'Clothing with arc protection must match the incident energy of your task, in cal/cm², which comes from the arc flash risk assessment of your site. Check the arc rating (ATPV or EBT) and the class (EN 61482-1-2 Class 1 or Class 2) on the page of every item before you buy.',
          'This kit is not advice for any task. Your employer or the principal contractor decides the PPE for each job.'
        ]
      }
    ]
  },
  {
    slug: 'new-starter-site-kit',
    title: 'New starter site kit: helmet, boots, hi-vis, gloves, glasses and ear defenders',
    description: 'A first PPE kit for a new starter on site, in three tiers, all from GS Workwear: the price of each item, the day we checked it and the total.',
    written: '2026-12-21',
    prices: {},
    lead: [
      'The six items most sites ask a new starter to bring on the first day: a safety helmet, safety boots, a hi-vis vest, work gloves, safety glasses and ear defenders.',
      'Every item is from GS Workwear, so the whole kit comes from one place. Each tier shows the price of every item, the day we last checked it and the total of the items.'
    ],
    howWeChose: 'We have not tested these products, and we do not score them. We picked one item of each kind that GS Workwear lists, in three tiers, and every item was in stock when we checked it. The price shown for boots, vests and gloves is for the size we last checked: open each item to choose your size.',
    blocks: [
      {
        type: 'kit',
        heading: 'The three new starter kits',
        retailer: 'GS Workwear',
        currency: 'GBP',
        tiers: [
          { name: 'Essential', items: [
            { label: 'Safety helmet', id: 105678 },
            { label: 'Safety boots', id: 105832 },
            { label: 'Hi-vis vest', id: 119216 },
            { label: 'Work gloves', id: 105864 },
            { label: 'Safety glasses', id: 116451 },
            { label: 'Ear defenders', id: 251615 }
          ] },
          { name: 'Standard', items: [
            { label: 'Safety helmet', id: 117246 },
            { label: 'Waterproof safety boots', id: 107004 },
            { label: 'Hi-vis vest', id: 118212 },
            { label: 'Cut-resistant gloves', id: 116667 },
            { label: 'Safety glasses', id: 117123 },
            { label: 'Ear defenders', id: 117386 }
          ] },
          { name: 'Premium', items: [
            { label: 'Safety helmet', id: 118764 },
            { label: 'Safety boots', id: 117003 },
            { label: 'Hi-vis tool vest', id: 107887 },
            { label: 'Cut-resistant gloves', id: 116671 },
            { label: 'Safety glasses', id: 118329 },
            { label: 'Ear defenders', id: 117167 }
          ] }
        ],
        notes: [
          'Your site may ask for a set standard, for example S3 boots, EN ISO 20471 Class 2 hi-vis or a helmet with a chin strap. Check the site rules and your induction pack before you buy.',
          'This kit is not advice for any task. Your employer or the principal contractor decides the PPE for each job.'
        ]
      }
    ]
  }
];
