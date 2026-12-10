<#
.SYNOPSIS
  Construction Gear World on the shared Gear World engine (the same code as TGW) - one step at a time, each with a typed approval.

.DESCRIPTION
  The site keeps its database exactly as it is: no table, product or click is changed by these steps.
  The Hub import router keeps writing to the same database the same way.

  -Step check    READ-ONLY. Cloudflare login, the CGW database (product counts per category and retailer),
                 the current live version of the CGW Worker. Changes nothing.
  -Step preview  CHANGES CLOUDFLARE (a NEW test Worker only). Publishes the new CGW as a separate Worker
                 "construction-gear-uk-preview" on a *.workers.dev test address, reading the same database.
                 constructiongearworld.com does NOT change. Test clicks are not recorded. Hidden from Google.
                 Approval phrase: ΕΓΚΡΙΝΩ CGW PREVIEW
  -Step switch   CHANGES THE LIVE SITE. Backs up the old site code first (zip from the old site folder and the
                 Cloudflare version number), then publishes the new CGW into the existing Worker
                 "construction-gear-uk" on constructiongearworld.com. Same database, same product addresses.
                 Approval phrase: ΕΓΚΡΙΝΩ CGW SWITCH
  -Step update   CHANGES THE LIVE SITE. Publishes a newer version of the new CGW (after the switch).
                 Approval phrase: ΕΓΚΡΙΝΩ CGW UPDATE
  -Step remove-preview  CHANGES CLOUDFLARE (the test Worker only). Deletes the test Worker
                 "construction-gear-uk-preview". Only that name can ever be deleted: constructiongearworld.com, the live Worker
                 and the database stay as they are. Approval phrase: ΕΓΚΡΙΝΩ CGW REMOVE PREVIEW

  Without -Apply, every step only shows what it WOULD do. With -Apply, it still asks for the approval phrase.
  It never touches the other Gear World sites, the Hub or any database.

  Files on this PC: <home>\construction-gear-world-engine\ (wrangler configs with the database ID, deploy\, backups\)
  The old site folder (found in <home> by its wrangler config naming construction-gear-uk) is only read (for the backup zip),
  never changed.
  Report: <home>\gear-world-reports\CGW_ENGINE_<step>_<time>.txt (also copied to the clipboard)
#>
param(
    [ValidateSet('check', 'preview', 'switch', 'update', 'remove-preview')]
    [string]$Step = 'check',
    [switch]$Apply,
    [string]$Approve = '',
    [string]$WorkDir = '',
    [string]$OldSiteDir = '',
    [string]$OutDir = '',
    [switch]$SkipInstall,
    [switch]$NoClipboard,
    [switch]$NoHttpCheck
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
# Lessons L156: the live-version guard (refuses a version that lacks the live one) and the version every deploy writes.
. (Join-Path (Join-Path (Join-Path $repo 'tools') 'lib') 'live-guard.ps1')
$GwVersionVar = Get-GwVersionVar $repo
$DbName = 'construction-gear-customers'
$WorkerName = 'construction-gear-uk'
$PreviewName = 'construction-gear-uk-preview'
$Domain = 'constructiongearworld.com'
$Phrases = @{ preview = 'ΕΓΚΡΙΝΩ CGW PREVIEW'; switch = 'ΕΓΚΡΙΝΩ CGW SWITCH'; update = 'ΕΓΚΡΙΝΩ CGW UPDATE'; 'remove-preview' = 'ΕΓΚΡΙΝΩ CGW REMOVE PREVIEW' }
if (-not $WorkDir) { $WorkDir = Join-Path $HOME 'construction-gear-world-engine' }
if (-not $OldSiteDir) {
    # The old site's folder: the one in <home> whose wrangler config names the live Worker (the owner never has to look for it).
    $OldSiteDir = Join-Path $HOME 'construction-gear-uk'
    foreach ($d in @(Get-ChildItem -LiteralPath $HOME -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -notmatch 'engine$' })) {
        $found = $false
        foreach ($cfgName in @('wrangler.toml', 'wrangler.jsonc', 'wrangler.json')) {
            $cfgPath = Join-Path $d.FullName $cfgName
            if ((Test-Path -LiteralPath $cfgPath) -and (Test-Path -LiteralPath (Join-Path $d.FullName 'worker.js'))) {
                $cfgText = [System.IO.File]::ReadAllText($cfgPath)
                if ($cfgText -match '(?m)^\s*"?name"?\s*[=:]\s*"construction-gear-uk"') { $found = $true }
            }
        }
        if ($found) { $OldSiteDir = $d.FullName; break }
    }
}
if (-not $OutDir) { $OutDir = Join-Path $HOME 'gear-world-reports' }
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$DashLink = 'https://dash.cloudflare.com/?to=/:account/workers/services/view/construction-gear-uk/production/deployments'

