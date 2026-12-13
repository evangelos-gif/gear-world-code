<#
.SYNOPSIS
  Repair of product names broken by the tidy step of 20 Oct 2026 on ONE older Gear World site (MGW, WGW or KGW),
  or (-FromLinkwiseFeed) of names with "�" from the Linkwise download (L304) on HGW, WGW, MGW, KGW, SGW or AGW.

.DESCRIPTION
  The tidy tool read the database through the Windows console code page instead of UTF-8, so "KIDS<right single quote> Helmet" was
  written back as "KIDSÔÇÖ Helmet". Rules: tools/cleanup-rules/fixnames.mjs. The right name is the feed name
  (never touched) without its size/colour; a name is changed only when every readable character stays the same.
  Also (16 Nov 2026, chat 9, lessons L167) UTF-8 read once as Latin-1/Windows-1252 that came so from the feed (Reidl on
  CGW: "SchlÃ¼ssel" -> "Schlüssel", "â€“" -> "–"): each broken letter is read again only when its bytes are exactly one
  UTF-8 letter; a real Â, â or Ã in a name is never touched.
  -FromLinkwiseFeed (13 Dec 2026, lessons L304): until the fix of readCsvRecords a Greek letter cut between two network
  chunks of a Linkwise download became "��" ("AMIO Βούρτσα καθ��ρισμού"). After a new Linkwise download with the fixed
  tool, each broken field (product_name, feed_product_name, merchant_category, brand) takes the text of the same product
  in LINKWISE_<programme>.csv.gz (-Archive, the feed folder), only when every other character is the same (each run of
  "�" is one or two characters). Rules: tools/cleanup-rules/fixnames-feed.mjs. Never product_slug, updated_at or prices.
  Without -Apply: READ-ONLY. Shows every name before -> after. Changes nothing.
  With -Apply and the approval phrase ΕΓΚΡΙΝΩ FIX NAMES <SITE> (e.g. ΕΓΚΡΙΝΩ FIX NAMES KGW): saves the change and
  rollback files on this PC, takes a Cloudflare Time Travel restore point, applies the change (by id), checks again.
  Nothing is hidden or deleted.
  Report: <home>\gear-world-reports\FIXNAMES_<SITE>_<time>.txt (also copied to the clipboard)
#>
param(
    [Parameter(Mandatory = $true)][ValidateSet('mgw', 'wgw', 'kgw', 'cgw', 'hgw', 'agw', 'sgw')][string]$Site,
    [switch]$FromLinkwiseFeed,
    [string]$Archive = '',
    [switch]$Apply,
    [string]$Approve = '',
    [string]$WorkDir = '',
    [string]$OutDir = '',
    [switch]$NoClipboard
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$SiteInfo = @{
    mgw = @{ db = 'mens-gear-world'; domain = 'mensgearworld.com'; work = 'mens-gear-world-engine' }
    wgw = @{ db = 'womens-gear-world'; domain = 'womensgearworld.com'; work = 'womens-gear-world-engine' }
    kgw = @{ db = 'kids-gear-world'; domain = 'kidsgearworld.com'; work = 'kids-gear-world-engine' }
    cgw = @{ db = 'construction-gear-customers'; domain = 'constructiongearworld.com'; work = 'construction-gear-world-engine' }
    hgw = @{ db = 'home-gear-world'; domain = 'homegearworld.com'; work = 'home-gear-world-engine' }
    agw = @{ db = 'car-gear-world'; domain = 'cargearworld.com'; work = 'car-gear-world'; layout = 'new' }
    sgw = @{ db = 'sporty-gear-world'; domain = 'sportygearworld.com'; work = 'sporty-gear-world'; layout = 'new' }
}
# The database layout: older sites have feed_product_name, newer ones (AGW, SGW) do not.
$Layout = 'old'
if ($SiteInfo[$Site].layout) { $Layout = $SiteInfo[$Site].layout }
if (-not $Archive) { $Archive = Join-Path (Join-Path $HOME 'Downloads') 'GW_AWIN_BULK_ARCHIVE' }
$DbName = $SiteInfo[$Site].db
$Domain = $SiteInfo[$Site].domain
if (-not $OutDir) { $OutDir = Join-Path $HOME 'gear-world-reports' }
if (-not $WorkDir) {
    $WorkDir = Join-Path $HOME $SiteInfo[$Site].work
    if (-not (Test-Path -LiteralPath $WorkDir)) { $WorkDir = Join-Path $HOME 'gear-world-import' }
}
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'

$L = New-Object System.Collections.Generic.List[string]
function Say([string]$text, [string]$color = '') {
    $L.Add($text)
    if ($color) { Write-Host $text -ForegroundColor $color } else { Write-Host $text }
}

function Finish([int]$code) {
    if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
    $file = Join-Path $OutDir ('FIXNAMES_{0}_{1}.txt' -f $Site.ToUpper(), $stamp)
    $n = 2
    while (Test-Path -LiteralPath $file) { $file = Join-Path $OutDir ('FIXNAMES_{0}_{1}_{2}.txt' -f $Site.ToUpper(), $stamp, $n); $n++ }
    $text = $L -join "`r`n"
    [System.IO.File]::WriteAllText($file, $text, (New-Object System.Text.UTF8Encoding($true)))
    if (-not $NoClipboard) { try { Set-Clipboard -Value $text } catch { } }
    Write-Host ''
    Write-Host ('Η αναφορά γράφτηκε: {0}' -f $file)
    if (-not $NoClipboard) { Write-Host 'Αντιγράφηκε στο πρόχειρο. Πήγαινε στη συζήτηση με το Claude και πάτα Ctrl+V.' -ForegroundColor Green }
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
        Write-Host ('Για να συνεχίσω, γράψε ακριβώς: {0}' -f $phrase) -ForegroundColor Yellow
        Write-Host '(ή πάτα Enter για να σταματήσω χωρίς αλλαγές)'
        # Lines left over from the paste (an empty last line) would answer the prompt by themselves (8 Nov 2026).
        try { $Host.UI.RawUI.FlushInputBuffer() } catch { }
        $typed = Read-Host 'Έγκριση'
    }
    return ((Normalize-Phrase $typed) -eq (Normalize-Phrase $phrase))
}

