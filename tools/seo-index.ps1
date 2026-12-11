<#
.SYNOPSIS
  The index allowlist of the 13 sites (chat 1, 11 Dec 2026, src/lib/seo-index.js): which product pages each site lets
  Google index. Read-only unless -Apply and the typed approval phrase ΕΓΚΡΙΝΩ SEO INDEX ALL (all 13 sites, one phrase).

.DESCRIPTION
  Google dropped Men's Gear World (29 Nov) and Technology Gear World (24 Oct) the day after imports of thousands of thin,
  duplicated product pages. With the sites' switch on (site.config.js seoIndex: true) and a filled table seo_index in the
  site's D1, only the products on the list are "index" and in the sitemaps; every other product page still opens for
  visitors (200, the same page) with "noindex,follow", and category pages after page 5 are noindex. Without the table,
  or with it empty, every page is as before, so the order with ALL UPDATES does not matter.
  The list of each site (tools/seo-index.mjs):
    old  there before 15 Nov 2026 (-Before), a price check in the last 30 days, active, a retailer that delivers to the UK;
    gsc  Search Console impressions in the last 90 days (tools/seo-index-data/<site>.txt: at least 10 impressions or a
         click; a full export on top with -SearchConsole);
    one home per product across the 13 sites: the same product (retailer + its own product id) is indexed on one site
    only: the one with the most impressions, else the one that has had it longest, else the first in the network order.
  A site where no product qualifies gets one row with id 0: no product page of that site is indexed.

  Without -Apply: READ-ONLY. Reads the 13 databases (SELECT only: the highest id, then the old products by id ranges and
                  the Search Console products by id) and shows, per site, how many products the list would have and why.
  With -Apply:    CHANGES ONLY THE TABLES seo_index* (never products), one approval for all the sites of the run:
                  ΕΓΚΡΙΝΩ SEO INDEX ALL (with -Only: ΕΓΚΡΙΝΩ SEO INDEX <SITE,SITE>). First a Time Travel restore point
                  (backup) of EVERY database, then site by site: a new table seo_index_next with the list, a count check,
                  the swap (the previous list stays as seo_index_prev), a count check (stops at the first problem).
  -Step status    READ-ONLY: per site, whether the list is there, how many rows and when it was written.
  -Only mgw,wgw   write only these sites (the plan still reads all 13 for the home rule).
  -Before 2026-11-15   the "old" day (also per site: '2026-11-15,tgw:2026-10-24').
  -SearchConsole <file, folder or .zip>   extra Search Console exports (Pages.csv) on top of the data files of the repo.
  Going back (printed in the report and next to the backups): the previous list (seo_index_prev), the rule off without a
              deploy (an empty seo_index = every page as before), or the whole database to the restore point.

  Files on this PC: <home>\gear-world-seo-index\ (deploy\<version> with wrangler, plans\<time>\, backups\)
  Report: <home>\gear-world-reports\SEO_INDEX_<PLAN|APPLY|STATUS>_<time>.txt (copied to the clipboard), and with -Apply one
          report per site: SEO_INDEX_APPLY_<SITE>_<time>.txt
#>
param(
    [string]$Step = 'plan',
    [string]$Only = '',
    [switch]$Apply,
    [string]$Approve = '',
    [string]$Before = '',
    [string]$SearchConsole = '',
    [string]$WorkDir = '',
    [string]$OutDir = '',
    [switch]$SkipInstall,
    [switch]$NoClipboard
)

