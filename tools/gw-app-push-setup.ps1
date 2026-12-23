<#
.SYNOPSIS
  Gear World app - push notifications on Android (Firebase Cloud Messaging V1 for Expo / EAS). Read-only unless -Apply.

.DESCRIPTION
  Without -Apply (READ-ONLY, changes nothing): Node.js and the firebase-tools version that fits it, whether
  firebase-tools is installed in <home>\gear-world-tools\firebase-tools-<version>, who is signed in to Firebase,
  whether the Firebase project of <home>\gear-world-app\push-firebase.json exists, whether the EAS variable
  GOOGLE_SERVICES_JSON exists (values are never read), and where to check the FCM V1 key on expo.dev.
  -PolicyCheck (READ-ONLY) also asks Google whether an organization policy blocks service account keys.

  -Apply -Firebase with the phrase ΕΓΚΡΙΝΩ GEAR WORLD PUSH FIREBASE (-Approve):
    installs the pinned firebase-tools, runs "firebase login", creates the Firebase project "Gear World App"
    (random id gw-app-push-xxxxxx), registers the Android app com.gearworldhub.app, downloads its
    google-services.json into a private temp folder, uploads it to EAS as the secret file variable
    GOOGLE_SERVICES_JSON (production and preview) and writes the ids to push-firebase.json.
    The temp folder (with the firebase debug log) is always deleted at the end.

  -Apply -FcmKey with the phrase ΕΓΚΡΙΝΩ GEAR WORLD PUSH FCM KEY (-KeyApprove):
    the helper gw-app-push-key.cjs creates one key for the firebase-adminsdk service account (FCM V1) into
    <app folder>\gw-fcm-v1-key.json, then "eas credentials" uploads it (the owner picks the menu choices).
    The key file is always deleted at the end. PowerShell never reads it.
  -AllowKeyOnce with also the phrase ΕΓΚΡΙΝΩ GEAR WORLD PUSH POLICY EXCEPTION (-PolicyApprove): only when an
    organization policy blocks keys: a project-only exception while the key is made, always removed again.

  It never touches the Hub, the sites, Cloudflare, D1 or the stores.
  Report: <home>\gear-world-reports\GW_APP_PUSH_<time>.txt (also copied to the clipboard)
