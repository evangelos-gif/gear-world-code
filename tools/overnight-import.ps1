<#
.SYNOPSIS
  A whole night's import with ONE approval (owner, 15 Dec 2026, lessons L323: «Με μια φράση, δεν μπορώ να είμαι στο PC
  waiting»): ALL UPDATES, the feed downloads, the dry run and the import, one after another, while nobody watches.

.DESCRIPTION
  Without -Apply: READ-ONLY. Shows the five steps and the checks that replace the owner at the PC. Changes nothing.
  With -Apply: the same plan, then ONE phrase: ΕΓΚΡΙΝΩ ALL UPDATES ΚΑΙ ALL IMPORTS (with -NoUpdates: ΕΓΚΡΙΝΩ ΛΗΨΕΙΣ ΚΑΙ
  ALL IMPORTS). Each step then runs with its own
  tool, which keeps its own backup or restore point and its own report; this script gives each tool its phrase, as
  sites-update-all.ps1 does for the site tools and legacy-import-batch.ps1 for the import tools.
    1. sites-update-all.ps1 -Step apply: the 13 sites and the Group from this version (it refuses a version that lacks
       the live one, L156). If it does not end with exit 0, NOTHING is imported: the delivery lines of the shops outside
       the UK must be live first (L165, L194). -NoUpdates leaves this step out, for a night whose shops already have
       their lines live and whose version changes no site (the sites must already run a version with these shops).
    2. awin-feed-download.ps1 for -Advertiser (fresh Awin feeds).
    3. daisycon-feed-download.ps1 for -Daisycon, -Currency GBP (fresh Daisycon feeds, the UK one in pounds), saved as
       DAISYCON_<programme>.csv.gz, the name the sites' sources.json read. Not -Country: that adds "_GB" to the name, and
       on 15 Dec 2026 the 13 Tradeinn shops were left out because their sources still pointed at the older files (L323).
       Then, with the same phrase (lessons L347, the weekly refresh of 21 Dec 2026: «with one phrase, I cannot wait at the
       PC»), the other networks: cj-feed-download.ps1 for -Cj, rakuten-feed-download.ps1 for -Rakuten,
       adtraction-feed-download.ps1 -Step download -Market GB for -Adtraction and linkwise-feed-download.ps1 for -Linkwise,
       each with its own backup of the old copy (the tools move it to _old\<time>\ and keep it when a new one is too small).
       With -IdsFromPairs (lessons L353, 22 Dec 2026: 48 of 108 Awin numbers typed by hand next to the pairs were wrong and
       84 shops stayed out) the download lists come from the rules of the -Pairs themselves (tools/pairs-feed-ids.mjs, read
       only): the network and id of each rule and the files it reads. A pair whose rule reads a file no downloader of the
       night writes (a "<id>-retail-en_GB" file, a Daisycon file per country) is named in the plan and stays out.
       It reads the shops of -Sites too (lessons L369): their networks and numbers from sites/<site>/sources.json, and each
       Daisycon programme in its shop's own currency or for its own country. -Sites 'file:<path>' reads them from a file.
       -AcceptSmaller 'awin:131578,rakuten:44648,cj:5030015' (lessons L354, 22 Dec 2026): the shops whose smaller feed the
       owner accepts because the shop really has fewer products now (Princess Polly 14,376 of 32,848, Narwal 28 of 132,
       Karcher 489 of 1,037 after the Christmas season). Without it a download with less than half the rows keeps the
       old copy, the shop's feed stays old and the shop stays out. The plan lists them before the phrase.
    4. legacy-import-batch.ps1 WITHOUT -Apply: the dry run of -Pairs and -Sites (each new-engine shop on its own, so one
       shop's problem leaves out only that shop).
    5. legacy-import-batch.ps1 -Apply: only the pairs and shops whose dry run ended with exit 0 and, for the new-engine
       shops, whose feed file was downloaded in the last -FreshHours hours (L236; the older sites' pairs check it
       themselves). If fewer than half pass, nothing is imported.
  Report: <home>\gear-world-reports\OVERNIGHT_IMPORT_<time>.txt (copied to the clipboard): every step's exit, what was
  imported and what was left out and why. The full reports of every step stay in the same folder.
#>
param(
    [string]$Advertiser = '',
    [string]$Daisycon = '',
    [string]$DaisyconCurrency = 'GBP',
    [string]$Cj = '',
    [string]$Rakuten = '',
    [string]$Adtraction = '',
    [string]$Linkwise = '',
    [switch]$NoUpdates,
    [string]$Pairs = 'none',
    [switch]$IdsFromPairs,
    [string]$AcceptSmaller = '',
    [string]$Sites = '',
    [int]$FreshHours = 30,
    [switch]$PaidPlan,
    [string]$Archive = '',
    [switch]$Apply,
    [string]$Approve = '',
    [string]$OutDir = '',
    [string]$ToolDir = '',
    [switch]$NoClipboard
)

$ErrorActionPreference = 'Stop'
$Phrase = 'ΕΓΚΡΙΝΩ ALL UPDATES ΚΑΙ ALL IMPORTS'
# Without the site update the phrase says what is left: the downloads and the imports.
if ($NoUpdates) { $Phrase = 'ΕΓΚΡΙΝΩ ΛΗΨΕΙΣ ΚΑΙ ALL IMPORTS' }
if (-not $OutDir) { $OutDir = Join-Path $HOME 'gear-world-reports' }
if (-not $ToolDir) { $ToolDir = $PSScriptRoot }
if (-not $Archive) { $Archive = Join-Path (Join-Path $HOME 'Downloads') 'GW_AWIN_BULK_ARCHIVE' }
if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss_fff'

$L = New-Object System.Collections.Generic.List[string]
function Say([string]$text, [string]$color = '') {
    $L.Add($text)
    if ($color) { Write-Host $text -ForegroundColor $color } else { Write-Host $text }
}

function Finish([int]$code) {
    $file = Join-Path $OutDir ('OVERNIGHT_IMPORT_{0}.txt' -f $stamp)
    $text = $L -join "`r`n"
    [System.IO.File]::WriteAllText($file, $text, (New-Object System.Text.UTF8Encoding($true)))
    if (-not $NoClipboard) { try { Set-Clipboard -Value $text } catch { } }
    Write-Host ''
    Write-Host ('Η αναφορά γράφτηκε: {0}' -f $file)
    if (-not $NoClipboard) { Write-Host 'Αντιγράφηκε στο πρόχειρο.' -ForegroundColor Green }
    exit $code
}

# Normalise an approval phrase: no accents, upper case, single spaces; Latin "EGKRINO" also accepted.
function Normalize-Phrase([string]$s) {
    $d = ([string]$s).Normalize([System.Text.NormalizationForm]::FormD)
    $sb = New-Object System.Text.StringBuilder
    foreach ($ch in $d.ToCharArray()) {
        if ([System.Globalization.CharUnicodeInfo]::GetUnicodeCategory($ch) -ne [System.Globalization.UnicodeCategory]::NonSpacingMark) { [void]$sb.Append($ch) }
    }
    $t = ($sb.ToString().ToUpperInvariant() -replace '\s+', ' ').Trim()
    return ($t -replace '^EGKRINO ', 'ΕΓΚΡΙΝΩ ')
}

# The comma lists, checked (numbers only), so a typo stops here and not at 3 in the morning.
function Split-Ids([string]$s, [string]$what) {
    $out = @()
    foreach ($x in ($s -split ',')) {
        $t = $x.Trim()
        if (-not $t) { continue }
        if ($t -notmatch '^[0-9]{2,10}$') { Say ('Λάθος αριθμός στο {0}: {1}' -f $what, $x) 'Red'; Finish 2 }
        $out += $t
    }
    return $out
}
$awinIds = @(Split-Ids $Advertiser '-Advertiser')
$daisyIds = @(Split-Ids $Daisycon '-Daisycon')
$cjIds = @(Split-Ids $Cj '-Cj')
$rakutenIds = @(Split-Ids $Rakuten '-Rakuten')
$adtractionIds = @(Split-Ids $Adtraction '-Adtraction')
$linkwiseIds = @(Split-Ids $Linkwise '-Linkwise')

# -IdsFromPairs (L353): the download lists from the rules of the pairs (read-only helper), added to any typed list.
$otherPairs = @()
$daisyGroups = @()
if ($IdsFromPairs) {
    if ((-not $Pairs -or $Pairs -eq 'none') -and -not $Sites) { Say '-IdsFromPairs θέλει και -Pairs ή -Sites. Τίποτα δεν άλλαξε.' 'Red'; Finish 2 }
    $helper = Join-Path $PSScriptRoot 'pairs-feed-ids.mjs'
    $idsText = ''
    $sitesArg = 'none'
    if ($Sites) { $sitesArg = $Sites }
    try { $idsText = (& node $helper '--pairs' $Pairs '--archive' $Archive '--root' (Split-Path -Parent $PSScriptRoot) '--sites' $sitesArg) -join '' } catch { $idsText = '' }
    if ($LASTEXITCODE -ne 0 -or -not $idsText) { Say 'Δεν βγήκαν οι λίστες λήψης από τα ζεύγη (L353). Τίποτα δεν άλλαξε.' 'Red'; Finish 2 }
    $ids = $idsText | ConvertFrom-Json
    foreach ($x in @($ids.awin)) { if ($awinIds -notcontains [string]$x) { $awinIds += [string]$x } }
    foreach ($x in @($ids.daisycon)) { if ($daisyIds -notcontains [string]$x) { $daisyIds += [string]$x } }
    foreach ($x in @($ids.cj)) { if ($cjIds -notcontains [string]$x) { $cjIds += [string]$x } }
    foreach ($x in @($ids.rakuten)) { if ($rakutenIds -notcontains [string]$x) { $rakutenIds += [string]$x } }
    foreach ($x in @($ids.adtraction)) { if ($adtractionIds -notcontains [string]$x) { $adtractionIds += [string]$x } }
    foreach ($x in @($ids.linkwise)) { if ($linkwiseIds -notcontains [string]$x) { $linkwiseIds += [string]$x } }
    $otherPairs = @($ids.other | Where-Object { $_ })
    # L369: the Daisycon programmes of the new-engine shops, each in its shop's own currency or for its own country.
    foreach ($g in @($ids.daisyconGroups | Where-Object { $_ })) { $daisyGroups += @{ currency = [string]$g.currency; country = [string]$g.country; ids = @($g.ids | ForEach-Object { [string]$_ }) } }
}

# -AcceptSmaller 'awin:131578,rakuten:44648,cj:5030015' (L354): the owner's decision that these shops' smaller feed is
# right; each download tool gets its own numbers.
$acceptAwin = @(); $acceptCj = @(); $acceptRakuten = @(); $acceptLinkwise = @(); $acceptNames = @()
foreach ($x in ($AcceptSmaller -split ',')) {
    $t = $x.Trim().ToLower()
    if (-not $t) { continue }
    if ($t -notmatch '^(awin|cj|rakuten|linkwise):([0-9]{2,12})$') { Say ('Λάθος στο -AcceptSmaller: {0} (γράφεται awin:<αριθμός>, cj:<αριθμός>, rakuten:<αριθμός> ή linkwise:<αριθμός>). Τίποτα δεν άλλαξε.' -f $x) 'Red'; Finish 2 }
    $net = $Matches[1]; $num = $Matches[2]
    if ($net -eq 'awin') { $acceptAwin += $num; $inList = ($awinIds -contains $num) }
    elseif ($net -eq 'cj') { $acceptCj += $num; $inList = ($cjIds -contains $num) }
    elseif ($net -eq 'linkwise') { $acceptLinkwise += $num; $inList = ($linkwiseIds -contains $num) }
    else { $acceptRakuten += $num; $inList = ($rakutenIds -contains $num) }
    if ($inList) { $acceptNames += ('{0} {1}' -f $net, $num) } else { $acceptNames += ('{0} {1} (δεν είναι στη λίστα λήψης απόψε)' -f $net, $num) }
}

# -Sites 'sgw:20372+86257,tgw:62773' -> one entry per shop ('sgw:20372', 'sgw:86257', 'tgw:62773').
# -Sites 'file:tools/massive/x.txt' (L369): one or more entries per line, '#' starts a comment.
$siteEntries = @()
$sitesText = $Sites
if ($Sites -match '^file:(.+)$') {
    $sf = $Matches[1].Trim()
    if (-not [System.IO.Path]::IsPathRooted($sf)) { $sf = Join-Path (Split-Path -Parent $PSScriptRoot) $sf }
    if (-not (Test-Path -LiteralPath $sf)) { Say ('Δεν υπάρχει το αρχείο του -Sites: {0}. Τίποτα δεν άλλαξε.' -f $sf) 'Red'; Finish 2 }
    $sitesText = (@([System.IO.File]::ReadAllLines($sf) | ForEach-Object { ($_ -split '#')[0].Trim() } | Where-Object { $_ })) -join ','
}
foreach ($e in ($sitesText -split ',')) {
    $t = $e.Trim().ToLower()
    if (-not $t) { continue }
    if ($t -notmatch '^(agw|pgw|sgw|vgw|bgw|zgw|tgw):[0-9]{2,9}(\+[0-9]{2,9})*$') { Say ('Λάθος site:καταστήματα στο -Sites: {0}' -f $e) 'Red'; Finish 2 }
    $p = $t -split ':'
    foreach ($id in ($p[1] -split '\+')) { $siteEntries += ('{0}:{1}' -f $p[0], $id) }
}

# The newest feed file of a new-engine shop in the archive (Awin AWIN_<id>_<feed>.csv.gz or, in the Google format (L402),
# <id>-retail-<language>_<country>.csv.gz, or DAISYCON_, CJ_, RAKUTEN_,
# LINKWISE_ or ADTRACTION_<id>.csv.gz, L347).
function Get-FeedTime([string]$id) {
    if (-not (Test-Path -LiteralPath $Archive)) { return $null }
    $files = @(Get-ChildItem -LiteralPath $Archive -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -match ('^(AWIN_{0}_[0-9]+|{0}-retail-[A-Za-z0-9_-]+|(DAISYCON|CJ|RAKUTEN|LINKWISE|ADTRACTION)_{0}(_[A-Z]{{2}})?)\.csv(\.gz)?$' -f $id) })
    if ($files.Count -eq 0) { return $null }
    return ($files | Sort-Object LastWriteTime -Descending | Select-Object -First 1).LastWriteTime
}

