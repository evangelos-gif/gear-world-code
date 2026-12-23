<#
.SYNOPSIS
  Gear World app - puts the app code on this PC and starts it for the phone (Expo Go). Read-only unless -Apply.

.DESCRIPTION
  Without -Apply (READ-ONLY): checks Node.js and npm, and shows where the app would go
  (<home>\gear-world-app\mobile). Nothing is changed.

  With -Apply and the phrase ΕΓΚΡΙΝΩ GEAR WORLD APP SETUP:
    1. If the folder already exists, it is first moved to <home>\gear-world-app\backups\mobile-<time> (backup).
    2. Copies the app code from this repo version and installs its packages (npm ci, only inside that folder).
    3. Starts the app server (Expo). A QR code appears: scan it with Expo Go (Android) or the Camera (iPhone).
       Stop it with Ctrl+C. Nothing is published: the app runs only on your phone, from this PC.
  It never touches the Hub, the sites, Cloudflare, D1 or the stores.

  -InstallNode with the phrase ΕΓΚΡΙΝΩ NODE LTS installs the current Node.js LTS with winget (only if Node.js is too old).
  -StartOnly starts the app server again from the existing folder (nothing is copied or installed).
  -Status (READ-ONLY) shows the latest iPhone builds in the Expo cloud (waiting, building, ready or failed) and the
    latest uploads to the stores. It starts, sends and changes nothing; it needs no approval phrase.
  -SubmitIos with the phrase ΕΓΚΡΙΝΩ GEAR WORLD IOS TESTFLIGHT (-IosApprove) sends the latest READY iPhone build again
    to TestFlight (for example after Apple answered the first upload with a server error). Nothing is rebuilt and
    nothing becomes public. It may ask in this window for the Apple account sign-in and the 2FA code.
  -BuildApk with the phrase ΕΓΚΡΙΝΩ GEAR WORLD APP BUILD (-BuildApprove) starts a test APK build in the Expo cloud
    (EAS Build, profile "preview", account in app.json) and reports the link to install it on the phone.
    Nothing is sent to Google Play or the App Store. Works together with -Apply (fresh copy first) or on its own.
  -BuildIos with the phrase ΕΓΚΡΙΝΩ GEAR WORLD IOS TESTFLIGHT (-IosApprove) builds the iPhone app in the Expo cloud
    (profile "production") and uploads it to TestFlight, Apple's private testing area (not the public App Store).
    It asks in this window for the Apple account sign-in and the 2FA code; they are never written to the report.
  -BuildAab with the phrase ΕΓΚΡΙΝΩ GEAR WORLD PLAY BUILD (-PlayApprove) builds the file for Google Play (AAB) in the
    Expo cloud (profile "production"), waits until it is ready, downloads it to <home>\gear-world-app\play and opens
    that folder. Nothing is sent to Google Play: the file is uploaded by hand in Play Console (closed testing).
    With -BuildIos too, the AAB starts first and the iPhone build runs while it is being made.
  -PublishUpdate with the phrase ΕΓΚΡΙΝΩ GEAR WORLD APP UPDATE (-UpdateApprove) sends the app's code of this repo
    version to the phones that already have the same app version (EAS Update, channel "production", Android), without a
    new store review. It always comes with -Apply, so what is sent is exactly this version. Phones get it the next time
    the app opens and show it from the following opening. Only code and texts can change this way, never the store
    version, permissions or native parts.
  -UndoUpdate with the phrase ΕΓΚΡΙΝΩ GEAR WORLD APP UPDATE UNDO (-UpdateApprove) takes the phones back to the code
    that came inside their store version (EAS Update roll back to embedded, same version and channel).
  The phone connects through an ngrok tunnel (works on any network). -Lan uses the local Wi-Fi instead.

  Report: <home>\gear-world-reports\GW_APP_DEV_<time>.txt (also copied to the clipboard)
#>
param(
    [switch]$Apply,
    [string]$Approve = '',
    [switch]$InstallNode,
    [switch]$StartOnly,
    [switch]$Status,
    [switch]$SubmitIos,
    [switch]$BuildApk,
    [string]$BuildApprove = '',
    [switch]$BuildIos,
    [string]$IosApprove = '',
    [switch]$BuildAab,
    [string]$PlayApprove = '',
    [switch]$PublishUpdate,
    [switch]$UndoUpdate,
    [string]$UpdateApprove = '',
    [switch]$Lan,
    [string]$Target = '',
    [string]$OutDir = '',
    [switch]$SkipNodeCheck,
    [switch]$SkipInstall,
    [switch]$NoStart,
    [switch]$NoClipboard,
    [switch]$NoOpen
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$Phrase = 'ΕΓΚΡΙΝΩ GEAR WORLD APP SETUP'
$NodePhrase = 'ΕΓΚΡΙΝΩ NODE LTS'
$BuildPhrase = 'ΕΓΚΡΙΝΩ GEAR WORLD APP BUILD'
$IosPhrase = 'ΕΓΚΡΙΝΩ GEAR WORLD IOS TESTFLIGHT'
$PlayPhrase = 'ΕΓΚΡΙΝΩ GEAR WORLD PLAY BUILD'
$UpdatePhrase = 'ΕΓΚΡΙΝΩ GEAR WORLD APP UPDATE'
$UndoPhrase = 'ΕΓΚΡΙΝΩ GEAR WORLD APP UPDATE UNDO'
$source = Join-Path (Join-Path $repo 'app') 'mobile'
if (-not $Target) { $Target = Join-Path (Join-Path $HOME 'gear-world-app') 'mobile' }
if (-not $OutDir) { $OutDir = Join-Path $HOME 'gear-world-reports' }
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$Skip = @('node_modules', '.expo', 'dist', 'web-build')

$L = New-Object System.Collections.Generic.List[string]
function Say([string]$text, [string]$color = '') {
    $L.Add($text)
    if ($color) { Write-Host $text -ForegroundColor $color } else { Write-Host $text }
}

function Save-Report {
    if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
    $file = Join-Path $OutDir ('GW_APP_DEV_{0}.txt' -f $stamp)
    $text = $L -join "`r`n"
    [System.IO.File]::WriteAllText($file, $text, (New-Object System.Text.UTF8Encoding($true)))
    if (-not $NoClipboard) { try { Set-Clipboard -Value $text } catch { } }
    Write-Host ''
    Write-Host ('Η αναφορά γράφτηκε: {0}' -f $file)
    if (-not $NoClipboard) { Write-Host 'Αντιγράφηκε στο πρόχειρο. Πήγαινε στη συζήτηση με το Claude «5 · Εφαρμογή» και πάτα Ctrl+V.' -ForegroundColor Green }
}

function Finish([int]$code) { Save-Report; exit $code }

function Normalize-Phrase([string]$s) {
    $d = ([string]$s).Normalize([System.Text.NormalizationForm]::FormD)
    $sb = New-Object System.Text.StringBuilder
    foreach ($ch in $d.ToCharArray()) {
        if ([System.Globalization.CharUnicodeInfo]::GetUnicodeCategory($ch) -ne [System.Globalization.UnicodeCategory]::NonSpacingMark) { [void]$sb.Append($ch) }
    }
    $t = ($sb.ToString().ToUpperInvariant() -replace '\s+', ' ').Trim()
    return ($t -replace '^EGKRINO ', 'ΕΓΚΡΙΝΩ ')
}

function Confirm-Approval([string]$phrase, [string]$given) {
    $typed = $given
    if (-not $typed) {
        Write-Host ''
        Write-Host ('Για να συνεχίσω, γράψε ακριβώς: {0}' -f $phrase) -ForegroundColor Yellow
        Write-Host '(ή πάτα Enter για να σταματήσω χωρίς αλλαγές)'
        $typed = Read-Host 'Έγκριση'
    }
    return ((Normalize-Phrase $typed) -eq (Normalize-Phrase $phrase))
}

# Expo needs Node.js 22.13+ or 24.3+ (or 26+). Returns @{ ok; text }.
function Test-Node {
    $cmd = Get-Command node -ErrorAction SilentlyContinue
    if (-not $cmd) { return @{ ok = $false; text = 'δεν βρέθηκε' } }
    $v = ([string](& node --version)).Trim()
    $m = [regex]::Match($v, '^v(\d+)\.(\d+)')
    if (-not $m.Success) { return @{ ok = $false; text = $v } }
    $major = [int]$m.Groups[1].Value; $minor = [int]$m.Groups[2].Value
    $ok = ($major -eq 22 -and $minor -ge 13) -or ($major -eq 24 -and $minor -ge 3) -or ($major -ge 26)
    return @{ ok = $ok; text = $v }
}

function Get-LanIp {
    try {
        $ips = @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction Stop | Where-Object { $_.IPAddress -notmatch '^(127\.|169\.254\.)' -and $_.PrefixOrigin -ne 'WellKnown' } | Select-Object -ExpandProperty IPAddress)
        if ($ips.Count -gt 0) { return $ips[0] }
    } catch { }
    return ''
}

