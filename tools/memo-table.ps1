<#
.SYNOPSIS
  P1 of the D1 reads (lessons L315, owner's approval of 14 Dec 2026): the small table gw_memo in each of the 13 site
  databases, where every data centre of a site finds the counts, filters and census that another data centre already read
  (src/lib/memo.js). Read-only unless -Apply and the typed approval phrase.

.DESCRIPTION
  Before: each Cloudflare data centre read the census and the counts of a site on its own, about 170 times a day per site
  (~1.7 billion of the ~3.5 billion rows read a day, 7-12 Dec 2026). With the table and the code of L315 (ALL UPDATES) a
  data centre reads one row of gw_memo, and only one request in the world reads the products again when the row is old.
  The table holds only numbers of the site's own products: never a visitor, a key or a click.
  Without the table, or with the code before L315, every site works as before: the order with ALL UPDATES does not matter.

  -Step check   READ-ONLY (the default). Per site: whether gw_memo is there and how many rows it has.
  -Step apply   with -Apply and ΕΓΚΡΙΝΩ P1 ΠΙΝΑΚΑΣ GW_MEMO 13 SITES (one phrase for the 13). First a Time Travel restore
                point of EVERY database (backup; if one is missing, nothing changes), then site by site the one statement of
                the site's migration file (CREATE TABLE IF NOT EXISTS gw_memo ...), then a check that the table is there.
                Stops at the first problem. Never the products or any other table. A site that has it already is left alone.
  -Step remove  with -Apply and ΕΓΚΡΙΝΩ P1 ΣΒΗΣΙΜΟ GW_MEMO 13 SITES: restore points first, then DROP TABLE IF EXISTS gw_memo
                on the 13. The sites go on as before (each data centre on its own).
  Files on this PC: <home>\gear-world-memo-table\ (deploy\<version> with wrangler, backups\<time>\rollback.txt)
  Report: <home>\gear-world-reports\MEMO_TABLE_<CHECK|APPLY|REMOVE>_<time>.txt (also copied to the clipboard)
  Exit: 0 done, 1 no approval, 2 wrong use, 3 Node.js, npm or a migration file, 4 Cloudflare login, 6 a database could not
        be read, 11 backup failed (nothing changed), 12 a change failed (the report says which sites are done).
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
$Statement = 'CREATE TABLE IF NOT EXISTS gw_memo (key TEXT PRIMARY KEY, value TEXT NOT NULL, at INTEGER NOT NULL, lease INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID;'
$PhraseApply = 'ΕΓΚΡΙΝΩ P1 ΠΙΝΑΚΑΣ GW_MEMO 13 SITES'
$PhraseRemove = 'ΕΓΚΡΙΝΩ P1 ΣΒΗΣΙΜΟ GW_MEMO 13 SITES'
if (-not $WorkDir) { $WorkDir = Join-Path $HOME 'gear-world-memo-table' }
if (-not $OutDir) { $OutDir = Join-Path $HOME 'gear-world-reports' }
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
# Colours without red and green (lessons L35): cyan = OK, yellow = attention, magenta = problem.
$Ok = 'Cyan'
$Warn = 'Yellow'
$Bad = 'Magenta'

# The 13 sites by their database names (as tools/seo-index.ps1), with the migration file of the table per layout.
$Sites = @(
    @{ code = 'cgw'; db = 'construction-gear-customers'; mig = '0004_gw_memo.sql' },
    @{ code = 'mgw'; db = 'mens-gear-world'; mig = '0004_gw_memo.sql' },
    @{ code = 'wgw'; db = 'womens-gear-world'; mig = '0004_gw_memo.sql' },
    @{ code = 'kgw'; db = 'kids-gear-world'; mig = '0004_gw_memo.sql' },
    @{ code = 'hgw'; db = 'home-gear-world'; mig = '0004_gw_memo.sql' },
    @{ code = 'ggw'; db = 'garden-gear-world'; mig = '0004_gw_memo.sql' },
    @{ code = 'tgw'; db = 'technology-gear-world'; mig = '0006_gw_memo.sql' },
    @{ code = 'agw'; db = 'car-gear-world'; mig = '0006_gw_memo.sql' },
    @{ code = 'vgw'; db = 'travel-gear-world'; mig = '0006_gw_memo.sql' },
    @{ code = 'sgw'; db = 'sporty-gear-world'; mig = '0006_gw_memo.sql' },
    @{ code = 'bgw'; db = 'biker-gear-world'; mig = '0006_gw_memo.sql' },
    @{ code = 'pgw'; db = 'gaming-gear-world'; mig = '0006_gw_memo.sql' },
    @{ code = 'zgw'; db = 'pets-gear-world'; mig = '0006_gw_memo.sql' }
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
    $file = Join-Path $OutDir ('MEMO_TABLE_{0}_{1}.txt' -f $Kind, $stamp)
    $n = 2
    while (Test-Path -LiteralPath $file) { $file = Join-Path $OutDir ('MEMO_TABLE_{0}_{1}_{2}.txt' -f $Kind, $stamp, $n); $n++ }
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
        $cmdFile = Join-Path ([System.IO.Path]::GetTempPath()) ('gw-memo-table-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.cmd')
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
# Is gw_memo there, and how many rows: @{ ok; has; rows; text }
function Get-Memo($site) {
    $t = Select-Rows $site.db "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'gw_memo'"
    if (-not $t.ok) { return @{ ok = $false; has = $false; rows = -1; text = $t.text } }
    if (@($t.rows).Count -lt 1) { return @{ ok = $true; has = $false; rows = -1; text = $t.text } }
    $c = Select-Rows $site.db 'SELECT COUNT(*) AS n FROM gw_memo'
    $n = -1
    if ($c.ok -and @($c.rows).Count -ge 1) { $n = [int]$c.rows[0].n }
    return @{ ok = $true; has = $true; rows = $n; text = $c.text }
}

# ---------------- start ----------------
$Step = ([string]$Step).ToLowerInvariant()
if (@('check', 'apply', 'remove') -notcontains $Step) { Say ('Άγνωστο -Step {0} (μόνο: check, apply, remove). Δεν άλλαξε τίποτα.' -f $Step) $Bad; Finish 2 }
if ($Step -eq 'apply' -and $Apply) { $Kind = 'APPLY' }
if ($Step -eq 'remove' -and $Apply) { $Kind = 'REMOVE' }
$mode = 'ΜΟΝΟ ΕΛΕΓΧΟΣ (δεν αλλάζει τίποτα)'
if ($Kind -ne 'CHECK') { $mode = '{0} (με έγκριση)' -f $Kind }
Say ('P1 ΠΙΝΑΚΑΣ gw_memo (κοινοί αριθμοί για όλα τα data centres, L315) - {0} - {1}' -f $mode, (Get-Date -Format 'yyyy-MM-dd HH:mm')) $Ok
Say ('Code version: {0}' -f (Split-Path -Leaf $repo))
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Say 'Δεν βρέθηκε το Node.js. Στείλε στο Claude αυτό το μήνυμα.' $Bad; Finish 3 }
if ($Apply -and $Step -eq 'check') { Say '-Step check μόνο διαβάζει: δεν πάει μαζί με -Apply. Δεν άλλαξε τίποτα.' $Bad; Finish 2 }

# Each site's migration file: exactly the one statement (src/lib/memo.js reads this table), or nothing is touched.
foreach ($s in $Sites) {
    $file = Join-Path (Join-Path (Join-Path (Join-Path $repo 'sites') $s.code) 'migrations') $s.mig
    $found = @()
    if (Test-Path -LiteralPath $file) { $found = @([System.IO.File]::ReadAllLines($file, [System.Text.Encoding]::UTF8) | Where-Object { $_.Trim() -and -not $_.StartsWith('--') } | ForEach-Object { $_.Trim() }) }
    if ($found.Count -ne 1 -or $found[0] -ne $Statement) {
        Say ('ΠΡΟΒΛΗΜΑ: δεν βρήκα τον πίνακα gw_memo στο sites\{0}\migrations\{1}. Δεν άλλαξε τίποτα.' -f $s.code, $s.mig) $Bad
        Finish 3
    }
    $s.file = $file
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
    $cmdFile = Join-Path ([System.IO.Path]::GetTempPath()) 'gw-memo-table-npm-ci.cmd'
    [System.IO.File]::WriteAllText($cmdFile, "@echo off`r`ncd /d `"$dest`"`r`ncall npm ci --no-audit --no-fund >nul 2>&1`r`n", [System.Text.Encoding]::ASCII)
    & $cmdFile
    $code = $LASTEXITCODE
    Remove-Item -LiteralPath $cmdFile -ErrorAction SilentlyContinue
    if ($code -ne 0) { Say 'Η εγκατάσταση (npm ci) απέτυχε. Στείλε στο Claude αυτό το μήνυμα.' $Bad; Finish 3 }
}

# 1. Read-only: the table on each site now.
Say ''
Say '1. Ο πίνακας gw_memo σε κάθε βάση τώρα (μόνο ανάγνωση):'
$state = @{}
$problems = 0
foreach ($s in $Sites) {
    $m = Get-Memo $s
    if (-not $m.ok) {
        Stop-Login $m.text
        Say ('  {0} ({1}): ΠΡΟΒΛΗΜΑ - δεν διάβασα τη βάση.' -f $s.code.ToUpper(), $s.db) $Bad
        Show-Tail $m.text
        $problems++
        continue
    }
    $state[$s.code] = $m
    if ($m.has) { Say ('  {0} ({1}): υπάρχει, {2} γραμμές' -f $s.code.ToUpper(), $s.db, $m.rows) }
    else { Say ('  {0} ({1}): δεν υπάρχει ακόμα' -f $s.code.ToUpper(), $s.db) }
}
if ($problems -gt 0) { Say ''; Say ('Αποτέλεσμα: ΠΡΟΒΛΗΜΑ - {0} βάσεις δεν διαβάστηκαν. Δεν άλλαξε τίποτα. Στείλε στο Claude αυτή την αναφορά.' -f $problems) $Bad; Finish 6 }

$missing = @($Sites | Where-Object { -not $state[$_.code].has })
$present = @($Sites | Where-Object { $state[$_.code].has })
Say ''
Say 'Τι κάνει η αλλαγή:'
Say ('  -Step apply -Apply ({0}): πρώτα σημείο επαναφοράς (Time Travel) σε ΚΑΘΕ βάση, μετά ο άδειος πίνακας gw_memo όπου λείπει ({1} από 13). Ποτέ τα products ή άλλος πίνακας.' -f $PhraseApply, $missing.Count)
Say '  Τα sites τον χρησιμοποιούν μόνο με τον κώδικα του L315 (ALL UPDATES)· χωρίς αυτόν δεν αλλάζει τίποτα γι'' αυτά.'
Say ('  Σβήσιμο, αν χρειαστεί: -Step remove -Apply ({0}). Τα sites συνεχίζουν όπως πριν.' -f $PhraseRemove)

if ($Kind -eq 'CHECK') {
    Say ''
    if ($Step -ne 'check') { Say 'Χωρίς -Apply: μόνο έλεγχος, δεν άλλαξε τίποτα.' $Warn }
    Say ('Αποτέλεσμα: ΕΝΤΑΞΕΙ (μόνο ανάγνωση, δεν άλλαξε τίποτα). Με τον πίνακα: {0} από 13.' -f $present.Count) $Ok
    Finish 0
}

$todo = $missing
$phrase = $PhraseApply
if ($Kind -eq 'REMOVE') { $todo = $present; $phrase = $PhraseRemove }
if ($todo.Count -eq 0) {
    Say ''
    if ($Kind -eq 'APPLY') { Say 'Αποτέλεσμα: ΕΝΤΑΞΕΙ - ο πίνακας υπάρχει ήδη και στις 13 βάσεις. Δεν άλλαξε τίποτα.' $Ok }
    else { Say 'Αποτέλεσμα: ΕΝΤΑΞΕΙ - ο πίνακας δεν υπάρχει σε καμία βάση. Δεν άλλαξε τίποτα.' $Ok }
    Finish 0
}
if (-not (Confirm-Approval $phrase)) { Say ''; Say 'Δεν δόθηκε η σωστή φράση. Δεν άλλαξε τίποτα.' $Warn; Finish 1 }
Say ''
Say 'Έγκριση: ΕΝΤΑΞΕΙ.' $Ok

# 2. Backup first: a Time Travel restore point of EVERY database of the run (if one is missing, nothing changes).
$bdir = Join-Path (Join-Path $WorkDir 'backups') ('{0}-{1}' -f $Kind.ToLowerInvariant(), $stamp)
New-Item -ItemType Directory -Path $bdir -Force | Out-Null
$note = New-Object System.Collections.Generic.List[string]
$note.Add(('gw_memo {0}, {1}: restore points before the change (only with approval).' -f $Kind, (Get-Date -Format 'yyyy-MM-dd HH:mm')))
$note.Add(('The commands run in the folder: {0}' -f $dest))
$note.Add('  The table only (the sites go on as before): tools/memo-table.ps1 -Step remove -Apply (phrase ' + $PhraseRemove + ').')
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

# 3. Site by site: the statement of the migration (or the DROP), then the check. Stops at the first problem.
$dropFile = Join-Path $bdir 'gw-memo-drop.sql'
[System.IO.File]::WriteAllText($dropFile, "DROP TABLE IF EXISTS gw_memo;`r`n", [System.Text.Encoding]::ASCII)
$done = New-Object System.Collections.Generic.List[string]
Say ''
if ($Kind -eq 'APPLY') { Say '3. Ο πίνακας gw_memo, site προς site:' } else { Say '3. Σβήσιμο του πίνακα gw_memo, site προς site:' }
foreach ($s in $todo) {
    $file = $s.file
    if ($Kind -eq 'REMOVE') { $file = $dropFile }
    $x = Invoke-Wrangler $dest ('d1 execute {0} --remote --file "{1}"' -f $s.db, $file)
    $m = $null
    if ($x.code -eq 0) { $m = Get-Memo $s }
    $good = ($null -ne $m -and $m.ok -and ($m.has -eq ($Kind -eq 'APPLY')))
    if (-not $good) {
        Say ('  {0}: ΠΡΟΒΛΗΜΑ - η αλλαγή δεν έγινε σωστά. Σταμάτησα εδώ. Έγιναν ήδη: {1}' -f $s.code.ToUpper(), $(if ($done.Count) { $done -join ', ' } else { 'κανένα' })) $Bad
        Show-Tail ([string]$x.text) 8
        Say ('  Επαναφορά (μόνο με έγκριση): {0}' -f $noteFile)
        Finish 12
    }
    $done.Add($s.code.ToUpper())
    if ($Kind -eq 'APPLY') { Say ('  {0}: ο πίνακας υπάρχει (άδειος): ΕΝΤΑΞΕΙ' -f $s.code.ToUpper()) $Ok }
    else { Say ('  {0}: ο πίνακας σβήστηκε: ΕΝΤΑΞΕΙ' -f $s.code.ToUpper()) $Ok }
}

Say ''
if ($Kind -eq 'APPLY') {
    Say ('Έγινε σε: {0}. Τα products και οι άλλοι πίνακες ΔΕΝ άλλαξαν.' -f ($done -join ', ')) $Ok
    Say 'Τα sites αρχίζουν να μοιράζονται τους αριθμούς μόλις ανέβει ο κώδικας του L315 (ALL UPDATES). Έλεγχος: -Step check (μόνο ανάγνωση).'
} else {
    Say ('Σβήστηκε σε: {0}. Τα sites συνεχίζουν όπως πριν, κάθε data centre μόνο του.' -f ($done -join ', ')) $Ok
}
Say ('Επαναφορά (μόνο με έγκριση): {0}' -f $noteFile)
Say 'Αποτέλεσμα: ΕΤΟΙΜΟ' $Ok
Finish 0
