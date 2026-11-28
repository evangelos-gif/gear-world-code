<#
  Free-space rule (lessons L245; owner, 28 Nov 2026: "τον κανόνα ελάχιστου ελεύθερου χώρου (π.χ. 30 GB) πριν από κάθε
  εισαγωγή"). Every import (dry run and -Apply), price refresh and feed download first measures the free space of the
  disk it writes to (the reports, the feeds, the plans and the code copies are on C:). Below 30 GB nothing starts, the
  tool ends with exit 21 (tools/legacy-import-batch.ps1: exit 6) and its report says to free space first with
  tools/pc-disk-cleanup.ps1 (phrase ΕΓΚΡΙΝΩ DISK CLEANUP). On 8 Nov 2026 an import stopped half way with ENOSPC.
  Test hook (tests/run-tests.ps1 only, never in a command for the owner): GW_GUARD_TEST_MIN_FREE_GB = the rule in GB.
  Dot-sourced by the tools, which define Say and Finish. Windows PowerShell 5.1 syntax only. Read-only.
#>

$script:GwMinFreeGb = 30

function Get-GwMinFreeGb {
    $t = [string]$env:GW_GUARD_TEST_MIN_FREE_GB
    if ($t -match '^\d+(\.\d+)?$') { return [double]::Parse($t, [Globalization.CultureInfo]::InvariantCulture) }
    return [double]$script:GwMinFreeGb
}

# The free space (GB, one decimal) and the name of the disk of a folder; a folder that does not exist yet is measured
# on the disk of its nearest existing parent. -1 when it cannot be measured.
function Get-GwDiskFree([string]$Path) {
    $res = New-Object PSObject -Property @{ FreeGb = [double]-1; Drive = '' }
    try {
        $p = [string]$Path
        if (-not $p) { $p = [string](Get-Location) }
        while ($p -and -not (Test-Path -LiteralPath $p)) { $p = Split-Path -Parent $p }
        if (-not $p) { return $res }
        $root = [System.IO.Path]::GetPathRoot((Resolve-Path -LiteralPath $p).ProviderPath)
        $di = New-Object System.IO.DriveInfo($root)
        $res.FreeGb = [Math]::Round([double]$di.AvailableFreeSpace / 1GB, 1)
        $res.Drive = ([string]$di.Name).TrimEnd('\', '/')
        if (-not $res.Drive) { $res.Drive = [string]$di.Name }
    } catch { }
    return $res
}

# { Ok, FreeGb, MinGb, Drive, Message }. Ok is $true when the space cannot be measured (the tool goes on and says so).
function Test-GwFreeSpace([string]$Path) {
    $min = Get-GwMinFreeGb
    $d = Get-GwDiskFree $Path
    $name = $d.Drive
    if (-not $name) { $name = 'του υπολογιστή' }
    $ok = $true
    if ($d.FreeGb -lt 0) {
        $msg = 'Ελεύθερος χώρος: δεν μετρήθηκε (συνεχίζω).'
    } elseif ($d.FreeGb -ge $min) {
        $msg = ('Ελεύθερος χώρος στον δίσκο {0}: {1:N1} GB (κανόνας L245: τουλάχιστον {2:N0} GB): ΕΝΤΑΞΕΙ.' -f $name, $d.FreeGb, $min)
    } else {
        $ok = $false
        $msg = ('ΣΤΑΜΑΤΗΣΑ: ο δίσκος {0} έχει μόνο {1:N1} GB ελεύθερα (κανόνας L245: τουλάχιστον {2:N0} GB πριν από κάθε εισαγωγή, ανανέωση ή λήψη feeds). Δεν ξεκίνησε τίποτα, δεν άλλαξε τίποτα. Πρώτα το καθάρισμα χώρου (tools/pc-disk-cleanup.ps1, φράση ΕΓΚΡΙΝΩ DISK CLEANUP).' -f $name, $d.FreeGb, $min)
    }
    return New-Object PSObject -Property @{ Ok = $ok; FreeGb = $d.FreeGb; MinGb = $min; Drive = $d.Drive; Message = $msg }
}
