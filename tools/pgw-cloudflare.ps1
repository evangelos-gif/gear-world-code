<#
.SYNOPSIS
  Gaming Gear World - Cloudflare steps, one at a time, each with a typed approval.

.DESCRIPTION
  -Step check    READ-ONLY. Shows the Cloudflare account wrangler is logged in to and whether the PGW
                 database and the local config already exist. Changes nothing.
  -Step d1       CHANGES CLOUDFLARE. Creates the empty D1 database "gaming-gear-world" and its tables.
                 Approval phrase: ΕΓΚΡΙΝΩ PGW D1
  -Step preview  CHANGES CLOUDFLARE. Publishes the site ONLY on its test address (*.workers.dev), never on
                 gaminggearworld.com. The test address is hidden from Google (noindex).
                 Approval phrase: ΕΓΚΡΙΝΩ PGW PREVIEW
  -Step import   CHANGES THE PGW DATABASE. Backs up the PGW database first, then loads the products from the
                 Awin feed (the same plan as pgw-import-plan). Approval phrase: ΕΓΚΡΙΝΩ PGW IMPORT
                 With -Only 123932: only that retailer is loaded (and only its missing products are hidden).
                 It writes about 8 rows in D1 per product: above 90,000 it needs -PaidPlan (Cloudflare Workers Paid),
                 because Workers Free allows 100,000 a day for the whole account (lessons L49).
  -Step domain   CHANGES CLOUDFLARE (LAUNCH). Connects gaminggearworld.com and www to the PGW Worker as
                 Cloudflare Custom Domains (DNS and SSL are created by Cloudflare) and publishes the site there.
                 Google may then index it. Approval phrase: ΕΓΚΡΙΝΩ PGW DOMAIN
  -Step update   CHANGES THE LIVE SITE. Publishes this version of the code on the live PGW (same database,
                 same domains). Approval phrase: ΕΓΚΡΙΝΩ PGW UPDATE

  Without -Apply, every step only shows what it WOULD do. With -Apply, it still asks you to type the approval
  phrase before it changes anything. It never touches the other Gear World sites or their databases.

  Files on this PC: <home>\gaming-gear-world\  (wrangler.jsonc with the database ID, deploy\, backups\)
  Report: <home>\gear-world-reports\PGW_CLOUDFLARE_<step>_<time>.txt (also copied to the clipboard)
#>
param(
    [ValidateSet('check', 'd1', 'preview', 'import', 'domain', 'update')]
    [string]$Step = 'check',
    [switch]$Apply,
    [string]$Approve = '',
    [string]$Archive = '',
    [string]$Only = '',
    [string]$WorkDir = '',
    [string]$OutDir = '',
    [switch]$SkipInstall,
    [switch]$NoClipboard,
    [switch]$NoHttpCheck,
    [switch]$PaidPlan
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
# Lessons L156: the live-version guard (refuses a version that lacks the live one) and the version every deploy writes.
. (Join-Path (Join-Path (Join-Path $repo 'tools') 'lib') 'live-guard.ps1')
# bol.com (lessons L204, L205): a plan that reads bol.com loads nothing while the daily refresh's kill switch is off.
. (Join-Path (Join-Path (Join-Path $repo 'tools') 'lib') 'bol-guard.ps1')
$GwVersionVar = Get-GwVersionVar $repo
$DbName = 'gaming-gear-world'
$WorkerName = 'gaming-gear-world'
$Phrases = @{ d1 = 'ΕΓΚΡΙΝΩ PGW D1'; preview = 'ΕΓΚΡΙΝΩ PGW PREVIEW'; import = 'ΕΓΚΡΙΝΩ PGW IMPORT'; domain = 'ΕΓΚΡΙΝΩ PGW DOMAIN'; update = 'ΕΓΚΡΙΝΩ PGW UPDATE' }
$Domain = 'gaminggearworld.com'
if (-not $WorkDir) { $WorkDir = Join-Path $HOME 'gaming-gear-world' }
if (-not $OutDir) { $OutDir = Join-Path $HOME 'gear-world-reports' }
if (-not $Archive) {
    # Every Awin feed folder in Downloads (GW_AWIN_BULK_ARCHIVE, GW_AWIN_NEW_...): the PGW shops' feeds are in more than one.
    $dl = Join-Path $HOME 'Downloads'
    $found = @(Get-ChildItem -LiteralPath $dl -Directory -Filter 'GW_AWIN_*' -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName })
    if ($found.Count -gt 0) { $Archive = $found -join ';' } else { $Archive = Join-Path $dl 'GW_AWIN_BULK_ARCHIVE' }
}
$configPath = Join-Path $WorkDir 'wrangler.jsonc'
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'

$L = New-Object System.Collections.Generic.List[string]
function Say([string]$text, [string]$color = '') {
    $L.Add($text)
    if ($color) { Write-Host $text -ForegroundColor $color } else { Write-Host $text }
}