# The result lines of an IMPORT_BATCH report written after $since: "wk-sneakin-uk -> WGW: exit 0", "SGW (85619): exit 0".
function Read-BatchResults([datetime]$since) {
    $rep = @(Get-ChildItem -LiteralPath $OutDir -File -Filter 'IMPORT_BATCH_*.txt' -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime -ge $since } | Sort-Object LastWriteTime)
    $res = @()
    if ($rep.Count -eq 0) { return $res }
    foreach ($line in [System.IO.File]::ReadAllLines($rep[$rep.Count - 1].FullName)) {
        if ($line -match '^\s+([a-z0-9\-]{2,40}) -> ([A-Z]{3}): exit (-?[0-9]+)\s*$') {
            $res += New-Object PSObject -Property @{ key = ('{0}:{1}' -f $Matches[1], $Matches[2].ToLower()); kind = 'pair'; code = [int]$Matches[3] }
        } elseif ($line -match '^\s+([A-Z]{3}) \(([0-9,]+)\): exit (-?[0-9]+)\s*$') {
            $res += New-Object PSObject -Property @{ key = ('{0}:{1}' -f $Matches[1].ToLower(), ($Matches[2] -replace ',', '+')); kind = 'site'; code = [int]$Matches[3] }
        }
    }
    return $res
}

