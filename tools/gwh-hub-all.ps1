<#
.SYNOPSIS
  Puts a new version of the Hub (gearworldhub.com and gearworld.gr) live with ONE approval (owner, 14 Dec 2026, lessons
  L319: "mia egrisi gia oli tin ergasia tou power shell").

.DESCRIPTION
  -Step check   READ-ONLY. Shows the plan and that gwh-hub-v2.ps1 is in this version.
  -Step apply   CHANGES THE LIVE HUB, one approval: ΕΓΚΡΙΝΩ HUB ALL. Through tools/gwh-hub-v2.ps1, one at a time:
                1. preview (the test Worker gear-world-hub-preview, with all its checks),
                2. live -AfterPreview (only after a clean preview of this version; backup first, rollback on failure),
                3. remove-preview (the test Worker is deleted, also when 1 or 2 stopped: it never stays behind).
                gwh-hub-v2.ps1 keeps all its own guards: the live baseline (L156), the gift-guide prices (L308), the Stores
                codes, Mega Stores. The phrases of this release are read from gwh-hub-v2.ps1 itself.
  Without -Apply nothing changes. Report: <home>\gear-world-reports\GWH_HUB_ALL_<step>_<time>.txt (with the end of
  the three reports of gwh-hub-v2.ps1), copied to the clipboard.
  Exit: 0 ready, 1 no phrase, 8 tool missing, 12 a step stopped (the report says which and why).
#>
param(
    [ValidateSet('check', 'apply')]
    [string]$Step = 'check',
    [switch]$Apply,
    [string]$Approve = '',
    [string]$OutDir = '',
    [string]$ToolDir = '',
    [string]$ChatName = '4 · Sites & Κώδικας',
    [switch]$NoClipboard
)

$ErrorActionPreference = 'Stop'
$Phrase = 'ΕΓΚΡΙΝΩ HUB ALL'
if (-not $OutDir) { $OutDir = Join-Path $HOME 'gear-world-reports' }
if (-not $ToolDir) { $ToolDir = $PSScriptRoot }
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss_fff'
$hubTool = Join-Path $ToolDir 'gwh-hub-v2.ps1'

$L = New-Object System.Collections.Generic.List[string]
function Say([string]$text, [string]$color = '') {
    $L.Add($text)
    if ($color) { Write-Host $text -ForegroundColor $color } else { Write-Host $text }
}

function Finish([int]$code) {
    if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
    $file = Join-Path $OutDir ('GWH_HUB_ALL_{0}_{1}.txt' -f $Step.ToUpper(), $stamp)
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
    return ($t -replace '^EGKRINO ', 'ΕΓΚΡΙΝΩ ')
}

function Confirm-Approval([string]$phrase) {
    $typed = $Approve
    if (-not $typed) {
        Write-Host ''
        Write-Host ('Για να γίνουν ΚΑΙ ΤΑ 3 βήματα, γράψε ακριβώς: {0}' -f $phrase) -ForegroundColor Yellow
        Write-Host '(ή πάτα Enter για να σταματήσω χωρίς αλλαγές)'
        # Lines left over from the paste (an empty last line) would answer the prompt by themselves (8 Nov 2026).
        try { $Host.UI.RawUI.FlushInputBuffer() } catch { }
        $typed = Read-Host 'Έγκριση'
    }
    return ((Normalize-Phrase $typed) -eq (Normalize-Phrase $phrase))
}

Say ('GEAR WORLD HUB - ΟΛΑ ΜΑΖΙ (preview, live, σβήσιμο preview) - step: {0} - {1} - {2}' -f $Step, $(if ($Apply) { 'APPLY (με μία έγκριση)' } else { 'ΜΟΝΟ ΕΛΕΓΧΟΣ (δεν αλλάζει τίποτα)' }), (Get-Date -Format 'yyyy-MM-dd HH:mm')) 'Cyan'
Say ''
if (-not (Test-Path -LiteralPath $hubTool)) { Say 'ΠΡΟΒΛΗΜΑ: λείπει το gwh-hub-v2.ps1 σε αυτή την έκδοση. Δεν αλλάζω τίποτα.' 'Magenta'; Finish 8 }
# The phrases of this release, as gwh-hub-v2.ps1 asks them, sent with the Latin "EGKRINO" (it accepts it, and it passes
# between Windows PowerShell processes without any problem with Greek letters).
$hubText = [System.IO.File]::ReadAllText($hubTool)
$phrases = @{}
foreach ($name in @('PhrasePreview', 'PhraseLive', 'PhraseRemovePreview')) {
    $m = [regex]::Match($hubText, ('(?m)^\$' + $name + " = '([^']+)'"))
    if (-not $m.Success) { Say ('ΠΡΟΒΛΗΜΑ: δεν βρήκα τη φράση {0} στο gwh-hub-v2.ps1. Δεν αλλάζω τίποτα.' -f $name) 'Magenta'; Finish 8 }
    $phrases[$name] = ($m.Groups[1].Value -replace '^ΕΓΚΡΙΝΩ ', 'EGKRINO ')
}
$Steps = @(
    @{ step = 'preview'; phrase = $phrases['PhrasePreview']; what = 'ο δοκιμαστικός Worker gear-world-hub-preview παίρνει τη νέα έκδοση και ελέγχεται (το live ΔΕΝ αλλάζει)' },
    @{ step = 'live'; phrase = $phrases['PhraseLive']; what = 'μόνο αν το preview τελείωσε καθαρό: αντίγραφο ασφαλείας, deploy στο gearworldhub.com και gearworld.gr, έλεγχοι (αν αποτύχει, γυρίζει πίσω)' },
    @{ step = 'remove-preview'; phrase = $phrases['PhraseRemovePreview']; what = 'σβήνεται ο δοκιμαστικός Worker, ΠΑΝΤΑ, ακόμα κι αν σταμάτησε κάτι πριν' }
)
Say 'Πλάνο (3 βήματα, ένα-ένα, με το gwh-hub-v2.ps1 αυτής της έκδοσης):'
$n = 0
foreach ($s in $Steps) { $n++; Say ('  {0}. {1,-15} {2}' -f $n, $s.step, $s.what) }
Say '  Τα sites, η D1 και ο gwh-sitemap ΔΕΝ αλλάζουν. Οι έλεγχοι του gwh-hub-v2 (έκδοση live L156, τιμές οδηγών δώρων, Stores, Mega Stores) μένουν όλοι.'

