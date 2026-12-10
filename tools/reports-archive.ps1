<#
.SYNOPSIS
  Moves old reports out of the top of gear-world-reports into gear-world-reports\_archive. READ-ONLY by default.
.DESCRIPTION
  On 30 Nov 2026 gear-world-reports held 8,176 entries: more than the 8,000 that a folder listing through the Claude
  desktop app shows, so Claude could not read a report straight from the PC (lessons L257).
  Without -Apply: counts the entries and shows what would move. Changes nothing.
  With -Apply and the phrase ΕΓΚΡΙΝΩ ΑΡΧΕΙΟ ΑΝΑΦΟΡΩΝ it MOVES (never deletes) every report file and report folder at the
  top of the folder that is older than -Days days (default 14) into _archive\<yyyyMMdd_HHmmss>, and writes the list of
  what moved there (MOVED.txt). It always leaves at the top:
   - everything newer than -Days days,
   - the newest entry of each kind (the name without its date: IMPORT_PLAN_x, D1_NATIVE_INDEX_VERIFY, HUB_SHADOW ...),
     because some tools look for the newest report of their kind,
   - anything whose name has "backup" or "restore" in it, and anything whose name starts with _ or .
  reports-to-clipboard is not affected: it only reads what a paste wrote since it started.
  Rollback: -Restore <name of the _archive subfolder> -Apply with the same phrase moves everything back.
  Report: <home>\gear-world-reports\ARCHIVE_REPORTS_<time>.txt (also copied to the clipboard)
