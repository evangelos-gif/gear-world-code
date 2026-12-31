<#
.SYNOPSIS
  Takes the cards of ONE shop off the sites for a while, because its feed gives wrong prices (lessons L405, 31 Dec 2026: PCHUB.UK
  sent every price without the 20% VAT). Nothing is deleted: the cards are only hidden (is_active = 0). Read-only unless
  -Apply and the typed approval phrase.

.DESCRIPTION
  -Retailer 'PCHUB.UK'  the shop, exactly as the sites write it.  -Sites 'tgw,pgw'  the new-engine sites to look at.
  -Step check    READ-ONLY (the default). Per site: how many cards of the shop are shown, and when their price was last checked.
  -Step hide     with -Apply and ΕΓΚΡΙΝΩ ΑΠΟΚΡΥΨΗ <RETAILER>. First a Time Travel restore point of EVERY database (backup; if one is
                 missing, nothing changes), then the shown cards of this shop get is_active = 0 and updated_at = the time of this
                 run (so the undo finds exactly them), 3,000 at a time; then a check that none is left.
  -Step undo     with -Apply, -HiddenAt 'yyyy-MM-dd HH:mm:ss' (the time the hide wrote) and ΕΓΚΡΙΝΩ ΕΠΑΝΑΦΟΡΑ <RETAILER>: shows again only
                 the cards that run hid. The usual way back is a new import with a right feed.
  Files on this PC: <home>\gear-world-shop-hold\ (deploy\<version> with wrangler, backups\<time>\rollback.txt)
  Report: <home>\gear-world-reports\SHOP_HOLD_<CHECK|HIDE|UNDO>_<time>.txt (also copied to the clipboard)
  Exit: 0 done, 1 no approval, 2 wrong use, 3 Node.js or npm, 4 Cloudflare login, 6 a database could not be read,
        11 backup failed (nothing changed), 12 a change failed.