$exe = (Get-Process -Id $PID).Path
# One command-line argument, quoted the way Windows reads it back (spaces, quotes, trailing backslashes).
function Quote-Arg([string]$s) {
    if ($s -eq '') { return '""' }
    if ($s -notmatch '[\s"]') { return $s }
    return '"' + (($s -replace '(\\*)"', '$1$1\"') -replace '(\\+)$', '$1$1') + '"'
}
# Each tool writes straight into this window (Start-Process -NoNewWindow, nothing piped or captured), so its Greek stays
# readable. A pipe to Out-Host turned every Greek letter into "?" in Windows PowerShell 5.1 (15 Dec 2026 evening,
# owner: «Να μην τα ξαναβγάλει έτσι, θέλω να βλέπω τι κάνει», L323). Only the exit code comes back.
function Run-Tool([string]$name, [string[]]$toolArgs) {
    $a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $ToolDir ($name + '.ps1'))) + $toolArgs
    $line = (@($a | ForEach-Object { Quote-Arg $_ })) -join ' '
    $p = Start-Process -FilePath $exe -ArgumentList $line -NoNewWindow -Wait -PassThru
    return [int]$p.ExitCode
}

Say ('GEAR WORLD - ΕΙΣΑΓΩΓΗ ΟΛΗ ΤΗ ΝΥΧΤΑ ΜΕ ΜΙΑ ΕΓΚΡΙΣΗ - {0} - {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm'), $(if ($Apply) { 'APPLY' } else { 'ΜΟΝΟ ΣΧΕΔΙΟ (δεν αλλάζει τίποτα)' }))
Say ''
Say 'Τα βήματα, ένα-ένα, με αυτή τη σειρά:'
if ($NoUpdates) { Say '  1. ALL UPDATES: ΟΧΙ απόψε (-NoUpdates): τα sites έχουν ήδη ό,τι χρειάζονται αυτά τα καταστήματα.' }
else { Say '  1. ALL UPDATES: τα 13 sites και η Group από αυτή την έκδοση (σταματά μόνο του αν λείπει κάτι live, L156).' }
Say ('  2. Λήψη feeds Awin: {0} καταστήματα ({1}).' -f $awinIds.Count, ($awinIds -join ', '))
Say ('  3. Λήψη feeds Daisycon ({0}): {1} προγράμματα ({2}).' -f $DaisyconCurrency, $daisyIds.Count, ($daisyIds -join ', '))
foreach ($g in $daisyGroups) { Say ('     Daisycon των νέων sites (L369), {0}: {1} προγράμματα ({2}).' -f $(if ($g.country) { 'χώρα ' + $g.country } else { $g.currency }), @($g.ids).Count, (@($g.ids) -join ', ')) }
Say ('     Και των άλλων δικτύων (L347): CJ {0}, Rakuten {1}, Adtraction {2}, Linkwise {3}.' -f $cjIds.Count, $rakutenIds.Count, $adtractionIds.Count, $linkwiseIds.Count)
if ($IdsFromPairs) {
    Say '     Οι λίστες λήψης βγήκαν από τους κανόνες των ζευγών (L353), όχι γραμμένες με το χέρι.'
    foreach ($o in $otherPairs) { Say ('     ΕΞΩ (θέλει δική του λήψη): {0}: {1}' -f $o.key, $o.why) }
}
if ($acceptNames.Count -gt 0) { Say ('     Μικρότερο feed που δέχεσαι (δική σου απόφαση, L354): {0}. Για όλα τα άλλα, αν έρθουν λιγότερα από τα μισά, μένει το παλιό.' -f ($acceptNames -join ', ')) }
Say ('  4. Δοκιμή (μόνο ανάγνωση) της εισαγωγής: ζεύγη {0}, καταστήματα νέας μηχανής {1}.' -f $Pairs, $siteEntries.Count)
Say ('  5. Εισαγωγή μόνο όσων πέρασαν τη δοκιμή, με feed των τελευταίων {0} ωρών. Το καθένα παίρνει πρώτα το δικό του σημείο επαναφοράς.' -f $FreshHours)
Say ''
Say 'Αυτόματοι έλεγχοι στη θέση σου:'
Say '  - Αν το ALL UPDATES δεν τελειώσει ΕΝΤΑΞΕΙ, δεν γίνεται καμία εισαγωγή.'
Say '  - Κατάστημα που απέτυχε στη δοκιμή ή που το feed του δεν κατέβηκε φρέσκο μένει έξω (γράφεται στην αναφορά).'
Say '  - Αν περνούν λιγότερα από τα μισά, δεν γίνεται καμία εισαγωγή.'
$missing = @()
$need = @('sites-update-all', 'awin-feed-download', 'daisycon-feed-download', 'legacy-import-batch')
if ($cjIds.Count -gt 0) { $need += 'cj-feed-download' }
if ($rakutenIds.Count -gt 0) { $need += 'rakuten-feed-download' }
if ($adtractionIds.Count -gt 0) { $need += 'adtraction-feed-download' }
if ($linkwiseIds.Count -gt 0) { $need += 'linkwise-feed-download' }
foreach ($t in $need) {
    if (-not (Test-Path -LiteralPath (Join-Path $ToolDir ($t + '.ps1')))) { $missing += $t }
}
if ($missing.Count -gt 0) { Say ('ΠΡΟΒΛΗΜΑ: λείπουν εργαλεία: {0}. Δεν αλλάζω τίποτα.' -f ($missing -join ', ')) 'Red'; Finish 2 }