#>
param(
    [switch]$Apply,
    [switch]$Firebase,
    [string]$Approve = '',
    [switch]$Reauth,
    [switch]$FcmKey,
    [string]$KeyApprove = '',
    [switch]$AllowKeyOnce,
    [string]$PolicyApprove = '',
    [switch]$PolicyCheck,
    [string]$AppDir = '',
    [string]$StateFile = '',
    [string]$ToolsDir = '',
    [string]$OutDir = '',
    [int]$RetrySeconds = 30,
    [double]$RetryMinutes = 10,
    [switch]$NoClipboard
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$Package = 'com.gearworldhub.app'
$FirebasePhrase = 'ΕΓΚΡΙΝΩ GEAR WORLD PUSH FIREBASE'
$KeyPhrase = 'ΕΓΚΡΙΝΩ GEAR WORLD PUSH FCM KEY'
$PolicyPhrase = 'ΕΓΚΡΙΝΩ GEAR WORLD PUSH POLICY EXCEPTION'
# firebase-tools pinned versions: 16.x needs Node 22 or newer; 15.40.0 is the newest whose engines allow Node 20.
$FbForNode22 = '16.0.1'
$FbForNode20 = '15.40.0'
$KeyName = 'gw-fcm-v1-key.json'
$EnvName = 'GOOGLE_SERVICES_JSON'
$ProjectName = 'Gear World App'
$AndroidName = 'Gear World Android'
$ChatName = '5 · Εφαρμογή'
$IamLink = 'https://console.cloud.google.com/iam-admin/iam'
$TosLink = 'https://console.firebase.google.com/?forceCheckTos=true'
if (-not $AppDir) { $AppDir = Join-Path (Join-Path $HOME 'gear-world-app') 'mobile' }
if (-not $StateFile) { $StateFile = Join-Path (Join-Path $HOME 'gear-world-app') 'push-firebase.json' }
if (-not $ToolsDir) { $ToolsDir = Join-Path $HOME 'gear-world-tools' }
if (-not $OutDir) { $OutDir = Join-Path $HOME 'gear-world-reports' }
$AppRoot = Split-Path -Parent $StateFile
$Marker = Join-Path $AppRoot 'push-policy-override.json'
$BackupDir = Join-Path $AppRoot 'backups'
$KeyFile = Join-Path $AppDir $KeyName
$HelperSrc = Join-Path $PSScriptRoot 'gw-app-push-key.cjs'
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$isWin = [System.Environment]::OSVersion.Platform -eq [System.PlatformID]::Win32NT
$script:Tmp = ''
$script:Hide = New-Object System.Collections.Generic.List[string]

$L = New-Object System.Collections.Generic.List[string]

# Ids are always shown masked; anything that looks like a key or token is removed.
function Protect-Line([string]$text) {
    $t = [string]$text
    foreach ($h in $script:Hide) {
        if ($h -and $h.Length -ge 6) {
            $k = [Math]::Min(6, [int][Math]::Floor($h.Length / 3))
            if ($h.StartsWith('gw-app-push-')) { $k = 12 }
            $t = $t.Replace($h, $h.Substring(0, $k) + '…' + $h.Substring($h.Length - 2))
        }
    }
    $t = $t -creplace '-----BEGIN[^\r\n]*', '[key removed]'
    $t = $t -creplace 'ya29\.[0-9A-Za-z_.\-]+', '[token removed]'
    $t = $t -creplace 'AIza[0-9A-Za-z_\-]{20,}', '[api key removed]'
    # Long runs with upper and lower case letters and digits (key material). A commit SHA (lower-case hex) stays.
    $t = $t -creplace '(?=[A-Za-z0-9+/=_\-]*[A-Z])(?=[A-Za-z0-9+/=_\-]*[a-z])(?=[A-Za-z0-9+/=_\-]*[0-9])[A-Za-z0-9+/=_\-]{40,}', '[long text removed]'
    return $t
}

function Add-Hide([string]$value) { if ($value -and $value.Length -ge 6 -and -not $script:Hide.Contains($value)) { $script:Hide.Add($value) } }

function Say([string]$text, [string]$color = '') {
    $t = Protect-Line $text
    $L.Add($t)
    if ($color) { Write-Host $t -ForegroundColor $color } else { Write-Host $t }
}

function Remove-Tmp {
    if ($script:Tmp -and (Test-Path -LiteralPath $script:Tmp)) {
        Remove-Item -LiteralPath $script:Tmp -Recurse -Force -ErrorAction SilentlyContinue
    }
    $gone = -not ($script:Tmp -and (Test-Path -LiteralPath $script:Tmp))
    Remove-Item Env:\FIREBASE_DEBUG_PATH -ErrorAction SilentlyContinue
    return $gone
}

function Save-Report {
    if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
    $file = Join-Path $OutDir ('GW_APP_PUSH_{0}.txt' -f $stamp)
    $text = $L -join "`r`n"
    [System.IO.File]::WriteAllText($file, $text, (New-Object System.Text.UTF8Encoding($true)))
    if (-not $NoClipboard) { try { Set-Clipboard -Value $text } catch { } }
    Write-Host ''
    Write-Host ('Η αναφορά γράφτηκε: {0}' -f $file)
    Write-Host ('Αντιγράφηκε στο πρόχειρο. Πήγαινε στη συζήτηση με το Claude «{0}» και πάτα Ctrl+V.' -f $ChatName) -ForegroundColor Green
}

function Finish([int]$code) {
    [void](Remove-Tmp)
    Save-Report
    exit $code
}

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

# Node.js version and the firebase-tools that fits it. eas-cli needs ^20.18.3 or 22+.
function Get-NodeInfo {
    $n = @{ found = $false; text = 'δεν βρέθηκε'; major = 0; fb = ''; easOk = $false }
    if (-not (Get-Command node -ErrorAction SilentlyContinue)) { return $n }
    $v = ([string](& node --version)).Trim()
    $n.found = $true
    $n.text = $v
    $m = [regex]::Match($v, '^v(\d+)\.(\d+)\.(\d+)')
    if (-not $m.Success) { return $n }
    $major = [int]$m.Groups[1].Value; $minor = [int]$m.Groups[2].Value; $patch = [int]$m.Groups[3].Value
    $n.major = $major
    if ($major -ge 22) { $n.fb = $FbForNode22 } elseif ($major -ge 20) { $n.fb = $FbForNode20 }
    $n.easOk = ($major -ge 22) -or ($major -eq 20 -and ($minor -gt 18 -or ($minor -eq 18 -and $patch -ge 3)))
    return $n
}

function Find-Exe([string[]]$names) {
    foreach ($x in $names) {
        $c = Get-Command $x -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($c) { return $c.Source }
    }
    return ''
}

function New-PrivateTemp {
    $d = Join-Path ([System.IO.Path]::GetTempPath()) ('gw-push-' + [guid]::NewGuid().ToString('N').Substring(0, 12))
    New-Item -ItemType Directory -Path $d -Force | Out-Null
    if ($isWin) {
        # Only this Windows user can open the folder.
        try {
            $acl = Get-Acl -LiteralPath $d
            $acl.SetAccessRuleProtection($true, $false)
            $me = [System.Security.Principal.WindowsIdentity]::GetCurrent().User
            $rule = New-Object System.Security.AccessControl.FileSystemAccessRule($me, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow')
            $acl.SetAccessRule($rule)
            Set-Acl -LiteralPath $d -AclObject $acl
        } catch { }
    }
    return $d
}

function Test-FbInstalled {
    $pj = Join-Path $script:FbPkg 'package.json'
    if (-not (Test-Path -LiteralPath $pj) -or -not (Test-Path -LiteralPath $script:FbJs)) { return $false }
    try { return ([string](([System.IO.File]::ReadAllText($pj) | ConvertFrom-Json).version) -eq $script:FbVer) } catch { return $false }
}

# firebase-tools, non-interactive, output captured (never printed as it is). Runs in the private temp folder,
# so the debug log and any stray file stay there.
function Invoke-Fb([string[]]$a) {
    $old = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    Push-Location -LiteralPath $script:Tmp
    try {
        $o = & node $script:FbJs @a
        $c = $LASTEXITCODE
    } finally {
        Pop-Location
        $ErrorActionPreference = $old
    }
    return @{ code = $c; text = (($o | Out-String).Trim()) }
}

function Read-Json([string]$text) {
    if (-not $text) { return $null }
    try { return ($text | ConvertFrom-Json) } catch { }
    $a = $text.IndexOf('{'); $b = $text.LastIndexOf('}')
    if ($a -ge 0 -and $b -gt $a) { try { return ($text.Substring($a, $b - $a + 1) | ConvertFrom-Json) } catch { } }
    return $null
}

function Get-FbAccount {
    if (-not (Test-FbInstalled)) { return '' }
    $r = Invoke-Fb @('login:list')
    $m = [regex]::Match($r.text, 'Logged in as (\S+@[^\s,]+)')
    if ($m.Success) { return $m.Groups[1].Value.Trim() }
    return ''
}

# The Android apps of the project (READ-ONLY). Returns @{ ok; apps } with appId and packageName.
function Get-FbApps([string]$projectId) {
    $r = Invoke-Fb @('apps:list', 'ANDROID', '--project', $projectId, '--json')
    $j = Read-Json $r.text
    $res = @{ ok = $false; apps = @() }
    if ($r.code -eq 0 -and $j -and $j.status -eq 'success') {
        $res.ok = $true
        $list = @()
        foreach ($x in @($j.result)) { if ($x -and $x.appId) { $list += $x } }
        $res.apps = $list
    }
    return $res
}

function Test-Tos([string]$text) {
    $t = [string]$text
    if ($script:Tmp -and (Test-Path -LiteralPath $script:Tmp)) {
        foreach ($f in @(Get-ChildItem -LiteralPath $script:Tmp -Filter 'firebase-debug*.log' -ErrorAction SilentlyContinue)) {
            try { $t += "`n" + [System.IO.File]::ReadAllText($f.FullName) } catch { }
        }
    }
    return ($t -match 'Terms of Service|forceCheckTos|accept(ed)? the terms')
}

function Read-AppInfo {
    $f = Join-Path $AppDir 'app.json'
    if (-not (Test-Path -LiteralPath $f)) { return $null }
    try { $e = ([System.IO.File]::ReadAllText($f) | ConvertFrom-Json).expo } catch { return $null }
    if (-not $e) { return $null }
    $projectId = ''
    if ($e.extra -and $e.extra.eas) { $projectId = [string]$e.extra.eas.projectId }
    $pkg = ''
    if ($e.android) { $pkg = [string]$e.android.package }
    $owner = [string]$e.owner; if (-not $owner) { $owner = 'gear-world' }
    $slug = [string]$e.slug; if (-not $slug) { $slug = 'gear-world' }
    return @{ owner = $owner; slug = $slug; package = $pkg; linked = [bool]$projectId }
}

# eas-cli in the app folder, output captured (never printed as it is).
function Invoke-EasCapture([string[]]$a) {
    $old = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    Push-Location -LiteralPath $AppDir
    try {
        $env:EAS_NO_VCS = '1'
        $env:EAS_PROJECT_ROOT = $AppDir
        $env:EXPO_NO_TELEMETRY = '1'
        $o = & $script:Npx --yes eas-cli@latest @a
        $c = $LASTEXITCODE
    } finally {
        Pop-Location
        Remove-Item Env:\EAS_NO_VCS, Env:\EAS_PROJECT_ROOT -ErrorAction SilentlyContinue
        $ErrorActionPreference = $old
    }
    return @{ code = $c; text = ($o | Out-String) }
}

function Get-ExpoUser {
    if (-not $script:Npx) { return '' }
    $r = Invoke-EasCapture @('whoami')
    if ($r.code -ne 0) { return '' }
    return ((($r.text).Trim() -split "`r?`n")[0]).Trim()
}

# Whether GOOGLE_SERVICES_JSON exists in production and preview. Only names are read: the output (with the values
# of other variables) is thrown away.
function Get-EnvState {
    $s = @{ ok = $false; production = $false; preview = $false }
    $r = Invoke-EasCapture @('env:list', '--environment', 'production', '--environment', 'preview', '--format', 'short')
    if ($r.code -ne 0) { return $s }
    $s.ok = $true
    $cur = ''
    foreach ($line in ($r.text -split "`r?`n")) {
        $clean = ($line -replace '\x1b\[[0-9;]*[A-Za-z]', '').Trim()
        $m = [regex]::Match($clean, '^Environment:\s*([A-Za-z]+)')
        if ($m.Success) { $cur = $m.Groups[1].Value.ToLowerInvariant(); continue }
        if ($clean.StartsWith($EnvName + '=')) {
            if ($cur -eq 'production') { $s.production = $true } elseif ($cur -eq 'preview') { $s.preview = $true }
        }
    }
    return $s
}

function Read-State {
    if (-not (Test-Path -LiteralPath $StateFile)) { return $null }
    try { return ([System.IO.File]::ReadAllText($StateFile) | ConvertFrom-Json) } catch { return $null }
}

function Write-State($fields) {
    $old = Read-State
    $o = [ordered]@{}
    foreach ($k in @('tool', 'projectId', 'projectNumber', 'displayName', 'appId', 'packageName', 'account', 'status', 'created', 'updated', 'googleServicesJsonUploaded', 'fcmKeyCreated', 'firebaseTools')) {
        $v = $null
        if ($old -and $old.PSObject.Properties[$k]) { $v = $old.$k }
        if ($fields.ContainsKey($k)) { $v = $fields[$k] }
        if ($null -ne $v -and [string]$v -ne '') { $o[$k] = [string]$v }
    }
    # The status only moves forward (creating, firebase, app, done): a later run that stops early keeps "done".
    $rank = @{ 'creating' = 1; 'firebase' = 2; 'app' = 3; 'done' = 4 }
    if ($old -and $fields.ContainsKey('status') -and $rank.ContainsKey([string]$old.status) -and $rank.ContainsKey([string]$fields['status'])) {
        if ($rank[[string]$old.status] -gt $rank[[string]$fields['status']]) { $o['status'] = [string]$old.status }
    }
    $o['tool'] = 'gw-app-push-setup'
    $o['updated'] = (Get-Date).ToString('yyyy-MM-ddTHH:mm:ssK')
    if (-not $o.Contains('created')) { $o['created'] = $o['updated'] }
    if (-not (Test-Path -LiteralPath $AppRoot)) { New-Item -ItemType Directory -Path $AppRoot -Force | Out-Null }
    [System.IO.File]::WriteAllText($StateFile, (($o | ConvertTo-Json) + "`n"), (New-Object System.Text.UTF8Encoding($false)))
}

function New-ProjectId {
    $chars = 'abcdefghijklmnopqrstuvwxyz0123456789'
    $rng = New-Object System.Security.Cryptography.RNGCryptoServiceProvider
    $b = New-Object byte[] 6
    $rng.GetBytes($b)
    $s = ''
    foreach ($x in $b) { $s += $chars[$x % 36] }
    return ('gw-app-push-' + $s)
}

function Test-GitIgnoreLine {
    $gi = Join-Path $AppDir '.gitignore'
    if (-not (Test-Path -LiteralPath $gi)) { return $false }
    return ([System.IO.File]::ReadAllText($gi) -match ('(?m)^\s*/?' + [regex]::Escape($KeyName) + '\s*$'))
}

# Package names inside google-services.json (the file is read only for this check, never printed).
function Get-GsPackages([string]$file) {
    $names = @()
    try {
        $j = [System.IO.File]::ReadAllText($file) | ConvertFrom-Json
        foreach ($c in @($j.client)) {
            if ($c -and $c.client_info -and $c.client_info.android_client_info) { $names += [string]$c.client_info.android_client_info.package_name }
        }
    } catch { }
    return $names
}

# Dated before-state, written before anything changes: <app root>\backups\push-before-<mode>-<time>.json
function Save-Before([string]$mode, $envState) {
    if (-not (Test-Path -LiteralPath $BackupDir)) { New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null }
    $file = Join-Path $BackupDir ('push-before-{0}-{1}.json' -f $mode, $stamp)
    $o = [ordered]@{
        tool = 'gw-app-push-setup'
        mode = $mode
        date = (Get-Date).ToString('yyyy-MM-ddTHH:mm:ssK')
        easVariable = [ordered]@{ name = $EnvName; read = [bool]$envState.ok; production = [bool]$envState.production; preview = [bool]$envState.preview }
        fcmV1KeyInEas = ('not readable without changing anything: check ' + $script:CredLink)
        pushFirebaseJsonExists = (Test-Path -LiteralPath $StateFile)
        pushFirebaseJson = $null
        keyFileInAppFolder = (Test-Path -LiteralPath $KeyFile)
        gitignoreHasKeyLine = (Test-GitIgnoreLine)
        policyExceptionMarker = (Test-Path -LiteralPath $Marker)
    }
    if ($o.pushFirebaseJsonExists) { $o.pushFirebaseJson = Read-State }
    [System.IO.File]::WriteAllText($file, (($o | ConvertTo-Json -Depth 5) + "`n"), (New-Object System.Text.UTF8Encoding($false)))
    Say ('Κατάσταση πριν από την αλλαγή (backup): {0}' -f $file) 'Green'
    Say ('  {0}: production {1}, preview {2}. push-firebase.json: {3}.' -f $EnvName, (YesNo $envState.production), (YesNo $envState.preview), (YesNo $o.pushFirebaseJsonExists))
}

function YesNo($b) { if ($b) { return 'ΝΑΙ' } else { return 'ΟΧΙ' } }

function Copy-Helper {
    $dst = Join-Path $script:FbDir 'gw-app-push-key.cjs'
    $same = $false
    if (Test-Path -LiteralPath $dst) { $same = ((Get-FileHash -LiteralPath $dst -Algorithm SHA256).Hash -eq (Get-FileHash -LiteralPath $HelperSrc -Algorithm SHA256).Hash) }
    if (-not $same) { Copy-Item -LiteralPath $HelperSrc -Destination $dst -Force }
    return $dst
}

# Greek line for each status line of the helper (it prints ASCII only).
function Show-HelperLine([string]$t) {
    $parts = $t -split ' ', 3
    $k = $parts[0]
    $rest = ''
    if ($parts.Count -gt 1) { $rest = ($parts[1..($parts.Count - 1)] -join ' ') }
    switch ($k) {
        'ACCOUNT' { Say ('  Λογαριασμός Google: {0}' -f $rest) }
        'API_OK' { Say ('  Ενεργό: {0}' -f $rest) 'Green' }
        'API_FAIL' { Say ('  ΠΡΟΣΟΧΗ: δεν ενεργοποιήθηκε: {0}' -f $rest) 'Red' }
        'POLICY' {
            if ($rest -eq 'OK') { Say '  Πολιτική οργανισμού: POLICY OK (επιτρέπει κλειδιά)' 'Green' }
            elseif ($rest.StartsWith('BLOCKS')) { Say ('  Πολιτική οργανισμού: POLICY BLOCKS ({0})' -f $rest.Substring(6).Trim()) 'Yellow' }
            else { Say ('  Πολιτική οργανισμού: δεν διαβάστηκε ({0})' -f $rest) 'Yellow' }
        }
        'POLICY_READ_FAIL' { Say ('  (δεν διάβασα την πολιτική {0})' -f $rest) }
        'OVERRIDE_LEFT' { Say '  ΠΡΟΣΟΧΗ: έμεινε εξαίρεση πολιτικής από προηγούμενη εκτέλεση.' 'Yellow' }
        'SA_OK' { Say '  Λογαριασμός υπηρεσίας firebase-adminsdk: βρέθηκε' 'Green' }
        'SA_MISSING' { Say '  ΠΡΟΣΟΧΗ: δεν βρέθηκε ο λογαριασμός υπηρεσίας firebase-adminsdk.' 'Red' }
        'OVERRIDE_SET' { Say ('  Εξαίρεση μόνο για αυτό το έργο: {0}' -f $rest) 'Yellow' }
        'WAIT' { $w = $rest -split ' '; Say ('  Η Google δεν την εφάρμοσε ακόμα: ξαναδοκιμάζω σε {0} δευτερόλεπτα (προσπάθεια {1})...' -f $w[-1], $w[0]) }
        'KEY_TIMEOUT' { Say '  Η εξαίρεση δεν εφαρμόστηκε μέσα στον χρόνο: δεν φτιάχτηκε κλειδί.' 'Yellow' }
        'KEY_OK' { Say ('  KEY_OK: φτιάχτηκε ένα κλειδί (αρχίζει με {0}).' -f $rest) 'Green' }
        'KEY_WRITE_FAILED' { Say ('  ΠΡΟΣΟΧΗ: το κλειδί δεν γράφτηκε στο αρχείο ({0}).' -f $rest) 'Red' }
        'POLICY_RESTORED' { Say '  POLICY_RESTORED: η πολιτική του οργανισμού είναι όπως ήταν.' 'Green' }
        'POLICY_RESTORE_FAILED' { Say ('  ΠΡΟΣΟΧΗ: η εξαίρεση δεν σβήστηκε: {0}' -f $rest) 'Red' }
        'POLICY_ADMIN_MISSING' { Say '  Ο λογαριασμός δεν έχει τον ρόλο Organization Policy Administrator.' 'Yellow' }
        'POLICY_EXISTS' { Say ('  Υπάρχει ήδη πολιτική στο έργο για {0}: δεν την άγγιξα.' -f $rest) 'Yellow' }
        'NOT_LOGGED_IN' { Say '  Δεν έχει γίνει σύνδεση στο Firebase.' 'Red' }
        'MISSING_MODULE' { Say ('  ΠΡΟΣΟΧΗ: λείπει μέρος του firebase-tools ({0}).' -f $rest) 'Red' }
        default { Say ('  ' + $t) }
    }
}

function Show-Rollback([string]$keyPrefix) {
    Say ''
    Say 'Επαναφορά (αν τη χρειαστείς), με αυτή τη σειρά:'
    Say ('  1. Μεταβλητή {0} στο EAS (σβήνεται για production και preview μαζί):' -f $EnvName)
    Say ('     $env:EAS_NO_VCS = ''1''; Set-Location "{0}"; npx eas-cli@latest env:delete --variable-name {1} --variable-environment production --non-interactive' -f $AppDir, $EnvName)
    Say ('  2. Κλειδί FCM V1 στο Expo: {0}  ->  Android  ->  {1}  ->  FCM V1 service account key  ->  Remove.' -f $script:CredLink, $Package)
    Say ('  3. Έργο Firebase «{0}»: https://console.firebase.google.com/  ->  το έργο  ->  γρανάζι  ->  Project settings  ->  General  ->  κάτω κάτω «Delete project».' -f $ProjectName)
    Say ('     Μετά σβήσε και το αρχείο με τα ids: Remove-Item -LiteralPath "{0}"' -f $StateFile)
    $which = 'το κλειδί που φτιάχτηκε'
    if ($keyPrefix) { $which = ('το κλειδί που αρχίζει με {0}' -f $keyPrefix) }
    Say ('  4. Κλειδί του λογαριασμού υπηρεσίας στο Google Cloud: https://console.cloud.google.com/iam-admin/serviceaccounts  ->  έργο «{0}»  ->  firebase-adminsdk-…  ->  Keys  ->  {1}  ->  Delete.' -f $ProjectName, $which)
}

# ---------------------------------------------------------------------------------------------------------------
$modeText = 'ΜΟΝΟ ΕΛΕΓΧΟΣ (δεν αλλάζει τίποτα)'
if ($Apply -and $Firebase) { $modeText = 'APPLY FIREBASE (με έγκριση)' }
if ($Apply -and $FcmKey) { $modeText = 'APPLY FCM KEY (με έγκριση)' }
if ($Apply -and $FcmKey -and $AllowKeyOnce) { $modeText = 'APPLY FCM KEY + ΕΞΑΙΡΕΣΗ ΠΟΛΙΤΙΚΗΣ (με έγκριση)' }
Say ('GEAR WORLD APP PUSH (Android, FCM V1) - {0} - {1}' -f $modeText, (Get-Date -Format 'yyyy-MM-dd HH:mm'))
Say ('Code version: {0}' -f (Split-Path -Leaf $repo))

# Which mode: every change needs -Apply and exactly one of -Firebase / -FcmKey.
if (($Firebase -or $FcmKey -or $AllowKeyOnce -or $Reauth) -and -not $Apply) { Say 'Οι -Firebase, -FcmKey, -AllowKeyOnce και -Reauth θέλουν -Apply. Δεν άλλαξε τίποτα.' 'Red'; Finish 2 }
if ($Apply -and (($Firebase -and $FcmKey) -or (-not $Firebase -and -not $FcmKey))) { Say 'Με -Apply διάλεξε ένα: -Firebase ή -FcmKey. Δεν άλλαξε τίποτα.' 'Red'; Finish 2 }
if ($AllowKeyOnce -and -not $FcmKey) { Say 'Το -AllowKeyOnce πάει μόνο μαζί με -FcmKey. Δεν άλλαξε τίποτα.' 'Red'; Finish 2 }
if ($Reauth -and -not $Firebase) { Say 'Το -Reauth πάει μόνο μαζί με -Firebase. Δεν άλλαξε τίποτα.' 'Red'; Finish 2 }
if ($RetrySeconds -lt 0 -or $RetryMinutes -lt 0) { Say 'Λάθος χρόνοι επανάληψης. Δεν άλλαξε τίποτα.' 'Red'; Finish 2 }

$script:Tmp = New-PrivateTemp
$env:FIREBASE_DEBUG_PATH = $script:Tmp
$env:NO_UPDATE_NOTIFIER = '1'
$env:NO_COLOR = '1'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }

# 1. Node.js and firebase-tools
$node = Get-NodeInfo
$script:FbVer = $node.fb
if (-not $script:FbVer) { $script:FbVer = $FbForNode22 }
$script:FbDir = Join-Path $ToolsDir ('firebase-tools-' + $script:FbVer)
$script:FbPkg = Join-Path (Join-Path $script:FbDir 'node_modules') 'firebase-tools'
$script:FbJs = Join-Path (Join-Path (Join-Path $script:FbPkg 'lib') 'bin') 'firebase.js'
$script:FbLib = Join-Path $script:FbPkg 'lib'
$script:Npx = Find-Exe @('npx.cmd', 'npx')
$npm = Find-Exe @('npm.cmd', 'npm')
if (-not $node.found) {
    Say 'Node.js: δεν βρέθηκε. Στείλε αυτή την αναφορά στο Claude για την εντολή εγκατάστασης (gw-app-dev -InstallNode).' 'Red'
} elseif (-not $node.fb) {
    Say ('Node.js: {0}: πολύ παλιό. Η firebase-tools θέλει Node 20 ή νεότερο (η 16.x θέλει 22). Στείλε την αναφορά στο Claude (gw-app-dev -InstallNode).' -f $node.text) 'Red'
} elseif ($node.major -ge 22) {
    Say ('Node.js: {0} (OK) -> firebase-tools {1} (η 16.x θέλει Node 22 ή νεότερο)' -f $node.text, $script:FbVer) 'Green'
} else {
    Say ('Node.js: {0} -> η firebase-tools 16.x θέλει Node 22, οπότε διαλέγω την {1}, τη νεότερη που δουλεύει με Node 20.' -f $node.text, $script:FbVer) 'Yellow'
}
if ($node.found -and -not $node.easOk) { Say '  Το eas-cli θέλει Node 20.18.3 ή 22 και νεότερο: πρώτα νεότερο Node (gw-app-dev -InstallNode).' 'Yellow' }

$fbInstalled = $node.found -and [bool]$node.fb -and (Test-FbInstalled)
if ($fbInstalled) { Say ('firebase-tools {0}: εγκατεστημένο στο {1}' -f $script:FbVer, $script:FbDir) 'Green' }
else { Say ('firebase-tools {0}: δεν είναι εγκατεστημένο (μπαίνει με -Apply -Firebase στο {1})' -f $script:FbVer, $script:FbDir) 'Yellow' }

# 2. Firebase sign-in
$account = ''
if ($fbInstalled) { $account = Get-FbAccount }
if ($account) { Say ('Σύνδεση Firebase: ως {0}' -f $account) 'Green' }
elseif ($fbInstalled) { Say 'Σύνδεση Firebase: δεν έχει γίνει (γίνεται με -Apply -Firebase).' 'Yellow' }
else { Say 'Σύνδεση Firebase: (χωρίς firebase-tools δεν ελέγχεται)' }

# 3. Firebase project of push-firebase.json
$state = Read-State
$projId = ''
$appId = ''
if ($state) {
    $projId = [string]$state.projectId
    $appId = [string]$state.appId
    Add-Hide $projId; Add-Hide $appId; Add-Hide ([string]$state.projectNumber)
}
$projOk = $false
$appOk = $false
if (-not (Test-Path -LiteralPath $StateFile)) {
    Say ('Έργο Firebase: δεν έχει φτιαχτεί ακόμα (δεν υπάρχει το {0})' -f $StateFile) 'Yellow'
} elseif ($projId -notmatch '^gw-app-push-[a-z0-9]{6}$') {
    Say ('ΠΡΟΣΟΧΗ: το {0} δεν έχει σωστό id έργου. Στείλε την αναφορά στο Claude.' -f $StateFile) 'Red'
} else {
    $stTxt = [string]$state.status
    if ($stTxt -ne 'done') { Say ('Έργο Firebase {0}: μισοτελειωμένο (βήμα: {1}). Τρέξε ξανά -Apply -Firebase: συνεχίζει από εκεί.' -f $projId, $stTxt) 'Yellow' }
    if ($stTxt -eq 'creating') {
        # Not a Firebase project yet (for example the Terms were not accepted): nothing to look up.
    } elseif ($account) {
        $apps = Get-FbApps $projId
        if ($apps.ok) {
            $projOk = $true
            foreach ($x in $apps.apps) { if ([string]$x.packageName -eq $Package) { $appOk = $true; Add-Hide ([string]$x.appId) } }
            Say ('Έργο Firebase {0}: υπάρχει. Εφαρμογή Android {1}: {2}' -f $projId, $Package, (YesNo $appOk)) $(if ($appOk) { 'Green' } else { 'Yellow' })
        } else {
            Say ('Έργο Firebase {0}: ΔΕΝ βρέθηκε στον λογαριασμό {1} (άλλος λογαριασμός ή σβήστηκε).' -f $projId, $account) 'Yellow'
        }
    } else {
        Say ('Έργο Firebase {0}: γραμμένο στο push-firebase.json (χωρίς σύνδεση δεν ελέγχεται)' -f $projId)
    }
}

# 4. Expo / EAS (only names of variables, never values)
$app = Read-AppInfo
$script:CredLink = 'https://expo.dev/accounts/gear-world/projects/gear-world/credentials'
if ($app) { $script:CredLink = 'https://expo.dev/accounts/{0}/projects/{1}/credentials' -f $app.owner, $app.slug }
$expoUser = ''
$envNow = @{ ok = $false; production = $false; preview = $false }
if (-not $app) {
    Say ('Εφαρμογή στον υπολογιστή: δεν βρέθηκε το {0}\app.json (στήνεται με gw-app-dev -Apply).' -f $AppDir) 'Yellow'
} elseif (-not $app.linked) {
    Say 'Εφαρμογή στον υπολογιστή: λείπει η σύνδεση με το έργο Expo (projectId στο app.json). Στείλε την αναφορά στο Claude.' 'Yellow'
} elseif (-not $script:Npx -or -not $node.easOk) {
    Say 'Expo: δεν ελέγχθηκε (χρειάζεται Node.js 20.18.3 ή 22+ με npx).' 'Yellow'
} else {
    $expoUser = Get-ExpoUser
    if (-not $expoUser) {
        Say 'Expo: δεν είσαι συνδεδεμένος σε αυτόν τον υπολογιστή.' 'Yellow'
    } else {
        Say ('Expo: συνδεδεμένος ως {0}' -f $expoUser) 'Green'
        $envNow = Get-EnvState
        if ($envNow.ok) { Say ('Μεταβλητή {0} στο EAS: production {1}, preview {2} (οι τιμές δεν διαβάζονται ποτέ)' -f $EnvName, (YesNo $envNow.production), (YesNo $envNow.preview)) $(if ($envNow.production -and $envNow.preview) { 'Green' } else { 'Yellow' }) }
        else { Say ('Μεταβλητή {0} στο EAS: δεν διαβάστηκε η λίστα.' -f $EnvName) 'Yellow' }
    }
}
Say ('Κλειδί FCM V1 στο EAS: δεν υπάρχει εντολή μόνο-ανάγνωσης. Δες εδώ αν γράφει «FCM V1 service account key»: {0}' -f $script:CredLink)
if (Test-Path -LiteralPath $KeyFile) { Say ('ΠΡΟΣΟΧΗ: υπάρχει αρχείο κλειδιού στον φάκελο της εφαρμογής ({0}). Σβήνεται στην αρχή του -Apply -FcmKey.' -f $KeyFile) 'Yellow' }
if (Test-Path -LiteralPath $Marker) { Say 'ΠΡΟΣΟΧΗ: έμεινε εξαίρεση πολιτικής από προηγούμενη εκτέλεση. Σβήνεται στην αρχή του -Apply -FcmKey -AllowKeyOnce.' 'Yellow' }

# 5. Optional READ-ONLY org-policy check
if ($PolicyCheck -and -not $Apply) {
    Say ''
    Say 'Έλεγχος πολιτικής οργανισμού για κλειδιά (μόνο ανάγνωση):' 'Cyan'
    if (-not $fbInstalled -or -not $account -or -not $projOk) {
        Say '  Χρειάζεται πρώτα firebase-tools, σύνδεση και έργο Firebase (-Apply -Firebase).' 'Yellow'
    } else {
        $helper = Copy-Helper
        $hl = New-Object System.Collections.Generic.List[string]
        $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
        & node $helper policy --lib $script:FbLib --project $projId --marker $Marker | ForEach-Object { $t = [string]$_; $hl.Add($t); Show-HelperLine $t }
        $hc = $LASTEXITCODE
        $ErrorActionPreference = $old
        if ($hc -eq 3) { Say ('  Η πολιτική μπλοκάρει τα κλειδιά: θα χρειαστεί το -AllowKeyOnce με τη φράση {0}.' -f $PolicyPhrase) 'Yellow' }
        elseif ($hc -eq 5) { Say '  Δεν διαβάστηκε (συνήθως επειδή το API ενεργοποιείται στο -Apply -FcmKey). Το -Apply -FcmKey ελέγχει ξανά.' 'Yellow' }
        elseif ($hc -ne 0) { Say ('  Ο έλεγχος δεν έγινε (κωδικός {0}). Στείλε την αναφορά στο Claude.' -f $hc) 'Yellow' }
    }
}

if (-not $Apply) {
    Say ''
    if (-not $projOk -or -not $appOk -or -not ($envNow.production -and $envNow.preview)) { Say ('Επόμενο βήμα: -Apply -Firebase με τη φράση {0}.' -f $FirebasePhrase) }
    else { Say ('Επόμενο βήμα: -Apply -FcmKey με τη φράση {0} (πρώτα, αν θέλεις, -PolicyCheck).' -f $KeyPhrase) }
    Say 'Μόνο έλεγχος (χωρίς -Apply): δεν άλλαξε τίποτα.' 'Green'
    if ($state -or $envNow.production -or $envNow.preview) { Show-Rollback '' }
    Finish 0
}

# ---------------------------------------------------------------------------------------------------------------
# Checks common to both Apply modes (read-only). Nothing has changed yet.
if (-not $node.fb -or -not $node.easOk) { Say 'Πρώτα χρειάζεται νεότερο Node.js. Δεν άλλαξε τίποτα.' 'Red'; Finish 3 }
if (-not $npm -or -not $script:Npx) { Say 'Δεν βρέθηκαν τα npm/npx (έρχονται μαζί με το Node.js). Δεν άλλαξε τίποτα.' 'Red'; Finish 3 }
if (-not $app -or -not $app.linked) { Say 'Η εφαρμογή δεν έχει στηθεί σε αυτόν τον υπολογιστή (gw-app-dev -Apply). Δεν άλλαξε τίποτα.' 'Red'; Finish 2 }
if ($app.package -ne $Package) { Say ('Το app.json γράφει άλλο πακέτο Android ({0}). Δεν άλλαξε τίποτα. Στείλε την αναφορά στο Claude.' -f $app.package) 'Red'; Finish 2 }
if (-not $expoUser) { Say 'Δεν είσαι συνδεδεμένος στο Expo σε αυτόν τον υπολογιστή. Δεν άλλαξε τίποτα. Στείλε την αναφορά στο Claude για τη σύνδεση.' 'Red'; Finish 4 }
if (-not $envNow.ok) { Say ('Δεν διάβασα τις μεταβλητές του EAS, οπότε δεν γράφω την κατάσταση πριν. Δεν άλλαξε τίποτα.') 'Red'; Finish 4 }

# ===============================================================================================================
# MODE 2: Firebase project, Android app, google-services.json -> EAS secret file variable
if ($Firebase) {
    Say ''
    Say 'Τι θα γίνει με -Apply -Firebase:' 'Cyan'
    Say ('  1. Εγκατάσταση firebase-tools {0} στο {1} (μόνο αν λείπει, 1-3 λεπτά).' -f $script:FbVer, $script:FbDir)
    Say '  2. Σύνδεση στο Firebase με τον λογαριασμό Google που θα διαλέξεις (Workspace ή Gmail).'
    Say ('  3. Νέο έργο Firebase «{0}» (ή συνέχεια του έργου στο push-firebase.json).' -f $ProjectName)
    Say ('  4. Εφαρμογή Android «{0}» με πακέτο {1}.' -f $AndroidName, $Package)
    Say '  5. Το google-services.json κατεβαίνει σε ιδιωτικό προσωρινό φάκελο που σβήνεται στο τέλος.'
    Say ('  6. Ανεβαίνει στο EAS ως μυστικό αρχείο {0} (production και preview).' -f $EnvName)
    Say '  ΔΕΝ αλλάζουν: η εφαρμογή στα κινητά, τα stores, το Hub, τα sites, το Cloudflare και οι D1.'
    if (-not (Confirm-Approval $FirebasePhrase $Approve)) { Say 'Δεν δόθηκε έγκριση: σταμάτησα χωρίς αλλαγές.' 'Yellow'; Finish 1 }
    Say ('Έγκριση: {0}' -f $FirebasePhrase) 'Green'
    Save-Before 'firebase' $envNow
    if ($envNow.production -or $envNow.preview) { Say ('  Το {0} υπήρχε ήδη: θα αντικατασταθεί. Η παλιά τιμή δεν ξαναμπαίνει (είναι μυστική).' -f $EnvName) 'Yellow' }

    $code = 0
    $done = $false
    try {
        do {
            # Step 1: firebase-tools, pinned, only inside its own folder
            if (-not (Test-FbInstalled)) {
                Say ''
                Say ('Βήμα 1/6: εγκατάσταση firebase-tools {0} (1-3 λεπτά, άφησέ το να τελειώσει)...' -f $script:FbVer) 'Cyan'
                if (-not (Test-Path -LiteralPath $script:FbDir)) { New-Item -ItemType Directory -Path $script:FbDir -Force | Out-Null }
                $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
                & $npm --prefix $script:FbDir install ('firebase-tools@' + $script:FbVer) --no-audit --no-fund
                $ic = $LASTEXITCODE
                $ErrorActionPreference = $old
                if ($ic -ne 0 -or -not (Test-FbInstalled)) { Say ('Η εγκατάσταση σταμάτησε (κωδικός {0}). Στείλε την αναφορά και ό,τι γράφει η οθόνη στο Claude.' -f $ic) 'Red'; $code = 9; break }
                Say ('firebase-tools {0}: OK' -f $script:FbVer) 'Green'
            } else {
                Say ('Βήμα 1/6: firebase-tools {0} υπάρχει ήδη.' -f $script:FbVer) 'Green'
            }

            # Step 2: sign-in (interactive, in this window and the browser)
            Say ''
            Say 'Βήμα 2/6: σύνδεση στο Firebase.' 'Cyan'
            Say '  Αν ρωτήσει «Enable Gemini in Firebase features?»  ->  γράψε n και Enter.'
            Say '  Αν ρωτήσει «Allow Firebase to collect CLI and Emulator Suite usage and error reporting information?»  ->  γράψε n και Enter.'
            Say '  Μετά ανοίγει ο browser: διάλεξε τον λογαριασμό Google (Workspace ή Gmail) και πάτα «Allow».'
            Say '  Αν γράψει «Already logged in as …», δεν ρωτά τίποτα. (Άλλος λογαριασμός: η ίδια εντολή με -Reauth.)'
            $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
            Push-Location -LiteralPath $script:Tmp
            if ($Reauth) { & node $script:FbJs login --reauth } else { & node $script:FbJs login }
            $lc = $LASTEXITCODE
            Pop-Location
            $ErrorActionPreference = $old
            $account = Get-FbAccount
            if (-not $account) { Say ('Η σύνδεση στο Firebase δεν έγινε (κωδικός {0}). Δεν φτιάχτηκε τίποτα στο Firebase.' -f $lc) 'Red'; $code = 4; break }
            Say ('Σύνδεση Firebase: ως {0}' -f $account) 'Green'

            # Step 3: the project (random id, written down before it is made so a retry continues with it)
            Say ''
            Say ('Βήμα 3/6: έργο Firebase «{0}» (30-90 δευτερόλεπτα)...' -f $ProjectName) 'Cyan'
            $state = Read-State
            $projId = ''
            $ready = $false
            if ($state -and ([string]$state.projectId) -match '^gw-app-push-[a-z0-9]{6}$') {
                $projId = [string]$state.projectId
                Add-Hide $projId
                if (@('firebase', 'app', 'done') -contains [string]$state.status) { $ready = $true }
            }
            if ($ready) {
                $apps = Get-FbApps $projId
                if (-not $apps.ok) {
                    Say ('Το έργο {0} του push-firebase.json δεν βρέθηκε στον λογαριασμό {1}.' -f $projId, $account) 'Red'
                    Say ('  Συνδέσου με τον λογαριασμό που το έφτιαξε ({0}): η ίδια εντολή με -Reauth. Ή στείλε την αναφορά στο Claude.' -f [string]$state.account)
                    $code = 6; break
                }
                Say ('Το έργο {0} υπάρχει ήδη: συνεχίζω με αυτό.' -f $projId) 'Green'
            } else {
                $fromState = [bool]$projId
                $made = $false
                for ($try = 1; $try -le 2 -and -not $made; $try++) {
                    if (-not $projId) { $projId = New-ProjectId; $fromState = $false }
                    Add-Hide $projId
                    Write-State @{ projectId = $projId; displayName = $ProjectName; packageName = $Package; account = $account; status = 'creating'; firebaseTools = $script:FbVer }
                    $r = Invoke-Fb @('projects:create', $projId, '-n', $ProjectName, '--non-interactive', '--json')
                    $j = Read-Json $r.text
                    if ($r.code -eq 0 -and $j -and $j.status -eq 'success') {
                        $made = $true
                        if ($j.result -and $j.result.projectNumber) { Add-Hide ([string]$j.result.projectNumber); Write-State @{ projectNumber = [string]$j.result.projectNumber } }
                        break
                    }
                    $err = $r.text
                    if ($j -and $j.error) { $err = [string]$j.error }
                    if ($err -match 'already a project with ID') {
                        if ($fromState) {
                            # Made by the earlier run (for example before the Terms were accepted): add Firebase to it.
                            $r2 = Invoke-Fb @('projects:addfirebase', $projId, '--non-interactive', '--json')
                            $j2 = Read-Json $r2.text
                            if ($r2.code -eq 0 -and $j2 -and $j2.status -eq 'success') { $made = $true; break }
                            if ((Get-FbApps $projId).ok) { $made = $true; break }
                            $err = $r2.text
                            if ($j2 -and $j2.error) { $err = [string]$j2.error }
                            break
                        }
                        $projId = ''
                        continue
                    }
                    break
                }
                if (-not $made) {
                    if (Test-Tos $err) {
                        Say 'Το Firebase ζητά πρώτα να δεχτείς τους όρους χρήσης του (Terms of Service) με αυτόν τον λογαριασμό.' 'Yellow'
                        Say ('  1. Άνοιξε: {0}' -f $TosLink)
                        Say ('  2. Συνδέσου με τον ίδιο λογαριασμό ({0}), τσέκαρε ότι δέχεσαι τους όρους και πάτα «Continue». Μην φτιάξεις έργο εκεί.' -f $account)
                        Say '  3. Τρέξε ξανά την ίδια εντολή: συνεχίζει με το ίδιο id έργου (γραμμένο στο push-firebase.json).'
                        $code = 5; break
                    }
                    Say 'Το έργο Firebase δεν φτιάχτηκε. Στείλε την αναφορά στο Claude.' 'Red'
                    Say ('  Firebase: {0}' -f (($err -split "`r?`n")[0])) 'Red'
                    $code = 9; break
                }
                Write-State @{ status = 'firebase' }
                Say ('Έργο Firebase: {0} (OK)' -f $projId) 'Green'
            }

            # Step 4: the Android app
            Say ''
            Say ('Βήμα 4/6: εφαρμογή Android {0}...' -f $Package) 'Cyan'
            $appId = ''
            $apps = Get-FbApps $projId
            foreach ($x in $apps.apps) { if ([string]$x.packageName -eq $Package) { $appId = [string]$x.appId; break } }
            if ($appId) {
                Add-Hide $appId
                Say 'Η εφαρμογή Android υπάρχει ήδη: συνεχίζω με αυτήν.' 'Green'
            } else {
                $r = Invoke-Fb @('apps:create', 'ANDROID', $AndroidName, '--package-name', $Package, '--project', $projId, '--non-interactive', '--json')
                $j = Read-Json $r.text
                if ($r.code -eq 0 -and $j -and $j.status -eq 'success' -and $j.result -and $j.result.appId) { $appId = [string]$j.result.appId }
                if (-not $appId) {
                    $err = $r.text
                    if ($j -and $j.error) { $err = [string]$j.error }
                    Say 'Η εφαρμογή Android δεν καταχωρήθηκε. Στείλε την αναφορά στο Claude.' 'Red'
                    Say ('  Firebase: {0}' -f (($err -split "`r?`n")[0])) 'Red'
                    $code = 9; break
                }
                Add-Hide $appId
            }
            Write-State @{ appId = $appId; status = 'app' }
            Say ('Εφαρμογή Android: {0} (OK)' -f $appId) 'Green'

            # Step 5: google-services.json into the private temp folder (never with --json: that would print it)
            Say ''
            Say 'Βήμα 5/6: google-services.json (σε ιδιωτικό προσωρινό φάκελο)...' 'Cyan'
            $gs = Join-Path $script:Tmp 'google-services.json'
            $r = Invoke-Fb @('apps:sdkconfig', 'ANDROID', $appId, '--project', $projId, '--out', $gs, '--non-interactive')
            if ($r.code -ne 0 -or -not (Test-Path -LiteralPath $gs)) { Say ('Το google-services.json δεν κατέβηκε (κωδικός {0}). Στείλε την αναφορά στο Claude.' -f $r.code) 'Red'; $code = 9; break }
            $pkgs = @(Get-GsPackages $gs)
            if (-not ($pkgs -contains $Package)) {
                Say ('Το google-services.json δεν είναι για το {0}: ΔΕΝ ανέβηκε. Στείλε την αναφορά στο Claude.' -f $Package) 'Red'
                $code = 6; break
            }
            Say ('google-services.json: για το {0} (OK)' -f $Package) 'Green'

            # Step 6: upload to EAS as a secret file variable, from the app folder
            Say ''
            Say ('Βήμα 6/6: ανέβασμα στο EAS ως {0} (μυστικό αρχείο, production και preview)...' -f $EnvName) 'Cyan'
            $r = Invoke-EasCapture @('env:set', '--name', $EnvName, '--type', 'file', '--value', $gs, '--visibility', 'secret', '--environment', 'production', '--environment', 'preview', '--non-interactive')
            if ($r.code -ne 0) { Say ('Το ανέβασμα στο EAS δεν έγινε (κωδικός {0}). Στείλε την αναφορά στο Claude.' -f $r.code) 'Red'; $code = 9; break }
            $after = Get-EnvState
            if (-not ($after.production -and $after.preview)) { Say ('Το EAS δεν δείχνει το {0} σε production και preview. Στείλε την αναφορά στο Claude.' -f $EnvName) 'Red'; $code = 9; break }
            Write-State @{ status = 'done'; googleServicesJsonUploaded = (Get-Date).ToString('yyyy-MM-ddTHH:mm:ssK') }
            Say ('{0} στο EAS: production ΝΑΙ, preview ΝΑΙ (OK)' -f $EnvName) 'Green'
            $done = $true
        } while ($false)
    } finally {
        $gone = Remove-Tmp
        if ($gone) { Say 'Ο προσωρινός φάκελος (google-services.json και debug log) σβήστηκε.' 'Green' }
        else { Say ('ΠΡΟΣΟΧΗ: ο προσωρινός φάκελος δεν σβήστηκε: {0}' -f $script:Tmp) 'Red' }
    }
    if ($done) {
        Say ''
        Say ('Έτοιμο. Τα ids γράφτηκαν στο {0} (εδώ φαίνονται κρυμμένα).' -f $StateFile) 'Green'
        Say ('  Λογαριασμός Google: {0}. Έργο: {1}. Εφαρμογή Android: {2}.' -f $account, $projId, $appId)
        Say ('Επόμενο βήμα: -Apply -FcmKey με τη φράση {0}.' -f $KeyPhrase)
    }
    Show-Rollback ''
    Finish $code
}

# ===============================================================================================================
# MODE 3 / 4: FCM V1 key -> eas credentials (and, only if a policy blocks keys, a project-only exception)
$state = Read-State
$projId = ''
if ($state) { $projId = [string]$state.projectId; Add-Hide $projId; Add-Hide ([string]$state.appId) }
if (-not (Test-FbInstalled)) { Say 'Λείπει η firebase-tools: τρέξε πρώτα -Apply -Firebase. Δεν άλλαξε τίποτα.' 'Red'; Finish 2 }
if (-not $account) { Say 'Δεν έχει γίνει σύνδεση στο Firebase: τρέξε πρώτα -Apply -Firebase (κάνει και τη σύνδεση). Δεν άλλαξε τίποτα.' 'Red'; Finish 4 }
if (-not $state -or [string]$state.status -ne 'done' -or $projId -notmatch '^gw-app-push-[a-z0-9]{6}$') { Say 'Το έργο Firebase δεν έχει τελειώσει: τρέξε πρώτα -Apply -Firebase. Δεν άλλαξε τίποτα.' 'Red'; Finish 2 }
if (-not $projOk) { Say ('Το έργο {0} δεν βρέθηκε στον λογαριασμό {1}. Δεν άλλαξε τίποτα. Στείλε την αναφορά στο Claude.' -f $projId, $account) 'Red'; Finish 6 }
if (-not (Test-Path -LiteralPath $HelperSrc)) { Say 'Λείπει το gw-app-push-key.cjs από αυτή την έκδοση. Δεν άλλαξε τίποτα.' 'Red'; Finish 2 }

Say ''
Say 'Τι θα γίνει με -Apply -FcmKey:' 'Cyan'
Say '  1. Ενεργοποιούνται στο έργο τα IAM, Firebase Cloud Messaging και Org Policy APIs (1-3 λεπτά).'
Say '  2. Ελέγχεται αν η πολιτική του οργανισμού επιτρέπει κλειδιά.'
Say ('  3. Φτιάχνεται ΕΝΑ κλειδί του firebase-adminsdk στο αρχείο {0} (το PowerShell δεν το διαβάζει).' -f $KeyFile)
Say '  4. Ανοίγει το «eas credentials» για να το ανεβάσεις στο Expo (σου γράφω τι να διαλέξεις).'
Say '  5. Στο τέλος το αρχείο του κλειδιού σβήνεται ΠΑΝΤΑ, ακόμα κι αν κάτι αποτύχει.'
if ($AllowKeyOnce) { Say '  Με -AllowKeyOnce: αν η πολιτική μπλοκάρει, μπαίνει εξαίρεση ΜΟΝΟ για αυτό το έργο όσο φτιάχνεται το κλειδί (έως ~10 λεπτά) και μετά σβήνεται ΠΑΝΤΑ.' 'Yellow' }
Say '  ΔΕΝ αλλάζουν: η εφαρμογή στα κινητά, τα stores, το Hub, τα sites, το Cloudflare και οι D1.'
if (-not (Confirm-Approval $KeyPhrase $KeyApprove)) { Say 'Δεν δόθηκε έγκριση: σταμάτησα χωρίς αλλαγές.' 'Yellow'; Finish 1 }
Say ('Έγκριση: {0}' -f $KeyPhrase) 'Green'
if ($AllowKeyOnce) {
    if (-not (Confirm-Approval $PolicyPhrase $PolicyApprove)) { Say 'Δεν δόθηκε έγκριση για την εξαίρεση πολιτικής: σταμάτησα χωρίς αλλαγές.' 'Yellow'; Finish 1 }
    Say ('Έγκριση: {0}' -f $PolicyPhrase) 'Green'
}
Save-Before 'fcmkey' $envNow
if ($state.fcmKeyCreated) { Say ('  Ένα κλειδί είχε φτιαχτεί ήδη στις {0}: τώρα φτιάχνεται νέο (το παλιό, αν δεν χρειάζεται, σβήνεται στο βήμα 4 της επαναφοράς).' -f [string]$state.fcmKeyCreated) 'Yellow' }
Say '  Κλειδί FCM V1 στο EAS πριν: δεν διαβάζεται χωρίς αλλαγή. Αν στο eas γράψει «already set up», υπήρχε ήδη.'

# The key file must never be uploaded with the app or kept in a backup.
if (-not (Test-GitIgnoreLine)) {
    $gi = Join-Path $AppDir '.gitignore'
    [System.IO.File]::AppendAllText($gi, ("`n# Gear World push: the FCM key file never leaves this PC (gw-app-push-setup)`n" + $KeyName + "`n"), (New-Object System.Text.UTF8Encoding($false)))
    Say ('Το {0} μπήκε στο .gitignore της εφαρμογής (δεν ανεβαίνει ποτέ με το EAS).' -f $KeyName) 'Green'
}
if (Test-Path -LiteralPath $KeyFile) { Remove-Item -LiteralPath $KeyFile -Force; Say 'Παλιό αρχείο κλειδιού σβήστηκε (χωρίς να διαβαστεί).' 'Yellow' }
$helper = Copy-Helper
$keyPrefix = ''
$code = 0
$credCode = -1
$keyMade = $false
try {
    do {
        $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
        if ($AllowKeyOnce -and (Test-Path -LiteralPath $Marker)) {
            Say 'Σβήνω πρώτα την εξαίρεση που έμεινε από προηγούμενη εκτέλεση...'
            & node $helper restore --lib $script:FbLib --marker $Marker | ForEach-Object { Show-HelperLine ([string]$_) }
            if ($LASTEXITCODE -ne 0) { $ErrorActionPreference = $old; $code = 9; break }
        }
        Say ''
        Say 'Κλειδί FCM V1 (ενεργοποίηση APIs, έλεγχος πολιτικής, κλειδί)...' 'Cyan'
        $ha = @($helper, 'key', '--lib', $script:FbLib, '--project', $projId, '--out', $KeyFile, '--retry-seconds', [string]$RetrySeconds, '--retry-minutes', ([string]$RetryMinutes).Replace(',', '.'))
        if ($AllowKeyOnce) { $ha += @('--allow-once', '--marker', $Marker) }
        $hl = New-Object System.Collections.Generic.List[string]
        & node @ha | ForEach-Object { $t = [string]$_; $hl.Add($t); Show-HelperLine $t }
        $hc = $LASTEXITCODE
        $ErrorActionPreference = $old
        foreach ($t in $hl) { if ($t.StartsWith('KEY_OK ')) { $keyPrefix = $t.Substring(7).Trim() } }
        if ($AllowKeyOnce -and $hl.Contains('POLICY OK') -and -not (@($hl | Where-Object { $_.StartsWith('OVERRIDE_SET') }).Count)) { Say '  Η πολιτική επέτρεψε το κλειδί: η εξαίρεση δεν χρειάστηκε και δεν μπήκε.' 'Green' }
        if ($hc -eq 3) {
            Say ''
            Say 'Η πολιτική του οργανισμού δεν επιτρέπει κλειδιά για αυτό το έργο: δεν φτιάχτηκε κλειδί.' 'Yellow'
            if (-not $AllowKeyOnce) { Say ('  Λύση: η ίδια εντολή με -AllowKeyOnce και τη φράση {0} (εξαίρεση μόνο για αυτό το έργο, σβήνεται αμέσως μετά).' -f $PolicyPhrase) }
            else { Say '  Η εξαίρεση σβήστηκε. Ξαναδοκίμασε σε 15-30 λεπτά ή στείλε την αναφορά στο Claude.' }
            $code = 3; break
        }
        if ($hc -eq 6) {
            Say ''
            Say 'Για την εξαίρεση χρειάζεται ο ρόλος «Organization Policy Administrator» στον οργανισμό. ΔΕΝ τον δίνω μόνος μου.' 'Yellow'
            Say ('  1. Άνοιξε: {0}' -f $IamLink)
            Say '  2. Πάνω αριστερά διάλεξε τον ΟΡΓΑΝΙΣΜΟ (όχι το έργο).'
            Say ('  3. «Grant access»: λογαριασμός {0}, ρόλος «Organization Policy Administrator», «Save».' -f $account)
            Say '  4. Τρέξε ξανά την ίδια εντολή. Δεν άλλαξε τίποτα στην πολιτική.'
            $code = 6; break
        }
        if ($hc -ne 0 -or -not $keyPrefix -or -not (Test-Path -LiteralPath $KeyFile)) {
            Say ''
            if ($hc -eq 4) { Say 'Δεν έχει γίνει σύνδεση στο Firebase: τρέξε -Apply -Firebase.' 'Red' }
            elseif ($hc -eq 7) { Say 'Υπάρχει ήδη πολιτική στο έργο: δεν την άγγιξα. Στείλε την αναφορά στο Claude.' 'Red' }
            elseif ($hc -eq 8) { Say 'Ο λογαριασμός firebase-adminsdk δεν φάνηκε ακόμα: ξαναδοκίμασε σε 10 λεπτά.' 'Red' }
            elseif ($hc -eq 9) { Say 'Η εξαίρεση πολιτικής δεν σβήστηκε: δες παρακάτω τι να κάνεις.' 'Red' }
            elseif ($hc -eq 10) { Say 'Αυτή η firebase-tools δεν έχει όσα χρειάζεται ο βοηθός. Στείλε την αναφορά στο Claude.' 'Red' }
            else { Say ('Το κλειδί δεν φτιάχτηκε (κωδικός {0}). Στείλε την αναφορά στο Claude.' -f $hc) 'Red' }
            $code = $hc
            if ($code -eq 0) { $code = 9 }
            break
        }
        $keyMade = $true
        Write-State @{ fcmKeyCreated = (Get-Date).ToString('yyyy-MM-ddTHH:mm:ssK') }

        # eas credentials: interactive, in this window
        Say ''
        Say 'Τώρα ανοίγει το «eas credentials». Διάλεξε με τα βελάκια και Enter:' 'Cyan'
        Say '  1. «Which build profile do you want to configure?»  ->  production'
        Say '  2. «What do you want to do?»  ->  Google Service Account'
        Say '  3.  ->  Manage your Google Service Account Key for Push Notifications (FCM V1)'
        Say '  4.  ->  Set up a Google Service Account Key for Push Notifications (FCM V1)'
        Say '  5. Αν ρωτήσει «Select the Google Service Account Key to use for FCM V1»  ->  [Upload a new service account key]'
        Say ('  6. «A Google Service Account JSON key has been found at … {0}. Would you like to use this file?»  ->  Y' -f $KeyName)
        Say ('     (αν ζητήσει «Path to Google Service Account file», γράψε: {0})' -f $KeyName)
        Say '  7. Όταν ξαναδείξει το μενού  ->  Exit'
        Say '  Αν γράψει «Google Service Account Key for FCM V1 already set up», υπήρχε ήδη: διάλεξε Exit.'
        $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
        Push-Location -LiteralPath $AppDir
        $env:EAS_NO_VCS = '1'
        $env:EAS_PROJECT_ROOT = $AppDir
        $env:EXPO_NO_TELEMETRY = '1'
        Write-Host ''
        & $script:Npx --yes eas-cli@latest credentials -p android
        $credCode = $LASTEXITCODE
        Pop-Location
        Remove-Item Env:\EAS_NO_VCS, Env:\EAS_PROJECT_ROOT -ErrorAction SilentlyContinue
        $ErrorActionPreference = $old
        if ($credCode -ne 0) { Say ('Το «eas credentials» έκλεισε με κωδικό {0}.' -f $credCode) 'Yellow'; $code = 9 }
    } while ($false)
} finally {
    # The key file is ALWAYS deleted (never read). Then the exception, if any, is removed.
    if (Test-Path -LiteralPath $KeyFile) { Remove-Item -LiteralPath $KeyFile -Force -ErrorAction SilentlyContinue }
    if (Test-Path -LiteralPath $KeyFile) { Say ('ΠΡΟΣΟΧΗ: το αρχείο του κλειδιού ΔΕΝ σβήστηκε: {0}. Σβήσ'' το με το χέρι.' -f $KeyFile) 'Red' }
    else { Say ('Το αρχείο του κλειδιού {0} σβήστηκε: δεν υπάρχει πια στον υπολογιστή.' -f $KeyName) 'Green' }
    if ($AllowKeyOnce -and (Test-Path -LiteralPath $Marker)) {
        $old = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
        & node $helper restore --lib $script:FbLib --marker $Marker | ForEach-Object { Show-HelperLine ([string]$_) }
        $ErrorActionPreference = $old
    }
    if (Test-Path -LiteralPath $Marker) {
        Say 'ΠΡΟΣΟΧΗ: η εξαίρεση πολιτικής μπορεί να μένει ακόμα. Τρέξε ξανά την ίδια εντολή (τη σβήνει πρώτα), ή:' 'Red'
        Say ('  https://console.cloud.google.com/iam-admin/orgpolicies  ->  έργο «{0}»  ->  Disable service account key creation  ->  «Delete policy» (επιστροφή στην πολιτική του οργανισμού).' -f $ProjectName)
    }
    [void](Remove-Tmp)
}
Say ''
if ($keyMade -and $credCode -eq 0) {
    Say 'Έτοιμο από την πλευρά του υπολογιστή.' 'Green'
    Say ('  Έλεγξε εδώ ότι γράφει «FCM V1 service account key» για το {0}: {1}' -f $Package, $script:CredLink)
    Say '  Αν ΔΕΝ το γράφει (π.χ. έκλεισες το μενού νωρίς), το κλειδί στο Google Cloud δεν χρησιμοποιείται: σβήσ'' το (βήμα 4 παρακάτω).'
}
Show-Rollback $keyPrefix
Finish $code
