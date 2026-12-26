<#
.SYNOPSIS
  Mega Stores: fresh Linkwise prices and catalogue every day, by itself, on the computer that is always on (lessons L382).

.DESCRIPTION
  The pages of the 5 big Linkwise stores on megastoresgearworld.com/gr/ (Kotsovolos 138, Public 469, Sephora 13026,
  e-shop.gr 11754, AB Vasilopoulos 12158) show a price only for 24 hours after its feed was read and their categories
  for 72 hours (L227, L228). This tool makes a Windows scheduled task that renews them once a day.

  -Step plan (default)  READ-ONLY. What the daily task will do, when, and whether it is there already.
  -Step install         CHANGES THIS COMPUTER, one approval: the phrase below. Makes the scheduled task (this Windows user,
                        only while signed in, no administrator rights), pinned to this version of the code. A task that is
                        there already is first kept as XML in the task folder. With -RunNow the first renewal follows at
                        once, in this window, under the same phrase.
  -Step run             The daily job itself (the task starts it; it needs the approval kept by install):
                          1. waits up to -WaitMinutes while another Gear World command runs on this computer, else skips;
                          2. linkwise-feed-download for the 5 programmes;
                          3. ogw-site -Step catalog: a D1 restore point first, then only the products that changed;
                          4. keeps the older copies of these 5 feeds for -KeepOldDays days, never fewer than one of each.
                        It never touches the clipboard, the 13 sites, the Hub or any other database, and never waits for
                        the keyboard. The site is not deployed.
  -Step remove          CHANGES THIS COMPUTER, one approval. Deletes the task and the approval; the site stays as it is.

  Exit codes: 0 done, 1 no approval, 2 wrong option, 3 the Linkwise code is not on this computer, 5 skipped because another
  command was running, 11 Windows did not make or delete the task, 12 a step of the renewal had a problem.
  Report: <home>\gear-world-reports\OGW_DAILY_<STEP>_<time>.txt
#>
param(
    [ValidateSet('plan', 'install', 'run', 'remove')]
    [string]$Step = 'plan',
    [switch]$Apply,
    [string]$Approve = '',
    [switch]$RunNow,
    [string]$Time = '07:20',
    [string]$TaskName = 'Gear World - Mega Stores daily',
    [int]$WaitMinutes = 120,
    [int]$KeepOldDays = 3,
    [string]$HomeDir = '',
    [string]$ToolsDir = '',
    [string]$OutDir = '',
    [string]$ChatName = '3 · Καταστήματα & Δίκτυα',
    [switch]$NoClipboard
)
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
if (-not $HomeDir) { $HomeDir = $HOME }
if (-not $ToolsDir) { $ToolsDir = $PSScriptRoot }
if (-not $OutDir) { $OutDir = Join-Path $HomeDir 'gear-world-reports' }
$TaskDir = Join-Path (Join-Path $HomeDir 'gear-world-tools') 'mega-daily'
$ApprovalFile = Join-Path $TaskDir 'approval.json'
$Archive = Join-Path (Join-Path $HomeDir 'Downloads') 'GW_AWIN_BULK_ARCHIVE'
$SecretFile = Join-Path (Join-Path $HomeDir 'gear-world-secrets') 'linkwise-code.dat'
$Programs = @('138', '469', '13026', '11754', '12158')
$PhraseInstall = 'ΕΓΚΡΙΝΩ ΕΡΓΑΣΙΑ MEGA STORES ΚΑΘΕ ΜΕΡΑ'
$PhraseRemove = 'ΕΓΚΡΙΝΩ ΣΒΗΣΙΜΟ ΕΡΓΑΣΙΑ MEGA STORES'
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$exe = Join-Path $PSHOME 'powershell.exe'
if (-not (Test-Path -LiteralPath $exe)) { $exe = (Get-Process -Id $PID).Path }