function Finish([int]$code) {
    if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
    $file = Join-Path $OutDir ('PGW_CLOUDFLARE_{0}_{1}.txt' -f $Step.ToUpper(), $stamp)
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
# The D1 import's 'Not currently importing anything' (25 Oct 2026, L64): wrangler asked for the state of an import that had
# already finished (the file was loaded); every SQL file is an UPSERT, so sending it again is safe.
function Invoke-Wrangler([string]$Folder, [string]$Arguments, [switch]$NonInteractive, [switch]$Retry) {
    if ($Arguments -match '[&|<>^%]') { throw 'Unsafe characters in wrangler arguments' }
    $tmp = [System.IO.Path]::GetTempPath()
    $lines = @('@echo off', ('cd /d "{0}"' -f $Folder))
    if ($NonInteractive) { $lines += 'set CI=true' }
    $lines += 'set WRANGLER_SEND_METRICS=false'
    $lines += 'set FORCE_COLOR=0'
    $lines += 'set NO_COLOR=1'
    $lines += ('call npx --yes wrangler {0} 2>&1' -f $Arguments)
    $tries = 1
    if ($Retry) { $tries = 3 }
    $result = $null
    for ($try = 1; $try -le $tries; $try++) {
        $cmdFile = Join-Path $tmp ('gw-wrangler-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.cmd')
        [System.IO.File]::WriteAllText($cmdFile, ($lines -join "`r`n") + "`r`n", [System.Text.Encoding]::ASCII)
        try {
            $out = @(& $cmdFile)
            $code = $LASTEXITCODE
        } finally {
            Remove-Item -LiteralPath $cmdFile -ErrorAction SilentlyContinue
        }
        $text = (($out | ForEach-Object { "$_" }) -join "`n") -replace '\x1b\[[0-9;]*m', ''
        $result = @{ code = $code; text = $text }
        # L342 (20 Dec 2026): "Upstream service unavailable [code: 7009]" stopped the SGW finish file twice (Laufbar 19/12,
        # Joybuy 20/12) with nothing applied; it passes too.
        # A busy or failing Cloudflare also passes (16 Dec 2026, L323: ATP Autoteile DE stopped at file 172 of 251 with
        # "File could not be uploaded ... InternalError"; legacy-import.ps1 already tried those again): every SQL file is an
        # UPSERT and -Retry is only given to calls that are safe to repeat, so sending it again is safe.
        $busy = $text -match '(?i)code: 7429|DB is overloaded|exceeded its CPU time limit|File could not be uploaded|InternalError|ServiceUnavailable|Upstream service unavailable|code: 7009'
        $network = $busy -or ($text -match '(?i)fetch failed|connectivity issue|ECONNRESET|ETIMEDOUT|EAI_AGAIN|ENOTFOUND|socket hang up|code: 7403|code: 10000|Not currently importing anything')
        if ($code -eq 0 -or -not $network -or $try -eq $tries) { break }
        Say ('Προσωρινό πρόβλημα με το Cloudflare. Ξαναδοκιμάζω σε {0} δευτερόλεπτα ({1}/{2})...' -f $(if ($busy) { 30 * $try } else { 5 * $try }), ($try + 1), $tries) 'Yellow'
        if ($busy) { Start-Sleep -Seconds (30 * $try) } else { Start-Sleep -Seconds (5 * $try) }
    }
    return $result
}

function Get-JsonArray([string]$text) {
    $i = $text.IndexOf('[')
    $j = $text.LastIndexOf(']')
    if ($i -lt 0 -or $j -le $i) { return $null }
    try { return @($text.Substring($i, $j - $i + 1) | ConvertFrom-Json) } catch { return $null }
}

function Find-Database([string]$folder) {
    $r = Invoke-Wrangler $folder 'd1 list --json' -Retry
    $list = Get-JsonArray $r.text
    if ($null -eq $list) { return @{ ok = $false; text = $r.text } }
    foreach ($db in $list) {
        if ($db.name -eq $DbName) { return @{ ok = $true; found = $true; id = [string]$db.uuid } }
    }
    return @{ ok = $true; found = $false; id = '' }
}

function Mask-Id([string]$id) { if ($id.Length -ge 8) { return $id.Substring(0, 4) + '...' + $id.Substring($id.Length - 4) } else { return $id } }

# No public test address on the live site (security fixes F04, lessons L106): workers.dev and the version preview URLs
# are switched off in the live config, so /out/ is reached only through the real domain and its security rules (a click
# on workers.dev went past them and counted as a fake Awin click). Returns the config text with both set to false.
# Lessons L106: every service binding of the template stays in the PC's config, also on a site set up before the
# binding existed (Pets Gear World had no HUB on 8/11/2026). HUB: "Get deal updates" and the network's daily limit of
# translations; POSTERS: the poster scans. The helpers change only that one entry, keep comments and layout, and read
# the result back.
$BindingHelpers = @(
    @{ name = 'HUB'; service = 'gear-world-hub'; file = 'hub-binding.mjs'; check = 'check-hub'; add = 'add-hub' },
    @{ name = 'POSTERS'; service = 'gear-world-posters'; file = 'poster-config.mjs'; check = 'check'; add = 'add' },
    # Price history on the product pages (owner, 10 Dec 2026): the private price Worker, read-only (tools/prices-binding.mjs).
    @{ name = 'PRICES'; service = 'gear-world-prices'; file = 'prices-binding.mjs'; check = 'check'; add = 'add' }
)
function Invoke-BindingHelper($b, [string]$mode, [string]$file) {
    $helper = Join-Path (Join-Path $repo 'tools') $b.file
    if (-not (Test-Path -LiteralPath $helper)) { return 'error: helper missing' }
    $out = @(& node $helper $mode $file)
    $code = $LASTEXITCODE
    $text = (($out | ForEach-Object { "$_" }) -join ' ').Trim()
    if ($code -ne 0) { return ('error ' + $text) }
    return $text
}

function Set-NoTestAddress([string]$text) {
    $t = [regex]::Replace($text, '"workers_dev"\s*:\s*true', '"workers_dev": false')
    if ($t -notmatch '"workers_dev"\s*:') { $t = [regex]::Replace($t, '("compatibility_date"\s*:\s*"[^"]*",)', ('$1' + "`r`n" + '  "workers_dev": false,')) }
    $t = [regex]::Replace($t, '"preview_urls"\s*:\s*true', '"preview_urls": false')
    if ($t -notmatch '"preview_urls"\s*:') { $t = [regex]::Replace($t, '("workers_dev"\s*:\s*false,)', ('$1' + "`r`n" + '  "preview_urls": false,')) }
    return $t
}

# Copy of this repo version, with the real wrangler.jsonc, ready for wrangler (npm ci once per version).
function Prepare-Deploy {
    $ver = (Split-Path -Leaf $repo) -replace '[^A-Za-z0-9\-]', ''
    $dest = Join-Path (Join-Path $WorkDir 'deploy') $ver
    if (-not (Test-Path -LiteralPath (Join-Path $dest 'package.json'))) {
        New-Item -ItemType Directory -Path $dest -Force | Out-Null
        # promos: discount codes shared by the sites (sites/*/site.config.js imports it).
        foreach ($item in @('src', 'sites', 'promos', 'package.json', 'package-lock.json')) {
            Copy-Item -LiteralPath (Join-Path $repo $item) -Destination $dest -Recurse -Force
        }
    }
    if ((Test-Path -LiteralPath $configPath)) {
        Copy-Item -LiteralPath $configPath -Destination (Join-Path (Join-Path $dest 'sites') 'pgw') -Force
    }
    if (-not $SkipInstall -and -not (Test-Path -LiteralPath (Join-Path $dest 'node_modules'))) {
        Say 'Εγκαθιστώ τα εργαλεία (npm ci, μία φορά ανά έκδοση, 1-2 λεπτά)...'
        $cmdFile = Join-Path ([System.IO.Path]::GetTempPath()) 'gw-npm-ci.cmd'
        $body = "@echo off`r`ncd /d `"$dest`"`r`ncall npm ci --no-audit --no-fund >nul 2>&1`r`n"
        [System.IO.File]::WriteAllText($cmdFile, $body, [System.Text.Encoding]::ASCII)
        & $cmdFile
        $code = $LASTEXITCODE
        Remove-Item -LiteralPath $cmdFile -ErrorAction SilentlyContinue
        if ($code -ne 0) { Say 'Η εγκατάσταση (npm ci) απέτυχε. Στείλε στο Claude αυτό το μήνυμα.' 'Red'; Finish 3 }
    }
    return $dest
}

# ---------------- start ----------------
Say ('PGW CLOUDFLARE - step: {0} - {1} - {2}' -f $Step, $(if ($Apply) { 'APPLY (με έγκριση)' } else { 'ΜΟΝΟ ΕΛΕΓΧΟΣ (δεν αλλάζει τίποτα)' }), (Get-Date -Format 'yyyy-MM-dd HH:mm')) 'Cyan'
Say ('Code version: {0}' -f (Split-Path -Leaf $repo))
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Say 'Δεν βρέθηκε το Node.js. Στείλε στο Claude αυτό το μήνυμα.' 'Red'; Finish 3 }
if (-not (Test-Path -LiteralPath $WorkDir)) { New-Item -ItemType Directory -Path $WorkDir -Force | Out-Null }
$deploy = Prepare-Deploy
$pgw = Join-Path (Join-Path $deploy 'sites') 'pgw'

# Who am I logged in as (read-only)
# Who am I logged in as (read-only). Retried once: a slow network or a token refresh can make the first try fail.
$who = $null
for ($try = 1; $try -le 3; $try++) {
    $who = Invoke-Wrangler $pgw 'whoami'
    if ($who.text -match '(?i)associated with the email|you are logged in') { break }
    if ($try -lt 3) { Start-Sleep -Seconds 5 }
}
if ($who.text -notmatch '(?i)associated with the email|you are logged in') {
    if ($who.text -match '(?i)not authenticated|wrangler login') {
        Say 'Το wrangler δεν είναι συνδεδεμένο στο Cloudflare. Στείλε στο Claude αυτό το μήνυμα (θα σου δώσει την εντολή σύνδεσης).' 'Red'
    } else {
        Say 'Δεν μπόρεσα να ελέγξω τη σύνδεση με το Cloudflare (ίσως πρόβλημα δικτύου). Στείλε στο Claude αυτό το μήνυμα.' 'Red'
    }
    Say 'Έξοδος του wrangler whoami (τελευταίες γραμμές):'
    foreach ($line in @($who.text -split "`n" | Select-Object -Last 20)) { Say ('  ' + $line) }
    Finish 4
}
# More than one Cloudflare account would make wrangler ask which one; stop and let Claude set it up.
$accounts = @([regex]::Matches($who.text, '\b[0-9a-f]{32}\b') | ForEach-Object { $_.Value } | Select-Object -Unique)
if ($accounts.Count -gt 1 -and -not $env:CLOUDFLARE_ACCOUNT_ID) {
    Say ('Βρέθηκαν {0} λογαριασμοί Cloudflare. Στείλε στο Claude αυτό το μήνυμα για να διαλέξουμε τον σωστό.' -f $accounts.Count) 'Red'
    Finish 4
}
$email = ''
$m = [regex]::Match($who.text, '(?i)associated with the email\s+(\S+@\S+?)\.?\s')
if ($m.Success) { $email = $m.Groups[1].Value }
Say ('Cloudflare login: {0}' -f $(if ($email) { $email } else { 'OK' }))

$db = Find-Database $pgw
if (-not $db.ok) { Say 'Δεν μπόρεσα να διαβάσω τη λίστα των D1. Έξοδος του wrangler:' 'Red'; Say $db.text; Finish 5 }
Say ('D1 "{0}": {1}' -f $DbName, $(if ($db.found) { 'υπάρχει (' + (Mask-Id $db.id) + ')' } else { 'δεν υπάρχει ακόμα' }))
Say ('Τοπικό wrangler.jsonc: {0}' -f $(if (Test-Path -LiteralPath $configPath) { 'υπάρχει' } else { 'δεν υπάρχει ακόμα' }))

switch ($Step) {
    'check' {
        Say ''
        Say 'Μόνο έλεγχος: δεν άλλαξε τίποτα.' 'Green'
        Finish 0
    }

    'd1' {
        Say ''
        Say 'Τι θα γίνει:'
        if ($db.found) { Say ('  - Η D1 "{0}" υπάρχει ήδη: δεν δημιουργείται ξανά.' -f $DbName) }
        else { Say ('  - Νέα, άδεια D1 με όνομα "{0}" (μόνο για το PGW).' -f $DbName) }
        Say '  - Πίνακες της D1 από το migrations/0001_init.sql.'
        Say ('  - Αρχείο ρυθμίσεων στο {0} (μένει μόνο στον υπολογιστή σου).' -f $configPath)
        Say ('  - Επαναφορά (αν χρειαστεί): npx wrangler d1 delete {0}' -f $DbName)
        if (-not $Apply) { Say ''; Say 'Δοκιμή μόνο (χωρίς -Apply): δεν άλλαξε τίποτα.' 'Green'; Finish 0 }
        if (-not (Confirm-Approval $Phrases.d1)) { Say 'Δεν δόθηκε έγκριση: σταμάτησα χωρίς αλλαγές.' 'Yellow'; Finish 1 }
        if (-not $db.found) {
            $c = Invoke-Wrangler $pgw ('d1 create {0}' -f $DbName) -NonInteractive
            if ($c.code -ne 0) { Say 'Η δημιουργία της D1 απέτυχε. Έξοδος:' 'Red'; Say $c.text; Finish 6 }
            $db = Find-Database $pgw
            if (-not $db.found) { Say 'Η D1 δημιουργήθηκε αλλά δεν τη βρίσκω στη λίστα. Στείλε στο Claude την αναφορά.' 'Red'; Finish 6 }
            Say ('Δημιουργήθηκε η D1 ({0}).' -f (Mask-Id $db.id)) 'Green'
        }
        $example = [System.IO.File]::ReadAllText((Join-Path $pgw 'wrangler.jsonc.example'))
        $real = $example.Replace('REPLACE_WITH_DATABASE_ID', $db.id)
        [System.IO.File]::WriteAllText($configPath, $real, (New-Object System.Text.UTF8Encoding($false)))
        Copy-Item -LiteralPath $configPath -Destination $pgw -Force
        $mg = Invoke-Wrangler $pgw ('d1 migrations apply {0} --remote' -f $DbName) -NonInteractive -Retry
        if ($mg.code -ne 0) { Say 'Οι πίνακες δεν δημιουργήθηκαν. Έξοδος:' 'Red'; Say $mg.text; Finish 7 }
        Say 'Οι πίνακες δημιουργήθηκαν.' 'Green'
        Say ''
        Say 'ΕΤΟΙΜΟ: η D1 του PGW υπάρχει και είναι άδεια. Κανένα άλλο site δεν άλλαξε.' 'Green'
        Finish 0
    }

    'preview' {
        if (-not (Test-Path -LiteralPath $configPath) -or -not $db.found) { Say 'Πρώτα χρειάζεται το βήμα d1.' 'Red'; Finish 8 }
        # The test address of a new site is its own Worker on *.workers.dev, before launch only: on a live site this step
        # would publish to the real domain (security fixes, lessons L106).
        if ([System.IO.File]::ReadAllText($configPath) -match '(?m)^\s*"routes"\s*:') { Say ('Το {0} είναι ήδη live στο {1}: το preview θα ανέβαζε κώδικα στο live site. Για νέα έκδοση: -Step update. Δεν άλλαξε τίποτα.' -f 'PGW', $Domain) 'Red'; Finish 8 }
        Say ''
        Say 'Τι θα γίνει:'
        Say ('  - Ανεβαίνει ο Worker "{0}" ΜΟΝΟ στη δοκιμαστική διεύθυνση *.workers.dev.' -f $WorkerName)
        Say '  - Το gaminggearworld.com ΔΕΝ συνδέεται ακόμα. Το Google δεν βλέπει τη δοκιμαστική διεύθυνση.'
        Say ('  - Επαναφορά (αν χρειαστεί): npx wrangler delete --name {0}' -f $WorkerName)
        if (-not $Apply) { Say ''; Say 'Δοκιμή μόνο (χωρίς -Apply): δεν άλλαξε τίποτα.' 'Green'; Finish 0 }
        if (-not (Confirm-Approval $Phrases.preview)) { Say 'Δεν δόθηκε έγκριση: σταμάτησα χωρίς αλλαγές.' 'Yellow'; Finish 1 }
        # Before launch the test address is on (the template has it off since F04, lessons L106).
        $cfgPrev = [System.IO.File]::ReadAllText($configPath)
        $cfgOn = [regex]::Replace($cfgPrev, '"workers_dev"\s*:\s*false', '"workers_dev": true')
        if ($cfgOn -ne $cfgPrev) {
            [System.IO.File]::WriteAllText($configPath, $cfgOn, (New-Object System.Text.UTF8Encoding($false)))
            Copy-Item -LiteralPath $configPath -Destination $pgw -Force
        }
        $d = Invoke-Wrangler $pgw ('deploy' + $GwVersionVar) -NonInteractive
        if ($d.code -ne 0) { Say 'Το ανέβασμα απέτυχε. Έξοδος:' 'Red'; Say $d.text; Finish 9 }
        $um = [regex]::Match($d.text, 'https://[A-Za-z0-9\.\-]+\.workers\.dev')
        $url = $(if ($um.Success) { $um.Value } else { '' })
        Say ('Ανέβηκε. Δοκιμαστική διεύθυνση: {0}' -f $(if ($url) { $url } else { '(δεν τη βρήκα στην έξοδο)' })) 'Green'
        if ($url) {
            try {
                $r = Invoke-WebRequest -UseBasicParsing -Uri ($url + '/') -TimeoutSec 30
                Say ('Έλεγχος: η αρχική απαντά {0}, X-Robots-Tag: {1}' -f $r.StatusCode, $r.Headers['X-Robots-Tag'])
            } catch {
                Say 'Η διεύθυνση δεν απάντησε ακόμα (συνήθως χρειάζεται 1 λεπτό). Δοκίμασε να την ανοίξεις.' 'Yellow'
            }
        }
        Finish 0
    }

    'domain' {
        if (-not (Test-Path -LiteralPath $configPath) -or -not $db.found) { Say 'Πρώτα χρειάζονται τα βήματα d1, import και preview.' 'Red'; Finish 8 }
        $cfgText = [System.IO.File]::ReadAllText($configPath)
        $already = $cfgText -match '(?m)^\s*"routes"\s*:'
        Say ''
        Say 'Τι θα γίνει:'
        Say ('  - Το {0} και το www.{0} συνδέονται με τον Worker "{1}" (Cloudflare Custom Domains).' -f $Domain, $WorkerName)
        Say '  - Η Cloudflare φτιάχνει μόνη της τις εγγραφές DNS και το πιστοποιητικό SSL. Το www πάει (301) στο κανονικό domain.'
        Say '  - Το site ανεβαίνει ξανά με αυτή την έκδοση του κώδικα. Η D1 και τα προϊόντα ΔΕΝ αλλάζουν.'
        Say '  - Η Google μπορεί πλέον να το βρει: robots.txt ανοιχτό, με sitemap.'
        Say '  - Τα άλλα Gear World sites και το hub ΔΕΝ αλλάζουν.'
        Say ('  - Επαναφορά (αν χρειαστεί): Workers & Pages > {0} > Settings > Domains & Routes > αφαίρεση των 2 domains: https://dash.cloudflare.com/?to=/:account/workers-and-pages' -f $WorkerName)
        if ($already) { Say '  (Το τοπικό wrangler.jsonc έχει ήδη τα domains: απλώς ξανανεβαίνει.)' }
        if (-not $Apply) { Say ''; Say 'Δοκιμή μόνο (χωρίς -Apply): δεν άλλαξε τίποτα.' 'Green'; Finish 0 }
        if (-not (Confirm-Approval $Phrases.domain)) { Say 'Δεν δόθηκε έγκριση: σταμάτησα χωρίς αλλαγές.' 'Yellow'; Finish 1 }
        if ($already -and $cfgText -match '"workers_dev"\s*:\s*true') {
            # Domains already there (a repeated run): the test address is still switched off, after the approval only.
            [System.IO.File]::WriteAllText($configPath, ($cfgText -replace '"workers_dev"\s*:\s*true', '"workers_dev": false'), (New-Object System.Text.UTF8Encoding($false)))
        }
        if (-not $already) {
            $obs = [regex]::Match($cfgText, '"observability"\s*:\s*\{\s*"enabled"\s*:\s*true\s*\}')
            if (-not $obs.Success) { Say 'Το τοπικό wrangler.jsonc δεν έχει τη μορφή που περίμενα: σταμάτησα χωρίς αλλαγές.' 'Red'; Finish 13 }
            $routes = $obs.Value + ',' + "`r`n" + '  "routes": [' + "`r`n" +
                ('    {{ "pattern": "{0}", "custom_domain": true }},' -f $Domain) + "`r`n" +
                ('    {{ "pattern": "www.{0}", "custom_domain": true }}' -f $Domain) + "`r`n" + '  ]'
            $newCfg = $cfgText.Substring(0, $obs.Index) + $routes + $cfgText.Substring($obs.Index + $obs.Length)
            # The owner's rule (29 Oct 2026): no test address stays on after a live update. The new site's test address is
            # this Worker's *.workers.dev name, so it is switched off in the same step.
            $newCfg = Set-NoTestAddress $newCfg
            $before = $configPath + '.before-domain-' + $stamp
            Copy-Item -LiteralPath $configPath -Destination $before -Force
            [System.IO.File]::WriteAllText($configPath, $newCfg, (New-Object System.Text.UTF8Encoding($false)))
            Say ('Αντίγραφο της παλιάς ρύθμισης: {0}' -f $before) 'Green'
        }
        Copy-Item -LiteralPath $configPath -Destination $pgw -Force
        $d = Invoke-Wrangler $pgw ('deploy' + $GwVersionVar) -NonInteractive
        if ($d.code -ne 0) {
            Say 'Το ανέβασμα απέτυχε. Το site στο domain ΔΕΝ ενεργοποιήθηκε. Έξοδος:' 'Red'
            Say $d.text
            Finish 9
        }
        Say ('Ανέβηκε με τα domains {0} και www.{0}.' -f $Domain) 'Green'
        if ($NoHttpCheck) { Finish 0 }
        # Lessons L36: the first check of a new domain asks Cloudflare (1.1.1.1), not the router. A router that asked too early
        # keeps "does not exist" for ~30 minutes, while the site already works. Wait here until Cloudflare answers, then clear
        # this PC's DNS cache and only then open the site.
        Say 'Ρωτώ την Cloudflare (1.1.1.1) αν το domain είναι έτοιμο (έως 5 λεπτά)...'
        $cfReady = $false
        for ($i = 1; $i -le 20; $i++) {
            try {
                $ans = @(Resolve-DnsName -Name $Domain -Server 1.1.1.1 -Type A -DnsOnly -ErrorAction Stop | Where-Object { $_.IPAddress })
                if ($ans.Count -gt 0) { $cfReady = $true; break }
            } catch { }
            Start-Sleep -Seconds 15
        }
        if ($cfReady) {
            Say ('  Cloudflare: το {0} είναι έτοιμο.' -f $Domain) 'Green'
            try { ipconfig /flushdns | Out-Null } catch { }
        } else {
            Say ('  Cloudflare: το {0} δεν φαίνεται ακόμα. Συνήθως θέλει λίγα λεπτά. Πες στο Claude «έγινε»: ελέγχει μόνο του.' -f $Domain) 'Yellow'
            Finish 0
        }
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        Say 'Ελέγχω τη ζωντανή διεύθυνση (το SSL μπορεί να θέλει έως 5 λεπτά)...'
        $ok = $false
        for ($i = 1; $i -le 20; $i++) {
            try {
                $r = Invoke-WebRequest -UseBasicParsing -Uri ('https://{0}/' -f $Domain) -TimeoutSec 20
                $robotsTag = [string]$r.Headers['X-Robots-Tag']
                Say ('  https://{0}/ απαντά {1}. Ορατό στη Google: {2}' -f $Domain, $r.StatusCode, $(if ($robotsTag -match 'noindex') { 'ΟΧΙ (λάθος)' } else { 'ναι' }))
                $rb = Invoke-WebRequest -UseBasicParsing -Uri ('https://{0}/robots.txt' -f $Domain) -TimeoutSec 20
                Say ('  robots.txt με sitemap: {0}' -f $(if ([string]$rb.Content -match '(?i)sitemap:') { 'ναι' } else { 'ΟΧΙ' }))
                $ok = $true
                break
            } catch {
                Start-Sleep -Seconds 15
            }
        }
        if (-not $ok) {
            Say ('Η Cloudflare δείχνει το {0} έτοιμο, αλλά από αυτόν τον υπολογιστή δεν απάντησε ακόμα (ο router μπορεί να θυμάται το παλιό έως ~30 λεπτά, L36). Πες στο Claude «έγινε»: ελέγχει μόνο του.' -f $Domain) 'Yellow'
            Finish 0
        }
        try {
            $req = [System.Net.HttpWebRequest]::Create(('https://www.{0}/' -f $Domain))
            $req.AllowAutoRedirect = $false
            $req.Method = 'HEAD'
            $req.Timeout = 20000
            $resp = $req.GetResponse()
            Say ('  www: {0} προς {1}' -f [int]$resp.StatusCode, $resp.Headers['Location'])
            $resp.Close()
        } catch {
            Say '  www: δεν απάντησε ακόμα (συνήθως θέλει λίγα λεπτά).' 'Yellow'
        }
        Say ''
        Say ('ΕΤΟΙΜΟ: το PGW είναι live στο https://{0}' -f $Domain) 'Green'
        Finish 0
    }

    'update' {
        if (-not (Test-Path -LiteralPath $configPath) -or -not $db.found) { Say 'Πρώτα χρειάζονται τα βήματα d1 και domain.' 'Red'; Finish 8 }
        if ([System.IO.File]::ReadAllText($configPath) -notmatch '(?m)^\s*"routes"\s*:') { Say 'Το PGW δεν είναι ακόμα στο domain: πρώτα το βήμα domain.' 'Red'; Finish 8 }
        Say ''
        Say 'Τι θα γίνει:'
        Say ('  - Ανεβαίνει η έκδοση κώδικα {0} στο live PGW ({1}).' -f (Split-Path -Leaf $repo), $Domain)
        Say '  - Η D1, τα προϊόντα και τα domains ΔΕΝ αλλάζουν. Τα άλλα sites και το hub ΔΕΝ αλλάζουν.'
        # Lessons L106: the service bindings of the template that this PC's config lacks (read only here).
        $bindMissing = @()
        foreach ($b in $BindingHelpers) {
            $st = Invoke-BindingHelper $b $b.check $configPath
            if ($st -eq 'missing') { $bindMissing += $b }
            elseif ($st -ne 'has') { Say ('  - Η σύνδεση {0} στη ρύθμιση του υπολογιστή: ΠΡΟΒΛΗΜΑ ({1}). Δεν άλλαξε τίποτα: στείλε στο Claude αυτή την αναφορά.' -f $b.name, $st) 'Magenta'; Finish 13 }
        }
        foreach ($b in $bindMissing) {
            if ($b.name -eq 'HUB') { Say ('  - Η σύνδεση HUB (gear-world-hub) λείπει από τη ρύθμιση του υπολογιστή: μπαίνει, με αντίγραφο της ρύθμισης πρώτα. Το {0} παίρνει για πρώτη φορά το «Get deal updates», και η αναζήτηση σε άλλες γλώσσες μετράει στο ημερήσιο όριο του Hub.' -f $Domain) }
            elseif ($b.name -eq 'PRICES') { Say ('  - Η σύνδεση PRICES (gear-world-prices) λείπει από τη ρύθμιση του υπολογιστή: μπαίνει, με αντίγραφο της ρύθμισης πρώτα. Το {0} δείχνει το «Ιστορικό τιμών» στις σελίδες προϊόντων, μόνο με ανάγνωση από τον ιδιωτικό Worker των τιμών (καμία βάση, κανένα κλειδί).' -f $Domain) }
            else { Say ('  - Η σύνδεση {0} ({1}) λείπει από τη ρύθμιση του υπολογιστή: μπαίνει, με αντίγραφο της ρύθμισης πρώτα (μέτρηση των αφισών).' -f $b.name, $b.service) }
        }
        Say ('  - Η δοκιμαστική διεύθυνση {0}.<λογαριασμός>.workers.dev και τα preview URLs του live Worker κλείνουν, αν είναι ανοιχτά (F04): το site ανοίγει μόνο στο {1}, πίσω από τους κανόνες ασφαλείας του. Πρώτα αντίγραφο της ρύθμισης (wrangler.jsonc.before-no-test-address-<ώρα>).' -f $WorkerName, $Domain)
        Say ('  - Επαναφορά (αν χρειαστεί): Workers & Pages > {0} > Deployments > προηγούμενη έκδοση > Rollback: https://dash.cloudflare.com/?to=/:account/workers-and-pages' -f $WorkerName)
        # Lessons L156: never a version that lacks the live one (the Group map went twice that way, 14-15 Nov 2026).
        Assert-GwLiveGuard @($Domain) $repo
        if (-not $Apply) { Say ''; Say 'Δοκιμή μόνο (χωρίς -Apply): δεν άλλαξε τίποτα.' 'Green'; Finish 0 }
        if (-not (Confirm-Approval $Phrases.update)) { Say 'Δεν δόθηκε έγκριση: σταμάτησα χωρίς αλλαγές.' 'Yellow'; Finish 1 }
        # Search in other languages needs the Workers AI binding; configs made before it was added get it here.
        $cfgText = [System.IO.File]::ReadAllText($configPath)
        if ($cfgText -notmatch '"ai"\s*:') {
            $obsLine = '"observability": { "enabled": true }'
            if ($cfgText.IndexOf($obsLine) -ge 0) {
                $cfgText = $cfgText.Replace($obsLine, '"ai": { "binding": "AI" },' + "`r`n  " + $obsLine)
                [System.IO.File]::WriteAllText($configPath, $cfgText, (New-Object System.Text.UTF8Encoding($false)))
                Copy-Item -LiteralPath $configPath -Destination $pgw -Force
                Say '  - Προστέθηκε η σύνδεση Workers AI (αναζήτηση σε άλλες γλώσσες).'
            }
        }
        # Lessons L106: the missing service bindings of the template, after a copy of the config.
        if ($bindMissing.Count -gt 0) {
            $beforeBind = $configPath + '.before-bindings-' + $stamp
            Copy-Item -LiteralPath $configPath -Destination $beforeBind -Force
            foreach ($b in $bindMissing) {
                $st = Invoke-BindingHelper $b $b.add $configPath
                if ($st -ne 'added' -and $st -ne 'already') {
                    Copy-Item -LiteralPath $beforeBind -Destination $configPath -Force
                    Say ('Η σύνδεση {0} δεν μπήκε ({1}): η ρύθμιση γύρισε όπως ήταν, ΔΕΝ ανέβηκε τίποτα.' -f $b.name, $st) 'Magenta'
                    Finish 13
                }
            }
            Copy-Item -LiteralPath $configPath -Destination $pgw -Force
            Say ('  - Μπήκαν οι συνδέσεις {0}: ΕΝΤΑΞΕΙ. Αντίγραφο της παλιάς ρύθμισης: {1}' -f ((@($bindMissing | ForEach-Object { $_.name })) -join ', '), $beforeBind) 'Cyan'
            Say ('    Επαναφορά (μόνο με έγκριση): αυτό το αρχείο πίσω ως {0} και ξανά -Step update.' -f $configPath)
        }
        # F04 (lessons L106): workers.dev and the preview URLs off in the live config, after a copy of it.
        $cfgNow = [System.IO.File]::ReadAllText($configPath)
        $cfgSafe = Set-NoTestAddress $cfgNow
        if ($cfgSafe -ne $cfgNow) {
            $beforeSafe = $configPath + '.before-no-test-address-' + $stamp
            Copy-Item -LiteralPath $configPath -Destination $beforeSafe -Force
            [System.IO.File]::WriteAllText($configPath, $cfgSafe, (New-Object System.Text.UTF8Encoding($false)))
            Copy-Item -LiteralPath $configPath -Destination $pgw -Force
            Say ('  - Δοκιμαστική διεύθυνση *.workers.dev και preview URLs: κλείνουν με αυτό το ανέβασμα. Αντίγραφο της παλιάς ρύθμισης: {0}' -f $beforeSafe) 'Green'
            Say ('    Επαναφορά (μόνο με έγκριση): αυτό το αρχείο πίσω ως {0} και ξανά -Step update, ή Workers & Pages > {1} > Settings > Domains & Routes > workers.dev: https://dash.cloudflare.com/?to=/:account/workers-and-pages' -f $configPath, $WorkerName)
        } else {
            Say '  - Δοκιμαστική διεύθυνση *.workers.dev και preview URLs: ήδη κλειστές στη ρύθμιση: ΕΝΤΑΞΕΙ' 'Green'
        }
        $d = Invoke-Wrangler $pgw ('deploy' + $GwVersionVar) -NonInteractive
        if ($d.code -ne 0) { Say 'Το ανέβασμα απέτυχε. Το live site έμεινε όπως ήταν. Έξοδος:' 'Red'; Say $d.text; Finish 9 }
        Say 'Ανέβηκε.' 'Green'
        if ($NoHttpCheck) { Finish 0 }
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        Start-Sleep -Seconds 5
        try {
            $r = Invoke-WebRequest -UseBasicParsing -Uri ('https://{0}/' -f $Domain) -TimeoutSec 30
            Say ('  https://{0}/ απαντά {1}' -f $Domain, $r.StatusCode)
            $req = [System.Net.HttpWebRequest]::Create(('https://{0}/?search=football' -f $Domain))
            $req.AllowAutoRedirect = $false
            $req.Timeout = 20000
            $resp = $req.GetResponse()
            Say ('  Link αναζήτησης του hub: {0} προς {1}' -f [int]$resp.StatusCode, $resp.Headers['Location'])
            $resp.Close()
        } catch {
            Say 'Το site δεν απάντησε ακόμα. Άνοιξέ το σε 1-2 λεπτά.' 'Yellow'
        }
        Say ''
        Say ('ΕΤΟΙΜΟ: η νέα έκδοση είναι live στο https://{0}' -f $Domain) 'Green'
        Finish 0
    }

    'import' {
        # Lessons L245 (owner, 28 Nov 2026): at least 30 GB free before every import, refresh or feed download.
        . (Join-Path (Join-Path $PSScriptRoot 'lib') 'disk-guard.ps1')
        $gwDisk = Test-GwFreeSpace $OutDir
        if ($gwDisk.Ok) { Say $gwDisk.Message } else { Say $gwDisk.Message 'Red'; Finish 21 }
        if (-not (Test-Path -LiteralPath $configPath) -or -not $db.found) { Say 'Πρώτα χρειάζεται το βήμα d1.' 'Red'; Finish 8 }
        # Several archive folders can be given, separated by ; (the newest copy of each feed is used).
        $missingArchive = @(($Archive -split ';') | ForEach-Object { $_.Trim() } | Where-Object { $_ -and -not (Test-Path -LiteralPath $_) })
        if ($missingArchive.Count -gt 0) { Say ('Δεν βρήκα το Awin archive: {0}' -f ($missingArchive -join ', ')) 'Red'; Finish 2 }
        $planDir = Join-Path $OutDir ('PGW_IMPORT_PLAN_' + $stamp)
        $k = 2
        while (Test-Path -LiteralPath $planDir) { $planDir = Join-Path $OutDir ('PGW_IMPORT_PLAN_{0}_{1}' -f $stamp, $k); $k++ }
        if ($Only -and $Only -notmatch '^[0-9]+(,[0-9]+)*$') { Say 'Λάθος -Only (μόνο αριθμοί Awin, χωρισμένοι με κόμμα).' 'Red'; Finish 2 }
        $planArgs = @((Join-Path (Join-Path $repo 'tools') 'pgw-import-plan.mjs'), '--archive', $Archive, '--out', $planDir)
        if ($Only) { $planArgs += @('--only', $Only); Say ('Μόνο τα καταστήματα Awin: {0}' -f $Only) }
        # Lessons L206: the plan writes the extra photos (column images) only when this database has that column: one
        # read-only look at the table's columns. No answer, an error or no column: the SQL exactly as before.
        $imgCol = Invoke-Wrangler $pgw ("d1 execute {0} --remote --json --command `"SELECT COUNT(*) AS n FROM pragma_table_info('products') WHERE name = 'images'`"" -f $DbName) -NonInteractive -Retry
        $imgRows = $null
        if ($imgCol.code -eq 0) { $imgRows = Get-JsonArray $imgCol.text }
        $imgN = @()
        if ($imgRows) { $imgN = @($imgRows[0].results) }
        if ($imgN.Count -eq 1 -and [string]$imgN[0].n -eq '1') {
            $env:GW_IMAGES_COLUMN = '1'
            Say '  Φωτογραφίες (L206): η D1 έχει τη στήλη images, το σχέδιο γράφει και τις επιπλέον φωτογραφίες.'
        } else {
            Say '  Φωτογραφίες (L206): η D1 δεν έχει ακόμα τη στήλη images, το σχέδιο γράφεται όπως πριν (μία φωτογραφία).'
        }
        try { & node @planArgs | Out-Null } finally { Remove-Item Env:\GW_IMAGES_COLUMN -ErrorAction SilentlyContinue }
        if ($LASTEXITCODE -ne 0) { Say 'Το σχέδιο import απέτυχε.' 'Red'; Finish 10 }
        $sqlDir = Join-Path $planDir 'sql'
        $files = @(Get-ChildItem -LiteralPath $sqlDir -Filter '*.sql' | Sort-Object Name)
        $head = ([System.IO.File]::ReadAllLines((Join-Path $planDir 'report.txt')) | Where-Object { $_ -match 'would be imported' } | Select-Object -First 1)
        # Rows written in D1, measured on the PGW schema (lessons L49): about 8 per product (the table, 4 indexes, the unique key
        # and the search index). Cloudflare Workers Free allows 100,000 a day for the whole account; past it D1 stops until midnight UTC.
        $rowCount = 0
        foreach ($f in $files) { $rowCount += @([System.IO.File]::ReadAllLines($f.FullName) | Where-Object { $_.StartsWith('INSERT INTO products') }).Count }
        $writes = $rowCount * 8
        Say ''
        Say 'Τι θα γίνει:'
        Say ('  - Σημείο επαναφοράς (Cloudflare Time Travel) της D1 του PGW, γραμμένο στο {0}' -f (Join-Path $WorkDir 'backups'))
        Say ('  - Φόρτωση προϊόντων: {0}' -f $head)
        # Lessons L225: a closed programme (sources.json "closed") is not read, and ALL its products still shown are hidden.
        foreach ($cl in @([System.IO.File]::ReadAllLines((Join-Path $planDir 'report.txt')) | Where-Object { $_ -match ': CLOSED \(' })) { Say ('  - Κλειστό πρόγραμμα (L225), κρύβονται όλα του τα προϊόντα: {0}' -f $cl) 'Yellow' }
        Say ('  - Εγγραφές στη βάση: περίπου {0} (δωρεάν πλάνο Cloudflare: όριο 100.000 την ημέρα για όλο τον λογαριασμό)' -f $writes)
        Say ('  - {0} αρχεία SQL, το ένα μετά το άλλο. Σταματά στο πρώτο λάθος.' -f $files.Count)
        Say '  - Αλλάζει ΜΟΝΟ η D1 του PGW. Κανένα άλλο site.'
        if (-not $Apply) { Say ''; Say 'Δοκιμή μόνο (χωρίς -Apply): δεν άλλαξε τίποτα.' 'Green'; Finish 0 }
        if ($writes -gt 90000 -and -not $PaidPlan) {
            Say ''
            Say ('ΣΤΑΜΑΤΗΣΑ χωρίς αλλαγές: περίπου {0} εγγραφές, πάνω από το ημερήσιο όριο του δωρεάν πλάνου του Cloudflare (100.000).' -f $writes) 'Red'
            Say 'Με Workers Paid το όριο είναι 50 εκατομμύρια τον μήνα: τότε η εντολή παίρνει και -PaidPlan.' 'Yellow'
            Finish 13
        }
        # bol.com (lessons L204, L205): when the plan reads bol.com (bol.txt in the plan folder), FIRST the daily refresh's kill
        # switch (one read-only SELECT on gear-world-awin): off, or the refresh not set up yet, and nothing is loaded. Exit 16.
        if (Test-Path -LiteralPath (Join-Path $planDir $script:BolGatePlanFile)) {
            if (-not (Test-BolImportGate $pgw -NonInteractive -OldestDownload (Get-BolPlanStamp $planDir) -BolRows (Get-BolPlanCount $planDir))) { Finish 16 }
        }
        if (-not (Confirm-Approval $Phrases.import)) { Say 'Δεν δόθηκε έγκριση: σταμάτησα χωρίς αλλαγές.' 'Yellow'; Finish 1 }
        $bdir = Join-Path $WorkDir 'backups'
        if (-not (Test-Path -LiteralPath $bdir)) { New-Item -ItemType Directory -Path $bdir -Force | Out-Null }
        # Every SQL file is an UPSERT, so repeating one after a network error is safe.
        # D1 cannot export databases with FTS5 tables, so the backup is a Time Travel restore point (bookmark).
        $tt = Invoke-Wrangler $pgw ('d1 time-travel info {0}' -f $DbName) -NonInteractive -Retry
        $bm = [regex]::Match($tt.text, '[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{32}')
        if ($tt.code -ne 0 -or -not $bm.Success) { Say 'Δεν πήρα σημείο επαναφοράς: ΔΕΝ φόρτωσα τίποτα.' 'Red'; Say $tt.text; Finish 11 }
        $bookmark = $bm.Value
        $restoreCmd = 'npx wrangler d1 time-travel restore {0} --bookmark={1}' -f $DbName, $bookmark
        $backup = Join-Path $bdir ('pgw-d1-restore-point-before-import-' + $stamp + '.txt')
        $note = @(
            ('PGW D1 restore point before import, {0}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm')),
            ('bookmark: {0}' -f $bookmark),
            'To go back, run these two lines in PowerShell (only with approval):',
            ('  cd "{0}"' -f $pgw),
            ('  {0}' -f $restoreCmd),
            'Valid for 7 days (Workers Free) or 30 days (Workers Paid).'
        ) -join "`r`n"
        [System.IO.File]::WriteAllText($backup, $note, (New-Object System.Text.UTF8Encoding($false)))
        Say ('Σημείο επαναφοράς: {0}' -f $backup) 'Green'
        $n = 0
        foreach ($f in $files) {
            $x = Invoke-Wrangler $pgw ('d1 execute {0} --remote --file "{1}"' -f $DbName, $f.FullName) -NonInteractive -Retry
            if ($x.code -ne 0) {
                Say ('Λάθος στο {0}. Σταμάτησα. Τα προηγούμενα αρχεία φορτώθηκαν.' -f $f.Name) 'Red'
                Say $x.text
                Say ('Επαναφορά: {0}' -f $restoreCmd)
                Finish 12
            }
            $n++
            Write-Host ('  {0} OK' -f $f.Name)
        }
        Say ('Φορτώθηκαν {0} αρχεία SQL.' -f $n) 'Green'
        $q = Invoke-Wrangler $pgw ('d1 execute {0} --remote --json --command "SELECT category_slug, COUNT(*) AS n FROM products WHERE is_active = 1 GROUP BY category_slug ORDER BY n DESC"' -f $DbName) -NonInteractive -Retry
        $rows = Get-JsonArray $q.text
        if ($rows) { foreach ($r in @($rows[0].results)) { Say ('  {0,-24} {1}' -f $r.category_slug, $r.n) } }
        Say ''
        Say 'ΕΤΟΙΜΟ: τα προϊόντα φορτώθηκαν στη D1 του PGW.' 'Green'
        Say ('Αν χρειαστεί επαναφορά: {0}' -f $restoreCmd)
        Finish 0
    }
}
