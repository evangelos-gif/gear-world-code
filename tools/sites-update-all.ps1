<#
.SYNOPSIS
  Updates the 13 Gear World sites and then the Gear World Group page with ONE approval (owner, 14 Nov 2026,
  lessons L131): "put all the approvals together in one command".

.DESCRIPTION
  -Step check   READ-ONLY. Shows the plan: every step in order, and that each site tool is in this version.
  -Step apply   CHANGES THE 13 LIVE SITES AND gearworldgroup.com, one approval: ΕΓΚΡΙΝΩ ALL UPDATES.
                In this order, one at a time, each through its own tool (each tool keeps its own backup and its own
                report): CGW, GGW, HGW, KGW update + remove-preview, AGW, BGW update, MGW, WGW update +
                remove-preview, TGW, VGW, SGW, PGW, ZGW update, then the Group page (the Group adds up the 13 sites'
                numbers, so it goes last, lessons L130). A test address (*-preview Worker) never stays behind.
                If one step fails, nothing after it runs and the report says which sites were already updated.
  -KeepGoing    (owner, 16 Dec 2026, lessons L328: "if something goes wrong, go on to the next step, do not stop until
                it ends"): a failing step is written down and the next one runs; the report ends with what was done and
                what failed (exit 12 when anything failed). The version check below then does not stop everything:
                each site tool checks its own live version again and refuses only its own site (exit 13), so a site
                never loses live work. The remove-preview after a failed update still runs.
  Only "update" and "remove-preview" steps are run: never a database, import, domain or switch step.
  First, read-only (lessons L156): every site and the Group must have their live version inside this one (GET
  https://<site>/api/version, then GitHub). If one would lose live work, nothing is deployed (exit 13).
  Without -Apply nothing changes. Report: <home>\gear-world-reports\SITES_UPDATE_ALL_<step>_<time>.txt
#>
param(
    [ValidateSet('check', 'apply')]
    [string]$Step = 'check',
    [switch]$Apply,
    [string]$Approve = '',
    [string]$OutDir = '',
    [string]$ToolDir = '',
    [switch]$KeepGoing,
    [switch]$NoClipboard
)

$ErrorActionPreference = 'Stop'
# 8 Dec 2026: no chat named here; gw-run -Chat '<chat>' names the chat that gave the command (it printed «1 · Gear World Manager»
# when chat 4 gave it).
$Phrase = 'ΕΓΚΡΙΝΩ ALL UPDATES'
if (-not $OutDir) { $OutDir = Join-Path $HOME 'gear-world-reports' }
if (-not $ToolDir) { $ToolDir = $PSScriptRoot }
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss_fff'

# The steps, in order. code: the letters of the site's own phrase ("ΕΓΚΡΙΝΩ <code> UPDATE").
$Steps = @(
    @{ tool = 'cgw-engine'; step = 'update'; code = 'CGW' }, @{ tool = 'cgw-engine'; step = 'remove-preview'; code = 'CGW' },
    @{ tool = 'ggw-engine'; step = 'update'; code = 'GGW' }, @{ tool = 'ggw-engine'; step = 'remove-preview'; code = 'GGW' },
    @{ tool = 'hgw-engine'; step = 'update'; code = 'HGW' }, @{ tool = 'hgw-engine'; step = 'remove-preview'; code = 'HGW' },
    @{ tool = 'kgw-engine'; step = 'update'; code = 'KGW' }, @{ tool = 'kgw-engine'; step = 'remove-preview'; code = 'KGW' },
    @{ tool = 'agw-cloudflare'; step = 'update'; code = 'AGW' },
    @{ tool = 'bgw-cloudflare'; step = 'update'; code = 'BGW' },
    @{ tool = 'mgw-engine'; step = 'update'; code = 'MGW' }, @{ tool = 'mgw-engine'; step = 'remove-preview'; code = 'MGW' },
    @{ tool = 'wgw-engine'; step = 'update'; code = 'WGW' }, @{ tool = 'wgw-engine'; step = 'remove-preview'; code = 'WGW' },
    @{ tool = 'tgw-cloudflare'; step = 'update'; code = 'TGW' },
    @{ tool = 'vgw-cloudflare'; step = 'update'; code = 'VGW' },
    @{ tool = 'sgw-cloudflare'; step = 'update'; code = 'SGW' },
    @{ tool = 'pgw-cloudflare'; step = 'update'; code = 'PGW' },
    @{ tool = 'zgw-cloudflare'; step = 'update'; code = 'ZGW' },
    @{ tool = 'group-site'; step = 'update'; code = 'GROUP' }
)
# The live address of each step's site, for the version check (lessons L156).
$Domains = @{
    CGW = 'constructiongearworld.com'; GGW = 'gardengearworld.com'; HGW = 'homegearworld.com'; KGW = 'kidsgearworld.com'
    AGW = 'cargearworld.com'; BGW = 'bikergearworld.com'; MGW = 'mensgearworld.com'; WGW = 'womensgearworld.com'
    TGW = 'technologygearworld.com'; VGW = 'travelgearworld.com'; SGW = 'sportygearworld.com'; PGW = 'gaminggearworld.com'
    ZGW = 'petsgearworld.com'; GROUP = 'gearworldgroup.com'
}
. (Join-Path (Join-Path $PSScriptRoot 'lib') 'live-guard.ps1')

$L = New-Object System.Collections.Generic.List[string]
function Say([string]$text, [string]$color = '') {
    $L.Add($text)
    if ($color) { Write-Host $text -ForegroundColor $color } else { Write-Host $text }
}

function Finish([int]$code) {
    if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
    $file = Join-Path $OutDir ('SITES_UPDATE_ALL_{0}_{1}.txt' -f $Step.ToUpper(), $stamp)
    $text = $L -join "`r`n"
    [System.IO.File]::WriteAllText($file, $text, (New-Object System.Text.UTF8Encoding($true)))
    if (-not $NoClipboard) { try { Set-Clipboard -Value $text } catch { } }
    Write-Host ''
    Write-Host ('Η αναφορά γράφτηκε: {0}' -f $file)
    if (-not $NoClipboard) { Write-Host 'Αντιγράφηκε στο πρόχειρο.' -ForegroundColor Green }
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
        Write-Host ('Για να ανέβουν ΟΛΑ τα παραπάνω, γράψε ακριβώς: {0}' -f $phrase) -ForegroundColor Yellow
        Write-Host '(ή πάτα Enter για να σταματήσω χωρίς αλλαγές)'
        $typed = Read-Host 'Έγκριση'
    }
    return ((Normalize-Phrase $typed) -eq (Normalize-Phrase $phrase))
}

# The phrase each site tool asks for its step, written with the Latin "EGKRINO" (the tools accept it, and it passes
# between Windows PowerShell processes without any problem with Greek letters).
function Step-Phrase($s) {
    if ($s.step -eq 'remove-preview') { return ('EGKRINO {0} REMOVE PREVIEW' -f $s.code) }
    return ('EGKRINO {0} UPDATE' -f $s.code)
}

Say ('GEAR WORLD - ΟΛΑ ΤΑ SITES ΚΑΙ Η GROUP - step: {0} - {1} - {2}' -f $Step, $(if ($Apply) { 'APPLY (με μία έγκριση)' } else { 'ΜΟΝΟ ΕΛΕΓΧΟΣ (δεν αλλάζει τίποτα)' }), (Get-Date -Format 'yyyy-MM-dd HH:mm')) 'Cyan'
Say ''
Say ('Πλάνο ({0} βήματα, ένα-ένα, με αυτή τη σειρά):' -f $Steps.Count)
$n = 0
$missing = @()
foreach ($s in $Steps) {
    $n++
    $what = 'ανεβαίνει η νέα έκδοση (η προηγούμενη μένει για επαναφορά)'
    if ($s.step -eq 'remove-preview') { $what = 'σβήνεται η δοκιμαστική διεύθυνση (*-preview), αν υπάρχει' }
    if ($s.code -eq 'GROUP') { $what = 'ανεβαίνει η σελίδα gearworldgroup.com (τελευταία, μετά τα 13 sites)' }
    Say ('  {0,2}. {1,-6} {2}' -f $n, $s.code, $what)
    if (-not (Test-Path -LiteralPath (Join-Path $ToolDir ($s.tool + '.ps1')))) { $missing += $s.tool }
}
Say ''
if ($missing.Count -gt 0) { Say ('ΠΡΟΒΛΗΜΑ: λείπουν εργαλεία σε αυτή την έκδοση: {0}. Δεν αλλάζω τίποτα.' -f (($missing | Select-Object -Unique) -join ', ')) 'Magenta'; Finish 8 }
Say 'Και τα 14 εργαλεία υπάρχουν: ΕΝΤΑΞΕΙ' 'Cyan'

# Lessons L156 (owner, 15 Nov 2026: "so that the map never goes again"): before anything, every site and the Group must
# have their live version inside this one. One site that would lose live work stops all of them: nothing is deployed.
Say ''
Say 'Έλεγχος έκδοσης (L156): έχει η νέα έκδοση μέσα αυτή που είναι live, σε κάθε site;'
$guardDomains = @($Steps | Where-Object { $_.step -eq 'update' } | ForEach-Object { $Domains[$_.code] })
$guard = Test-GwLiveGuard $guardDomains (Get-GwCommit (Split-Path -Parent $PSScriptRoot))
foreach ($line in $guard.lines) { if ($line -match 'ΣΤΟΠ') { Say $line 'Magenta' } else { Say $line } }
if (-not $guard.ok -and $KeepGoing -and $Step -eq 'apply' -and $Apply) {
    # L328: one site that would lose live work (or does not answer) does not stop the others; its own tool refuses it.
    Say ''
    Say 'ΠΡΟΣΟΧΗ: ο έλεγχος έκδοσης δεν πέρασε σε όλα (δες ΣΤΟΠ πάνω). Συνεχίζω (-KeepGoing): κάθε site ελέγχει ξανά μόνο του και ΔΕΝ ανεβαίνει αν θα έσβηνε δουλειά που είναι live.' 'Yellow'
} elseif (-not $guard.ok) {
    Say ''
    Say 'ΣΤΑΜΑΤΗΣΑ ΧΩΡΙΣ ΑΛΛΑΓΕΣ: δεν ανέβηκε κανένα site. Στείλε αυτή την αναφορά στη συζήτηση με το Claude που έδωσε την εντολή: χρειάζεται μια έκδοση που έχει μέσα και τη live.' 'Magenta'
    Finish 13
}
if ($guard.ok) { Say 'Έλεγχος έκδοσης: ΕΝΤΑΞΕΙ σε όλα.' 'Cyan' }

if ($Step -eq 'check' -or -not $Apply) {
    Say ''
    Say ('Χωρίς -Step apply -Apply δεν αλλάζει τίποτα. Για την αλλαγή: μία φράση, {0}' -f $Phrase) 'Yellow'
    Finish 0
}

if (-not (Confirm-Approval $Phrase)) { Say 'Δεν δόθηκε η σωστή φράση. Δεν άλλαξε τίποτα.' 'Yellow'; Finish 1 }
Say ''
Say 'Έγκριση: ΕΝΤΑΞΕΙ. Ξεκινάω, ένα-ένα.' 'Cyan'

$exe = (Get-Process -Id $PID).Path
$done = New-Object System.Collections.Generic.List[string]
$failed = New-Object System.Collections.Generic.List[string]
if ($KeepGoing) { Say 'Με -KeepGoing: αν ένα βήμα αποτύχει, το γράφω και συνεχίζω με το επόμενο (L328).' 'Cyan' }
$n = 0
foreach ($s in $Steps) {
    $n++
    $label = '{0} {1}' -f $s.code, $s.step
    $tool = Join-Path $ToolDir ($s.tool + '.ps1')
    Say ''
    Say ('===== {0}/{1}: {2} =====' -f $n, $Steps.Count, $label) 'Cyan'
    $a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $tool, '-Step', $s.step, '-Apply', '-Approve', (Step-Phrase $s), '-OutDir', $OutDir, '-NoClipboard')
    $started = Get-Date
    & $exe @a
    $code = $LASTEXITCODE
    if ($code -ne 0 -and $KeepGoing) {
        Say ''
        Say ('ΠΡΟΒΛΗΜΑ στο {0} (κωδικός {1}). Το γράφω και συνεχίζω με το επόμενο βήμα (L328).' -f $label, $code) 'Magenta'
        $rep = @(Get-ChildItem -LiteralPath $OutDir -File -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime -ge $started.AddSeconds(-1) -and $_.Name -notlike 'SITES_UPDATE_ALL_*' } | Sort-Object LastWriteTime | Select-Object -Last 1)
        if ($rep.Count -eq 1) {
            Say ('Το τέλος της αναφοράς του ({0}):' -f $rep[0].Name)
            foreach ($line in @([System.IO.File]::ReadAllLines($rep[0].FullName) | Select-Object -Last 15)) { Say ('     ' + $line) }
        }
        $failed.Add(('{0} (κωδικός {1})' -f $label, $code))
        continue
    }
    if ($code -ne 0) {
        Say ''
        Say ('ΠΡΟΒΛΗΜΑ στο {0} (κωδικός {1}). Σταμάτησα εδώ: τα επόμενα βήματα ΔΕΝ έτρεξαν.' -f $label, $code) 'Magenta'
        Say ('Έγιναν ήδη: {0}' -f $(if ($done.Count) { $done -join ', ' } else { 'κανένα' }))
        # The end of the failing tool's own report, so this report says why (nothing to look for by hand).
        $rep = @(Get-ChildItem -LiteralPath $OutDir -File -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime -ge $started.AddSeconds(-1) -and $_.Name -notlike 'SITES_UPDATE_ALL_*' } | Sort-Object LastWriteTime | Select-Object -Last 1)
        if ($rep.Count -eq 1) {
            Say ('Το τέλος της αναφοράς του ({0}):' -f $rep[0].Name)
            foreach ($line in @([System.IO.File]::ReadAllLines($rep[0].FullName) | Select-Object -Last 15)) { Say ('     ' + $line) }
        }
        Finish 12
    }
    $done.Add($label)
    Say ('   {0}: ΕΝΤΑΞΕΙ' -f $label) 'Cyan'
}
Say ''
if ($failed.Count -gt 0) {
    Say ('Έγιναν {0} από τα {1} βήματα: {2}' -f $done.Count, $Steps.Count, $(if ($done.Count) { $done -join ', ' } else { 'κανένα' }))
    Say ('ΔΕΝ έγιναν ({0}): {1}' -f $failed.Count, ($failed -join ', ')) 'Magenta'
    Say 'Για κάθε βήμα που δεν έγινε, το τέλος της αναφοράς του (πιο πάνω) λέει πού σταμάτησε και πώς γίνεται επαναφορά. Στείλε αυτή την αναφορά στη συζήτηση με το Claude που έδωσε την εντολή.'
    Say 'Αποτέλεσμα: ΤΕΛΕΙΩΣΕ ΜΕ ΛΑΘΗ' 'Magenta'
    Finish 12
}
Say ('Έγιναν και τα {0} βήματα: {1}' -f $done.Count, ($done -join ', '))
Say 'Αποτέλεσμα: ΕΤΟΙΜΟ' 'Cyan'
Finish 0
