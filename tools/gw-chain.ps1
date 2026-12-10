<#
.SYNOPSIS
  Gear World chain: runs SEVERAL tools one after another with ONE approval phrase, from a short command (lessons L265).

.DESCRIPTION
  The owner (2 Dec 2026, all chats): "why are your commands so long, you and chat 3?". The one-phrase chains of several
  tools were written inside the paste (download, plan, phrase, order, stop at the first error, reports, clipboard), so a
  paste was 40+ lines. Now each chain is a JOB in tools/chains/<job>.psd1 (tested by the checks like any code) and the
  paste is the 3 lines of gw-run.ps1:
    ... gw-run.ps1 -Ref <commit> -Tool gw-chain -Job <job> -Chat '<chat>'

  A job file holds: Title, Phrase (the ONE «ΕΓΚΡΙΝΩ …» the owner types), Plan (lines shown before the phrase) and Steps.
  Each step: Name, Ref (a full 40-character commit: the version of THAT tool that passed the checks), Tool (a tool of that
  version), Args (its arguments), Approve (the tool's own phrase, passed only after the owner typed the job's phrase),
  and optionally Cleanup = '<name of an earlier step>': the step runs whenever that step ran, even after a later failure
  (a test address is never left behind, owner 29 Oct 2026); every other step runs only while all before it went well.
  Every step goes through tools/gw-run.ps1 of this version (its download, its fallback without codeload, L212), with
  -NoNotify: the sound and the notification come once, at the end, from the gw-run that started the chain (L250).
  Without the phrase nothing runs. At the end: one report with every step's report, copied to the clipboard.
  Exit: 0 all done, 1 no phrase, 2 unknown or broken job (nothing ran), otherwise the exit code of the first step that
  failed (nothing after it ran, except Cleanup steps).
  A step that exits 30 («ΠΡΟΣΟΧΗ», 10 Dec 2026) did part of its work and kept the old data for the rest, so going on is
  safe (e.g. 3 of 5 Linkwise feeds came and the other 2 kept their old file and its real time): it is shown as
  «ΠΡΟΣΟΧΗ (κωδικός 30)», never «ΕΝΤΑΞΕΙ», and the next steps run. When nothing failed but a step warned, the chain ends
  with «ΠΡΟΣΟΧΗ» and exit 30 (gw-run then says ΠΡΟΣΟΧΗ in words); a real failure still stops it with its own code.
  Tests only: GW_CHAIN_TEST_LOCALREPO (the steps run from that folder with gw-run -LocalRepo).

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File gw-run.ps1 -Ref <commit> -Tool gw-chain -Job mega-prices -Chat '1 · Gear World Manager'
#>
param(
    [string]$Job = '',
    [switch]$List,
    [string]$Approve = '',
    [string]$OutDir = '',
    [switch]$NoClipboard
)

$ErrorActionPreference = 'Stop'
if (-not $OutDir) { $OutDir = Join-Path $HOME 'gear-world-reports' }
$ChainDir = Join-Path $PSScriptRoot 'chains'
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss_fff'
$t0 = Get-Date
# Exit 30 of a step = «ΠΡΟΣΟΧΗ»: done in part, the rest kept as it was; the chain shows it and goes on (see the help).
$WarnCode = 30

$L = New-Object System.Collections.Generic.List[string]
function Say([string]$text, [string]$color = '') {
    $L.Add($text)
    if ($color) { Write-Host $text -ForegroundColor $color } else { Write-Host $text }
}