# Runs wrangler through a temporary .cmd file, so output is plain text in Windows PowerShell 5.1.
# -Retry: on a network error ("fetch failed") or a passing Cloudflare error, try again, up to 3 times. Passing errors:
# 7403 'account not authorized' (23 Oct 2026, between two successful calls) and 10000 'Authentication error' (24 Oct
# 2026: the 1-hour wrangler sign-in ran out mid-run, L43). Only for calls that are safe to repeat.
function Invoke-Wrangler([string]$Folder, [string]$Arguments, [switch]$Retry) {
    if ($Arguments -match '[&|<>^%]') { throw 'Unsafe characters in wrangler arguments' }
    $tmp = [System.IO.Path]::GetTempPath()
    $lines = @('@echo off', ('cd /d "{0}"' -f $Folder), 'set CI=true', 'set WRANGLER_SEND_METRICS=false', 'set FORCE_COLOR=0', 'set NO_COLOR=1', ('call npx --yes wrangler {0} 2>&1' -f $Arguments))
    $tries = 1
    if ($Retry) { $tries = 3 }
    $result = $null
    for ($try = 1; $try -le $tries; $try++) {
        $cmdFile = Join-Path $tmp ('gw-wrangler-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.cmd')
        [System.IO.File]::WriteAllText($cmdFile, ($lines -join "`r`n") + "`r`n", [System.Text.Encoding]::ASCII)
        # wrangler writes UTF-8. Windows PowerShell reads a program's output with the console code page (850, 737...),
        # which turned Kids + right single quote into 'KidsÔÇÖ' and those names were written back to the database. Read it as UTF-8.
        $oldEnc = $null
        try { $oldEnc = [Console]::OutputEncoding; [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { }
        try {
            $out = @(& $cmdFile)
            $code = $LASTEXITCODE
        } finally {
            Remove-Item -LiteralPath $cmdFile -ErrorAction SilentlyContinue
            if ($oldEnc) { try { [Console]::OutputEncoding = $oldEnc } catch { } }
        }
        $text = (($out | ForEach-Object { "$_" }) -join "`n") -replace '\x1b\[[0-9;]*m', ''
        $result = @{ code = $code; text = $text }
        $network = $text -match '(?i)fetch failed|connectivity issue|ECONNRESET|ETIMEDOUT|EAI_AGAIN|ENOTFOUND|socket hang up|code: 7403|code: 10000|Not currently importing anything'
        if ($code -eq 0 -or -not $network -or $try -eq $tries) { break }
        Say ('Προσωρινό πρόβλημα με το Cloudflare. Ξαναδοκιμάζω σε {0} δευτερόλεπτα ({1}/{2})...' -f (5 * $try), ($try + 1), $tries) 'Yellow'
        Start-Sleep -Seconds (5 * $try)
    }
    return $result
}

function Get-JsonArray([string]$text) {
    $i = $text.IndexOf('[')
    $j = $text.LastIndexOf(']')
    if ($i -lt 0 -or $j -le $i) { return $null }
    try { return @($text.Substring($i, $j - $i + 1) | ConvertFrom-Json) } catch { return $null }
}

# Read-only SELECT on the site database. Returns the rows, or $null on error.
function Select-Rows([string]$sql) {
    if ($sql -notmatch '^\s*(SELECT|WITH) ' -or $sql -match '(?i)\b(UPDATE|INSERT|DELETE|DROP|ALTER|CREATE|REPLACE INTO)\b') { throw 'Only SELECT here' }
    $r = Invoke-Wrangler $WorkDir ('d1 execute {0} --remote --json --command "{1}"' -f $DbName, $sql) -Retry
    if ($r.code -ne 0) { Say $r.text; return $null }
    $j = Get-JsonArray $r.text
    if ($null -eq $j) { Say $r.text; return $null }
    # The comma keeps an empty result as an empty list (not $null, which means an error here).
    return ,@($j[0].results)
}


# Read-only SELECT whose wrangler output is saved to a file (Node reads it; big results stay out of PowerShell JSON).
function Save-Rows([string]$part, [string]$file) {
    $sql = ((@(& node $rules sql $Layout)) -join ' ').Trim()
    if ($sql -notmatch '^\s*SELECT ' -or $sql -match '(?i)\b(UPDATE|INSERT|DELETE|DROP|ALTER|CREATE)\b') { throw 'Only SELECT here' }
    $r = Invoke-Wrangler $WorkDir ('d1 execute {0} --remote --json --command "{1}"' -f $DbName, $sql) -Retry
    if ($r.code -ne 0 -or $r.text.IndexOf('[') -lt 0) { Say $r.text; return $false }
    [System.IO.File]::WriteAllText($file, $r.text, (New-Object System.Text.UTF8Encoding($false)))
    return $true
}

function Make-Plan([string]$dir) {
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    $rf = Join-Path $dir 'rows.json.txt'
    if (-not (Save-Rows 'names' $rf)) { return $null }
    if ($FromLinkwiseFeed) { & node $rules plan $rf $dir $Layout $Archive } else { & node $rules plan $rf $dir }
    if ($LASTEXITCODE -ne 0) { return $null }
    $c = ([System.IO.File]::ReadAllText((Join-Path $dir 'counts.txt'))).Trim() -split '\s+'
    return @{ hide = 0; rename = [int]$c[0]; skip = [int]$c[1]; text = [System.IO.File]::ReadAllText((Join-Path $dir 'plan.txt'), [System.Text.Encoding]::UTF8) }
}

Write-Host ''
$mode = 'ΔΟΚΙΜΗ - ΜΟΝΟ ΑΝΑΓΝΩΣΗ'
if ($Apply) { $mode = 'ΑΛΛΑΓΗ (με έγκριση)' }
Say ('Επισκευή ονομάτων προϊόντων στο {0} ({1}) - {2}' -f $Site.ToUpper(), $Domain, $mode) 'Cyan'
Say ('Ώρα: {0}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm'))
$rules = Join-Path (Join-Path (Join-Path $repo 'tools') 'cleanup-rules') 'fixnames.mjs'
if ($FromLinkwiseFeed) {
    $rules = Join-Path (Join-Path (Join-Path $repo 'tools') 'cleanup-rules') 'fixnames-feed.mjs'
    Say ('Τρόπος: ονόματα με «�» από τη λήψη του Linkwise (L304), από τα feeds στο {0}' -f $Archive)
    if (-not (Test-Path -LiteralPath $Archive)) { Say ('Δεν βρήκα τον φάκελο των feeds: {0}' -f $Archive) 'Red'; Finish 3 }
} elseif ($Layout -ne 'old') {
    Say ('Στο {0} η επισκευή γίνεται μόνο με -FromLinkwiseFeed.' -f $Site.ToUpper()) 'Red'; Finish 2
}
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Say 'Δεν βρέθηκε το Node.js.' 'Red'; Finish 3 }
if (-not (Test-Path -LiteralPath $WorkDir)) { New-Item -ItemType Directory -Path $WorkDir -Force | Out-Null }