if ($Step -eq 'check' -or -not $Apply) {
    Say ''
    Say ('Χωρίς -Step apply -Apply δεν αλλάζει τίποτα. Για την αλλαγή: μία φράση, {0}' -f $Phrase) 'Yellow'
    Finish 0
}

if (-not (Confirm-Approval $Phrase)) { Say 'Δεν δόθηκε η σωστή φράση. Δεν άλλαξε τίποτα.' 'Yellow'; Finish 1 }
Say ''
Say 'Έγκριση: ΕΝΤΑΞΕΙ. Ξεκινάω, ένα-ένα.' 'Cyan'

$exe = (Get-Process -Id $PID).Path
$stopped = ''
# L360: a live that went up but whose checks say ΠΡΟΒΛΗΜΑ (exit 26 of gwh-hub-v2.ps1) is not a stop (it is live, no
# rollback), but the end of this report says so, never a plain ΕΤΟΙΜΟ.
$liveWarn = $false
foreach ($s in $Steps) {
    # After a stop only the test Worker is deleted (the owner's rule of 29 Oct 2026: no test address stays behind).
    if ($stopped -and $s.step -ne 'remove-preview') { continue }
    Say ''
    Say ('===== {0} =====' -f $s.step) 'Cyan'
    $a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $hubTool, '-Step', $s.step, '-Apply', '-Approve', $s.phrase, '-OutDir', $OutDir, '-NoClipboard')
    if ($s.step -eq 'live') { $a += '-AfterPreview' }
    $started = Get-Date
    & $exe @a
    $code = $LASTEXITCODE
    # The end of the step's own report, so this one report says everything (nothing to look for by hand).
    $rep = @(Get-ChildItem -LiteralPath $OutDir -File -Filter ('GWH_HUB_V2_{0}_*.txt' -f $s.step.ToUpper()) -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime -ge $started.AddSeconds(-1) } | Sort-Object LastWriteTime | Select-Object -Last 1)
    if ($rep.Count -eq 1) {
        Say ('Το τέλος της αναφοράς ({0}):' -f $rep[0].Name)
        foreach ($line in @([System.IO.File]::ReadAllLines($rep[0].FullName) | Select-Object -Last 45)) { Say ('  ' + $line) }
    }
    if ($code -eq 0) { Say ('   {0}: ΕΝΤΑΞΕΙ' -f $s.step) 'Cyan' }
    elseif ($code -eq 26 -and $s.step -eq 'live') {
        Say '   live: ΕΤΟΙΜΟ ΜΕ ΠΡΟΒΛΗΜΑ (κωδικός 26) - το νέο Hub ανέβηκε, αλλά κάποιος έλεγχος του live λέει ΠΡΟΒΛΗΜΑ (πιο πάνω)' 'Magenta'
        $liveWarn = $true
    }
    else {
        Say ('   {0}: ΠΡΟΒΛΗΜΑ (κωδικός {1})' -f $s.step, $code) 'Magenta'
        if (-not $stopped) { $stopped = ('{0} (κωδικός {1})' -f $s.step, $code) }
    }
}
Say ''
if ($stopped) {
    Say ('ΣΤΑΜΑΤΗΣΕ στο {0}. Ό,τι ήταν μετά ΔΕΝ έτρεξε, εκτός από το σβήσιμο του preview. Στείλε αυτή την αναφορά στο Claude «{1}».' -f $stopped, $ChatName) 'Magenta'
    Finish 12
}
if ($liveWarn) {
    Say ('Αποτέλεσμα: ΕΤΟΙΜΟ ΜΕ ΠΡΟΒΛΗΜΑ - preview, live και σβήσιμο του preview έγιναν, αλλά κάποιος έλεγχος του live λέει ΠΡΟΒΛΗΜΑ (L360). Στείλε αυτή την αναφορά στο Claude «{0}».' -f $ChatName) 'Magenta'
    Finish 26
}
Say 'Αποτέλεσμα: ΕΤΟΙΜΟ - preview, live και σβήσιμο του preview έγιναν.' 'Cyan'
Finish 0