# One report: the chain's own lines, then every report a step wrote since the chain started; copied to the clipboard.
function Finish([int]$code) {
    if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
    $name = 'GW_CHAIN_{0}_{1}.txt' -f ($(if ($Job) { $Job.ToUpper() } else { 'LIST' })), $stamp
    $file = Join-Path $OutDir $name
    $parts = New-Object System.Collections.Generic.List[string]
    $parts.Add(($L -join "`r`n"))
    $steps = @(Get-ChildItem -LiteralPath $OutDir -File -ErrorAction SilentlyContinue |
        Where-Object { $_.LastWriteTime -ge $t0 -and $_.Name -notlike 'GW_CHAIN_*' } | Sort-Object LastWriteTime)
    foreach ($f in $steps) {
        $parts.Add(('===== {0}' -f $f.Name))
        $parts.Add([System.IO.File]::ReadAllText($f.FullName, [System.Text.Encoding]::UTF8))
    }
    $text = $parts -join "`r`n"
    [System.IO.File]::WriteAllText($file, $text, (New-Object System.Text.UTF8Encoding($true)))
    if (-not $NoClipboard) { try { Set-Clipboard -Value $text } catch { } }
    Write-Host ''
    Write-Host ('Η αναφορά γράφτηκε: {0}' -f $file)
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

# A job file, checked before anything is shown: every step has a name, a full commit, a tool name and arguments.
function Read-Job([string]$path) {
    $data = Import-PowerShellDataFile -LiteralPath $path
    $problems = New-Object System.Collections.Generic.List[string]
    foreach ($k in @('Title', 'Phrase', 'Plan', 'Steps')) { if (-not $data.ContainsKey($k)) { $problems.Add(('λείπει το {0}' -f $k)) } }
    if ($data.ContainsKey('Phrase') -and -not ((Normalize-Phrase ([string]$data.Phrase)).StartsWith('ΕΓΚΡΙΝΩ '))) { $problems.Add('η φράση δεν αρχίζει με ΕΓΚΡΙΝΩ') }
    $names = @{}
    $i = 0
    foreach ($s in @($data.Steps)) {
        $i++
        if (-not ($s -is [hashtable])) { $problems.Add(('βήμα {0}: δεν είναι πίνακας' -f $i)); continue }
        $n = [string]$s.Name
        if (-not $n) { $problems.Add(('βήμα {0}: χωρίς όνομα' -f $i)) }
        if ([string]$s.Ref -notmatch '^[0-9a-f]{40}$') { $problems.Add(('βήμα {0}: η έκδοση δεν είναι commit 40 χαρακτήρων' -f $i)) }
        if ([string]$s.Tool -notmatch '^[a-z0-9][a-z0-9\-]{1,60}$' -or [string]$s.Tool -eq 'gw-chain') { $problems.Add(('βήμα {0}: λάθος όνομα εργαλείου' -f $i)) }
        if ($s.ContainsKey('Cleanup') -and -not $names.ContainsKey([string]$s.Cleanup)) { $problems.Add(('βήμα {0}: το Cleanup δεν δείχνει προηγούμενο βήμα' -f $i)) }
        if ($n) { $names[$n] = $true }
    }
    if ($i -eq 0) { $problems.Add('κανένα βήμα') }
    return @{ Data = $data; Problems = $problems }
}

if ($List -or -not $Job) {
    Say 'GEAR WORLD - ΑΛΥΣΙΔΕΣ (μόνο ανάγνωση): οι δουλειές αυτής της έκδοσης' 'Cyan'
    foreach ($f in @(Get-ChildItem -LiteralPath $ChainDir -File -Filter '*.psd1' -ErrorAction SilentlyContinue | Sort-Object Name)) {
        $j = Read-Job $f.FullName
        Say ('  {0}: {1}' -f $f.BaseName, [string]$j.Data.Title)
    }
    if (-not $Job) { Say 'Δεν δόθηκε -Job: δεν έτρεξε τίποτα.' }
    Finish 0
}

if ($Job -notmatch '^[a-z0-9][a-z0-9\-]{1,40}$') {
    Say 'Λάθος όνομα δουλειάς: δεν έτρεξε τίποτα. Στείλε στο Claude την εντολή που έτρεξες.' 'Red'
    Finish 2
}
$jobFile = Join-Path $ChainDir ($Job + '.psd1')
if (-not (Test-Path -LiteralPath $jobFile)) {
    Say ('Η δουλειά «{0}» δεν υπάρχει σε αυτή την έκδοση: δεν έτρεξε τίποτα. Στείλε στο Claude την εντολή που έτρεξες.' -f $Job) 'Red'
    Finish 2
}
$j = Read-Job $jobFile
if ($j.Problems.Count -gt 0) {
    Say ('Η δουλειά «{0}» έχει λάθος, δεν έτρεξε τίποτα: {1}' -f $Job, ($j.Problems -join '; ')) 'Red'
    Finish 2
}
$data = $j.Data
$steps = @($data.Steps)

Say ('GEAR WORLD - {0} - {1}' -f [string]$data.Title, (Get-Date -Format 'yyyy-MM-dd HH:mm')) 'Cyan'
Say ('Δουλειά: {0} (tools/chains/{0}.psd1)' -f $Job)
Say ''
Say 'ΣΧΕΔΙΟ:' 'Cyan'
foreach ($p in @($data.Plan)) { Say ('  ' + [string]$p) }
Say ''
Say ('Βήματα με τη σειρά (το καθένα με το δικό του εργαλείο, backup και αναφορά· σταματά στο πρώτο λάθος· ένα βήμα με «ΠΡΟΣΟΧΗ» δεν σταματά τα επόμενα):')
$k = 0
foreach ($s in $steps) {
    $k++
    $extra = ''
    if ($s.ContainsKey('Cleanup')) { $extra = (' (γίνεται πάντα, αν έγινε το «{0}»)' -f [string]$s.Cleanup) }
    Say ('  {0}. {1}: {2}, έκδοση {3}{4}' -f $k, [string]$s.Name, [string]$s.Tool, ([string]$s.Ref).Substring(0, 7), $extra)
}

$typed = $Approve
if (-not $typed) {
    Write-Host ''
    Write-Host ('Για να γίνουν ΟΛΑ, γράψε ακριβώς: {0}' -f [string]$data.Phrase) -ForegroundColor Yellow
    Write-Host '(ή πάτα Enter για να μην αλλάξει τίποτα)'
    try { $Host.UI.RawUI.FlushInputBuffer() } catch { }
    $typed = Read-Host 'Έγκριση'
}
if ((Normalize-Phrase $typed) -ne (Normalize-Phrase ([string]$data.Phrase))) {
    Say ''
    Say 'Δεν δόθηκε η φράση: δεν έτρεξε κανένα βήμα, δεν άλλαξε τίποτα.' 'Yellow'
    Finish 1
}
Say ''
Say ('Έγκριση: {0} ({1})' -f [string]$data.Phrase, (Get-Date -Format 'HH:mm'))

$exe = (Get-Process -Id $PID).Path
$runner = Join-Path $PSScriptRoot 'gw-run.ps1'
$testRepo = [string]$env:GW_CHAIN_TEST_LOCALREPO
$ran = @{}
$first = 0
$results = New-Object System.Collections.Generic.List[string]
$warned = New-Object System.Collections.Generic.List[string]
foreach ($s in $steps) {
    $name = [string]$s.Name
    $isCleanup = $s.ContainsKey('Cleanup')
    if ($isCleanup) { $go = $ran.ContainsKey([string]$s.Cleanup) } else { $go = ($first -eq 0) }
    if (-not $go) { $results.Add(('{0}: δεν έγινε' -f $name)); continue }
    Write-Host ''
    Write-Host ('===== {0} ({1}) =====' -f $name, [string]$s.Tool) -ForegroundColor Cyan
    $a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $runner)
    if ($testRepo) { $a += @('-LocalRepo', $testRepo) } else { $a += @('-Ref', [string]$s.Ref) }
    $a += @('-Tool', [string]$s.Tool)
    foreach ($x in @($s.Args)) { if ($null -ne $x) { $a += [string]$x } }
    if ($s.ContainsKey('Approve') -and [string]$s.Approve) { $a += @('-Approve', [string]$s.Approve) }
    $a += '-NoNotify'
    & $exe @a
    $c = $LASTEXITCODE
    if ($null -eq $c) { $c = 0 }
    $ran[$name] = $true
    if ($c -eq 0) {
        $results.Add(('{0}: ΕΝΤΑΞΕΙ (0)' -f $name))
    } elseif ($c -eq $WarnCode) {
        $results.Add(('{0}: ΠΡΟΣΟΧΗ (κωδικός {1}): έγινε ένα μέρος, το υπόλοιπο έμεινε όπως ήταν' -f $name, $c))
        $warned.Add($name)
        Say ('ΠΡΟΣΟΧΗ στο βήμα «{0}» (κωδικός {1}): έγινε ένα μέρος, το υπόλοιπο έμεινε όπως ήταν. Συνεχίζω με τα επόμενα βήματα.' -f $name, $c) 'Yellow'
    } else {
        $results.Add(('{0}: ΣΤΑΜΑΤΗΣΕ (κωδικός {1})' -f $name, $c))
        if ($first -eq 0) { $first = $c }
    }
}

Say ''
Say 'ΑΠΟΤΕΛΕΣΜΑ:' 'Cyan'
foreach ($r in $results) { Say ('  ' + $r) }
if ($first -ne 0) {
    Say ('ΣΤΑΜΑΤΗΣΑ στο πρώτο λάθος (κωδικός {0}). Ό,τι δεν έγινε δεν άλλαξε. Στείλε στο Claude την αναφορά.' -f $first) 'Magenta'
    Finish $first
}
if ($warned.Count -gt 0) {
    Say ('ΠΡΟΣΟΧΗ: έγιναν όλα τα βήματα, αλλά με προειδοποίηση στο: {0}. Διάβασε τις γραμμές «ΠΡΟΣΟΧΗ» της αναφοράς και στείλε την στο Claude.' -f ($warned -join ', ')) 'Yellow'
    Finish $WarnCode
}
Say 'ΕΤΟΙΜΟ: έγιναν όλα τα βήματα.' 'Green'
Finish 0