if (-not $Apply) {
    Say ''
    Say ('Χωρίς -Apply δεν αλλάζει τίποτα. Για όλα μαζί: μία φράση, {0}' -f $Phrase) 'Yellow'
    Finish 0
}

$typed = $Approve
if (-not $typed) {
    Write-Host ''
    Write-Host ('Για να γίνουν ΟΛΑ τα παραπάνω, γράψε ακριβώς: {0}' -f $Phrase) -ForegroundColor Yellow
    Write-Host '(ή πάτα Enter για να σταματήσω χωρίς καμία αλλαγή)'
    # Lines left over from the paste would answer the prompt by themselves (8 Nov 2026).
    try { $Host.UI.RawUI.FlushInputBuffer() } catch { }
    $typed = Read-Host 'Έγκριση'
}
if ((Normalize-Phrase $typed) -ne (Normalize-Phrase $Phrase)) { Say 'Δεν δόθηκε η σωστή φράση. Δεν άλλαξε τίποτα.' 'Yellow'; Finish 1 }
Say ''
Say ('Έγκριση: ΕΝΤΑΞΕΙ ({0}). Μπορείς να φύγεις από τον υπολογιστή: όλα τρέχουν μόνα τους.' -f (Get-Date -Format 'HH:mm')) 'Cyan'