$bdir = Join-Path $WorkDir 'backups'
$runDir = Join-Path $bdir ('{0}-fixnames-{1}' -f $Site, $stamp)
$p = Make-Plan $runDir
if ($null -eq $p) { Say 'Δεν μπόρεσα να διαβάσω τη βάση (σύνδεση στο Cloudflare;). Δεν άλλαξε τίποτα.' 'Red'; Finish 4 }
foreach ($line in ($p.text -split "`n")) { if ($line.Trim()) { Say $line.TrimEnd() } else { Say '' } }
Say ''
Say 'Τι θα γίνει με -Apply:'
Say ('  - Αρχεία αλλαγής και επαναφοράς στο {0}, και σημείο επαναφοράς (Cloudflare Time Travel)' -f $runDir)
Say ('  - Διόρθωση {0} ονομάτων. Δεν κρύβεται και δεν σβήνεται τίποτα.' -f $p.rename)
Say ('  - Αλλάζει ΜΟΝΟ η βάση του {0}. Κανένας κώδικας, κανένα άλλο site, κανένα deploy.' -f $Site.ToUpper())
$phrase = 'ΕΓΚΡΙΝΩ FIX NAMES {0}' -f $Site.ToUpper()
if (($p.hide + $p.rename) -lt 1) { Say ''; Say 'Δεν υπάρχει τίποτα να αλλάξει.' 'Green'; Finish 0 }
if (-not $Apply) { Say ''; Say 'Δοκιμή μόνο (χωρίς -Apply): δεν άλλαξε τίποτα.' 'Green'; Say ('Η φράση έγκρισης: {0}' -f $phrase); Finish 0 }
if (-not (Confirm-Approval $phrase)) { Say 'Δεν δόθηκε έγκριση: σταμάτησα χωρίς αλλαγές.' 'Yellow'; Finish 1 }