$L = New-Object System.Collections.Generic.List[string]
function Say([string]$text, [string]$color = '') {
    $L.Add($text)
    if ($color) { Write-Host $text -ForegroundColor $color } else { Write-Host $text }
}

function Finish([int]$code) {
    if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
    $file = Join-Path $OutDir ('CGW_ENGINE_{0}_{1}.txt' -f $Step.ToUpper(), $stamp)
    # Two runs in the same second must not overwrite each other's report.
    $n = 2
    while (Test-Path -LiteralPath $file) { $file = Join-Path $OutDir ('CGW_ENGINE_{0}_{1}_{2}.txt' -f $Step.ToUpper(), $stamp, $n); $n++ }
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

function Mask-Id([string]$id) { if ($id.Length -ge 8) { return $id.Substring(0, 4) + '...' + $id.Substring($id.Length - 4) } else { return $id } }

function Find-Database([string]$folder) {
    $r = Invoke-Wrangler $folder 'd1 list --json' -Retry
    $list = Get-JsonArray $r.text
    if ($null -eq $list) { return @{ ok = $false; text = $r.text } }
    foreach ($db in $list) {
        if ($db.name -eq $DbName) { return @{ ok = $true; found = $true; id = [string]$db.uuid } }
    }
    return @{ ok = $true; found = $false; id = '' }
}

# Read-only SELECT on the live CGW database. Only SELECT is ever sent.
function Read-Db([string]$folder, [string]$sql) {
    if ($sql -notmatch '^\s*SELECT\s' -or $sql -match ';|\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|REPLACE|ATTACH|PRAGMA)\b') { throw 'Only one SELECT is allowed' }
    $r = Invoke-Wrangler $folder ('d1 execute {0} --remote --json --command "{1}"' -f $DbName, $sql) -NonInteractive -Retry
    $rows = Get-JsonArray $r.text
    if ($null -eq $rows -or $rows.Count -eq 0) { return $null }
    return @($rows[0].results)
}

# The affiliate network of each product link (read-only report): Awin, or the network it goes through, with the link
# shapes of src/lib/network-subids.js networkOfLink() and its CJ click domains (CJ_CLICK_HOSTS). Chat 4, 10 Dec 2026:
# every shop without Awin links has a Linkwise, CJ, Daisycon, Rakuten, Adtraction or bol.com link, so the report says
# which, never "no commission". No % and no < or > here: Invoke-Wrangler refuses them (so instr(), never LIKE).
$NetworkShapes = @(
    @('awin', 'Awin', 'substr(affiliate_url, 1, 22) = ''https://www.awin1.com/'''),
    @('linkwise', 'Linkwise', 'instr(affiliate_url, ''://go.linkwi.se/'')'),
    @('cj', 'CJ', '(instr(affiliate_url, ''anrdoezrs.net/'') OR instr(affiliate_url, ''dpbolvw.net/'') OR instr(affiliate_url, ''jdoqocy.com/'') OR instr(affiliate_url, ''kqzyfj.com/'') OR instr(affiliate_url, ''tkqlhce.com/'') OR instr(affiliate_url, ''emjcd.com/'') OR instr(affiliate_url, ''qksrv.net/'') OR instr(affiliate_url, ''ftjcfx.com/'') OR instr(affiliate_url, ''lduhtrp.net/'') OR instr(affiliate_url, ''awltovhc.com/'') OR instr(affiliate_url, ''tqlkg.com/'') OR instr(affiliate_url, ''apmebf.com/'') OR instr(affiliate_url, ''afcyhf.com/'') OR instr(affiliate_url, ''lqdhgjs.com/'') OR instr(affiliate_url, ''yceml.net/'') OR instr(affiliate_url, ''mjbpab.com/''))'),
    @('daisycon', 'Daisycon', '(instr(affiliate_url, ''/c/?'') AND instr(affiliate_url, ''si='') AND instr(affiliate_url, ''wi=''))'),
    @('rakuten', 'Rakuten', 'instr(affiliate_url, ''linksynergy.com/'')'),
    @('adtraction', 'Adtraction', '(instr(affiliate_url, ''/t/t?'') AND instr(affiliate_url, ''as=''))'),
    @('bol', 'bol.com', 'instr(affiliate_url, ''bol.com/click/click'')')
)

# One row per retailer: n products, and how many of them go through each network (each link counted once, in the order
# above; anything else is "άλλο δίκτυο").
function Get-NetworkSql {
    $when = @()
    $sums = @()
    foreach ($s in $NetworkShapes) {
        $when += ('WHEN {0} THEN ''{1}''' -f $s[2], $s[0])
        $sums += ('SUM(net = ''{0}'') AS {0}' -f $s[0])
    }
    return ('SELECT retailer, COUNT(*) AS n, ' + ($sums -join ', ') + ' FROM (SELECT retailer, CASE ' + ($when -join ' ') +
        ' ELSE ''other'' END AS net FROM products WHERE is_active = 1) GROUP BY retailer ORDER BY n DESC')
}

# "ήδη Awin", or the network(s) of the links: "Linkwise", "CJ", "Awin 10, CJ 5", "άλλο δίκτυο".
function Get-NetworkLabel($row) {
    $n = [int]$row.n
    if ([int]$row.awin -eq $n) { return 'ήδη Awin' }
    $parts = @()
    $known = 0
    foreach ($s in $NetworkShapes) {
        $c = [int]$row.($s[0])
        if ($c -gt 0) { $parts += ,@($s[1], $c); $known += $c }
    }
    if ($known -lt $n) { $parts += ,@('άλλο δίκτυο', ($n - $known)) }
    if ($parts.Count -eq 1) { return [string]$parts[0][0] }
    return (($parts | ForEach-Object { '{0} {1}' -f $_[0], $_[1] }) -join ', ')
}

# The version of the Worker that is live now (for going back). Read-only.
function Get-LiveVersion([string]$folder, [string]$name) {
    $r = Invoke-Wrangler $folder ('deployments list --name {0}' -f $name) -NonInteractive -Retry
    $ms = [regex]::Matches($r.text, '\(100%\)\s+([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})')
    if ($ms.Count -eq 0) { return '' }
    return $ms[$ms.Count - 1].Groups[1].Value
}

# Copy of this repo version with the real configs, ready for wrangler (npm ci once per version).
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

# Writes the real wrangler config from the template. -Preview: test Worker, no domains, clicks not recorded.
# Live: the existing Worker with its two custom domains.
function Write-Config([string]$folder, [string]$dbId, [switch]$Preview) {
    $text = [System.IO.File]::ReadAllText((Join-Path $folder 'wrangler.jsonc.example'))
    $text = $text.Replace('REPLACE_WITH_DATABASE_ID', $dbId)
    $obs = '"observability": { "enabled": true }'
    if ($text.IndexOf($obs) -lt 0) { Say 'Το πρότυπο wrangler.jsonc.example δεν έχει τη μορφή που περίμενα.' 'Red'; Finish 13 }
    # F04 (lessons L106): the template keeps workers.dev and the preview URLs off, so the live Worker answers only on its
    # domains, behind their security rules. Only the -preview test Worker gets a workers.dev address.
    if ($text.IndexOf('"workers_dev": false,') -lt 0 -or $text.IndexOf('"preview_urls": false,') -lt 0) { Say 'Το πρότυπο wrangler.jsonc.example δεν έχει τη μορφή που περίμενα (workers_dev / preview_urls).' 'Red'; Finish 13 }
    if ($Preview) {
        $text = $text.Replace('"workers_dev": false,', '"workers_dev": true,')
        $text = $text.Replace('"name": "construction-gear-uk"', ('"name": "{0}"' -f $PreviewName))
        $text = $text.Replace($obs, $obs + ',' + "`r`n" + '  "vars": { "CLICK_LOG": "off" }')
        $file = Join-Path $folder 'wrangler.preview.jsonc'
    } else {
        $routes = $obs + ',' + "`r`n" + '  "routes": [' + "`r`n" +
            ('    {{ "pattern": "{0}", "custom_domain": true }},' -f $Domain) + "`r`n" +
            ('    {{ "pattern": "www.{0}", "custom_domain": true }}' -f $Domain) + "`r`n" + '  ]'
        $text = $text.Replace($obs, $routes)
        $file = Join-Path $folder 'wrangler.jsonc'
    }
    [System.IO.File]::WriteAllText($file, $text, (New-Object System.Text.UTF8Encoding($false)))
    Copy-Item -LiteralPath $file -Destination (Join-Path $WorkDir (Split-Path -Leaf $file)) -Force
    return $file
}

# A 403 from Cloudflare's own challenge (the zone's security rule on /out/ and /go/), not from the site: the header
# "cf-mitigated: challenge", or a Cloudflare 403 with a challenge header (cf-chl-...). HEAD only: no page is read.
function Test-CloudflareChallenge([int]$status, $headers) {
    if ($status -ne 403 -or $null -eq $headers) { return $false }
    if ([string]$headers['cf-mitigated'] -match '(?i)challenge') { return $true }
    if ([string]$headers['Server'] -match '(?i)^cloudflare') {
        foreach ($k in @($headers.AllKeys)) { if ([string]$k -match '(?i)^cf-chl') { return $true } }
    }
    return $false
}

function Test-Live([string]$base) {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $ok = $true
    try {
        $r = Invoke-WebRequest -UseBasicParsing -Uri ($base + '/') -TimeoutSec 30
        Say ('  Αρχική: {0}, νέα μηχανή: {1}' -f $r.StatusCode, $(if ([string]$r.Content -match 'data-store="cgw"') { 'ναι' } else { 'ΟΧΙ' }))
        $api = Invoke-WebRequest -UseBasicParsing -Uri ($base + '/api/products?limit=1') -TimeoutSec 30
        $p = ($api.Content | ConvertFrom-Json).products
        if ($p -and $p.Count -ge 1) {
            $u = [string]$p[0].product_url
            $path = ([Uri]$u).AbsolutePath
            $pr = Invoke-WebRequest -UseBasicParsing -Uri ($base + $path) -TimeoutSec 30
            Say ('  Σελίδα προϊόντος {0}: {1}' -f $path, $pr.StatusCode)
            $req = [System.Net.HttpWebRequest]::Create(($base + '/out/' + $p[0].id))
            $req.AllowAutoRedirect = $false
            $req.Method = 'HEAD'
            # A retailer link answers at once only to a click from one of our pages (lessons L291): the check says it is one.
            $req.Referer = $base + '/'
            # A browser user agent: the Cloudflare bot rule blocks "bot" on /out/ (lessons L32). HEAD is never counted as a click.
            $req.UserAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Safari/537.36 GearWorldQA'
            $req.Timeout = 20000
            $loc = ''
            $challenge = $false
            try {
                $resp = $req.GetResponse()
                $loc = [string]$resp.Headers['Location']
                $resp.Close()
            } catch [System.Net.WebException] {
                # The zone's security rule on /out/ and /go/ answers a script with a Cloudflare challenge (403): the
                # protection works and real visitors pass it. Any other error stays a problem (8/11/2026).
                $er = $_.Exception.Response
                if ($er -and (Test-CloudflareChallenge ([int]$er.StatusCode) $er.Headers)) { $challenge = $true; $er.Close() } else { throw }
            }
            if ($challenge) { Say '  Κουμπί καταστήματος: ΕΝΤΑΞΕΙ - η προστασία του Cloudflare στο /out/ ζητά έλεγχο από ρομπότ: κανονικό, οι κανονικοί επισκέπτες περνάνε' 'Cyan' }
            else { Say ('  Κουμπί καταστήματος: {0}' -f $(if ($loc -match '^https://www\.awin1\.com/') { 'μέσω Awin (με προμήθεια)' } else { 'ΟΧΙ μέσω Awin: ' + $loc.Substring(0, [Math]::Min(80, $loc.Length)) })) }
        }
    } catch {
        $ok = $false
        Say ('  Δεν απάντησε ακόμα ({0}). Συνήθως θέλει 1-2 λεπτά.' -f $_.Exception.Message) 'Yellow'
    }
    return $ok
}

# ---------------- start ----------------
Say ('CGW ENGINE - step: {0} - {1} - {2}' -f $Step, $(if ($Apply) { 'APPLY (με έγκριση)' } else { 'ΜΟΝΟ ΕΛΕΓΧΟΣ (δεν αλλάζει τίποτα)' }), (Get-Date -Format 'yyyy-MM-dd HH:mm')) 'Cyan'
Say ('Code version: {0}' -f (Split-Path -Leaf $repo))
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Say 'Δεν βρέθηκε το Node.js. Στείλε στο Claude αυτό το μήνυμα.' 'Red'; Finish 3 }
if (-not (Test-Path -LiteralPath $WorkDir)) { New-Item -ItemType Directory -Path $WorkDir -Force | Out-Null }
$deploy = Prepare-Deploy
$cgw = Join-Path (Join-Path $deploy 'sites') 'cgw'