$ErrorActionPreference = 'Stop'
# Lessons L58: wrangler's JSON (retailer names in any language) is read as UTF-8, not with the console code page.
try { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { }
$repo = Split-Path -Parent $PSScriptRoot
$Statement = 'CREATE TABLE IF NOT EXISTS seo_index (product_id INTEGER PRIMARY KEY, reason TEXT NOT NULL, added_at TEXT NOT NULL);'
if (-not $WorkDir) { $WorkDir = Join-Path $HOME 'gear-world-seo-index' }
if (-not $OutDir) { $OutDir = Join-Path $HOME 'gear-world-reports' }
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
# Colours without red and green (lessons L35): cyan = OK, yellow = attention, magenta = problem.
$Ok = 'Cyan'
$Warn = 'Yellow'
$Bad = 'Magenta'

# The 13 sites by their database names, as the other D1 tools find them (d1-photo-column.ps1). Migration file per layout.
$Sites = @(
    @{ code = 'cgw'; db = 'construction-gear-customers'; mig = '0003_seo_index.sql'; domain = 'constructiongearworld.com' },
    @{ code = 'mgw'; db = 'mens-gear-world'; mig = '0003_seo_index.sql'; domain = 'mensgearworld.com' },
    @{ code = 'wgw'; db = 'womens-gear-world'; mig = '0003_seo_index.sql'; domain = 'womensgearworld.com' },
    @{ code = 'kgw'; db = 'kids-gear-world'; mig = '0003_seo_index.sql'; domain = 'kidsgearworld.com' },
    @{ code = 'hgw'; db = 'home-gear-world'; mig = '0003_seo_index.sql'; domain = 'homegearworld.com' },
    @{ code = 'ggw'; db = 'garden-gear-world'; mig = '0003_seo_index.sql'; domain = 'gardengearworld.com' },
    @{ code = 'tgw'; db = 'technology-gear-world'; mig = '0005_seo_index.sql'; domain = 'technologygearworld.com' },
    @{ code = 'agw'; db = 'car-gear-world'; mig = '0005_seo_index.sql'; domain = 'cargearworld.com' },
    @{ code = 'vgw'; db = 'travel-gear-world'; mig = '0005_seo_index.sql'; domain = 'travelgearworld.com' },
    @{ code = 'sgw'; db = 'sporty-gear-world'; mig = '0005_seo_index.sql'; domain = 'sportygearworld.com' },
    @{ code = 'bgw'; db = 'biker-gear-world'; mig = '0005_seo_index.sql'; domain = 'bikergearworld.com' },
    @{ code = 'pgw'; db = 'gaming-gear-world'; mig = '0005_seo_index.sql'; domain = 'gaminggearworld.com' },
    @{ code = 'zgw'; db = 'pets-gear-world'; mig = '0005_seo_index.sql'; domain = 'petsgearworld.com' }
)

$L = New-Object System.Collections.Generic.List[string]
$PerSite = @{}
function Say([string]$text, [string]$color = '') {
    $L.Add($text)
    if ($color) { Write-Host $text -ForegroundColor $color } else { Write-Host $text }
}
# A line of one site: in the main report and in that site's own report.
function SaySite([string]$code, [string]$text, [string]$color = '') {
    if (-not $PerSite.ContainsKey($code)) { $PerSite[$code] = New-Object System.Collections.Generic.List[string] }
    $PerSite[$code].Add($text)
    Say $text $color
}

function Hide-Ids([string]$Text) {
    $t = [regex]::Replace($Text, '\b([0-9a-fA-F]{4})[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b', '${1}-masked-id')
    return [regex]::Replace($t, '\b([0-9a-fA-F]{4})[0-9a-fA-F]{28}\b', '${1}-masked-id')
}

$Kind = 'PLAN'
function Finish([int]$code) {
    if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
    $utf8 = New-Object System.Text.UTF8Encoding($true)
    if ($Kind -eq 'APPLY') {
        foreach ($c in @($PerSite.Keys | Sort-Object)) {
            $sf = Join-Path $OutDir ('SEO_INDEX_APPLY_{0}_{1}.txt' -f $c.ToUpper(), $stamp)
            $head = @(('SEO INDEX {0} - {1}' -f $c.ToUpper(), (Get-Date -Format 'yyyy-MM-dd HH:mm')), ('Code version: {0}' -f (Split-Path -Leaf $repo)), '')
            [System.IO.File]::WriteAllText($sf, (Hide-Ids (($head + @($PerSite[$c])) -join "`r`n")), $utf8)
        }
    }
    $file = Join-Path $OutDir ('SEO_INDEX_{0}_{1}.txt' -f $Kind, $stamp)
    $n = 2
    while (Test-Path -LiteralPath $file) { $file = Join-Path $OutDir ('SEO_INDEX_{0}_{1}_{2}.txt' -f $Kind, $stamp, $n); $n++ }
    $text = Hide-Ids ($L -join "`r`n")
    [System.IO.File]::WriteAllText($file, $text, $utf8)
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
    $t = ($sb.ToString().ToUpperInvariant() -replace '\s+', ' ' -replace '\s*,\s*', ',').Trim()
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
# The characters & | < > ^ % never go to the command line (the SELECTs of seo-index.mjs use BETWEEN, never < or >).
# -Retry: on a network error or a busy database try again, up to 3 times (only for reads, which are safe to repeat).
function Invoke-Wrangler([string]$Folder, [string]$Arguments, [switch]$Retry) {
    if ($Arguments -match '[&|<>^%]') { throw 'Unsafe characters in wrangler arguments' }
    $lines = @('@echo off', ('cd /d "{0}"' -f $Folder), 'set CI=true', 'set WRANGLER_SEND_METRICS=false', 'set FORCE_COLOR=0', 'set NO_COLOR=1', ('call npx --yes wrangler {0} 2>&1' -f $Arguments))
    $tries = 1
    if ($Retry) { $tries = 3 }
    $result = $null
    for ($try = 1; $try -le $tries; $try++) {
        $cmdFile = Join-Path ([System.IO.Path]::GetTempPath()) ('gw-seo-index-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.cmd')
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

# The JSON array that wrangler printed with --json, as a flat array of its items (PowerShell 5.1 and 7 alike, L76).
function Get-JsonArray([string]$text) {
    $m = [regex]::Match($text, '(?m)^\s*\[')
    $j = $text.LastIndexOf(']')
    if (-not $m.Success -or $j -le $m.Index) { return $null }
    try { $parsed = ConvertFrom-Json -InputObject $text.Substring($m.Index, $j - $m.Index + 1) } catch { return $null }
    $items = New-Object System.Collections.ArrayList
    foreach ($x in @($parsed)) { if ($null -ne $x) { [void]$items.Add($x) } }
    return , $items.ToArray()
}

# One read-only SELECT (small answers): @{ ok; rows; text }
function Select-Rows([string]$db, [string]$sql) {
    if ($sql -notmatch '^SELECT ') { throw 'Only SELECT here' }
    $r = Invoke-Wrangler $dest ('d1 execute {0} --remote --json --command "{1}"' -f $db, $sql) -Retry
    if ($r.code -ne 0) { return @{ ok = $false; rows = @(); text = $r.text } }
    $j = Get-JsonArray $r.text
    if ($null -eq $j -or $j.Count -lt 1) { return @{ ok = $false; rows = @(); text = $r.text } }
    return @{ ok = $true; rows = @($j[0].results); text = $r.text }
}

# How many products a UK visitor (and Google) can see on the site now: the site's own /api/stats (public, read-only, kept an
# hour by the site, the number the Hub shows). -1 when it does not answer (the plan still goes on).
function Get-Visible($site) {
    if ($env:GW_TEST_SEO_STATS) { return [long]$env:GW_TEST_SEO_STATS }
    try {
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        $resp = Invoke-WebRequest -UseBasicParsing -TimeoutSec 30 -Uri ('https://{0}/api/stats' -f $site.domain) -Headers @{ 'User-Agent' = 'GearWorldQA-bot/1.0 (seo-index plan)' }
        $j = ConvertFrom-Json -InputObject $resp.Content
        return [long]$j.products
    } catch { return -1 }
}

function Show-Tail([string]$text, [int]$n = 6) {
    foreach ($line in @($text -split "`n" | Select-Object -Last $n)) { Say ('      ' + $line) }
}

function Stop-Login([string]$text) {
    if ($text -match '(?i)not authenticated|wrangler login') { Say 'Το wrangler δεν είναι συνδεδεμένο στο Cloudflare. Στείλε στο Claude αυτό το μήνυμα.' $Bad; Finish 4 }
}

# The tables seo_index* that a database has now (only SELECT on sqlite_master): @{ ok; names; text }
function Get-SeoTables([string]$db) {
    $r = Select-Rows $db "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('seo_index', 'seo_index_prev', 'seo_index_next') ORDER BY name"
    return @{ ok = $r.ok; names = @($r.rows | ForEach-Object { [string]$_.name }); text = $r.text }
}
function Get-Count([string]$db, [string]$table) {
    if ($table -notmatch '^seo_index(_next|_prev)?$') { throw 'bad table' }
    $r = Select-Rows $db ('SELECT COUNT(*) AS n FROM {0}' -f $table)
    if (-not $r.ok -or $r.rows.Count -lt 1) { return -1 }
    return [int]$r.rows[0].n
}

function Get-RollbackLines($site, [string]$bookmark, [string]$sqlDir, [bool]$hadPrev) {
    $bm = '<bookmark>'
    if ($bookmark) { $bm = $bookmark }
    $lines = @(
        ('Επαναφορά {0} (μόνο με έγκριση, από τον φάκελο {1}):' -f $site.code.ToUpper(), $dest),
        ('  A) ο κανόνας κλειστός χωρίς ανέβασμα κώδικα (άδειος πίνακας = κάθε σελίδα όπως πριν):'),
        ('     npx wrangler d1 execute {0} --remote --file "{1}"' -f $site.db, (Join-Path $sqlDir ('{0}-off.sql' -f $site.code)))
    )
    if ($hadPrev) {
        $lines += '  B) η προηγούμενη λίστα (seo_index_prev):'
        $lines += ('     npx wrangler d1 execute {0} --remote --file "{1}"' -f $site.db, (Join-Path $sqlDir ('{0}-rollback.sql' -f $site.code)))
    }
    $lines += '  C) όλη η βάση όπως ήταν πριν (αναιρεί και κάθε εισαγωγή μετά· 30 μέρες):'
    $lines += ('     npx wrangler d1 time-travel restore {0} --bookmark={1}' -f $site.db, $bm)
    $lines += ('  Κλειστό για πάντα σε αυτό το site: seoIndex: false στο sites\{0}\site.config.js και ALL UPDATES.' -f $site.code)
    return $lines
}

# ---------------- start ----------------
$Step = ([string]$Step).ToLowerInvariant()
if (@('plan', 'apply', 'status') -notcontains $Step) { Say ('Άγνωστο -Step {0} (μόνο: plan, apply, status). Δεν άλλαξε τίποτα.' -f $Step) $Bad; Finish 2 }
if ($Step -eq 'status') { $Kind = 'STATUS' }
elseif ($Apply) { $Kind = 'APPLY' }
$mode = 'ΜΟΝΟ ΕΛΕΓΧΟΣ (δεν αλλάζει τίποτα)'
if ($Kind -eq 'APPLY') { $mode = 'APPLY (με έγκριση)' }
Say ('SEO INDEX (λίστα ευρετηρίασης των 13 sites) - {0} - {1}' -f $mode, (Get-Date -Format 'yyyy-MM-dd HH:mm')) $Ok
Say ('Code version: {0}' -f (Split-Path -Leaf $repo))
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Say 'Δεν βρέθηκε το Node.js. Στείλε στο Claude αυτό το μήνυμα.' $Bad; Finish 3 }
if ($Apply -and $Step -eq 'status') { Say '-Step status μόνο διαβάζει: δεν πάει μαζί με -Apply. Δεν άλλαξε τίποτα.' $Bad; Finish 2 }
if ($Step -eq 'apply' -and -not $Apply) { Say 'Χωρίς -Apply: μόνο το πλάνο, δεν αλλάζει τίποτα.' $Warn }
if ($Before -and $Before -notmatch '^(([a-z]{3}:)?\d{4}-\d{2}-\d{2})(,([a-z]{3}:)?\d{4}-\d{2}-\d{2})*$') { Say ('Λάθος -Before: {0} (π.χ. 2026-11-15 ή 2026-11-15,tgw:2026-10-24). Δεν άλλαξε τίποτα.' -f $Before) $Bad; Finish 2 }

$run = @($Sites)
$allSites = $true
if ($Only) {
    $want = @($Only.ToLowerInvariant() -split '[,\s]+' | Where-Object { $_ })
    $unknown = @($want | Where-Object { $w = $_; -not ($Sites | Where-Object { $_.code -eq $w }) })
    if ($unknown.Count -gt 0) { Say ('Άγνωστο site στο -Only: {0} (μόνο: {1})' -f ($unknown -join ', '), (($Sites | ForEach-Object { $_.code }) -join ', ')) $Bad; Finish 2 }
    $run = @($Sites | Where-Object { $want -contains $_.code })
    $allSites = ($run.Count -eq $Sites.Count)
}
$Phrase = 'ΕΓΚΡΙΝΩ SEO INDEX ALL'
if (-not $allSites) { $Phrase = 'ΕΓΚΡΙΝΩ SEO INDEX ' + (($run | ForEach-Object { $_.code.ToUpper() }) -join ',') }

# Each site's table: exactly the statement of its migration file (and of src/lib/seo-index.js), or nothing is touched.
foreach ($s in $Sites) {
    $file = Join-Path (Join-Path (Join-Path (Join-Path $repo 'sites') $s.code) 'migrations') $s.mig
    $found = @()
    if (Test-Path -LiteralPath $file) { $found = @([System.IO.File]::ReadAllLines($file, [System.Text.Encoding]::UTF8) | Where-Object { $_.Trim() -and -not $_.StartsWith('--') } | ForEach-Object { $_.Trim() }) }
    if ($found.Count -ne 1 -or $found[0] -ne $Statement) {
        Say ('ΠΡΟΒΛΗΜΑ: δεν βρήκα τον πίνακα της λίστας στο sites\{0}\migrations\{1}. Δεν άλλαξε τίποτα.' -f $s.code, $s.mig) $Bad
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
    $cmdFile = Join-Path ([System.IO.Path]::GetTempPath()) 'gw-seo-index-npm-ci.cmd'
    [System.IO.File]::WriteAllText($cmdFile, "@echo off`r`ncd /d `"$dest`"`r`ncall npm ci --no-audit --no-fund >nul 2>&1`r`n", [System.Text.Encoding]::ASCII)
    & $cmdFile
    $code = $LASTEXITCODE
    Remove-Item -LiteralPath $cmdFile -ErrorAction SilentlyContinue
    if ($code -ne 0) { Say 'Η εγκατάσταση (npm ci) απέτυχε. Στείλε στο Claude αυτό το μήνυμα.' $Bad; Finish 3 }
}
$mjs = Join-Path $PSScriptRoot 'seo-index.mjs'

# ================= status =================
if ($Step -eq 'status') {
    Say ''
    Say 'Η λίστα κάθε site τώρα (μόνο ανάγνωση):'
    $problems = 0
    foreach ($s in $run) {
        $cfg = [System.IO.File]::ReadAllText((Join-Path (Join-Path (Join-Path $repo 'sites') $s.code) 'site.config.js'))
        $switch = 'ΚΛΕΙΣΤΟΣ'
        if ($cfg -match '(?m)^\s*seoIndex:\s*true\s*,') { $switch = 'ΑΝΟΙΧΤΟΣ' }
        $t = Get-SeoTables $s.db
        if (-not $t.ok) { Stop-Login $t.text; Say ('  {0}: ΠΡΟΒΛΗΜΑ - δεν διάβασα τη βάση.' -f $s.code.ToUpper()) $Bad; Show-Tail $t.text; $problems++; continue }
        if ($t.names -notcontains 'seo_index') { Say ('  {0}: διακόπτης {1} σε αυτή την έκδοση· δεν υπάρχει λίστα: κάθε σελίδα όπως πριν' -f $s.code.ToUpper(), $switch) $Warn; continue }
        $r = Select-Rows $s.db 'SELECT COUNT(*) AS n, MAX(added_at) AS added, SUM(CASE WHEN product_id = 0 THEN 1 ELSE 0 END) AS zero FROM seo_index'
        if (-not $r.ok -or $r.rows.Count -lt 1) { Say ('  {0}: ΠΡΟΒΛΗΜΑ - δεν διάβασα τη λίστα.' -f $s.code.ToUpper()) $Bad; $problems++; continue }
        $row = $r.rows[0]
        $what = '{0} προϊόντα' -f $row.n
        if ([int]$row.n -eq 0) { $what = 'άδεια: κάθε σελίδα όπως πριν' }
        elseif ([int]$row.zero -gt 0 -and [int]$row.n -eq 1) { $what = 'κανένα προϊόν στο Google (μόνο το σημάδι 0)' }
        Say ('  {0}: διακόπτης {1} σε αυτή την έκδοση· λίστα: {2}, γράφτηκε {3}· άλλοι πίνακες: {4}' -f $s.code.ToUpper(), $switch, $what, $row.added, ((@($t.names | Where-Object { $_ -ne 'seo_index' }) -join ', '))) $Ok
    }
    Say ''
    if ($problems -gt 0) { Say 'Αποτέλεσμα: ΠΡΟΣΟΧΗ (δες τα παραπάνω). Δεν άλλαξε τίποτα.' $Warn; Finish 2 }
    Say 'Αποτέλεσμα: ΕΝΤΑΞΕΙ (μόνο ανάγνωση, δεν άλλαξε τίποτα)' $Ok
    Finish 0
}

# ================= plan (read-only) =================
$planDir = Join-Path (Join-Path $WorkDir 'plans') $stamp
$pn = 2
while (Test-Path -LiteralPath $planDir) { $planDir = Join-Path (Join-Path $WorkDir 'plans') ('{0}_{1}' -f $stamp, $pn); $pn++ }
$rawDir = Join-Path $planDir 'raw'
New-Item -ItemType Directory -Path $rawDir -Force | Out-Null
$sqlDir = Join-Path $planDir 'sql'

# Extra Search Console exports (-SearchConsole): a .csv, a .zip of the export, or a folder with them.
$extra = New-Object System.Collections.Generic.List[string]
if ($SearchConsole) {
    if (-not (Test-Path -LiteralPath $SearchConsole)) { Say ('Δεν βρέθηκε το -SearchConsole: {0}. Δεν άλλαξε τίποτα.' -f $SearchConsole) $Bad; Finish 2 }
    $items = @()
    if ((Get-Item -LiteralPath $SearchConsole).PSIsContainer) { $items = @(Get-ChildItem -LiteralPath $SearchConsole -Recurse -File | Where-Object { $_.Extension -match '^\.(csv|zip)$' }) }
    else { $items = @(Get-Item -LiteralPath $SearchConsole) }
    $zn = 0
    foreach ($it in $items) {
        if ($it.Extension -eq '.zip') {
            $zn++
            $to = Join-Path $planDir ('gsc-zip-{0}' -f $zn)
            Expand-Archive -LiteralPath $it.FullName -DestinationPath $to -Force
            foreach ($c in @(Get-ChildItem -LiteralPath $to -Recurse -File -Filter '*.csv')) { $extra.Add($c.FullName) }
        } elseif ($it.Extension -eq '.csv') { $extra.Add($it.FullName) }
    }
    Say ('Επιπλέον αρχεία Search Console: {0}' -f $extra.Count)
}
$extraArgs = @()
foreach ($f in $extra) { $extraArgs += @('--extra', $f) }
$beforeArgs = @()
if ($Before) { $beforeArgs = @('--before', $Before) }

Say ''
Say '1. Διαβάζω τις 13 βάσεις (μόνο SELECT, για τον κανόνα «ένα σπίτι ανά προϊόν»):'
$problems = 0
$visible = @{}
foreach ($s in $Sites) {
    $visible[$s.code] = Get-Visible $s
    $mx = Select-Rows $s.db 'SELECT MAX(id) AS m FROM products'
    if (-not $mx.ok -or $mx.rows.Count -lt 1) {
        Stop-Login $mx.text
        Say ('  {0} ({1}): ΠΡΟΒΛΗΜΑ - δεν διάβασα τη βάση.' -f $s.code.ToUpper(), $s.db) $Bad
        Show-Tail $mx.text
        $problems++
        continue
    }
    $max = 0
    if ($null -ne $mx.rows[0].m) { $max = [long]$mx.rows[0].m }
    $sels = @(& node $mjs selects --site $s.code --max $max @beforeArgs @extraArgs)
    if ($LASTEXITCODE -ne 0) { Say ('  {0}: ΠΡΟΒΛΗΜΑ - το seo-index.mjs δεν έφτιαξε τα SELECT. Δεν άλλαξε τίποτα.' -f $s.code.ToUpper()) $Bad; Finish 3 }
    $i = 0
    $failed = $false
    foreach ($sql in $sels) {
        if (-not $sql) { continue }
        $i++
        $r = Invoke-Wrangler $dest ('d1 execute {0} --remote --json --command "{1}"' -f $s.db, $sql) -Retry
        if ($r.code -ne 0 -or -not ($r.text -match '"results"')) {
            Stop-Login $r.text
            Say ('  {0}: ΠΡΟΒΛΗΜΑ - το SELECT {1} απέτυχε.' -f $s.code.ToUpper(), $i) $Bad
            Show-Tail $r.text
            $failed = $true
            break
        }
        [System.IO.File]::WriteAllText((Join-Path $rawDir ('{0}-{1:D4}.txt' -f $s.code, $i)), $r.text, (New-Object System.Text.UTF8Encoding($false)))
    }
    if ($failed) { $problems++; continue }
    Say ('  {0} ({1}): μέγιστο id {2}, {3} SELECT: ΕΝΤΑΞΕΙ' -f $s.code.ToUpper(), $s.db, $max, $i)
}
if ($problems -gt 0) { Say ''; Say ('Αποτέλεσμα: ΠΡΟΒΛΗΜΑ - {0} βάσεις δεν διαβάστηκαν. Δεν άλλαξε τίποτα. Στείλε στο Claude αυτή την αναφορά.' -f $problems) $Bad; Finish 5 }

$onlyArgs = @()
if (-not $allSites) { $onlyArgs = @('--only', (($run | ForEach-Object { $_.code }) -join ',')) }
$json = (@(& node $mjs plan --dir $planDir @onlyArgs @beforeArgs @extraArgs) -join "`n")
if ($LASTEXITCODE -ne 0) { Say 'ΠΡΟΒΛΗΜΑ: το seo-index.mjs δεν έφτιαξε το πλάνο. Δεν άλλαξε τίποτα. Στείλε στο Claude αυτή την αναφορά.' $Bad; Say $json; Finish 3 }
$plan = ConvertFrom-Json -InputObject $json

Say ''
Say ('2. Πλάνο (φράση: {0}):' -f $Phrase)
Say ('   Κανόνας: «old» = υπήρχε πριν από {0} με έλεγχο τιμής τις τελευταίες 30 μέρες· «gsc» = εμφανίσεις στο Search Console (90 μέρες)· ένα σπίτι ανά προϊόν στο δίκτυο.' -f $plan.before)
foreach ($s in $Sites) {
    $p = $plan.sites.($s.code)
    if (-not $p) { continue }
    $to = @()
    if ($p.notHomeTo) { foreach ($prop in $p.notHomeTo.PSObject.Properties) { $to += ('{0} {1}' -f $prop.Value, $prop.Name.ToUpper()) } }
    $toText = ''
    if ($to.Count -gt 0) { $toText = ' (σπίτι τους: ' + ($to -join ', ') + ')' }
    $vis = '?'
    $share = ''
    if ([long]$visible[$s.code] -ge 0) {
        $vis = [string]$visible[$s.code]
        if ([long]$visible[$s.code] -gt 0) { $share = ' ({0}%)' -f [math]::Round(100.0 * [long]$p.listed / [long]$visible[$s.code], 1) }
    }
    $line = '   {0}: {1} προϊόντα στη λίστα από {9} ορατά στο ΗΒ σήμερα{10} (old {2}, gsc {3}); έξω: {4} όχι για το ΗΒ ή παλιά τιμή, {5} με σπίτι άλλο site{6}; Search Console: {7} ids, {8} δεν είναι ενεργά' -f $s.code.ToUpper(), $p.listed, $p.old, $p.gsc, $p.hidden, $p.notHome, $toText, $p.gscAsked, $p.gscMissing, $vis, $share
    if ($p.write) {
        $color = ''
        if ([int]$p.listed -eq 0) { $color = $Warn; $line += ' - ΚΑΝΕΝΑ προϊόν: καμία σελίδα προϊόντος αυτού του site στο Google (μόνο αρχική και κατηγορίες)' }
        SaySite $s.code $line $color
    } else { Say ($line + ' (δεν γράφεται σε αυτή την εκτέλεση)') }
}
Say ('   Αρχεία του πλάνου (SQL ανά site): {0}' -f $sqlDir)
Say '   «Ορατά στο ΗΒ σήμερα» = το /api/stats κάθε site: όσα βλέπουν η Google και ένας επισκέπτης από το ΗΒ· τα υπόλοιπα μένουν ανοιχτά με noindex.'
Say '   Γράφονται ΜΟΝΟ οι πίνακες seo_index* (ποτέ τα products). Πριν από κάθε αλλαγή: σημείο επαναφοράς (Time Travel) κάθε βάσης.'
Say '   Τα sites (με τον κώδικα του ALL UPDATES) διαβάζουν τη λίστα αμέσως· οι σελίδες στην cache αλλάζουν μέσα σε λίγα λεπτά.'

if ($Kind -ne 'APPLY') {
    Say ''
    Say 'Αποτέλεσμα: ΕΝΤΑΞΕΙ (μόνο έλεγχος, δεν άλλαξε τίποτα)' $Ok
    Say ('Για την αλλαγή: -Apply και η φράση {0}' -f $Phrase)
    Finish 0
}

# ================= apply =================
if (-not (Confirm-Approval $Phrase)) { Say ''; Say 'Δεν δόθηκε η σωστή φράση. Δεν άλλαξε τίποτα.' $Warn; Finish 1 }
Say ''
Say 'Έγκριση: ΕΝΤΑΞΕΙ.' $Ok

# a. Backups of EVERY site of the run before any change: a Time Travel restore point, the tables seo_index* and their size.
$bdir = Join-Path $WorkDir 'backups'
if (-not (Test-Path -LiteralPath $bdir)) { New-Item -ItemType Directory -Path $bdir -Force | Out-Null }
$todo = New-Object System.Collections.ArrayList
foreach ($s in $run) {
    $tt = Invoke-Wrangler $dest ('d1 time-travel info {0}' -f $s.db) -Retry
    $bm = [regex]::Match($tt.text, '[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{32}')
    if ($tt.code -ne 0 -or -not $bm.Success) {
        SaySite $s.code ('a. {0}: δεν πήρα σημείο επαναφοράς: ΔΕΝ άλλαξε καμία βάση.' -f $s.code.ToUpper()) $Bad
        Show-Tail $tt.text
        Finish 11
    }
    $t = Get-SeoTables $s.db
    if (-not $t.ok) { SaySite $s.code ('a. {0}: δεν διάβασα τους πίνακες seo_index*: ΔΕΝ άλλαξε καμία βάση.' -f $s.code.ToUpper()) $Bad; Finish 11 }
    $had = ($t.names -contains 'seo_index')
    $prevRows = -1
    if ($had) { $prevRows = Get-Count $s.db 'seo_index' }
    $note = Join-Path $bdir ('{0}-seo-index-before-{1}.txt' -f $s.code, $stamp)
    $lines = @(('{0} ({1}): η λίστα ευρετηρίασης πριν από την αλλαγή, {2}. bookmark: {3}' -f $s.code.ToUpper(), $s.db, (Get-Date -Format 'yyyy-MM-dd HH:mm'), $bm.Value),
        ('Πίνακες seo_index* πριν: {0}; γραμμές seo_index πριν: {1}' -f $(if ($t.names.Count) { $t.names -join ', ' } else { 'κανένας' }), $(if ($had) { $prevRows } else { '-' }))) + @(Get-RollbackLines $s $bm.Value $sqlDir $true)
    [System.IO.File]::WriteAllText($note, (($lines -join "`r`n") + "`r`n"), (New-Object System.Text.UTF8Encoding($false)))
    [void]$todo.Add(@{ site = $s; bookmark = $bm.Value; had = $had; prevRows = $prevRows; note = $note })
    SaySite $s.code ('a. {0}: σημείο επαναφοράς και σημείωμα: {1}' -f $s.code.ToUpper(), $note) $Ok
}

# b. Site by site: the new list in seo_index_next, its count, the swap, the count again (stops at the first problem).
$done = New-Object System.Collections.Generic.List[string]
foreach ($t in $todo) {
    $s = $t.site
    $p = $plan.sites.($s.code)
    $wantRows = [int]$p.tableRows
    $fill = Join-Path $sqlDir ('{0}-fill.sql' -f $s.code)
    $x = Invoke-Wrangler $dest ('d1 execute {0} --remote --file "{1}"' -f $s.db, $fill)
    $got = -1
    if ($x.code -eq 0) { $got = Get-Count $s.db 'seo_index_next' }
    if ($x.code -ne 0 -or $got -ne $wantRows) {
        SaySite $s.code ('b. {0}: ΠΡΟΒΛΗΜΑ - η νέα λίστα δεν γράφτηκε σωστά ({1} από {2} γραμμές). Η live λίστα ΔΕΝ άλλαξε. Σταμάτησα εδώ. Έγιναν ήδη: {3}' -f $s.code.ToUpper(), $got, $wantRows, $(if ($done.Count) { $done -join ', ' } else { 'κανένα' })) $Bad
        Show-Tail $x.text 8
        Finish 12
    }
    $swap = Join-Path $sqlDir ('{0}-swap-first.sql' -f $s.code)
    if ($t.had) { $swap = Join-Path $sqlDir ('{0}-swap.sql' -f $s.code) }
    $y = Invoke-Wrangler $dest ('d1 execute {0} --remote --file "{1}"' -f $s.db, $swap)
    $now = -1
    if ($y.code -eq 0) { $now = Get-Count $s.db 'seo_index' }
    if ($y.code -ne 0 -or $now -ne $wantRows) {
        SaySite $s.code ('b. {0}: ΠΡΟΒΛΗΜΑ - η αλλαγή της λίστας δεν έγινε σωστά (τώρα {1} γραμμές, ήθελα {2}). Σταμάτησα εδώ. Έγιναν ήδη: {3}' -f $s.code.ToUpper(), $now, $wantRows, $(if ($done.Count) { $done -join ', ' } else { 'κανένα' })) $Bad
        Show-Tail $y.text 8
        foreach ($line in (Get-RollbackLines $s $t.bookmark $sqlDir $t.had)) { SaySite $s.code ('   ' + $line) }
        Finish 13
    }
    $done.Add($s.code.ToUpper())
    $what = '{0} προϊόντα' -f $p.listed
    if ([int]$p.listed -eq 0) { $what = 'κανένα προϊόν (το σημάδι 0)' }
    SaySite $s.code ('b. {0}: η λίστα είναι live: {1} (πριν: {2}). ΕΝΤΑΞΕΙ' -f $s.code.ToUpper(), $what, $(if ($t.had) { $t.prevRows } else { 'καμία λίστα' })) $Ok
    foreach ($line in (Get-RollbackLines $s $t.bookmark $sqlDir $t.had)) { SaySite $s.code ('   ' + $line) }
}

Say ''
Say ('Η λίστα γράφτηκε σε: {0}' -f ($done -join ', ')) $Ok
Say 'Έλεγχος: -Step status (μόνο ανάγνωση). Στο Google φαίνεται σε μέρες ή εβδομάδες (νέο crawl, sitemap).'
Say 'Αποτέλεσμα: ΕΤΟΙΜΟ' $Ok
Finish 0