$changeFile = Join-Path $runDir 'change.sql'
$undoFile = Join-Path $runDir 'rollback.sql'
$tt = Invoke-Wrangler $WorkDir ('d1 time-travel info {0}' -f $DbName) -Retry
$bm = [regex]::Match($tt.text, '[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{32}')
if ($tt.code -ne 0 -or -not $bm.Success) { Say 'Δεν πήρα σημείο επαναφοράς: δεν άλλαξε τίποτα.' 'Red'; Say $tt.text; Finish 11 }
$undoCmd = 'npx wrangler d1 execute {0} --remote --file "{1}"' -f $DbName, $undoFile
$restoreCmd = 'npx wrangler d1 time-travel restore {0} --bookmark={1}' -f $DbName, $bm.Value
$note = @(
    ('{0} database before the name repair, {1}' -f $Site.ToUpper(), (Get-Date -Format 'yyyy-MM-dd HH:mm')),
    ('bookmark: {0}' -f $bm.Value),
    ('{0} names repaired. Files: {1}' -f $p.rename, $runDir),
    'To go back, ONLY with approval, run in PowerShell one of:',
    ('  cd "{0}"' -f $WorkDir),
    ('  A) undo only this repair:  {0}' -f $undoCmd),
    ('  B) the whole database as it was:  {0}' -f $restoreCmd),
    'B also undoes any other change made to the database after this moment.'
) -join "`r`n"
[System.IO.File]::WriteAllText((Join-Path $runDir 'restore-point.txt'), $note, (New-Object System.Text.UTF8Encoding($false)))
Say ('Αρχεία επαναφοράς: {0}' -f $runDir) 'Green'

# Every statement is by id and sets a fixed value, so repeating it after a network error is harmless.
$x = Invoke-Wrangler $WorkDir ('d1 execute {0} --remote --file "{1}"' -f $DbName, $changeFile) -Retry
if ($x.code -ne 0) { Say 'Λάθος στην αλλαγή. Σταμάτησα.' 'Red'; Say $x.text; Say ('Επαναφορά (μόνο με έγκριση): {0}' -f $undoCmd); Finish 12 }

$check = Make-Plan (Join-Path $runDir 'check')
if ($null -eq $check -or $check.rename -gt 0) {
    $left = 'unknown'
    if ($check) { $left = $check.rename }
    Say ('ΠΡΟΣΟΧΗ: μένουν {0} αλλαγές. Στείλε την αναφορά στο Claude.' -f $left) 'Yellow'
    Finish 13
}
$now = Select-Rows 'SELECT COUNT(*) AS n FROM products WHERE is_active = 1'
$nowN = '?'
if ($now) { $nowN = $now[0].n }
Say ''
Say ('ΕΤΟΙΜΟ: διορθώθηκαν {0} ονόματα. Ενεργά τώρα στο {1}: {2}' -f $p.rename, $Site.ToUpper(), $nowN) 'Green'
Say ('Δες το: https://{0}/ (η αρχική και οι κατηγορίες ανανεώνονται μέσα σε λίγα λεπτά)' -f $Domain)
Say ('Αν χρειαστεί επαναφορά (μόνο με έγκριση): {0}' -f $undoCmd)
Finish 0
