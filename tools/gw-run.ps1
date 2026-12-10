<#
.SYNOPSIS
  Gear World runner: downloads ONE fixed version (commit) of the gear-world-code repo and runs one tool from it.

.DESCRIPTION
  Used for tools that need more than one file (for example a PowerShell script plus Node.js code).
  The version is a full commit SHA, so the code that runs is exactly the code that passed the automatic checks.
  The download goes to %TEMP% and is reused next time. Nothing else on the PC is changed by this runner.
  Any extra arguments are passed to the tool.
  -Chat '<chat name>': after the tool, one line says which Claude chat the report on the clipboard goes to
  (owner, 11 Nov 2026: every command ends with that line; chat 9 on 16 Nov 2026). Without -Chat nothing changes.
  Lessons L250 (owner, 29 Nov 2026, for all chats: "why does it not tell me when PowerShell finishes?"): after the tool,
  the owner's rule of 27 Nov 2026 is built in: 3 beeps (high when it finished, low when it stopped), a voice «Gear World.
  Command finished.» (or «… stopped.») and a Windows notification «Gear World – <tool>: ΕΤΟΙΜΟ» or «… ΣΦΑΛΜΑ», with the chat. -NoNotify (not passed to the tool) is for every gw-run of a paste except the
  LAST one, so the owner is told once, when everything is done; a step that STOPS always tells, even with -NoNotify.
  Tests only: GW_NO_NOTIFY (no sound, no notification), GW_NOTIFY_TEST_FILE (the notice is written to that file).
  Exit 30 = «ΠΡΟΣΟΧΗ» (10 Dec 2026): the tool did part of its work and kept the old data for the rest, so the next steps
  are safe (e.g. 3 of 5 Linkwise feeds came). Said in words (yellow line, notice «… ΠΡΟΣΟΧΗ», voice «… finished with a
  warning.», middle beeps); with -NoNotify it tells nothing, like a success, because tools\gw-chain.ps1 goes on and tells
  once at the end.
  When codeload.github.com cannot be reached (the owner's PC, 21 Nov 2026: its IPv4-only address does not answer there,
  lessons L212), the version is built from the newest complete older copy in %TEMP% plus the files that changed: GitHub's
  compare API lists them, each one is read from raw.githubusercontent.com and checked against its git blob SHA-1. So the
  command stays 3 lines. Tests only: GW_RUN_TEST_TEMP, GW_RUN_TEST_CODELOAD=fail, GW_RUN_TEST_API, GW_RUN_TEST_RAW.

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File gw-run.ps1 -Ref <40-character commit> -Tool tgw-import-plan
#>
param(
    [string]$Ref = '',
    [string]$Tool = '',
    [string]$LocalRepo = ''
)

$ErrorActionPreference = 'Stop'
$Owner = 'evangelos-gif'
$Repo = 'gear-world-code'

# Folder of the downloaded versions: <home>\gear-world-tools (tests: their own folder). On 23 Nov 2026 Norton removed
# gw-run.ps1 from %TEMP% ("IDP.WebShield.PSHelper36"); the owner excluded only C:\Users\vagge\gear-world-tools from its
# scans, so the versions and the tools run from there (lessons L222). Older versions in %TEMP% still serve as the base
# when codeload.github.com cannot be reached (L212).
$TempRoot = Join-Path $HOME 'gear-world-tools'
$OldRoots = @([System.IO.Path]::GetTempPath())
if ($env:GW_RUN_TEST_TEMP) { $TempRoot = [string]$env:GW_RUN_TEST_TEMP; $OldRoots = @() }
if (-not (Test-Path -LiteralPath $TempRoot)) { New-Item -ItemType Directory -Path $TempRoot -Force | Out-Null }

# The bytes of one web address (tests: of one file under a local folder instead).
function Read-Url([string]$Url, [string]$TestBase, [string]$TestName) {
    if ($TestBase) {
        $local = Join-Path $TestBase ($TestName -replace '/', [string][System.IO.Path]::DirectorySeparatorChar)
        return ,([System.IO.File]::ReadAllBytes($local))
    }
    $t = [System.IO.Path]::GetTempFileName()
    try {
        Invoke-WebRequest -UseBasicParsing -Uri $Url -OutFile $t
        return ,([System.IO.File]::ReadAllBytes($t))
    } finally {
        Remove-Item -LiteralPath $t -Force -ErrorAction SilentlyContinue
    }
}

