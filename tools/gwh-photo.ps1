<#
.SYNOPSIS
  Gear World Hub - photo search (camera button). Read-only unless -Apply and the typed approval phrases.

.DESCRIPTION
  -Step check    READ-ONLY. Cloudflare login, the hub D1 (are the 2 photo-search tables there?), and whether the hub
                 folder on this PC is still exactly the version that runs live (sites/gwh/live-baseline.txt, its
                 "# version:" line names it), so a later deploy never undoes a change made somewhere else.
  -Step preview  CHANGES CLOUDFLARE, two separate approvals (the live Hub gearworldhub.com does NOT change):
                   1. ΕΓΚΡΙΝΩ HUB PHOTO D1      - a Time Travel restore point of the hub D1 first, then 2 NEW tables for the
                                                  fair-use counts (sites/gwh/migrations/0001_photo_search_limits.sql).
                                                  No existing table changes. Skipped when the tables are already there.
                   2. ΕΓΚΡΙΝΩ HUB PHOTO PREVIEW - a NEW, separate Worker "gear-world-hub-preview" on a *.workers.dev test
                                                  address (noindex, no analytics, newsletter sign-up closed), with the same
                                                  D1 and Workers AI, and its own secret for the anonymous visitor code.
                 Then a short live test of the test address, including one photo search.
  -Step live     CHANGES THE LIVE HUB, one approval: ΕΓΚΡΙΝΩ HUB PHOTO LIVE. Only when the hub folder on this PC and the
                 live site are still the version of live-baseline.txt (or already this version) and the 2 tables exist.
                 First a zip of the hub folder and the number of the live version (for rollback), then the secret of
                 the live Worker if it is not there yet, then the files of this version are copied into the hub folder
                 (old copies listed in the baseline are moved to the backup folder, not deleted), then gearworldhub.com
                 is deployed from that folder and checked.
  Report: <home>\gear-world-reports\GWH_PHOTO_<STEP>_<time>.txt (also copied to the clipboard)
