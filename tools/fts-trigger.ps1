<#
.SYNOPSIS
  Part A of the D1 costs (lessons L404, the owner's decision of 31 Dec 2026): on the older sites (MGW, WGW, KGW, HGW, GGW) the trigger
  products_fts_au wrote the search index again at EVERY change of a product, also when only its price or its date changed.
  With this change it writes it only when the name, brand, subcategory, retailer or category changes, as the Construction
  site and the 7 new-engine sites already do. Read-only unless -Apply and the typed approval phrase.

.DESCRIPTION
  -Step check    READ-ONLY (the default). Per site: the trigger as it is now (every change, or only the texts).
  -Step apply    with -Apply and ΕΓΚΡΙΝΩ A ΕΥΡΕΤΗΡΙΟ ΑΝΑΖΗΤΗΣΗΣ 5 SITES. First a Time Travel restore point of EVERY database
                 (backup; if one is missing, nothing changes), then site by site tools/fts-trigger-narrow.sql (the trigger only,
                 in one go), then a check. Stops at the first problem. No product, price or page changes.
  -Step remove   with -Apply and ΕΓΚΡΙΝΩ A ΕΠΑΝΑΦΟΡΑ ΕΥΡΕΤΗΡΙΟΥ 5 SITES: restore points first, then the trigger as it was before
                 (tools/fts-trigger-wide.sql).
  Files on this PC: <home>\gear-world-fts-trigger\ (deploy\<version> with wrangler, backups\<time>\rollback.txt)
  Report: <home>\gear-world-reports\FTS_TRIGGER_<CHECK|APPLY|REMOVE>_<time>.txt (also copied to the clipboard)
  Exit: 0 done, 1 no approval, 2 wrong use, 3 Node.js, npm or an SQL file, 4 Cloudflare login, 6 a database could not
        be read or its trigger is not one of the two known, 11 backup failed (nothing changed), 12 a change failed.
#>
param(
    [string]$Step = 'check',
    [switch]$Apply,
    [string]$Approve = '',
    [string]$WorkDir = '',
    [string]$OutDir = '',
    [switch]$SkipInstall,
    [switch]$NoClipboard
)

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { }
$repo = Split-Path -Parent $PSScriptRoot
$PhraseApply = 'ΕΓΚΡΙΝΩ A ΕΥΡΕΤΗΡΙΟ ΑΝΑΖΗΤΗΣΗΣ 5 SITES'
$PhraseRemove = 'ΕΓΚΡΙΝΩ A ΕΠΑΝΑΦΟΡΑ ΕΥΡΕΤΗΡΙΟΥ 5 SITES'
if (-not $WorkDir) { $WorkDir = Join-Path $HOME 'gear-world-fts-trigger' }
if (-not $OutDir) { $OutDir = Join-Path $HOME 'gear-world-reports' }
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
# Colours without red and green (lessons L35): cyan = OK, yellow = attention, magenta = problem.
$Ok = 'Cyan'
$Warn = 'Yellow'
$Bad = 'Magenta'

# The 5 sites whose trigger still runs at every change (sqlite_master, 31 Dec 2026), by their database names.
$Sites = @(
    @{ code = 'mgw'; db = 'mens-gear-world' },
    @{ code = 'wgw'; db = 'womens-gear-world' },
    @{ code = 'kgw'; db = 'kids-gear-world' },
    @{ code = 'hgw'; db = 'home-gear-world' },
    @{ code = 'ggw'; db = 'garden-gear-world' }
)

$L = New-Object System.Collections.Generic.List[string]
function Say([string]$text, [string]$color = '') {
    $L.Add($text)
    if ($color) { Write-Host $text -ForegroundColor $color } else { Write-Host $text }
}
function Hide-Ids([string]$Text) {
    $t = [regex]::Replace($Text, '\b([0-9a-fA-F]{4})[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b', '${1}-masked-id')
    return [regex]::Replace($t, '\b([0-9a-fA-F]{4})[0-9a-fA-F]{28}\b', '${1}-masked-id')
}
$Kind = 'CHECK'
function Finish([int]$code) {
    if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
    $file = Join-Path $OutDir ('FTS_TRIGGER_{0}_{1}.txt' -f $Kind, $stamp)
    $n = 2
    while (Test-Path -LiteralPath $file) { $file = Join-Path $OutDir ('FTS_TRIGGER_{0}_{1}_{2}.txt' -f $Kind, $stamp, $n); $n++ }
    $text = Hide-Ids ($L -join "`r`n")
    [System.IO.File]::WriteAllText($file, $text, (New-Object System.Text.UTF8Encoding($true)))
    if (-not $NoClipboard) { try { Set-Clipboard -Value $text } catch { } }
    Write-Host ''
    Write-Host ('Η αναφορά γράφτηκε: {0}' -f $file)
    if (-not $NoClipboard) { Write-Host 'Αντιγράφηκε στο πρόχειρο. Πήγαινε στη συζήτηση με το Claude και πάτα Ctrl+V.' -ForegroundColor $Ok }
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
function Confirm-Approval([string]$phrase) {
    $typed = $Approve
    if (-not $typed) {
        Write-Host ''
        Write-Host ('Για να συνεχίσω, γράψε ακριβώς: {0}' -f $phrase) -ForegroundColor $Warn
        Write-Host '(ή πάτα Enter για να σταματήσω χωρίς αλλαγές)'
        $typed = Read-Host 'Έγκριση'
    }
    return ((Normalize-Phrase $typed) -eq (Normalize-Phrase $phrase))
}

# Runs wrangler through a temporary .cmd file, so output is plain text in Windows PowerShell 5.1.
# The characters & | < > ^ % never go to the command line. -Retry: only for reads (safe to repeat), up to 3 times.
function Invoke-Wrangler([string]$Folder, [string]$Arguments, [switch]$Retry) {
    if ($Arguments -match '[&|<>^%]') { throw 'Unsafe characters in wrangler arguments' }
    $lines = @('@echo off', ('cd /d "{0}"' -f $Folder), 'set CI=true', 'set WRANGLER_SEND_METRICS=false', 'set FORCE_COLOR=0', 'set NO_COLOR=1', ('call npx --yes wrangler {0} 2>&1' -f $Arguments))
    $tries = 1
    if ($Retry) { $tries = 3 }
    $result = $null
    for ($try = 1; $try -le $tries; $try++) {
        $cmdFile = Join-Path ([System.IO.Path]::GetTempPath()) ('gw-fts-trigger-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.cmd')
        [System.IO.File]::WriteAllText($cmdFile, ($lines -join "`r`n") + "`r`n", [System.Text.Encoding]::ASCII)
        try {
            $out = @(& $cmdFile)
            $code = $LASTEXITCODE
        } finally {
            Remove-Item -LiteralPath $cmdFile -ErrorAction SilentlyContinue
        }
        $text = (($out | ForEach-Object { "$_" }) -join "`n") -replace '\x1b\[[0-9;]*m', ''
        $result = @{ code = $code; text = $text }
        $again = $text -match '(?i)fetch failed|connectivity issue|ECONNRESET|ETIMEDOUT|EAI_AGAIN|ENOTFOUND|socket hang up|code: 7403|code: 10000|overloaded|Currently processing'
        if ($code -eq 0 -or -not $again -or $try -eq $tries) { break }
        Say ('Πρόβλημα δικτύου ή απασχολημένη βάση. Ξαναδοκιμάζω σε {0} δευτερόλεπτα ({1}/{2})...' -f (10 * $try), ($try + 1), $tries) $Warn
        Start-Sleep -Seconds (10 * $try)
    }
    return $result
}
function Get-JsonArray([string]$text) {
    $m = [regex]::Match($text, '(?m)^\s*\[')
    $j = $text.LastIndexOf(']')
    if (-not $m.Success -or $j -le $m.Index) { return $null }
    try { $parsed = ConvertFrom-Json -InputObject $text.Substring($m.Index, $j - $m.Index + 1) } catch { return $null }
    $items = New-Object System.Collections.ArrayList
    foreach ($x in @($parsed)) { if ($null -ne $x) { [void]$items.Add($x) } }
    return , $items.ToArray()
}
function Select-Rows([string]$db, [string]$sql) {
    if ($sql -notmatch '^SELECT ') { throw 'Only SELECT here' }
    $r = Invoke-Wrangler $dest ('d1 execute {0} --remote --json --command "{1}"' -f $db, $sql) -Retry
    if ($r.code -ne 0) { return @{ ok = $false; rows = @(); text = $r.text } }
    $j = Get-JsonArray $r.text
    if ($null -eq $j -or $j.Count -lt 1) { return @{ ok = $false; rows = @(); text = $r.text } }
    return @{ ok = $true; rows = @($j[0].results); text = $r.text }
}
function Show-Tail([string]$text, [int]$n = 6) {
    foreach ($line in @($text -split "`n" | Select-Object -Last $n)) { Say ('      ' + $line) }
}
function Stop-Login([string]$text) {
    if ($text -match '(?i)not authenticated|wrangler login') { Say 'Το wrangler δεν είναι συνδεδεμένο στο Cloudflare. Στείλε στο Claude αυτό το μήνυμα.' $Bad; Finish 4 }
}
# The trigger of a site: @{ ok; kind = 'narrow' (only the texts), 'wide' (every change) or 'other'; text }
function Get-Trigger($site) {
    $t = Select-Rows $site.db "SELECT sql FROM sqlite_master WHERE type = 'trigger' AND name = 'products_fts_au'"
    if (-not $t.ok) { return @{ ok = $false; kind = ''; text = $t.text } }
    $q = ''
    if (@($t.rows).Count -ge 1) { $q = (([string]$t.rows[0].sql) -replace '\s+', ' ').Trim() }
    $kind = 'other'
    if ($q -match '(?i)^CREATE TRIGGER products_fts_au AFTER UPDATE OF [a-z_, ]+ ON products BEGIN ') { $kind = 'narrow' }
    elseif ($q -match '(?i)^CREATE TRIGGER products_fts_au AFTER UPDATE ON products BEGIN ') { $kind = 'wide' }
    return @{ ok = $true; kind = $kind; text = $q }
}

# ---------------- start ----------------
$Step = ([string]$Step).ToLowerInvariant()
if (@('check', 'apply', 'remove') -notcontains $Step) { Say ('Άγνωστο -Step {0} (μόνο: check, apply, remove). Δεν άλλαξε τίποτα.' -f $Step) $Bad; Finish 2 }
if ($Step -eq 'apply' -and $Apply) { $Kind = 'APPLY' }
if ($Step -eq 'remove' -and $Apply) { $Kind = 'REMOVE' }
$mode = 'ΜΟΝΟ ΕΛΕΓΧΟΣ (δεν αλλάζει τίποτα)'
if ($Kind -ne 'CHECK') { $mode = '{0} (με έγκριση)' -f $Kind }
Say ('ΕΥΡΕΤΗΡΙΟ ΑΝΑΖΗΤΗΣΗΣ ΜΟΝΟ ΟΤΑΝ ΑΛΛΑΖΕΙ ΚΕΙΜΕΝΟ (κόστος D1, Α, L404) - {0} - {1}' -f $mode, (Get-Date -Format 'yyyy-MM-dd HH:mm')) $Ok
Say ('Code version: {0}' -f (Split-Path -Leaf $repo))
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Say 'Δεν βρέθηκε το Node.js. Στείλε στο Claude αυτό το μήνυμα.' $Bad; Finish 3 }
if ($Apply -and $Step -eq 'check') { Say '-Step check μόνο διαβάζει: δεν πάει μαζί με -Apply. Δεν άλλαξε τίποτα.' $Bad; Finish 2 }

# The two SQL files: exactly one DROP and one CREATE of this trigger, or nothing is touched.
$narrowFile = Join-Path $PSScriptRoot 'fts-trigger-narrow.sql'
$wideFile = Join-Path $PSScriptRoot 'fts-trigger-wide.sql'
foreach ($pair in @(@($narrowFile, 'AFTER UPDATE OF product_name, brand, subcategory, retailer, merchant_category, id ON products'), @($wideFile, 'AFTER UPDATE ON products'))) {
    $t = ''
    if (Test-Path -LiteralPath $pair[0]) { $t = [System.IO.File]::ReadAllText($pair[0], [System.Text.Encoding]::UTF8) }
    if (([regex]::Matches($t, '(?im)^DROP TRIGGER IF EXISTS products_fts_au;')).Count -ne 1 -or ([regex]::Matches($t, '(?im)^CREATE ')).Count -ne 1 -or $t.IndexOf($pair[1]) -lt 0) {
        Say ('ΠΡΟΒΛΗΜΑ: το αρχείο {0} δεν είναι όπως πρέπει. Δεν άλλαξε τίποτα.' -f (Split-Path -Leaf $pair[0])) $Bad
        Finish 3
    }
}

# wrangler of this repo version (npm ci once per version). No wrangler config here: each database is found by its name.
$ver = (Split-Path -Leaf $repo) -replace '[^A-Za-z0-9\-]', ''
$dest = Join-Path (Join-Path $WorkDir 'deploy') $ver
if (-not (Test-Path -LiteralPath (Join-Path $dest 'package.json'))) {
    New-Item -ItemType Directory -Path $dest -Force | Out-Null
    foreach ($item in @('package.json', 'package-lock.json')) { Copy-Item -LiteralPath (Join-Path $repo $item) -Destination $dest -Force }
}
if (-not $SkipInstall -and -not (Test-Path -LiteralPath (Join-Path $dest 'node_modules'))) {
    Write-Host 'Εγκαθιστώ τα εργαλεία (npm ci, μία φορά ανά έκδοση, 1-2 λεπτά)...'
    $cmdFile = Join-Path ([System.IO.Path]::GetTempPath()) 'gw-fts-trigger-npm-ci.cmd'
    [System.IO.File]::WriteAllText($cmdFile, "@echo off`r`ncd /d `"$dest`"`r`ncall npm ci --no-audit --no-fund >nul 2>&1`r`n", [System.Text.Encoding]::ASCII)
    & $cmdFile
    $code = $LASTEXITCODE
    Remove-Item -LiteralPath $cmdFile -ErrorAction SilentlyContinue
    if ($code -ne 0) { Say 'Η εγκατάσταση (npm ci) απέτυχε. Στείλε στο Claude αυτό το μήνυμα.' $Bad; Finish 3 }
}

# 1. Read-only: the trigger on each site now.
Say ''
Say '1. Πότε ξαναγράφεται το ευρετήριο αναζήτησης σε κάθε βάση τώρα (μόνο ανάγνωση):'
$state = @{}
$problems = 0
foreach ($s in $Sites) {
    $m = Get-Trigger $s
    if (-not $m.ok) {
        Stop-Login $m.text
        Say ('  {0} ({1}): ΠΡΟΒΛΗΜΑ - δεν διάβασα τη βάση.' -f $s.code.ToUpper(), $s.db) $Bad
        Show-Tail $m.text
        $problems++
        continue
    }
    $state[$s.code] = $m
    if ($m.kind -eq 'narrow') { Say ('  {0} ({1}): μόνο όταν αλλάζει κείμενο (σωστό)' -f $s.code.ToUpper(), $s.db) }
    elseif ($m.kind -eq 'wide') { Say ('  {0} ({1}): σε κάθε αλλαγή, και μόνο τιμής ή ημερομηνίας' -f $s.code.ToUpper(), $s.db) }
    else { Say ('  {0} ({1}): ΠΡΟΒΛΗΜΑ - δεν γνωρίζω αυτή τη μορφή του trigger.' -f $s.code.ToUpper(), $s.db) $Bad; $problems++ }
}
if ($problems -gt 0) { Say ''; Say ('Αποτέλεσμα: ΠΡΟΒΛΗΜΑ σε {0} βάσεις. Δεν άλλαξε τίποτα. Στείλε στο Claude αυτή την αναφορά.' -f $problems) $Bad; Finish 6 }

$wide = @($Sites | Where-Object { $state[$_.code].kind -eq 'wide' })
$narrow = @($Sites | Where-Object { $state[$_.code].kind -eq 'narrow' })
Say ''
Say 'Τι κάνει η αλλαγή:'
Say ('  -Step apply -Apply ({0}): πρώτα σημείο επαναφοράς (Time Travel) σε ΚΑΘΕ βάση, μετά ο νέος κανόνας όπου λείπει ({1} από 5). Κανένα προϊόν, τιμή ή σελίδα δεν αλλάζει, και η αναζήτηση δίνει τα ίδια.' -f $PhraseApply, $wide.Count)
Say ('  Πίσω όπως πριν, αν χρειαστεί: -Step remove -Apply ({0}).' -f $PhraseRemove)

if ($Kind -eq 'CHECK') {
    Say ''
    if ($Step -ne 'check') { Say 'Χωρίς -Apply: μόνο έλεγχος, δεν άλλαξε τίποτα.' $Warn }
    Say ('Αποτέλεσμα: ΕΝΤΑΞΕΙ (μόνο ανάγνωση, δεν άλλαξε τίποτα). Με τον νέο κανόνα: {0} από 5.' -f $narrow.Count) $Ok
    Finish 0
}

$todo = $wide
$phrase = $PhraseApply
$want = 'narrow'
$file = $narrowFile
if ($Kind -eq 'REMOVE') { $todo = $narrow; $phrase = $PhraseRemove; $want = 'wide'; $file = $wideFile }
if ($todo.Count -eq 0) {
    Say ''
    Say 'Αποτέλεσμα: ΕΝΤΑΞΕΙ - και οι 5 βάσεις είναι ήδη έτσι. Δεν άλλαξε τίποτα.' $Ok
    Finish 0
}
if (-not (Confirm-Approval $phrase)) { Say ''; Say 'Δεν δόθηκε η σωστή φράση. Δεν άλλαξε τίποτα.' $Warn; Finish 1 }
Say ''
Say 'Έγκριση: ΕΝΤΑΞΕΙ.' $Ok

# 2. Backup first: a Time Travel restore point of EVERY database of the run (if one is missing, nothing changes).
$bdir = Join-Path (Join-Path $WorkDir 'backups') ('{0}-{1}' -f $Kind.ToLowerInvariant(), $stamp)
New-Item -ItemType Directory -Path $bdir -Force | Out-Null
$note = New-Object System.Collections.Generic.List[string]
$note.Add(('products_fts_au {0}, {1}: restore points before the change (only with approval).' -f $Kind, (Get-Date -Format 'yyyy-MM-dd HH:mm')))
$note.Add(('The commands run in the folder: {0}' -f $dest))
$note.Add('  The trigger only: tools/fts-trigger.ps1 -Step remove -Apply (phrase ' + $PhraseRemove + ').')
$note.Add('  ONLY in need, a whole database as it was before (it also takes back every import, click and refresh after it):')
Say ''
Say '2. Backup: σημείο επαναφοράς (Time Travel) σε κάθε βάση:'
foreach ($s in $todo) {
    $tt = Invoke-Wrangler $dest ('d1 time-travel info {0}' -f $s.db) -Retry
    $bm = [regex]::Match([string]$tt.text, '[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{32}')
    if ($tt.code -ne 0 -or -not $bm.Success) {
        Say ('  {0}: δεν πήρα σημείο επαναφοράς: ΔΕΝ άλλαξε καμία βάση.' -f $s.code.ToUpper()) $Bad
        Show-Tail ([string]$tt.text)
        Finish 11
    }
    $note.Add(('    npx wrangler d1 time-travel restore {0} --bookmark={1}' -f $s.db, $bm.Value))
    Say ('  {0}: ΕΝΤΑΞΕΙ' -f $s.code.ToUpper()) $Ok
}
$noteFile = Join-Path $bdir 'rollback.txt'
[System.IO.File]::WriteAllText($noteFile, (($note -join "`r`n") + "`r`n"), (New-Object System.Text.UTF8Encoding($false)))
if (-not (Test-Path -LiteralPath $noteFile)) { Say 'Το σημείωμα επαναφοράς δεν γράφτηκε: ΔΕΝ άλλαξε καμία βάση.' $Bad; Finish 11 }
Say ('  Οι εντολές επαναφοράς: {0}' -f $noteFile)

# 3. Site by site: the trigger, then the check. Stops at the first problem.
$done = New-Object System.Collections.Generic.List[string]
Say ''
Say '3. Η αλλαγή, site προς site:'
foreach ($s in $todo) {
    $x = Invoke-Wrangler $dest ('d1 execute {0} --remote --file "{1}"' -f $s.db, $file)
    $m = $null
    if ($x.code -eq 0) { $m = Get-Trigger $s }
    if (-not ($null -ne $m -and $m.ok -and $m.kind -eq $want)) {
        Say ('  {0}: ΠΡΟΒΛΗΜΑ - η αλλαγή δεν έγινε σωστά. Σταμάτησα εδώ. Έγιναν ήδη: {1}' -f $s.code.ToUpper(), $(if ($done.Count) { $done -join ', ' } else { 'κανένα' })) $Bad
        Show-Tail ([string]$x.text) 8
        Say ('  Επαναφορά (μόνο με έγκριση): {0}' -f $noteFile)
        Finish 12
    }
    $done.Add($s.code.ToUpper())
    Say ('  {0}: ΕΝΤΑΞΕΙ' -f $s.code.ToUpper()) $Ok
}

Say ''
Say ('Έγινε σε: {0}. Κανένα προϊόν δεν άλλαξε.' -f ($done -join ', ')) $Ok
Say ('Επαναφορά (μόνο με έγκριση): {0}' -f $noteFile)
Say 'Αποτέλεσμα: ΕΤΟΙΜΟ' $Ok
Finish 0
