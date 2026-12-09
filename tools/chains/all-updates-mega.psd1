# ALL UPDATES and the Mega Stores prices with ONE phrase (owner, 8 Dec 2026: «Κάνε τα με μια φράση»), for Thu 10 Dec 2026
# 16:30. The 13 sites and the Group from 450e07ec (claude/iqueens-gr-1209 of chat 4: the iQueens GR code QNSFLASH10 in the
# Greek view of WGW only, through Linkwise, until 16 Dec 2026 22:00 Greek time, L290; on the live 73f3cc37, CI 16/16). Then
# the Mega Stores prices as in mega-prices.psd1, from 330c057 (eBay UK on every idea and as a store, L289). Both tools refuse by themselves a version
# without the live one (L156).
@{
    Title  = 'ALL UPDATES (13 sites + Group, κωδικός iQueens) και τιμές Mega Stores (με eBay UK)'
    Phrase = 'ΕΓΚΡΙΝΩ ALL UPDATES ΚΑΙ ΤΙΜΕΣ MEGA STORES'
    Plan   = @(
        '1) ALL UPDATES: τα 13 sites και το Group ένα-ένα με τα δικά τους εργαλεία (backup και αναφορά το καθένα): ο κωδικός iQueens QNSFLASH10 (επιπλέον 10% σε επιλεγμένα, ως 16/12 22:00 ώρα Ελλάδας) μόνο στην ελληνική όψη του womensgearworld.com. Καμία βάση D1 δεν αλλάζει.'
        '2) Mega Stores: νέα feeds της Linkwise για Κωτσόβολο, Public, Sephora, e-shop.gr, ΑΒ (μόνο αρχεία στον υπολογιστή, το παλιό στο _old).'
        '3) Ο κατάλογος του Mega Stores παίρνει μόνο ό,τι άλλαξε (σημείο επαναφοράς πρώτα).'
        '4) Mega Stores: δοκιμαστική διεύθυνση, μετά live με τις νέες τιμές (κρατούν 24 ώρες) και το eBay ως κατάστημα (κάρτα στην αρχική και σελίδα /stores/ebay/), μετά σβήσιμο της δοκιμαστικής, ό,τι κι αν έγινε πριν.'
        'Αν ένα βήμα αποτύχει, τα επόμενα δεν τρέχουν (εκτός από το σβήσιμο της δοκιμαστικής). Επαναφορά: κάθε αναφορά γράφει την προηγούμενη έκδοση (rollback) και η αναφορά του καταλόγου το σημείο επαναφοράς. Το Hub ΔΕΝ αλλάζει εδώ.'
    )
    Steps  = @(
        @{ Name = 'ALL UPDATES'; Ref = '450e07ec9bd5d2a27c91aad91b7864a623bb10dd'; Tool = 'sites-update-all'; Args = @('-Step', 'apply', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ ALL UPDATES' }
        @{ Name = 'Mega feeds'; Ref = 'ca1319d7022c81a93c77aafd67468bb8bf9bff6e'; Tool = 'linkwise-feed-download'; Args = @('-Program', '138,469,13026,11754,12158', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ LINKWISE FEED DOWNLOAD' }
        @{ Name = 'Mega κατάλογος'; Ref = '330c0576926cd99bb4b3ceb5fe6301cfe2607e3a'; Tool = 'ogw-site'; Args = @('-Step', 'catalog', '-Program', '138,469,13026,11754,12158', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW' }
        @{ Name = 'Mega preview'; Ref = '330c0576926cd99bb4b3ceb5fe6301cfe2607e3a'; Tool = 'ogw-site'; Args = @('-Step', 'preview', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW' }
        @{ Name = 'Mega live'; Ref = '330c0576926cd99bb4b3ceb5fe6301cfe2607e3a'; Tool = 'ogw-site'; Args = @('-Step', 'live', '-Apply', '-AfterPreview', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW' }
        @{ Name = 'Mega σβήσιμο preview'; Ref = '330c0576926cd99bb4b3ceb5fe6301cfe2607e3a'; Tool = 'ogw-site'; Args = @('-Step', 'remove-preview', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW'; Cleanup = 'Mega preview' }
    )
}