# Git's blob SHA-1 of some bytes: the same as the "sha" GitHub gives for that file.
function Get-BlobSha([byte[]]$Bytes) {
    $head = [System.Text.Encoding]::ASCII.GetBytes('blob ' + $Bytes.Length + [char]0)
    $all = New-Object byte[] ($head.Length + $Bytes.Length)
    [Array]::Copy($head, $all, $head.Length)
    [Array]::Copy($Bytes, 0, $all, $head.Length, $Bytes.Length)
    $sha = [System.Security.Cryptography.SHA1]::Create()
    return (-join ($sha.ComputeHash($all) | ForEach-Object { $_.ToString('x2') }))
}

# Without codeload (L212): copy the newest complete older version found in the temporary folder, then apply the files
# GitHub's compare API lists between the two (each from raw.githubusercontent.com, checked by its blob SHA-1).
# Returns $true when the folder $Root holds the version $Ref.
function Build-FromOlder([string]$Ref, [string]$Cache, [string]$Root) {
    $cands = @(@($TempRoot) + $OldRoots | ForEach-Object { Get-ChildItem -LiteralPath $_ -Directory -Filter ($Repo + '-*') -ErrorAction SilentlyContinue } |
        Where-Object { $_.FullName -ne $Cache -and (Test-Path -LiteralPath (Join-Path $_.FullName 'download-complete.txt')) } |
        Sort-Object LastWriteTime -Descending)
    foreach ($c in $cands) {
        $baseRef = ([string](Get-Content -LiteralPath (Join-Path $c.FullName 'download-complete.txt') -TotalCount 1)).Trim()
        if ($baseRef -notmatch '^[0-9a-f]{40}$') { continue }
        $baseRoot = Join-Path $c.FullName ($Repo + '-' + $baseRef)
        if (-not (Test-Path -LiteralPath $baseRoot)) { continue }
        $pair = $baseRef + '...' + $Ref
        try {
            $bytes = Read-Url ('https://api.github.com/repos/{0}/{1}/compare/{2}' -f $Owner, $Repo, $pair) $env:GW_RUN_TEST_API ($pair + '.json')
            $cmp = [System.Text.Encoding]::UTF8.GetString($bytes) | ConvertFrom-Json
        } catch {
            continue
        }
        # Only from an older version of the same line ("ahead"); the compare API lists at most 300 files.
        if (@('ahead', 'identical') -notcontains [string]$cmp.status) { continue }
        $files = @()
        if ($cmp.files) { $files = @($cmp.files) }
        if ($files.Count -ge 300) { continue }
        Write-Host ('Το codeload.github.com δεν απαντά: φτιάχνω την έκδοση {0} από την {1} και {2} αρχεία που άλλαξαν, με έλεγχο SHA-1 ένα-ένα...' -f $Ref.Substring(0, 7), $baseRef.Substring(0, 7), $files.Count)
        if (Test-Path -LiteralPath $Cache) { Remove-Item -LiteralPath $Cache -Recurse -Force }
        New-Item -ItemType Directory -Path $Cache -Force | Out-Null
        Copy-Item -LiteralPath $baseRoot -Destination $Root -Recurse
        $ok = $true
        foreach ($f in $files) {
            $path = [string]$f.filename
            $sep = [string][System.IO.Path]::DirectorySeparatorChar
            $local = Join-Path $Root ($path -replace '/', $sep)
            $state = [string]$f.status
            if ($state -eq 'renamed' -and $f.previous_filename) {
                $prev = Join-Path $Root (([string]$f.previous_filename) -replace '/', $sep)
                if (Test-Path -LiteralPath $prev) { Remove-Item -LiteralPath $prev -Force }
            }
            if ($state -eq 'removed') {
                if (Test-Path -LiteralPath $local) { Remove-Item -LiteralPath $local -Force }
                continue
            }
            $enc = (@($path -split '/') | ForEach-Object { [Uri]::EscapeDataString($_) }) -join '/'
            try {
                $b = Read-Url ('https://raw.githubusercontent.com/{0}/{1}/{2}/{3}' -f $Owner, $Repo, $Ref, $enc) $env:GW_RUN_TEST_RAW $path
            } catch {
                Write-Host ('Δεν κατέβηκε το αρχείο {0}.' -f $path) -ForegroundColor Yellow
                $ok = $false
                break
            }
            if ((Get-BlobSha $b) -ne [string]$f.sha) {
                Write-Host ('Το αρχείο {0} δεν ταιριάζει με το GitHub (SHA-1): δεν το χρησιμοποιώ.' -f $path) -ForegroundColor Yellow
                $ok = $false
                break
            }
            $dir = Split-Path -Parent $local
            if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
            [System.IO.File]::WriteAllBytes($local, $b)
        }
        if ($ok) { return $true }
        Remove-Item -LiteralPath $Cache -Recurse -Force -ErrorAction SilentlyContinue
    }
    return $false
}

