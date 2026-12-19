// Formadore UK (Awin advertiser 130025, feed 118984, formadore.co.uk, pounds) on Home Gear World (wave K2, chat 3,
// 18 Dec 2026, lessons L288; owner 15/12: «να μπουν όλα» for the UK, Ireland, Belgium, the Netherlands, Germany, Austria
// and the US, at most 50,000 per very big shop). Feed of 18 Dec 2026: 51,716 rows, all in stock, a Danish-run homeware
// shop (Elegante, Serax, Bloomingville, Villeroy & Boch, Ferm Living, Hay, Cawo) in English, with 583 English folders
// («Bedding», «Pillowcases», «Snack Bowls», «Bath Towels», «Candles», «Drinking Glasses»). A UK shop: no delivery line
// (the sites' default is GB).
//
// Lessons L337 (chat 3, 19 Dec 2026, after the K2 import of 06:41): placed from its names alone, about 4,000 of the
// 29,963 cards were in the wrong place: «Table spoon» and «Table Forks» under Furniture > Side Table (the word «table»),
// shopping bags under Furniture > Drinks Trolley («Shopping Bags, Baskets & Trolleys»), «Hayka Bedding 160 x 200 cm»
// under Pillow, snack and soup bowls under Ornament, cast iron pots under Ornament, oven pans under Cooker, air fryer
// moulds under Air Fryer, toothbrush tumblers under Drinkware, spare parts («Muuto - Spare Parts») among the furniture.
// The shop's own folder now places each row (FOLDERS, exact folder names, the 583 of the feed of 18 Dec 2026); the
// name decides only for a folder that is not in the list. A folder of things HGW does not list (notebooks, pens, toys,
// pet things, bags, umbrellas, beauty, food, garden, spare parts) keeps the row out.
import { hgwEnShop, shopOf, W, SERVICE } from './lib/wave-a.mjs';

const KD = 'Kitchen & Dining', HD = 'Home Decor', BB = 'Bedding & Bath', ST = 'Storage & Organisation';
const CL = 'Cleaning & Laundry', HA = 'Home Appliances', LI = 'Lighting';

const S = hgwEnShop({
  key: 'wk-formadore-uk', advertiserId: 130025, retailer: 'Formadore UK', currency: 'GBP',
  shop: shopOf('formadore.co.uk'), minPrice: 4, maxPrice: 6000, maxPerSubcategory: 6000,
  before: [[HD, 'Home Fragrance', W(['candles?', 'tealights?', 'diffusers?', 'scented'])]]
});