$who = $null
for ($try = 1; $try -le 3; $try++) {
    $who = Invoke-Wrangler $cgw 'whoami'
    if ($who.text -match '(?i)associated with the email|you are logged in') { break }
    if ($try -lt 3) { Start-Sleep -Seconds 5 }
}
if ($who.text -notmatch '(?i)associated with the email|you are logged in') {
    if ($who.text -match '(?i)not authenticated|wrangler login') {
        Say 'Το wrangler δεν είναι συνδεδεμένο στο Cloudflare. Στείλε στο Claude αυτό το μήνυμα (θα σου δώσει την εντολή σύνδεσης).' 'Red'
    } else {
        Say 'Δεν μπόρεσα να ελέγξω τη σύνδεση με το Cloudflare (ίσως πρόβλημα δικτύου). Στείλε στο Claude αυτό το μήνυμα.' 'Red'
    }
    foreach ($line in @($who.text -split "`n" | Select-Object -Last 20)) { Say ('  ' + $line) }
    Finish 4
}
$accounts = @([regex]::Matches($who.text, '\b[0-9a-f]{32}\b') | ForEach-Object { $_.Value } | Select-Object -Unique)
if ($accounts.Count -gt 1 -and -not $env:CLOUDFLARE_ACCOUNT_ID) {
    Say ('Βρέθηκαν {0} λογαριασμοί Cloudflare. Στείλε στο Claude αυτό το μήνυμα για να διαλέξουμε τον σωστό.' -f $accounts.Count) 'Red'
    Finish 4
}
Say 'Cloudflare login: OK'

