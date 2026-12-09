# ALL UPDATES and the Mega Stores prices of Wed 9 Dec 2026 morning with ONE phrase (owner, 8 Dec 2026: «Κάνε τα με μια φράση»,
# 9 Dec 00:15: «ALL UPDATES ετοίμασε για αύριο πρωί», lessons L265). The 13 sites and the Group from 73f3cc37
# (claude/all-updates-1209 = claude/wave-j-1209 7285b4e1 of chat 3: Wave J1 lines L288 and the import hide guard L287,
# the -PaidPlan of ZGW 04c52e7b, on the live 1611bf2d; plus the fixed L156 test of sites-update-all). Then the Mega
# Stores prices as in mega-prices.psd1 (Greek prices hide 24 hours after their feed: the run of 8 Dec 11:30 ends 9 Dec
# ~11:30). Both tools refuse by themselves a version without the live one (L156).
@{
    Title  = 'ALL UPDATES (13 sites + Group, Wave J1 της 3) και τιμές Mega Stores'
    Phrase = 'ΕΓΚΡΙΝΩ ALL UPDATES ΚΑΙ ΤΙΜΕΣ MEGA STORES'
    Plan   = @(
        '1) ALL UPDATES: τα 13 sites και το Group ένα-ένα με τα δικά τους εργαλεία (backup και αναφορά το καθένα): οι νέες γραμμές χωρών της 3 (Wave J1: Banden NL στο Car, Gigasport, FitBalance, Trainershop, Padeldiscount στο Sporty) και ο φύλακας L287 για τις εισαγωγές. Καμία βάση D1 δεν αλλάζει· τα προϊόντα των νέων γραμμών τα βάζει μετά η 3.'
        '2) Mega Stores: νέα feeds της Linkwise για Κωτσόβολο, Public, Sephora, e-shop.gr, ΑΒ (μόνο αρχεία στον υπολογιστή, το παλιό στο _old).'
        '3) Ο κατάλογος του Mega Stores παίρνει μόνο ό,τι άλλαξε (σημείο επαναφοράς πρώτα).'
        '4) Mega Stores: δοκιμαστική διεύθυνση, μετά live με τις νέες τιμές (κρατούν 24 ώρες), μετά σβήσιμο της δοκιμαστικής, ό,τι κι αν έγινε πριν.'
        'Αν ένα βήμα αποτύχει, τα επόμενα δεν τρέχουν (εκτός από το σβήσιμο της δοκιμαστικής). Επαναφορά: κάθε αναφορά γράφει την προηγούμενη έκδοση (rollback) και η αναφορά του καταλόγου το σημείο επαναφοράς. Το Hub ΔΕΝ αλλάζει εδώ.'
    )
    Steps  = @(
        @{ Name = 'ALL UPDATES'; Ref = '73f3cc37ef765397efc4cac33bc6e4f5c6603c3c'; Tool = 'sites-update-all'; Args = @('-Step', 'apply', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ ALL UPDATES' }
        @{ Name = 'Mega feeds'; Ref = 'ca1319d7022c81a93c77aafd67468bb8bf9bff6e'; Tool = 'linkwise-feed-download'; Args = @('-Program', '138,469,13026,11754,12158', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ LINKWISE FEED DOWNLOAD' }
        @{ Name = 'Mega κατάλογος'; Ref = 'fc30095855c172303310e9b87b343e66529a1650'; Tool = 'ogw-site'; Args = @('-Step', 'catalog', '-Program', '138,469,13026,11754,12158', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW' }
        @{ Name = 'Mega preview'; Ref = 'fc30095855c172303310e9b87b343e66529a1650'; Tool = 'ogw-site'; Args = @('-Step', 'preview', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW' }
        @{ Name = 'Mega live'; Ref = 'fc30095855c172303310e9b87b343e66529a1650'; Tool = 'ogw-site'; Args = @('-Step', 'live', '-Apply', '-AfterPreview', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW' }
        @{ Name = 'Mega σβήσιμο preview'; Ref = 'fc30095855c172303310e9b87b343e66529a1650'; Tool = 'ogw-site'; Args = @('-Step', 'remove-preview', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW'; Cleanup = 'Mega preview' }
    )
}