// [place, folders]: place is [category, subcategory], or a reason the row stays out.
const OUT_PAPER = 'notebooks, pens, cards, albums or other paper goods (not a home product of HGW)';
const OUT_TOY = 'toys and baby things (Kids Gear World, not HGW)';
const OUT_PET = 'pet things (Pets Gear World, not HGW)';
const OUT_PERSONAL = 'bags, umbrellas, watches, beauty or travel things (not a home product of HGW)';
const OUT_GARDEN = 'garden, balcony, picnic or outdoor things (Garden Gear World, not HGW)';
const OUT_FOOD = 'food, drink or cleaning liquids of the shop (not listed)';
const OUT_PART = 'spare parts of a brand (not a product to list)';
const FOLDER_LIST = [
  // Kitchen & Dining
  [[KD, 'Tableware'], ['Snack Bowls', 'Breakfast Plates', 'Dinner Plates', 'Pasta & Soup Bowls', 'Serving Trays', 'Oval Serving Plates',
    'Dessert Plates', 'Salad Bowls', 'Soup Bowls', 'Snack Serving Dishes', 'Saucers', 'Trivets', "Kids' Bowls & Plates", 'Cake Stands & Platters',
    'Dessert Bowls', 'Egg Cups', 'Sugar Bowls', 'Bread Baskets', 'Rectangular Serving Plates', 'Dip Bowls', 'Ice Cream Bowls',
    'Serving & Salad Bowls', 'Gravy Boats', 'Soup Tureens', 'Ramekins', 'Plates', 'Dining Plates', 'Serving Platters', 'Stoneware Butter Dishes',
    'Porcelain Butter Dishes', 'Plastic Butter Dishes', 'Ceramic Butter Dishes', 'Metal Butter Dishes', 'Glass Butter Dishes', 'Butter Dishes',
    'Salt & Pepper Shakers', 'Oil & Vinegar Dispensers', 'Toothpick Holders', 'For Honey & Jams', 'Picnic Cutlery & Dinnerware', 'Sushi Essentials',
    'Snack Accessories', 'Sugar Bowls & Milk Jugs', 'For Ice Cream']],
  [[KD, 'Dinner Set'], ['Dinner Sets', 'Breakfast Sets', "Kids' Dinnerware Sets"]],
  [[KD, 'Drinkware'], ['Porcelain Mugs', 'Ceramic Mugs', 'Insulated Mugs', 'Coffee Cups', 'Tea Cups', 'Water Bottles', 'Straw Cups', "Kids' Mugs",
    'Plastic Mugs', 'Accessories for On-the go Bottles & Mugs', "Kids' Water Bottles", 'Thermal Bottles', 'Travel Flasks', 'Thermal Jugs & Flasks',
    'Glass Mugs', 'Metal Mugs', 'Infuser Mugs', 'Enamel Mugs', 'Mugs', 'Beer Mugs', 'Hip Flasks', 'Jugs & Carafes', 'Teapots', 'Milk Jugs',
    'Wine Carafes & Decanters', 'Whisky Decanters']],
  [[KD, 'Glassware'], ['Drinking Glasses', 'Red Wine Glasses', 'White Wine Glasses', 'Prosecco Glasses', 'Cocktail & Drink Glasses',
    'Stemmed Cocktail & Drink Glasses', 'Whisky Glasses', 'Champagne Glasses', 'Water Glasses', 'Pint Glasses', 'Shot Glasses', 'Beer Tulip Glasses',
    'Eggnog Glasses', 'Wine Glasses', 'Brandy & Cognac Glasses', 'Gin Glasses', 'Martini Glasses', 'Beer Goblets', 'Aperol Glasses',
    'Vodka & Shot Glasses', 'Liqueur & Cordial Glasses', 'Margarita Glasses', 'Rum Glasses', 'Stemmed Whisky Glasses', 'Stemmed Vodka Glasses',
    'Port Glasses', 'Vodka Glasses', 'Tequila glasses', 'Grappa Glasses']],
  [[KD, 'Cutlery'], ['Cutlery Sets', 'Pastry Forks', 'Coffee Spoons', 'Dessert Spoons', 'Teaspoons', "Kids' Cutlery", 'Serving Spoons', 'Cheese Knives',
    'Dessert Knives', 'Butter Knives', 'Table Knives', 'Spoons', 'Table Forks', 'Fish Forks', 'Fish Knives', 'Cake & Pastry Servers',
    'Cake Servers & Slicers', 'Salad Servers', 'Serving Forks', 'Ice Cream Spoons', 'Cutlery', 'Forks', 'Cake Knives']],
  [[KD, 'Kitchen Knives'], ['Knife Blocks & Racks', 'All-Purpose Knives', 'Santoku Knives', 'Chopping Knives', 'Knives', 'Knife Sharpeners']],
  [[KD, 'Cookware'], ['Muffin & Cake Molds', 'Round Cake Tins & Baking Pans', 'Loaf & Rectangular Baking Tins', 'Tart Tins', '3D Cake Moulds',
    'Ceramic Baking Dishes', 'Stoneware Bakeware', 'Bread Baking Tins', 'Bundt Pans', 'Baking Tins & Accessories', 'Stainless Steel Roasting Pans',
    'Roasting Pans & Dishes', 'Aluminium Roasting Pans', 'Glass Ovenware', 'Enamelled Roasting Dishes', 'Cast Iron Casserole Dishes',
    'Ceramic Casserole Dishes', 'Stoneware Casserole Dishes', 'Glass Casserole Dishes', 'Cast Iron Pots', 'Stainless Steel Pots', 'Aluminium Pots',
    'Pot sets', 'Pressure Cookers', 'Tagines', 'Fondue Sets', 'Steamers & Steamer Inserts', 'Wok Pans', 'Saucepans', 'Pot lids and accessories']],
  [[KD, 'Frying Pan'], ['Non-Stick Frying Pans', 'Stainless Steel Frying Pans', 'Ceramic Frying Pans', 'Frying Pans', 'Grill Pans', 'Pancake Pans',
    'Cast Iron Pans']],
  [[KD, 'Kitchen Utensil'], ['Kitchen Gadgets', 'Graters & Slicers', 'Kitchen Spoons & Ladles', 'Spatulas & Turners', 'Piping Bags & Nozzles',
    'Chocolate Molds & Accessories', 'Mixing Bowls', 'Peelers & Vegetable Brushes', 'Kitchen Tongs', 'Whisks', 'Spice Grinders', 'Salt & Pepper Mills',
    'Kitchen Scales', 'Tea strainers', 'Colanders, Sieves & Funnels', 'Cake & Pastry Decorating Tools', 'Baking Accessories', 'Pizza Accessories',
    'Measuring Jugs, Warmers & More', 'Measuring Jugs & Spoons', 'Manual Citrus Juicers', 'Mortars', 'Cheese Graters', 'Mashers & Presses',
    'Cookie Cutters', 'Slotted Spoons', 'Pastry Brushes', 'Ice Cube Trays', 'Pastry Boards & Baking Mats', 'Nutcrackers', 'Kitchen Utensil Sets',
    'Poultry Shears', 'Ice Cream Molds', 'Ice Cream Scoops', 'Garlic Presses', 'For Spaghetti & Pasta', 'Pasta Spoons', 'Salad Spinners',
    'Egg Accessories', 'Baking & Decorating Accessories', 'Roasting Accessories', 'Kitchen Timers', 'Graters, Herb Scissors & Choppers',
    'Can Openers', 'Pitters & Corers', 'Preserving Accessories', 'Jar Openers', 'Rolling Pins', 'Jar Funnels', 'Kitchen Utensils',
    'Kitchen Accessories', 'Kitchen Organisers & Tool Holders', 'Kitchen Roll Holders', 'Cookbook Stands', 'Manual Coffee Grinders']],
  [[KD, 'Food Storage'], ['Storage Containers', 'Plastic Kitchen Canisters & Jars', 'Glass Kitchen Canisters & Jars', 'Ceramic Kitchen Canisters & Jars',
    'Metal Kitchen Canisters & Jars', 'Kitchen Canisters & Jars', 'Lunch Boxes', "Kids' Lunchboxes", 'Bread Bins', 'Preserving Jars',
    'Food Storage Containers', 'Spice Containers', 'Cheese Storage Containers', 'Preserving Bottles', 'Preserving Jars & Accessories', 'Jar Labels']],
  [[KD, 'Bar Accessories'], ['Corkscrews', 'Wine Stoppers', 'Bottle Openers', 'Cocktail Shakers', 'Wine Pourers', 'Wine Racks', 'Cocktail Stirrers & Spoons',
    'Wine Accessories', 'Shakers & Cocktail Accessories', 'Ice Buckets & Containers', 'Wine Vacuum Pumps', 'Wine Bucket Coolers', 'Wine Cooler Sleeves',
    'Bar Measures', 'Ice Accessories', 'Ice Tongs', 'Drink Markers', 'Wine Coolers', 'Foil Cutters', 'Beer Accessories', 'Wine Thermometers',
    'Bar Accessories', 'Drinking Straws']],
  [[KD, 'Table Linen'], ['Tea Towels & Dish Towels', 'Placemats', 'Tablecloths & Runners', 'Paper Napkins', 'Cloth Napkins', 'Napkin Rings',
    'Napkin Holders', 'Coasters', 'Kitchen Aprons', 'Oven Mitts', 'Runners']],
  [[KD, 'Chopping Board'], ['Chopping & Serving Boards', 'Cheese Boards']],
  // Bedding & Bath
  [[BB, 'Bed Linen'], ['Bedding', 'Pillowcases', 'Bedding Sets 140x200', 'Bedding Sets 135x200', 'Bedding Sets 140x220', 'Bedding Sets 200x220',
    'Bedding 150x210', 'Double Duvet Covers', 'Single Duvet Covers', "Kids' Bedding", 'Baby Bedding & Blankets']],
  [[BB, 'Bed Sheet'], ['Bed Sheets']],
  [[BB, 'Towel'], ['Bath Towels', 'Hand and Face Towels', 'Beach Towels', 'Bath Mitts', 'Bathroom Textiles']],
  [[BB, 'Bathrobe'], ['Bathrobes']],
  [[BB, 'Bathroom Accessories'], ['Towel Rails & Holders', 'Freestanding Soap Dispensers', 'Wall-Mounted Soap Dispensers', 'Toothbrush Holders & Tumblers',
    'Toilet Brushes', 'Toilet Roll Holders & Stands', 'Soap Dishes', 'Cotton Pad & Swab Holders', 'Bathroom Trays', 'Bathroom Scales', 'Makeup Organisers',
    'Bath Pillows', 'Hair Dryer Holders', 'Bathroom by Zone Denmark', 'Bathroom Storage', 'Bathroom Accessories', 'Tissue Boxes', 'Makeup Mirrors']],
  [[BB, 'Shower'], ['Shower Curtains', 'Shower Caddies']],
  [[BB, 'Bath Mat'], ['Bath Mats']],
  [[BB, 'Bathroom Furniture'], ['Bathroom Shelves & Cabinets']],
  // Home Decor
  [[HD, 'Home Fragrance'], ['Candles', 'Scent Diffusers', 'Home Fragrances', 'Wardrobe Fresheners', 'Fragrance Lamps']],
  [[HD, 'Ornament'], ['Candlesticks', 'Tealight Holders', 'Candle Holders', 'Figurines, Sculptures & Small Decorations', 'Decorative Bowls, Baskets & Trays',
    'Lanterns & Lighthouses', 'Jewellery Trays', 'Key trays', 'Photo Frames', 'Bookends & Bookmarks', 'Ashtrays', 'Door Stops & Buffers',
    'Easter Decorations', 'Pot covers', 'Hanging Pots', 'Standing Flowerpots', 'Plant pots on a stand', 'Herb Pots', 'Plant pot saucers',
    'Wall-mounted Planters', 'Standing Planters', 'Self-watering Pots', 'Jewellery Stands & Holders']],
  [[HD, 'Vase'], ['Glass Vases', 'Stoneware Vases', 'Porcelain Vases', 'Ceramic Vases', 'Crystal Vases', 'Metal Vases', 'Clay Vases', 'Stone Vases',
    'Plastic Vases', 'Wooden Vases', 'Vases']],
  [[HD, 'Clock'], ['Wall Clocks', 'Alarm Clocks', 'Table Clocks', "Kids' Clocks", 'Alarm & Table Clocks']],
  [[HD, 'Christmas'], ['Christmas Tree Decorations', 'Other Christmas Decorations', 'Christmas Figurines', 'Baubles', 'Christmas Candles & Candlesticks',
    'Christmas Wreaths', 'Christmas Stockings', 'Christmas Decorations']],
  [[HD, 'Cushion'], ['Decorative Cushions', 'Decorative Cushion Covers', 'Chair & Seat Cushions', 'Cushion Inserts', 'Cushions for Sofas & Armchairs']],
  [[HD, 'Throw'], ['Blankets & Throws', 'Throws']],
  [[HD, 'Rug'], ['Doormats', "Kids' Rugs"]],
  [[HD, 'Wall Art'], ['Wall Decor', "Kids' Wall Decor", 'Posters', "Kids' Posters", 'Signs', 'Wallpaper & Wall Decor', 'Decorative Panels',
    'Magnetic Boards & Magnets']],
  [[HD, 'Wallpaper'], ['Wallpapers']],
  [[HD, 'Artificial Plants'], ['Artificial Flowers']],
  [[HD, 'Fireplaces'], ['Fireplace Accessories']],
  // Storage & Organisation
  [[ST, 'Storage Basket'], ['Storage Baskets']],
  [[ST, 'Storage Box'], ['Storage Boxes', 'Storage Crates', 'Toy Storage', 'Photo Storage Boxes', 'Jewellery Boxes', 'Jewellery Cases',
    'Clothes & Accessory Storage', 'Garment Covers & Storage']],
  [[ST, 'Coat Stand'], ['Wall Hooks', 'Hallway Hooks & Racks', "Kids' Wall Hooks", 'Umbrella Stands', 'Key Cabinets & Holders']],
  [[ST, 'Drawer Organizer'], ['Cupboard & Drawer Organisers', 'Cable Organisers & Holders']],
  [[ST, 'Storage Rack'], ['Magazine Racks']],
  // Cleaning & Laundry
  [[CL, 'Bins & Bin Bags'], ['Bin Liners', 'Pedal Bins', 'Recycling Bins', 'Waste Bins', 'Indoor Compost Bins', 'Open Top Bins', 'Swing-top Bins',
    'Built-in Bins', 'Bathroom Bins']],
  [[CL, 'Cleaning Brush'], ['Cleaning Brushes', 'Squeegees', 'Dustpans & Brooms']],
  [[CL, 'Laundry Basket'], ['Laundry Baskets & Bins']],
  [[CL, 'Ironing & Clothes Care'], ['Fabric Shavers & Lint Removers', 'Shoehorns']],
  [[CL, 'Clothes Airer'], ['Clothes Airers & Dryers']],
  [[CL, 'Dishwashing'], ['Dish Drying Racks', 'Sink Organisers', 'Washing up bowls', 'Kitchen cleaning', 'Dishwashing & Cleaning']],
  // Home Appliances (the shop's coffee makers, kettles and toasters; not the moulds and pans named after an appliance)
  [[HA, 'Coffee Machine'], ['Coffee Makers', 'Moka Pots', 'Manual Coffee Machines', 'Automatic Coffee Machines', 'Filter Coffee Machines',
    'Electric Coffee Grinders', 'Milk Frothers']],
  [[HA, 'Kettle'], ['Traditional Kettles', 'Kettles']],
  [[HA, 'Toaster'], ['Toasters & Sandwich Makers']],
  [[HA, 'Small Appliances'], ['Small Appliances', 'Sparkling Water Makers']],
  [[HA, 'Air Fryer'], ['Air Fryers']],
  [[HA, 'Fan'], ['Fans']],
  [[HA, 'Humidifier'], ['Air Humidifiers']],
  [[HA, 'Air Purifier'], ['Air Purifiers']],
  [[HA, 'Thermometers & Weather Stations'], ['Thermometers & Hygrometers']],
  // Lighting
  [[LI, 'Lampshade'], ['Lampshades']],
  [[LI, 'Lighting Accessories'], ['Lamp Suspensions & Ceiling Roses']],
  // Out
  [OUT_PAPER, ['Notebooks', 'Ballpoint & Fountain Pens', 'Stationary', 'Planners', 'Themed Journals', 'Notebook Accessories', 'Exercise Books',
    'Sketchbooks', 'School Supplies', 'Greeting Cards', 'Gift boxes & Gift Wrapping Accessories', 'Advent Calendars', 'Self-Adhesive Photo Albums',
    'Slip-in Photo Albums', 'Photo Albums', 'Guest Books & Keepsake Albums', 'Office Accessories', 'Desk Organisers', 'Crumpled Maps', 'Printworks']],
  [OUT_TOY, ['Rattles, Hanging Toys & Teethers', 'Baby Toys', 'Creative Toys', 'Games & Building Blocks', 'Wooden Toys', "Kids' Toys",
    "Kids' Games & Building Blocks", 'Baby Comforters & Plush Toys', 'Baby Playmats', 'Baby bibs', 'Baby Accessories', 'For Babies', 'Changing Mats',
    "Kids' Textiles", "Kids' Aprons & Kitchen Tools", "Kids' Kitchen Accessories", "Kids' Figurines & Decorations", "Kids' Chairs",
    "Kids' Sofas & Beds", "Kids' Zone", 'School Backpacks']],
  [OUT_PET, ['Pet Clothing', 'Leads & Collars', 'Pet Bowls & Pet Food Storage Containers', 'Pet Beds', 'Pet Toys', 'Pet Care']],
  [OUT_PERSONAL, ['Shopping Bags, Baskets & Trolleys', 'Cosmetic Bags', 'Bags & Purses', 'Personal Accessories', 'Umbrellas', 'Travel Bags & Luggage',
    'Backpacks', 'Small Travel Accessories', 'Keyrings', 'Watches', 'Jewellery & Accessories', 'Manicure & Pedicure Accessories',
    'Facial Care Accessories', 'Beauty Accessories', 'Creams & Lotions', 'Soaps', 'Perfumes', 'Shampoos & Conditioners', 'Bath Lotions & Bombs',
    'Antibacterial Gels', 'Phone & Computer Accessories', 'Radios & Speakers', 'Sports & Fitness', 'Car Air Fresheners', 'Valentine\'s Day Gifts',
    'Smoke Alarms & Fire Extinguishers']],
  [OUT_GARDEN, ['Garden Lanterns', 'Garden Planters', 'Garden Decorations', 'Solar Garden lamps', 'Garden Torches', 'Bird Feeders', 'Watering Cans',
    'Balcony Planters', 'Balcony Plant Pots', 'Outdoor Cushions', 'BBQ Accessories', 'Hammocks', 'Picnic Blankets', 'Picnic Baskets & Cool Bags',
    'Plant supports', 'Plant watering globes', 'Camping Accessories', 'Beach & Swim Accessories']],
  [OUT_FOOD, ['Teas', 'Condiments', 'Cleaning Products', 'Laundry Detergents']],
];
const FOLDERS = new Map();
for (const [place, names] of FOLDER_LIST) for (const f of names) {
  const key = f.toLowerCase();
  if (FOLDERS.has(key)) throw new Error(`wk-formadore-uk: folder listed twice: ${f}`);
  FOLDERS.set(key, place);
}
export const FOLDER_COUNT = FOLDERS.size;