#>
param(
    [string]$Step = 'check',
    [string]$Retailer = '',
    [string]$Sites = 'tgw,pgw',
    [string]$HiddenAt = '',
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
if (-not $WorkDir) { $WorkDir = Join-Path $HOME 'gear-world-shop-hold' }
if (-not $OutDir) { $OutDir = Join-Path $HOME 'gear-world-reports' }
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
# Colours without red and green (lessons L35): cyan = OK, yellow = attention, magenta = problem.
$Ok = 'Cyan'
$Warn = 'Yellow'
$Bad = 'Magenta'

$Dbs = @{ tgw = 'technology-gear-world'; agw = 'car-gear-world'; vgw = 'travel-gear-world'; sgw = 'sporty-gear-world'; bgw = 'biker-gear-world'; pgw = 'gaming-gear-world'; zgw = 'pets-gear-world' }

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
    $file = Join-Path $OutDir ('SHOP_HOLD_{0}_{1}.txt' -f $Kind, $stamp)
    $n = 2
    while (Test-Path -LiteralPath $file) { $file = Join-Path $OutDir ('SHOP_HOLD_{0}_{1}_{2}.txt' -f $Kind, $stamp, $n); $n++ }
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
        $cmdFile = Join-Path ([System.IO.Path]::GetTempPath()) ('gw-shop-hold-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.cmd')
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
# The cards of the shop on a site: @{ ok; shown; first; last; text }
function Get-Shown($site) {
    $t = Select-Rows $site.db ("SELECT COUNT(*) AS n, MIN(last_seen_at) AS a, MAX(last_seen_at) AS b FROM products WHERE retailer = '{0}' AND is_active = 1" -f $Retailer)
    if (-not $t.ok -or @($t.rows).Count -lt 1) { return @{ ok = $false; shown = -1; text = $t.text } }
    return @{ ok = $true; shown = [int]$t.rows[0].n; first = [string]$t.rows[0].a; last = [string]$t.rows[0].b; text = $t.text }
}
# One UPDATE through wrangler; the number of rows it changed is read back with a SELECT, never guessed.
function Invoke-Update([string]$db, [string]$sql) {
    if ($sql -notmatch '^UPDATE products SET is_active = [01]') { throw 'Only the hide and undo UPDATEs here' }
    for ($try = 1; $try -le 4; $try++) {
        $r = Invoke-Wrangler $dest ('d1 execute {0} --remote --json --command "{1}"' -f $db, $sql)
        if ($r.code -eq 0 -or $r.text -notmatch '(?i)overloaded|exceeded its CPU|code: 7429|fetch failed|ETIMEDOUT|ECONNRESET') { break }
        if ($try -lt 4) { Say ('  Η βάση είναι απασχολημένη. Ξαναδοκιμάζω σε {0} δευτερόλεπτα...' -f (20 * $try)) $Warn; Start-Sleep -Seconds (20 * $try) }
    }
    return $r
}

# ---------------- start ----------------
$Step = ([string]$Step).ToLowerInvariant()
if (@('check', 'hide', 'undo') -notcontains $Step) { Say ('Άγνωστο -Step {0} (μόνο: check, hide, undo). Δεν άλλαξε τίποτα.' -f $Step) $Bad; Finish 2 }
if ($Step -eq 'hide' -and $Apply) { $Kind = 'HIDE' }
if ($Step -eq 'undo' -and $Apply) { $Kind = 'UNDO' }
$mode = 'ΜΟΝΟ ΕΛΕΓΧΟΣ (δεν αλλάζει τίποτα)'
if ($Kind -ne 'CHECK') { $mode = '{0} (με έγκριση)' -f $Kind }
Say ('ΑΠΟΚΡΥΨΗ ΚΑΤΑΣΤΗΜΑΤΟΣ ΜΕ ΛΑΘΟΣ ΤΙΜΕΣ (L405): {0} - {1} - {2}' -f $Retailer, $mode, (Get-Date -Format 'yyyy-MM-dd HH:mm')) $Ok
Say ('Code version: {0}' -f (Split-Path -Leaf $repo))
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Say 'Δεν βρέθηκε το Node.js. Στείλε στο Claude αυτό το μήνυμα.' $Bad; Finish 3 }
if ($Apply -and $Step -eq 'check') { Say '-Step check μόνο διαβάζει: δεν πάει μαζί με -Apply. Δεν άλλαξε τίποτα.' $Bad; Finish 2 }

if ($Retailer -notmatch '^[A-Za-z0-9][A-Za-z0-9 .()\-]{1,60}$') { Say 'Δώσε το κατάστημα με -Retailer, όπως το γράφουν τα sites. Δεν άλλαξε τίποτα.' $Bad; Finish 2 }
if ($Step -eq 'undo' -and $HiddenAt -notmatch '^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$') { Say 'Το -Step undo θέλει -HiddenAt με την ώρα της απόκρυψης (τη γράφει η αναφορά της). Δεν άλλαξε τίποτα.' $Bad; Finish 2 }
$list = @()
foreach ($c in @($Sites -split '[,\s]+' | Where-Object { $_ })) {
    $c = $c.ToLowerInvariant()
    if (-not $Dbs.ContainsKey($c)) { Say ('Άγνωστο site στο -Sites: {0}. Δεν άλλαξε τίποτα.' -f $c) $Bad; Finish 2 }
    $list += @{ code = $c; db = $Dbs[$c] }
}
$PhraseHide = 'ΕΓΚΡΙΝΩ ΑΠΟΚΡΥΨΗ ' + $Retailer.ToUpperInvariant()
$PhraseUndo = 'ΕΓΚΡΙΝΩ ΕΠΑΝΑΦΟΡΑ ' + $Retailer.ToUpperInvariant()