# 1. ALL UPDATES
Say ''
$c1 = 0
if ($NoUpdates) {
    Say ('===== 1/5 ALL UPDATES: όχι απόψε (-NoUpdates) ({0}) =====' -f (Get-Date -Format 'HH:mm')) 'Cyan'
} else {
    Say ('===== 1/5 ALL UPDATES ({0}) =====' -f (Get-Date -Format 'HH:mm')) 'Cyan'
    $c1 = Run-Tool 'sites-update-all' @('-Step', 'apply', '-Apply', '-Approve', 'EGKRINO ALL UPDATES', '-OutDir', $OutDir, '-NoClipboard')
    Say ('ALL UPDATES: exit {0}' -f $c1)
}
if ($c1 -ne 0) {
    Say 'ΠΡΟΒΛΗΜΑ: το ALL UPDATES δεν τελείωσε ΕΝΤΑΞΕΙ. Σταμάτησα: ΚΑΜΙΑ λήψη, ΚΑΜΙΑ εισαγωγή. Η αναφορά SITES_UPDATE_ALL_APPLY_* λέει γιατί.' 'Magenta'
    Finish 12
}

# 2. Awin feeds
$c2 = 0
if ($awinIds.Count -gt 0) {
    Say ''
    Say ('===== 2/5 Λήψη feeds Awin ({0}) =====' -f (Get-Date -Format 'HH:mm')) 'Cyan'
    $awinArgs = @('-Advertiser', ($awinIds -join ','), '-Apply', '-Approve', 'EGKRINO FEED DOWNLOAD', '-OutDir', $OutDir, '-NoClipboard')
    if ($acceptAwin.Count -gt 0) { $awinArgs += @('-AcceptSmaller', ($acceptAwin -join ',')) }
    $c2 = Run-Tool 'awin-feed-download' $awinArgs
    Say ('Λήψη Awin: exit {0}' -f $c2)
}

