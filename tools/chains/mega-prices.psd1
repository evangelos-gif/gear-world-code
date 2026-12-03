# Mega Stores: the prices of the 5 big Greek Linkwise stores and their catalogue (lessons L226, L227, L228, L265).
# The prices hide by themselves 24 hours after their feed; this job is the one-phrase refresh until the nightly refresh
# (Γ) does it in the cloud. Versions: linkwise-feed-download from 4c8c2b4 (claude/linkwise-dups-1204: b218794 + an old copy
# with duplicates no longer blocks the new feed, L272), ogw-site from 8ac717b
# (claude/no-temu-1203: the live Mega Stores 4afd661 without TEMU, L271; ogw-site refuses itself a version without the live one, L156).
@{
    Title  = 'Mega Stores: νέες τιμές και κατάλογος των 5 ελληνικών καταστημάτων'
    Phrase = 'ΕΓΚΡΙΝΩ MEGA STORES ΤΙΜΕΣ'
    Plan   = @(
        '1) Νέα feeds της Linkwise για Κωτσόβολο, Public, Sephora, e-shop.gr, ΑΒ (μόνο αρχεία στον υπολογιστή, το παλιό στο _old).'
        '2) Ο κατάλογος του Mega Stores παίρνει μόνο ό,τι άλλαξε (σημείο επαναφοράς πρώτα).'
        '3) Mega Stores: δοκιμαστική διεύθυνση, μετά live με τις νέες τιμές (κρατούν 24 ώρες), μετά σβήσιμο της δοκιμαστικής.'
        'Η έκδοση του live χωρίς TEMU: η κάρτα και η σελίδα /us/stores/temu/ βγαίνουν (το πρόγραμμα μας απέρριψε, L271)· τα κουμπιά Amazon μένουν. Το Hub και τα 13 sites ΔΕΝ αλλάζουν εδώ.'
        'Επαναφορά: η αναφορά του live γράφει την προηγούμενη έκδοση (rollback) και η αναφορά του καταλόγου το σημείο επαναφοράς.'
    )
    Steps  = @(
        @{ Name = 'feeds'; Ref = '4c8c2b4898a5b4c5c60e90fc24ea05b363fcc26c'; Tool = 'linkwise-feed-download'; Args = @('-Program', '138,469,13026,11754,12158', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ LINKWISE FEED DOWNLOAD' }
        @{ Name = 'κατάλογος'; Ref = '8ac717b6d447e02e8674a5ba54c2a4a188a319fc'; Tool = 'ogw-site'; Args = @('-Step', 'catalog', '-Program', '138,469,13026,11754,12158', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW' }
        @{ Name = 'preview'; Ref = '8ac717b6d447e02e8674a5ba54c2a4a188a319fc'; Tool = 'ogw-site'; Args = @('-Step', 'preview', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW' }
        @{ Name = 'live'; Ref = '8ac717b6d447e02e8674a5ba54c2a4a188a319fc'; Tool = 'ogw-site'; Args = @('-Step', 'live', '-Apply', '-AfterPreview', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW' }
        @{ Name = 'σβήσιμο preview'; Ref = '8ac717b6d447e02e8674a5ba54c2a4a188a319fc'; Tool = 'ogw-site'; Args = @('-Step', 'remove-preview', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW'; Cleanup = 'preview' }
    )
}
