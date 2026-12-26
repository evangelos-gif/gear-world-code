<#
.SYNOPSIS
  The 13 Gear World sites, the Group page AND the Hub, with ONE approval (owner, 14 Dec 2026, lessons L321: "etoimase ta
  ola se mia entoli me mi egrisi apo emena, den mporo na ime sto pc sineheia").

.DESCRIPTION
  -Step check   READ-ONLY. Shows the plan: the sites' version (this one) and the Hub's version (-HubRef).
  -Step apply   CHANGES THE 13 LIVE SITES, gearworldgroup.com AND THE HUB, one approval: ΕΓΚΡΙΝΩ ALL UPDATES ΚΑΙ HUB.
                1. tools/sites-update-all.ps1 of this version (its 20 steps one by one, each tool with its own backup and
                   report, its L156 version check first; it stops at the first failure).
                2. Only when 1 is ready: the Hub from its own pinned version (-HubRef, a full commit with green checks),
                   through tools/gw-run.ps1 -Ref <HubRef> -Tool gwh-hub-all: preview, live -AfterPreview, remove-preview
                   (the test Worker is always deleted), with all the Hub's own checks (live baseline L156, gift-guide
                   prices, Stores, Mega Stores). The Hub goes after the sites: it reads their answers (lessons L107).
  -KeepGoing    (owner, 16 Dec 2026, lessons L328: "if something goes wrong, go on to the next step"): the sites run
                with -KeepGoing too, and the Hub runs even when a site failed (the Hub reads each site's answers, whatever
                its version). Exit 12 when anything failed; the report says what.
  -BackupDatabases 'gear-world-prices,mega-stores-gear-world-catalog' (owner, 23 Dec 2026, lessons L368: «ola me mia
                egrisi»): after the sites and the Hub, whatever happened to them, tools/gw-backup-db.ps1 -OnlyDatabases copies
                ONLY those databases to -BackupTarget (default D:\GearWorldBackup; L343, read-only for Cloudflare). The one
                phrase is then ΕΓΚΡΙΝΩ ALL UPDATES ΚΑΙ HUB ΚΑΙ BACKUP <drive letter>; the phrase without the backup is not
                enough. A failed backup changes nothing on the sites or the Hub; the report says so (exit 12).
  The Hub's code lives on its own branch, so it comes from its own version; both versions are named in the plan before
  the phrase. Without -Apply nothing changes. One report (SITES_HUB_ALL_*) with the end of both reports, on the clipboard.
  Exit: 0 ready, 1 no phrase, 2 no valid -HubRef, 8 a tool missing, 12 a part stopped (the report says which and why).
#>
param(
    [ValidateSet('check', 'apply')]
    [string]$Step = 'check',
    [switch]$Apply,
    [string]$Approve = '',
    [string]$HubRef = '',
    [string]$OutDir = '',
    [string]$ToolDir = '',
    [string]$ChatName = '4 · Sites & Κώδικας',
    [switch]$KeepGoing,
    [string]$BackupDatabases = '',
    [string]$BackupTarget = 'D:\GearWorldBackup',
    [switch]$NoClipboard
)

$ErrorActionPreference = 'Stop'
$Phrase = 'ΕΓΚΡΙΝΩ ALL UPDATES ΚΑΙ HUB'
# L368: the databases of the backup after the sites and the Hub, and the drive letter of the phrase.
$backupDbs = @()
foreach ($nm in ([string]$BackupDatabases -split '[,;\s]+')) { if ($nm) { $backupDbs += $nm } }
$backupLetter = ''
if ($BackupTarget -match '^([A-Za-z]):\\') { $backupLetter = $Matches[1].ToUpperInvariant() }
if ($backupDbs.Count -gt 0) { $Phrase = 'ΕΓΚΡΙΝΩ ALL UPDATES ΚΑΙ HUB ΚΑΙ BACKUP ' + $backupLetter }
if (-not $OutDir) { $OutDir = Join-Path $HOME 'gear-world-reports' }
if (-not $ToolDir) { $ToolDir = $PSScriptRoot }
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss_fff'