# 3. Daisycon feeds
$c3 = 0
if ($daisyIds.Count -gt 0) {
    Say ''
    Say ('===== 3/5 Λήψη feeds Daisycon ({0}) =====' -f (Get-Date -Format 'HH:mm')) 'Cyan'
    $c3 = Run-Tool 'daisycon-feed-download' @('-Program', ($daisyIds -join ','), '-Currency', $DaisyconCurrency, '-Apply', '-Approve', 'EGKRINO DAISYCON FEED DOWNLOAD', '-OutDir', $OutDir, '-NoClipboard')
    Say ('Λήψη Daisycon: exit {0}' -f $c3)
}

foreach ($g in $daisyGroups) {
    if (@($g.ids).Count -eq 0) { continue }
    Say ''
    Say ('===== 3/5 Λήψη feeds Daisycon, {0} ({1}) =====' -f $(if ($g.country) { 'χώρα ' + $g.country } else { $g.currency }), (Get-Date -Format 'HH:mm')) 'Cyan'
    $gArgs = @('-Program', (@($g.ids) -join ','))
    if ($g.country) { $gArgs += @('-Country', $g.country) } else { $gArgs += @('-Currency', $g.currency) }
    $cg = Run-Tool 'daisycon-feed-download' ($gArgs + @('-Apply', '-Approve', 'EGKRINO DAISYCON FEED DOWNLOAD', '-OutDir', $OutDir, '-NoClipboard'))
    Say ('Λήψη Daisycon: exit {0}' -f $cg)
}

