# The Hub and the Mega Stores prices of Wed 9 Dec 2026 evening with ONE phrase (owner, 8 Dec 2026: «Κάνε τα με μια φράση»,
# lessons L265; chat 1, 9 Dec 11:30: Hub and mega-prices again at the end, so the Greek prices hold until Thursday evening).
# Hub a1149e0e (claude/hub-look-1206 = f4569db9, the Christmas strip L286 and the PC home page, plus the gift guide prices
# of 9 Dec 2026: 0 PRICE, 0 OLD, 0 NOTICE, L109, and the Hub CI job on the test clock) through its own tool: preview, live after the preview, and the test
# address deleted whatever happened (Cleanup). Then exactly the steps of mega-prices.psd1. Both tools refuse by themselves
# a version without the live one (L156).
@{
    Title  = 'Hub (λωρίδα Χριστουγέννων, αρχική PC, νέες τιμές οδηγών δώρων) και τιμές Mega Stores'
    Phrase = 'ΕΓΚΡΙΝΩ HUB ΚΑΙ ΤΙΜΕΣ MEGA STORES'
    Plan   = @(
        '1) Hub: δοκιμαστική διεύθυνση (gear-world-hub-preview) με τη νέα έκδοση και όλους τους ελέγχους της.'
        '2) Hub live: η λωρίδα Χριστουγέννων (μόνο για χώρα με ημερομηνία που δεν πέρασε, ποτέ Ελλάδα/Κύπρος), η νέα αρχική στον υπολογιστή και οι οδηγοί δώρων με τις τιμές που δείχνουν σήμερα τα sites (4 νέα προϊόντα).'
        '3) Hub: σβήσιμο της δοκιμαστικής διεύθυνσης, ό,τι κι αν έγινε πριν.'
        '4) Mega Stores: νέα feeds της Linkwise για Κωτσόβολο, Public, Sephora, e-shop.gr, ΑΒ (μόνο αρχεία στον υπολογιστή, το παλιό στο _old).'
        '5) Ο κατάλογος του Mega Stores παίρνει μόνο ό,τι άλλαξε (σημείο επαναφοράς πρώτα).'
        '6) Mega Stores: δοκιμαστική διεύθυνση, μετά live με τις νέες τιμές (κρατούν 24 ώρες), μετά σβήσιμο της δοκιμαστικής, ό,τι κι αν έγινε πριν.'
        'Αν ένα βήμα αποτύχει, τα επόμενα δεν τρέχουν (εκτός από το σβήσιμο κάθε δοκιμαστικής). Επαναφορά: κάθε αναφορά γράφει την προηγούμενη έκδοση (rollback). Τα 13 sites ΔΕΝ αλλάζουν εδώ.'
    )
    Steps  = @(
        @{ Name = 'Hub preview'; Ref = 'a1149e0e17af512141fd6e393da4805377834ff7'; Tool = 'gwh-hub-v2'; Args = @('-Step', 'preview', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ HUB LIGHT PREVIEW' }
        @{ Name = 'Hub live'; Ref = 'a1149e0e17af512141fd6e393da4805377834ff7'; Tool = 'gwh-hub-v2'; Args = @('-Step', 'live', '-Apply', '-AfterPreview', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ HUB LIGHT LIVE' }
        @{ Name = 'Hub σβήσιμο preview'; Ref = 'a1149e0e17af512141fd6e393da4805377834ff7'; Tool = 'gwh-hub-v2'; Args = @('-Step', 'remove-preview', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW'; Cleanup = 'Hub preview' }
        @{ Name = 'Mega feeds'; Ref = 'ca1319d7022c81a93c77aafd67468bb8bf9bff6e'; Tool = 'linkwise-feed-download'; Args = @('-Program', '138,469,13026,11754,12158', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ LINKWISE FEED DOWNLOAD' }
        @{ Name = 'Mega κατάλογος'; Ref = 'fc30095855c172303310e9b87b343e66529a1650'; Tool = 'ogw-site'; Args = @('-Step', 'catalog', '-Program', '138,469,13026,11754,12158', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW' }
        @{ Name = 'Mega preview'; Ref = 'fc30095855c172303310e9b87b343e66529a1650'; Tool = 'ogw-site'; Args = @('-Step', 'preview', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW' }
        @{ Name = 'Mega live'; Ref = 'fc30095855c172303310e9b87b343e66529a1650'; Tool = 'ogw-site'; Args = @('-Step', 'live', '-Apply', '-AfterPreview', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW' }
        @{ Name = 'Mega σβήσιμο preview'; Ref = 'fc30095855c172303310e9b87b343e66529a1650'; Tool = 'ogw-site'; Args = @('-Step', 'remove-preview', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW'; Cleanup = 'Mega preview' }
    )
}