$L = New-Object System.Collections.Generic.List[string]
function Say([string]$text, [string]$color = '') {
    $L.Add($text)
    if ($color) { Write-Host $text -ForegroundColor $color } else { Write-Host $text }
}
function Finish([int]$code) {
    if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
    $file = Join-Path $OutDir ('OGW_DAILY_{0}_{1}.txt' -f $Step.ToUpperInvariant(), $stamp)
    $text = $L -join "`r`n"
    [System.IO.File]::WriteAllText($file, $text, (New-Object System.Text.UTF8Encoding($true)))
    # The daily run never touches the clipboard: the owner may be in the middle of a copy.
    $clip = (-not $NoClipboard -and $Step -ne 'run')
    if ($clip) { try { Set-Clipboard -Value $text } catch { } }
    Write-Host ''
    Write-Host ('Η αναφορά γράφτηκε: {0}' -f $file)
    if ($clip) { Write-Host ('Αντιγράφηκε στο πρόχειρο. Πήγαινε στη συζήτηση με το Claude «{0}» και πάτα Ctrl+V.' -f $ChatName) -ForegroundColor Green }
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
function Get-Task { return (Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue | Select-Object -First 1) }
# The version this copy is (the folder of gw-run ends with the full commit).
function Get-Ref {
    $m = [regex]::Match((Split-Path -Leaf $repo), '[0-9a-f]{40}$')
    if ($m.Success) { return $m.Value }
    return ''
}
# Another Gear World command of this computer (every one runs through gw-run.ps1), never this job itself.
function Get-OtherCommands {
    $found = @()
    try { $all = @(Get-CimInstance -ClassName Win32_Process -Filter "Name='powershell.exe' OR Name='pwsh.exe'") } catch { return $found }
    foreach ($p in $all) {
        $cl = [string]$p.CommandLine
        if ($p.ProcessId -eq $PID -or $cl -notmatch '(?i)gw-run\.ps1' -or $cl -match '(?i)ogw-daily') { continue }
        $m = [regex]::Match($cl, '(?i)-Tool\s+"?([a-z0-9-]+)')
        $n = 'gw-run'
        if ($m.Success) { $n = $m.Groups[1].Value }
        $found += $n
    }
    return $found
}
# One tool of this version in its own window-less PowerShell: never a question (NonInteractive), never the clipboard.
function Invoke-Tool([string]$name, [string[]]$more) {
    $path = Join-Path $ToolsDir ($name + '.ps1')
    $a = @('-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', $path) + $more + @('-OutDir', $OutDir, '-NoClipboard')
    $old = $ErrorActionPreference
    try {
        $ErrorActionPreference = 'Continue'
        & $exe @a 2>&1 | ForEach-Object { Write-Host ([string]$_) }
        return $LASTEXITCODE
    } finally { $ErrorActionPreference = $old }
}
# The report a tool of this run wrote: its lines go into this one.
function Add-Report([string]$filter, [datetime]$since) {
    $f = @(Get-ChildItem -LiteralPath $OutDir -Filter $filter -File -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime -ge $since } | Sort-Object LastWriteTime | Select-Object -Last 1)
    if ($f.Count -eq 0) { $L.Add('  (καμία αναφορά)'); return }
    foreach ($line in [System.IO.File]::ReadAllLines($f[0].FullName, [System.Text.Encoding]::UTF8)) { $L.Add('  ' + $line) }
}
# The older copies of these 5 feeds: after -KeepOldDays days they go, but the newest copy of each always stays.
function Clear-OldCopies {
    $oldRoot = Join-Path $Archive '_old'
    if (-not (Test-Path -LiteralPath $oldRoot)) { return 0 }
    $n = 0
    $limit = (Get-Date).AddDays(-1 * $KeepOldDays)
    foreach ($id in $Programs) {
        $copies = @(Get-ChildItem -LiteralPath $oldRoot -Recurse -File -Filter ('LINKWISE_{0}.csv.gz' -f $id) -ErrorAction SilentlyContinue |
            ForEach-Object { New-Object PSObject -Property @{ file = $_; at = $_.Directory.CreationTime } } | Sort-Object at -Descending)
        foreach ($c in @($copies | Select-Object -Skip 1)) {
            if ($c.at -ge $limit) { continue }
            $dir = $c.file.Directory.FullName
            try {
                Remove-Item -LiteralPath $c.file.FullName -Force
                $n++
                if (@(Get-ChildItem -LiteralPath $dir -Force).Count -eq 0) { Remove-Item -LiteralPath $dir -Force }
            } catch { }
        }
    }
    return $n
}
function Invoke-Renewal {
    if (-not (Test-Path -LiteralPath $SecretFile)) { Say ('🔴 ΠΡΟΒΛΗΜΑ: ο κωδικός του Linkwise δεν είναι σε αυτόν τον υπολογιστή ({0}). Δεν άλλαξε τίποτα.' -f $SecretFile) 'Red'; return 3 }
    $until = (Get-Date).AddMinutes($WaitMinutes)
    $told = $false
    while ($true) {
        $other = @(Get-OtherCommands)
        if ($other.Count -eq 0) { break }
        if ((Get-Date) -ge $until) { Say ('🟡 ΠΡΟΣΟΧΗ: έτρεχε άλλη εντολή ({0}) και περίμενα {1} λεπτά. Σήμερα δεν έγινε ανανέωση, δεν άλλαξε τίποτα.' -f ($other -join ', '), $WaitMinutes) 'Yellow'; return 5 }
        if (-not $told) { Say ('Τρέχει άλλη εντολή ({0}): περιμένω να τελειώσει, έως {1} λεπτά.' -f ($other -join ', '), $WaitMinutes) 'Yellow'; $told = $true }
        Start-Sleep -Seconds 30
    }
    $bad = 0
    $since = (Get-Date).AddSeconds(-2)
    Say ''
    Say '1. Φρέσκα feeds του Linkwise' 'Cyan'
    $c1 = Invoke-Tool 'linkwise-feed-download' @('-Program', ($Programs -join ','), '-Archive', $Archive, '-SecretFile', $SecretFile, '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ LINKWISE FEED DOWNLOAD')
    Add-Report 'LINKWISE_FEED_DOWNLOAD_*.txt' $since
    if ($c1 -ne 0) { $bad++; Say ('🟡 ΠΡΟΣΟΧΗ: η λήψη τελείωσε με κωδικό {0}. Ο κατάλογος παίρνει μόνο όσα feeds είναι φρέσκα.' -f $c1) 'Yellow' }
    Say ''
    Say '2. Κατάλογος και τιμές των Mega Stores' 'Cyan'
    $c2 = Invoke-Tool 'ogw-site' @('-Step', 'catalog', '-Program', ($Programs -join ','), '-Archive', $Archive, '-SecretFile', $SecretFile, '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ')
    Add-Report 'OGW_SITE_CATALOG_*.txt' $since
    if ($c2 -ne 0) { $bad++; Say ('🔴 ΠΡΟΒΛΗΜΑ: ο κατάλογος τελείωσε με κωδικό {0}.' -f $c2) 'Red' }
    Say ''
    $gone = Clear-OldCopies
    Say ('3. Παλιά αντίγραφα αυτών των 5 feeds που σβήστηκαν (πάνω από {0} μέρες, μένει πάντα το νεότερο): {1}' -f $KeepOldDays, $gone)
    Say ''
    if ($bad -gt 0) { Say '🔴 ΠΡΟΒΛΗΜΑ: η ανανέωση δεν ολοκληρώθηκε. Στείλε στο Claude αυτή την αναφορά.' 'Red'; return 12 }
    Say '🟢 ΕΤΟΙΜΟ: οι τιμές και ο κατάλογος των Mega Stores είναι φρέσκα για 24 ώρες.' 'Green'
    return 0
}