$db = Find-Database $cgw
if (-not $db.ok) { Say 'Δεν μπόρεσα να διαβάσω τη λίστα των D1. Έξοδος του wrangler:' 'Red'; Say $db.text; Finish 5 }
if (-not $db.found) { Say ('Δεν βρέθηκε η D1 "{0}". Στείλε στο Claude αυτό το μήνυμα: δεν αλλάζω τίποτα.' -f $DbName) 'Red'; Finish 5 }
Say ('D1 "{0}": υπάρχει ({1}) - μένει όπως είναι' -f $DbName, (Mask-Id $db.id))

# What the new site will show (read-only)
$cats = Read-Db $cgw 'SELECT site_category, COUNT(*) AS n FROM products WHERE is_active = 1 GROUP BY site_category ORDER BY n DESC'
if ($cats) {
    Say 'Προϊόντα ανά κατηγορία (ενεργά):'
    foreach ($c in $cats) { Say ('  {0,-45} {1}' -f $c.site_category, $c.n) }
}
$rets = Read-Db $cgw (Get-NetworkSql)
if ($rets) {
    Say 'Καταστήματα (προϊόντα / με link Awin / δίκτυο των links στη βάση):'
    foreach ($r in $rets) {
        $fix = Get-NetworkLabel $r
        Say ('  {0,-25} {1,6} / {2,-6} {3}' -f $r.retailer, $r.n, $r.awin, $fix)
    }
}
$live = Get-LiveVersion $cgw $WorkerName
Say ('Ζωντανή έκδοση του Worker "{0}": {1}' -f $WorkerName, $(if ($live) { $live } else { '(δεν τη βρήκα)' }))

