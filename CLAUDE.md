# Working in gear-world-code

The owner is a beginner on Windows PowerShell 5.1, often on a phone. Replies are in Greek.

## Talking to the owner
- Before any new kind of step, explain in 2-3 simple Greek sentences what it does and why.
- Label every command (owner, 31 Dec 2026, L403): ⚪ ΜΟΝΟ ΑΝΑΓΝΩΣΗ, or 🔴 ΑΛΛΑΖΕΙ ΚΑΤΙ, and 🔀 ΜΠΟΡΕΙ ΠΑΡΑΛΛΗΛΑ (with which) or ⛔ ΜΟΝΗ ΤΗΣ (how it is seen that it finished), with the time it takes. Status marks: ⚪ ΕΝΤΑΞΕΙ, 🔵 ΕΛΑΦΡΥ ΡΙΣΚΟ, 🔴 ΠΡΟΣΟΧΗ, always with the words; no more 🟢 or 🟡. Write "Τρέξε αυτή την εντολή στο PowerShell" right before each command.
- Whenever the owner must open something (a page, a setting), give the direct link.
- Protect the owner from risky moves: say clearly when something is risky, and never run production, D1, deploy or import changes without the exact approval phrase from the owner. Backup first.
- Never ask the owner to find or download files; scripts find them.

## Scripts
- `.ps1` files: UTF-8 with BOM, CRLF (`.gitattributes` keeps bytes as-is). Windows PowerShell 5.1 syntax only: no `??`, ternary, `&&`/`||` pipelines, `ConvertFrom-Json -AsHashtable`, 3-argument `Join-Path`, `-Parallel`.
- Read-only by default. A script that changes anything needs `-Apply` plus `-Approve '<exact phrase>'`, makes a dated backup first, and prints how to roll back.
- Every script writes a report under `$HOME\gear-world-reports\` and copies it to the clipboard.
- Every command ends with a SOUND and a Windows notification (owner, 29 Nov 2026, all chats, L250): `gw-run.ps1` does it after the tool, as the owner's rule of 27 Nov 2026 says: 3 beeps, a voice «Done» and the notification «Gear World – <tool>: ΕΤΟΙΜΟ» (or «… ΣΦΑΛΜΑ», low beeps, «Command stopped.»), always in words too. In a paste with several gw-run steps, give `-NoNotify` to every step except the LAST (a step that stops still notifies). A command that does not go through gw-run ends with `[System.Media.SystemSounds]::Asterisk.Play()`. Never set `GW_NO_NOTIFY` or `GW_NOTIFY_TEST_FILE` in a command for the owner.
- Every command for the owner ends, after the «Αντιγράφηκε στο πρόχειρο…» line, with the notification (owner, 27 Nov 2026, all chats, L240): `$nf = Join-Path $HOME 'gear-world-tools\gw-notify.ps1'; if (Test-Path $nf) { powershell -NoProfile -ExecutionPolicy Bypass -File $nf -Name '<short name>' -Code $c }` (`$c` = the paste's exit code). Add `-Phone` only for long ⛔ commands: imports, price refreshes, backups. The ntfy topic never appears in chat, reports or the repo.
- Give commands as the 3-line pattern in README.md, pinned to a commit SHA (not `main`).
- When it is safe, put as many steps as possible in ONE paste (owner's standing wish): line 3 may run several tools one after another, separated by `;`. Each change still shows its plan first and asks its own approval phrase; say in order which phrases will be asked. Never chain a step that depends on checking the result of the one before.
- Imports of several shops (owner, 8 Nov 2026: "one approval for all, not separately"): one `legacy-import-batch.ps1` run with `-Pairs`, `-Sites` and/or `-Tgw`. First the ⚪ dry run of that same list (checked by Claude), then `-Apply`, which lists everything and asks ONE phrase, `ΕΓΚΡΙΝΩ ALL IMPORTS`; each import still takes its own restore point (lessons L136).
- A whole night's import with ONE phrase (owner, 15 Dec 2026, L323): `tools/overnight-import.ps1 -Apply` asks «ΕΓΚΡΙΝΩ ALL UPDATES ΚΑΙ ALL IMPORTS», then runs ALL UPDATES, the Awin and Daisycon downloads, the dry run and the import of only what passed it with a fresh feed; nothing is imported if ALL UPDATES fails or fewer than half pass. With `-NoUpdates` (no site code changed, the shops' lines already live) it skips ALL UPDATES and asks «ΕΓΚΡΙΝΩ ΛΗΨΕΙΣ ΚΑΙ ALL IMPORTS». Daisycon feeds: `-Currency GBP` only (never `-Country`, which renames the file). With `-Cj`, `-Rakuten`, `-Adtraction` (GB) and `-Linkwise` it also downloads those networks' feeds under the same phrase (L347, the weekly refresh). Claude checks its OVERNIGHT_IMPORT report the next morning.
- A shop whose feed really got smaller (owner, 22 Dec 2026, L354): the downloads keep the old copy below half the rows; after checking the `.part` file and with the owner's decision, `overnight-import.ps1 -AcceptSmaller 'awin:<id>,rakuten:<mid>,cj:<id>'` accepts it, listed in the plan before the phrase.
- Offers and feeds are chat 3's from start to finish (owner, 21 Dec 2026, L346): chat 3 writes promos/promos.js and its tests and gives the site update itself; nothing of it is sent to chat 4.
- A live `update` of a site that has a test address (`*-preview` Worker) ends, in the same paste, with that site's `remove-preview` step and its own phrase, so no test Worker is left running (owner, 29 Oct 2026). Every site tool used that way must have `remove-preview`.
- Updating the 13 sites and the Group page together: `tools/sites-update-all.ps1 -Step apply -Apply`, ONE phrase «ΕΓΚΡΙΝΩ ALL UPDATES» for all of them (owner, 14 Nov 2026, L131). It runs each site tool's own update (and remove-preview) one by one with that tool's phrase and stops at the first failure. With `-KeepGoing` (owner, 16 Dec 2026, L328: "if something goes wrong, go on to the next step") a failed step is written down and the next one runs, each site tool still refusing its own site when it would lose live work (exit 13); the report ends with what was done and what failed (exit 12). `sites-hub-all.ps1 -KeepGoing` passes it on and runs the Hub even after a site failure.
- Never deploy a version that lacks the live one (owner, 15 Nov 2026: "so the map never goes again", L156). Before giving any deploy command (a site, the Group, ALL UPDATES): `git fetch`, read the newest blocks of the plan, and check the new commit contains what is live (`curl https://<site>/api/version`, then `git merge-base --is-ancestor <live> <new>`); if not, merge first. The site tools and `sites-update-all.ps1` refuse such a version themselves (exit 13) and every deploy writes its commit (`--var GW_COMMIT`). Never set the `GW_GUARD_TEST_*` test hooks in a command for the owner.
- Run `tests/run-tests.ps1` locally, then wait for the `checks` workflow (windows-latest, Windows PowerShell 5.1) to pass before giving a command.

## Never commit
Secrets, tokens, `.dev.vars`, Cloudflare account/database/zone IDs, Awin feed data, or customer data. The test runner fails on tokens and UUIDs.

## Lessons
`docs/LESSONS.md` lists past mistakes across the 7 sites. New code must follow it; the TGW QA gate checks it.
