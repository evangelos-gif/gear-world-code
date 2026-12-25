<#
.SYNOPSIS
  Notifications of Gear World Hub (lessons L373): the table push_subscriptions in the Hub D1 (gear-world-registry) and the
  three Worker secrets of gear-world-hub (VAPID_PUBLIC_KEY, VAPID_PRIVATE_JWK, PUSH_ADMIN_TOKEN).
  Read-only unless -Apply with the approval phrase ΕΓΚΡΙΝΩ PUSH ΚΛΕΙΔΙΑ ΚΑΙ ΠΙΝΑΚΑΣ.

.DESCRIPTION
  The Hub code of the notifications (sites/gwh/push.js) keeps the addresses of whoever pressed «Θέλω ειδοποιήσεις» /
  "Yes, notify me" (and the tokens of the app) in one new table, push_subscriptions (sites/gwh/migrations/0006_push.sql):
  one new table and its index, nothing else changes. It signs and encrypts each message with a VAPID key pair, and only
  the owner's send tool (its token, PUSH_ADMIN_TOKEN) may send. The keys are made here, on this PC, with Node's WebCrypto,
  and go straight to Cloudflare as Worker secrets: never on screen, in a report, in chat or in the repo. The token of the
  send tool is also kept on this PC, encrypted for this Windows user (DPAPI): <home>\gear-world-tools\gwh-push-admin.dat.
  Keys that are already there are never made again (the browsers' subscriptions belong to them).

  Without -Apply   READ-ONLY. Cloudflare login, does the table exist, which of the three secrets exist, the plan.
  -Apply           CHANGES THE HUB D1 AND THE HUB'S SECRETS, approval: ΕΓΚΡΙΝΩ PUSH ΚΛΕΙΔΙΑ ΚΑΙ ΠΙΝΑΚΑΣ. First a D1 Time
                   Travel restore point and the live version of the Worker (written to a note with the rollback), then the
                   table, then the secrets, then the checks. Each secret makes a new version of the Worker with the same code.
  Rollback (only with approval): npx wrangler d1 execute gear-world-registry --remote --command "DROP TABLE IF EXISTS push_subscriptions"
                   and npx wrangler secret delete <name> --name gear-world-hub for each of the three, or the rollback in the note.
  Report: <home>\gear-world-reports\GWH_PUSH_SETUP_<CHECK|APPLY>_<time>.txt (also copied to the clipboard)
#>
param(
    [switch]$Apply,
    [string]$Approve = '',
    [string]$WorkDir = '',
    [string]$OutDir = '',
    [string]$TokenFile = '',
    [switch]$SkipInstall,
    [switch]$NoClipboard
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$DbName = 'gear-world-registry'
$Worker = 'gear-world-hub'
$Table = 'push_subscriptions'
$Phrase = 'ΕΓΚΡΙΝΩ PUSH ΚΛΕΙΔΙΑ ΚΑΙ ΠΙΝΑΚΑΣ'
$Migration = 'migrations/0006_push.sql'
$Secrets = @('VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_JWK', 'PUSH_ADMIN_TOKEN')
if (-not $WorkDir) { $WorkDir = Join-Path $HOME 'gear-world-push' }
if (-not $OutDir) { $OutDir = Join-Path $HOME 'gear-world-reports' }
if (-not $TokenFile) { $TokenFile = Join-Path (Join-Path $HOME 'gear-world-tools') 'gwh-push-admin.dat' }
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$Step = 'check'
if ($Apply) { $Step = 'apply' }
# Colours without red and green (lessons L35): cyan = OK, yellow = attention, magenta = problem.
$Ok = 'Cyan'
$Warn = 'Yellow'
$Bad = 'Magenta'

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
    $file = Join-Path $OutDir ('GWH_PUSH_SETUP_{0}_{1}.txt' -f $Step.ToUpper(), $stamp)
    $n = 2
    while (Test-Path -LiteralPath $file) { $file = Join-Path $OutDir ('GWH_PUSH_SETUP_{0}_{1}_{2}.txt' -f $Step.ToUpper(), $stamp, $n); $n++ }
    $text = Hide-Ids ($L -join "`r`n")
    [System.IO.File]::WriteAllText($file, $text, (New-Object System.Text.UTF8Encoding($true)))
    if (-not $NoClipboard) { try { Set-Clipboard -Value $text } catch { } }
    Write-Host ''
    Write-Host ('Η αναφορά γράφτηκε: {0}' -f $file)
    if (-not $NoClipboard) { Write-Host 'Αντιγράφηκε στο πρόχειρο. Πήγαινε στη συζήτηση με το Claude «4 · Sites & Κώδικας» και πάτα Ctrl+V.' -ForegroundColor $Ok }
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
    $t = $t -replace '^EGKRINO ', 'ΕΓΚΡΙΝΩ '
    # The Latin spelling of the phrase is accepted too (EGKRINO PUSH KLEIDIA KAI PINAKAS).
    $t = $t -replace ' KLEIDIA ', ' ΚΛΕΙΔΙΑ ' -replace ' KAI ', ' ΚΑΙ ' -replace ' PINAKAS$', ' ΠΙΝΑΚΑΣ'
    return $t
}

# -Approve may hold several phrases separated by ";" (one per change). Without it the phrase is typed.
function Confirm-Approval([string]$phrase) {
    $given = @()
    if ($Approve) { $given = @($Approve -split ';') }
    else {
        Write-Host ''
        Write-Host ('Για να συνεχίσω, γράψε ακριβώς: {0}' -f $phrase) -ForegroundColor $Warn
        Write-Host '(ή πάτα Enter για να σταματήσω χωρίς αλλαγές)'
        $given = @(Read-Host 'Έγκριση')
    }
    foreach ($g in $given) { if ((Normalize-Phrase $g) -eq (Normalize-Phrase $phrase)) { return $true } }
    return $false
}

# Runs wrangler through a temporary .cmd file, so output is plain text in Windows PowerShell 5.1.
# -Retry: on a network error or a passing Cloudflare error (7403, 10000: lessons L43), try again, up to 3 times.
function Invoke-Wrangler([string]$Folder, [string]$Arguments, [switch]$Retry) {
    if ($Arguments -match '[&|<>^%]') { throw 'Unsafe characters in wrangler arguments' }
    $lines = @('@echo off', ('cd /d "{0}"' -f $Folder), 'set CI=true', 'set WRANGLER_SEND_METRICS=false', 'set FORCE_COLOR=0', 'set NO_COLOR=1', ('call npx --yes wrangler {0} 2>&1' -f $Arguments))
    $tries = 1
    if ($Retry) { $tries = 3 }
    $result = $null
    for ($try = 1; $try -le $tries; $try++) {
        $cmdFile = Join-Path ([System.IO.Path]::GetTempPath()) ('gw-push-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.cmd')
        [System.IO.File]::WriteAllText($cmdFile, ($lines -join "`r`n") + "`r`n", [System.Text.Encoding]::ASCII)
        try {
            $out = @(& $cmdFile)
            $code = $LASTEXITCODE
        } finally {
            Remove-Item -LiteralPath $cmdFile -ErrorAction SilentlyContinue
        }
        $text = (($out | ForEach-Object { "$_" }) -join "`n") -replace '\x1b\[[0-9;]*m', ''
        $result = @{ code = $code; text = $text }
        $passing = $text -match '(?i)fetch failed|connectivity issue|ECONNRESET|ETIMEDOUT|EAI_AGAIN|ENOTFOUND|socket hang up|code: 7403|code: 10000'
        if ($code -eq 0 -or -not $passing -or $try -eq $tries) { break }
        Say ('Προσωρινό πρόβλημα με το Cloudflare. Ξαναδοκιμάζω σε {0} δευτερόλεπτα...' -f (5 * $try)) $Warn
        Start-Sleep -Seconds (5 * $try)
    }
    return $result
}

# The JSON array in wrangler's output, as a flat array of its items (Windows PowerShell 5.1, lessons L76).
function Get-JsonArray([string]$text) {
    $m = [regex]::Match($text, '(?m)^\s*\[')
    $j = $text.LastIndexOf(']')
    if (-not $m.Success -or $j -le $m.Index) { return $null }
    try { $parsed = ConvertFrom-Json -InputObject $text.Substring($m.Index, $j - $m.Index + 1) } catch { return $null }
    $items = New-Object System.Collections.ArrayList
    foreach ($x in @($parsed)) { if ($null -ne $x) { [void]$items.Add($x) } }
    return , $items.ToArray()
}

# The rows of a D1 query with --json: [ { results: [...], success } ] -> the results, or $null.
function Invoke-D1Rows([string]$folder, [string]$sql) {
    $r = Invoke-Wrangler $folder ('d1 execute {0} --remote --json --command "{1}"' -f $DbName, $sql) -Retry
    if ($r.code -ne 0) { return $null }
    $j = Get-JsonArray $r.text
    if ($null -eq $j -or $j.Count -eq 0) { return $null }
    $rows = New-Object System.Collections.ArrayList
    foreach ($x in @($j[0].results)) { if ($null -ne $x) { [void]$rows.Add($x) } }
    return , $rows.ToArray()
}

# A copy of this repo version, ready for wrangler (npm ci once per version, so the wrangler version is fixed).
function Prepare-Copy {
    $ver = (Split-Path -Leaf $repo) -replace '[^A-Za-z0-9\-]', ''
    $dest = Join-Path (Join-Path $WorkDir 'deploy') $ver
    if (-not (Test-Path -LiteralPath (Join-Path $dest 'package.json'))) {
        New-Item -ItemType Directory -Path (Join-Path $dest 'sites') -Force | Out-Null
        Copy-Item -LiteralPath (Join-Path (Join-Path $repo 'sites') 'gwh') -Destination (Join-Path $dest 'sites') -Recurse -Force
        foreach ($item in @('package.json', 'package-lock.json')) { Copy-Item -LiteralPath (Join-Path $repo $item) -Destination $dest -Force }
    }
    if (-not $SkipInstall -and -not (Test-Path -LiteralPath (Join-Path $dest 'node_modules'))) {
        Say 'Εγκαθιστώ τα εργαλεία (npm ci, μία φορά ανά έκδοση, 1-2 λεπτά)...'
        $cmdFile = Join-Path ([System.IO.Path]::GetTempPath()) 'gw-push-npm-ci.cmd'
        [System.IO.File]::WriteAllText($cmdFile, "@echo off`r`ncd /d `"$dest`"`r`ncall npm ci --no-audit --no-fund >nul 2>&1`r`n", [System.Text.Encoding]::ASCII)
        & $cmdFile
        $code = $LASTEXITCODE
        Remove-Item -LiteralPath $cmdFile -ErrorAction SilentlyContinue
        if ($code -ne 0) { Say 'Η εγκατάσταση (npm ci) απέτυχε. Στείλε στο Claude αυτό το μήνυμα.' $Bad; Finish 3 }
    }
    return $dest
}

function Test-Table([string]$folder) {
    $rows = Invoke-D1Rows $folder ("SELECT name FROM sqlite_master WHERE type='table' AND name='{0}'" -f $Table)
    if ($null -eq $rows) { return 'unknown' }
    if ($rows.Count -gt 0) { return 'yes' }
    return 'no'
}

# The names of the Worker's secrets (never values: wrangler does not give them), or $null.
function Get-SecretNames([string]$folder) {
    $r = Invoke-Wrangler $folder ('secret list --name {0}' -f $Worker) -Retry
    if ($r.code -ne 0) { return $null }
    $j = Get-JsonArray $r.text
    if ($null -eq $j) { return $null }
    $names = @()
    foreach ($x in $j) { if ($x.name) { $names += [string]$x.name } }
    return , $names
}

# A secret value goes to wrangler through its standard input only (the .cmd file holds just the command).
function Set-WorkerSecret([string]$Folder, [string]$Name, [string]$Value) {
    if ($Name -notmatch '^[A-Z0-9_]+$') { throw 'Bad secret name' }
    $lines = @('@echo off', ('cd /d "{0}"' -f $Folder), 'set CI=true', 'set WRANGLER_SEND_METRICS=false', 'set FORCE_COLOR=0', 'set NO_COLOR=1', ('call npx --yes wrangler secret put {0} --name {1} 2>&1' -f $Name, $Worker))
    $cmdFile = Join-Path ([System.IO.Path]::GetTempPath()) ('gw-push-secret-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.cmd')
    [System.IO.File]::WriteAllText($cmdFile, ($lines -join "`r`n") + "`r`n", [System.Text.Encoding]::ASCII)
    try {
        $out = @($Value | & $cmdFile)
        $code = $LASTEXITCODE
    } finally {
        Remove-Item -LiteralPath $cmdFile -ErrorAction SilentlyContinue
    }
    $text = (($out | ForEach-Object { "$_" }) -join "`n") -replace '\x1b\[[0-9;]*m', ''
    if ($Value) { $text = $text.Replace($Value, '[κρυφό]') }
    return @{ code = $code; text = $text }
}

# New keys with Node's WebCrypto: the public key (base64url, 65 bytes), the private key (JWK) and the send tool's token.
# They stay in memory; nothing is written to disk except the temporary script, which holds no key.
function New-PushKeys([string]$folder) {
    $js = @'
const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const raw = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
const b64u = b => Buffer.from(b).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const token = b64u(crypto.getRandomValues(new Uint8Array(32)));
process.stdout.write(JSON.stringify({ pub: b64u(raw), jwk: JSON.stringify({ kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, d: jwk.d }), token }));
'@
    $file = Join-Path ([System.IO.Path]::GetTempPath()) ('gw-push-keys-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.mjs')
    [System.IO.File]::WriteAllText($file, $js, (New-Object System.Text.UTF8Encoding($false)))
    try {
        $out = (& node $file) -join ''
    } finally {
        Remove-Item -LiteralPath $file -ErrorAction SilentlyContinue
    }
    try { $k = ConvertFrom-Json -InputObject $out } catch { return $null }
    if ([string]$k.pub -notmatch '^B[A-Za-z0-9_-]{86}$' -or ([string]$k.token).Length -lt 40 -or ([string]$k.jwk) -notmatch '"d"') { return $null }
    return $k
}

function Save-Token([string]$value) {
    $dir = Split-Path -Parent $TokenFile
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    $secure = ConvertTo-SecureString $value -AsPlainText -Force
    [System.IO.File]::WriteAllText($TokenFile, (ConvertFrom-SecureString $secure), [System.Text.Encoding]::ASCII)
    return (Test-Path -LiteralPath $TokenFile)
}

Say ('GWH PUSH SETUP (L373) - {0} - {1}' -f $(if ($Apply) { 'APPLY (με έγκριση)' } else { 'ΜΟΝΟ ΕΛΕΓΧΟΣ (δεν αλλάζει τίποτα)' }), (Get-Date -Format 'yyyy-MM-dd HH:mm')) $Ok
Say ('Έκδοση: {0}' -f (Split-Path -Leaf $repo))

$copy = Prepare-Copy
$gwh = Join-Path (Join-Path $copy 'sites') 'gwh'
$migFile = Join-Path $gwh ($Migration.Replace('/', [System.IO.Path]::DirectorySeparatorChar))
if (-not (Test-Path -LiteralPath $migFile)) { Say 'Δεν βρήκα το αρχείο της αλλαγής της D1 σε αυτή την έκδοση: δεν αλλάζω τίποτα.' $Bad; Finish 2 }
$sqlText = [System.IO.File]::ReadAllText($migFile)
$sqlCode = [regex]::Replace($sqlText, '--[^\r\n]*', '')
if ($sqlCode -match '(?i)\b(DROP|DELETE|UPDATE|ALTER|INSERT)\b' -or $sqlCode -notmatch '(?i)CREATE TABLE IF NOT EXISTS push_subscriptions') { Say 'Το αρχείο της αλλαγής έχει κάτι άλλο εκτός από CREATE: δεν αλλάζω τίποτα.' $Bad; Finish 2 }

$who = Invoke-Wrangler $gwh 'whoami' -Retry
if ($who.text -notmatch '(?i)associated with the email|you are logged in') {
    Say 'Το wrangler δεν είναι συνδεδεμένο στο Cloudflare (ή δεν απάντησε). Στείλε στο Claude αυτό το μήνυμα.' $Bad
    foreach ($line in @($who.text -split "`n" | Select-Object -Last 10)) { Say ('  ' + $line) }
    Finish 4
}
Say 'Cloudflare login: ΕΝΤΑΞΕΙ' $Ok

$state = Test-Table $gwh
if ($state -eq 'unknown') { Say ('Δεν μπόρεσα να διαβάσω τη D1 {0}: δεν αλλάζω τίποτα. Στείλε στο Claude αυτό το μήνυμα.' -f $DbName) $Bad; Finish 5 }
$names = Get-SecretNames $gwh
if ($null -eq $names) { Say ('Δεν μπόρεσα να διαβάσω τα ονόματα των μυστικών του {0}: δεν αλλάζω τίποτα.' -f $Worker) $Bad; Finish 5 }
$hasPub = $names -contains 'VAPID_PUBLIC_KEY'
$hasPriv = $names -contains 'VAPID_PRIVATE_JWK'
$hasToken = $names -contains 'PUSH_ADMIN_TOKEN'
$hasFile = Test-Path -LiteralPath $TokenFile
if ($hasPub -ne $hasPriv) { Say 'Υπάρχει μόνο το ένα από τα δύο κλειδιά VAPID: για ασφάλεια ΔΕΝ αλλάζω τίποτα. Στείλε στο Claude αυτή την αναφορά.' $Bad; Finish 6 }
Say ('Πίνακας {0}: {1}' -f $Table, $(if ($state -eq 'yes') { 'υπάρχει' } else { 'δεν υπάρχει ακόμα' }))
Say ('Κλειδιά VAPID (VAPID_PUBLIC_KEY, VAPID_PRIVATE_JWK): {0}' -f $(if ($hasPub) { 'υπάρχουν (δεν αλλάζουν ποτέ)' } else { 'δεν υπάρχουν ακόμα' }))
Say ('Κλειδί αποστολής (PUSH_ADMIN_TOKEN): {0}; στο PC: {1}' -f $(if ($hasToken) { 'υπάρχει' } else { 'δεν υπάρχει' }), $(if ($hasFile) { 'υπάρχει' } else { 'δεν υπάρχει' }))
$needTable = $state -ne 'yes'
$needKeys = -not $hasPub
$needToken = -not ($hasToken -and $hasFile)
if (-not ($needTable -or $needKeys -or $needToken)) { Say 'Όλα είναι ήδη στη θέση τους: τίποτα να κάνω.' $Ok; Finish 0 }
Say ''
Say 'Τι θα γίνει με -Apply:'
Say ('  1. Σημείο επαναφοράς (Cloudflare Time Travel) της D1 {0} και η ζωντανή έκδοση του {1}, γραμμένα σε σημείωμα με την επαναφορά.' -f $DbName, $Worker)
if ($needTable) { Say ('  2. Νέος πίνακας {0} και ένα ευρετήριο ({1}). Κανένας άλλος πίνακας, καμία γραμμή δεν αλλάζει.' -f $Table, $Migration) }
if ($needKeys) { Say '  3. Νέο ζευγάρι κλειδιών VAPID, φτιαγμένο εδώ, κατευθείαν ως μυστικά του Hub (ποτέ στην οθόνη).' }
if ($needToken) { Say ('  4. Νέο κλειδί αποστολής (PUSH_ADMIN_TOKEN) ως μυστικό του Hub, και κρυπτογραφημένο για αυτόν τον χρήστη των Windows στο {0}.' -f $TokenFile) }
Say '  Αλλάζουν ΜΟΝΟ η D1 και τα μυστικά του Hub. Κάθε μυστικό φτιάχνει νέα έκδοση του Worker με τον ίδιο κώδικα. Κανένα site, καμία αποστολή.'
Say '  Η κάρτα «Θέλω ειδοποιήσεις» φαίνεται μόνο όταν υπάρχουν ΚΑΙ τα κλειδιά ΚΑΙ ο νέος κώδικας του Hub (HUB ALL).'
if (-not $Apply) { Say ''; Say 'Δοκιμή μόνο (χωρίς -Apply): δεν άλλαξε τίποτα.' $Ok; Finish 0 }
if (-not (Confirm-Approval $Phrase)) { Say 'Δεν δόθηκε έγκριση: σταμάτησα χωρίς αλλαγές.' $Warn; Finish 1 }

# 1. Restore point and the live version first
$bdir = Join-Path $WorkDir 'backups'
if (-not (Test-Path -LiteralPath $bdir)) { New-Item -ItemType Directory -Path $bdir -Force | Out-Null }
$tt = Invoke-Wrangler $gwh ('d1 time-travel info {0}' -f $DbName) -Retry
$bm = [regex]::Match($tt.text, '[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{32}')
if (-not $bm.Success) { Say 'Δεν βρήκα σημείο επαναφοράς της D1 του Hub: για ασφάλεια ΔΕΝ αλλάζω τίποτα.' $Bad; Finish 11 }
$dep = Invoke-Wrangler $gwh ('deployments list --name {0}' -f $Worker) -Retry
$vm = [regex]::Matches($dep.text, '(?i)version(?:\s*id)?\s*[:(]?\s*([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})')
$liveVersion = ''
if ($vm.Count -gt 0) { $liveVersion = $vm[$vm.Count - 1].Groups[1].Value }
$note = @(
    ('Gear World Hub before the notifications (L373), {0}, {1}' -f (Split-Path -Leaf $repo), (Get-Date -Format 'yyyy-MM-dd HH:mm')),
    ('D1 restore point: npx wrangler d1 time-travel restore {0} --bookmark={1}' -f $DbName, $bm.Value),
    ('Live version of {0} before the secrets: {1}' -f $Worker, $(if ($liveVersion) { $liveVersion } else { '(not read; see Workers & Pages > gear-world-hub > Deployments)' })),
    'To go back (only with approval), in PowerShell:',
    ('  npx wrangler d1 execute {0} --remote --command "DROP TABLE IF EXISTS {1}"' -f $DbName, $Table),
    ('  npx wrangler secret delete VAPID_PUBLIC_KEY --name {0}  (and VAPID_PRIVATE_JWK, PUSH_ADMIN_TOKEN)' -f $Worker),
    ('  Remove-Item "{0}"' -f $TokenFile),
    'Without the keys the card stays hidden and the Hub answers 404/503 on /api/push/*; nothing else changes.'
) -join "`r`n"
$noteFile = Join-Path $bdir ('gwh-before-push-' + $stamp + '.txt')
[System.IO.File]::WriteAllText($noteFile, $note, (New-Object System.Text.UTF8Encoding($true)))
if (-not (Test-Path -LiteralPath $noteFile)) { Say 'Το σημείωμα επαναφοράς δεν γράφτηκε: ΔΕΝ άλλαξα τίποτα.' $Bad; Finish 11 }
Say ('Σημείο επαναφοράς και οδηγίες: {0}' -f $noteFile) $Ok

# 2. The table
if ($needTable) {
    $x = Invoke-Wrangler $gwh ('d1 execute {0} --remote --file "{1}"' -f $DbName, $migFile)
    if ((Test-Table $gwh) -ne 'yes') {
        Say ('Ο πίνακας {0} δεν φτιάχτηκε. Στείλε αυτή την αναφορά στο Claude. Έξοδος:' -f $Table) $Bad
        foreach ($line in @($x.text -split "`n" | Select-Object -Last 10)) { Say ('  ' + $line) }
        Finish 12
    }
    Say ('Πίνακας {0}: ΕΝΤΑΞΕΙ' -f $Table) $Ok
}

# 3 and 4. The keys (made once), the send tool's token
$keys = $null
if ($needKeys -or $needToken) {
    $keys = New-PushKeys $gwh
    if ($null -eq $keys) { Say 'Δεν μπόρεσα να φτιάξω τα κλειδιά (node). Ο πίνακας έμεινε, τα μυστικά δεν άλλαξαν. Στείλε στο Claude αυτή την αναφορά.' $Bad; Finish 13 }
}
if ($needKeys) {
    foreach ($pair in @(@('VAPID_PRIVATE_JWK', [string]$keys.jwk), @('VAPID_PUBLIC_KEY', [string]$keys.pub))) {
        $r = Set-WorkerSecret $gwh $pair[0] $pair[1]
        if ($r.code -ne 0) {
            Say ('Το μυστικό {0} δεν μπήκε. Στείλε αυτή την αναφορά στο Claude.' -f $pair[0]) $Bad
            foreach ($line in @($r.text -split "`n" | Select-Object -Last 6)) { Say ('  ' + $line) }
            Finish 14
        }
        Say ('Μυστικό {0}: ΕΝΤΑΞΕΙ' -f $pair[0]) $Ok
    }
}
if ($needToken) {
    $r = Set-WorkerSecret $gwh 'PUSH_ADMIN_TOKEN' ([string]$keys.token)
    if ($r.code -ne 0) { Say 'Το μυστικό PUSH_ADMIN_TOKEN δεν μπήκε. Στείλε αυτή την αναφορά στο Claude.' $Bad; Finish 14 }
    if (-not (Save-Token ([string]$keys.token))) { Say ('Το κλειδί αποστολής δεν γράφτηκε στο {0}. Στείλε αυτή την αναφορά στο Claude.' -f $TokenFile) $Bad; Finish 15 }
    Say ('Κλειδί αποστολής: ΕΝΤΑΞΕΙ (στο Cloudflare και κρυπτογραφημένο στο {0})' -f $TokenFile) $Ok
}
$keys = $null

# The checks
$after = Get-SecretNames $gwh
$missing = @($Secrets | Where-Object { $after -notcontains $_ })
if ((Test-Table $gwh) -ne 'yes' -or $missing.Count -gt 0 -or -not (Test-Path -LiteralPath $TokenFile)) {
    Say ('ΠΡΟΒΛΗΜΑ στον τελικό έλεγχο: λείπουν {0}. Στείλε αυτή την αναφορά στο Claude.' -f (($missing + $(if (-not (Test-Path -LiteralPath $TokenFile)) { @('αρχείο κλειδιού') } else { @() })) -join ', ')) $Bad
    Finish 16
}
Say ''
Say ('ΕΤΟΙΜΟ: ο πίνακας {0} και τα τρία μυστικά του Hub υπάρχουν. Η κάρτα «Θέλω ειδοποιήσεις» φαίνεται μόλις ανέβει ο νέος κώδικας (HUB ALL).' -f $Table) $Ok
Say ('Επαναφορά (μόνο με έγκριση): οι εντολές στο {0}' -f $noteFile)
Finish 0
