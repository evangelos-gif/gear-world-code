# Mega Stores: the prices of the 5 big Greek Linkwise stores and their catalogue (lessons L226, L227, L228, L265).
# The prices hide by themselves 24 hours after their feed; this job is the one-phrase refresh until the nightly refresh
# (Γ) does it in the cloud. Versions: linkwise-feed-download from b218794 (claude/big-1130), ogw-site from 4afd661
# (claude/xmas-amazon-13, contains the live Mega Stores 16fff2e; ogw-site refuses itself a version without the live one, L156).
@{
    Title  = 'Mega Stores: νέες τιμές και κατάλογος των 5 ελληνικών καταστημάτων'
    Phrase = 'ΕΓΚΡΙΝΩ MEGA STORES ΤΙΜΕΣ'
    Plan   = @(
        '1) Νέα feeds της Linkwise για Κωτσόβολο, Public, Sephora, e-shop.gr, ΑΒ (μόνο αρχεία στον υπολογιστή, το παλιό στο _old).'
        '2) Ο κατάλογος του Mega Stores παίρνει μόνο ό,τι άλλαξε (σημείο επαναφοράς πρώτα).'
        '3) Mega Stores: δοκιμαστική διεύθυνση, μετά live με τις νέες τιμές (κρατούν 24 ώρες), μετά σβήσιμο της δοκιμαστικής.'
        'Ίδια έκδοση κώδικα με το live· τα κουμπιά Amazon μένουν. Το Hub και τα 13 sites ΔΕΝ αλλάζουν.'
        'Επαναφορά: η αναφορά του live γράφει την προηγούμενη έκδοση (rollback) και η αναφορά του καταλόγου το σημείο επαναφοράς.'
    )
    Steps  = @(
        @{ Name = 'feeds'; Ref = 'b218794f84ab8810aba8dd5404244baf30834896'; Tool = 'linkwise-feed-download'; Args = @('-Program', '138,469,13026,11754,12158', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ LINKWISE FEED DOWNLOAD' }
        @{ Name = 'κατάλογος'; Ref = '4afd661c143723cbbdc308c42b43682323768955'; Tool = 'ogw-site'; Args = @('-Step', 'catalog', '-Program', '138,469,13026,11754,12158', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW' }
        @{ Name = 'preview'; Ref = '4afd661c143723cbbdc308c42b43682323768955'; Tool = 'ogw-site'; Args = @('-Step', 'preview', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW' }
        @{ Name = 'live'; Ref = '4afd661c143723cbbdc308c42b43682323768955'; Tool = 'ogw-site'; Args = @('-Step', 'live', '-Apply', '-AfterPreview', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW' }
        @{ Name = 'σβήσιμο preview'; Ref = '4afd661c143723cbbdc308c42b43682323768955'; Tool = 'ogw-site'; Args = @('-Step', 'remove-preview', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ;ΕΓΚΡΙΝΩ OGW PREVIEW;ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS;ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW'; Cleanup = 'preview' }
    )
}