function Copy-App([string]$from, [string]$to) {
    $base = (Resolve-Path -LiteralPath $from).Path.TrimEnd('\', '/')
    $n = 0
    foreach ($f in (Get-ChildItem -LiteralPath $from -Recurse -File -Force)) {
        $rel = $f.FullName.Substring($base.Length + 1)
        $first = ($rel -split '[\\/]')[0]
        if ($Skip -contains $first) { continue }
        $dest = Join-Path $to $rel
        $dd = Split-Path -Parent $dest
        if (-not (Test-Path -LiteralPath $dd)) { New-Item -ItemType Directory -Path $dd -Force | Out-Null }
        Copy-Item -LiteralPath $f.FullName -Destination $dest -Force
        $n++
    }
    return $n
}

# READ-ONLY: the latest iPhone builds in the Expo cloud and the latest store uploads. Starts, sends and changes nothing.
function Show-Status([string]$dir) {
    Say ''
    Say 'Κατάσταση στο Expo (μόνο ανάγνωση: δεν ξεκινά, δεν στέλνει και δεν αλλάζει τίποτα).' 'Cyan'
    $proj = Get-EasProject $dir
    $owner = $proj.owner; $slug = $proj.slug
    try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
    $notLoggedIn = $false
    $list = ''
    $snap = ''
    Push-Location -LiteralPath $dir
    try {
        $env:EAS_NO_VCS = '1'
        $env:EAS_PROJECT_ROOT = $dir
        $env:EXPO_NO_TELEMETRY = '1'
        $env:NO_COLOR = '1'
        $who = & npx.cmd --yes eas-cli@latest whoami
        if ($LASTEXITCODE -ne 0) {
            $notLoggedIn = $true
        } else {
            Say ('  Συνδεδεμένος στο Expo ως: {0}' -f (($who | Out-String).Trim() -split "`r?`n")[0])
            $list = (& npx.cmd --yes eas-cli@latest build:list --platform ios --limit 3 --json --non-interactive | Out-String).Trim()
            try { $snap = (& npx.cmd --yes eas-cli@latest status --non-interactive --limit 3 | Out-String).Trim() } catch { $snap = '' }
        }
    } finally {
        Pop-Location
        Remove-Item Env:\EAS_NO_VCS, Env:\EAS_PROJECT_ROOT, Env:\NO_COLOR -ErrorAction SilentlyContinue
    }
    if ($notLoggedIn) {
        Say 'Δεν είσαι συνδεδεμένος στο Expo σε αυτόν τον υπολογιστή. Στείλε αυτή την αναφορά στο Claude.' 'Red'
        Finish 4
    }
    Say ''
    Say 'Τελευταία iPhone builds:'
    $n = 0
    try {
        foreach ($b in ($list | ConvertFrom-Json)) {
            if (-not $b.id) { continue }
            $n++
            $ver = ''
            if ($b.appVersion) { $ver = [string]$b.appVersion }
            if ($b.appBuildVersion) { $ver = ('{0} ({1})' -f $ver, [string]$b.appBuildVersion) }
            $st = [string]$b.status
            $text = $st
            if ($st -eq 'NEW' -or $st -eq 'IN_QUEUE') {
                $text = 'ΠΕΡΙΜΕΝΕΙ σε ουρά στο Expo'
                if ($b.queuePosition) { $text += (', θέση {0}' -f [string]$b.queuePosition) }
                if ($b.estimatedWaitTimeLeftSeconds) { $text += (', περίπου {0} λεπτά ακόμα' -f [math]::Ceiling([double]$b.estimatedWaitTimeLeftSeconds / 60)) }
            } elseif ($st -eq 'IN_PROGRESS') {
                $text = 'ΧΤΙΖΕΤΑΙ τώρα (συνήθως 15-30 λεπτά)'
            } elseif ($st -eq 'FINISHED') {
                $text = 'ΕΤΟΙΜΟ: ανεβαίνει μόνο του στο TestFlight (στο App Store Connect φαίνεται σε 10-30 λεπτά)'
            } elseif ($st -eq 'ERRORED') {
                $text = 'ΑΠΕΤΥΧΕ'
                if ($b.error -and $b.error.message) { $text += (': {0}' -f [string]$b.error.message) }
            } elseif ($st -eq 'CANCELED') {
                $text = 'ΑΚΥΡΩΘΗΚΕ'
            }
            Say ('  {0}  {1}  [{2}]' -f $ver, $text, $st) $(if ($st -eq 'ERRORED') { 'Red' } elseif ($st -eq 'FINISHED') { 'Green' } else { 'Yellow' })
            if ($b.createdAt) { Say ('    Ξεκίνησε: {0}' -f [string]$b.createdAt) }
            Say ('    Link: https://expo.dev/accounts/{0}/projects/{1}/builds/{2}' -f $owner, $slug, [string]$b.id)
        }
    } catch { }
    if ($n -eq 0) { Say '  (δεν βρέθηκαν builds ή δεν διαβάστηκε η απάντηση του Expo)' 'Yellow' }
    if ($snap) {
        Say ''
        Say 'Σύνοψη του Expo (builds και αποστολές στα stores):'
        foreach ($line in ($snap -split "`r?`n")) {
            $clean = ($line -replace '\x1b\[[0-9;]*[A-Za-z]', '').TrimEnd()
            if ($clean) { Say ('  ' + $clean) }
        }
    }
}

# Sends the latest finished iPhone build to TestFlight again (no new build). Asks for the iPhone phrase first.
function Submit-Ios([string]$dir) {
    Say ''
    Say 'iPhone: νέα αποστολή του έτοιμου build στο TestFlight (χωρίς νέο build).' 'Cyan'
    $proj = Get-EasProject $dir
    $owner = $proj.owner; $slug = $proj.slug
    $notLoggedIn = $false
    $list = ''
    Push-Location -LiteralPath $dir
    try {
        $env:EAS_NO_VCS = '1'
        $env:EAS_PROJECT_ROOT = $dir
        $env:EXPO_NO_TELEMETRY = '1'
        $who = & npx.cmd --yes eas-cli@latest whoami
        if ($LASTEXITCODE -ne 0) { $notLoggedIn = $true }
        else { $list = (& npx.cmd --yes eas-cli@latest build:list --platform ios --status finished --limit 1 --json --non-interactive | Out-String).Trim() }
    } finally {
        Pop-Location
        Remove-Item Env:\EAS_NO_VCS, Env:\EAS_PROJECT_ROOT -ErrorAction SilentlyContinue
    }
    if ($notLoggedIn) {
        Say 'Δεν είσαι συνδεδεμένος στο Expo σε αυτόν τον υπολογιστή. Στείλε αυτή την αναφορά στο Claude.' 'Red'
        Finish 4
    }
    $build = $null
    try { foreach ($b in ($list | ConvertFrom-Json)) { if ($b.id) { $build = $b; break } } } catch { $build = $null }
    if (-not $build) { Say 'Δεν βρήκα έτοιμο iPhone build στο Expo. Στείλε αυτή την αναφορά στο Claude.' 'Red'; Finish 2 }
    $id = [string]$build.id
    if ($id -notmatch '^[0-9a-fA-F-]{36}$') { Say 'Ο αριθμός του build δεν είναι σωστός. Στείλε αυτή την αναφορά στο Claude.' 'Red'; Finish 2 }
    $ver = ('{0} ({1})' -f [string]$build.appVersion, [string]$build.appBuildVersion)
    Say ('  Build που θα σταλεί: {0}' -f $ver)
    Say ('  Link: https://expo.dev/accounts/{0}/projects/{1}/builds/{2}' -f $owner, $slug, $id)
    Say '  Πηγαίνει μόνο στο TestFlight (ιδιωτικό). ΔΕΝ γίνεται δημόσιο και ΔΕΝ στέλνεται για έλεγχο στην Apple.'
    if (-not (Confirm-Approval $IosPhrase $IosApprove)) { Say 'Δεν δόθηκε έγκριση: σταμάτησα χωρίς αλλαγές.' 'Yellow'; Finish 1 }
    Say ('Έγκριση: {0}' -f $IosPhrase) 'Green'
    Say '  Αν ρωτήσει για τον λογαριασμό Apple: Y, το email του Apple Account, ο κωδικός και ο κωδικός 6 ψηφίων, μόνο σε αυτό το παράθυρο.'
    Say '  Η αποστολή παίρνει συνήθως 5-15 λεπτά. Άφησε το παράθυρο ανοιχτό μέχρι να τελειώσει.'
    Push-Location -LiteralPath $dir
    try {
        $env:EAS_NO_VCS = '1'
        $env:EAS_PROJECT_ROOT = $dir
        $env:EXPO_NO_TELEMETRY = '1'
        Write-Host ''
        & npx.cmd --yes eas-cli@latest submit --platform ios --id $id --profile production --wait
        $code = $LASTEXITCODE
    } finally {
        Pop-Location
        Remove-Item Env:\EAS_NO_VCS, Env:\EAS_PROJECT_ROOT -ErrorAction SilentlyContinue
    }
    Say ''
    if ($code -ne 0) {
        Say ('Η αποστολή στο TestFlight δεν πέτυχε (κωδικός {0}). Στείλε την αναφορά και μια φωτογραφία της οθόνης στο Claude.' -f $code) 'Red'
        Say ('  Λίστα αποστολών: https://expo.dev/accounts/{0}/projects/{1}/submissions' -f $owner, $slug)
        Finish 9
    }
    Say ('Το iPhone build {0} στάλθηκε στο TestFlight.' -f $ver) 'Green'
    Say '  Σε 10-30 λεπτά φαίνεται στο App Store Connect: https://appstoreconnect.apple.com/apps  ->  Gear World  ->  TestFlight.'
    Say '  Η Apple στέλνει και email όταν ολοκληρωθεί η επεξεργασία.'
}

function Start-Expo([string]$dir) {
    Say ''
    Say 'Ξεκινάω την εφαρμογή (Expo). Σε λίγο εμφανίζεται ένα QR code.' 'Cyan'
    Say '  Android: άνοιξε το Expo Go και πάτα «Scan QR code».'
    Say '  iPhone: άνοιξε την Κάμερα και σκάναρε το QR code.'
    Say '  Η σύνδεση περνά από tunnel (ngrok), οπότε δουλεύει με οποιοδήποτε Wi-Fi ή δεδομένα κινητού.'
    Say '  Για να σταματήσει: Ctrl+C σε αυτό το παράθυρο.'
    Save-Report
    try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
    Push-Location -LiteralPath $dir
    try {
        $env:EXPO_NO_TELEMETRY = '1'
        if ($Lan) { & npx.cmd expo start --lan } else { & npx.cmd expo start --tunnel ngrok }
    } finally { Pop-Location }
}

function Read-AppJson([string]$dir) {
    $f = Join-Path $dir 'app.json'
    if (-not (Test-Path -LiteralPath $f)) { return $null }
    try { return ([System.IO.File]::ReadAllText($f) | ConvertFrom-Json).expo } catch { return $null }
}

# The Expo project of the app folder: owner and slug from app.json; stops if the link to Expo (projectId) is missing.
function Get-EasProject([string]$dir) {
    $app = Read-AppJson $dir
    $projectId = ''
    if ($app -and $app.extra -and $app.extra.eas) { $projectId = [string]$app.extra.eas.projectId }
    if (-not $projectId) { Say 'Λείπει η σύνδεση με το έργο Expo (projectId στο app.json). Στείλε αυτή την αναφορά στο Claude.' 'Red'; Finish 2 }
    # From 1.0.2 the app gets updates from Expo: an app.json without their address would build an app that never updates.
    if ($app.updates -and -not $app.updates.url) { Say 'Λείπει η διεύθυνση ενημερώσεων (updates.url) στο app.json. Τρέξε ξανά την εντολή με -Apply και στείλε αυτή την αναφορά στο Claude.' 'Red'; Finish 2 }
    return @{ owner = [string]$app.owner; slug = [string]$app.slug }
}

function First-BuildId([string]$text) {
    $id = ''
    try { foreach ($b in ($text | ConvertFrom-Json)) { if ($b.id) { $id = [string]$b.id; break } } } catch { $id = '' }
    if (-not $id) { $m = [regex]::Match($text, '"id"\s*:\s*"([0-9a-fA-F-]{36})"'); if ($m.Success) { $id = $m.Groups[1].Value } }
    return $id
}

# Test APK in the Expo cloud (EAS Build, profile "preview"). Approval is checked by the caller.
function Build-Apk([string]$dir) {
    Say ''
    Say 'Νέο APK για δοκιμή (EAS Build, προφίλ preview).' 'Cyan'
    $proj = Get-EasProject $dir
    $owner = $proj.owner; $slug = $proj.slug
    Say ('  Λογαριασμός Expo: {0}, έργο: {1}. Το build γίνεται στο cloud του Expo (περίπου 10-20 λεπτά).' -f $owner, $slug)
    Say '  ΔΕΝ στέλνεται τίποτα στο Google Play ή στο App Store. Το Hub και τα sites δεν αλλάζουν.'
    Push-Location -LiteralPath $dir
    $notLoggedIn = $false
    try {
        $env:EAS_NO_VCS = '1'
        $env:EAS_PROJECT_ROOT = $dir
        $env:EXPO_NO_TELEMETRY = '1'
        $who = & npx.cmd --yes eas-cli@latest whoami
        $whoCode = $LASTEXITCODE
        if ($whoCode -ne 0) {
            $notLoggedIn = $true
        } else {
            Say ('  Συνδεδεμένος στο Expo ως: {0}' -f (($who | Out-String).Trim() -split "`r?`n")[0])
            Say '  Ανεβαίνει ο κώδικας και ξεκινά το build. Περίμενε μέχρι να ξαναεμφανιστεί η γραμμή εντολών...'
            $out = & npx.cmd --yes eas-cli@latest build --platform android --profile preview --non-interactive --no-wait --json
            $code = $LASTEXITCODE
        }
    } finally {
        Pop-Location
        Remove-Item Env:\EAS_NO_VCS, Env:\EAS_PROJECT_ROOT -ErrorAction SilentlyContinue
    }
    if ($notLoggedIn) {
        Say 'Δεν είσαι συνδεδεμένος στο Expo σε αυτόν τον υπολογιστή. Στείλε αυτή την αναφορά στο Claude για την εντολή σύνδεσης.' 'Red'
        Finish 4
    }
    $text = ($out | Out-String).Trim()
    if ($code -ne 0) {
        Say ('Το build δεν ξεκίνησε (κωδικός {0}). Στείλε την αναφορά και ό,τι γράφει η οθόνη στο Claude.' -f $code) 'Red'
        if ($text) { Say $text }
        Finish 9
    }
    $id = First-BuildId $text
    if (-not $id) {
        Say 'Το build στάλθηκε, αλλά δεν διάβασα τον αριθμό του. Δες τη λίστα builds:' 'Yellow'
        Say ('  https://expo.dev/accounts/{0}/projects/{1}/builds' -f $owner, $slug)
        return
    }
    $link = 'https://expo.dev/accounts/{0}/projects/{1}/builds/{2}' -f $owner, $slug, $id
    Say ''
    Say 'Το build ξεκίνησε.' 'Green'
    Say ('  Link του build: {0}' -f $link)
    Say '  Σε 10-20 λεπτά άνοιξε αυτό το link στο κινητό Android, πάτα «Install» και μετά άνοιξε το αρχείο που κατέβηκε.'
    Say '  Το νέο APK εγκαθίσταται πάνω από παλιό δοκιμαστικό APK (μένουν οι ρυθμίσεις σου).'
    Say '  ΠΡΟΣΟΧΗ: αν η εφαρμογή στο κινητό είναι από το Google Play (κλειστή δοκιμή), το APK δεν μπαίνει από πάνω'
    Say '  (άλλη υπογραφή). Μην τη σβήσεις για να το δοκιμάσεις: δοκίμασέ το σε άλλο Android ή ρώτα το Claude.'
}

# iPhone app: EAS Build (profile "production") in the Expo cloud, then EAS Submit uploads it to TestFlight
# (App Store Connect, private testing). Interactive on purpose: Apple sign-in and 2FA are typed in this window
# and are never captured. Approval is checked by the caller.
function Build-Ios([string]$dir) {
    Say ''
    Say 'iPhone: build και ανέβασμα στο TestFlight.' 'Cyan'
    $proj = Get-EasProject $dir
    $owner = $proj.owner; $slug = $proj.slug
    Say ('  Λογαριασμός Expo: {0}, έργο: {1}. Το build γίνεται στο cloud του Expo (περίπου 15-30 λεπτά) και μετά ανεβαίνει μόνο του στο TestFlight.' -f $owner, $slug)
    Say '  Το TestFlight είναι η ιδιωτική περιοχή δοκιμών της Apple: η εφαρμογή ΔΕΝ γίνεται δημόσια στο App Store.'
    Say '  Τι θα σε ρωτήσει (απαντάς σε αυτό το παράθυρο):'
    Say '    "Do you want to log in to your Apple account?"  ->  Y'
    Say '    "Apple ID"  ->  το email του Apple Account σου'
    Say '    "Password"  ->  ο κωδικός του (δεν φαίνεται όσο γράφεις, είναι κανονικό)'
    Say '    κωδικός 6 ψηφίων  ->  αυτός που εμφανίζεται στη συσκευή ή στο SMS σου'
    Say '    "Generate a new Apple Distribution Certificate / Provisioning Profile / App Store Connect API Key?"  ->  Y'
    Say '    σε ό,τι άλλο ρωτήσει  ->  Enter (η προτεινόμενη απάντηση)'
    Say '  Ο κωδικός πηγαίνει μόνο στην Apple: δεν γράφεται στην αναφορά και δεν τον βλέπει το Claude.'
    Push-Location -LiteralPath $dir
    $notLoggedIn = $false
    try {
        $env:EAS_NO_VCS = '1'
        $env:EAS_PROJECT_ROOT = $dir
        $env:EXPO_NO_TELEMETRY = '1'
        $who = & npx.cmd --yes eas-cli@latest whoami
        if ($LASTEXITCODE -ne 0) {
            $notLoggedIn = $true
        } else {
            Say ('  Συνδεδεμένος στο Expo ως: {0}' -f (($who | Out-String).Trim() -split "`r?`n")[0])
            Write-Host ''
            & npx.cmd --yes eas-cli@latest build --platform ios --profile production --auto-submit --no-wait
            $code = $LASTEXITCODE
            if ($code -eq 0) {
                $out = & npx.cmd --yes eas-cli@latest build:list --platform ios --limit 1 --json --non-interactive
            }
        }
    } finally {
        Pop-Location
        Remove-Item Env:\EAS_NO_VCS, Env:\EAS_PROJECT_ROOT -ErrorAction SilentlyContinue
    }
    if ($notLoggedIn) {
        Say 'Δεν είσαι συνδεδεμένος στο Expo σε αυτόν τον υπολογιστή. Στείλε αυτή την αναφορά στο Claude για την εντολή σύνδεσης.' 'Red'
        Finish 4
    }
    if ($code -ne 0) {
        Say ('Το iPhone build δεν ξεκίνησε (κωδικός {0}). Στείλε την αναφορά και μια φωτογραφία της οθόνης στο Claude.' -f $code) 'Red'
        Finish 9
    }
    $id = First-BuildId (($out | Out-String).Trim())
    Say ''
    Say 'Το iPhone build ξεκίνησε και θα ανέβει μόνο του στο TestFlight.' 'Green'
    if ($id) { Say ('  Link του build: https://expo.dev/accounts/{0}/projects/{1}/builds/{2}' -f $owner, $slug, $id) }
    else { Say ('  Λίστα builds: https://expo.dev/accounts/{0}/projects/{1}/builds' -f $owner, $slug) }
    Say '  Σε 30-60 λεπτά θα το δεις στο App Store Connect: https://appstoreconnect.apple.com/apps  ->  Gear World  ->  TestFlight.'
    Say '  Η Apple στέλνει και email όταν ολοκληρωθεί η επεξεργασία.'
}

# A JSON answer of eas-cli, or $null. Takes the part between the first "{" and the last "}" if other text came with it.
function Read-EasJson([string]$text) {
    try { return ($text | ConvertFrom-Json) } catch { }
    $a = $text.IndexOf('{'); $b = $text.LastIndexOf('}')
    if ($a -ge 0 -and $b -gt $a) { try { return ($text.Substring($a, $b - $a + 1) | ConvertFrom-Json) } catch { } }
    return $null
}

# Google Play file (AAB): EAS Build, profile "production" (Android App Bundle), started without waiting, so the
# iPhone build can run meanwhile. Nothing is sent to Google Play. Returns the build number. Approval is checked by the caller.
function Start-Aab([string]$dir) {
    Say ''
    Say 'Google Play: αρχείο AAB (EAS Build, προφίλ production).' 'Cyan'
    $proj = Get-EasProject $dir
    Say ('  Λογαριασμός Expo: {0}, έργο: {1}. Το build γίνεται στο cloud του Expo (περίπου 15-30 λεπτά).' -f $proj.owner, $proj.slug)
    Say '  ΔΕΝ στέλνεται τίποτα στο Google Play: το αρχείο το ανεβάζουμε μαζί στο Play Console, με δική του φράση.'
    Push-Location -LiteralPath $dir
    $notLoggedIn = $false
    $code = 0
    $out = $null
    try {
        $env:EAS_NO_VCS = '1'
        $env:EAS_PROJECT_ROOT = $dir
        $env:EXPO_NO_TELEMETRY = '1'
        $who = & npx.cmd --yes eas-cli@latest whoami
        if ($LASTEXITCODE -ne 0) {
            $notLoggedIn = $true
        } else {
            Say ('  Συνδεδεμένος στο Expo ως: {0}' -f (($who | Out-String).Trim() -split "`r?`n")[0])
            Say '  Ανεβαίνει ο κώδικας και ξεκινά το build...'
            $out = & npx.cmd --yes eas-cli@latest build --platform android --profile production --non-interactive --no-wait --json
            $code = $LASTEXITCODE
        }
    } finally {
        Pop-Location
        Remove-Item Env:\EAS_NO_VCS, Env:\EAS_PROJECT_ROOT -ErrorAction SilentlyContinue
    }
    if ($notLoggedIn) {
        Say 'Δεν είσαι συνδεδεμένος στο Expo σε αυτόν τον υπολογιστή. Στείλε αυτή την αναφορά στο Claude για την εντολή σύνδεσης.' 'Red'
        Finish 4
    }
    $text = ($out | Out-String).Trim()
    if ($code -ne 0) {
        Say ('Το build για το Google Play δεν ξεκίνησε (κωδικός {0}). Στείλε την αναφορά και ό,τι γράφει η οθόνη στο Claude.' -f $code) 'Red'
        if ($text) { Say $text }
        Finish 9
    }
    $id = First-BuildId $text
    if (-not $id) {
        Say 'Το build στάλθηκε, αλλά δεν διάβασα τον αριθμό του. Στείλε την αναφορά στο Claude. Λίστα builds:' 'Yellow'
        Say ('  https://expo.dev/accounts/{0}/projects/{1}/builds' -f $proj.owner, $proj.slug)
        Finish 9
    }
    Say ('  Link του build: https://expo.dev/accounts/{0}/projects/{1}/builds/{2}' -f $proj.owner, $proj.slug, $id)
    return $id
}

# Waits for the Google Play build, then downloads the AAB file next to the app folder (<home>\gear-world-app\play) and
# opens that folder. Only an https link to an .aab file is accepted, and the file must be an archive (starts with "PK").
function Wait-Aab([string]$dir, [string]$id) {
    $proj = Get-EasProject $dir
    $link = 'https://expo.dev/accounts/{0}/projects/{1}/builds/{2}' -f $proj.owner, $proj.slug, $id
    Say ''
    Say 'Google Play: περιμένω να τελειώσει το AAB (ελέγχω κάθε λεπτό, έως 2 ώρες). Μην κλείσεις αυτό το παράθυρο.' 'Cyan'
    $build = $null
    $status = ''
    $started = Get-Date
    Push-Location -LiteralPath $dir
    try {
        $env:EAS_NO_VCS = '1'
        $env:EAS_PROJECT_ROOT = $dir
        $env:EXPO_NO_TELEMETRY = '1'
        $shown = ''
        while ($true) {
            $view = & npx.cmd --yes eas-cli@latest build:view $id --json
            $build = $null
            $found = Read-EasJson (($view | Out-String).Trim())
            if ($found) { $build = @($found)[0] }
            if ($build -and $build.status) { $status = [string]$build.status }
            if ($status -eq 'FINISHED' -or $status -eq 'ERRORED' -or $status -eq 'CANCELED') { break }
            if ($status -and $status -ne $shown) { Write-Host ('  {0}  {1}' -f (Get-Date -Format 'HH:mm'), $status); $shown = $status }
            if (((Get-Date) - $started).TotalMinutes -ge 120) { $status = 'TIMEOUT'; break }
            Start-Sleep -Seconds 60
        }
    } finally {
        Pop-Location
        Remove-Item Env:\EAS_NO_VCS, Env:\EAS_PROJECT_ROOT -ErrorAction SilentlyContinue
    }
    if ($status -ne 'FINISHED') {
        if ($status -eq 'TIMEOUT') { Say 'Το AAB δεν τελείωσε μέσα σε 2 ώρες. Στείλε αυτή την αναφορά στο Claude.' 'Yellow' }
        else { Say ('Το AAB δεν βγήκε (κατάσταση: {0}). Στείλε αυτή την αναφορά στο Claude.' -f $status) 'Red' }
        Say ('  Link του build: {0}' -f $link)
        Finish 9
    }
    $url = ''
    if ($build.artifacts) {
        $url = [string]$build.artifacts.buildUrl
        if (-not $url) { $url = [string]$build.artifacts.applicationArchiveUrl }
    }
    if ($url -notmatch '^https://[A-Za-z0-9.-]+/\S*\.aab(\?\S*)?$') {
        Say 'Το build τελείωσε, αλλά ο σύνδεσμός του δεν είναι αρχείο AAB: δεν κατέβασα τίποτα. Στείλε την αναφορά στο Claude.' 'Red'
        Say ('  Link του build: {0}' -f $link)
        Finish 9
    }
    $ver = ([string]$build.appVersion) -replace '[^0-9A-Za-z.]', ''
    $num = ([string]$build.appBuildVersion) -replace '[^0-9]', ''
    $playDir = Join-Path (Split-Path -Parent $dir) 'play'
    if (-not (Test-Path -LiteralPath $playDir)) { New-Item -ItemType Directory -Path $playDir -Force | Out-Null }
    $name = 'gear-world'
    if ($ver) { $name += '-' + $ver }
    if ($num) { $name += '-build' + $num }
    $file = Join-Path $playDir ($name + '-' + $stamp + '.aab')
    Say '  Κατεβαίνει το αρχείο...'
    try {
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        $ProgressPreference = 'SilentlyContinue'
        Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $file
    } catch {
        Remove-Item -LiteralPath $file -Force -ErrorAction SilentlyContinue
        Say ('Το αρχείο δεν κατέβηκε: {0}. Στείλε την αναφορά στο Claude.' -f $_.Exception.Message) 'Red'
        Say ('  Link του build: {0}' -f $link)
        Finish 9
    }
    $isZip = $false
    try {
        $fs = [System.IO.File]::OpenRead($file)
        try { $head = New-Object byte[] 2; $n = $fs.Read($head, 0, 2); $isZip = ($n -eq 2 -and $head[0] -eq 0x50 -and $head[1] -eq 0x4B) } finally { $fs.Close() }
    } catch { $isZip = $false }
    if (-not $isZip) {
        Remove-Item -LiteralPath $file -Force -ErrorAction SilentlyContinue
        Say 'Αυτό που κατέβηκε δεν είναι αρχείο AAB, οπότε το έσβησα. Στείλε την αναφορά στο Claude.' 'Red'
        Say ('  Link του build: {0}' -f $link)
        Finish 9
    }
    $mb = [math]::Round((Get-Item -LiteralPath $file).Length / 1MB, 1)
    Say ''
    Say 'Το αρχείο για το Google Play είναι έτοιμο.' 'Green'
    Say ('  Αρχείο: {0} ({1} MB)' -f $file, $mb)
    if ($ver -or $num) { Say ('  Έκδοση: {0}, build {1}' -f $ver, $num) }
    Say ('  Link του build: {0}' -f $link)
    Say '  Ο φάκελος του αρχείου άνοιξε. Δεν στάλθηκε τίποτα στο Google Play: το ανέβασμα στην κλειστή δοκιμή το κάνουμε μαζί, με δική του φράση.'
    if (-not $NoOpen) { try { Start-Process -FilePath 'explorer.exe' -ArgumentList ('/select,"{0}"' -f $file) } catch { } }
}

# EAS Update (from 1.0.2): the app's version is its runtime (expo.runtimeVersion.policy "appVersion"), so an update
# reaches only the phones with that same store version. Returns the version, or stops if the app cannot get updates.
function Get-UpdateRuntime([string]$dir) {
    $app = Read-AppJson $dir
    if (-not $app -or -not $app.updates -or -not $app.updates.url) {
        Say 'Η εφαρμογή σε αυτόν τον υπολογιστή δεν έχει διεύθυνση ενημερώσεων (updates.url). Στείλε αυτή την αναφορά στο Claude.' 'Red'
        Finish 2
    }
    $policy = ''
    if ($app.runtimeVersion -and $app.runtimeVersion.policy) { $policy = [string]$app.runtimeVersion.policy }
    $ver = ([string]$app.version) -replace '[^0-9.]', ''
    if ($policy -ne 'appVersion' -or -not $ver) {
        Say 'Το app.json δεν έχει runtimeVersion "appVersion" με έκδοση. Δεν στάλθηκε τίποτα. Στείλε αυτή την αναφορά στο Claude.' 'Red'
        Finish 2
    }
    return $ver
}

# Signs in check, then runs one eas-cli update command in the app folder and returns @{ code; text }.
function Invoke-EasUpdate([string]$dir, [string[]]$a) {
    Push-Location -LiteralPath $dir
    $notLoggedIn = $false
    $code = 0
    $out = $null
    try {
        $env:EAS_NO_VCS = '1'
        $env:EAS_PROJECT_ROOT = $dir
        $env:EXPO_NO_TELEMETRY = '1'
        $who = & npx.cmd --yes eas-cli@latest whoami
        if ($LASTEXITCODE -ne 0) {
            $notLoggedIn = $true
        } else {
            Say ('  Συνδεδεμένος στο Expo ως: {0}' -f (($who | Out-String).Trim() -split "`r?`n")[0])
            $out = & npx.cmd --yes eas-cli@latest @a
            $code = $LASTEXITCODE
        }
    } finally {
        Pop-Location
        Remove-Item Env:\EAS_NO_VCS, Env:\EAS_PROJECT_ROOT -ErrorAction SilentlyContinue
    }
    if ($notLoggedIn) {
        Say 'Δεν είσαι συνδεδεμένος στο Expo σε αυτόν τον υπολογιστή. Δεν στάλθηκε τίποτα. Στείλε αυτή την αναφορά στο Claude.' 'Red'
        Finish 4
    }
    return @{ code = $code; text = ($out | Out-String).Trim() }
}

# The group of a published update (one id for Android and iPhone together), read from eas-cli's JSON answer.
function First-UpdateGroup([string]$text) {
    $g = ''
    $found = Read-EasJson $text
    if ($found) { foreach ($u in @($found)) { if ($u.group) { $g = [string]$u.group; break } } }
    if (-not $g) { $m = [regex]::Match($text, '"group"\s*:\s*"([0-9a-fA-F-]{36})"'); if ($m.Success) { $g = $m.Groups[1].Value } }
    return $g
}

# Sends the code of this repo version to the phones with the same app version (channel "production", Android only:
# the iPhone app is not on this version yet). Approval is checked by the caller, before anything changes.
function Publish-Update([string]$dir) {
    $proj = Get-EasProject $dir
    $ver = Get-UpdateRuntime $dir
    $code = (Split-Path -Leaf $repo) -replace '^gear-world-code-', ''
    if ($code.Length -gt 8) { $code = $code.Substring(0, 8) }
    $msg = 'Gear World {0} - code {1}' -f $ver, $code
    Say ''
    Say 'Ενημέρωση από απόσταση (EAS Update), κανάλι production, Android.' 'Cyan'
    Say ('  Πάει μόνο στα κινητά με την έκδοση {0} από το Google Play. Δεν αλλάζει τίποτα στο Google Play.' -f $ver)
    Say '  Ετοιμάζεται ο κώδικας και ανεβαίνει (περίπου 3-10 λεπτά)...'
    $r = Invoke-EasUpdate $dir @('update', '--channel', 'production', '--platform', 'android', '--environment', 'production', '--message', $msg, '--non-interactive', '--json')
    if ($r.code -ne 0) {
        Say ('Η ενημέρωση δεν στάλθηκε (κωδικός {0}). Τα κινητά μένουν όπως ήταν. Στείλε την αναφορά και ό,τι γράφει η οθόνη στο Claude.' -f $r.code) 'Red'
        if ($r.text) { Say $r.text }
        Finish 9
    }
    $group = First-UpdateGroup $r.text
    Say ''
    Say ('Η ενημέρωση στάλθηκε: {0}.' -f $msg) 'Green'
    if ($group) { Say ('  Link: https://expo.dev/accounts/{0}/projects/{1}/updates/{2}' -f $proj.owner, $proj.slug, $group) }
    else { Say ('  Λίστα ενημερώσεων: https://expo.dev/accounts/{0}/projects/{1}/updates' -f $proj.owner, $proj.slug) }
    Say '  Τα κινητά την κατεβάζουν την επόμενη φορά που ανοίγει η εφαρμογή και τη δείχνουν από το μεθεπόμενο άνοιγμα.'
    Say ('  Αναίρεση (αν χρειαστεί): η ίδια εντολή με -UndoUpdate (χωρίς -Apply) και τη φράση {0}.' -f $UndoPhrase)
}

# Takes the phones with this app version back to the code inside their store version. Approval is checked by the caller.
function Undo-Update([string]$dir) {
    $proj = Get-EasProject $dir
    $ver = Get-UpdateRuntime $dir
    Say ''
    Say ('Αναίρεση ενημέρωσης: τα κινητά με την έκδοση {0} γυρίζουν στον κώδικα του Google Play (κανάλι production, Android).' -f $ver) 'Cyan'
    $r = Invoke-EasUpdate $dir @('update:roll-back-to-embedded', '--channel', 'production', '--runtime-version', $ver, '--platform', 'android', '--message', ('Gear World {0} - back to the store code' -f $ver), '--non-interactive', '--json')
    if ($r.code -ne 0) {
        Say ('Η αναίρεση δεν έγινε (κωδικός {0}). Στείλε την αναφορά και ό,τι γράφει η οθόνη στο Claude.' -f $r.code) 'Red'
        if ($r.text) { Say $r.text }
        Finish 9
    }
    Say 'Έγινε: τα κινητά γυρίζουν στον κώδικα του Google Play την επόμενη φορά που ανοίγει η εφαρμογή.' 'Green'
    Say ('  Λίστα ενημερώσεων: https://expo.dev/accounts/{0}/projects/{1}/updates' -f $proj.owner, $proj.slug)
}

# The cloud builds asked for, in this order: test APK, Google Play AAB (started), iPhone (interactive), then the AAB download.
function Run-Builds([string]$dir) {
    if ($BuildApk) { Build-Apk $dir }
    $aabId = ''
    if ($BuildAab) { $aabId = Start-Aab $dir }
    if ($BuildIos) { Build-Ios $dir }
    if ($aabId) { Wait-Aab $dir $aabId }
}

# Approvals for the cloud builds, each with its own phrase. Checked before anything changes.
function Confirm-Builds {
    if ($BuildApk) {
        if (-not (Confirm-Approval $BuildPhrase $BuildApprove)) { return $false }
        Say ('Έγκριση: {0}' -f $BuildPhrase) 'Green'
    }
    if ($BuildIos) {
        if (-not (Confirm-Approval $IosPhrase $IosApprove)) { return $false }
        Say ('Έγκριση: {0}' -f $IosPhrase) 'Green'
    }
    if ($BuildAab) {
        if (-not (Confirm-Approval $PlayPhrase $PlayApprove)) { return $false }
        Say ('Έγκριση: {0}' -f $PlayPhrase) 'Green'
    }
    if ($PublishUpdate) {
        if (-not (Confirm-Approval $UpdatePhrase $UpdateApprove)) { return $false }
        Say ('Έγκριση: {0}' -f $UpdatePhrase) 'Green'
    }
    return $true
}

Say ('GEAR WORLD APP DEV - {0} - {1}' -f $(if ($Apply -or $InstallNode -or $BuildApk -or $BuildIos -or $BuildAab -or $SubmitIos -or $PublishUpdate -or $UndoUpdate) { 'APPLY (με έγκριση)' } elseif ($StartOnly) { 'ΕΚΚΙΝΗΣΗ' } elseif ($Status) { 'ΚΑΤΑΣΤΑΣΗ (μόνο ανάγνωση)' } else { 'ΜΟΝΟ ΕΛΕΓΧΟΣ' }), (Get-Date -Format 'yyyy-MM-dd HH:mm'))
Say ('Code version: {0}' -f (Split-Path -Leaf $repo))

# 1. Node.js
$node = @{ ok = $true; text = '(δεν ελέγχθηκε)' }
if (-not $SkipNodeCheck) { $node = Test-Node }
Say ('Node.js: {0} {1}' -f $node.text, $(if ($node.ok) { '(OK)' } else { '(χρειάζεται 22.13 ή νεότερο LTS)' })) $(if ($node.ok) { 'Green' } else { 'Yellow' })

if ($InstallNode) {
    if ($node.ok) { Say 'Το Node.js είναι ήδη εντάξει: δεν χρειάζεται εγκατάσταση.' 'Green'; Finish 0 }
    if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { Say 'Δεν βρέθηκε το winget σε αυτόν τον υπολογιστή. Στείλε την αναφορά στο Claude.' 'Red'; Finish 3 }
    Say 'Θα εγκατασταθεί το Node.js LTS (επίσημο πακέτο OpenJS.NodeJS.LTS μέσω winget). Τα υπόλοιπα εργαλεία Gear World δουλεύουν και με αυτό.'
    if (-not (Confirm-Approval $NodePhrase $Approve)) { Say 'Δεν δόθηκε έγκριση: σταμάτησα χωρίς αλλαγές.' 'Yellow'; Finish 1 }
    & winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
    if ($LASTEXITCODE -ne 0) { Say ('Το winget σταμάτησε με κωδικό {0}.' -f $LASTEXITCODE) 'Red'; Finish 9 }
    Say 'Έτοιμο. ΚΛΕΙΣΕ αυτό το PowerShell και άνοιξε καινούργιο, ώστε να φανεί η νέα έκδοση.' 'Green'
    Finish 0
}

if (-not (Test-Path -LiteralPath (Join-Path $source 'package.json'))) { Say ('Δεν βρήκα τον κώδικα της εφαρμογής: {0}' -f $source) 'Red'; Finish 2 }
$npm = Get-Command npm.cmd -ErrorAction SilentlyContinue
if (-not $npm) { $npm = Get-Command npm -ErrorAction SilentlyContinue }
if (-not $npm -and -not $SkipInstall) { Say 'Δεν βρέθηκε το npm (έρχεται μαζί με το Node.js).' 'Red'; Finish 3 }

if ($StartOnly) {
    if (-not (Test-Path -LiteralPath (Join-Path $Target 'node_modules'))) { Say 'Η εφαρμογή δεν έχει στηθεί ακόμα σε αυτόν τον υπολογιστή. Τρέξε πρώτα την εντολή με -Apply.' 'Red'; Finish 2 }
    if (-not $node.ok) { Say 'Πρώτα χρειάζεται νεότερο Node.js.' 'Red'; Finish 3 }
    if ($NoStart) { Finish 0 }
    Start-Expo $Target
    exit 0
}

if ($Status) {
    if (-not (Test-Path -LiteralPath (Join-Path $Target 'app.json'))) { Say 'Η εφαρμογή δεν έχει στηθεί ακόμα σε αυτόν τον υπολογιστή. Τρέξε πρώτα την εντολή με -Apply.' 'Red'; Finish 2 }
    if (-not $node.ok) { Say 'Πρώτα χρειάζεται νεότερο Node.js.' 'Red'; Finish 3 }
    Show-Status $Target
    Finish 0
}

if ($SubmitIos) {
    if (-not (Test-Path -LiteralPath (Join-Path $Target 'app.json'))) { Say 'Η εφαρμογή δεν έχει στηθεί ακόμα σε αυτόν τον υπολογιστή. Τρέξε πρώτα την εντολή με -Apply.' 'Red'; Finish 2 }
    if (-not $node.ok) { Say 'Πρώτα χρειάζεται νεότερο Node.js.' 'Red'; Finish 3 }
    Submit-Ios $Target
    Finish 0
}

if ($UndoUpdate) {
    if ($Apply -or $PublishUpdate -or $BuildApk -or $BuildIos -or $BuildAab) { Say 'Η αναίρεση ενημέρωσης τρέχει μόνη της (χωρίς -Apply ή builds). Δεν άλλαξε τίποτα.' 'Red'; Finish 2 }
    if (-not (Test-Path -LiteralPath (Join-Path $Target 'app.json'))) { Say 'Η εφαρμογή δεν έχει στηθεί ακόμα σε αυτόν τον υπολογιστή. Δεν άλλαξε τίποτα.' 'Red'; Finish 2 }
    if (-not $node.ok) { Say 'Πρώτα χρειάζεται νεότερο Node.js.' 'Red'; Finish 3 }
    if (-not (Confirm-Approval $UndoPhrase $UpdateApprove)) { Say 'Δεν δόθηκε έγκριση για την αναίρεση: σταμάτησα χωρίς αλλαγές.' 'Yellow'; Finish 1 }
    Say ('Έγκριση: {0}' -f $UndoPhrase) 'Green'
    Undo-Update $Target
    Finish 0
}

# An update sends exactly the code of this repo version, so it always comes after a fresh copy (-Apply), and alone.
if ($PublishUpdate -and (-not $Apply -or $BuildApk -or $BuildIos -or $BuildAab)) {
    Say 'Η ενημέρωση από απόσταση θέλει -Apply (νέο αντίγραφο αυτής της έκδοσης) και τρέχει χωρίς builds. Δεν άλλαξε τίποτα.' 'Red'
    Finish 2
}

if (($BuildApk -or $BuildIos -or $BuildAab) -and -not $Apply) {
    if (-not (Test-Path -LiteralPath (Join-Path $Target 'node_modules'))) { Say 'Η εφαρμογή δεν έχει στηθεί ακόμα σε αυτόν τον υπολογιστή. Τρέξε πρώτα την εντολή με -Apply.' 'Red'; Finish 2 }
    if (-not $node.ok) { Say 'Πρώτα χρειάζεται νεότερο Node.js.' 'Red'; Finish 3 }
    if (-not (Confirm-Builds)) { Say 'Δεν δόθηκε έγκριση για το build: σταμάτησα χωρίς αλλαγές.' 'Yellow'; Finish 1 }
    Run-Builds $Target
    Finish 0
}

# 2. Plan
Say ('Φάκελος της εφαρμογής: {0}' -f $Target)
$exists = Test-Path -LiteralPath $Target
if ($exists) { Say 'Ο φάκελος υπάρχει ήδη: με -Apply μετακινείται πρώτα σε backup.' 'Yellow' } else { Say 'Ο φάκελος δεν υπάρχει: θα δημιουργηθεί καινούργιος.' }
$ip = Get-LanIp
if ($ip) { Say ('Διεύθυνση του υπολογιστή στο δίκτυο: {0}' -f $ip) }
Say 'Τι θα γίνει με -Apply: αντιγραφή του κώδικα, εγκατάσταση πακέτων (npm ci, μόνο μέσα στον φάκελο), εκκίνηση με QR code.'
Say 'ΔΕΝ αλλάζουν: το Hub, τα sites, το Cloudflare, οι D1 και τα stores.'
if (-not $node.ok) {
    Say ''
    Say 'Πρώτα χρειάζεται νεότερο Node.js. Στείλε αυτή την αναφορά στο Claude για την εντολή εγκατάστασης.' 'Yellow'
    Finish 3
}
if (-not $Apply) { Say ''; Say 'Μόνο έλεγχος (χωρίς -Apply): δεν άλλαξε τίποτα.' 'Green'; Finish 0 }

# 3. Approval
if (-not (Confirm-Approval $Phrase $Approve)) { Say 'Δεν δόθηκε έγκριση: σταμάτησα χωρίς αλλαγές.' 'Yellow'; Finish 1 }
Say ('Έγκριση: {0}' -f $Phrase) 'Green'
# Build approvals are checked before anything changes, so a wrong build phrase never leaves a half-done step.
if (-not (Confirm-Builds)) { Say 'Δεν δόθηκε έγκριση για το build: σταμάτησα χωρίς αλλαγές.' 'Yellow'; Finish 1 }

# 4. Backup (moved, never deleted) and copy
if ($exists) {
    $bdir = Join-Path (Split-Path -Parent $Target) 'backups'
    if (-not (Test-Path -LiteralPath $bdir)) { New-Item -ItemType Directory -Path $bdir -Force | Out-Null }
    $backup = Join-Path $bdir ('mobile-' + $stamp)
    # A push key file (gw-app-push-setup, normally already deleted) never goes into a backup.
    $pushKey = Join-Path $Target 'gw-fcm-v1-key.json'
    if (Test-Path -LiteralPath $pushKey) { Remove-Item -LiteralPath $pushKey -Force; Say 'Σβήστηκε ένα αρχείο κλειδιού push (gw-fcm-v1-key.json) πριν από το backup.' 'Yellow' }
    Move-Item -LiteralPath $Target -Destination $backup
    Say ('Backup: ο παλιός φάκελος μετακινήθηκε στο {0}' -f $backup) 'Green'
}
New-Item -ItemType Directory -Path $Target -Force | Out-Null
$count = Copy-App $source $Target
Say ('Αντιγράφηκαν {0} αρχεία στο {1}' -f $count, $Target) 'Green'
if ($exists) {
    # Keep the link to the Expo project (extra.eas.projectId, written by 'eas init' on this PC, not kept in the public repo),
    # and from 1.0.2 the address of the app's updates, made from it (https://u.expo.dev/<projectId>).
    $oldJson = Join-Path $backup 'app.json'
    $newJson = Join-Path $Target 'app.json'
    if ((Test-Path -LiteralPath $oldJson) -and (Get-Command node -ErrorAction SilentlyContinue)) {
        $js = "const fs=require('fs');const [o,n]=process.argv.slice(1);const a=JSON.parse(fs.readFileSync(o,'utf8'));const b=JSON.parse(fs.readFileSync(n,'utf8'));const id=a.expo&&a.expo.extra&&a.expo.extra.eas&&a.expo.extra.eas.projectId;if(!id){console.log('none');process.exit(0)}b.expo.extra=b.expo.extra||{};b.expo.extra.eas=Object.assign({},b.expo.extra.eas,{projectId:id});if(b.expo.updates){b.expo.updates.url='https://u.expo.dev/'+id}fs.writeFileSync(n,JSON.stringify(b,null,2)+'\n');console.log('kept')"
        $r = & node -e $js $oldJson $newJson
        if ("$r" -eq 'kept') { Say 'Η σύνδεση με το έργο Expo κρατήθηκε (projectId και διεύθυνση ενημερώσεων).' 'Green' }
    }
}

# 5. Packages
if (-not $SkipInstall) {
    Say 'Εγκατάσταση πακέτων (npm ci). Παίρνει μερικά λεπτά, άφησέ το να τελειώσει...'
    Push-Location -LiteralPath $Target
    try {
        $env:CI = 'true'
        & $npm.Source ci --no-audit --no-fund
        $code = $LASTEXITCODE
    } finally { Pop-Location; Remove-Item Env:\CI -ErrorAction SilentlyContinue }
    if ($code -ne 0) { Say ('Η εγκατάσταση πακέτων σταμάτησε με κωδικό {0}. Στείλε την αναφορά και ό,τι γράφει η οθόνη στο Claude.' -f $code) 'Red'; Finish 9 }
    Say 'Πακέτα: OK' 'Green'
}
Say ''
Say 'Επαναφορά (αν τη χρειαστείς): το Hub και τα sites δεν άλλαξαν. Για να γυρίσει ο φάκελος της εφαρμογής όπως ήταν:'
if ($exists) {
    Say ('  Remove-Item -LiteralPath "{0}" -Recurse -Force; Move-Item -LiteralPath "{1}" -Destination "{0}"' -f $Target, $backup)
} else {
    Say ('  Remove-Item -LiteralPath "{0}" -Recurse -Force' -f $Target)
}

# 6. Cloud builds (only with -BuildApk / -BuildAab / -BuildIos and their own phrases), or the update, then start
if ($BuildApk -or $BuildIos -or $BuildAab) { Run-Builds $Target; Finish 0 }
if ($PublishUpdate) { Publish-Update $Target; Finish 0 }
if ($NoStart) { Finish 0 }
Start-Expo $Target
exit 0