#>
param(
    [switch]$Apply,
    [string]$Approve = '',
    [int]$Days = 14,
    [string]$Restore = '',
    [string]$OutDir = '',
    [switch]$NoClipboard
)
$ErrorActionPreference = 'Stop'
if (-not $OutDir) { $OutDir = Join-Path $HOME 'gear-world-reports' }
$Phrase = 'ΕΓΚΡΙΝΩ ΑΡΧΕΙΟ ΑΝΑΦΟΡΩΝ'
$ListLimit = 8000
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$archiveRoot = Join-Path $OutDir '_archive'
$reportName = ('ARCHIVE_REPORTS_{0}.txt' -f $stamp)
$L = New-Object System.Collections.Generic.List[string]
function Say([string]$t, [string]$c = '') { $L.Add($t); if ($c) { Write-Host $t -ForegroundColor $c } else { Write-Host $t } }
function Finish([int]$code) {
    if (Test-Path -LiteralPath $OutDir -PathType Container) {
        $file = Join-Path $OutDir $reportName
        $text = ($L -join "`r`n") + "`r`n"
        try { [System.IO.File]::WriteAllText($file, $text, (New-Object System.Text.UTF8Encoding($true))) } catch { Write-Host 'Δεν γράφτηκε η αναφορά.' -ForegroundColor Yellow }
        if (-not $NoClipboard) {
            try { Set-Clipboard -Value $text } catch { }
            Write-Host 'Αντιγράφηκε στο πρόχειρο.' -ForegroundColor Green
        }
    }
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
function Ask-Phrase {
    $typed = $Approve
    if (-not $typed) {
        Write-Host ''
        Write-Host ('Για να γίνει, γράψε ακριβώς: {0}' -f $Phrase) -ForegroundColor Yellow
        Write-Host '(ή πάτα Enter για να σταματήσω χωρίς αλλαγές)'
        # An empty line left over from the paste must not answer this question (lessons L106).
        try { $Host.UI.RawUI.FlushInputBuffer() } catch { }
        $typed = Read-Host 'Έγκριση'
    }
    return ((Normalize-Phrase $typed) -eq (Normalize-Phrase $Phrase))
}
# The kind of a report: its name without the extension and without everything from the first date (20yymmdd) on.
function Kind-Of([string]$name) {
    $n = [System.IO.Path]::GetFileNameWithoutExtension($name)
    $m = [regex]::Match($n, '20\d{6}')
    if ($m.Success) { $n = $n.Substring(0, $m.Index) }
    return ($n.TrimEnd('_', '-', ' ', '.')).ToUpperInvariant()
}

if (-not (Test-Path -LiteralPath $OutDir -PathType Container)) {
    Write-Host ('Δεν βρέθηκε ο φάκελος αναφορών {0}: δεν άλλαξε τίποτα.' -f $OutDir) -ForegroundColor Yellow
    exit 0
}

# ---- Rollback: everything of one archive folder back to the top ----
if ($Restore) {
    Say 'Αρχείο αναφορών - ΕΠΑΝΑΦΟΡΑ' 'Cyan'
    Say ('Ώρα: {0}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm'))
    if ($Restore -notmatch '^\d{8}_\d{6}$') { Say ('Λάθος όνομα φακέλου αρχείου: {0} (πρέπει να είναι σαν 20261203_190500).' -f $Restore) 'Red'; Finish 2 }
    $src = Join-Path $archiveRoot $Restore
    if (-not (Test-Path -LiteralPath $src -PathType Container)) { Say ('Δεν βρέθηκε ο φάκελος {0}.' -f $src) 'Red'; Finish 2 }
    $back = @(Get-ChildItem -LiteralPath $src -Force | Where-Object { $_.Name -ne 'MOVED.txt' })
    Say ('Θα γυρίσουν πίσω: {0}' -f $back.Count)
    if (-not $Apply) { Say ('Μόνο ανάγνωση: δεν άλλαξε τίποτα. Για επαναφορά: -Restore {0} -Apply και η φράση {1}' -f $Restore, $Phrase) 'Green'; Finish 0 }
    if (-not (Ask-Phrase)) { Say 'Δεν δόθηκε η φράση: δεν άλλαξε τίποτα.' 'Yellow'; Finish 1 }
    $ok = 0; $skip = 0; $fail = 0
    foreach ($b in $back) {
        $dst = Join-Path $OutDir $b.Name
        if (Test-Path -LiteralPath $dst) { $skip += 1; Say ('Υπάρχει ήδη στη θέση του, έμεινε στο αρχείο: {0}' -f $b.Name) 'Yellow'; continue }
        try { Move-Item -LiteralPath $b.FullName -Destination $dst -ErrorAction Stop; $ok += 1 } catch { $fail += 1; Say ('Δεν μετακινήθηκε: {0}' -f $b.Name) 'Yellow' }
    }
    if ($fail -eq 0 -and $skip -eq 0) {
        try { Remove-Item -LiteralPath (Join-Path $src 'MOVED.txt') -Force -ErrorAction SilentlyContinue; Remove-Item -LiteralPath $src -Force -ErrorAction SilentlyContinue } catch { }
    }
    Say ('ΕΤΟΙΜΟ: γύρισαν πίσω {0} από {1}.' -f $ok, $back.Count) 'Green'
    if ($fail -gt 0) { Finish 5 }
    Finish 0
}

# ---- Archive ----
$mode = 'ΜΟΝΟ ΑΝΑΓΝΩΣΗ (δεν μετακινεί τίποτα)'
if ($Apply) { $mode = 'ΜΕΤΑΚΙΝΗΣΗ ΣΤΟ ΑΡΧΕΙΟ (με έγκριση)' }
Say ('Αρχείο αναφορών - {0}' -f $mode) 'Cyan'
Say ('Ώρα: {0}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm'))
Say ('Φάκελος: {0}' -f $OutDir)
if ($Days -lt 1) { $Days = 1 }
$cutoff = (Get-Date).AddDays(-1 * $Days)
$items = @(Get-ChildItem -LiteralPath $OutDir -Force)
Say ('Στοιχεία στην κορυφή του φακέλου τώρα: {0} (η εφαρμογή Claude δείχνει έως {1})' -f $items.Count, $ListLimit)