switch ($Step) {
    'check' {
        Say ''
        Say 'Μόνο έλεγχος: δεν άλλαξε τίποτα.' 'Green'
        Finish 0
    }

    'preview' {
        Say ''
        Say 'Τι θα γίνει:'
        Say ('  - Νέος, ξεχωριστός Worker "{0}" σε δοκιμαστική διεύθυνση *.workers.dev.' -f $PreviewName)
        Say ('  - Διαβάζει την ίδια D1. Οι δοκιμαστικές επισκέψεις στα καταστήματα ΔΕΝ γράφονται στη βάση.')
        Say ('  - Το {0} ΔΕΝ αλλάζει. Η Google δεν βλέπει τη δοκιμαστική διεύθυνση (noindex).' -f $Domain)
        Say ('  - Επαναφορά (αν χρειαστεί): npx wrangler delete --name {0}' -f $PreviewName)
        if (-not $Apply) { Say ''; Say 'Δοκιμή μόνο (χωρίς -Apply): δεν άλλαξε τίποτα.' 'Green'; Finish 0 }
        if (-not (Confirm-Approval $Phrases.preview)) { Say 'Δεν δόθηκε έγκριση: σταμάτησα χωρίς αλλαγές.' 'Yellow'; Finish 1 }
        $cfg = Write-Config $cgw $db.id -Preview
        $d = Invoke-Wrangler $cgw (('deploy --config "{0}"' -f $cfg) + $GwVersionVar) -NonInteractive
        if ($d.code -ne 0) { Say 'Το ανέβασμα απέτυχε. Τίποτα δεν άλλαξε στο live site. Έξοδος:' 'Red'; Say $d.text; Finish 9 }
        $um = [regex]::Match($d.text, 'https://[A-Za-z0-9\.\-]+\.workers\.dev')
        $url = $(if ($um.Success) { $um.Value } else { '' })
        Say ('Ανέβηκε. Δοκιμαστική διεύθυνση: {0}' -f $(if ($url) { $url } else { '(δεν τη βρήκα στην έξοδο)' })) 'Green'
        if ($url -and -not $NoHttpCheck) { Start-Sleep -Seconds 5; [void](Test-Live $url) }
        Say ''
        Say 'ΕΤΟΙΜΟ: άνοιξε τη δοκιμαστική διεύθυνση στο κινητό. Το live CGW δεν άλλαξε.' 'Green'
        Finish 0
    }

    'remove-preview' {
        Say ''
        Say 'Τι θα γίνει:'
        Say ('  - Σβήνεται ΜΟΝΟ ο δοκιμαστικός Worker "{0}" (η διεύθυνση *.workers.dev παύει να ανοίγει).' -f $PreviewName)
        Say ('  - Το {0}, ο Worker "{1}", η D1 και τα άλλα sites ΔΕΝ αλλάζουν.' -f $Domain, $WorkerName)
        Say '  - Αν τον ξαναχρειαστούμε: το βήμα preview τον φτιάχνει ξανά σε 1 λεπτό.'
        if ($PreviewName -eq $WorkerName -or $PreviewName -notmatch '-preview$') { Say 'Λάθος όνομα δοκιμαστικού Worker: δεν σβήνω τίποτα.' 'Red'; Finish 12 }
        if (-not $Apply) { Say ''; Say 'Δοκιμή μόνο (χωρίς -Apply): δεν άλλαξε τίποτα.' 'Green'; Finish 0 }
        if (-not (Confirm-Approval $Phrases['remove-preview'])) { Say 'Δεν δόθηκε έγκριση: σταμάτησα χωρίς αλλαγές.' 'Yellow'; Finish 1 }
        # A new empty folder for every run, so no wrangler config can be there and only the Worker named here can be
        # meant. wrangler leaves its own .wrangler folder behind, so a fixed folder refused the second run (L83).
        $empty = Join-Path $WorkDir ('empty-for-delete-' + $stamp)
        if (Test-Path -LiteralPath $empty) { Say ('Ο φάκελος {0} υπάρχει ήδη: δεν σβήνω τίποτα.' -f $empty) 'Red'; Finish 12 }
        New-Item -ItemType Directory -Path $empty -Force | Out-Null
        $d = Invoke-Wrangler $empty ('delete {0}' -f $PreviewName) -NonInteractive
        Remove-Item -LiteralPath $empty -Recurse -Force -ErrorAction SilentlyContinue
        if ($d.code -ne 0) {
            if ($d.text -match '(?i)not found|does not exist|10007') { Say ('Ο δοκιμαστικός Worker "{0}" δεν υπάρχει ήδη: τίποτα να σβήσω.' -f $PreviewName) 'Green'; Finish 0 }
            Say 'Το σβήσιμο απέτυχε. Τίποτα άλλο δεν άλλαξε. Έξοδος:' 'Red'; Say $d.text; Finish 9
        }
        Say ('Σβήστηκε ο δοκιμαστικός Worker "{0}". Το {1} δεν άλλαξε.' -f $PreviewName, $Domain) 'Green'
        Finish 0
    }

    { $_ -eq 'switch' -or $_ -eq 'update' } {
        $phrase = $Phrases[$Step]
        Say ''
        Say 'Τι θα γίνει:'
        if ($Step -eq 'switch') {
            Say ('  - ΠΡΩΤΑ αντίγραφο ασφαλείας: zip του παλιού κώδικα από {0} και ο αριθμός της ζωντανής έκδοσης.' -f $OldSiteDir)
            Say ('  - Μετά ο Worker "{0}" ({1} και www) παίρνει τη νέα μηχανή.' -f $WorkerName, $Domain)
        } else {
            Say ('  - Ο Worker "{0}" ({1}) παίρνει την έκδοση {2}.' -f $WorkerName, $Domain, (Split-Path -Leaf $repo))
        }
        Say '  - Η D1, τα προϊόντα, οι διευθύνσεις των προϊόντων και ο router ΔΕΝ αλλάζουν. Τα άλλα sites και το hub ΔΕΝ αλλάζουν.'
        Say ('  - Η δοκιμαστική διεύθυνση {0}.<λογαριασμός>.workers.dev και τα preview URLs του live Worker κλείνουν (F04): το site ανοίγει μόνο στο {1}, πίσω από τους κανόνες ασφαλείας του. Για να ανοίξει ξανά (μόνο με έγκριση): Workers & Pages > {0} > Settings > Domains & Routes > workers.dev: https://dash.cloudflare.com/?to=/:account/workers-and-pages' -f $WorkerName, $Domain)
        Say ('  - Επαναφορά (αν χρειαστεί, 1 λεπτό): Cloudflare > construction-gear-uk > Deployments > η προηγούμενη έκδοση > Rollback: {0}' -f $DashLink)
        if ($live) { Say ('    ή στο PowerShell: npx wrangler rollback {0} --name {1}' -f $live, $WorkerName) }
        # Lessons L156: never a version that lacks the live one (the Group map went twice that way, 14-15 Nov 2026).
        if ($Step -eq 'update') { Assert-GwLiveGuard @($Domain) $repo }
        if (-not $Apply) { Say ''; Say 'Δοκιμή μόνο (χωρίς -Apply): δεν άλλαξε τίποτα.' 'Green'; Finish 0 }
        if (-not (Confirm-Approval $phrase)) { Say 'Δεν δόθηκε έγκριση: σταμάτησα χωρίς αλλαγές.' 'Yellow'; Finish 1 }
        $bdir = Join-Path $WorkDir 'backups'
        if (-not (Test-Path -LiteralPath $bdir)) { New-Item -ItemType Directory -Path $bdir -Force | Out-Null }
        if (-not $live) { Say 'Δεν βρήκα τον αριθμό της ζωντανής έκδοσης: για ασφάλεια ΔΕΝ ανέβασα τίποτα.' 'Red'; Finish 11 }
        $note = @(
            ('CGW before {0}, {1}' -f $Step, (Get-Date -Format 'yyyy-MM-dd HH:mm')),
            ('Live version before: {0}' -f $live),
            'To go back (only with approval):',
            ('  {0}' -f $DashLink),
            ('  npx wrangler rollback {0} --name {1}' -f $live, $WorkerName)
        )
        if ($Step -eq 'switch') {
            if (-not (Test-Path -LiteralPath (Join-Path $OldSiteDir 'worker.js'))) { Say ('Δεν βρήκα τον παλιό κώδικα στο {0}: για ασφάλεια ΔΕΝ ανέβασα τίποτα.' -f $OldSiteDir) 'Red'; Finish 11 }
            $tmpCopy = Join-Path ([System.IO.Path]::GetTempPath()) ('cgw-old-' + $stamp)
            New-Item -ItemType Directory -Path $tmpCopy -Force | Out-Null
            foreach ($f in @(Get-ChildItem -LiteralPath $OldSiteDir -File | Where-Object { $_.Name -match '\.(js|mjs|jsonc|json|toml|html|txt|md)$' -and $_.Name -notmatch '^\.dev\.vars' })) {
                Copy-Item -LiteralPath $f.FullName -Destination $tmpCopy -Force
            }
            if (Test-Path -LiteralPath (Join-Path $OldSiteDir 'public')) { Copy-Item -LiteralPath (Join-Path $OldSiteDir 'public') -Destination $tmpCopy -Recurse -Force }
            $zip = Join-Path $bdir ('old-cgw-site-' + $stamp + '.zip')
            Compress-Archive -Path (Join-Path $tmpCopy '*') -DestinationPath $zip -Force
            Remove-Item -LiteralPath $tmpCopy -Recurse -Force
            if (-not (Test-Path -LiteralPath $zip)) { Say 'Το αντίγραφο ασφαλείας δεν γράφτηκε: ΔΕΝ ανέβασα τίποτα.' 'Red'; Finish 11 }
            $note += ('Old site code: {0}' -f $zip)
            Say ('Αντίγραφο του παλιού κώδικα: {0}' -f $zip) 'Green'
        }
        $noteFile = Join-Path $bdir ('cgw-before-' + $Step + '-' + $stamp + '.txt')
        [System.IO.File]::WriteAllText($noteFile, ($note -join "`r`n"), (New-Object System.Text.UTF8Encoding($false)))
        Say ('Σημείωμα επαναφοράς: {0}' -f $noteFile) 'Green'
        $cfg = Write-Config $cgw $db.id
        $d = Invoke-Wrangler $cgw (('deploy --config "{0}"' -f $cfg) + $GwVersionVar) -NonInteractive
        if ($d.code -ne 0) { Say 'Το ανέβασμα απέτυχε. Το live site έμεινε όπως ήταν. Έξοδος:' 'Red'; Say $d.text; Finish 9 }
        Say ('Ανέβηκε στο {0}.' -f $Domain) 'Green'
        if (-not $NoHttpCheck) { Start-Sleep -Seconds 5; [void](Test-Live ('https://' + $Domain)) }
        Say ''
        Say ('ΕΤΟΙΜΟ: το https://{0} τρέχει τη νέα μηχανή. Αν κάτι δεν σου αρέσει: Rollback (οδηγίες πιο πάνω).' -f $Domain) 'Green'
        Finish 0
    }
}