$L = New-Object System.Collections.Generic.List[string]
function Say([string]$text, [string]$color = '') {
    $L.Add($text)
    if ($color) { Write-Host $text -ForegroundColor $color } else { Write-Host $text }
}

function Finish([int]$code) {
    if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
    $file = Join-Path $OutDir ('SITES_HUB_ALL_{0}_{1}.txt' -f $Step.ToUpper(), $stamp)
    $text = $L -join "`r`n"
    [System.IO.File]::WriteAllText($file, $text, (New-Object System.Text.UTF8Encoding($true)))
    if (-not $NoClipboard) { try { Set-Clipboard -Value $text } catch { } }
    Write-Host ''
    Write-Host ('Η αναφορά γράφτηκε: {0}' -f $file)
    if (-not $NoClipboard) { Write-Host ('Αντιγράφηκε στο πρόχειρο. Πήγαινε στη συζήτηση με το Claude «{0}» και πάτα Ctrl+V.' -f $ChatName) -ForegroundColor Green }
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
    # L368: «KAI» in Latin letters anywhere in the phrase (ALL UPDATES KAI HUB KAI BACKUP D).
    $t = $t -replace ' KAI ', ' ΚΑΙ '
    return ($t -replace ' KAI HUB$', ' ΚΑΙ HUB')
}

function Confirm-Approval([string]$phrase) {
    $typed = $Approve
    if (-not $typed) {
        Write-Host ''
        $what = 'sites, Group και Hub'
        if ($backupDbs.Count -gt 0) { $what = 'sites, Group, Hub και backup' }
        Write-Host ('Για να γίνουν ΟΛΑ τα παραπάνω ({0}), γράψε ακριβώς: {1}' -f $what, $phrase) -ForegroundColor Yellow
        Write-Host '(ή πάτα Enter για να σταματήσω χωρίς αλλαγές)'
        # Lines left over from the paste (an empty last line) would answer the prompt by themselves (8 Nov 2026).
        try { $Host.UI.RawUI.FlushInputBuffer() } catch { }
        $typed = Read-Host 'Έγκριση'
    }
    return ((Normalize-Phrase $typed) -eq (Normalize-Phrase $phrase))
}

# The end of the newest report of a kind written since a time, into this report.
function Say-ReportEnd([string]$pattern, [datetime]$since, [int]$lines) {
    $rep = @(Get-ChildItem -LiteralPath $OutDir -File -Filter $pattern -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime -ge $since.AddSeconds(-1) } | Sort-Object LastWriteTime | Select-Object -Last 1)
    if ($rep.Count -eq 1) {
        Say ('Το τέλος της αναφοράς ({0}):' -f $rep[0].Name)
        foreach ($line in @([System.IO.File]::ReadAllLines($rep[0].FullName) | Select-Object -Last $lines)) { Say ('  ' + $line) }
    }
}

