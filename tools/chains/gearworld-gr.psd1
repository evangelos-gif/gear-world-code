# gearworld.gr, the Greek page of Gear World (lessons L293; owner 10 Dec 2026: "thelo to GR live" and «ΕΓΚΡΙΝΩ GEARWORLD.GR
# LIVE ... tora an ine etoimo»). The Hub Worker gear-world-hub from a67d784 (claude/gearworld-gr-1210 on 330c0576,
# whose Hub files are exactly the live ones of live-baseline.txt, 9 Dec 2026 16:54): test address, live only after a clean
# preview of this version, then gearworld.gr and www.gearworld.gr on the Worker (Custom Domains, with the Hub's own two),
# and the test address always goes. The D1, the 13 sites, Mega Stores and gwh-sitemap do not change.
@{
    Title  = 'gearworld.gr: η ελληνική σελίδα του Gear World live'
    Phrase = 'ΕΓΚΡΙΝΩ GEARWORLD.GR LIVE'
    Plan   = @(
        '1) Δοκιμαστική διεύθυνση του Hub με τη νέα έκδοση και έλεγχος της ελληνικής σελίδας (ελληνικά από τον server, canonical gearworld.gr, μόνο «Gear World»).'
        '2) Live του gearworldhub.com μόνο μετά από καθαρό έλεγχο: backup (zip) του φακέλου του Hub και αριθμός της ζωντανής έκδοσης πρώτα. Το gearworldhub.com μένει ίδιο, παίρνει μόνο τα hreflang και το /gr/ που στέλνει στο gearworld.gr.'
        '3) Τα gearworld.gr και www.gearworld.gr συνδέονται με τον Worker του Hub (μαζί με τα δύο δικά του, gearworldhub.com και www), και έλεγχος ότι το https://gearworld.gr ανοίγει στα ελληνικά.'
        '4) Η δοκιμαστική διεύθυνση σβήνεται πάντα στο τέλος.'
        'Η D1, τα 13 sites, το Mega Stores και ο gwh-sitemap ΔΕΝ αλλάζουν. Επαναφορά: η αναφορά του live γράφει την προηγούμενη έκδοση (rollback) και η αναφορά του gr-domain πώς βγαίνει το gearworld.gr.'
    )
    Steps  = @(
        @{ Name = 'preview'; Ref = 'a67d78465311d37d2130a42d1166079e6ff7fa09'; Tool = 'gwh-hub-v2'; Args = @('-Step', 'preview', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ HUB GR PREVIEW;ΕΓΚΡΙΝΩ HUB GR LIVE;ΕΓΚΡΙΝΩ HUB GR DOMAIN;ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW' }
        @{ Name = 'live'; Ref = 'a67d78465311d37d2130a42d1166079e6ff7fa09'; Tool = 'gwh-hub-v2'; Args = @('-Step', 'live', '-Apply', '-AfterPreview', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ HUB GR PREVIEW;ΕΓΚΡΙΝΩ HUB GR LIVE;ΕΓΚΡΙΝΩ HUB GR DOMAIN;ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW' }
        @{ Name = 'gearworld.gr'; Ref = 'a67d78465311d37d2130a42d1166079e6ff7fa09'; Tool = 'gwh-hub-v2'; Args = @('-Step', 'gr-domain', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ HUB GR PREVIEW;ΕΓΚΡΙΝΩ HUB GR LIVE;ΕΓΚΡΙΝΩ HUB GR DOMAIN;ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW' }
        @{ Name = 'σβήσιμο preview'; Ref = 'a67d78465311d37d2130a42d1166079e6ff7fa09'; Tool = 'gwh-hub-v2'; Args = @('-Step', 'remove-preview', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ HUB GR PREVIEW;ΕΓΚΡΙΝΩ HUB GR LIVE;ΕΓΚΡΙΝΩ HUB GR DOMAIN;ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW'; Cleanup = 'preview' }
    )
}