# wrangler of this repo version (npm ci once per version). No wrangler config here: each database is found by its name.
$ver = (Split-Path -Leaf $repo) -replace '[^A-Za-z0-9\-]', ''
$dest = Join-Path (Join-Path $WorkDir 'deploy') $ver
if (-not (Test-Path -LiteralPath (Join-Path $dest 'package.json'))) {
    New-Item -ItemType Directory -Path $dest -Force | Out-Null
    foreach ($item in @('package.json', 'package-lock.json')) { Copy-Item -LiteralPath (Join-Path $repo $item) -Destination $dest -Force }
}
if (-not $SkipInstall -and -not (Test-Path -LiteralPath (Join-Path $dest 'node_modules'))) {
    Write-Host 'Εγκαθιστώ τα εργαλεία (npm ci, μία φορά ανά έκδοση, 1-2 λεπτά)...'
    $cmdFile = Join-Path ([System.IO.Path]::GetTempPath()) 'gw-shop-hold-npm-ci.cmd'
    [System.IO.File]::WriteAllText($cmdFile, "@echo off`r`ncd /d `"$dest`"`r`ncall npm ci --no-audit --no-fund >nul 2>&1`r`n", [System.Text.Encoding]::ASCII)
    & $cmdFile
    $code = $LASTEXITCODE
    Remove-Item -LiteralPath $cmdFile -ErrorAction SilentlyContinue
    if ($code -ne 0) { Say 'Η εγκατάσταση (npm ci) απέτυχε. Στείλε στο Claude αυτό το μήνυμα.' $Bad; Finish 3 }
}

# 1. Read-only: the shown cards now.
Say ''
Say '1. Κάρτες του καταστήματος που φαίνονται τώρα (μόνο ανάγνωση):'
$problems = 0
$total = 0
foreach ($s in $list) {
    $m = Get-Shown $s
    if (-not $m.ok) {
        Stop-Login $m.text
        Say ('  {0} ({1}): ΠΡΟΒΛΗΜΑ - δεν διάβασα τη βάση.' -f $s.code.ToUpper(), $s.db) $Bad
        Show-Tail $m.text
        $problems++
        continue
    }
    $s.shown = $m.shown
    $total += $m.shown
    Say ('  {0}: {1} κάρτες (τελευταίος έλεγχος τιμής {2} ως {3})' -f $s.code.ToUpper(), $m.shown, $m.first, $m.last)
}
if ($problems -gt 0) { Say ''; Say ('Αποτέλεσμα: ΠΡΟΒΛΗΜΑ σε {0} βάσεις. Δεν άλλαξε τίποτα. Στείλε στο Claude αυτή την αναφορά.' -f $problems) $Bad; Finish 6 }
Say ''
Say ('Με -Step hide -Apply ({0}): πρώτα σημείο επαναφοράς (Time Travel) κάθε βάσης, μετά κρύβονται μόνο αυτές οι κάρτες. Τίποτα δεν σβήνεται.' -f $PhraseHide)
if ($Kind -eq 'CHECK') {
    Say ''
    if ($Step -ne 'check') { Say 'Χωρίς -Apply: μόνο έλεγχος, δεν άλλαξε τίποτα.' $Warn }
    Say ('Αποτέλεσμα: ΕΝΤΑΞΕΙ (μόνο ανάγνωση, δεν άλλαξε τίποτα). Κάρτες που φαίνονται: {0}.' -f $total) $Ok
    Finish 0
}
$phrase = $PhraseHide
$todo = @($list | Where-Object { $_.shown -gt 0 })
if ($Kind -eq 'UNDO') { $phrase = $PhraseUndo; $todo = $list }
if ($todo.Count -eq 0) { Say ''; Say 'Αποτέλεσμα: ΕΝΤΑΞΕΙ - δεν φαίνεται καμία κάρτα του καταστήματος. Δεν άλλαξε τίποτα.' $Ok; Finish 0 }
if (-not (Confirm-Approval $phrase)) { Say ''; Say 'Δεν δόθηκε η σωστή φράση. Δεν άλλαξε τίποτα.' $Warn; Finish 1 }
Say ''
Say 'Έγκριση: ΕΝΤΑΞΕΙ.' $Ok

# 2. Backup first: a Time Travel restore point of EVERY database of the run (if one is missing, nothing changes).
$bdir = Join-Path (Join-Path $WorkDir 'backups') ('{0}-{1}' -f $Kind.ToLowerInvariant(), $stamp)
New-Item -ItemType Directory -Path $bdir -Force | Out-Null
$note = New-Object System.Collections.Generic.List[string]
$note.Add(('shop hold {0}, {1}: restore points before the change (only with approval).' -f $Kind, (Get-Date -Format 'yyyy-MM-dd HH:mm')))
$note.Add(('The commands run in the folder: {0}' -f $dest))
$mark = $HiddenAt
if ($Kind -eq 'HIDE') { $mark = (Get-Date).ToUniversalTime().ToString('yyyy-MM-dd HH:mm:ss') }
$note.Add(('  Only these cards again: tools/shop-hold.ps1 -Step undo -Apply -Retailer ''{0}'' -Sites ''{1}'' -HiddenAt ''{2}'' (phrase {3}).' -f $Retailer, $Sites, $mark, $PhraseUndo))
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

# 3. Site by site, 3,000 cards at a time, then the check. Stops at the first problem.
$done = New-Object System.Collections.Generic.List[string]
Say ''
Say '3. Η αλλαγή, site προς site:'
if ($Kind -eq 'HIDE') {
    $pick = "retailer = '{0}' AND is_active = 1" -f $Retailer
    $set = "UPDATE products SET is_active = 0, updated_at = '{0}'" -f $mark
} else {
    $pick = "retailer = '{0}' AND is_active = 0 AND updated_at = '{1}'" -f $Retailer, $mark
    $set = 'UPDATE products SET is_active = 1'
}
foreach ($s in $todo) {
    $left = -1
    $text = ''
    for ($round = 1; $round -le 40; $round++) {
        $c = Select-Rows $s.db ('SELECT COUNT(*) AS n FROM products WHERE {0}' -f $pick)
        if (-not $c.ok -or @($c.rows).Count -lt 1) { $text = $c.text; $left = -1; break }
        $now = [int]$c.rows[0].n
        if ($now -eq 0) { $left = 0; break }
        if ($left -ge 0 -and $now -ge $left) { $text = 'no progress'; break }
        $left = $now
        $x = Invoke-Update $s.db ('{0} WHERE id IN (SELECT id FROM products WHERE {1} LIMIT 3000)' -f $set, $pick)
        if ($x.code -ne 0) { $text = [string]$x.text; $left = -1; break }
    }
    if ($left -ne 0) {
        Say ('  {0}: ΠΡΟΒΛΗΜΑ - η αλλαγή δεν τελείωσε. Σταμάτησα εδώ. Έγιναν ήδη: {1}' -f $s.code.ToUpper(), $(if ($done.Count) { $done -join ', ' } else { 'κανένα' })) $Bad
        Show-Tail $text 8
        Say ('  Επαναφορά (μόνο με έγκριση): {0}' -f $noteFile)
        Finish 12
    }
    $done.Add($s.code.ToUpper())
    if ($Kind -eq 'HIDE') { Say ('  {0}: κρύφτηκαν {1} κάρτες: ΕΝΤΑΞΕΙ' -f $s.code.ToUpper(), $s.shown) $Ok }
    else { Say ('  {0}: φαίνονται ξανά: ΕΝΤΑΞΕΙ' -f $s.code.ToUpper()) $Ok }
}

Say ''
Say ('Έγινε σε: {0}. Ώρα της αλλαγής (UTC): {1}' -f ($done -join ', '), $mark) $Ok
Say ('Επαναφορά (μόνο με έγκριση): {0}' -f $noteFile)
Say 'Αποτέλεσμα: ΕΤΟΙΜΟ' $Ok
Finish 0