Say ('GEAR WORLD - 13 SITES, GROUP ΚΑΙ HUB - step: {0} - {1} - {2}' -f $Step, $(if ($Apply) { 'APPLY (με μία έγκριση)' } else { 'ΜΟΝΟ ΕΛΕΓΧΟΣ (δεν αλλάζει τίποτα)' }), (Get-Date -Format 'yyyy-MM-dd HH:mm')) 'Cyan'
Say ''
if ($HubRef -notmatch '^[0-9a-f]{40}$') { Say 'ΠΡΟΒΛΗΜΑ: λείπει η έκδοση του Hub (-HubRef, 40 χαρακτήρες). Δεν αλλάζω τίποτα. Στείλε στο Claude την εντολή που έτρεξες.' 'Magenta'; Finish 2 }
$batch = Join-Path $ToolDir 'sites-update-all.ps1'
$runner = Join-Path $ToolDir 'gw-run.ps1'
$backupTool = Join-Path $ToolDir 'gw-backup-db.ps1'   # L378: the keyed database backup of the sites line
if ($backupDbs.Count -gt 0) {
    $badDb = @($backupDbs | Where-Object { $_ -cnotmatch '^[a-z0-9\-]{2,60}$' })
    if ($badDb.Count -gt 0 -or -not $backupLetter) { Say ('ΠΡΟΒΛΗΜΑ: λάθος βάση ή δίσκος για το backup ({0} · {1}). Δεν αλλάζω τίποτα.' -f ($backupDbs -join ', '), $BackupTarget) 'Magenta'; Finish 2 }
}
$needed = @($batch, $runner)
if ($backupDbs.Count -gt 0) { $needed += $backupTool }
$missing = @($needed | Where-Object { -not (Test-Path -LiteralPath $_) } | ForEach-Object { Split-Path -Leaf $_ })
if ($missing.Count -gt 0) { Say ('ΠΡΟΒΛΗΜΑ: λείπουν εργαλεία σε αυτή την έκδοση: {0}. Δεν αλλάζω τίποτα.' -f ($missing -join ', ')) 'Magenta'; Finish 8 }
$here = Split-Path -Leaf (Split-Path -Parent $PSScriptRoot)
Say 'Πλάνο (με αυτή τη σειρά, ένα-ένα):'
Say ('  1. Τα 13 sites και η Group (sites-update-all.ps1, 20 βήματα, έκδοση {0}): κάθε site με το δικό του αντίγραφο, πρώτα ο έλεγχος έκδοσης L156· σταματά στο πρώτο πρόβλημα.' -f $here)
Say ('  2. ΜΟΝΟ αν το 1 τελειώσει ΕΤΟΙΜΟ: το Hub από την έκδοση {0} (gwh-hub-all): preview, live -AfterPreview, σβήσιμο του preview (πάντα), με όλους τους ελέγχους του Hub.' -f $HubRef)
if ($backupDbs.Count -gt 0) { Say ('  3. Μετά, ό,τι κι αν γίνει στα 1 και 2: backup ΜΟΝΟ των βάσεων {0} στο {1} (gw-backup-db.ps1 -OnlyDatabases, L343, L378): μόνο ανάγνωση στο Cloudflare, γράφει μόνο στον δίσκο.' -f ($backupDbs -join ', '), $BackupTarget) }
Say '  Η D1 των sites, οι εισαγωγές και ο gwh-sitemap ΔΕΝ αλλάζουν.'

if ($Step -eq 'check' -or -not $Apply) {
    Say ''
    Say ('Χωρίς -Step apply -Apply δεν αλλάζει τίποτα. Για την αλλαγή: μία φράση, {0}' -f $Phrase) 'Yellow'
    Finish 0
}

if (-not (Confirm-Approval $Phrase)) { Say 'Δεν δόθηκε η σωστή φράση. Δεν άλλαξε τίποτα.' 'Yellow'; Finish 1 }
Say ''
Say 'Έγκριση: ΕΝΤΑΞΕΙ. Ξεκινάω. Μπορείς να φύγεις από τον υπολογιστή: στο τέλος έρχεται ειδοποίηση.' 'Cyan'