if ($Tool -notmatch '^[a-z0-9][a-z0-9\-]{1,60}$') {
    Write-Host 'Λάθος όνομα εργαλείου. Στείλε στο Claude την εντολή που έτρεξες.' -ForegroundColor Red
    exit 2
}

if ($LocalRepo) {
    # Tests: run from a local copy instead of downloading.
    $root = (Resolve-Path -LiteralPath $LocalRepo).Path
} else {
    if ($Ref -notmatch '^[0-9a-f]{40}$') {
        Write-Host 'Λείπει η έκδοση (commit). Στείλε στο Claude την εντολή που έτρεξες.' -ForegroundColor Red
        exit 2
    }
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $cache = Join-Path $TempRoot ('gear-world-code-' + $Ref.Substring(0, 12))
    $root = Join-Path $cache ($Repo + '-' + $Ref)
    $marker = Join-Path $cache 'download-complete.txt'
    if (-not (Test-Path -LiteralPath $marker)) {
        Write-Host ('Κατεβάζω την έκδοση {0} του {1}...' -f $Ref.Substring(0, 7), $Repo)
        $oldProgress = $ProgressPreference
        $ProgressPreference = 'SilentlyContinue' # much faster downloads in Windows PowerShell 5.1
        $built = $false
        try {
            if (Test-Path -LiteralPath $cache) { Remove-Item -LiteralPath $cache -Recurse -Force }
            New-Item -ItemType Directory -Path $cache -Force | Out-Null
            $zip = Join-Path $cache 'code.zip'
            $url = 'https://codeload.github.com/{0}/{1}/zip/{2}' -f $Owner, $Repo, $Ref
            if ($env:GW_RUN_TEST_CODELOAD -eq 'fail') { throw 'test: codeload.github.com does not answer' }
            Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $zip
            Expand-Archive -LiteralPath $zip -DestinationPath $cache -Force
            Remove-Item -LiteralPath $zip -Force
            $built = $true
        } catch {
            Write-Host ('Η λήψη από το codeload.github.com δεν έγινε ({0}).' -f $_.Exception.Message) -ForegroundColor Yellow
        }
        if (-not $built) { $built = Build-FromOlder $Ref $cache $root }
        $ProgressPreference = $oldProgress
        if (-not $built) {
            Write-Host 'Δεν μπόρεσα να φτιάξω αυτή την έκδοση (ούτε από το codeload ούτε από παλιότερη έκδοση στο PC). Στείλε στο Claude ό,τι γράφει η οθόνη.' -ForegroundColor Red
            exit 3
        }
        Set-Content -LiteralPath $marker -Value $Ref -Encoding ASCII
    }
}

$toolPath = Join-Path (Join-Path $root 'tools') ($Tool + '.ps1')
if (-not (Test-Path -LiteralPath $toolPath)) {
    Write-Host ('Δεν βρέθηκε το εργαλείο {0} σε αυτή την έκδοση.' -f $Tool) -ForegroundColor Red
    exit 2
}

# -Chat '<name>' is read here and not passed to the tool (it is not a declared parameter, so every other argument
# reaches the tool exactly as before).
$Chat = ''
$NoNotify = $false
$rest = New-Object System.Collections.Generic.List[object]
$all = @($args)
for ($i = 0; $i -lt $all.Count; $i++) {
    if (([string]$all[$i]) -ieq '-Chat' -and ($i + 1) -lt $all.Count) { $Chat = [string]$all[$i + 1]; $i++; continue }
    if (([string]$all[$i]) -ieq '-NoNotify') { $NoNotify = $true; continue }
    $rest.Add($all[$i])
}