# 3. The other networks (L347): each tool keeps the old copy, and a download with less than half the products is not used.
$others = @(
    @{ ids = $cjIds; name = 'CJ'; tool = 'cj-feed-download'; args = @('-Advertiser'); phrase = 'EGKRINO CJ FEED DOWNLOAD'; accept = $acceptCj },
    @{ ids = $rakutenIds; name = 'Rakuten'; tool = 'rakuten-feed-download'; args = @('-Advertiser'); phrase = 'EGKRINO RAKUTEN FEED DOWNLOAD'; accept = $acceptRakuten },
    @{ ids = $adtractionIds; name = 'Adtraction'; tool = 'adtraction-feed-download'; args = @('-Step', 'download', '-Market', 'GB', '-Program'); phrase = 'EGKRINO ADTRACTION FEED DOWNLOAD'; accept = @() },
    @{ ids = $linkwiseIds; name = 'Linkwise'; tool = 'linkwise-feed-download'; args = @('-Program'); phrase = 'EGKRINO LINKWISE FEED DOWNLOAD'; accept = $acceptLinkwise }
)
foreach ($o in $others) {
    if (@($o.ids).Count -eq 0) { continue }
    Say ''
    Say ('===== 3/5 Λήψη feeds {0} ({1}) =====' -f $o.name, (Get-Date -Format 'HH:mm')) 'Cyan'
    $oArgs = $o.args + @((@($o.ids) -join ','), '-Apply', '-Approve', $o.phrase, '-OutDir', $OutDir, '-NoClipboard')
    if (@($o.accept).Count -gt 0) { $oArgs += @('-AcceptSmaller', (@($o.accept) -join ',')) }
    $co = Run-Tool $o.tool $oArgs
    Say ('Λήψη {0}: exit {1}' -f $o.name, $co)
}