#>
param(
    [ValidateSet('check', 'preview', 'live')]
    [string]$Step = 'check',
    [switch]$Apply,
    [string]$Approve = '',
    [string]$HubDir = '',
    [string]$WorkDir = '',
    [string]$BaselineFile = '',
    [string]$OutDir = '',
    [switch]$SkipInstall,
    [switch]$NoClipboard,
    [switch]$NoHttpCheck
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$DbName = 'gear-world-registry'
$HubWorker = 'gear-world-hub'
$PreviewName = 'gear-world-hub-preview'
$PhraseD1 = 'ΕΓΚΡΙΝΩ HUB PHOTO D1'
$PhrasePreview = 'ΕΓΚΡΙΝΩ HUB PHOTO PREVIEW'
$PhraseLive = 'ΕΓΚΡΙΝΩ HUB PHOTO LIVE'
$LiveUrl = 'https://gearworldhub.com'
if (-not $HubDir) { $HubDir = Join-Path $HOME 'gear-world-hub' }
if (-not $WorkDir) { $WorkDir = Join-Path $HOME 'gear-world-hub-photo' }
if (-not $OutDir) { $OutDir = Join-Path $HOME 'gear-world-reports' }
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'

$L = New-Object System.Collections.Generic.List[string]
function Say([string]$text, [string]$color = '') {
    $L.Add($text)
    if ($color) { Write-Host $text -ForegroundColor $color } else { Write-Host $text }
}

function Hide-Ids([string]$Text) {
    $t = [regex]::Replace($Text, '\b([0-9a-fA-F]{4})[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b', '${1}-masked-id')
    return [regex]::Replace($t, '\b([0-9a-fA-F]{4})[0-9a-fA-F]{28}\b', '${1}-masked-id')
}

function Finish([int]$code) {
    if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
    $file = Join-Path $OutDir ('GWH_PHOTO_{0}_{1}.txt' -f $Step.ToUpper(), $stamp)
    $n = 2
    while (Test-Path -LiteralPath $file) { $file = Join-Path $OutDir ('GWH_PHOTO_{0}_{1}_{2}.txt' -f $Step.ToUpper(), $stamp, $n); $n++ }
    $text = Hide-Ids ($L -join "`r`n")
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

# -Approve may hold several phrases separated by ";" (one per change). Without it the phrase is typed.
function Confirm-Approval([string]$phrase) {
    $given = @()
    if ($Approve) { $given = @($Approve -split ';') }
    else {
        Write-Host ''
        Write-Host ('Για να συνεχίσω, γράψε ακριβώς: {0}' -f $phrase) -ForegroundColor Yellow
        Write-Host '(ή πάτα Enter για να σταματήσω χωρίς αλλαγές)'
        # Lines left over from the paste (an empty last line) would answer the prompt by themselves (8 Nov 2026).
        try { $Host.UI.RawUI.FlushInputBuffer() } catch { }
        $given = @(Read-Host 'Έγκριση')
    }
    foreach ($g in $given) { if ((Normalize-Phrase $g) -eq (Normalize-Phrase $phrase)) { return $true } }
    return $false
}

# Runs wrangler through a temporary .cmd file, so output is plain text in Windows PowerShell 5.1.
function Invoke-Wrangler([string]$Folder, [string]$Arguments, [switch]$Retry) {
    if ($Arguments -match '[&|<>^%]') { throw 'Unsafe characters in wrangler arguments' }
    $lines = @('@echo off', ('cd /d "{0}"' -f $Folder), 'set CI=true', 'set WRANGLER_SEND_METRICS=false', 'set FORCE_COLOR=0', 'set NO_COLOR=1', ('call npx --yes wrangler {0} 2>&1' -f $Arguments))
    $tries = 1
    if ($Retry) { $tries = 3 }
    $result = $null
    for ($try = 1; $try -le $tries; $try++) {
        $cmdFile = Join-Path ([System.IO.Path]::GetTempPath()) ('gw-hubphoto-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.cmd')
        [System.IO.File]::WriteAllText($cmdFile, ($lines -join "`r`n") + "`r`n", [System.Text.Encoding]::ASCII)
        try {
            $out = @(& $cmdFile)
            $code = $LASTEXITCODE
        } finally {
            Remove-Item -LiteralPath $cmdFile -ErrorAction SilentlyContinue
        }
        $text = (($out | ForEach-Object { "$_" }) -join "`n") -replace '\x1b\[[0-9;]*m', ''
        $result = @{ code = $code; text = $text }
        $network = $text -match '(?i)fetch failed|connectivity issue|ECONNRESET|ETIMEDOUT|EAI_AGAIN|ENOTFOUND|socket hang up|code: 7403|code: 10000|Not currently importing anything'
        if ($code -eq 0 -or -not $network -or $try -eq $tries) { break }
        Say ('Πρόβλημα δικτύου με το Cloudflare. Ξαναδοκιμάζω σε {0} δευτερόλεπτα...' -f (5 * $try)) 'Yellow'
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

function Get-Sha([byte[]]$bytes) {
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try { return ([BitConverter]::ToString($sha.ComputeHash($bytes))).Replace('-', '').ToLowerInvariant() } finally { $sha.Dispose() }
}

# Copy of this repo version, ready for wrangler (npm ci once per version, so the wrangler version is fixed).
function Prepare-Deploy {
    $ver = (Split-Path -Leaf $repo) -replace '[^A-Za-z0-9\-]', ''
    $dest = Join-Path (Join-Path $WorkDir 'deploy') $ver
    if (-not (Test-Path -LiteralPath (Join-Path $dest 'package.json'))) {
        New-Item -ItemType Directory -Path (Join-Path $dest 'sites') -Force | Out-Null
        Copy-Item -LiteralPath (Join-Path (Join-Path $repo 'sites') 'gwh') -Destination (Join-Path $dest 'sites') -Recurse -Force
        foreach ($item in @('package.json', 'package-lock.json')) { Copy-Item -LiteralPath (Join-Path $repo $item) -Destination $dest -Force }
    }
    if (-not $SkipInstall -and -not (Test-Path -LiteralPath (Join-Path $dest 'node_modules'))) {
        Say 'Εγκαθιστώ τα εργαλεία (npm ci, μία φορά ανά έκδοση, 1-2 λεπτά)...'
        $cmdFile = Join-Path ([System.IO.Path]::GetTempPath()) 'gw-hubphoto-npm-ci.cmd'
        [System.IO.File]::WriteAllText($cmdFile, "@echo off`r`ncd /d `"$dest`"`r`ncall npm ci --no-audit --no-fund >nul 2>&1`r`n", [System.Text.Encoding]::ASCII)
        & $cmdFile
        $code = $LASTEXITCODE
        Remove-Item -LiteralPath $cmdFile -ErrorAction SilentlyContinue
        if ($code -ne 0) { Say 'Η εγκατάσταση (npm ci) απέτυχε. Στείλε στο Claude αυτό το μήνυμα.' 'Red'; Finish 3 }
    }
    return $dest
}

# The preview config from the template: its own Worker name, a workers.dev address, GWH_PREVIEW = "1". Never the live name.
function Write-PreviewConfig([string]$folder, [string]$dbId) {
    $text = [System.IO.File]::ReadAllText((Join-Path $folder 'wrangler.toml.example'))
    if ($text -notmatch '(?m)^name = "gear-world-hub"\r?$' -or $text.IndexOf('REPLACE_WITH_DATABASE_ID') -lt 0 -or $text -notmatch '(?m)^compatibility_date = ') {
        Say 'Το πρότυπο wrangler.toml.example δεν έχει τη μορφή που περίμενα: ΔΕΝ ανέβασα τίποτα.' 'Red'; Finish 13
    }
    $text = $text.Replace('REPLACE_WITH_DATABASE_ID', $dbId)
    $text = [regex]::Replace($text, '(?m)^name = "gear-world-hub"(\r?)$', ('name = "{0}"$1' -f $PreviewName))
    # The template has "workers_dev = false" (live Hub, F04, lessons L106): the test Worker gets workers.dev instead (one key).
    $text = [regex]::Replace($text, '(?m)^(workers_dev|preview_urls) = (true|false)\r?\n', '')
    $text = [regex]::Replace($text, '(?m)^(compatibility_date = [^\r\n]+)', ('$1' + "`nworkers_dev = true"))
    $text = $text.TrimEnd() + "`n`n[vars]`nGWH_PREVIEW = `"1`"`n"
    if ($text -match '(?m)^name = "gear-world-hub"\r?$' -or $text -notmatch ('(?m)^name = "{0}"' -f $PreviewName)) { Say 'Λάθος όνομα Worker στη ρύθμιση: ΔΕΝ ανέβασα τίποτα.' 'Red'; Finish 13 }
    $file = Join-Path $folder 'wrangler.preview.toml'
    [System.IO.File]::WriteAllText($file, $text, (New-Object System.Text.UTF8Encoding($false)))
    return $file
}

# sha256 of a live file as the Worker sends it. Cloudflare Web Analytics adds its own beacon script to HTML for some
# visitors (lessons L71): it is taken out before comparing.
function Get-LiveSha([string]$url, [bool]$isHtml) {
    try {
        $wc = New-Object System.Net.WebClient
        $wc.Headers.Add('User-Agent', 'GearWorldQA-bot/1.0 (+read-only check)')
        try { $bytes = $wc.DownloadData($url) } finally { $wc.Dispose() }
    } catch { return 'error' }
    if ($isHtml) {
        $enc = New-Object System.Text.UTF8Encoding($false)
        $text = $enc.GetString($bytes)
        $clean = [regex]::Replace($text, '<script[^>]*static\.cloudflareinsights\.com/beacon\.min\.js[^>]*></script>\r?\n?', '')
        # What the Hub Worker adds to each answer, never in the file (L107, L119): the bar for a visitor outside the UK and
        # the Mitgo verification tag of the home page.
        $clean = [regex]::Replace($clean, '<div class="gwh2-country-bar" role="note"><p class="container" data-gwh2="countryBar">[^<]*</p></div>', '')
        $clean = [regex]::Replace($clean, '<meta name="mitgo-verification" content="[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}">', '')
        $clean = [regex]::Replace($clean, "<meta name='impact-site-verification' value='[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'>", '')
        # L213: the Convertiser tag too (the Worker secret CONVERTISER_VERIFICATION, 40 hex characters).
        $clean = [regex]::Replace($clean, '<meta name="convertiser-verification" content="[0-9a-f]{40}">', '')
        # L175: the language of the PC's country on <html> of the home page (a PC outside the UK).
        $clean = [regex]::Replace($clean, ' data-country-lang="[a-z]{2}-[A-Z]{2}"', '')
        # L286: the Christmas strip the Worker adds at the top of <body> for the visitor's country (9-24 Dec 2026).
        $clean = [regex]::Replace($clean, '<!--GWH-XMAS-->[\s\S]*?<!--/GWH-XMAS-->', '')
        # L361: the blog's menu link and home card, and the <div hidden> around the season card (worker.js GWH-BLOG-HOME).
        $clean = [regex]::Replace($clean, '<!--GWH-BLOG-->[\s\S]*?<!--/GWH-BLOG-->', '')
        if ($clean -ne $text) { $bytes = $enc.GetBytes($clean) }
    }
    return (Get-Sha $bytes)
}

# Deploy; when Cloudflare answers "This Worker does not exist" (code 10007) right after the upload of a NEW Worker,
# wait and deploy once more: a deploy is safe to repeat (lessons L72).
function Invoke-Deploy([string]$folder, [string]$config) {
    $d = Invoke-Wrangler $folder ('deploy --config "{0}"' -f $config)
    if ($d.code -ne 0 -and $d.text -match 'code: 10007') {
        Say 'Το Cloudflare δεν είχε δει ακόμα τον καινούργιο Worker. Ξαναδοκιμάζω σε 15 δευτερόλεπτα...' 'Yellow'
        Start-Sleep -Seconds 15
        $d = Invoke-Wrangler $folder ('deploy --config "{0}"' -f $config)
    }
    return $d
}

# The version of a Worker that is live now (for going back). Read-only. wrangler lists the deployments oldest first:
# the last "Version(s):" block is the live one, and it must be ONE version with 100% of the visitors.
function Get-LiveVersion([string]$folder, [string]$name) {
    $r = Invoke-Wrangler $folder ('deployments list --name {0}' -f $name) -Retry
    if ($r.code -ne 0) { return '' }
    $at = $r.text.LastIndexOf('Version(s):')
    if ($at -lt 0) { return '' }
    $ms = [regex]::Matches($r.text.Substring($at), '\((\d+)%\)\s+([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})')
    if ($ms.Count -ne 1 -or $ms[0].Groups[1].Value -ne '100') { return '' }
    return $ms[0].Groups[2].Value
}

# The secret for the anonymous visitor code: random, never shown, never kept on this PC.
function Set-PhotoSecret([string]$folder, [string]$worker) {
    $rnd = New-Object byte[] 32
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($rnd) } finally { $rng.Dispose() }
    $salt = [Convert]::ToBase64String($rnd).Replace('+', '-').Replace('/', '_').TrimEnd('=')
    $secretFile = Join-Path ([System.IO.Path]::GetTempPath()) ('gw-hubphoto-secret-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.json')
    [System.IO.File]::WriteAllText($secretFile, ('{{"PHOTO_LIMIT_SALT":"{0}"}}' -f $salt), (New-Object System.Text.UTF8Encoding($false)))
    try {
        return (Invoke-Wrangler $folder ('secret bulk "{0}" --name {1}' -f $secretFile, $worker))
    } finally {
        Remove-Item -LiteralPath $secretFile -Force -ErrorAction SilentlyContinue
    }
}

function Test-Tables([string]$folder) {
    $q = Invoke-Wrangler $folder ('d1 execute {0} --remote --json --command "SELECT name FROM sqlite_master WHERE type = ''table'' AND name IN (''photo_search_usage'', ''photo_search_daily'')"' -f $DbName) -Retry
    $rows = Get-JsonArray $q.text
    if ($null -eq $rows -or $rows.Count -eq 0) { return @{ ok = $false; text = $q.text } }
    $names = @($rows[0].results | ForEach-Object { [string]$_.name })
    return @{ ok = $true; ready = (($names -contains 'photo_search_usage') -and ($names -contains 'photo_search_daily')); names = $names }
}

# A small test photo (a drawn box), made with .NET on Windows: proves the whole chain on the test address.
function New-TestJpeg {
    Add-Type -AssemblyName System.Drawing
    $bmp = New-Object System.Drawing.Bitmap 320, 240
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    try {
        $g.Clear([System.Drawing.Color]::White)
        $g.FillRectangle([System.Drawing.Brushes]::DarkBlue, 70, 90, 180, 60)
        $g.FillEllipse([System.Drawing.Brushes]::Orange, 130, 40, 60, 60)
    } finally { $g.Dispose() }
    $ms = New-Object System.IO.MemoryStream
    # The comma keeps the bytes together: without it PowerShell unrolls the array and the body is sent as text (lessons L73).
    try { $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Jpeg); return , $ms.ToArray() } finally { $ms.Dispose(); $bmp.Dispose() }
}

# The test address (preview) or, with -isLive, gearworldhub.com after the deploy: the same checks, with the right
# expectations (the test address must say noindex, the live site must not).
function Test-Preview([string]$base, [bool]$isLive = $false) {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    try {
        $home1 = Invoke-WebRequest -UseBasicParsing -Uri ($base + '/?gwcheck=' + $stamp) -TimeoutSec 30
        $robots = ''
        $perm = ''
        foreach ($k in @($home1.Headers.Keys)) {
            if ($k -ieq 'X-Robots-Tag') { $robots = [string]$home1.Headers[$k] }
            if ($k -ieq 'Permissions-Policy') { $perm = [string]$home1.Headers[$k] }
        }
        $camera = $(if ([string]$home1.Content -match 'gear-world-camera\.js') { 'ναι' } else { 'ΟΧΙ' })
        $onlyHub = $(if ($perm -match 'camera=\(self\)') { 'ναι' } else { 'ΟΧΙ' })
        if ($isLive) {
            Say ('  Αρχική: {0}, κουμπί κάμερας: {1}, κάμερα μόνο για το Hub (Permissions-Policy): {2}, noindex: {3}' -f $home1.StatusCode, $camera, $onlyHub, $(if ($robots -match 'noindex') { 'ΝΑΙ - λάθος για το live, στείλε την αναφορά στο Claude' } else { 'όχι (σωστό για το live)' }))
        } else {
            Say ('  Αρχική: {0}, κουμπί κάμερας: {1}, κάμερα μόνο για το Hub (Permissions-Policy): {2}, noindex: {3}' -f $home1.StatusCode, $camera, $onlyHub, $(if ($robots -match 'noindex') { 'ναι' } else { 'ΟΧΙ' }))
        }
        $h = Invoke-WebRequest -UseBasicParsing -Uri ($base + '/api/health') -TimeoutSec 30
        Say ('  /api/health: {0}' -f $h.StatusCode)
        $s = (Invoke-WebRequest -UseBasicParsing -Uri ($base + '/api/search?q=drill') -TimeoutSec 60).Content | ConvertFrom-Json
        Say ('  Αναζήτηση "drill": {0} αποτελέσματα, partial {1}' -f $s.count, $s.partial)
    } catch {
        Say ('  Η δοκιμαστική διεύθυνση δεν απάντησε ακόμα ({0}). Συνήθως θέλει 1-2 λεπτά.' -f $_.Exception.Message) 'Yellow'
        return
    }
    try {
        [byte[]]$jpeg = New-TestJpeg
        $r = Invoke-WebRequest -UseBasicParsing -Uri ($base + '/api/photo-search') -Method Post -ContentType 'image/jpeg' -Body $jpeg -TimeoutSec 60
        $p = $r.Content | ConvertFrom-Json
        Say ('  Δοκιμή φωτογραφίας ({0} bytes, σχήμα, όχι προϊόν): απάντηση {1}, βρήκε προϊόν: {2}, λέξεις: {3}' -f $jpeg.Length, $r.StatusCode, $p.found, (@($p.keywords) -join ' '))
    } catch {
        $msg = $_.Exception.Message
        $resp = $_.Exception.Response
        if ($resp) {
            try { $sr = New-Object System.IO.StreamReader($resp.GetResponseStream()); $msg = $msg + ' ' + $sr.ReadToEnd() } catch { }
        }
        Say ('  Δοκιμή φωτογραφίας: {0}' -f $msg) 'Yellow'
    }
}

# ---------------- start ----------------
Say ('GWH PHOTO SEARCH - step: {0} - {1} - {2}' -f $Step, $(if ($Apply) { 'APPLY (με έγκριση)' } else { 'ΜΟΝΟ ΕΛΕΓΧΟΣ (δεν αλλάζει τίποτα)' }), (Get-Date -Format 'yyyy-MM-dd HH:mm')) 'Cyan'
Say ('Code version: {0}' -f (Split-Path -Leaf $repo))
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Say 'Δεν βρέθηκε το Node.js. Στείλε στο Claude αυτό το μήνυμα.' 'Red'; Finish 3 }

# 1. The hub folder on this PC: still the version that runs live (live-baseline.txt)?
$baseline = @()
$liveLabel = 'live-baseline.txt'
if (-not $BaselineFile) { $BaselineFile = Join-Path (Join-Path (Join-Path $repo 'sites') 'gwh') 'live-baseline.txt' }
foreach ($line in [System.IO.File]::ReadAllLines($BaselineFile)) {
    if ($line -match '^\s*#\s*version:\s*(.+)$') { $liveLabel = $Matches[1].Trim(); continue }
    if ($line -match '^\s*#' -or -not $line.Trim()) { continue }
    $p = $line -split ' \| '
    if ($p.Count -ge 4) { $baseline += @{ path = $p[0]; bytes = [long]$p[1]; sha = $p[2]; kind = $p[3] } }
}
$cfgPc = Join-Path $HubDir 'wrangler.toml'
if (-not (Test-Path -LiteralPath $cfgPc)) { Say ('Δεν βρήκα το Hub στον υπολογιστή ({0}). Στείλε στο Claude αυτό το μήνυμα.' -f $HubDir) 'Red'; Finish 2 }
if ([System.IO.File]::ReadAllText($cfgPc) -notmatch ('(?m)^\s*name\s*=\s*"{0}"' -f $HubWorker)) { Say 'Το wrangler.toml του Hub δεν είναι αυτό που περίμενα: σταμάτησα.' 'Red'; Finish 2 }
$changed = @()
foreach ($b in $baseline) {
    $f = Join-Path $HubDir ($b.path.Replace('/', [System.IO.Path]::DirectorySeparatorChar))
    if (-not (Test-Path -LiteralPath $f -PathType Leaf)) { $changed += ($b.path + ' (λείπει)'); continue }
    if ((Get-Sha ([System.IO.File]::ReadAllBytes($f))) -ne $b.sha) { $changed += $b.path }
}
$extra = @()
$pub = Join-Path $HubDir 'public'
if (Test-Path -LiteralPath $pub) {
    $known = @{}
    foreach ($b in $baseline) { $known[$b.path.ToLowerInvariant()] = $true }
    foreach ($f in @(Get-ChildItem -LiteralPath $pub -Recurse -File)) {
        $rel = ('public/' + $f.FullName.Substring($pub.Length).TrimStart('\', '/').Replace('\', '/'))
        if (-not $known.ContainsKey($rel.ToLowerInvariant())) { $extra += $rel }
    }
}
if ($changed.Count -eq 0 -and $extra.Count -eq 0) {
    Say ('Φάκελος του Hub στον υπολογιστή: ίδιος με αυτόν που έτρεχε live ({0}, {1} αρχεία): OK' -f $liveLabel, $baseline.Count) 'Green'
} else {
    Say ('Φάκελος του Hub στον υπολογιστή: ΑΛΛΑΞΕ μετά την έκδοση {0} (το preview δεν επηρεάζεται, αλλά το Claude πρέπει να το δει πριν από το live):' -f $liveLabel) 'Yellow'
    foreach ($c in $changed) { Say ('  - άλλαξε: ' + $c) }
    foreach ($x in $extra) { Say ('  - νέο αρχείο: ' + $x) }
}

# 2. Cloudflare login and the hub D1 (read-only)
if (-not (Test-Path -LiteralPath $WorkDir)) { New-Item -ItemType Directory -Path $WorkDir -Force | Out-Null }
$deploy = Prepare-Deploy
$gwh = Join-Path (Join-Path $deploy 'sites') 'gwh'
$who = Invoke-Wrangler $gwh 'whoami' -Retry
if ($who.text -notmatch '(?i)associated with the email|you are logged in') {
    if ($who.text -match '(?i)not authenticated|wrangler login') { Say 'Το wrangler δεν είναι συνδεδεμένο στο Cloudflare. Στείλε στο Claude αυτό το μήνυμα.' 'Red' }
    else { Say 'Δεν μπόρεσα να ελέγξω τη σύνδεση με το Cloudflare. Στείλε στο Claude αυτό το μήνυμα.' 'Red' }
    foreach ($line in @($who.text -split "`n" | Select-Object -Last 15)) { Say ('  ' + $line) }
    Finish 4
}
Say 'Cloudflare login: OK'
$dl = Invoke-Wrangler $gwh 'd1 list --json' -Retry
$list = Get-JsonArray $dl.text
$dbId = ''
if ($list) { foreach ($d in $list) { if ($d.name -eq $DbName) { $dbId = [string]$d.uuid } } }
if (-not $dbId) { Say ('Δεν βρήκα τη D1 "{0}". Δεν αλλάζω τίποτα. Έξοδος:' -f $DbName) 'Red'; Say $dl.text; Finish 5 }
Say ('D1 "{0}": υπάρχει' -f $DbName)
$tables = Test-Tables $gwh
if (-not $tables.ok) { Say 'Δεν μπόρεσα να διαβάσω τους πίνακες της D1. Έξοδος:' 'Red'; Say $tables.text; Finish 5 }
Say ('Πίνακες αναζήτησης με φωτογραφία: {0}' -f $(if ($tables.ready) { 'υπάρχουν' } else { 'δεν υπάρχουν ακόμα' }))

if ($Step -eq 'check') {
    Say ''
    Say 'Μόνο έλεγχος: δεν άλλαξε τίποτα.' 'Green'
    Finish 0
}

# ---------------- live ----------------
if ($Step -eq 'live') {
    # The new files of this version (from the repo) and their sha256.
    $gwhRepo = Join-Path (Join-Path $repo 'sites') 'gwh'
    $newFiles = @()
    foreach ($n in @('worker.js', 'photo-search.js')) { $newFiles += $n }
    $pubRepo = Join-Path $gwhRepo 'public'
    foreach ($f in @(Get-ChildItem -LiteralPath $pubRepo -Recurse -File)) {
        $newFiles += ('public/' + $f.FullName.Substring($pubRepo.Length).TrimStart('\', '/').Replace('\', '/'))
    }
    $newSha = @{}
    foreach ($rel in $newFiles) { $newSha[$rel] = Get-Sha ([System.IO.File]::ReadAllBytes((Join-Path $gwhRepo ($rel.Replace('/', [System.IO.Path]::DirectorySeparatorChar))))) }
    $oldCopies = @($baseline | Where-Object { $_.kind -eq 'old-copy' })

    # Where is the hub folder on this PC: still the version that runs live (baseline), or already this version?
    $pcIsBaseline = ($changed.Count -eq 0 -and $extra.Count -eq 0)
    $pcIsNew = $true
    foreach ($rel in $newFiles) {
        $f = Join-Path $HubDir ($rel.Replace('/', [System.IO.Path]::DirectorySeparatorChar))
        if (-not (Test-Path -LiteralPath $f -PathType Leaf) -or (Get-Sha ([System.IO.File]::ReadAllBytes($f))) -ne $newSha[$rel]) { $pcIsNew = $false; break }
    }
    foreach ($o in $oldCopies) { if (Test-Path -LiteralPath (Join-Path $HubDir ($o.path.Replace('/', [System.IO.Path]::DirectorySeparatorChar)))) { $pcIsNew = $false } }
    if (-not $pcIsBaseline -and -not $pcIsNew) {
        Say ('Ο φάκελος του Hub στον υπολογιστή δεν είναι ούτε η έκδοση {0} ούτε αυτή η έκδοση: κάποιος τον άλλαξε. ΔΕΝ αλλάζω τίποτα. Στείλε αυτή την αναφορά στο Claude.' -f $liveLabel) 'Red'
        Finish 7
    }
    if (-not $tables.ready) { Say ('Οι 2 πίνακες της D1 λείπουν: πρώτα το preview (φράση {0}). ΔΕΝ αλλάζω τίποτα.' -f $PhraseD1) 'Red'; Finish 8 }

    # The live site: still the version of the baseline, or already this version? (the text files, read like a browser)
    $liveState = 'unknown'
    if (-not $NoHttpCheck) {
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        $isBase = $true
        $isNew = $true
        $diff = @()
        $unread = @()
        foreach ($b in @($baseline | Where-Object { $_.kind -eq 'file' -and $_.path -match '^public/.*\.(html|js|css)$' })) {
            $rel = $b.path.Substring(7)
            $urlPath = '/' + $rel
            if ($rel -eq 'index.html') { $urlPath = '/' } elseif ($rel -match '/index\.html$') { $urlPath = '/' + $rel.Substring(0, $rel.Length - 10) }
            $sha = Get-LiveSha ($LiveUrl + $urlPath + '?gwcheck=' + $stamp) ($rel -match '\.html$')
            if ($sha -eq 'error') { $unread += $b.path; continue }
            if ($sha -ne $b.sha) { $isBase = $false }
            if (-not $newSha.ContainsKey($b.path) -or $sha -ne $newSha[$b.path]) { $isNew = $false }
            if ($sha -ne $b.sha -and (-not $newSha.ContainsKey($b.path) -or $sha -ne $newSha[$b.path])) { $diff += $b.path }
        }
        if ($unread.Count -gt 0) {
            Say 'Δεν μπόρεσα να διαβάσω κάποιες σελίδες του live gearworldhub.com (δίκτυο;). ΔΕΝ αλλάζω τίποτα. Ξανατρέξε την εντολή σε λίγο:' 'Red'
            foreach ($x in $unread) { Say ('  - ' + $x) }
            Finish 6
        }
        if ($isBase) { $liveState = 'baseline' } elseif ($isNew) { $liveState = 'new' } else { $liveState = 'mixed' }
        if ($liveState -eq 'mixed') {
            Say ('Το live gearworldhub.com δεν είναι ούτε η έκδοση {0} ούτε αυτή η έκδοση: κάποιος το άλλαξε. ΔΕΝ αλλάζω τίποτα. Αρχεία:' -f $liveLabel) 'Red'
            foreach ($x in $diff) { Say ('  - ' + $x) }
            Finish 7
        }
        Say ('Live gearworldhub.com: {0}' -f $(if ($liveState -eq 'baseline') { $liveLabel } else { 'ήδη αυτή η έκδοση' }))
    }
    if ($pcIsNew -and $liveState -eq 'new') {
        Say ''
        Say 'Η αναζήτηση με φωτογραφία είναι ήδη live και ο φάκελος του υπολογιστή είναι ίδιος. Τίποτα να κάνω.' 'Green'
        Finish 0
    }

    $liveVersion = Get-LiveVersion $gwh $HubWorker
    if (-not $liveVersion) {
        Say ('Δεν βρήκα τη ζωντανή έκδοση του Worker "{0}" (χρειάζεται για επαναφορά): για ασφάλεια ΔΕΝ αλλάζω τίποτα. Στείλε αυτή την αναφορά στο Claude.' -f $HubWorker) 'Red'
        Finish 11
    }
    Say ('Ζωντανή έκδοση του Worker "{0}": βρέθηκε (για επαναφορά)' -f $HubWorker)
    Say ''
    Say ('Τι θα γίνει (φράση {0}):' -f $PhraseLive)
    Say '  1. Αντίγραφο ασφαλείας: zip του φακέλου του Hub (worker.js, wrangler.toml, public) και ο αριθμός της ζωντανής έκδοσης.'
    $sl = Invoke-Wrangler $gwh ('secret list --name {0} --format pretty' -f $HubWorker) -Retry
    $hasSalt = ($sl.code -eq 0 -and $sl.text -match 'Secret Name:\s*PHOTO_LIMIT_SALT')
    $baseSha = @{}
    foreach ($b in $baseline) { $baseSha[$b.path] = $b.sha }
    $differs = @($newFiles | Where-Object { -not $baseSha.ContainsKey($_) -or $baseSha[$_] -ne $newSha[$_] })
    Say $(if ($hasSalt) { '  2. Μυστικό για τον ανώνυμο κωδικό: υπάρχει ήδη στον live Worker, μένει ίδιο.' } else { '  2. Μυστικό για τον ανώνυμο κωδικό στον live Worker (τυχαίο, δεν φαίνεται πουθενά).' })
    Say ('  3. Τα {0} αρχεία αυτής της έκδοσης μπαίνουν στον φάκελο του Hub. Αλλάζουν ή είναι νέα: {1}' -f $newFiles.Count, $(if ($differs.Count) { $differs -join ', ' } else { 'κανένα' }))
    if ($oldCopies.Count) { Say ('     Τα {0} παλιά αντίγραφα (index-before-*, app-before-kgw-live.js) πάνε στον φάκελο αντιγράφων: φεύγουν από το live (L04), δεν σβήνονται.' -f $oldCopies.Count) }
    Say $(if ($oldCopies.Count) { '  4. Deploy του gearworldhub.com από τον φάκελο του Hub και έλεγχος: αρχική, /api/health, μία φωτογραφία, τα παλιά αντίγραφα 404.' } else { '  4. Deploy του gearworldhub.com από τον φάκελο του Hub και έλεγχος: αρχική, /api/health, αναζήτηση, μία φωτογραφία.' })
    Say '  Η D1, τα 9 sites και οι άλλοι Workers (και ο gwh-sitemap) ΔΕΝ αλλάζουν.'
    if (-not $Apply) { Say ''; Say 'Δοκιμή μόνο (χωρίς -Apply): δεν άλλαξε τίποτα.' 'Green'; Finish 0 }
    if (-not (Confirm-Approval $PhraseLive)) { Say 'Δεν δόθηκε έγκριση: σταμάτησα χωρίς αλλαγές.' 'Yellow'; Finish 1 }

    # 1. Backup first
    $bdir = Join-Path $WorkDir 'backups'
    if (-not (Test-Path -LiteralPath $bdir)) { New-Item -ItemType Directory -Path $bdir -Force | Out-Null }
    $tmpCopy = Join-Path ([System.IO.Path]::GetTempPath()) ('gwh-before-photo-' + $stamp)
    New-Item -ItemType Directory -Path $tmpCopy -Force | Out-Null
    foreach ($n in @('worker.js', 'wrangler.toml', 'photo-search.js')) {
        $src = Join-Path $HubDir $n
        if (Test-Path -LiteralPath $src) { Copy-Item -LiteralPath $src -Destination $tmpCopy -Force }
    }
    Copy-Item -LiteralPath (Join-Path $HubDir 'public') -Destination $tmpCopy -Recurse -Force
    $zip = Join-Path $bdir ('gwh-before-photo-live-' + $stamp + '.zip')
    Compress-Archive -Path (Join-Path $tmpCopy '*') -DestinationPath $zip -Force
    Remove-Item -LiteralPath $tmpCopy -Recurse -Force
    if (-not (Test-Path -LiteralPath $zip)) { Say 'Το αντίγραφο ασφαλείας δεν γράφτηκε: ΔΕΝ άλλαξα τίποτα.' 'Red'; Finish 11 }
    $note = @(
        ('Gear World Hub before this version went live ({0}), {1}' -f (Split-Path -Leaf $repo), (Get-Date -Format 'yyyy-MM-dd HH:mm')),
        ('Live version before: {0}' -f $liveVersion),
        ('Hub folder before (worker.js, wrangler.toml, public): {0}' -f $zip),
        'To go back (only with approval), in PowerShell:',
        ('  npx wrangler rollback {0} --name {1}' -f $liveVersion, $HubWorker),
        ('  then put the files of the zip back into {0}' -f $HubDir),
        'Or in the Cloudflare dashboard: Workers > gear-world-hub > Deployments > the version above > Rollback.'
    ) -join "`r`n"
    $noteFile = Join-Path $bdir ('gwh-before-photo-live-' + $stamp + '.txt')
    [System.IO.File]::WriteAllText($noteFile, $note, (New-Object System.Text.UTF8Encoding($false)))
    Say ('Αντίγραφο ασφαλείας και οδηγίες επαναφοράς: {0}' -f $noteFile) 'Green'

    # 2. The secret first: the old code does not use it, the new code needs it from its first request.
    #    When it is already there it stays (a new one would only start the fair-use counts again).
    if ($hasSalt) {
        Say 'Μυστικό του live Worker: υπάρχει ήδη, έμεινε ίδιο' 'Green'
    } else {
        $s = Set-PhotoSecret $gwh $HubWorker
        if ($s.code -ne 0) { Say 'Το μυστικό δεν μπήκε στον live Worker: ΔΕΝ ανέβασα τον νέο κώδικα. Έξοδος:' 'Red'; Say $s.text; Finish 10 }
        Say 'Μυστικό του live Worker: OK' 'Green'
    }

    # 3. The new files into the hub folder; the old copies to the backup folder (moved, never deleted)
    $moved = Join-Path $bdir ('gwh-old-copies-' + $stamp)
    foreach ($o in $oldCopies) {
        $src = Join-Path $HubDir ($o.path.Replace('/', [System.IO.Path]::DirectorySeparatorChar))
        if (Test-Path -LiteralPath $src) {
            $dst = Join-Path $moved ($o.path.Replace('/', [System.IO.Path]::DirectorySeparatorChar))
            New-Item -ItemType Directory -Path (Split-Path -Parent $dst) -Force | Out-Null
            Move-Item -LiteralPath $src -Destination $dst -Force
        }
    }
    foreach ($rel in $newFiles) {
        $src = Join-Path $gwhRepo ($rel.Replace('/', [System.IO.Path]::DirectorySeparatorChar))
        $dst = Join-Path $HubDir ($rel.Replace('/', [System.IO.Path]::DirectorySeparatorChar))
        New-Item -ItemType Directory -Path (Split-Path -Parent $dst) -Force | Out-Null
        Copy-Item -LiteralPath $src -Destination $dst -Force
    }
    if ($oldCopies.Count) { Say ('Νέα αρχεία στον φάκελο του Hub: {0} · παλιά αντίγραφα στο {1}' -f $newFiles.Count, $moved) 'Green' }
    else { Say ('Νέα αρχεία στον φάκελο του Hub: {0}' -f $newFiles.Count) 'Green' }

    # 4. Deploy the live Hub from its folder, with the wrangler version of this repo version
    $d = Invoke-Deploy $gwh (Join-Path $HubDir 'wrangler.toml')
    if ($d.code -ne 0) {
        Say 'Το ανέβασμα απέτυχε: το live Hub έμεινε όπως ήταν (με το μυστικό, που ο παλιός κώδικας δεν χρησιμοποιεί). Έξοδος:' 'Red'
        Say $d.text
        Say ('Ο φάκελος του Hub έχει ήδη τα νέα αρχεία. Για να γυρίσει όπως ήταν: τα αρχεία του {0}.' -f $zip)
        Finish 9
    }
    Say 'Το gearworldhub.com ανέβηκε με την αναζήτηση φωτογραφίας.' 'Green'
    if (-not $NoHttpCheck) {
        Start-Sleep -Seconds 8
        try {
            $wc = New-Object System.Net.WebClient
            $wc.Headers.Add('User-Agent', 'GearWorldQA-bot/1.0 (+read-only check)')
            $page = (New-Object System.Text.UTF8Encoding($false)).GetString($wc.DownloadData($LiveUrl + '/?gwcheck=' + $stamp))
            $wc.Dispose()
            Say ('  Αρχική με κουμπί κάμερας: {0}' -f $(if ($page -match 'gear-world-camera\.js') { 'ναι' } else { 'ΟΧΙ ακόμα (cache, ξαναδές σε 1 λεπτό)' }))
            $old = $oldCopies | Select-Object -First 1
            if ($old) {
                $req = [System.Net.HttpWebRequest]::Create($LiveUrl + '/' + $old.path.Substring(7))
                $req.AllowAutoRedirect = $true
                $req.UserAgent = 'GearWorldQA-bot/1.0 (+read-only check)'
                try { $resp = $req.GetResponse(); $code = [int]$resp.StatusCode; $resp.Close() } catch [System.Net.WebException] { $code = $(if ($_.Exception.Response) { [int]$_.Exception.Response.StatusCode } else { 0 }) }
                Say ('  Παλιό αντίγραφο {0}: {1}' -f $old.path.Substring(7), $(if ($code -eq 404) { '404 (έφυγε): OK' } else { [string]$code }))
            }
        } catch {
            Say ('  Ο έλεγχος της αρχικής δεν ολοκληρώθηκε: {0}' -f $_.Exception.Message) 'Yellow'
        }
        Test-Preview $LiveUrl $true
    }
    Say ''
    Say 'ΕΤΟΙΜΟ: η αναζήτηση με φωτογραφία είναι live στο https://gearworldhub.com. Αν κάτι δεν σου αρέσει: οδηγίες επαναφοράς πιο πάνω.' 'Green'
    Finish 0
}

# ---------------- preview ----------------
Say ''
Say 'Τι θα γίνει (το live gearworldhub.com ΔΕΝ αλλάζει):'
if (-not $tables.ready) {
    Say ('  1. [{0}] Σημείο επαναφοράς της D1 και μετά 2 ΝΕΟΙ πίνακες (photo_search_usage, photo_search_daily). Κανένας υπάρχων πίνακας δεν αλλάζει.' -f $PhraseD1)
} else {
    Say '  1. Η D1 έχει ήδη τους 2 πίνακες: δεν αλλάζει.'
}
Say ('  2. [{0}] Νέος Worker "{1}" σε δοκιμαστική διεύθυνση *.workers.dev, με τον κώδικα αυτής της έκδοσης:' -f $PhrasePreview, $PreviewName)
Say '     noindex, χωρίς Google Analytics, η εγγραφή email κλειστή, ίδια D1 και Workers AI, δικό του μυστικό για τον ανώνυμο κωδικό.'
Say ('  Επαναφορά (μόνο με έγκριση): npx wrangler delete --name {0}' -f $PreviewName)
if (-not $Apply) { Say ''; Say 'Δοκιμή μόνο (χωρίς -Apply): δεν άλλαξε τίποτα.' 'Green'; Finish 0 }

$bdir = Join-Path $WorkDir 'backups'
if (-not (Test-Path -LiteralPath $bdir)) { New-Item -ItemType Directory -Path $bdir -Force | Out-Null }

if (-not $tables.ready) {
    if (-not (Confirm-Approval $PhraseD1)) { Say 'Δεν δόθηκε η έγκριση για τη D1: σταμάτησα χωρίς αλλαγές.' 'Yellow'; Finish 1 }
    $tt = Invoke-Wrangler $gwh ('d1 time-travel info {0}' -f $DbName) -Retry
    $bm = [regex]::Match($tt.text, '[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{32}')
    if ($tt.code -ne 0 -or -not $bm.Success) { Say 'Δεν πήρα σημείο επαναφοράς της D1: ΔΕΝ άλλαξα τίποτα.' 'Red'; Say $tt.text; Finish 11 }
    $note = @(
        ('Gear World Hub - photo search tables, {0}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm')),
        'To remove only the 2 new tables (only with approval):',
        ('  npx wrangler d1 execute {0} --remote --command "DROP TABLE IF EXISTS photo_search_usage; DROP TABLE IF EXISTS photo_search_daily"' -f $DbName),
        'Full D1 restore point (Time Travel):',
        ('  npx wrangler d1 time-travel restore {0} --bookmark={1}' -f $DbName, $bm.Value)
    ) -join "`r`n"
    $noteFile = Join-Path $bdir ('hub-photo-d1-' + $stamp + '.txt')
    [System.IO.File]::WriteAllText($noteFile, $note, (New-Object System.Text.UTF8Encoding($false)))
    Say ('Σημείο επαναφοράς της D1 και οδηγίες: {0}' -f $noteFile) 'Green'
    $sql = Join-Path (Join-Path $gwh 'migrations') '0001_photo_search_limits.sql'
    $x = Invoke-Wrangler $gwh ('d1 execute {0} --remote --file "{1}"' -f $DbName, $sql) -Retry
    if ($x.code -ne 0) { Say 'Οι πίνακες δεν μπήκαν. Η D1 έμεινε όπως ήταν. Έξοδος:' 'Red'; Say $x.text; Finish 12 }
    $again = Test-Tables $gwh
    if (-not ($again.ok -and $again.ready)) { Say 'Οι πίνακες δεν φαίνονται μετά την αλλαγή. Στείλε στο Claude αυτό το μήνυμα.' 'Red'; Finish 12 }
    Say 'D1: οι 2 νέοι πίνακες μπήκαν: OK' 'Green'
}

if (-not (Confirm-Approval $PhrasePreview)) { Say 'Δεν δόθηκε η έγκριση για το preview: σταμάτησα (δεν ανέβηκε τίποτα).' 'Yellow'; Finish 1 }
$cfg = Write-PreviewConfig $gwh $dbId
$d = Invoke-Deploy $gwh $cfg
if ($d.code -ne 0) { Say 'Το ανέβασμα απέτυχε. Το live Hub δεν άλλαξε. Έξοδος:' 'Red'; Say $d.text; Finish 9 }
$um = [regex]::Match($d.text, 'https://[A-Za-z0-9\.\-]+\.workers\.dev')
$url = $(if ($um.Success) { $um.Value } else { '' })

$s = Set-PhotoSecret $gwh $PreviewName
if ($s.code -ne 0) { Say 'Το μυστικό του preview δεν μπήκε: η αναζήτηση με φωτογραφία εκεί θα απαντά "not ready". Έξοδος:' 'Red'; Say $s.text; Finish 10 }
Say ('Ανέβηκε. Δοκιμαστική διεύθυνση: {0}' -f $(if ($url) { $url } else { '(δεν τη βρήκα στην έξοδο)' })) 'Green'
if ($url -and -not $NoHttpCheck) { Start-Sleep -Seconds 8; Test-Preview $url }
Say ''
Say 'ΕΤΟΙΜΟ: άνοιξε τη δοκιμαστική διεύθυνση στο κινητό σου και δοκίμασε το κουμπί της κάμερας. Το live Hub δεν άλλαξε.' 'Green'
Finish 0