Say ('MEGA STORES, ΚΑΘΗΜΕΡΙΝΗ ΑΝΑΝΕΩΣΗ - {0} - {1}' -f $Step, (Get-Date -Format 'yyyy-MM-dd HH:mm')) 'Cyan'
if ($Time -notmatch '^([01]\d|2[0-3]):[0-5]\d$') { Say ('Λάθος ώρα: {0} (π.χ. 07:20)' -f $Time) 'Red'; Finish 2 }
if ($WaitMinutes -lt 0 -or $WaitMinutes -gt 180 -or $KeepOldDays -lt 1) { Say 'Λάθος -WaitMinutes (0 έως 180) ή -KeepOldDays (από 1).' 'Red'; Finish 2 }

if ($Step -eq 'run') {
    # The approval of install is what lets the task change the catalogue: without it nothing runs.
    $kept = ''
    if (Test-Path -LiteralPath $ApprovalFile) { try { $kept = [string]([System.IO.File]::ReadAllText($ApprovalFile, [System.Text.Encoding]::UTF8) | ConvertFrom-Json).phrase } catch { } }
    if (-not $Apply -or (Normalize-Phrase $kept) -ne (Normalize-Phrase $PhraseInstall)) { Say 'Δεν υπάρχει φυλαγμένη έγκριση για την καθημερινή εργασία: δεν άλλαξε τίποτα.' 'Yellow'; Finish 1 }
    Finish (Invoke-Renewal)
}

