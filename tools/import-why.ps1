<#
.SYNOPSIS
  Why did older-site pairs stay out of a dry run? READ-ONLY (lessons L352).
.DESCRIPTION
  tools/legacy-import.ps1 shows the planner's own message only on the screen ("the plan failed ... see the message
  above"): the night run of 21 Dec 2026 left 87 pairs out with "exit 10" and no reason in any report. This tool reads,
  for every pair left out by the newest OVERNIGHT_IMPORT report (or the pairs of -Pairs), the rule's feed files in the
  archive with their download time and size, which of them are older than -Hours (L236: one old file keeps the whole
  shop out) and, when all are fresh, what the planner says now (products for that site, the first reasons for leaving
  products out, or its error). It writes IMPORT_WHY_<time>.txt and copies it to the clipboard. It changes nothing:
  no database, no feed file, no site.
.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File $f -Ref <commit> -Tool import-why
#>
param(
    [string]$Pairs = '',
    [string]$Report = '',
    [ValidateRange(1, 720)][int]$Hours = 30,
    [string]$Archive = '',
    [string]$OutDir = '',
    [switch]$NoClipboard
)
$ErrorActionPreference = 'Stop'
if (-not $OutDir) { $OutDir = Join-Path $HOME 'gear-world-reports' }
$repo = Split-Path -Parent $PSScriptRoot

function Count-Feeds([string]$dir) {
    try { return @(Get-ChildItem -LiteralPath $dir -File -Filter 'AWIN_*.csv*' -ErrorAction Stop).Count } catch { return 0 }
}
if (-not $Archive) {
    $default = Join-Path (Join-Path $HOME 'Downloads') 'GW_AWIN_BULK_ARCHIVE'
    if ((Count-Feeds $default) -gt 0) { $Archive = $default }
}
if (-not $Archive -or -not (Test-Path -LiteralPath $Archive)) {
    Write-Host 'Δεν βρήκα τον φάκελο με τα feeds (Downloads\GW_AWIN_BULK_ARCHIVE). Τίποτα δεν άλλαξε.' -ForegroundColor Red
    exit 2
}
if (-not $Pairs -and -not $Report) {
    $last = @(Get-ChildItem -LiteralPath $OutDir -File -Filter 'OVERNIGHT_IMPORT_*.txt' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime)
    if ($last.Count -eq 0) { Write-Host 'Δεν βρήκα αναφορά OVERNIGHT_IMPORT στο gear-world-reports. Τίποτα δεν άλλαξε.' -ForegroundColor Red; exit 2 }
    $Report = $last[$last.Count - 1].FullName
}
if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
$file = Join-Path $OutDir ('IMPORT_WHY_{0}.txt' -f (Get-Date -Format 'yyyyMMdd_HHmmss'))
Write-Host ('Feeds: {0}' -f $Archive)
if ($Report) { Write-Host ('Ζεύγη από: {0}' -f $Report) }
Write-Host 'Ελέγχω ένα-ένα τα ζεύγη (μόνο ανάγνωση, λίγα λεπτά)...'
$nodeArgs = @((Join-Path (Join-Path $repo 'tools') 'import-why.mjs'), '--archive', $Archive, '--out', $file, '--hours', [string]$Hours)
if ($Pairs) { $nodeArgs += @('--pairs', $Pairs) } else { $nodeArgs += @('--report', $Report) }
& node @nodeArgs
$code = $LASTEXITCODE
if ($code -ne 0 -or -not (Test-Path -LiteralPath $file)) {
    Write-Host ('Ο έλεγχος σταμάτησε (exit {0}). Τίποτα δεν άλλαξε. Στείλε στο Claude ό,τι γράφει πιο πάνω.' -f $code) -ForegroundColor Red
    exit 1
}
$text = [System.IO.File]::ReadAllText($file, [System.Text.Encoding]::UTF8)
[System.IO.File]::WriteAllText($file, $text, (New-Object System.Text.UTF8Encoding($true)))
Write-Host ''
Write-Host ('Η αναφορά γράφτηκε: {0}' -f $file)
if (-not $NoClipboard) {
    try { Set-Clipboard -Value $text } catch { }
    Write-Host 'Αντιγράφηκε στο πρόχειρο. Πήγαινε στη συζήτηση με το Claude και πάτα Ctrl+V.' -ForegroundColor Green
}
exit 0
