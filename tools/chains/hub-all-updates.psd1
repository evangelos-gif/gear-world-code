# Hub and ALL UPDATES of 8 Dec 2026 with ONE phrase (owner, 8 Dec 2026: «Κάνε τα με μια φράση», lessons L265).
# Hub f4569db9 (claude/hub-look-1206: the Christmas strip L286 and the PC home page of 7 Dec, CI 15/15) through its
# own tool: preview, live (after the preview), and the test address deleted whatever happened (Cleanup). Then the 13 sites
# and the Group from 1611bf2d (claude/all-updates-1209: the sites' Christmas strip L284, /deals/ in the sitemap only with
# products, the season banner without «See the deals», D1 sessions L285, checked_at, wave I, the codes of «ΕΓΚΡΙΝΩ
# ΠΡΟΣΦΟΡΕΣ 8/12: 38,40,41,45,48,58»; CI 16/16). Both tools refuse by themselves a version without the live one (L156).
@{
    Title  = 'Hub (λωρίδα Χριστουγέννων, αρχική PC) και ALL UPDATES (13 sites + Group, κωδικοί 8/12)'
    Phrase = 'ΕΓΚΡΙΝΩ HUB ΚΑΙ ALL UPDATES'
    Plan   = @(
        '1) Hub: δοκιμαστική διεύθυνση (gear-world-hub-preview) με τη νέα έκδοση και όλους τους ελέγχους της.'
        '2) Hub live: η λωρίδα Χριστουγέννων (από 9/12, μόνο για χώρα με ημερομηνία που δεν πέρασε, ποτέ Ελλάδα/Κύπρος) και η νέα αρχική στον υπολογιστή.'
        '3) Hub: σβήσιμο της δοκιμαστικής διεύθυνσης, ό,τι κι αν έγινε πριν.'
        '4) ALL UPDATES: τα 13 sites και το Group ένα-ένα με τα δικά τους εργαλεία (backup και αναφορά το καθένα): λωρίδα Χριστουγέννων, κωδικοί Olight, PlayPress, Ecovacs, Weird Fish, Jowissa (από 9/12), Omlet, μπάνερ χωρίς «See the deals», /deals/ στο sitemap μόνο με προϊόντα, D1 sessions (L285). Καμία βάση D1 δεν αλλάζει.'
        'Αν ένα βήμα αποτύχει, τα επόμενα δεν τρέχουν (εκτός από το σβήσιμο της δοκιμαστικής). Επαναφορά: κάθε αναφορά γράφει την προηγούμενη έκδοση (rollback).'
    )
    Steps  = @(
        @{ Name = 'Hub preview'; Ref = 'f4569db9eeccd4702d912aded1ef7b3e889d3b77'; Tool = 'gwh-hub-v2'; Args = @('-Step', 'preview', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ HUB LIGHT PREVIEW' }
        @{ Name = 'Hub live'; Ref = 'f4569db9eeccd4702d912aded1ef7b3e889d3b77'; Tool = 'gwh-hub-v2'; Args = @('-Step', 'live', '-Apply', '-AfterPreview', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ HUB LIGHT LIVE' }
        @{ Name = 'Hub σβήσιμο preview'; Ref = 'f4569db9eeccd4702d912aded1ef7b3e889d3b77'; Tool = 'gwh-hub-v2'; Args = @('-Step', 'remove-preview', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW'; Cleanup = 'Hub preview' }
        @{ Name = 'ALL UPDATES'; Ref = '1611bf2db969f6c7f3d49df02a7f3e5cf5bc9252'; Tool = 'sites-update-all'; Args = @('-Step', 'apply', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ ALL UPDATES' }
    )
}
