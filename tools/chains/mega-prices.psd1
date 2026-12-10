# Mega Stores: the prices of the 5 big Greek Linkwise stores and their catalogue (lessons L226, L227, L228, L265).
# The prices hide by themselves 24 hours after their feed; this job is the one-phrase refresh until the nightly refresh
# (Γ) does it in the cloud. Versions: linkwise-feed-download from ca1319d (claude/linkwise-dups-1204: b218794 + an old copy
# with duplicates no longer blocks the new feed, L273), ogw-site from fc30095 (claude/ogw-perks-1205 on claude/ogw-hero-1205: the live Mega Stores 8ac717b
# without TEMU, L271, plus the search on every page, L278, and the home page that starts with the countdown, L279; ogw-site of
# that version is the same as 8ac717b's and refuses itself a version without the live one, L156), plus a store's own perk, L281;
# now from fa3db42 (claude/ogw-ebay2-1209 on claude/hub-look-1206 e652db4, which contains fc30095 and changes no Mega Stores
# file): the same plus eBay UK next to Amazon on every gift idea (L289); now from 330c057: plus the eBay store
# (its card and /stores/ebay/, L289); now from 48fad92 (claude/ogw-xmas-merge-1210 on the live 330c057): plus the guide
# «Big Christmas gifts» first, «See prices on Joybuy» and «See prices on AliExpress» on the tech ideas (UK only, Awin,
# clickref at most 50; never on a gift card, chair or mouse mat) and a 301 for /stores/ and /guides/ addresses typed with capitals (L294).
@{
    Title  = 'Mega Stores: νέες τιμές και κατάλογος των 5 ελληνικών καταστημάτων'
    Phrase = 'ΕΓΚΡΙΝΩ MEGA STORES ΤΙΜΕΣ'
    Plan   = @(
        '1) Νέα feeds της Linkwise για Κωτσόβολο, Public, Sephora, e-shop.gr, ΑΒ (μόνο αρχεία στον υπολογιστή, το παλιό στο _old).'
        '2) Ο κατάλογος του Mega Stores παίρνει μόνο ό,τι άλλαξε (σημείο επαναφοράς πρώτα).'
        '3) Mega Stores: δοκιμαστική διεύθυνση, μετά live με τις νέες τιμές (κρατούν 24 ώρες), μετά σβήσιμο της δοκιμαστικής.'
        'Η έκδοση: ό,τι είναι live τώρα (χωρίς TEMU, L271) και επιπλέον η αναζήτηση σε κάθε σελίδα (L278) και η αρχική που ξεκινά κατευθείαν με την αντίστροφη μέτρηση για τα Χριστούγεννα (L279), τα δωρεάν μεταφορικά του Tsakiris Mallas στην Ελλάδα ως 31/12 (L281), και τώρα το eBay UK: δίπλα στο Amazon σε κάθε ιδέα δώρου και ως κατάστημα με δική του κάρτα και σελίδα, μόνο για επισκέπτες από UK (L289). ΝΕΑ: ο οδηγός «Μεγάλα χριστουγεννιάτικα δώρα» πρώτος, τα κουμπιά «Δείτε τιμές στο Joybuy» και «στο AliExpress» στις ιδέες τεχνολογίας (μόνο UK), και οι διευθύνσεις με κεφαλαία (π.χ. /stores/eBay/) πάνε στη σωστή σελίδα (L294). Τα κουμπιά Amazon μένουν. Το Hub και τα 13 sites ΔΕΝ αλλάζουν εδώ.'
        'Επαναφορά: η αναφορά του live γράφει την προηγούμενη έκδοση (rollback) και η αναφορά του καταλόγου το σημείο επαναφοράς.'
    )
    Steps  = @(
        @{ Name = 'feeds'; Ref = '2aa6e8bf69ae0ee38345ad81b9c6b678ba17fcff'; Tool = 'linkwise-feed-download'; Args = @('-Program', '138,469,13026,11754,12158', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ LINKWISE FEED DOWNLOAD' }
        @{ Name = 'κατάλογος'; Ref = '48fad92f2f3f14dffb737e3da884ed25d30518a7'; Tool = 'ogw-site'; Args = @('-Step', 'catalog', '-Program', '138,469,13026,11754,12158', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW' }
        @{ Name = 'preview'; Ref = '48fad92f2f3f14dffb737e3da884ed25d30518a7'; Tool = 'ogw-site'; Args = @('-Step', 'preview', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW' }
        @{ Name = 'live'; Ref = '48fad92f2f3f14dffb737e3da884ed25d30518a7'; Tool = 'ogw-site'; Args = @('-Step', 'live', '-Apply', '-AfterPreview', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW' }
        @{ Name = 'σβήσιμο preview'; Ref = '48fad92f2f3f14dffb737e3da884ed25d30518a7'; Tool = 'ogw-site'; Args = @('-Step', 'remove-preview', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW'; Cleanup = 'preview' }
    )
}
