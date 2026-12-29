<#
.SYNOPSIS
  Changes our Adtraction API key in one go: this computer and the sales sync Worker (lessons L389).

.DESCRIPTION
  Adtraction keeps ONE API key per account, shows it once and never again (Settings > API). To use it on a new computer
  the key must be replaced, and the Worker "gear-world-network-sync" (the sales of the networks, every 2 hours) holds
  the same key as its secret ADTRACTION_TOKEN: a key changed in one place only stops the other.
  This tool first checks everything that could fail (Node.js, Cloudflare login, the Worker and its secret) and takes
  the approval, and only then tells the owner to delete the old key and make the new one. So the time without a key is
  about a minute.

  Without -Apply: READ-ONLY. The checks and the plan.
  With -Apply and the approval phrase ΕΓΚΡΙΝΩ ΚΛΕΙΔΙ ADTRACTION:
    1. waits for the new key (pasted, not shown) and asks Adtraction for our programmes with it (read-only). A key that
       does not answer is not kept: it is asked again, up to 3 times.
    2. keeps it encrypted for this Windows user (DPAPI) in <home>\gear-world-secrets\adtraction-token.dat.
    3. gives it to Cloudflare as the Worker secret ADTRACTION_TOKEN, through the standard input of wrangler only.
  -UseSaved: the key already kept on this computer goes to the Worker (when step 3 failed before): nothing is asked at Adtraction.
  The key is never in a report, on the screen, in a command line or in the repository. No site and no database changes.
  Exit codes: 0 done, 1 no approval or no key, 2 wrong option, 3 Node.js missing, 4 Cloudflare login, 5 the Worker or its
  secret was not found, 6 the saved key does not work, 12 the key is on this computer but not in the Worker.
  Report: <home>\gear-world-reports\ADTRACTION_KEY_<step>_<time>.txt (copied to the clipboard)
#>
param(
    [string]$Channel = '',
    [string]$Market = 'GB',
    [switch]$UseSaved,
    [switch]$Apply,
    [string]$Approve = '',
    [string]$SecretFile = '',
    [string]$ChannelFile = '',
    [string]$KeyFromFile = '',
    [string]$Base = '',
    [string]$OutDir = '',
    [switch]$NoClipboard
)
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$Worker = 'gear-world-network-sync'
$SecretName = 'ADTRACTION_TOKEN'
$Phrase = 'ΕΓΚΡΙΝΩ ΚΛΕΙΔΙ ADTRACTION'
$Page = 'https://adtraction.com/login'
$secrets = Join-Path $HOME 'gear-world-secrets'
if (-not $OutDir) { $OutDir = Join-Path $HOME 'gear-world-reports' }
if (-not $SecretFile) { $SecretFile = Join-Path $secrets 'adtraction-token.dat' }
if (-not $ChannelFile) { $ChannelFile = Join-Path $secrets 'adtraction-channel.txt' }
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$Step = 'CHECK'
if ($Apply) { $Step = 'APPLY' }
$script:token = ''
$script:folder = ''

