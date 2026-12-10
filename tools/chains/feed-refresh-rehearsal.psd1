# The nightly feed refresh «Γ» (lessons L266), PHASE 1 = REHEARSAL: the private Worker gear-world-feed-refresh is set
# up (backup of gear-world-awin, its own tables, the Worker, the Awin feed key from the PC's DPAPI file), then checked.
# It never writes to a site database. Version: feed-refresh-setup from abd0c7c (claude/refresh-memory-1210: the Worker of
# phase 2 in REHEARSAL, with the memory fix of L292 of 10 Dec 2026); the tool itself refuses a version that does not
# contain the Worker that runs (L156).
@{
    Title  = 'Νυχτερινή ανανέωση τιμών (Γ): εγκατάσταση σε ΠΡΟΒΑ και έλεγχος'
    Phrase = 'ΕΓΚΡΙΝΩ ΑΝΑΝΕΩΣΗ ΤΙΜΩΝ ΠΡΟΒΑ'
    Plan   = @(
        '1) Backup της βάσης gear-world-awin (σημείο επαναφοράς και αντίγραφο στον υπολογιστή). Οι βάσεις των 13 sites δεν αλλάζουν.'
        '2) Οι 4 πίνακες της πρόβας στη gear-world-awin· οι πωλήσεις δεν αλλάζουν.'
        '3) Ο ιδιωτικός Worker gear-world-feed-refresh σε ΠΡΟΒΑ: μόνο τη νύχτα (01:37–06:37 UTC) διαβάζει τα feeds του Awin και τα 13 sites και γράφει ΜΟΝΟ τι θα άλλαζε. Δεν γράφει ποτέ σε site.'
        '4) Το κλειδί των feeds του Awin από το κρυπτογραφημένο αρχείο του υπολογιστή, με μία δοκιμή στη λίστα των feeds πρώτα.'
        '5) Έλεγχος (μόνο ανάγνωση): Worker, κλειδί, διακόπτης, εκτελέσεις.'
        'Αναίρεση: η αναφορά γράφει πώς (παύση με μία φράση, σβήσιμο του Worker, σημείο επαναφοράς).'
    )
    Steps  = @(
        @{ Name = 'πρόβα'; Ref = 'abd0c7c586212231d47953a88f616a0cfae4ef98'; Tool = 'feed-refresh-setup'; Args = @('-Step', 'apply', '-Apply', '-NoClipboard'); Approve = 'ΕΓΚΡΙΝΩ ΑΝΑΝΕΩΣΗ ΤΙΜΩΝ ΠΡΟΒΑ' }
        @{ Name = 'έλεγχος'; Ref = 'abd0c7c586212231d47953a88f616a0cfae4ef98'; Tool = 'feed-refresh-setup'; Args = @('-Step', 'check', '-NoClipboard') }
    )
}
