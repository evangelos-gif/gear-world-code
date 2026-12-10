<#
.SYNOPSIS
  The nightly feed refresh («Γ», lessons L266, L283): the private Worker gear-world-feed-refresh reads, every night in the
  cloud, the Awin feeds of the shops on the 13 Gear World sites. PHASE 1 = REHEARSAL: it only records what a refresh
  WOULD change (prices, pictures, stock, hides, dates) in its own tables of gear-world-awin and never writes to a site
  database. PHASE 2 = WRITE (the owner's decision of 7 Dec 2026, L283, only with -Step write and its own phrase): it
  writes ONLY price, stock and the "price checked" date to the 13 site databases (and hides what the planner hides),
  NEVER a picture, within a nightly write budget. Read-only unless -Apply and the typed approval phrase.

.DESCRIPTION
  -Step check    READ-ONLY (default). Cloudflare login; gear-world-awin and the 13 site databases (found by NAME; the IDs
                 never reach a report); the Worker, the code version it runs, its key (the NAME only, never the value), the
                 switch, the last runs, whether this PC has the Awin feed key of awin-feed-download (not opened), and the
                 REHEARSAL REPORT of the last cycle: per site, what a refresh WOULD change, and the feeds that were held
                 (L168: far fewer products than last time), stale (L39: older than 30 days) or failed. From phase 2 also:
                 the Worker's mode, the night's write budget (used / total), what was WRITTEN per site, the feeds that were
                 duplicate (one shop, one feed per cycle) or stopped by the budget, and the rows hidden in the last cycle.
  -Step apply    CHANGES CLOUDFLARE ONLY, one approval: ΕΓΚΡΙΝΩ ΑΝΑΝΕΩΣΗ ΤΙΜΩΝ ΠΡΟΒΑ. The site databases are only read.
                 First the live-version guard (L156): a Worker that runs a version this one does not contain is never
                 replaced (exit 13). Then:
                   1. backup: a Time Travel restore point of gear-world-awin and a dated copy (export) on this PC;
                   2. the tables feed_refresh_runs, feed_refresh_meta, feed_refresh_feeds, feed_refresh_plan in
                      gear-world-awin (sites/feed-refresh/migrations, their own migrations list); nothing else changes;
                   3. the private Worker gear-world-feed-refresh (no public address, every hour at :37, REFRESH_MODE
                      rehearsal), bound to the 13 site databases and gear-world-awin found by name now, deployed with
                      --var GW_COMMIT:<this version>, which is also written to feed_refresh_meta;
                   4. the key AWIN_FEED_KEY, when the Worker does not have it yet (or with -ReplaceKey): taken from this PC's
                      encrypted file of awin-feed-download (<home>\gear-world-secrets\awin-feed-key.dat, DPAPI), or typed
                      at a hidden prompt when there is none; tested with ONE call to the Awin feed list, then handed to
                      wrangler through its input only (secret bulk): never shown, written to a file or put in the report.
                 The apply step never turns the switch on. When the Worker exists but its tables are gone (a restore of
                 gear-world-awin), apply makes only the tables (backup first) and stops; the Worker writes its version at
                 its next run (:37), then run apply again. The report says how to undo exactly what this run made.
  -Step write    PHASE 2, one approval: ΕΓΚΡΙΝΩ ΑΝΑΝΕΩΣΗ ΤΙΜΩΝ ΕΓΓΡΑΦΗ. Needs the rehearsal Worker, its tables and its key.
                   0. the live-version guard (L156), as apply;
                   1. backup of gear-world-awin (Time Travel restore point and a dated copy on this PC);
                   2. a Time Travel restore point (bookmark, read-only) of EACH of the 13 site databases, written with the
                      exact "wrangler d1 time-travel restore" commands into the dated backup folder; if one is missing,
                      nothing changes;
                   3. migration 0002 in gear-world-awin: feed_refresh_hidden (every hidden row) and feed_refresh_plan.applied;
                   4. the Worker deployed again with the deploy variable REFRESH_MODE = write and GW_COMMIT (the template
                      stays the rehearsal). It writes from the next night run (01:37 UTC; inside the night window, the next :37).
                 The way back is ONE command: -Step rehearsal (or apply) with ΕΓΚΡΙΝΩ ΑΝΑΝΕΩΣΗ ΤΙΜΩΝ ΠΡΟΒΑ, or at once
                 -Step disable. The report prints every undo.
  -Step rehearsal  The same as apply (ΕΓΚΡΙΝΩ ΑΝΑΝΕΩΣΗ ΤΙΜΩΝ ΠΡΟΒΑ): the Worker deployed again from the template, in
                 REHEARSAL; the way back from write.
  -Step unhide   THE WAY BACK FOR HIDES (L283), one approval: ΕΓΚΡΙΝΩ ΑΝΑΝΕΩΣΗ ΤΙΜΩΝ ΕΠΑΝΑΦΟΡΑ ΚΡΥΜΜΕΝΩΝ. Shows again ONLY rows
                 listed in feed_refresh_hidden for one cycle (-Cycle 'yyyy-MM-dd HH:mm:ss', default the last cycle; -Site
                 cgw,agw for some sites), and only where the site row is still hidden, with the recorded shop name and
                 the date the Worker wrote when it hid it (anything else is left alone, and every UPDATE says so in its
                 WHERE); the row gets its old date back. The plan (counts per site) first; then a Time Travel restore point
                 of gear-world-awin and of every site it changes; then the SQL (tools/feed-refresh-unhide.mjs: at most
                 50 statements a file, 90 ids a statement) and shown_at in feed_refresh_hidden. The Worker never hides a
                 row shown again. The SQL, its undo and the restore points stay in the dated backup folder.
  -Step keys     CHANGES THE WORKER'S KEY ONLY, one approval: ΕΓΚΡΙΝΩ ΑΝΑΝΕΩΣΗ ΤΙΜΩΝ ΚΛΕΙΔΙ. Step 4 alone, always with
                 the key of this PC (a new key after awin-feed-download). Needs the Worker and the tables.
  -Step disable  CHANGES ONE VALUE, one approval: ΕΓΚΡΙΝΩ ΑΝΑΝΕΩΣΗ ΤΙΜΩΝ ΠΑΥΣΗ. The switch off (feed_refresh_meta
                 enabled = 0): no Awin call and no site database read from the next run.
  -Step enable   CHANGES ONE VALUE, one approval: ΕΓΚΡΙΝΩ ΑΝΑΝΕΩΣΗ ΤΙΜΩΝ ΕΝΑΡΞΗ. The switch on again.
  Report: <home>\gear-world-reports\FEED_REFRESH_<STEP>_<time>.txt (also copied to the clipboard)
#>
param(
    [ValidateSet('check', 'apply', 'rehearsal', 'write', 'unhide', 'keys', 'disable', 'enable')]
    [string]$Step = 'check',
    [string]$Cycle = '',
    [string]$Site = '',
    [switch]$Apply,
    [string]$Approve = '',
    [string]$PcHome = '',
    [string]$WorkDir = '',
    [string]$OutDir = '',
    [string]$SecretFile = '',
    [string]$SecretEnvPrefix = '',
    [switch]$ReplaceKey,
    [switch]$SkipInstall,
    [switch]$NoClipboard
)

$ErrorActionPreference = 'Stop'
# HTTPS with TLS 1.2: Windows PowerShell 5.1 may still offer only older TLS, which GitHub, Cloudflare and Awin refuse (L106).
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$repo = Split-Path -Parent $PSScriptRoot
$PhraseApply = 'ΕΓΚΡΙΝΩ ΑΝΑΝΕΩΣΗ ΤΙΜΩΝ ΠΡΟΒΑ'
$PhraseKeys = 'ΕΓΚΡΙΝΩ ΑΝΑΝΕΩΣΗ ΤΙΜΩΝ ΚΛΕΙΔΙ'
$PhraseOff = 'ΕΓΚΡΙΝΩ ΑΝΑΝΕΩΣΗ ΤΙΜΩΝ ΠΑΥΣΗ'
$PhraseOn = 'ΕΓΚΡΙΝΩ ΑΝΑΝΕΩΣΗ ΤΙΜΩΝ ΕΝΑΡΞΗ'
# Phase 2 (owner 7 Dec 2026, lessons L283): the Worker writes price, stock and the "price checked" date to the sites.
$PhraseWrite = 'ΕΓΚΡΙΝΩ ΑΝΑΝΕΩΣΗ ΤΙΜΩΝ ΕΓΓΡΑΦΗ'
# The way back for hides (L283): only rows the Worker recorded in feed_refresh_hidden, with every guard.
$PhraseUnhide = 'ΕΓΚΡΙΝΩ ΑΝΑΝΕΩΣΗ ΤΙΜΩΝ ΕΠΑΝΑΦΟΡΑ ΚΡΥΜΜΕΝΩΝ'
$UnhideCore = Join-Path (Join-Path $repo 'tools') 'feed-refresh-unhide.mjs'
# -Step rehearsal is apply under its own name: the way back from write is the same deploy of the rehearsal template.
$RehearsalStep = ($Step -eq 'rehearsal')
if ($RehearsalStep) { $Step = 'apply' }
$WorkerName = 'gear-world-feed-refresh'
$SalesDb = 'gear-world-awin'
$AwinPage = 'https://ui.awin.com/'
# The 13 sites and their databases (src/feed-refresh.js FEED_SITES; the tests check they agree).
$Sites = @(
    @{ Code = 'cgw'; Db = 'construction-gear-customers'; Layout = 'legacy' },
    @{ Code = 'mgw'; Db = 'mens-gear-world'; Layout = 'legacy' },
    @{ Code = 'wgw'; Db = 'womens-gear-world'; Layout = 'legacy' },
    @{ Code = 'kgw'; Db = 'kids-gear-world'; Layout = 'legacy' },
    @{ Code = 'hgw'; Db = 'home-gear-world'; Layout = 'legacy' },
    @{ Code = 'ggw'; Db = 'garden-gear-world'; Layout = 'legacy' },
    @{ Code = 'tgw'; Db = 'technology-gear-world'; Layout = 'native' },
    @{ Code = 'agw'; Db = 'car-gear-world'; Layout = 'native' },
    @{ Code = 'vgw'; Db = 'travel-gear-world'; Layout = 'native' },
    @{ Code = 'sgw'; Db = 'sporty-gear-world'; Layout = 'native' },
    @{ Code = 'bgw'; Db = 'biker-gear-world'; Layout = 'native' },
    @{ Code = 'pgw'; Db = 'gaming-gear-world'; Layout = 'native' },
    @{ Code = 'zgw'; Db = 'pets-gear-world'; Layout = 'native' }
)
$NewTables = @('feed_refresh_runs', 'feed_refresh_meta', 'feed_refresh_feeds', 'feed_refresh_plan')
# Phase 2 (migration 0002): the record of hidden rows; the same migration adds feed_refresh_plan.applied.
$WriteTables = @('feed_refresh_hidden')
$SecretName = 'AWIN_FEED_KEY'
if (-not $PcHome) { $PcHome = $HOME }
if (-not $WorkDir) { $WorkDir = Join-Path $PcHome 'gear-world-feed-refresh' }
if (-not $OutDir) { $OutDir = Join-Path $PcHome 'gear-world-reports' }
if (-not $SecretFile) { $SecretFile = Join-Path (Join-Path $PcHome 'gear-world-secrets') 'awin-feed-key.dat' }
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$script:Secrets = New-Object System.Collections.Generic.List[string]

$L = New-Object System.Collections.Generic.List[string]
function Hide-Secrets([string]$text) {
    foreach ($s in $script:Secrets) { if ($s -and $s.Length -ge 6) { $text = $text.Replace($s, '[κλειδί]') } }
    return ($text -replace '(?i)(apikey/)[^/\s]+', '${1}***')
}
function Say([string]$text, [string]$color = '') {
    $text = Hide-Secrets $text
    $L.Add($text)
    if ($color) { Write-Host $text -ForegroundColor $color } else { Write-Host $text }
}

# Cloudflare IDs (databases, versions, restore points) never go into a report.
function Hide-Ids([string]$Text) {
    $t = [regex]::Replace($Text, '\b([0-9a-fA-F]{4})[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b', '${1}-masked-id')
    return [regex]::Replace($t, '\b([0-9a-fA-F]{4})[0-9a-fA-F]{28}\b', '${1}-masked-id')
}

function Finish([int]$code) {
    if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
    $name = $Step.ToUpper()
    if ($RehearsalStep) { $name = 'REHEARSAL' }
    $file = Join-Path $OutDir ('FEED_REFRESH_{0}_{1}.txt' -f $name, $stamp)
    $n = 2
    while (Test-Path -LiteralPath $file) { $file = Join-Path $OutDir ('FEED_REFRESH_{0}_{1}_{2}.txt' -f $name, $stamp, $n); $n++ }
    $text = Hide-Secrets (Hide-Ids ($L -join "`r`n"))
    [System.IO.File]::WriteAllText($file, $text, (New-Object System.Text.UTF8Encoding($true)))
    if (-not $NoClipboard) { try { Set-Clipboard -Value $text } catch { } }
    Write-Host ''
    Write-Host ('Η αναφορά γράφτηκε: {0}' -f $file)
    if (-not $NoClipboard) { Write-Host 'Αντιγράφηκε στο πρόχειρο. Πήγαινε στη συζήτηση με το Claude και πάτα Ctrl+V.' -ForegroundColor Green }
    exit $code
}
trap {
    Say ('Απρόβλεπτο σφάλμα: {0}' -f $_.Exception.Message) 'Red'
    Say 'Σταμάτησα εδώ. Ό,τι γράφει πιο πάνω έγινε, τίποτα μετά. Στείλε την αναφορά στο Claude.' 'Red'
    Finish 9
}

# The live-version guard of the site tools (lessons L156): Get-GwCommit, Get-GwVersionVar, Test-GwContains.
. (Join-Path (Join-Path (Join-Path $repo 'tools') 'lib') 'live-guard.ps1')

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

# The key: from the hidden prompt (never echoed), or in the tests from the variable <prefix>AWIN_FEED_KEY. '' = nothing.
function Read-Key([string]$Prompt) {
    $plain = ''
    if ($SecretEnvPrefix) {
        $plain = [string][System.Environment]::GetEnvironmentVariable($SecretEnvPrefix + $SecretName)
    } else {
        try { $Host.UI.RawUI.FlushInputBuffer() } catch { }
        $sec = Read-Host $Prompt -AsSecureString
        $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
        try { $plain = [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) } finally { [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
    }
    $plain = ([string]$plain).Trim()
    if ($plain) { $script:Secrets.Add($plain) }
    return $plain
}

# The Awin feed key kept encrypted for this Windows user (DPAPI) by awin-feed-download: the key, or '' when there is none.
function Read-PcKey([string]$Path) {
    if (-not (Test-Path -LiteralPath $Path)) { return '' }
    $t = ''
    try {
        $sec = ConvertTo-SecureString ([System.IO.File]::ReadAllText($Path).Trim())
        $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
        try { $t = [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) } finally { [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
    } catch { return '' }
    $t = ([string]$t).Trim()
    if ($t) { $script:Secrets.Add($t) }
    return $t
}

function New-CmdFile([string]$Folder, [string]$Arguments) {
    $lines = @('@echo off', ('cd /d "{0}"' -f $Folder), 'set CI=true', 'set WRANGLER_SEND_METRICS=false', 'set FORCE_COLOR=0', 'set NO_COLOR=1', ('call npx --yes wrangler {0} 2>&1' -f $Arguments))
    $cmdFile = Join-Path ([System.IO.Path]::GetTempPath()) ('gw-feedrefresh-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.cmd')
    [System.IO.File]::WriteAllText($cmdFile, ($lines -join "`r`n") + "`r`n", [System.Text.Encoding]::ASCII)
    return $cmdFile
}

# Runs wrangler through a temporary .cmd file, so output is plain text in Windows PowerShell 5.1.
# -Retry: on a network error or a passing Cloudflare error (7403, 10000: lessons L43), try again, up to 3 times.
function Invoke-Wrangler([string]$Folder, [string]$Arguments, [switch]$Retry) {
    if ($Arguments -match '[&|<>^%]') { throw 'Unsafe characters in wrangler arguments' }
    $tries = 1
    if ($Retry) { $tries = 3 }
    $result = $null
    for ($try = 1; $try -le $tries; $try++) {
        $cmdFile = New-CmdFile $Folder $Arguments
        $oldEnc = $null
        try { $oldEnc = [Console]::OutputEncoding; [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { }
        try {
            $out = @(& $cmdFile)
            $code = $LASTEXITCODE
        } finally {
            if ($oldEnc) { try { [Console]::OutputEncoding = $oldEnc } catch { } }
            Remove-Item -LiteralPath $cmdFile -ErrorAction SilentlyContinue
        }
        $text = (($out | ForEach-Object { "$_" }) -join "`n") -replace '\x1b\[[0-9;]*m', ''
        $result = @{ code = $code; text = $text }
        $passing = $text -match '(?i)fetch failed|connectivity issue|ECONNRESET|ETIMEDOUT|EAI_AGAIN|ENOTFOUND|socket hang up|code: 7403|code: 10000'
        if ($code -eq 0 -or -not $passing -or $try -eq $tries) { break }
        Say ('Προσωρινό πρόβλημα με το Cloudflare. Ξαναδοκιμάζω σε {0} δευτερόλεπτα ({1}/{2})...' -f (5 * $try), ($try + 1), $tries) 'Yellow'
        Start-Sleep -Seconds (5 * $try)
    }
    return $result
}

# The key goes to wrangler through its standard input only (secret bulk): never on a command line, in a file or in the report.
function Set-WorkerKey([string]$Folder, [string]$Key) {
    $json = '{"' + $SecretName + '":' + (ConvertTo-Json $Key -Compress) + '}'
    $cmdFile = New-CmdFile $Folder ('secret bulk --name {0}' -f $WorkerName)
    try {
        $out = @($json | & $cmdFile)
        $code = $LASTEXITCODE
    } finally {
        Remove-Item -LiteralPath $cmdFile -ErrorAction SilentlyContinue
        $json = ''
    }
    $text = Hide-Secrets ((($out | ForEach-Object { "$_" }) -join "`n") -replace '\x1b\[[0-9;]*m', '')
    return @{ code = $code; text = $text }
}

# The JSON array that wrangler printed with --json (warnings before it are skipped), as a flat array of its items.
# Windows PowerShell 5.1 gives a JSON array back as ONE object and PowerShell 7 as its items (lessons L76).
function Get-JsonArray([string]$text) {
    $m = [regex]::Match($text, '(?m)^\s*\[')
    $j = $text.LastIndexOf(']')
    if (-not $m.Success -or $j -le $m.Index) { return $null }
    try { $parsed = ConvertFrom-Json -InputObject $text.Substring($m.Index, $j - $m.Index + 1) } catch { return $null }
    $items = New-Object System.Collections.ArrayList
    foreach ($x in @($parsed)) { if ($null -ne $x) { [void]$items.Add($x) } }
    return , $items.ToArray()
}

# Copy of this repo version, ready for wrangler (npm ci once per version, so the wrangler version is fixed).
function Prepare-Deploy {
    $ver = (Split-Path -Leaf $repo) -replace '[^A-Za-z0-9\-]', ''
    $dest = Join-Path (Join-Path $WorkDir 'deploy') $ver
    if (-not (Test-Path -LiteralPath (Join-Path $dest 'package.json'))) {
        New-Item -ItemType Directory -Path $dest -Force | Out-Null
        foreach ($item in @('src', 'sites', 'package.json', 'package-lock.json')) {
            $src = Join-Path $repo $item
            if (Test-Path -LiteralPath $src) { Copy-Item -LiteralPath $src -Destination $dest -Recurse -Force }
        }
    }
    if (-not $SkipInstall -and -not (Test-Path -LiteralPath (Join-Path $dest 'node_modules'))) {
        Say 'Εγκαθιστώ τα εργαλεία (npm ci, μία φορά ανά έκδοση, 1-2 λεπτά)...'
        $cmdFile = Join-Path ([System.IO.Path]::GetTempPath()) 'gw-feedrefresh-npm-ci.cmd'
        [System.IO.File]::WriteAllText($cmdFile, "@echo off`r`ncd /d `"$dest`"`r`ncall npm ci --no-audit --no-fund >nul 2>&1`r`n", [System.Text.Encoding]::ASCII)
        & $cmdFile
        $code = $LASTEXITCODE
        Remove-Item -LiteralPath $cmdFile -ErrorAction SilentlyContinue
        if ($code -ne 0) { Say 'Η εγκατάσταση (npm ci) απέτυχε. Στείλε στο Claude αυτό το μήνυμα.' 'Red'; Finish 3 }
    }
    return $dest
}

# The IDs of the databases by name (@{ name = id }), $null when the list could not be read.
function Get-DbIds([string]$folder) {
    $r = Invoke-Wrangler $folder 'd1 list --json' -Retry
    if ($r.code -ne 0) { return $null }
    $j = Get-JsonArray $r.text
    if ($null -eq $j) { return $null }
    $ids = @{}
    foreach ($d in $j) { if ([string]$d.name -and [string]$d.uuid) { $ids[[string]$d.name] = [string]$d.uuid } }
    return $ids
}

# The names of the Worker's secrets (never values), 'missing' when there is no Worker, $null when unreadable.
function Get-SecretNames([string]$folder) {
    $r = Invoke-Wrangler $folder ('secret list --name {0}' -f $WorkerName) -Retry
    if ($r.code -ne 0) {
        if ($r.text -match '(?i)code: 10007|does not exist|not found') { return , @('missing') }
        return $null
    }
    $j = Get-JsonArray $r.text
    if ($null -eq $j) { return $null }
    $names = New-Object System.Collections.ArrayList
    foreach ($s in $j) { if ([string]$s.name) { [void]$names.Add([string]$s.name) } }
    return , $names.ToArray()
}

function Get-WorkerState([string]$folder) {
    $r = Invoke-Wrangler $folder ('deployments list --name {0}' -f $WorkerName) -Retry
    if ($r.code -eq 0 -and $r.text -match 'Version\(s\):') { return 'yes' }
    if ($r.text -match '(?i)code: 10007|does not exist|not found') { return 'no' }
    return 'unknown'
}

# The version the Worker runs now (deployments status), '' when it cannot be read: the undo goes back to exactly that one.
function Get-ActiveVersion([string]$folder) {
    $r = Invoke-Wrangler $folder ('deployments status --name {0}' -f $WorkerName) -Retry
    if ($r.code -ne 0) { return '' }
    $m = [regex]::Match($r.text, 'Version\(s\):[^\r\n]*?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})')
    if ($m.Success) { return $m.Groups[1].Value }
    return ''
}

# Rows of a read-only SELECT on gear-world-awin, or $null on error.
function Select-Db([string]$folder, [string]$sql) {
    if ($sql -notmatch '^\s*SELECT ') { throw 'Only SELECT here' }
    $r = Invoke-Wrangler $folder ('d1 execute {0} --remote --json --command "{1}"' -f $SalesDb, $sql) -Retry
    if ($r.code -ne 0) { return $null }
    $j = Get-JsonArray $r.text
    if ($null -eq $j -or $j.Count -lt 1) { return $null }
    return , @($j[0].results)
}

# The tables of this tool that exist now (names), or $null when they could not be read.
function Get-NewTables([string]$folder) {
    $have = Select-Db $folder ("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('{0}')" -f (($NewTables + $WriteTables) -join "', '"))
    if ($null -eq $have) { return $null }
    return , @($have | ForEach-Object { [string]$_.name })
}

# feed_refresh_meta: @{ ok; enabled; commit; mode } ('' = not there). The cycle (a large JSON) is never read here.
function Get-MetaValues([string]$folder, [string[]]$tables) {
    $res = @{ ok = $true; enabled = ''; commit = ''; mode = '' }
    if ($tables -notcontains 'feed_refresh_meta') { return $res }
    $rows = Select-Db $folder "SELECT key, value FROM feed_refresh_meta WHERE key IN ('enabled', 'commit', 'mode')"
    if ($null -eq $rows) { $res.ok = $false; return $res }
    foreach ($x in $rows) { $res[[string]$x.key] = [string]$x.value }
    if ($res.commit -and $res.commit -notmatch '^[0-9a-f]{40}$') { $res.ok = $false; $res.commit = '' }
    if ($res.mode -notmatch '^[A-Za-z0-9_-]{0,20}$') { $res.mode = '?' }
    return $res
}

# The Worker's mode in words (L283): rehearsal never writes to a site, write writes price, stock and the date.
function Show-Mode([hashtable]$meta) {
    if ($meta.mode -eq 'write') { Say '  Τρόπος του Worker: ✍ ΕΓΓΡΑΦΗ: γράφει στα 13 sites ΜΟΝΟ τιμή, απόθεμα και ημερομηνία ελέγχου (και κρύβει ό,τι κρύβει το σχέδιο), ποτέ εικόνα.' }
    elseif ($meta.mode -eq 'rehearsal') { Say '  Τρόπος του Worker: ΠΡΟΒΑ: δεν γράφει ποτέ στα sites, μόνο την αναφορά του.' }
    elseif ($meta.mode) { Say ('  Τρόπος του Worker: ⏸ ΣΕ ΑΝΑΜΟΝΗ: άγνωστος τρόπος «{0}», δεν διαβάζει και δεν γράφει τίποτα.' -f $meta.mode) 'Yellow' }
    else { Say '  Τρόπος του Worker: δεν τον γράφει ακόμα (τον γράφει σε κάθε εκτέλεση, στο :37)' }
}

# The write budget of the night (meta 'budget', written by the Worker in write mode), read with json_extract (small).
function Show-Budget([string]$folder) {
    $b = Select-Db $folder 'SELECT json_extract(value, ''$.cycle_at'') AS cycle_at, json_extract(value, ''$.used'') AS used, json_extract(value, ''$.total'') AS total, json_extract(value, ''$.out'') AS out_, json_extract(value, ''$.hidden'') AS hidden, json_extract(value, ''$.hide_limit'') AS hide_limit, json_extract(value, ''$.hides_out'') AS hides_out FROM feed_refresh_meta WHERE key = ''budget'''
    if ($null -eq $b) { Say '  Όριο εγγραφών της νύχτας: δεν διαβάστηκε' 'Yellow'; return }
    if ($b.Count -eq 0 -or $null -eq $b[0] -or -not [string]$b[0].cycle_at) { Say '  Όριο εγγραφών της νύχτας: καμία νύχτα ΕΓΓΡΑΦΗΣ ακόμα'; return }
    $x = $b[0]
    $state = 'μένουν {0}' -f ([long]$x.total - [long]$x.used)
    if ([string]$x.out_ -eq '1' -or [string]$x.out_ -eq 'True' -or [string]$x.out_ -eq 'true') { $state = '⏸ ΤΕΛΕΙΩΣΕ: η νύχτα σταμάτησε εκεί, τα υπόλοιπα feeds πάνε πρώτα την επόμενη νύχτα' }
    Say ('  Όριο εγγραφών της νύχτας {0} UTC: χρησιμοποιήθηκαν περίπου {1} από {2} ({3})' -f [string]$x.cycle_at, $x.used, $x.total, $state)
    if ($null -ne $x.hide_limit -and [string]$x.hide_limit -ne '') {
        $hstate = 'μένουν {0}' -f ([long]$x.hide_limit - [long]$x.hidden)
        if ([string]$x.hides_out -eq '1' -or [string]$x.hides_out -eq 'True' -or [string]$x.hides_out -eq 'true') { $hstate = '⏸ ΕΦΤΑΣΕ ΤΟ ΟΡΙΟ: οι υπόλοιπες αποκρύψεις περιμένουν την επόμενη νύχτα· τιμές, απόθεμα και ημερομηνίες γράφονται κανονικά' }
        Say ('  Όριο αποκρύψεων της νύχτας (FEED_HIDE_LIMIT): κρύφτηκαν {0} από {1} ({2})' -f $x.hidden, $x.hide_limit, $hstate)
    }
}

function Write-Config([string]$path, [hashtable]$ids) {
    $text = [System.IO.File]::ReadAllText((Join-Path (Join-Path (Join-Path $repo 'sites') 'feed-refresh') 'wrangler.jsonc.example'))
    if ($ids.ContainsKey($SalesDb)) { $text = $text.Replace('REPLACE_WITH_DATABASE_ID_SALES', $ids[$SalesDb]) }
    foreach ($s in $Sites) { if ($ids.ContainsKey($s.Db)) { $text = $text.Replace(('REPLACE_WITH_DATABASE_ID_' + $s.Code.ToUpper()), $ids[$s.Db]) } }
    [System.IO.File]::WriteAllText($path, $text, (New-Object System.Text.UTF8Encoding($false)))
}

# Phase 1: the template must keep the Worker in rehearsal (it writes only its own tables). Anything else is refused here
# too, before anything changes (the Worker itself also holds every other mode).
function Test-RehearsalOnly {
    $text = [System.IO.File]::ReadAllText((Join-Path (Join-Path (Join-Path $repo 'sites') 'feed-refresh') 'wrangler.jsonc.example'))
    return ($text -match '"REFRESH_MODE"\s*:\s*"rehearsal"')
}

function Show-Runs([string]$folder) {
    $runs = Select-Db $folder 'SELECT ran_at, ok, state, mode, feeds_done, feeds_left, seconds, cycle_at, message FROM feed_refresh_runs ORDER BY id DESC LIMIT 6'
    if ($null -eq $runs) { Say '  Τελευταίες εκτελέσεις: δεν διαβάστηκαν (ο πίνακας δεν υπάρχει ακόμα;)'; return }
    if ($runs.Count -eq 0) { Say '  Τελευταίες εκτελέσεις: καμία ακόμα (κάθε ώρα στο :37· έξω από τη νύχτα γράφει ΣΕ ΑΝΑΜΟΝΗ, η πρώτη εκτέλεση που διαβάζει είναι στις 01:37 UTC).'; return }
    Say '  Τελευταίες εκτελέσεις (η νεότερη πρώτα, ώρα UTC):'
    foreach ($x in $runs) {
        # ok: 1 = good, 2 = held (switch off, cycle done, before 01:00 UTC; never a problem), 0 = problem.
        $state = '🔴 ΠΡΟΒΛΗΜΑ'
        if ([int]$x.ok -eq 1) { $state = '🟢 ΕΝΤΑΞΕΙ' } elseif ([int]$x.ok -eq 2) { $state = '⏸ ΣΕ ΑΝΑΜΟΝΗ' }
        # L292: a run that started and never finished (Cloudflare stopped it: memory or time limit), with the feed it read.
        if ([string]$x.state -eq 'running') { $state = '🔴 ΔΕΝ ΤΕΛΕΙΩΣΕ (το σταμάτησε το Cloudflare: μνήμη ή χρόνος, ή τρέχει ακόμα)' }
        Say ('    {0}  {1}  feeds τώρα {2}, μένουν {3}, {4} δευτ.  {5}' -f $x.ran_at, $state, $x.feeds_done, $x.feeds_left, $x.seconds, [string]$x.message)
    }
}

# The report of the last cycle, per site (only the small tables of gear-world-awin): in the rehearsal what a refresh WOULD
# change; from phase 2 (L283, applied = 1) what was WRITTEN to the sites, and the rows it hid.
function Show-Plan([string]$folder, [bool]$hasWrite) {
    $last = "(SELECT cycle_at FROM feed_refresh_runs WHERE cycle_at IS NOT NULL ORDER BY id DESC LIMIT 1)"
    $applied = '0 AS applied'
    if ($hasWrite) { $applied = 'SUM(applied) AS applied' }
    $rows = Select-Db $folder ("SELECT site, COUNT(*) AS feeds, {1}, SUM(active) AS active, SUM(matched) AS matched, SUM(price) AS price, SUM(image) AS image, SUM(to_out) AS to_out, SUM(to_in) AS to_in, SUM(hides) AS hides, SUM(big_price) AS big_price, SUM(date_bumps) AS date_bumps, SUM(writes) AS writes, SUM(stale) AS stale, SUM(1 - safe) AS unsafe, MAX(cycle_at) AS cycle_at FROM feed_refresh_plan WHERE cycle_at = {0} GROUP BY site ORDER BY site" -f $last, $applied)
    $wrote = $false
    if ($hasWrite -and $null -ne $rows) { foreach ($x in $rows) { if ($null -ne $x -and [int]$x.applied -gt 0) { $wrote = $true } } }
    Say ''
    if ($wrote) { Say 'ΕΓΓΡΑΦΗ: τι ΓΡΑΦΤΗΚΕ στα sites στον τελευταίο κύκλο (μόνο τιμή, απόθεμα, ημερομηνία ελέγχου, απόκρυψη· εικόνα ποτέ):' }
    else { Say 'ΠΡΟΒΑ: τι ΘΑ άλλαζε η ανανέωση στον τελευταίο κύκλο (τίποτα δεν άλλαξε στα sites):' }
    if ($null -eq $rows) { Say '  δεν διαβάστηκε (ο πίνακας δεν υπάρχει ακόμα;)'; return }
    if ($rows.Count -eq 0) { Say '  κανένας κύκλος ακόμα (η πρώτη εκτέλεση που διαβάζει είναι στις 01:37 UTC· ο κύκλος συνεχίζει κάθε ώρα στο :37 ως τις 06:37 UTC).'; return }
    Say ('  Κύκλος: {0} UTC' -f [string]$rows[0].cycle_at)
    $tot = @{ active = 0; matched = 0; price = 0; image = 0; to_out = 0; to_in = 0; hides = 0; big_price = 0; date_bumps = 0; writes = 0 }
    foreach ($x in $rows) {
        if ($wrote -and [int]$x.applied -gt 0) {
            Say ('  {0}: {1} καταστήματα (γράφτηκαν τα {2})· ενεργά {3}, βρέθηκαν στο feed {4}· ΓΡΑΦΤΗΚΕ: τιμή {5}, εξαντλήθηκε {6}, ξανά διαθέσιμο {7}, κρύφτηκαν {8}, νέα ημερομηνία ελέγχου {9}, εικόνα {10}· άλμα τιμής ×3 (ΔΕΝ άλλαξε, μόνο λίστα) {11}· εγγραφές περίπου {12}' -f ([string]$x.site).ToUpper(), $x.feeds, $x.applied, $x.active, $x.matched, $x.price, $x.to_out, $x.to_in, $x.hides, $x.date_bumps, $x.image, $x.big_price, $x.writes)
        } else {
            Say ('  {0}: {1} καταστήματα· ενεργά {2}, βρέθηκαν στο feed {3}· τιμή {4}, εικόνα {5}, εξαντλήθηκε {6}, ξανά διαθέσιμο {7}, θα κρυβόταν {8}, άλμα τιμής ×3 (μόνο λίστα) {9}, νέα ημερομηνία ελέγχου {10}· εγγραφές περίπου {11}' -f ([string]$x.site).ToUpper(), $x.feeds, $x.active, $x.matched, $x.price, $x.image, $x.to_out, $x.to_in, $x.hides, $x.big_price, $x.date_bumps, $x.writes)
        }
        if ([int]$x.stale -gt 0) { Say ('    🟡 ΠΡΟΣΟΧΗ: {0} feeds με προϊόντα πάνω από 30 μέρες (L39): δεν θα άλλαζαν τίποτα' -f $x.stale) 'Yellow' }
        if ([int]$x.unsafe -gt 0) { Say ('    🟡 ΠΡΟΣΟΧΗ: {0} feeds λείπουν πάνω από τα μισά ενεργά προϊόντα: δεν θα έκρυβαν τίποτα' -f $x.unsafe) 'Yellow' }
        foreach ($k in @($tot.Keys)) { $tot[$k] += [long]$x.$k }
    }
    if ($wrote) { Say ('  ΣΥΝΟΛΟ 13 sites: ενεργά {0}, βρέθηκαν {1}· ΓΡΑΦΤΗΚΕ: τιμή {2}, εξαντλήθηκε {4}, ξανά διαθέσιμο {5}, κρύφτηκαν {6}, νέα ημερομηνία {8}, εικόνα {3}· άλμα τιμής (δεν άλλαξε) {7}· εγγραφές περίπου {9}' -f $tot.active, $tot.matched, $tot.price, $tot.image, $tot.to_out, $tot.to_in, $tot.hides, $tot.big_price, $tot.date_bumps, $tot.writes) }
    else { Say ('  ΣΥΝΟΛΟ 13 sites: ενεργά {0}, βρέθηκαν {1}· τιμή {2}, εικόνα {3}, εξαντλήθηκε {4}, ξανά διαθέσιμο {5}, θα κρυβόταν {6}, άλμα τιμής {7}, νέα ημερομηνία {8}· εγγραφές περίπου {9}' -f $tot.active, $tot.matched, $tot.price, $tot.image, $tot.to_out, $tot.to_in, $tot.hides, $tot.big_price, $tot.date_bumps, $tot.writes) }
    $feeds = Select-Db $folder ("SELECT state, COUNT(*) AS n FROM feed_refresh_feeds WHERE read_at BETWEEN {0} AND '9999' GROUP BY state ORDER BY state" -f $last)
    if ($null -ne $feeds -and $feeds.Count -gt 0) {
        Say ('  Feeds του κύκλου: {0}' -f ((@($feeds | ForEach-Object { '{0} {1}' -f [string]$_.state, $_.n })) -join ', '))
        $bad = Select-Db $folder ("SELECT feed_id, merchant, state, message FROM feed_refresh_feeds WHERE state IN ('held', 'error', 'stale', 'duplicate', 'budget') AND read_at BETWEEN {0} AND '9999' ORDER BY state, merchant LIMIT 20" -f $last)
        foreach ($b in @($bad)) {
            if ($null -eq $b) { continue }
            $what = '🔴 ΠΡΟΒΛΗΜΑ'
            if ([string]$b.state -eq 'held') { $what = '🟡 ΚΡΑΤΗΘΗΚΕ (L168: πολύ λιγότερα προϊόντα από την προηγούμενη φορά)' }
            elseif ([string]$b.state -eq 'stale') { $what = '🟡 ΠΑΛΙΟ (L39)' }
            elseif ([string]$b.state -eq 'duplicate') { $what = '⏭ ΔΙΠΛΟ (L283: το ίδιο κατάστημα το πήρε ήδη άλλο feed σε αυτόν τον κύκλο· δεν άλλαξε τίποτα)' }
            elseif ([string]$b.state -eq 'budget') { $what = '⏸ ΟΡΙΟ ΕΓΓΡΑΦΩΝ (γράφτηκε ένα μέρος· το υπόλοιπο την επόμενη νύχτα, πρώτο στη σειρά)' }
            Say ('    {0} (feed {1}): {2} {3}' -f [string]$b.merchant, $b.feed_id, $what, [string]$b.message)
        }
    }
    if (-not $hasWrite) { return }
    $hid = Select-Db $folder ("SELECT site, COUNT(*) AS n, SUM(CASE WHEN shown_at IS NULL THEN 0 ELSE 1 END) AS shown FROM feed_refresh_hidden WHERE cycle_at = {0} GROUP BY site ORDER BY site" -f $last)
    if ($null -eq $hid) { Say '  Κρυμμένα του κύκλου: δεν διαβάστηκαν' 'Yellow'; return }
    if ($hid.Count -eq 0) { Say '  Κρυμμένα του κύκλου από την ανανέωση: κανένα'; return }
    $hidRows = @($hid | Where-Object { $null -ne $_ })
    Say ('  Κρυμμένα του κύκλου από την ανανέωση (γραμμένα ένα-ένα στο feed_refresh_hidden της {0}, με την προηγούμενη ημερομηνία τους, για επαναφορά μόνο με έγκριση): {1}' -f $SalesDb, ((@($hidRows | ForEach-Object { '{0} {1}' -f ([string]$_.site).ToUpper(), $_.n })) -join ', '))
    $shownTot = [long]0
    foreach ($h in $hidRows) { if ($null -ne $h.shown) { $shownTot += [long]$h.shown } }
    $shownText = 'κανένα'
    if ($shownTot -gt 0) { $shownText = ((@($hidRows | Where-Object { [long]$_.shown -gt 0 } | ForEach-Object { '{0} {1}' -f ([string]$_.site).ToUpper(), $_.shown })) -join ', ') }
    Say ('  Από αυτά ξαναφάνηκαν με -Step unhide: {0} (ο Worker δεν τα ξανακρύβει)' -f $shownText)
}

function Show-Switch([hashtable]$meta) {
    if ($meta.enabled -eq '0') { Say '  Διακόπτης: ⏸ ΚΛΕΙΣΤΟΣ: καμία κλήση στο Awin και καμία ανάγνωση των sites. Ανοίγει ΜΟΝΟ με -Step enable.' }
    elseif ($meta.enabled) { Say '  Διακόπτης: ΑΝΟΙΧΤΟΣ' }
    else { Say '  Διακόπτης: δεν υπάρχει ακόμα (μπαίνει ανοιχτός με τους πίνακες)' }
}

# The undo of exactly what this run made. Printed on screen and in the report, and written to rollback.txt of the backup
# folder (with the IDs, which the report hides).
function Write-Undo {
    $lines = New-Object System.Collections.Generic.List[string]
    if ($script:Deployed -or $script:SetKey) {
        $lines.Add(('  Πρώτα και χωρίς σβήσιμο: κλείσε την ανανέωση με -Step disable (φράση {0}): καμία κλήση στο Awin από την επόμενη εκτέλεση.' -f $PhraseOff))
    }
    if ($script:WriteDeployed) {
        $lines.Add(('  Πίσω στην ΠΡΟΒΑ με ΜΙΑ εντολή (ίδια έκδοση, ο Worker σταματά να γράφει στα sites από την επόμενη εκτέλεση): -Step rehearsal -Apply, φράση {0}' -f $PhraseApply))
    }
    if ($script:CreatedWorker) {
        $lines.Add(('  Ο Worker (φτιάχτηκε τώρα, μαζί και το κλειδί του):  npx wrangler delete --name {0}' -f $WorkerName))
        $lines.Add('    Ασφαλές: στη ΠΡΟΒΑ ο Worker δεν γράφει στα sites, άρα χωρίς αυτόν δεν μένει τίποτα μισό.')
    } else {
        if ($script:MaybeCreatedWorker) { $lines.Add(('  Ο Worker, ΜΟΝΟ αν δεν υπήρχε πριν (ο έλεγχος δεν μπόρεσε να το διαβάσει):  npx wrangler delete --name {0}' -f $WorkerName)) }
        if ($script:SetKey) {
            $lines.Add(('  Το κλειδί {0} (ΣΒΗΝΕΤΑΙ από τον Worker· το προηγούμενο δεν κρατήθηκε πουθενά):  npx wrangler secret delete {0} --name {1}' -f $SecretName, $WorkerName))
            $lines.Add(('    Για να ξαναμπεί κλειδί: -Step keys (φράση {0}) με το κλειδί αυτού του υπολογιστή.' -f $PhraseKeys))
        }
        if ($script:Deployed -and -not $script:MaybeCreatedWorker) {
            $was = 'κώδικα που είχε πριν'
            if ($script:PrevCommit) { $was = ('κώδικα που είχε πριν, έκδοση {0}' -f (Get-GwShort $script:PrevCommit)) }
            if ($script:PrevVersion) { $lines.Add(('  Ο νέος κώδικας του Worker (επιστροφή στον {0}):  npx wrangler rollback {1} --name {2}' -f $was, $script:PrevVersion, $WorkerName)) }
            else { $lines.Add(('  Ο νέος κώδικας του Worker (επιστροφή στον {0}):  npx wrangler rollback --name {1}' -f $was, $WorkerName)) }
        }
    }
    $made = @($script:CreatedTables)
    if ($made.Count -gt 0) {
        $sql = New-Object System.Collections.Generic.List[string]
        foreach ($t in @('feed_refresh_hidden', 'feed_refresh_plan', 'feed_refresh_feeds', 'feed_refresh_runs', 'feed_refresh_meta')) { if ($made -contains $t) { $sql.Add(('DROP TABLE IF EXISTS {0}' -f $t)) } }
        # Only phase 2 was made now (the rehearsal tables were there): its column and its line in the migrations list go too,
        # so a later apply makes them again. Only after the Worker is back in rehearsal (it never reads them).
        $when = ''
        if (($made -contains 'feed_refresh_hidden') -and ($made -notcontains 'feed_refresh_plan')) {
            $sql.Add('ALTER TABLE feed_refresh_plan DROP COLUMN applied')
            $sql.Add("DELETE FROM d1_migrations_feed_refresh WHERE name = '0002_feed_refresh_write.sql'")
            $when = ' (ΜΟΝΟ αφού ο Worker γυρίσει σε ΠΡΟΒΑ)'
        }
        if (@($NewTables | Where-Object { $made -contains $_ }).Count -eq $NewTables.Count) { $sql.Add('DROP TABLE IF EXISTS d1_migrations_feed_refresh') }
        $lines.Add(('  Οι πίνακες που φτιάχτηκαν τώρα{2}:  npx wrangler d1 execute {0} --remote --command "{1}"' -f $SalesDb, ($sql -join '; '), $when))
    }
    if ($script:Bookmark) {
        $lines.Add(('  Ή όλη η βάση {0} όπως ήταν πριν:  npx wrangler d1 time-travel restore {0} --bookmark={1}' -f $SalesDb, $script:Bookmark))
        $lines.Add('    Η επαναφορά γυρίζει πίσω και τις πωλήσεις των δικτύων και την ανανέωση του bol.com· οι πωλήσεις ξαναγεμίζουν από την ανάγνωση των 90 ημερών του επόμενου συγχρονισμού.')
    }
    if ($script:SiteBookmarks.Count -gt 0 -and -not $script:WriteDeployed) {
        $lines.Add('  Οι βάσεις των 13 sites ΔΕΝ άλλαξαν: ο Worker έμεινε σε ΠΡΟΒΑ (τα σημεία επαναφοράς τους είναι στο site-restore-points.txt του φακέλου του backup).')
    } elseif ($script:SiteBookmarks.Count -gt 0) {
        $lines.Add('  Οι βάσεις των 13 sites ΔΕΝ άλλαξαν ακόμα: η ΕΓΓΡΑΦΗ αρχίζει στην επόμενη νυχτερινή εκτέλεση. Ό,τι γράψει (μόνο τιμή, απόθεμα, ημερομηνία ελέγχου, απόκρυψη) το ξαναγράφει η επόμενη ανανέωση ή εισαγωγή· ό,τι κρύψει είναι γραμμένο στο feed_refresh_hidden (το -Step check δείχνει πόσα).')
        $lines.Add('  ΜΟΝΟ σε ανάγκη, ολόκληρη η βάση ενός site όπως ήταν πριν από την ΕΓΓΡΑΦΗ (Time Travel· γυρίζει πίσω ΚΑΙ ό,τι άλλο έγινε μετά: εισαγωγές, bol.com, κλικ· πρώτα -Step rehearsal ή -Step disable):')
        foreach ($s in $Sites) { if ($script:SiteBookmarks.ContainsKey($s.Db)) { $lines.Add(('    npx wrangler d1 time-travel restore {0} --bookmark={1}' -f $s.Db, $script:SiteBookmarks[$s.Db])) } }
    } elseif ($script:Bookmark -or $script:Deployed) {
        if ($script:LeftWrite) { $lines.Add('  Οι βάσεις των 13 sites δεν αλλάζουν πια: ο Worker γύρισε σε ΠΡΟΒΑ και μόνο τις διαβάζει.') }
        else { $lines.Add('  Οι βάσεις των 13 sites ΔΕΝ άλλαξαν και δεν αλλάζουν στη ΠΡΟΒΑ: ο Worker μόνο τις διαβάζει.') }
    }
    Say ''
    if ($lines.Count -eq 0) { Say 'Αναίρεση: αυτή η εκτέλεση δεν άλλαξε τίποτα.'; return }
    Say 'Αν θελήσεις να το αναιρέσεις (μόνο με έγκριση):'
    Say ('  Οι εντολές αναίρεσης (npx wrangler ...) τρέχουν στον φάκελο: {0}  (πρώτα: cd "{0}")' -f $cfgDir)
    # Never a loop variable named l: PowerShell names are case-blind and dynamically scoped, so Say would take it for its report list.
    foreach ($undoLine in $lines) { Say $undoLine }
    if ($script:SetKey) { Say ('  Το κλειδί ακυρώνεται και στο ίδιο το Awin: {0} -> Toolbox -> Create-a-Feed (νέο κλειδί), μετά awin-feed-download και -Step keys.' -f $AwinPage) }
    if ($script:BackupDir) {
        $what = 'rehearsal'
        if ($script:WriteDeployed -or $script:SiteBookmarks.Count -gt 0) { $what = 'WRITE (price, stock, date)' }
        $text = @(('Gear World - nightly feed refresh, {2} ({0}), {1}' -f $WorkerName, (Get-Date -Format 'yyyy-MM-dd HH:mm'), $what), 'To undo (only with approval):', ('  run the commands in the folder: {0}' -f $cfgDir)) + @($lines)
        $text += ('copy of {0} before the change: {1}' -f $SalesDb, $script:Dump)
        [System.IO.File]::WriteAllText((Join-Path $script:BackupDir 'rollback.txt'), ($text -join "`r`n"), (New-Object System.Text.UTF8Encoding($false)))
        Say ('  (όλα γραμμένα και στο {0})' -f (Join-Path $script:BackupDir 'rollback.txt'))
    }
}

# What this run made, for Write-Undo.
$script:CreatedWorker = $false
$script:MaybeCreatedWorker = $false
$script:CreatedTables = @()
$script:SetKey = $false
$script:Deployed = $false
$script:PrevCommit = ''
$script:PrevVersion = ''
$script:Bookmark = ''
$script:BackupDir = ''
$script:Dump = ''
# Phase 2 (L283): the restore point of each site database before the write step, the write deploy, and an apply that took
# the Worker back from write to rehearsal.
$script:SiteBookmarks = @{}
$script:WriteDeployed = $false
$script:LeftWrite = $false

# ONE call to the Awin feed list with the key: 'ok' (and how many feeds of joined programmes), 'refused', 'blocked',
# 'error'. GW_TEST_AWIN_LIST: the answer in tests/run-tests.ps1 only (no call to Awin there).
function Test-AwinKey([string]$Key) {
    $res = @{ verdict = 'error'; feeds = 0; note = '' }
    if ($env:GW_TEST_AWIN_LIST) {
        $parts = ([string]$env:GW_TEST_AWIN_LIST).Split(':')
        $res.verdict = $parts[0]
        if ($parts.Count -gt 1) { $res.feeds = [int]$parts[1] }
        return $res
    }
    $uri = 'https://productdata.awin.com/datafeed/list/apikey/' + [uri]::EscapeDataString($Key)
    # As awin-feed-download: the list can be slow (8 Nov 2026: timed out after 120 s), so 4 minutes, and one more try
    # only when no answer came at all. A 401/403/429 is never asked again.
    $resp = $null
    for ($try = 1; $try -le 2 -and -not $resp; $try++) {
        try { $resp = Invoke-WebRequest -UseBasicParsing -Uri $uri -TimeoutSec 240 }
        catch {
            $status = 0
            try { $status = [int]$_.Exception.Response.StatusCode } catch { $status = 0 }
            if ($status -eq 401 -or $status -eq 403) { $res.verdict = 'refused'; $uri = ''; return $res }
            if ($status -eq 429) { $res.verdict = 'blocked'; $uri = ''; return $res }
            if ($status -ne 0) { $res.note = ('HTTP {0}' -f $status); $uri = ''; return $res }
            $res.note = 'καμία απάντηση'
            if ($try -lt 2) { Start-Sleep -Seconds 20 }
        }
    }
    $uri = ''
    if (-not $resp) { return $res }
    $c = $resp.Content
    if ($c -is [byte[]]) { $c = [System.Text.Encoding]::UTF8.GetString($c) }
    $list = @()
    try { $list = @([string]$c | ConvertFrom-Csv) } catch { $list = @() }
    if ($list.Count -lt 1 -or -not (@($list[0].PSObject.Properties | Where-Object { $_.Name -match '(?i)^feed.?id$' }).Count)) { $res.note = 'η απάντηση δεν είναι η λίστα των feeds'; return $res }
    $joined = 0
    foreach ($row in $list) { foreach ($p in $row.PSObject.Properties) { if ($p.Name -match '(?i)membership' -and [string]$p.Value -match '(?i)^\s*(active|joined)\s*$') { $joined++ } } }
    $res.feeds = $joined
    $res.note = ''
    $res.verdict = 'ok'
    return $res
}

# The key step of apply and keys: from this PC's file, else the hidden prompt; one test; then through wrangler's input.
function Put-AwinKey([string]$folder) {
    $key = Read-PcKey $SecretFile
    $from = ''
    if ($key) {
        $from = ('το κρυπτογραφημένο αρχείο του υπολογιστή ({0}, από το awin-feed-download)' -f $SecretFile)
    } else {
        Write-Host ''
        Write-Host ('Δεν βρήκα το κλειδί των feeds του Awin σε αυτόν τον υπολογιστή ({0}).' -f $SecretFile) -ForegroundColor Yellow
        Write-Host ('Επικόλλησέ το εδώ: {0} -> Toolbox -> Create-a-Feed (το κλειδί του «Download feed»).' -f $AwinPage) -ForegroundColor Yellow
        $key = Read-Key 'Κλειδί Awin feed (δεν φαίνεται όσο το επικολλάς· σκέτο Enter = παράλειψη)'
        if (-not $key) { Say '   Awin: ΠΑΡΑΛΕΙΦΘΗΚΕ (δεν δόθηκε κλειδί· τίποτα δεν άλλαξε)'; return 'skipped' }
        $from = 'την κρυφή ερώτηση'
    }
    Say ('   Κλειδί από {0}: δεν φαίνεται πουθενά.' -f $from)
    if ($key -notmatch '^[A-Za-z0-9]{8,64}$') {
        Say '   🔴 ΠΡΟΒΛΗΜΑ: το κλειδί δεν μοιάζει σωστό (κενά, σύμβολα ή πολύ μικρό). Δεν αποθήκευσα τίποτα.' 'Red'
        return 'failed'
    }
    $t = Test-AwinKey $key
    if ($t.verdict -eq 'refused') { Say ('   🔴 ΠΡΟΒΛΗΜΑ: το Awin ΔΕΝ δέχτηκε το κλειδί (401/403). Δεν το αποθήκευσα. Φτιάξε νέο στο {0} και τρέξε το awin-feed-download.' -f $AwinPage) 'Red'; return 'failed' }
    if ($t.verdict -eq 'blocked') { Say '   🔴 ΠΡΟΒΛΗΜΑ: το Awin απάντησε 429 (πολλά αιτήματα). Δεν το αποθήκευσα· ξαναδοκίμασε σε μία ώρα.' 'Red'; return 'failed' }
    if ($t.verdict -ne 'ok') { Say ('   🔴 ΠΡΟΒΛΗΜΑ: το Awin δεν απάντησε σωστά στη δοκιμή (μία κλήση στη λίστα των feeds{0}). Δεν το αποθήκευσα· ξαναδοκίμασε σε λίγο.' -f $(if ($t.note) { ': ' + $t.note } else { '' })) 'Red'; return 'failed' }
    Say ('   Δοκιμή στο Awin (μία κλήση στη λίστα των feeds): 🟢 ΕΝΤΑΞΕΙ, {0} feeds προγραμμάτων όπου είσαι μέλος' -f $t.feeds) 'Green'
    if ($t.feeds -eq 0) { Say '   🟡 ΠΡΟΣΟΧΗ: η λίστα δεν έχει κανένα feed προγράμματος όπου είσαι μέλος: ο Worker δεν θα έχει τι να διαβάσει. Μήπως είναι κλειδί άλλου λογαριασμού;' 'Yellow' }
    $s = Set-WorkerKey $folder $key
    $key = ''
    if ($s.code -ne 0) {
        Say '   🔴 ΠΡΟΒΛΗΜΑ: το κλειδί δεν αποθηκεύτηκε (ο Worker έμεινε με όποιο είχε πριν, ή χωρίς).' 'Red'
        foreach ($line in @($s.text -split "`n" | Select-Object -Last 6)) { Say ('  ' + $line) }
        return 'failed'
    }
    $script:SetKey = $true
    $check = Get-SecretNames $folder
    if ($null -eq $check -or @($check) -notcontains $SecretName) { Say ('   🔴 ΠΡΟΒΛΗΜΑ: μετά την αποθήκευση δεν βρίσκω το όνομα {0}. Ξανατρέξε -Step keys.' -f $SecretName) 'Red'; return 'failed' }
    Say ('   {0}: αποθηκεύτηκε (δεν φαίνεται ποτέ ξανά)' -f $SecretName) 'Green'
    return 'ok'
}

# The plan of the write step (L283), in the check and in the write step itself.
function Write-WritePlan {
    Say ''
    Say ('Πλάνο της ΕΓΓΡΑΦΗΣ, -Step write -Apply (φράση: {0}), μόνο μετά από ΠΡΟΒΑ με τον Worker, τους πίνακες και το κλειδί του:' -f $PhraseWrite)
    Say '  0. έλεγχος έκδοσης (L156), όπως στο apply'
    Say ('  1. backup: σημείο επαναφοράς (Time Travel) και αντίγραφο σε αρχείο της {0}' -f $SalesDb)
    Say '  2. σημείο επαναφοράς (Time Travel, μόνο ανάγνωση) για ΚΑΘΕ μία από τις 13 βάσεις των sites, με τις ακριβείς εντολές επαναφοράς στον φάκελο του backup· αν λείπει έστω ένα, δεν αλλάζει τίποτα'
    Say ('  3. στη {0}: ο πίνακας feed_refresh_hidden (κάθε γραμμή που κρύβεται) και η στήλη applied (migration 0002)' -f $SalesDb)
    Say '  4. ο Worker ξανά, σε ΕΓΓΡΑΦΗ: από την επόμενη νυχτερινή εκτέλεση γράφει στα 13 sites ΜΟΝΟ τιμή, απόθεμα και ημερομηνία ελέγχου (και κρύβει ό,τι δεν έχει πια το feed, όπως η ανανέωση του υπολογιστή), ΠΟΤΕ εικόνα, νόμισμα ή νέο προϊόν'
    Say '     Ασφάλειες: όριο εγγραφών τη νύχτα (FEED_WRITE_BUDGET, 1.000.000)· όριο αποκρύψεων τη νύχτα (FEED_HIDE_LIMIT, 20.000· πάνω από αυτό περιμένουν την επόμενη νύχτα)· ένα feed ανά κατάστημα σε κάθε κύκλο· κατάστημα με πολλά feeds δεν κρύβει τίποτα· «overloaded» της D1: 2 δευτερόλεπτα και μία ακόμα δοκιμή, μετά εκείνο το site μένει για την επόμενη νύχτα· feeds μισά (L168), παλιά (L39) ή που λείπουν πάνω από τα μισά δεν κρύβουν τίποτα· άλμα τιμής ×3 δεν αλλάζει'
    Say ('  Πίσω στην ΠΡΟΒΑ με μία εντολή: -Step rehearsal -Apply (φράση {0}). Αμέσως σταμάτημα: -Step disable ({1}).' -f $PhraseApply, $PhraseOff)
    Say ('  Ό,τι έκρυψε η ανανέωση ξαναφαίνεται με -Step unhide -Apply (φράση {0}), μόνο αν κανείς άλλος δεν το άλλαξε στο μεταξύ.' -f $PhraseUnhide)
}

# The unhide helper (tools/feed-refresh-unhide.mjs): SQL text in and out, never a connection.
function Invoke-Unhide([string[]]$CoreArgs) {
    $out = @(& node $UnhideCore @CoreArgs)
    if ($LASTEXITCODE -ne 0) { throw ('feed-refresh-unhide.mjs failed: ' + $CoreArgs[1]) }
    return (($out | ForEach-Object { "$_" }) -join "`n").Trim()
}
# The ONLY reads and writes of a site database in this tool, and only in the unhide step (L283): a SELECT of the
# recorded rows, and the guarded SQL files. Every other step only reads the site databases' names.
function Invoke-SiteRead([string]$database, [string]$sql) {
    if ($sql -notmatch '^SELECT id, retailer, is_active, [a-z_]+ AS d FROM products WHERE id IN \([0-9, ]+\)$') { throw 'Only the unhide SELECT here' }
    return (Invoke-Wrangler $cfgDir ('d1 execute {0} --remote --json --command "{1}"' -f $database, $sql) -Retry)
}
function Invoke-SiteFile([string]$database, [string]$file) {
    return (Invoke-Wrangler $cfgDir ('d1 execute {0} --remote --file "{1}"' -f $database, $file) -Retry)
}

# The live-version guard (L156) of apply and write: a Worker that runs a version this one does not contain is never
# replaced, and neither is one that does not say its version (exit 13, nothing changed).
function Assert-WorkerVersion {
    if (-not $meta.ok -or -not $meta.commit) {
        Say '  ΣΤΟΠ: δεν διάβασα ποια έκδοση τρέχει ο Worker (τη γράφει σε κάθε εκτέλεση, στο :37). Για ασφάλεια δεν ανεβαίνει τίποτα· ξανατρέξε μετά το επόμενο :37.' 'Magenta'
        Say 'ΣΤΑΜΑΤΗΣΑ ΧΩΡΙΣ ΑΛΛΑΓΕΣ.' 'Magenta'
        Finish 13
    }
    $cmp = Test-GwContains $meta.commit $thisCommit
    if (-not $cmp.ok) { Say ('  ΣΤΟΠ: το GitHub δεν απάντησε αν η νέα έκδοση έχει μέσα την έκδοση του Worker {0} ({1}). Ξαναδοκίμασε σε λίγα λεπτά.' -f (Get-GwShort $meta.commit), $cmp.status) 'Magenta'; Say 'ΣΤΑΜΑΤΗΣΑ ΧΩΡΙΣ ΑΛΛΑΓΕΣ.' 'Magenta'; Finish 13 }
    if (-not $cmp.contains) {
        Say ('  ΣΤΟΠ: η έκδοση {0} ΔΕΝ έχει μέσα την έκδοση του Worker {1} (GitHub: {2}). Θα έσβηνε κώδικα που τρέχει τώρα.' -f (Get-GwShort $thisCommit), (Get-GwShort $meta.commit), $cmp.status) 'Magenta'
        Say 'ΣΤΑΜΑΤΗΣΑ ΧΩΡΙΣ ΑΛΛΑΓΕΣ. Χρειάζεται μια έκδοση που έχει μέσα και αυτή που τρέχει. Στείλε αυτή την αναφορά στο Claude «1 · Gear World Manager».' 'Magenta'
        Finish 13
    }
    Say ('  ΕΝΤΑΞΕΙ: η έκδοση {0} έχει μέσα την έκδοση του Worker {1}.' -f (Get-GwShort $thisCommit), (Get-GwShort $meta.commit))
}

# The backup of gear-world-awin before a change: a Time Travel restore point and a dated copy on this PC (exit 11 when
# either is missing: nothing changed).
function Backup-SalesDb([string]$prefix) {
    $bdir = Join-Path (Join-Path $WorkDir 'backups') ($prefix + $stamp)
    New-Item -ItemType Directory -Path $bdir -Force | Out-Null
    $tt = Invoke-Wrangler $cfgDir ('d1 time-travel info {0}' -f $SalesDb) -Retry
    $bm = [regex]::Match($tt.text, $BookmarkPattern)
    if ($tt.code -ne 0 -or -not $bm.Success) { Say ('Δεν πήρα σημείο επαναφοράς της {0}: ΔΕΝ άλλαξα τίποτα.' -f $SalesDb) 'Red'; Finish 11 }
    $dump = Join-Path $bdir ($SalesDb + '.sql')
    $ex = Invoke-Wrangler $cfgDir ('d1 export {0} --remote --output "{1}"' -f $SalesDb, $dump) -Retry
    if ($ex.code -ne 0 -or -not (Test-Path -LiteralPath $dump)) { Say 'Δεν έγινε το αντίγραφο της βάσης σε αρχείο: ΔΕΝ άλλαξα τίποτα.' 'Red'; foreach ($line in @($ex.text -split "`n" | Select-Object -Last 6)) { Say ('  ' + $line) }; Finish 11 }
    $script:Bookmark = $bm.Value
    $script:BackupDir = $bdir
    $script:Dump = $dump
    [System.IO.File]::WriteAllText((Join-Path $bdir 'rollback.txt'), (('Restore point before the change (only with approval): npx wrangler d1 time-travel restore {0} --bookmark={1}' -f $SalesDb, $bm.Value) + "`r`n"), (New-Object System.Text.UTF8Encoding($false)))
    Say ('1. Backup: σημείο επαναφοράς και αντίγραφο της {0} σε αρχείο: 🟢 ΕΝΤΑΞΕΙ ({1})' -f $SalesDb, $bdir) 'Green'
}
$BookmarkPattern = '[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{32}'

# ---------------- start ----------------
$mode = 'ΜΟΝΟ ΕΛΕΓΧΟΣ (δεν αλλάζει τίποτα)'
if ($Apply -and $Step -ne 'check') { $mode = 'APPLY (με έγκριση)' }
$shownStep = $Step
if ($RehearsalStep) { $shownStep = 'rehearsal' }
Say ('NIGHTLY FEED REFRESH ({0}) - step: {1} - {2} - {3}' -f $WorkerName, $shownStep, $mode, (Get-Date -Format 'yyyy-MM-dd HH:mm')) 'Cyan'
Say ('Code version: {0}' -f (Split-Path -Leaf $repo))
# The template is always the rehearsal (L283): the write mode is given only by -Step write, as a deploy variable.
if (-not (Test-RehearsalOnly)) { Say 'ΣΤΟΠ: το πρότυπο του Worker δεν είναι σε ΠΡΟΒΑ (REFRESH_MODE rehearsal). Το πρότυπο μένει πάντα ΠΡΟΒΑ· η ΕΓΓΡΑΦΗ μπαίνει μόνο με -Step write και τη φράση της. Δεν άλλαξε τίποτα.' 'Red'; Finish 2 }

if (-not (Test-Path -LiteralPath $WorkDir)) { New-Item -ItemType Directory -Path $WorkDir -Force | Out-Null }
$deploy = Prepare-Deploy
$cfgDir = Join-Path (Join-Path $deploy 'sites') 'feed-refresh'
$config = Join-Path $cfgDir 'wrangler.jsonc'

$who = Invoke-Wrangler $deploy 'whoami' -Retry
if ($who.text -notmatch '(?i)associated with the email|you are logged in') {
    if ($who.text -match '(?i)not authenticated|wrangler login') { Say 'Το wrangler δεν είναι συνδεδεμένο στο Cloudflare. Στείλε στο Claude αυτό το μήνυμα.' 'Red' }
    else { Say 'Δεν μπόρεσα να ελέγξω τη σύνδεση με το Cloudflare. Στείλε στο Claude αυτό το μήνυμα.' 'Red' }
    foreach ($line in @($who.text -split "`n" | Select-Object -Last 15)) { Say ('  ' + $line) }
    Finish 4
}
Say 'Cloudflare login: 🟢 ΕΝΤΑΞΕΙ' 'Green'

$ids = Get-DbIds $deploy
if ($null -eq $ids) { Say 'Δεν διάβασα τη λίστα των βάσεων D1. Στείλε στο Claude αυτό το μήνυμα.' 'Red'; Finish 5 }
if (-not $ids.ContainsKey($SalesDb)) { Say ('Η βάση {0} δεν υπάρχει: πρώτα το awin-setup (apply). Δεν άλλαξε τίποτα.' -f $SalesDb) 'Red'; Finish 5 }
$missingDbs = @($Sites | Where-Object { -not $ids.ContainsKey($_.Db) } | ForEach-Object { $_.Db })
Write-Config $config $ids

Say ''
Say 'Τι υπάρχει τώρα:'
Say ('  Βάση {0}: υπάρχει (εκεί γράφει ο Worker την πρόβα του, δίπλα στις πωλήσεις)' -f $SalesDb)
if ($missingDbs.Count -eq 0) { Say ('  Βάσεις των 13 sites: βρέθηκαν όλες ({0})' -f (($Sites | ForEach-Object { $_.Code.ToUpper() }) -join ', ')) }
else { Say ('  Βάσεις sites που ΔΕΝ βρέθηκαν: {0}' -f ($missingDbs -join ', ')) 'Red' }
$worker = Get-WorkerState $deploy
$names = @('missing')
if ($worker -ne 'no') {
    $names = Get-SecretNames $deploy
    if ($worker -eq 'unknown' -and $null -ne $names) {
        if (@($names) -contains 'missing') { $worker = 'no' } else { $worker = 'yes' }
    }
}
$have = Get-NewTables $cfgDir
if ($null -eq $have) { Say '  Πίνακες της ανανέωσης: δεν διαβάστηκαν. Στείλε στο Claude αυτό το μήνυμα.' 'Red'; Finish 5 }
$missingTables = @($NewTables | Where-Object { $have -notcontains $_ })
if ($missingTables.Count -eq 0) { Say '  Πίνακες της ανανέωσης: υπάρχουν όλοι' } else { Say ('  Πίνακες της ανανέωσης που λείπουν (θα φτιαχτούν): {0}' -f ($missingTables -join ', ')) }
if ($worker -eq 'yes') { Say ('  Worker {0}: υπάρχει' -f $WorkerName) } elseif ($worker -eq 'no') { Say ('  Worker {0}: δεν υπάρχει ακόμα (θα ανέβει)' -f $WorkerName) } else { Say ('  Worker {0}: δεν διαβάστηκε' -f $WorkerName) 'Yellow' }
$meta = Get-MetaValues $cfgDir $have
$script:PrevCommit = $meta.commit
# Phase 2 (migration 0002) is there: the record of hidden rows and the applied column.
$hasWrite = ($have -contains 'feed_refresh_hidden')
if ($worker -eq 'yes') {
    if (-not $meta.ok) { Say '  Έκδοση κώδικα του Worker: δεν διαβάστηκε' 'Yellow' }
    elseif ($meta.commit) { Say ('  Έκδοση κώδικα του Worker: {0}' -f (Get-GwShort $meta.commit)) }
    else { Say '  Έκδοση κώδικα του Worker: δεν τη γράφει ακόμα (τη γράφει σε κάθε εκτέλεση, στο :37)' }
}
$thisCommit = Get-GwCommit $repo
if ($thisCommit) { Say ('  Αυτή η έκδοση κώδικα: {0}' -f (Get-GwShort $thisCommit)) }
if ($null -eq $names) { Say '  Κλειδί του Worker: δεν διαβάστηκε' 'Yellow' }
elseif (@($names) -contains 'missing') { Say '  Κλειδί του Worker: κανένα (δεν υπάρχει Worker)' }
elseif (@($names) -contains $SecretName) { Say ('  Κλειδί του Worker: υπάρχει ({0}, μόνο το όνομα)' -f $SecretName) }
else { Say ('  Κλειδί του Worker: λείπει {0}' -f $SecretName) }
if ($have -contains 'feed_refresh_meta') { Show-Switch $meta; Show-Mode $meta }
if ($have -contains 'feed_refresh_runs') { Show-Runs $cfgDir }
if (Test-Path -LiteralPath $SecretFile) { Say '  Κλειδί των feeds του Awin σε αυτόν τον υπολογιστή (awin-feed-download): υπάρχει (κρυπτογραφημένο, δεν ανοίχτηκε)' }
else { Say ('  Κλειδί των feeds του Awin σε αυτόν τον υπολογιστή: δεν υπάρχει ({0})· στο apply θα σου ζητηθεί κρυφά' -f $SecretFile) }

if ($Step -eq 'check') {
    if ($hasWrite -and ($have -contains 'feed_refresh_meta')) { Show-Budget $cfgDir }
    if ($have -contains 'feed_refresh_plan') { Show-Plan $cfgDir $hasWrite }
    Say ''
    Say ('Πλάνο του apply (φράση: {0}):' -f $PhraseApply)
    Say '  0. έλεγχος έκδοσης (L156): ένας Worker με έκδοση που αυτή εδώ δεν έχει μέσα ΔΕΝ αντικαθίσταται'
    Say ('  1. backup: σημείο επαναφοράς (Time Travel) και αντίγραφο σε αρχείο της {0}· οι βάσεις των sites δεν αλλάζουν, άρα δεν χρειάζονται' -f $SalesDb)
    Say ('  2. οι πίνακες feed_refresh_runs, feed_refresh_meta, feed_refresh_feeds, feed_refresh_plan στη {0} (μόνο αν λείπουν· οι πωλήσεις δεν αλλάζουν)' -f $SalesDb)
    Say ('  3. ο ιδιωτικός Worker {0}: χωρίς δημόσια διεύθυνση· διαβάζει ΜΟΝΟ τη νύχτα, 01:37–06:37 UTC, κάθε ώρα στο :37 με όριο 8 λεπτά (τη μέρα δεν φορτώνει τις βάσεις των sites)· νέος κύκλος κάθε νύχτα, και όσα feeds δεν πρόλαβε ο προηγούμενος διαβάζονται πρώτα' -f $WorkerName)
    Say '     ΠΡΟΒΑ: διαβάζει τα feeds του Awin και τις γραμμές των 13 sites και γράφει ΜΟΝΟ τι θα άλλαζε, στους δικούς του πίνακες. Δεν γράφει ποτέ σε site.'
    Say ('  4. το κλειδί {0}, από το κρυπτογραφημένο αρχείο του υπολογιστή (ή κρυφή ερώτηση), με μία δοκιμή πρώτα (μία κλήση στη λίστα των feeds)' -f $SecretName)
    Say ('  Μόνο κλειδί: -Step keys (φράση: {0}). Παύση: -Step disable ({1}). Ξανά: -Step enable ({2}). Το apply δεν ανοίγει ποτέ τον διακόπτη.' -f $PhraseKeys, $PhraseOff, $PhraseOn)
    Say '  Το ίδιο βήμα λέγεται και -Step rehearsal: είναι ο δρόμος πίσω από την ΕΓΓΡΑΦΗ στην ΠΡΟΒΑ (ίδια φράση).'
    Write-WritePlan
    Say ''
    Say 'Αποτέλεσμα: 🟢 ΕΝΤΑΞΕΙ (μόνο έλεγχος, δεν άλλαξε τίποτα)' 'Green'
    Finish 0
}

# ================= disable / enable (the switch) =================
if ($Step -eq 'disable' -or $Step -eq 'enable') {
    $want = '0'; $phrase = $PhraseOff; $other = 'enable'; $otherPhrase = $PhraseOn
    if ($Step -eq 'enable') { $want = '1'; $phrase = $PhraseOn; $other = 'disable'; $otherPhrase = $PhraseOff }
    if ($have -notcontains 'feed_refresh_meta' -or -not $meta.ok) { Say ''; Say 'Ο διακόπτης δεν υπάρχει ή δεν διαβάστηκε: πρώτα το apply. Δεν άλλαξε τίποτα.' 'Red'; Finish 7 }
    if (-not $Apply) { Say ''; Say ('Χωρίς -Apply δεν αλλάζει τίποτα. Για τον διακόπτη: -Step {0} -Apply και η φράση {1}' -f $Step, $phrase) 'Yellow'; Finish 0 }
    if (-not (Confirm-Approval $phrase)) { Say 'Δεν δόθηκε η σωστή φράση. Δεν άλλαξε τίποτα.' 'Yellow'; Finish 1 }
    $was = $meta.enabled
    $ts = (Get-Date).ToUniversalTime().ToString('yyyy-MM-dd HH:mm:ss')
    $sqlSet = "INSERT INTO feed_refresh_meta (key, value, updated_at) VALUES ('enabled', '{0}', '{1}') ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at" -f $want, $ts
    $w = Invoke-Wrangler $cfgDir ('d1 execute {0} --remote --command "{1}"' -f $SalesDb, $sqlSet) -Retry
    if ($w.code -ne 0) { Say 'Ο διακόπτης δεν άλλαξε. Στείλε στο Claude αυτό το μήνυμα.' 'Red'; foreach ($line in @($w.text -split "`n" | Select-Object -Last 6)) { Say ('  ' + $line) }; Finish 6 }
    $after = Get-MetaValues $cfgDir $have
    Say ''
    if ($after.enabled -ne $want) { Say 'Αποτέλεσμα: 🔴 ΠΡΟΒΛΗΜΑ: ο διακόπτης δεν διαβάστηκε με τη νέα τιμή. Στείλε στο Claude αυτό το μήνυμα.' 'Red'; Finish 6 }
    Show-Switch $after
    Say ('Αναίρεση: -Step {0} -Apply με τη φράση {1} (πριν ήταν: {2}).' -f $other, $otherPhrase, $(if ($was) { $was } else { 'δεν υπήρχε' }))
    if ($want -eq '0') { Say 'Αποτέλεσμα: 🟢 ΕΤΟΙΜΟ: η πρόβα σταμάτησε από την επόμενη εκτέλεση (:37).' 'Green' }
    else { Say 'Αποτέλεσμα: 🟢 ΕΤΟΙΜΟ: η πρόβα ξεκινά ξανά στην επόμενη εκτέλεση (:37).' 'Green' }
    Finish 0
}

# ================= keys (the secret only) =================
if ($Step -eq 'keys') {
    if ($worker -ne 'yes' -or $missingTables.Count -gt 0) { Say ''; Say 'Το βήμα keys χρειάζεται τον Worker και τους πίνακες: πρώτα το apply. Δεν άλλαξε τίποτα.' 'Red'; Finish 7 }
    if (-not $Apply) { Say ''; Say ('Χωρίς -Apply δεν αλλάζει τίποτα. Για το κλειδί: -Step keys -Apply και η φράση {0}' -f $PhraseKeys) 'Yellow'; Finish 0 }
    if (-not (Confirm-Approval $PhraseKeys)) { Say 'Δεν δόθηκε η σωστή φράση. Δεν άλλαξε τίποτα.' 'Yellow'; Finish 1 }
    Say ''
    Say 'Έγκριση: 🟢 ΕΝΤΑΞΕΙ. Αλλάζει μόνο το κλειδί του Worker: ούτε πίνακες, ούτε ανέβασμα κώδικα.' 'Green'
    if ($null -eq $names -or @($names) -contains 'missing') { Say 'Δεν διάβασα ποια κλειδιά έχει ο Worker: για ασφάλεια ΔΕΝ αλλάζω τίποτα. Ξανατρέξε σε λίγα λεπτά.' 'Red'; Finish 14 }
    Say ''
    Say '4. Το κλειδί των feeds του Awin:'
    $k = Put-AwinKey $deploy
    Write-Undo
    Say ''
    if ($k -eq 'ok') { Say 'Αποτέλεσμα: 🟢 ΕΤΟΙΜΟ. Ο Worker το χρησιμοποιεί από την επόμενη εκτέλεση (:37).' 'Green'; Finish 0 }
    if ($k -eq 'skipped') { Say 'Αποτέλεσμα: ΠΑΡΑΛΕΙΦΘΗΚΕ: δεν άλλαξε το κλειδί.' 'Yellow'; Finish 0 }
    Say 'Αποτέλεσμα: 🔴 ΠΡΟΒΛΗΜΑ με το κλειδί (δες πιο πάνω). Στείλε στο Claude την αναφορά.' 'Red'
    Finish 8
}

# ================= unhide (the way back for hides, lessons L283) =================
if ($Step -eq 'unhide') {
    Say ''
    Say ('ΕΠΑΝΑΦΟΡΑ ΚΡΥΜΜΕΝΩΝ (φράση: {0}): ξαναφαίνονται ΜΟΝΟ γραμμές του feed_refresh_hidden που είναι ακόμα κρυμμένες, με το ίδιο όνομα καταστήματος και την ημερομηνία που έγραψε ο Worker όταν τις έκρυψε· παίρνουν πίσω την παλιά τους ημερομηνία. Ό,τι άλλαξε κάποιος άλλος μένει όπως είναι.' -f $PhraseUnhide)
    if (-not $hasWrite) { Say 'Ο πίνακας feed_refresh_hidden δεν υπάρχει (η ΕΓΓΡΑΦΗ δεν έχει στηθεί): δεν υπάρχει τίποτα να ξαναφανεί. Δεν άλλαξε τίποτα.' 'Yellow'; Finish 7 }
    if ($missingDbs.Count -gt 0) { Say ('Λείπουν βάσεις sites ({0}). Δεν άλλαξε τίποτα.' -f ($missingDbs -join ', ')) 'Red'; Finish 5 }
    if ($Cycle -and $Cycle -notmatch '^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$') { Say ('Το -Cycle γράφεται όπως 2026-12-13 01:37:00 (η ώρα UTC του κύκλου, όπως τη δείχνει το -Step check), όχι «{0}». Δεν άλλαξε τίποτα.' -f $Cycle) 'Red'; Finish 2 }
    $only = New-Object System.Collections.Generic.List[string]
    foreach ($part in @(([string]$Site) -split '[,;\s]+')) {
        $code = $part.Trim().ToLowerInvariant()
        if (-not $code) { continue }
        if (@($Sites | Where-Object { $_.Code -eq $code }).Count -eq 0) { Say ('Άγνωστο site «{0}» στο -Site (γράψε π.χ. cgw ή cgw,agw). Δεν άλλαξε τίποτα.' -f $code) 'Red'; Finish 2 }
        if (-not $only.Contains($code)) { $only.Add($code) }
    }
    $cyc = $Cycle
    if (-not $cyc) {
        $lastRun = Select-Db $cfgDir 'SELECT cycle_at FROM feed_refresh_runs WHERE cycle_at IS NOT NULL ORDER BY id DESC LIMIT 1'
        if ($null -eq $lastRun) { Say 'Δεν διάβασα τον τελευταίο κύκλο. Δεν άλλαξε τίποτα.' 'Red'; Finish 5 }
        foreach ($x in $lastRun) { if ($null -ne $x -and [string]$x.cycle_at) { $cyc = [string]$x.cycle_at } }
        if ($cyc -and $cyc -notmatch '^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$') { Say 'Ο τελευταίος κύκλος δεν διαβάστηκε σωστά. Δεν άλλαξε τίποτα.' 'Red'; Finish 5 }
    }
    if (-not $cyc) { Say 'Αποτέλεσμα: 🟢 ΕΝΤΑΞΕΙ: κανένας κύκλος ακόμα, τίποτα να ξαναφανεί. Δεν άλλαξε τίποτα.' 'Green'; Finish 0 }
    $label = 'όλα τα sites'
    if ($only.Count -gt 0) { $label = ((@($only) | ForEach-Object { $_.ToUpper() }) -join ', ') }
    Say ('  Κύκλος: {0} UTC · sites: {1}' -f $cyc, $label)
    $udir = Join-Path (Join-Path $WorkDir 'backups') ('before-unhide-' + $stamp)
    New-Item -ItemType Directory -Path $udir -Force | Out-Null
    $recArgs = @('--mode', 'records-sql', '--cycle', $cyc)
    if ($only.Count -gt 0) { $recArgs += @('--sites', ($only -join ',')) }
    $rq = Invoke-Wrangler $cfgDir ('d1 execute {0} --remote --json --command "{1}"' -f $SalesDb, (Invoke-Unhide $recArgs)) -Retry
    if ($rq.code -ne 0) { Say 'Δεν διάβασα τις κρυμμένες γραμμές του κύκλου. Δεν άλλαξε τίποτα.' 'Red'; Finish 5 }
    $recFile = Join-Path $udir 'records.json.txt'
    [System.IO.File]::WriteAllText($recFile, $rq.text, (New-Object System.Text.UTF8Encoding($false)))
    $at = (Get-Date).ToUniversalTime().ToString('yyyy-MM-dd HH:mm:ss')
    $plans = New-Object System.Collections.ArrayList
    $totalEligible = 0
    Say ''
    Say 'Πλάνο (ως εδώ μόνο ανάγνωση):'
    foreach ($s in $Sites) {
        if ($only.Count -gt 0 -and -not $only.Contains($s.Code)) { continue }
        $queries = @(@((Invoke-Unhide @('--mode', 'select-sql', '--site', $s.Code, '--records', $recFile)) -split "`n") | Where-Object { $_.Trim() })
        if ($queries.Count -eq 0) { continue }
        $rowFiles = New-Object System.Collections.Generic.List[string]
        $qi = 0
        foreach ($qq in $queries) {
            $qi++
            $rr = Invoke-SiteRead $s.Db $qq.Trim()
            if ($rr.code -ne 0) { Say ('  {0}: δεν διάβασα τις γραμμές του site. Δεν άλλαξε τίποτα.' -f $s.Code.ToUpper()) 'Red'; Finish 5 }
            $rf = Join-Path $udir ('{0}-rows-{1}.json.txt' -f $s.Code, $qi)
            [System.IO.File]::WriteAllText($rf, $rr.text, (New-Object System.Text.UTF8Encoding($false)))
            $rowFiles.Add($rf)
        }
        $sum = (Invoke-Unhide @('--mode', 'plan', '--site', $s.Code, '--cycle', $cyc, '--at', $at, '--records', $recFile, '--rows', ($rowFiles -join ','), '--out-dir', $udir)) | ConvertFrom-Json
        [void]$plans.Add(@{ site = $s; sum = $sum })
        $totalEligible += [int]$sum.eligible
        Say ('  {0}: κρυμμένα από την ανανέωση {1}· ΘΑ ΞΑΝΑΦΑΝΟΥΝ {2}· μένουν όπως είναι: ήδη ενεργά {3}, άλλο όνομα καταστήματος {4}, άλλη ημερομηνία από τότε {5}, δεν υπάρχουν πια {6}' -f $s.Code.ToUpper(), $sum.records, $sum.eligible, $sum.left.active, $sum.left.retailer, $sum.left.date, $sum.left.gone)
    }
    if ($plans.Count -eq 0) { Say ('Αποτέλεσμα: 🟢 ΕΝΤΑΞΕΙ: ο κύκλος {0} δεν έχει κρυμμένες γραμμές που περιμένουν (ή ξαναφάνηκαν ήδη). Δεν άλλαξε τίποτα.' -f $cyc) 'Green'; Finish 0 }
    Say ('  ΣΥΝΟΛΟ: θα ξαναφανούν {0} γραμμές' -f $totalEligible)
    if ($totalEligible -eq 0) { Say 'Αποτέλεσμα: 🟢 ΕΝΤΑΞΕΙ: τίποτα να ξαναφανεί (όσες έμειναν τις άλλαξε κάποιος άλλος και μένουν όπως είναι). Δεν άλλαξε τίποτα.' 'Green'; Finish 0 }
    if (-not $Apply) { Say ''; Say ('Χωρίς -Apply δεν αλλάζει τίποτα. Για να ξαναφανούν: -Step unhide -Apply και η φράση {0}' -f $PhraseUnhide) 'Yellow'; Finish 0 }
    if (-not (Confirm-Approval $PhraseUnhide)) { Say 'Δεν δόθηκε η σωστή φράση. Δεν άλλαξε τίποτα.' 'Yellow'; Finish 1 }
    Say ''
    Say 'Έγκριση: 🟢 ΕΝΤΑΞΕΙ.' 'Green'
    # 1. a restore point of gear-world-awin and of every site that changes, before anything is written
    Say '1. Σημεία επαναφοράς (Time Travel, μόνο ανάγνωση) πριν από κάθε αλλαγή:'
    $affected = @($plans | Where-Object { [int]$_.sum.eligible -gt 0 })
    $rpLines = New-Object System.Collections.Generic.List[string]
    foreach ($dbName in (@($SalesDb) + @($affected | ForEach-Object { $_.site.Db }))) {
        $tts = Invoke-Wrangler $cfgDir ('d1 time-travel info {0}' -f $dbName) -Retry
        $sbm = [regex]::Match($tts.text, $BookmarkPattern)
        if ($tts.code -ne 0 -or -not $sbm.Success) { Say ('   {0}: 🔴 ΠΡΟΒΛΗΜΑ: δεν πήρα σημείο επαναφοράς. ΣΤΑΜΑΤΗΣΑ: ΔΕΝ άλλαξα τίποτα.' -f $dbName) 'Red'; Finish 11 }
        $rpLines.Add(('npx wrangler d1 time-travel restore {0} --bookmark={1}' -f $dbName, $sbm.Value))
        Say ('   {0}: 🟢 ΕΝΤΑΞΕΙ' -f $dbName)
    }
    [System.IO.File]::WriteAllText((Join-Path $udir 'unhide-restore-points.txt'), ((@(('Gear World - before showing again the rows hidden by the nightly refresh, cycle {0} ({1})' -f $cyc, (Get-Date -Format 'yyyy-MM-dd HH:mm')), 'ONLY in an emergency and with approval: each command takes that WHOLE database back to this moment.', ('Run in the folder: {0}' -f $cfgDir)) + @($rpLines)) -join "`r`n") + "`r`n", (New-Object System.Text.UTF8Encoding($false)))
    # 2. the guarded UPDATEs, site by site, then shown_at in feed_refresh_hidden
    Say '2. Ξαναφανέρωμα, site προς site (κάθε UPDATE ελέγχει ξανά: κρυμμένη, ίδιο κατάστημα, ίδια ημερομηνία):'
    $done = 0
    $markFailed = 0
    $failed = ''
    $undoLines = New-Object System.Collections.Generic.List[string]
    foreach ($p in $affected) {
        $dbName = $p.site.Db
        foreach ($f in @($p.sum.files)) {
            $x = Invoke-SiteFile $dbName (Join-Path $udir $f.unhide)
            if ($x.code -ne 0) { $failed = ('{0} ({1})' -f $dbName, $f.unhide); break }
            $done += [int]$f.rows
            $undoLines.Add(('npx wrangler d1 execute {0} --remote --file "{1}"' -f $dbName, (Join-Path $udir $f.undo)))
            $undoLines.Add(('npx wrangler d1 execute {0} --remote --file "{1}"' -f $SalesDb, (Join-Path $udir $f.undoShown)))
            $mk = Invoke-SiteFile $SalesDb (Join-Path $udir $f.shown)
            if ($mk.code -ne 0) { $markFailed += [int]$f.rows }
        }
        if ($failed) { break }
        Say ('   {0}: 🟢 ΕΝΤΑΞΕΙ (έως {1} γραμμές)' -f $p.site.Code.ToUpper(), $p.sum.eligible)
    }
    Say ''
    Say 'Αν θελήσεις να το αναιρέσεις (μόνο με έγκριση):'
    Say ('  Οι εντολές τρέχουν στον φάκελο: {0}  (πρώτα: cd "{0}")' -f $cfgDir)
    if ($undoLines.Count -gt 0) { Say '  Ξανά κρυμμένες ακριβώς όσες ξαναφάνηκαν τώρα (και το σημάδι τους στο feed_refresh_hidden):'; foreach ($undoLine in $undoLines) { Say ('    ' + $undoLine) } }
    Say '  ΜΟΝΟ σε ανάγκη, ολόκληρη η βάση όπως ήταν πριν (γυρίζει πίσω ΚΑΙ ό,τι άλλο έγινε μετά):'
    foreach ($undoLine in $rpLines) { Say ('    ' + $undoLine) }
    [System.IO.File]::WriteAllText((Join-Path $udir 'rollback.txt'), ((@(('Gear World - unhide of cycle {0} ({1})' -f $cyc, (Get-Date -Format 'yyyy-MM-dd HH:mm')), 'To undo (only with approval):', ('  run the commands in the folder: {0}' -f $cfgDir)) + @($undoLines) + @('Emergency only (whole databases):') + @($rpLines)) -join "`r`n") + "`r`n", (New-Object System.Text.UTF8Encoding($false)))
    Say ('  (όλα γραμμένα και στο {0})' -f (Join-Path $udir 'rollback.txt'))
    Say ''
    if ($failed) { Say ('Αποτέλεσμα: 🔴 ΠΡΟΒΛΗΜΑ: σταμάτησα στο {0}. Ξαναφάνηκαν έως {1} γραμμές πριν από αυτό· οι υπόλοιπες έμειναν κρυμμένες. Ξανατρέξε την ίδια εντολή (ό,τι έγινε δεν ξαναγίνεται). Στείλε την αναφορά στο Claude.' -f $failed, $done) 'Red'; Finish 6 }
    if ($markFailed -gt 0) { Say ('Αποτέλεσμα: 🟡 ΠΡΟΣΟΧΗ: ξαναφάνηκαν έως {0} γραμμές, αλλά για {1} δεν γράφτηκε το σημάδι στο feed_refresh_hidden: ο Worker μπορεί να τις ξανακρύψει. Ξανατρέξε την ίδια εντολή· στείλε την αναφορά στο Claude.' -f $done, $markFailed) 'Yellow'; Finish 6 }
    Say ('Αποτέλεσμα: 🟢 ΕΤΟΙΜΟ: ξαναφάνηκαν έως {0} γραμμές του κύκλου {1}, με την παλιά τους ημερομηνία· ο Worker δεν τις ξανακρύβει. Το -Step check δείχνει πόσες ξαναφάνηκαν.' -f $done, $cyc) 'Green'
    Finish 0
}

# ================= write (PHASE 2: the owner's decision of 7 Dec 2026, lessons L283) =================
if ($Step -eq 'write') {
    Write-WritePlan
    if ($missingDbs.Count -gt 0) { Say ''; Say ('Λείπουν βάσεις sites ({0}): ο Worker δεν μπορεί να συνδεθεί σε αυτές. Δεν άλλαξε τίποτα.' -f ($missingDbs -join ', ')) 'Red'; Finish 5 }
    if ($worker -ne 'yes' -or $missingTables.Count -gt 0) { Say ''; Say ('Η ΕΓΓΡΑΦΗ έρχεται μόνο μετά την ΠΡΟΒΑ: πρώτα ο Worker και οι πίνακές του (-Step apply, φράση {0}). Δεν άλλαξε τίποτα.' -f $PhraseApply) 'Red'; Finish 7 }
    if ($null -eq $names -or @($names) -contains 'missing' -or @($names) -notcontains $SecretName) { Say ''; Say ('Ο Worker δεν έχει το κλειδί {0} (ή δεν διάβασα τα κλειδιά του): χωρίς αυτό δεν διαβάζει κανένα feed. Πρώτα -Step keys (φράση {1}). Δεν άλλαξε τίποτα.' -f $SecretName, $PhraseKeys) 'Red'; Finish 8 }
    if (-not $Apply) { Say ''; Say ('Χωρίς -Apply δεν αλλάζει τίποτα. Για την ΕΓΓΡΑΦΗ: -Step write -Apply και η φράση {0}' -f $PhraseWrite) 'Yellow'; Finish 0 }
    # 0. the live-version guard (L156), before anything is asked or changed
    Say ''
    Say 'Έλεγχος έκδοσης (L156): έχει αυτή η έκδοση μέσα όποια τρέχει τώρα ο Worker;'
    if ($thisCommit -notmatch '^[0-9a-f]{40}$') {
        Say '  ΣΤΟΠ: δεν ξέρω ποια έκδοση κώδικα ανεβαίνει (ο φάκελος δεν έχει commit). Η εντολή τρέχει μόνο μέσω gw-run.ps1 με -Ref.' 'Magenta'
        Say 'ΣΤΑΜΑΤΗΣΑ ΧΩΡΙΣ ΑΛΛΑΓΕΣ. Στείλε αυτή την αναφορά στο Claude «1 · Gear World Manager».' 'Magenta'
        Finish 13
    }
    Assert-WorkerVersion
    if ($meta.mode -eq 'write') { Say '  Ο Worker είναι ήδη σε ΕΓΓΡΑΦΗ: ανεβαίνει ξανά με αυτή την έκδοση, με νέα σημεία επαναφοράς.' 'Yellow' }
    if ($meta.enabled -eq '0') { Say ('  Ο διακόπτης είναι ΚΛΕΙΣΤΟΣ: ο Worker δεν θα γράψει τίποτα μέχρι το -Step enable (φράση {0}).' -f $PhraseOn) 'Yellow' }
    if (-not (Confirm-Approval $PhraseWrite)) { Say 'Δεν δόθηκε η σωστή φράση. Δεν άλλαξε τίποτα.' 'Yellow'; Finish 1 }
    Say ''
    Say 'Έγκριση: 🟢 ΕΝΤΑΞΕΙ.' 'Green'

    # 1. backup of gear-world-awin (Time Travel restore point and a dated copy)
    Backup-SalesDb 'before-feed-refresh-write-'

    # 2. a restore point of EACH site database (read-only); all 13 or nothing changes
    Say '2. Σημεία επαναφοράς των 13 βάσεων των sites (Time Travel, μόνο ανάγνωση):'
    $siteLines = New-Object System.Collections.Generic.List[string]
    foreach ($s in $Sites) {
        $tts = Invoke-Wrangler $cfgDir ('d1 time-travel info {0}' -f $s.Db) -Retry
        $sbm = [regex]::Match($tts.text, $BookmarkPattern)
        if ($tts.code -ne 0 -or -not $sbm.Success) {
            Say ('   {0} ({1}): 🔴 ΠΡΟΒΛΗΜΑ: δεν πήρα σημείο επαναφοράς.' -f $s.Code.ToUpper(), $s.Db) 'Red'
            Say ('ΣΤΑΜΑΤΗΣΑ: ΔΕΝ άλλαξα τίποτα (ούτε πίνακες ούτε Worker· πάρθηκε μόνο το backup της {0}). Ο Worker μένει σε ΠΡΟΒΑ. Ξανατρέξε σε λίγα λεπτά· αν ξαναγίνει, στείλε την αναφορά στο Claude.' -f $SalesDb) 'Red'
            Finish 11
        }
        $script:SiteBookmarks[$s.Db] = $sbm.Value
        $siteLines.Add(('npx wrangler d1 time-travel restore {0} --bookmark={1}' -f $s.Db, $sbm.Value))
        Say ('   {0}: 🟢 ΕΝΤΑΞΕΙ' -f $s.Code.ToUpper())
    }
    $rp = Join-Path $script:BackupDir 'site-restore-points.txt'
    $rpText = @(('Gear World - the 13 site databases just before the nightly refresh started WRITING ({0}, version {1})' -f (Get-Date -Format 'yyyy-MM-dd HH:mm'), $thisCommit),
        'ONLY in an emergency and with approval: each command takes that WHOLE database back to this moment (imports, bol.com, clicks too).',
        'First stop the refresh: -Step rehearsal or -Step disable.', ('Run in the folder: {0}' -f $cfgDir)) + @($siteLines)
    [System.IO.File]::WriteAllText($rp, (($rpText -join "`r`n") + "`r`n"), (New-Object System.Text.UTF8Encoding($false)))
    Say ('   Οι 13 εντολές επαναφοράς γράφτηκαν στο {0}' -f $rp) 'Green'

    # 3. migration 0002 (gear-world-awin only): feed_refresh_hidden and feed_refresh_plan.applied
    Copy-Item -LiteralPath $config -Destination (Join-Path $WorkDir 'wrangler.jsonc') -Force
    $m = Invoke-Wrangler $cfgDir ('d1 migrations apply {0} --remote' -f $SalesDb) -Retry
    $tablesAfter = Get-NewTables $cfgDir
    if ($null -ne $tablesAfter) { $script:CreatedTables = @(($NewTables + $WriteTables) | Where-Object { ($tablesAfter -contains $_) -and ($have -notcontains $_) }) }
    if ($m.code -ne 0 -or $null -eq $tablesAfter -or @($tablesAfter) -notcontains 'feed_refresh_hidden') {
        Say '3. Ο πίνακας feed_refresh_hidden και η στήλη applied δεν φτιάχτηκαν: ο Worker ΔΕΝ πέρασε σε ΕΓΓΡΑΦΗ (μένει ΠΡΟΒΑ). Στείλε στο Claude αυτό το μήνυμα.' 'Red'
        foreach ($line in @($m.text -split "`n" | Select-Object -Last 10)) { Say ('  ' + $line) }
        Write-Undo
        Finish 6
    }
    Say ('3. Στη {0}: ο πίνακας feed_refresh_hidden και η στήλη applied: 🟢 ΕΝΤΑΞΕΙ (οι πωλήσεις δεν άλλαξαν)' -f $SalesDb) 'Green'

    # 4. the Worker in WRITE mode: the template stays the rehearsal, the mode is a deploy variable (it wins over the file)
    Say ('4. Ανεβάζω τον Worker {0} σε ΕΓΓΡΑΦΗ (έκδοση {1})...' -f $WorkerName, (Get-GwShort $thisCommit))
    $script:PrevVersion = Get-ActiveVersion $cfgDir
    $deployArgs = ('deploy --config "{0}" --var REFRESH_MODE:write{1}' -f $config, (Get-GwVersionVar $repo))
    $d = Invoke-Wrangler $cfgDir $deployArgs
    if ($d.code -ne 0 -and $d.text -match 'code: 10007') {
        Say 'Το Cloudflare δεν απάντησε σωστά στο ανέβασμα. Ξαναδοκιμάζω σε 15 δευτερόλεπτα...' 'Yellow'
        Start-Sleep -Seconds 15
        $d = Invoke-Wrangler $cfgDir $deployArgs
    }
    if ($d.code -ne 0) {
        Say '   Ο Worker δεν ανέβηκε: έμεινε όπως ήταν (ΠΡΟΒΑ), τα sites δεν αλλάζουν. Στείλε στο Claude αυτό το μήνυμα.' 'Red'
        foreach ($line in @($d.text -split "`n" | Select-Object -Last 12)) { Say ('  ' + $line) }
        Write-Undo
        Finish 7
    }
    $script:Deployed = $true
    $script:WriteDeployed = $true
    Say '   Worker: 🟢 ΕΝΤΑΞΕΙ (ΕΓΓΡΑΦΗ: τιμή, απόθεμα, ημερομηνία ελέγχου· ποτέ εικόνα· χωρίς δημόσια διεύθυνση, κάθε ώρα στο :37)' 'Green'
    $metaTs = (Get-Date).ToUniversalTime().ToString('yyyy-MM-dd HH:mm:ss')
    $metaSql = "INSERT INTO feed_refresh_meta (key, value, updated_at) VALUES ('commit', '{0}', '{1}'), ('mode', 'write', '{1}') ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at" -f $thisCommit, $metaTs
    $mw = Invoke-Wrangler $cfgDir ('d1 execute {0} --remote --command "{1}"' -f $SalesDb, $metaSql) -Retry
    if ($mw.code -ne 0) { Say '   Η έκδοση και ο τρόπος δεν γράφτηκαν στη βάση τώρα· ο Worker τα γράφει μόνος του στην επόμενη εκτέλεση.' 'Yellow' }

    # 5. checks
    $workerOk = (Get-WorkerState $deploy) -eq 'yes'
    $metaAfter = Get-MetaValues $cfgDir $NewTables
    Say ''
    Show-Switch $metaAfter
    Show-Mode $metaAfter
    Show-Runs $cfgDir
    Write-Undo
    # The first run that writes: the next :37 inside the night window (01:37-06:37 UTC).
    $nowUtc = (Get-Date).ToUniversalTime()
    $first = New-Object DateTime ($nowUtc.Year, $nowUtc.Month, $nowUtc.Day, $nowUtc.Hour, 37, 0, ([DateTimeKind]::Utc))
    if ($first -le $nowUtc) { $first = $first.AddHours(1) }
    while ($first.Hour -lt 1 -or $first.Hour -ge 7) { $first = $first.AddHours(1) }
    $budgetText = '1000000'
    $hideText = '20000'
    $tplText = [System.IO.File]::ReadAllText((Join-Path (Join-Path (Join-Path $repo 'sites') 'feed-refresh') 'wrangler.jsonc.example'))
    $bt = [regex]::Match($tplText, '"FEED_WRITE_BUDGET"\s*:\s*"(\d+)"')
    if ($bt.Success) { $budgetText = $bt.Groups[1].Value }
    $ht = [regex]::Match($tplText, '"FEED_HIDE_LIMIT"\s*:\s*"(\d+)"')
    if ($ht.Success) { $hideText = $ht.Groups[1].Value }
    Say ''
    if (-not $workerOk) { Say 'Αποτέλεσμα: 🔴 ΠΡΟΒΛΗΜΑ: ο Worker δεν βρέθηκε στον τελικό έλεγχο. Στείλε στο Claude αυτό το μήνυμα.' 'Red'; Finish 9 }
    $note = ''
    if ($metaAfter.enabled -eq '0') { $note = (' Ο διακόπτης είναι ΚΛΕΙΣΤΟΣ: δεν θα γράψει τίποτα μέχρι το -Step enable (φράση {0}).' -f $PhraseOn) }
    Say ('Αποτέλεσμα: 🟢 ΕΤΟΙΜΟ (ΕΓΓΡΑΦΗ). Έγιναν: backup της {0}, σημεία επαναφοράς των 13 βάσεων των sites, ο πίνακας των κρυμμένων, ο Worker σε ΕΓΓΡΑΦΗ. Τα sites ΔΕΝ άλλαξαν ακόμα. Η πρώτη εκτέλεση που ΓΡΑΦΕΙ: {1:yyyy-MM-dd} στις {1:HH:mm} UTC (στην Αγγλία τον χειμώνα ίδια ώρα)· γράφει μόνο τιμή, απόθεμα και ημερομηνία ελέγχου, ποτέ εικόνα, έως {2} εγγραφές και έως {4} αποκρύψεις τη νύχτα. Το πρωί: -Step check δείχνει τι γράφτηκε· ό,τι κρύφτηκε ξαναφαίνεται με -Step unhide.{3}' -f $SalesDb, $first, $budgetText, $note, $hideText) 'Green'
    Finish 0
}

# ================= apply =================
if (-not $Apply) {
    Say ''
    Say ('Χωρίς -Apply δεν αλλάζει τίποτα. Για την εγκατάσταση: -Step apply -Apply και η φράση {0}' -f $PhraseApply) 'Yellow'
    Finish 0
}
if ($missingDbs.Count -gt 0) { Say ''; Say ('Λείπουν βάσεις sites ({0}): ο Worker δεν μπορεί να συνδεθεί σε αυτές. Δεν άλλαξε τίποτα.' -f ($missingDbs -join ', ')) 'Red'; Finish 5 }
# 0. the live-version guard (L156), before anything is asked or changed
Say ''
Say 'Έλεγχος έκδοσης (L156): έχει αυτή η έκδοση μέσα όποια τρέχει τώρα ο Worker;'
if ($thisCommit -notmatch '^[0-9a-f]{40}$') {
    Say '  ΣΤΟΠ: δεν ξέρω ποια έκδοση κώδικα ανεβαίνει (ο φάκελος δεν έχει commit). Η εντολή τρέχει μόνο μέσω gw-run.ps1 με -Ref.' 'Magenta'
    Say 'ΣΤΑΜΑΤΗΣΑ ΧΩΡΙΣ ΑΛΛΑΓΕΣ. Στείλε αυτή την αναφορά στο Claude «1 · Gear World Manager».' 'Magenta'
    Finish 13
}
# The Worker exists but its tables are gone (e.g. a restore of gear-world-awin): its version cannot be read (it writes it
# there). Then only the tables are made, with a backup first, and the tool stops: the Worker writes its version at its
# next run and the same command goes on from there. The Worker itself is not touched.
$tablesOnly = ($worker -ne 'no' -and $missingTables.Count -gt 0)
if ($tablesOnly) {
    Say ('  Ο Worker υπάρχει, αλλά οι πίνακές του στη {0} λείπουν ({1}), π.χ. μετά από επαναφορά της βάσης. Ο Worker γράφει την έκδοσή του εκεί, άρα τώρα δεν ξέρω ποια τρέχει.' -f $SalesDb, ($missingTables -join ', ')) 'Yellow'
    Say '  Με τη φράση φτιάχνω ΜΟΝΟ τους πίνακες (με backup πρώτα) και σταματάω· ο Worker δεν αλλάζει. Στο επόμενο :37 γράφει την έκδοσή του· μετά ξανατρέξε την ίδια εντολή.' 'Yellow'
} elseif ($worker -ne 'no') {
    Assert-WorkerVersion
} else {
    Say '  ΕΝΤΑΞΕΙ: δεν υπάρχει ακόμα Worker, οπότε δεν χάνεται τίποτα.'
}
if ($meta.mode -eq 'write') { Say '  Ο Worker είναι τώρα σε ΕΓΓΡΑΦΗ: με αυτό το βήμα γυρίζει σε ΠΡΟΒΑ (δεν γράφει πια στα sites από την επόμενη εκτέλεση).' 'Yellow' }
if (-not (Confirm-Approval $PhraseApply)) { Say 'Δεν δόθηκε η σωστή φράση. Δεν άλλαξε τίποτα.' 'Yellow'; Finish 1 }
Say ''
Say 'Έγκριση: 🟢 ΕΝΤΑΞΕΙ.' 'Green'

# 1. backup (gear-world-awin only: the site databases are only read, in the rehearsal they never change)
Backup-SalesDb 'before-feed-refresh-'

# 2. the new tables (gear-world-awin only, this Worker's own migrations list)
Copy-Item -LiteralPath $config -Destination (Join-Path $WorkDir 'wrangler.jsonc') -Force
$m = Invoke-Wrangler $cfgDir ('d1 migrations apply {0} --remote' -f $SalesDb) -Retry
$tablesAfter = Get-NewTables $cfgDir
if ($null -ne $tablesAfter) { $script:CreatedTables = @(($NewTables + $WriteTables) | Where-Object { ($tablesAfter -contains $_) -and ($have -notcontains $_) }) }
if ($m.code -ne 0) { Say '2. Οι πίνακες δεν φτιάχτηκαν. Στείλε στο Claude αυτό το μήνυμα.' 'Red'; foreach ($line in @($m.text -split "`n" | Select-Object -Last 10)) { Say ('  ' + $line) }; Write-Undo; Finish 6 }
Say ('2. Πίνακες της ανανέωσης στη {0}: 🟢 ΕΝΤΑΞΕΙ (οι πωλήσεις δεν άλλαξαν· μαζί και ο πίνακας feed_refresh_hidden και η στήλη applied της φάσης 2, που η ΠΡΟΒΑ δεν χρησιμοποιεί)' -f $SalesDb) 'Green'
if ($tablesOnly) {
    Write-Undo
    Say ''
    Say 'Αποτέλεσμα: ΣΤΑΜΑΤΗΣΑ ΣΚΟΠΙΜΑ μετά τους πίνακες (ο Worker δεν άλλαξε). Επόμενο: μετά το επόμενο :37 ξανατρέξε την ίδια εντολή· τότε ο έλεγχος έκδοσης διαβάζει την έκδοση του Worker.' 'Yellow'
    Finish 13
}

# 3. the Worker, with the code version it runs
Say ('3. Ανεβάζω τον ιδιωτικό Worker {0} (έκδοση {1}, ΠΡΟΒΑ)...' -f $WorkerName, (Get-GwShort $thisCommit))
if ($worker -ne 'no') { $script:PrevVersion = Get-ActiveVersion $cfgDir }
$deployArgs = ('deploy --config "{0}"{1}' -f $config, (Get-GwVersionVar $repo))
$d = Invoke-Wrangler $cfgDir $deployArgs
if ($d.code -ne 0 -and $d.text -match 'code: 10007') {
    Say 'Το Cloudflare δεν απάντησε σωστά στο ανέβασμα. Ξαναδοκιμάζω σε 15 δευτερόλεπτα...' 'Yellow'
    Start-Sleep -Seconds 15
    $d = Invoke-Wrangler $cfgDir $deployArgs
}
if ($d.code -ne 0) { Say '   Ο Worker δεν ανέβηκε. Στείλε στο Claude αυτό το μήνυμα.' 'Red'; foreach ($line in @($d.text -split "`n" | Select-Object -Last 12)) { Say ('  ' + $line) }; Write-Undo; Finish 7 }
$script:Deployed = $true
if ($meta.mode -eq 'write') { $script:LeftWrite = $true }
if ($worker -eq 'no') { $script:CreatedWorker = $true } elseif ($worker -ne 'yes') { $script:MaybeCreatedWorker = $true }
Say '   Worker: 🟢 ΕΝΤΑΞΕΙ (χωρίς δημόσια διεύθυνση, κάθε ώρα στο :37, ΠΡΟΒΑ)' 'Green'
# The version and the mode, readable at once (the Worker also writes them at every run).
$metaTs = (Get-Date).ToUniversalTime().ToString('yyyy-MM-dd HH:mm:ss')
$metaSql = "INSERT INTO feed_refresh_meta (key, value, updated_at) VALUES ('commit', '{0}', '{1}'), ('mode', 'rehearsal', '{1}') ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at" -f $thisCommit, $metaTs
$mw = Invoke-Wrangler $cfgDir ('d1 execute {0} --remote --command "{1}"' -f $SalesDb, $metaSql) -Retry
if ($mw.code -ne 0) { Say '   Η έκδοση δεν γράφτηκε στη βάση τώρα· ο Worker τη γράφει μόνος του στην πρώτη του εκτέλεση.' 'Yellow' }

# 4. the key. If the Worker's key names cannot be read, the key is not touched.
$names = Get-SecretNames $deploy
if ($null -eq $names -or @($names) -contains 'missing') {
    Say ''
    Say 'Δεν διάβασα ποια κλειδιά έχει ήδη ο Worker: για ασφάλεια ΔΕΝ αλλάζω το κλειδί. Ξανατρέξε σε λίγα λεπτά (ή -Step keys).' 'Red'
    Write-Undo
    Finish 14
}
Say ''
Say '4. Το κλειδί των feeds του Awin:'
$k = 'kept'
if ((@($names) -contains $SecretName) -and -not $ReplaceKey) { Say '   Awin: ΠΑΡΑΛΕΙΦΘΗΚΕ (κρατήθηκε το κλειδί που υπάρχει· για νέο: -Step keys)' }
else { $k = Put-AwinKey $deploy }

# 5. checks
$after = Get-SecretNames $deploy
if ($null -eq $after) { $after = @() }
$workerOk = (Get-WorkerState $deploy) -eq 'yes'
$metaAfter = Get-MetaValues $cfgDir $NewTables
Say ''
if (@($after) -contains $SecretName) { Say ('  Κλειδί του Worker: 🟢 υπάρχει ({0}, μόνο το όνομα)' -f $SecretName) } else { Say ('  Κλειδί του Worker: λείπει {0}' -f $SecretName) }
Show-Switch $metaAfter
Show-Runs $cfgDir
Write-Undo
Say ''
if (-not $workerOk) { Say 'Αποτέλεσμα: 🔴 ΠΡΟΒΛΗΜΑ: ο Worker δεν βρέθηκε στον τελικό έλεγχο. Στείλε στο Claude αυτό το μήνυμα.' 'Red'; Finish 9 }
if ($k -eq 'failed') { Say 'Αποτέλεσμα: 🔴 ΠΡΟΒΛΗΜΑ με το κλειδί: ο Worker είναι έτοιμος αλλά χωρίς κλειδί κάθε εκτέλεση γράφει ΠΡΟΒΛΗΜΑ και δεν διαβάζει τίποτα. Ξανατρέξε με -Step keys. Στείλε στο Claude την αναφορά.' 'Red'; Finish 8 }
if (@($after) -notcontains $SecretName) { Say 'Αποτέλεσμα: ΠΡΟΣΟΧΗ: ο Worker ανέβηκε χωρίς κλειδί· χωρίς αυτό δεν διαβάζει κανένα feed. Επόμενο: -Step keys.' 'Yellow'; Finish 8 }
$note = ''
if ($metaAfter.enabled -eq '0') { $note = (' Ο διακόπτης έμεινε ΚΛΕΙΣΤΟΣ: το apply δεν τον ανοίγει ποτέ. Για να ξεκινήσει η πρόβα: -Step enable (φράση {0}).' -f $PhraseOn) }
if ($script:LeftWrite) { $note = ' Ο Worker ΓΥΡΙΣΕ ΣΕ ΠΡΟΒΑ: από την επόμενη εκτέλεση δεν γράφει πια στα sites.' + $note }
Say ('Αποτέλεσμα: 🟢 ΕΤΟΙΜΟ (ΠΡΟΒΑ). Η πρώτη εκτέλεση που διαβάζει είναι στις 01:37 UTC και ο κύκλος συνεχίζει κάθε ώρα στο :37 ως τις 06:37 UTC· τη μέρα ο Worker γράφει μόνο ΣΕ ΑΝΑΜΟΝΗ. Η αναφορά της πρόβας: -Step check.{0}' -f $note) 'Green'
Finish 0