$exe = (Get-Process -Id $PID).Path
# L368: the backup of the databases runs last, whatever happened to the sites and the Hub, and the end says it.
$script:backupCode = 0
function Run-Backup {
    if ($backupDbs.Count -eq 0) { return }
    Say ''
    Say '===== 3. Backup των βάσεων =====' 'Cyan'
    $bStarted = Get-Date
    & $exe -NoProfile -ExecutionPolicy Bypass -File $backupTool -Apply -Approve ('EGKRINO BACKUP ' + $backupLetter) -Target $BackupTarget -OnlyDatabases ($backupDbs -join ',') -OutDir $OutDir -NoClipboard
    $script:backupCode = $LASTEXITCODE
    Say-ReportEnd 'GW_BACKUP_*.txt' $bStarted 30
    if ($script:backupCode -eq 0) { Say '   Backup: ΕΝΤΑΞΕΙ' 'Cyan' }
    else { Say ('ΠΡΟΒΛΗΜΑ στο backup (κωδικός {0}): το τέλος της αναφοράς του (πιο πάνω) λέει πού σταμάτησε. Τα sites και το Hub δεν επηρεάζονται.' -f $script:backupCode) 'Magenta' }
}
function Done([int]$code) {
    Run-Backup
    if ($code -eq 0 -and $script:backupCode -ne 0) {
        Say ('Αποτέλεσμα: ΤΕΛΕΙΩΣΕ ΜΕ ΛΑΘΗ - τα 13 sites, η Group και το Hub ανέβηκαν, το backup όχι. Στείλε αυτή την αναφορά στο Claude «{0}».' -f $ChatName) 'Magenta'
        Finish 12
    }
    if ($code -eq 0) {
        $tail = ''
        if ($backupDbs.Count -gt 0) { $tail = ', και το backup των βάσεων έγινε' }
        Say ('Αποτέλεσμα: ΕΤΟΙΜΟ - τα 13 sites, η Group και το Hub ανέβηκαν{0}.' -f $tail) 'Cyan'
    }
    Finish $code
}
Say ''
Say '===== 1. Τα 13 sites και η Group =====' 'Cyan'
$started = Get-Date
$sitesFailed = $false
if ($KeepGoing) {
    & $exe -NoProfile -ExecutionPolicy Bypass -File $batch -Step apply -Apply -Approve 'EGKRINO ALL UPDATES' -OutDir $OutDir -NoClipboard -KeepGoing
} else {
    & $exe -NoProfile -ExecutionPolicy Bypass -File $batch -Step apply -Apply -Approve 'EGKRINO ALL UPDATES' -OutDir $OutDir -NoClipboard
}
$code = $LASTEXITCODE
Say-ReportEnd 'SITES_UPDATE_ALL_APPLY_*.txt' $started 40
if ($code -ne 0 -and $KeepGoing) {
    # L328: the Hub still goes; the report above says, for each site step that failed, where it stopped.
    $sitesFailed = $true
    Say ''
    Say ('Στα sites κάτι δεν πήγε καλά (κωδικός {0}, δες πάνω). Συνεχίζω με το Hub (-KeepGoing).' -f $code) 'Magenta'
} elseif ($code -ne 0) {
    Say ''
    Say ('ΣΤΑΜΑΤΗΣΕ στα sites (κωδικός {0}). Το Hub ΔΕΝ έτρεξε. Στείλε αυτή την αναφορά στο Claude «{1}».' -f $code, $ChatName) 'Magenta'
    Done 12
}
if (-not $sitesFailed) { Say '   Sites και Group: ΕΝΤΑΞΕΙ' 'Cyan' }

Say ''
Say '===== 2. Το Hub =====' 'Cyan'
$started = Get-Date
& $exe -NoProfile -ExecutionPolicy Bypass -File $runner -Ref $HubRef -Tool 'gwh-hub-all' -NoNotify -Step apply -Apply -Approve 'EGKRINO HUB ALL' -OutDir $OutDir -NoClipboard
$code = $LASTEXITCODE
Say-ReportEnd 'GWH_HUB_ALL_APPLY_*.txt' $started 60
if ($code -ne 0 -and $KeepGoing) {
    Say ''
    Say ('ΠΡΟΒΛΗΜΑ στο Hub (κωδικός {0}): το τέλος της αναφοράς του (πιο πάνω) λέει πού σταμάτησε.' -f $code) 'Magenta'
    Say ('Αποτέλεσμα: ΤΕΛΕΙΩΣΕ ΜΕ ΛΑΘΗ ({0}). Στείλε αυτή την αναφορά στο Claude «{1}».' -f $(if ($sitesFailed) { 'sites και Hub' } else { 'Hub' }), $ChatName) 'Magenta'
    Done 12
}
if ($code -ne 0) {
    Say ''
    Say ('ΣΤΑΜΑΤΗΣΕ στο Hub (κωδικός {0}). Τα sites και η Group ανέβηκαν κανονικά. Στείλε αυτή την αναφορά στο Claude «{1}».' -f $code, $ChatName) 'Magenta'
    Done 12
}
Say '   Hub: ΕΝΤΑΞΕΙ' 'Cyan'
Say ''
if ($sitesFailed) {
    Say ('Αποτέλεσμα: ΤΕΛΕΙΩΣΕ ΜΕ ΛΑΘΗ - το Hub ανέβηκε, κάποια sites όχι (δες πάνω). Στείλε αυτή την αναφορά στο Claude «{0}».' -f $ChatName) 'Magenta'
    Done 12
}
Done 0