$task = Get-Task
if ($Step -eq 'remove') {
    if (-not $task) { Say 'Η εργασία δεν υπάρχει σε αυτόν τον υπολογιστή. Τίποτα για σβήσιμο.' 'Yellow' }
    else { Say ('Θα σβηστεί η εργασία των Windows «{0}». Το site και τα feeds μένουν όπως είναι.' -f $TaskName) }
    if (-not $Apply) { Say 'Μόνο ανάγνωση (χωρίς -Apply): δεν άλλαξε τίποτα.' 'Green'; Finish 0 }
    if (-not (Confirm-Approval $PhraseRemove)) { Say 'Δεν δόθηκε έγκριση: δεν άλλαξε τίποτα.' 'Yellow'; Finish 1 }
    if ($task) { try { Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false } catch { Say ('Τα Windows δεν έσβησαν την εργασία: {0}' -f $_.Exception.Message) 'Red'; Finish 11 } }
    if (Test-Path -LiteralPath $ApprovalFile) { Remove-Item -LiteralPath $ApprovalFile -Force }
    if (Get-Task) { Say 'Η εργασία είναι ακόμα εκεί: ΠΡΟΒΛΗΜΑ.' 'Red'; Finish 11 }
    Say '🟢 ΕΤΟΙΜΟ: η καθημερινή εργασία σβήστηκε.' 'Green'
    Finish 0
}