$L = New-Object System.Collections.Generic.List[string]
function Mask([string]$s) {
    if ($script:token) { $s = $s.Replace($script:token, '***') }
    return $s
}
function Say([string]$t, [string]$c = '') { $t = Mask $t; $L.Add($t); if ($c) { Write-Host $t -ForegroundColor $c } else { Write-Host $t } }
function Finish([int]$code) {
    $env:GW_AT_TOKEN = $null
    if ($script:folder -and (Test-Path -LiteralPath $script:folder)) { Remove-Item -LiteralPath $script:folder -Recurse -Force -ErrorAction SilentlyContinue }
    if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
    $file = Join-Path $OutDir ('ADTRACTION_KEY_{0}_{1}.txt' -f $Step, $stamp)
    $n = 2
    while (Test-Path -LiteralPath $file) { $file = Join-Path $OutDir ('ADTRACTION_KEY_{0}_{1}_{2}.txt' -f $Step, $stamp, $n); $n++ }
    $text = $L -join "`r`n"
    [System.IO.File]::WriteAllText($file, $text, (New-Object System.Text.UTF8Encoding($true)))
    if (-not $NoClipboard) { try { Set-Clipboard -Value $text } catch { } }
    Write-Host ''
    Write-Host ('Η αναφορά γράφτηκε: {0}' -f $file)
    exit $code
}
trap {
    Say ('Απρόβλεπτο σφάλμα: {0}' -f $_.Exception.Message) 'Magenta'
    Say 'Σταμάτησα εδώ. Ό,τι γράφει πιο πάνω έγινε, τίποτα μετά. Στείλε την αναφορά στο Claude.' 'Magenta'
    Finish 9
}
function Normalize-Phrase([string]$s) {
    $d = ([string]$s).Normalize([System.Text.NormalizationForm]::FormD)
    $sb = New-Object System.Text.StringBuilder
    foreach ($ch in $d.ToCharArray()) {
        if ([System.Globalization.CharUnicodeInfo]::GetUnicodeCategory($ch) -ne [System.Globalization.UnicodeCategory]::NonSpacingMark) { [void]$sb.Append($ch) }
    }
    $t = ($sb.ToString().ToUpperInvariant() -replace '\s+', ' ').Trim()
    return (($t -replace '^EGKRINO ', 'ΕΓΚΡΙΝΩ ') -replace ' KLEIDI ', ' ΚΛΕΙΔΙ ')
}
function Confirm-Approval([string]$phrase) {
    $typed = $Approve
    if (-not $typed) {
        Write-Host ''
        Write-Host ('Για να συνεχίσω, γράψε ακριβώς: {0}' -f $phrase) -ForegroundColor Yellow
        Write-Host '(ή πάτα Enter για να σταματήσω χωρίς αλλαγές)'
        try { $Host.UI.RawUI.FlushInputBuffer() } catch { }
        $typed = Read-Host 'Έγκριση'
    }
    return ((Normalize-Phrase $typed) -eq (Normalize-Phrase $phrase))
}
# wrangler through a temporary .cmd file (Windows PowerShell 5.1). -Value goes to its standard input only.
function Invoke-Wrangler([string]$Arguments, [string]$Value = '', [int]$Tries = 3) {
    if ($Arguments -match '[&|<>^%]') { throw 'Unsafe characters in wrangler arguments' }
    $lines = @('@echo off', ('cd /d "{0}"' -f $script:folder), 'set CI=true', 'set WRANGLER_SEND_METRICS=false', 'set FORCE_COLOR=0', 'set NO_COLOR=1', ('call npx --yes wrangler {0} 2>&1' -f $Arguments))
    $result = $null
    for ($try = 1; $try -le $Tries; $try++) {
        $cmdFile = Join-Path ([System.IO.Path]::GetTempPath()) ('gw-atkey-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.cmd')
        [System.IO.File]::WriteAllText($cmdFile, ($lines -join "`r`n") + "`r`n", [System.Text.Encoding]::ASCII)
        try {
            if ($Value) { $out = @($Value | & $cmdFile) } else { $out = @(& $cmdFile) }
            $code = $LASTEXITCODE
        } finally { Remove-Item -LiteralPath $cmdFile -ErrorAction SilentlyContinue }
        $text = Mask ((($out | ForEach-Object { "$_" }) -join "`n") -replace '\x1b\[[0-9;]*m', '')
        $result = @{ code = $code; text = $text }
        if ($code -eq 0 -or $try -eq $Tries) { break }
        Start-Sleep -Seconds (3 * $try)
    }
    return $result
}
# Does the key answer? The number of our approved programmes, or -1 (read-only call).
function Test-Key {
    $oldEnc = $null
    try { $oldEnc = [Console]::OutputEncoding; [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { }
    $env:GW_AT_TOKEN = $script:token
    try {
        $na = @((Join-Path (Join-Path $repo 'tools') 'adtraction-feed.mjs'), 'programs', '--markets', $Market.ToUpperInvariant(), '--channel', $Channel)
        if ($Base) { $na += @('--base', $Base) }
        $o = @(& node @na | ForEach-Object { [string]$_ })
    } finally {
        $env:GW_AT_TOKEN = $null
        if ($oldEnc) { try { [Console]::OutputEncoding = $oldEnc } catch { } }
    }
    $n = @($o | Where-Object { $_.StartsWith("PROGRAM`t") }).Count
    if ($n -gt 0) { return $n }
    foreach ($line in @($o | Where-Object { $_ -match '^(FAIL|ERROR)' } | Select-Object -First 2)) { Say ('  Απάντηση του Adtraction: {0}' -f $line) 'Yellow' }
    return -1
}
function Read-Saved {
    $sec = ConvertTo-SecureString ([System.IO.File]::ReadAllText($SecretFile).Trim())
    return ([System.Runtime.InteropServices.Marshal]::PtrToStringBSTR([System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))).Trim()
}

Say ('ΚΛΕΙΔΙ ADTRACTION - {0} - {1}' -f $(if ($Apply) { 'ΑΛΛΑΓΗ (με έγκριση)' } else { 'ΜΟΝΟ ΑΝΑΓΝΩΣΗ (δεν αλλάζει τίποτα)' }), (Get-Date -Format 'yyyy-MM-dd HH:mm')) 'Cyan'
Say ('Υπολογιστής: {0}' -f $env:COMPUTERNAME)
if ($Base -and $Base -notmatch '^http://127\.0\.0\.1:\d{2,5}$') { Say 'Μη αναμενόμενη διεύθυνση του Adtraction.' 'Magenta'; Finish 2 }
if ($KeyFromFile -and -not $Base) { Say 'Το -KeyFromFile είναι μόνο για τις δοκιμές.' 'Magenta'; Finish 2 }
if ($Market -notmatch '^[A-Za-z]{2}$') { Say 'Λάθος -Market (π.χ. GB).' 'Magenta'; Finish 2 }
if (-not $Channel -and (Test-Path -LiteralPath $ChannelFile)) { $Channel = ([System.IO.File]::ReadAllText($ChannelFile)).Trim() }
if ($Channel -notmatch '^\d{3,12}$') { Say 'Λείπει το -Channel (ο αριθμός του site μας στο Adtraction).' 'Magenta'; Finish 2 }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Say 'Δεν βρήκα το Node.js σε αυτόν τον υπολογιστή. Δεν άλλαξε τίποτα.' 'Magenta'; Finish 3 }

# 1. Everything that could fail is checked before the old key goes.
$script:folder = Join-Path ([System.IO.Path]::GetTempPath()) ('gw-atkey-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Path $script:folder -Force | Out-Null
$who = Invoke-Wrangler 'whoami'
if ($who.text -notmatch '(?i)associated with the email|you are logged in') { Say 'Το wrangler δεν είναι συνδεδεμένο στο Cloudflare. Δεν άλλαξε τίποτα: ΜΗ σβήσεις το παλιό κλειδί.' 'Magenta'; Finish 4 }
Say 'Cloudflare login: ΕΝΤΑΞΕΙ' 'Cyan'
$sl = Invoke-Wrangler ('secret list --name {0}' -f $Worker)
if ($sl.code -ne 0 -or $sl.text -notmatch ('"{0}"' -f $SecretName)) { Say ('Δεν βρήκα το μυστικό {0} στον Worker {1}. Δεν άλλαξε τίποτα: ΜΗ σβήσεις το παλιό κλειδί.' -f $SecretName, $Worker) 'Magenta'; Finish 5 }
Say ('Worker {0} (μέτρηση πωλήσεων), μυστικό {1}: ΕΝΤΑΞΕΙ' -f $Worker, $SecretName) 'Cyan'

Say ''
Say 'Τι θα γίνει:'
if ($UseSaved) {
    if (-not (Test-Path -LiteralPath $SecretFile)) { Say 'Δεν υπάρχει φυλαγμένο κλειδί σε αυτόν τον υπολογιστή. Δεν άλλαξε τίποτα.' 'Magenta'; Finish 6 }
    Say '  - Το κλειδί που είναι ήδη φυλαγμένο εδώ πάει και στη μέτρηση πωλήσεων. Στο Adtraction δεν αλλάζει τίποτα.'
} else {
    Say '  - Σβήνεις εσύ το παλιό κλειδί στο Adtraction, φτιάχνεις το νέο και το επικολλάς εδώ (δεν θα φαίνεται).'
    Say '  - Το νέο κλειδί δοκιμάζεται, φυλάγεται κρυπτογραφημένο εδώ και πάει και στη μέτρηση πωλήσεων.'
    Say '  - Ο άλλος υπολογιστής (laptop) δεν θα μπορεί πια να κατεβάσει feeds του Adtraction.'
}
Say '  - Κανένα site και καμία βάση δεν αλλάζει.'
if (-not $Apply) { Say ''; Say 'Μόνο ανάγνωση: δεν άλλαξε τίποτα.' 'Cyan'; Say ('Η φράση έγκρισης: {0}' -f $Phrase); Finish 0 }
if (-not (Confirm-Approval $Phrase)) { Say 'Δεν δόθηκε έγκριση: δεν άλλαξε τίποτα. ΜΗ σβήσεις το παλιό κλειδί.' 'Yellow'; Finish 1 }

# 2. The key.
$count = -1
if ($UseSaved) {
    try { $script:token = Read-Saved } catch { $script:token = '' }
    if ($script:token -match '^[A-Za-z0-9_-]{16,128}$') { $count = Test-Key }
    if ($count -lt 1) { Say 'Το φυλαγμένο κλειδί δεν απαντά στο Adtraction. Δεν άλλαξε τίποτα.' 'Magenta'; Finish 6 }
} else {
    Write-Host ''
    Write-Host 'ΤΩΡΑ, στο Adtraction (Settings > API):' -ForegroundColor Yellow
    Write-Host '  1. Οι τρεις τελείες δίπλα στο παλιό κλειδί > Delete, και επιβεβαίωση.'
    Write-Host '  2. Create API key.'
    Write-Host '  3. Copy API key. ΜΗΝ κλείσεις το παράθυρο ακόμα.'
    Write-Host ('  Σελίδα: {0}' -f $Page)
    for ($i = 1; $i -le 3 -and $count -lt 1; $i++) {
        Write-Host ''
        if ($KeyFromFile) { $typed = [System.IO.File]::ReadAllText($KeyFromFile).Trim() }
        else {
            try { $Host.UI.RawUI.FlushInputBuffer() } catch { }
            $cs = Read-Host ('Επικόλλησε εδώ το ΝΕΟ κλειδί και πάτα Enter (δεν θα φαίνεται, προσπάθεια {0} από 3)' -f $i) -AsSecureString
            $typed = ([System.Runtime.InteropServices.Marshal]::PtrToStringBSTR([System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($cs))).Trim()
        }
        if ($typed -notmatch '^[A-Za-z0-9_-]{16,128}$') { Say 'Αυτό δεν μοιάζει με κλειδί του Adtraction.' 'Yellow'; continue }
        $script:token = $typed
        $count = Test-Key
        if ($count -lt 1) { Say 'Το κλειδί δεν απάντησε στο Adtraction.' 'Yellow' }
    }
    if ($count -lt 1) {
        Say 'Δεν πήρα κλειδί που δουλεύει. Εδώ δεν φυλάχτηκε τίποτα.' 'Magenta'
        Say 'Αν έσβησες ήδη το παλιό, η μέτρηση πωλήσεων του Adtraction είναι σταματημένη: ξανατρέξε την ίδια εντολή, σβήσε και το νέο και φτιάξε άλλο.' 'Magenta'
        Finish 1
    }
    $dir = Split-Path -Parent $SecretFile
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    [System.IO.File]::WriteAllText($SecretFile, (ConvertFrom-SecureString (ConvertTo-SecureString $script:token -AsPlainText -Force)), [System.Text.Encoding]::ASCII)
    if ((Read-Saved) -cne $script:token) { throw 'the saved key does not read back' }
    [System.IO.File]::WriteAllText($ChannelFile, $Channel, [System.Text.Encoding]::ASCII)
}
Say ('Το κλειδί απαντά: {0} εγκεκριμένα προγράμματα ({1}).' -f $count, $Market.ToUpperInvariant()) 'Cyan'
Say 'Το κλειδί είναι φυλαγμένο κρυπτογραφημένο σε αυτόν τον υπολογιστή (δεν γράφεται πουθενά).' 'Cyan'

# 3. The Worker.
$put = Invoke-Wrangler ('secret put {0} --name {1}' -f $SecretName, $Worker) $script:token
if ($put.code -ne 0) {
    foreach ($line in @($put.text -split "`n" | Select-Object -Last 6)) { Say ('  ' + $line) }
    Say '🔴 ΠΡΟΒΛΗΜΑ: το κλειδί είναι εδώ, αλλά ΔΕΝ πήγε στη μέτρηση πωλήσεων. Στείλε την αναφορά στο Claude (συνέχεια με -UseSaved).' 'Magenta'
    Finish 12
}
Say ('Το κλειδί πήγε και στη μέτρηση πωλήσεων ({0}).' -f $Worker) 'Cyan'
Say ''
Say '🟢 ΕΤΟΙΜΟ: το νέο κλειδί Adtraction είναι και στα δύο σημεία. Κανένα site δεν άλλαξε.' 'Cyan'
Finish 0