const PAPER = /\b(notebooks?|notepads?|planners?|calendars?|pens?|pencils?|stationery|greeting cards?|wrapping paper|toys?|teddy|puzzles?)\b/i;
// In a listed folder only a spare part is left out by its name (a «Filter coffee maker» is a coffee maker).
const SPARE = W(['replacement', 'spare', 'spares', 'spare parts?']);

export const RULES = S.RULES;
export const displayName = S.displayName;
export function classify(args) {
  const folder = String(args.feedCategory || '').trim();
  if (/spare parts?|spare parts & service/i.test(folder)) return { reject: OUT_PART };
  const name = S.displayName(args.name);
  if (!name) return { reject: 'no name' };
  const place = FOLDERS.get(folder.toLowerCase());
  if (typeof place === 'string') return { reject: place };
  if (SERVICE.test(name)) return { reject: 'gift card, protection plan or service' };
  if (SPARE.test(name)) return { reject: OUT_PART };
  // A listed folder decides: «Teddy Bear Bed Linen» is bed linen and «Toy's Delight Mug» (Villeroy & Boch) a mug.
  if (place) return { site: 'hgw', siteCategory: place[0], subcategory: place[1], name };
  // A folder that is not in the list: the name decides, as for the other English HGW shops.
  if (PAPER.test(`${name} ${folder}`)) return { reject: 'stationery, cards or toys (not a home product of HGW)' };
  return S.classify(args);
}
