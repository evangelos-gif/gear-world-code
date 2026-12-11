# The Mega Stores prices and ALL UPDATES with ONE phrase (owner, 8 Dec 2026: «Κάνε τα με μια φράση»), for Fri 11 Dec 2026.
# Mega Stores first, so its prices never hide (they keep 24 hours): from 4f70a1f (claude/ogw-followup-merge-1211 on 48fad92,
# the version that went live on Thu 10 Dec, L294): no «best/better» in our texts, «7 checks before you choose» after Cyber
# Monday, Awin in the legal pages (updated 11 December 2026). Then the 13 sites and the Group from 55296e0
# (claude/all-updates-1211 on the live ccc15010, L295): imports keep the product address on the 7 new sites, the 1-hour
# D1 statistics cache, the L107 words (weekly email, retailer campaigns, terms set by the retailer) and the price history
# block (it shows only after «ΕΓΚΡΙΝΩ PRICES WORKER», a separate step); now from 661ba8e/a1a4bd7 (claude/all-updates-1211-words):
# plus the second pass on the words (RU/NL «campaign», «Find the product», «Compare prices», «Our pick», no «shops»).
# Now from a1a4bd7: plus D1 «Currently processing an import job.» = busy database (stale copy or 503, never 500; L298). Every tool refuses by itself a version without the
# live one (L156).
@{
    Title  = 'Τιμές Mega Stores και ALL UPDATES (13 sites + Group)'
    Phrase = 'ΕΓΚΡΙΝΩ ALL UPDATES ΚΑΙ ΤΙΜΕΣ MEGA STORES'
    Plan   = @(
        '1) Mega Stores: νέα feeds της Linkwise για Κωτσόβολο, Public, Sephora, e-shop.gr, ΑΒ (μόνο αρχεία στον υπολογιστή, το παλιό στο _old).'
        '2) Ο κατάλογος του Mega Stores παίρνει μόνο ό,τι άλλαξε (σημείο επαναφοράς πρώτα).'
        '3) Mega Stores: δοκιμαστική διεύθυνση, μετά live με τις νέες τιμές (κρατούν 24 ώρες), μετά σβήσιμο της δοκιμαστικής, ό,τι κι αν έγινε πριν. ΝΕΑ: χωρίς «best/better» στα κείμενά μας, το άρθρο «7 έλεγχοι πριν διαλέξετε» αντί για Black Friday, και το Awin στις σελίδες «How we make money» και απορρήτου.'
        '4) ALL UPDATES: τα 13 sites και το Group ένα-ένα με τα δικά τους εργαλεία (backup και αναφορά το καθένα). ΝΕΑ: το ιστορικό τιμών στη σελίδα προϊόντος (φαίνεται όταν ανέβει και ο Worker τιμών), πιο ελαφριά στατιστικά για τη βάση, και καθαρότερες λέξεις (εβδομαδιαίο email αντί για «deals», «Όροι του καταστήματος» στους κωδικούς). Καμία βάση D1 δεν αλλάζει.'
        'Αν ένα βήμα αποτύχει, τα επόμενα δεν τρέχουν (εκτός από το σβήσιμο της δοκιμαστικής). Επαναφορά: κάθε αναφορά γράφει την προηγούμενη έκδοση (rollback) και η αναφορά του καταλόγου το σημείο επαναφοράς. Το Hub ΔΕΝ αλλάζει εδώ.'
    )
    Steps  = @(
        @{ Name = 'Mega feeds'; Ref = '2aa6e8bf69ae0ee38345ad81b9c6b678ba17fcff'; Tool = 'linkwise-feed-download'; Args = @('-Program', '138,469,13026,11754,12158', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ LINKWISE FEED DOWNLOAD' }
        @{ Name = 'Mega κατάλογος'; Ref = '4f70a1f46fde01a94acb4252ea278dc5c2490ecb'; Tool = 'ogw-site'; Args = @('-Step', 'catalog', '-Program', '138,469,13026,11754,12158', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW' }
        @{ Name = 'Mega preview'; Ref = '4f70a1f46fde01a94acb4252ea278dc5c2490ecb'; Tool = 'ogw-site'; Args = @('-Step', 'preview', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW' }
        @{ Name = 'Mega live'; Ref = '4f70a1f46fde01a94acb4252ea278dc5c2490ecb'; Tool = 'ogw-site'; Args = @('-Step', 'live', '-Apply', '-AfterPreview', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW' }
        @{ Name = 'Mega σβήσιμο preview'; Ref = '4f70a1f46fde01a94acb4252ea278dc5c2490ecb'; Tool = 'ogw-site'; Args = @('-Step', 'remove-preview', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW'; Cleanup = 'Mega preview' }
        @{ Name = 'ALL UPDATES'; Ref = 'a1a4bd788f820db2a0e08703c201e3927e9b94ca'; Tool = 'sites-update-all'; Args = @('-Step', 'apply', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ ALL UPDATES' }
    )
}