# 4. Dry run
Say ''
Say ('===== 4/5 Δοκιμή της εισαγωγής ({0}) =====' -f (Get-Date -Format 'HH:mm')) 'Cyan'
$t4 = (Get-Date).AddSeconds(-2)
$dryArgs = @('-Pairs', $Pairs, '-FreshHours', [string]$FreshHours, '-OutDir', $OutDir, '-NoClipboard')
if ($siteEntries.Count -gt 0) { $dryArgs += @('-Sites', ($siteEntries -join ',')) }
$c4 = Run-Tool 'legacy-import-batch' $dryArgs
$dry = @(Read-BatchResults $t4)
Say ('Δοκιμή: exit {0}, {1} αποτελέσματα' -f $c4, $dry.Count)
$okPairs = @(); $okSites = @(); $out = @()
foreach ($r in $dry) {
    if ($r.code -ne 0) { $out += ('{0}: η δοκιμή τελείωσε με exit {1}' -f $r.key, $r.code); continue }
    if ($r.kind -eq 'pair') { $okPairs += $r.key; continue }
    $id = ($r.key -split ':')[1]
    $ft = Get-FeedTime $id
    if ($null -eq $ft -or $ft -lt (Get-Date).AddHours(-$FreshHours)) {
        $out += ('{0}: το feed δεν κατέβηκε τις τελευταίες {1} ώρες (L236)' -f $r.key, $FreshHours)
        continue
    }
    $okSites += $r.key
}
$total = $dry.Count
$okCount = $okPairs.Count + $okSites.Count
Say ''
Say ('Πέρασαν τη δοκιμή: {0} από {1}.' -f $okCount, $total)
foreach ($o in $out) { Say ('  έξω: ' + $o) }
if ($total -eq 0 -or ($okCount * 2) -lt $total) {
    Say ''
    Say 'ΠΡΟΒΛΗΜΑ: πέρασαν λιγότερα από τα μισά (ή καμία δοκιμή δεν έγραψε αποτέλεσμα). Σταμάτησα: ΚΑΜΙΑ εισαγωγή. Οι γραμμές επικοινωνίας και τα feeds έμειναν όπως είναι.' 'Magenta'
    Finish 14
}

# 5. Import
Say ''
Say ('===== 5/5 Εισαγωγή ({0}) =====' -f (Get-Date -Format 'HH:mm')) 'Cyan'
$t5 = (Get-Date).AddSeconds(-2)
$pairArg = 'none'
if ($okPairs.Count -gt 0) { $pairArg = $okPairs -join ',' }
$impArgs = @('-Pairs', $pairArg, '-FreshHours', [string]$FreshHours, '-Apply', '-Approve', 'EGKRINO ALL IMPORTS', '-OutDir', $OutDir, '-NoClipboard')
if ($okSites.Count -gt 0) { $impArgs += @('-Sites', ($okSites -join ',')) }
if ($PaidPlan) { $impArgs += '-PaidPlan' }
$c5 = Run-Tool 'legacy-import-batch' $impArgs
$done = @(Read-BatchResults $t5)
Say ('Εισαγωγή: exit {0} ({1})' -f $c5, (Get-Date -Format 'HH:mm'))
$good = @($done | Where-Object { $_.code -eq 0 })
$bad = @($done | Where-Object { $_.code -ne 0 })
Say ('ΕΝΤΑΞΕΙ: {0} · ΠΡΟΒΛΗΜΑ: {1}' -f $good.Count, $bad.Count)
foreach ($r in $done) { Say ('  {0}: exit {1}' -f $r.key, $r.code) }
Say ''
Say 'Οι πλήρεις αναφορές (IMPORT_BATCH_*, IMPORT_*, *_CLOUDFLARE_*) είναι στον φάκελο gear-world-reports.'
if ($bad.Count -gt 0) { Finish 15 }
Finish 0