$newest = @{}
foreach ($i in $items) {
    $k = Kind-Of $i.Name
    if (-not $newest.ContainsKey($k) -or $i.LastWriteTime -gt $newest[$k].LastWriteTime) { $newest[$k] = $i }
}
$move = New-Object System.Collections.Generic.List[object]
$kept = @{ recent = 0; newest = 0; protected = 0 }
foreach ($i in $items) {
    if ($i.Name -like '_*' -or $i.Name -like '.*' -or $i.Name -match '(?i)backup|restore') { $kept.protected += 1; continue }
    if ($i.LastWriteTime -ge $cutoff) { $kept.recent += 1; continue }
    if ($newest[(Kind-Of $i.Name)].FullName -eq $i.FullName) { $kept.newest += 1; continue }
    $move.Add($i)
}
$after = $items.Count - $move.Count
Say ''
Say ('Θα μετακινηθούν στο _archive: {0} (παλιότερα από {1} μέρες)' -f $move.Count, $Days) 'Cyan'
$byKind = @{}
foreach ($m in $move) { $k = Kind-Of $m.Name; if ($byKind.ContainsKey($k)) { $byKind[$k] += 1 } else { $byKind[$k] = 1 } }
foreach ($e in @($byKind.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 15)) { Say ('  - {0}: {1}' -f $e.Key, $e.Value) }
if ($byKind.Count -gt 15) { Say ('  - και άλλα {0} είδη' -f ($byKind.Count - 15)) }
Say ('Μένουν στην κορυφή: {0} (νεότερα: {1}, το νεότερο κάθε είδους: {2}, backup/επαναφορά/_: {3})' -f $after, $kept.recent, $kept.newest, $kept.protected)
if ($after -ge $ListLimit) { Say ('ΠΡΟΣΟΧΗ: και μετά μένουν {0} ή περισσότερα· μικρότερο -Days βοηθά.' -f $ListLimit) 'Yellow' }
if ($move.Count -eq 0) { Say 'Δεν υπάρχει τίποτα για μετακίνηση.' 'Green'; Finish 0 }
if (-not $Apply) { Say ''; Say ('Μόνο ανάγνωση: δεν μετακινήθηκε τίποτα. Για μετακίνηση: -Apply και η φράση {0}' -f $Phrase) 'Green'; Finish 0 }
if (-not (Ask-Phrase)) { Say 'Δεν δόθηκε η φράση: δεν μετακινήθηκε τίποτα.' 'Yellow'; Finish 1 }

$dest = Join-Path $archiveRoot $stamp
New-Item -ItemType Directory -Path $dest -Force | Out-Null
$list = New-Object System.Collections.Generic.List[string]
$list.Add(('Μετακινήθηκαν από {0} στις {1}:' -f $OutDir, (Get-Date -Format 'yyyy-MM-dd HH:mm')))
$ok = 0; $fail = 0
foreach ($m in $move) {
    try {
        Move-Item -LiteralPath $m.FullName -Destination (Join-Path $dest $m.Name) -ErrorAction Stop
        $ok += 1
        $list.Add($m.Name)
    } catch { $fail += 1; Say ('Δεν μετακινήθηκε (σε χρήση;): {0}' -f $m.Name) 'Yellow' }
}
[System.IO.File]::WriteAllText((Join-Path $dest 'MOVED.txt'), (($list -join "`r`n") + "`r`n"), (New-Object System.Text.UTF8Encoding($true)))
$now = @(Get-ChildItem -LiteralPath $OutDir -Force).Count
Say ''
Say ('ΕΤΟΙΜΟ: μετακινήθηκαν {0} από {1} στο {2}' -f $ok, $move.Count, $dest) 'Green'
Say ('Στοιχεία στην κορυφή τώρα: {0}' -f ($now + 1))
Say 'Τίποτα δεν σβήστηκε. Η λίστα είναι στο MOVED.txt του ίδιου φακέλου.'
Say ('Επαναφορά (αν χρειαστεί): το εργαλείο reports-archive με -Restore {0} -Apply και τη φράση {1}' -f $stamp, $Phrase)
if ($fail -gt 0) { Finish 5 }
Finish 0