# Lessons L250: the sound, the voice and the Windows notification at the end of a command (the owner has dyschromatopsia,
# so the two outcomes differ by WORDS, voice and the beeps' pitch, never by colour). Never stops the command if Windows refuses.
# The Windows types are named as strings ([type]'...'), so a PowerShell without them (tests on Linux) never fails here.
function Show-GwNotice([bool]$Ok, [string]$ToolName, [int]$Code, [string]$ChatName, [bool]$Warn = $false) {
    # The owner's rule of 27 Nov 2026 (all chats): 3 beeps, a voice «Gear World. Command finished.» and a notification
    # «Gear World – <command>: ΕΤΟΙΜΟ» or «… ΣΦΑΛΜΑ» (and «… ΠΡΟΣΟΧΗ» for exit 30, 10 Dec 2026).
    if ($Warn) {
        $title = ('Gear World – {0}: ΠΡΟΣΟΧΗ' -f $ToolName)
        $text = ('Τελείωσε με ΠΡΟΣΟΧΗ (κωδικός {0}): δεν έγιναν όλα.' -f $Code)
        $say = 'Gear World. Command finished with a warning.'
        $hz = 659
    } elseif ($Ok) {
        $title = ('Gear World – {0}: ΕΤΟΙΜΟ' -f $ToolName)
        $text = 'Τελείωσε.'
        $say = 'Gear World. Command finished.'
        $hz = 988
    } else {
        $title = ('Gear World – {0}: ΣΦΑΛΜΑ' -f $ToolName)
        $text = ('Σταμάτησε (κωδικός {0}).' -f $Code)
        $say = 'Gear World. Command stopped.'
        $hz = 392
    }
    if ($ChatName) { $text = $text + (' Πήγαινε στη συζήτηση «{0}» και πάτα Ctrl+V.' -f $ChatName) }
    if ($title.Length -gt 60) { $title = $title.Substring(0, 60) }
    if ($text.Length -gt 250) { $text = $text.Substring(0, 250) }
    if ($env:GW_NOTIFY_TEST_FILE) {
        [System.IO.File]::AppendAllText([string]$env:GW_NOTIFY_TEST_FILE, ($title + ' | ' + $text + ' | ' + $say + [Environment]::NewLine), (New-Object System.Text.UTF8Encoding($false)))
        return
    }
    if ($env:GW_NO_NOTIFY) { return }
    Write-Host ''
    Write-Host ('Ειδοποίηση: {0}' -f $title)
    try {
        if ($Ok) { ([type]'System.Media.SystemSounds')::Asterisk.Play() } else { ([type]'System.Media.SystemSounds')::Hand.Play() }
    } catch { }
    try { for ($b = 0; $b -lt 3; $b++) { [Console]::Beep($hz, 300); Start-Sleep -Milliseconds 120 } } catch { }
    try {
        Add-Type -AssemblyName System.Speech -ErrorAction Stop
        $voice = New-Object -TypeName 'System.Speech.Synthesis.SpeechSynthesizer'
        $voice.Speak($say)
        $voice.Dispose()
    } catch { }
    try {
        Add-Type -AssemblyName System.Windows.Forms -ErrorAction Stop
        Add-Type -AssemblyName System.Drawing -ErrorAction Stop
        $icon = New-Object -TypeName 'System.Windows.Forms.NotifyIcon'
        if ($Ok -and -not $Warn) {
            $icon.Icon = ([type]'System.Drawing.SystemIcons')::Information
            $icon.BalloonTipIcon = 'Info'
        } else {
            $icon.Icon = ([type]'System.Drawing.SystemIcons')::Warning
            $icon.BalloonTipIcon = 'Warning'
        }
        $icon.Text = 'Gear World'
        $icon.BalloonTipTitle = $title
        $icon.BalloonTipText = $text
        $icon.Visible = $true
        $icon.ShowBalloonTip(20000)
        Start-Sleep -Seconds 8
        $icon.Dispose()
    } catch { }
}
$exe = (Get-Process -Id $PID).Path
$toolArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $toolPath) + @($rest.ToArray())
& $exe @toolArgs
$code = $LASTEXITCODE
# Exit 30 = «ΠΡΟΣΟΧΗ»: done in part, the rest kept as it was (see the help above).
$isWarn = ($code -eq 30)
$chatName = ''
if ($Chat) {
    $chatName = ($Chat -replace '[\r\n]', ' ').Trim()
    if ($code -eq 0) {
        Write-Host ('Αντιγράφηκε στο πρόχειρο. Πήγαινε στη συζήτηση με το Claude «{0}» και πάτα Ctrl+V.' -f $chatName) -ForegroundColor Green
    } elseif ($isWarn) {
        Write-Host ('ΠΡΟΣΟΧΗ (κωδικός {0}): τελείωσε, αλλά δεν έγιναν όλα. Αντιγράφηκε στο πρόχειρο. Πήγαινε στη συζήτηση με το Claude «{1}» και πάτα Ctrl+V.' -f $code, $chatName) -ForegroundColor Yellow
    } else {
        Write-Host ('Το εργαλείο σταμάτησε (κωδικός {0}). Πήγαινε στη συζήτηση με το Claude «{1}» και στείλε ό,τι γράφει η οθόνη (ή Ctrl+V).' -f $code, $chatName) -ForegroundColor Yellow
    }
}
# L250: once per paste when all went well (-NoNotify on the earlier steps), always when a step stopped. Exit 30 does
# not stop anything, so with -NoNotify it is quiet like a success (the chain tells at the end).
if (($code -ne 0 -and -not $isWarn) -or -not $NoNotify) { Show-GwNotice -Ok ($code -eq 0) -ToolName $Tool -Code $code -ChatName $chatName -Warn $isWarn }
exit $code