# plan and install
$ref = Get-Ref
$there = 'όχι'
if ($task) { $there = 'ναι' }
Say ('Υπολογιστής: {0} | η εργασία υπάρχει ήδη: {1}' -f $env:COMPUTERNAME, $there)
Say ''
Say 'Τι θα γίνει:'
Say ('  - Μία εργασία των Windows, «{0}», κάθε μέρα στις {1} (ώρα υπολογιστή), μόνο όσο είσαι συνδεδεμένος στα Windows.' -f $TaskName, $Time)
Say '  - Κάθε φορά: φρέσκα feeds για Κωτσόβολο, Public, Sephora, e-shop.gr και ΑΒ, σημείο επαναφοράς, και μετά μόνο ό,τι άλλαξε στον κατάλογο των Mega Stores.'
Say '  - Αν ο υπολογιστής ήταν κλειστός, τρέχει μόλις ανοίξει. Αν τρέχει άλλη εντολή, περιμένει έως 2 ώρες.'
Say '  - Δεν αλλάζουν: τα 13 sites, το Hub, η Group, το πρόχειρό σου. Ήχος ακούγεται μόνο αν κάτι αποτύχει.'
Say ('  - Από τα παλιά αντίγραφα αυτών των 5 feeds μένουν όσα είναι έως {0} ημερών, και πάντα το νεότερο.' -f $KeepOldDays)
if ($RunNow) { Say '  - Η πρώτη ανανέωση γίνεται αμέσως, σε αυτό το παράθυρο (περίπου 15 λεπτά).' }
Say ('  - Επαναφορά: ogw-daily -Step remove («{0}»).' -f $PhraseRemove)
if (-not (Test-Path -LiteralPath $SecretFile)) { Say ('🔴 ΠΡΟΒΛΗΜΑ: ο κωδικός του Linkwise δεν είναι σε αυτόν τον υπολογιστή ({0}).' -f $SecretFile) 'Red'; Finish 3 }
if ($Step -eq 'plan' -or -not $Apply) { Say ''; Say 'Μόνο ανάγνωση: δεν άλλαξε τίποτα.' 'Green'; Say ('Η φράση έγκρισης: {0}' -f $PhraseInstall); Finish 0 }
if ($ref -eq '') { Say 'Δεν βρήκα την έκδοση του κώδικα: το εργαλείο τρέχει μόνο μέσα από το gw-run.' 'Red'; Finish 2 }
if (-not (Confirm-Approval $PhraseInstall)) { Say 'Δεν δόθηκε έγκριση: δεν άλλαξε τίποτα.' 'Yellow'; Finish 1 }
if (-not (Test-Path -LiteralPath $TaskDir)) { New-Item -ItemType Directory -Path $TaskDir -Force | Out-Null }
if ($task) {
    $xml = Join-Path $TaskDir ('task-before-{0}.xml' -f $stamp)
    [System.IO.File]::WriteAllText($xml, [string](Export-ScheduledTask -TaskName $TaskName), (New-Object System.Text.UTF8Encoding($true)))
    Say ('Η παλιά εργασία φυλάχτηκε: {0}' -f $xml)
}
# Its own copy of gw-run.ps1: the one in gear-world-tools changes with every command of the other chats.
$runner = Join-Path $TaskDir 'gw-run.ps1'
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'gw-run.ps1') -Destination $runner -Force
try {
    $arg = '-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File "{0}" -Ref {1} -Tool ogw-daily -NoNotify -Step run -Apply' -f $runner, $ref
    $action = New-ScheduledTaskAction -Execute (Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe') -Argument $arg -WorkingDirectory $TaskDir
    $trigger = New-ScheduledTaskTrigger -Daily -At $Time
    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 5)
    $principal = New-ScheduledTaskPrincipal -UserId ('{0}\{1}' -f $env:USERDOMAIN, $env:USERNAME) -LogonType Interactive -RunLevel Limited
    Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Description 'Gear World: Mega Stores, fresh Linkwise prices every day (tools/ogw-daily.ps1, L382)' -Force | Out-Null
} catch { Say ('Τα Windows δεν έφτιαξαν την εργασία: {0}' -f $_.Exception.Message) 'Red'; Finish 11 }
$now = Get-Task
if (-not $now) { Say 'Η εργασία δεν φαίνεται στα Windows: ΠΡΟΒΛΗΜΑ.' 'Red'; Finish 11 }
$note = (New-Object PSObject -Property @{ phrase = $PhraseInstall; ref = $ref; time = $Time; at = (Get-Date -Format 'yyyy-MM-dd HH:mm') }) | ConvertTo-Json
[System.IO.File]::WriteAllText($ApprovalFile, $note, (New-Object System.Text.UTF8Encoding($false)))
$next = ''
try { $next = (Get-ScheduledTaskInfo -TaskName $TaskName).NextRunTime.ToString('dd/MM HH:mm') } catch { }
Say ('🟢 ΕΝΤΑΞΕΙ: η εργασία έγινε, έκδοση {0}. Επόμενη φορά: {1}' -f $ref.Substring(0, 8), $next) 'Green'
if ($RunNow) { Finish (Invoke-Renewal) }
Finish 0
