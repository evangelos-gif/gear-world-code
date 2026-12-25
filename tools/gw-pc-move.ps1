<#
.SYNOPSIS
  Gear World - a new computer (owner, 25 Dec 2026: GW-PC, always on): the Gear World folders from the backup drive into
  this computer's user folder, never overwriting a file, and what is still missing (Node.js, keys, Norton).

.DESCRIPTION
  The backup drive is the one tools/gw-backup.ps1 writes (<drive>:\GearWorldBackup\files\): the Gear World folders of
  the old computer's user folder (gear-world-hub, gear-world-import, gear-world-tools, the site folders ...) and
  files\Downloads (the Awin feeds). Keys are NEVER copied, whatever the drive holds (an older gw-backup also copied
  gear-world-secrets and .dev.vars, 25 Dec 2026): not the folder gear-world-secrets, not .dev.vars, .env, .env.*,
  *.pem, *.key, *.p12, *.pfx, and not DPAPI files (*.dat), which open only on the computer and Windows user that wrote
  them. Each tool asks for its key once on the new computer, typed in PowerShell only.

  Without -Apply: READ-ONLY. Finds the backup drive, shows every folder (size, and whether it is already here), the free
  space, Node.js, Norton and which keys this computer does not have yet. Copies nothing.
  With -Apply: one approval (ΕΓΚΡΙΝΩ GW-PC COPY). Copies with robocopy only the files that are NOT here yet (/XC /XN /XO:
  a file that is already here is never replaced, whatever its date), without node_modules, .wrangler and the key files
  above. Then it
  checks that the Hub folder has its wrangler.toml. Undo: the folders that were not here before are listed in the
  report; deleting them puts the computer back as it was (nothing else was touched).
  Report: <home>\gear-world-reports\GW_PC_MOVE_<CHECK|APPLY>_<time>.txt (copied to the clipboard).

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File gw-pc-move.ps1
#>
param(
    [string]$Source = '',
    [switch]$Apply,
    [string]$Approve = '',
    [string]$HomeDir = '',
    [string]$OutDir = '',
    [string]$ChatName = '4 · Sites & Κώδικας',
    [switch]$NoClipboard,
    [switch]$NoAntivirusCheck,
    [int]$MinFreeGB = 30
)

$ErrorActionPreference = 'Stop'
if (-not $HomeDir) { $HomeDir = $HOME }
if (-not $OutDir) { $OutDir = Join-Path $HomeDir 'gear-world-reports' }
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$Phrase = 'ΕΓΚΡΙΝΩ GW-PC COPY'
$SkipDirs = @('node_modules', '.wrangler', '.cache', '.npm')
# Keys never move from one computer to another (owner's rule: only in PowerShell, as Cloudflare secrets or DPAPI).
$KeyDir = 'gear-world-secrets'
$SkipFiles = @('*.dat', '.dev.vars', '.env', '.env.*', '*.pem', '*.key', '*.p12', '*.pfx')
function Test-KeyName([string]$name) {
    foreach ($pat in $SkipFiles) { if ($name -like $pat) { return $true } }
    return $false
}
# The keys of the tools (DPAPI, <home>\gear-world-secrets): the tool that asks for each one the first time.
$Keys = @(
    @{ file = 'awin-feed-key.dat'; what = 'Awin feeds'; tool = 'awin-feed-download' },
    @{ file = 'cj-token.dat'; what = 'CJ feeds'; tool = 'cj-feed-download' },
    @{ file = 'bol-api.dat'; what = 'bol.com'; tool = 'bol-feed-download' },
    @{ file = 'daisycon-oauth.dat'; what = 'Daisycon'; tool = 'daisycon-feed-download' },
    @{ file = 'rakuten-ftp.dat'; what = 'Rakuten'; tool = 'rakuten-feed-download' },
    @{ file = 'linkwise-code.dat'; what = 'Linkwise (Mega Stores)'; tool = 'ogw-site' },
    @{ file = 'ntfy-topic.dat'; what = 'ειδοποιήσεις στο κινητό (ntfy)'; tool = 'gw-notify-setup' }
)

$L = New-Object System.Collections.Generic.List[string]
function Say([string]$text, [string]$color = '') {
    $L.Add($text)
    if ($color) { Write-Host $text -ForegroundColor $color } else { Write-Host $text }
}
function Finish([int]$code) {
    if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
    $kind = 'CHECK'
    if ($Apply) { $kind = 'APPLY' }
    $file = Join-Path $OutDir ('GW_PC_MOVE_{0}_{1}.txt' -f $kind, $stamp)
    $text = $L -join "`r`n"
    [System.IO.File]::WriteAllText($file, $text, (New-Object System.Text.UTF8Encoding($true)))
    if (-not $NoClipboard) { try { Set-Clipboard -Value $text } catch { } }
    Write-Host ''
    Write-Host ('Η αναφορά γράφτηκε: {0}' -f $file)
    if (-not $NoClipboard) { Write-Host ('Αντιγράφηκε στο πρόχειρο. Πήγαινε στη συζήτηση με το Claude «{0}» και πάτα Ctrl+V.' -f $ChatName) -ForegroundColor Green }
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
function Format-Size([double]$b) {
    if ($b -ge 1GB) { return ('{0:N1} GB' -f ($b / 1GB)) }
    if ($b -ge 1MB) { return ('{0:N0} MB' -f ($b / 1MB)) }
    return ('{0:N0} KB' -f ($b / 1KB))
}
# The files of a folder without the skipped folders and *.dat: @{ n; bytes }.
function Measure-Tree([string]$dir) {
    $n = 0
    $bytes = [double]0
    if (-not (Test-Path -LiteralPath $dir)) { return @{ n = 0; bytes = 0 } }
    $stack = New-Object System.Collections.Generic.Stack[string]
    $stack.Push($dir)
    while ($stack.Count -gt 0) {
        $cur = $stack.Pop()
        foreach ($e in @(Get-ChildItem -LiteralPath $cur -Force -ErrorAction SilentlyContinue)) {
            if ($e.PSIsContainer) { if ($SkipDirs -notcontains $e.Name) { $stack.Push($e.FullName) } }
            elseif (-not (Test-KeyName $e.Name)) { $n++; $bytes += [double]$e.Length }
        }
    }
    return @{ n = $n; bytes = $bytes }
}

Say ('GEAR WORLD - ΝΕΟΣ ΥΠΟΛΟΓΙΣΤΗΣ (φάκελοι από τον δίσκο του backup) - {0} - {1}' -f $(if ($Apply) { 'APPLY (με έγκριση)' } else { 'ΜΟΝΟ ΕΛΕΓΧΟΣ (δεν αλλάζει τίποτα)' }), (Get-Date -Format 'yyyy-MM-dd HH:mm'))
Say ('Υπολογιστής: {0} · φάκελος χρήστη: {1}' -f $env:COMPUTERNAME, $HomeDir)

# ---------------- the backup drive ----------------
if (-not $Source) {
    foreach ($dr in @(Get-PSDrive -PSProvider FileSystem -ErrorAction SilentlyContinue)) {
        $cand = Join-Path (Join-Path $dr.Root 'GearWorldBackup') 'files'
        if (Test-Path -LiteralPath $cand) { $Source = Join-Path $dr.Root 'GearWorldBackup'; break }
    }
}
$files = Join-Path $Source 'files'
if (-not $Source -or -not (Test-Path -LiteralPath $files)) {
    Say ''
    Say 'Δεν βρήκα τον δίσκο του backup (GearWorldBackup\files). Σύνδεσε τον εξωτερικό δίσκο (WD) σε αυτόν τον υπολογιστή και ξανατρέξε την ίδια εντολή. Δεν άλλαξε τίποτα.' 'Red'
    Finish 3
}
$last = ''
$readme = Join-Path $Source 'README-RESTORE.txt'
if (Test-Path -LiteralPath $readme) {
    foreach ($ln in [System.IO.File]::ReadAllLines($readme)) { if ($ln -match '^Τελευταία ενημέρωση / last run: (.+)$') { $last = $Matches[1]; break } }
}
Say ('Δίσκος του backup: {0}{1}' -f $Source, $(if ($last) { (' · τελευταίο αντίγραφο: {0}' -f $last) } else { '' }))
if ($Source.Substring(0, 2) -ieq $HomeDir.Substring(0, 2)) { Say '  ΠΡΟΣΟΧΗ: ο φάκελος του backup είναι στον ίδιο δίσκο με τον φάκελο χρήστη (δεν είναι ο εξωτερικός δίσκος).' 'Yellow' }

# ---------------- what would be copied ----------------
$plan = @()
foreach ($d in @(Get-ChildItem -LiteralPath $files -Directory -Force -ErrorAction SilentlyContinue | Sort-Object Name)) {
    if ($SkipDirs -contains $d.Name) { continue }
    if ($d.Name -eq $KeyDir) { continue }
    $dst = Join-Path $HomeDir $d.Name
    $plan += @{ name = $d.Name; src = $d.FullName; dst = $dst; here = (Test-Path -LiteralPath $dst) }
}
if ($plan.Count -eq 0) { Say 'Ο φάκελος files\ του δίσκου είναι άδειος. Δεν άλλαξε τίποτα. Στείλε την αναφορά στο Claude.' 'Red'; Finish 3 }
Say ''
Say 'Φάκελοι στον δίσκο (μπαίνουν μόνο τα αρχεία που ΔΕΝ υπάρχουν ήδη εδώ· κανένα αρχείο δεν αντικαθίσταται):'
if (Test-Path -LiteralPath (Join-Path $files $KeyDir)) { Say ('  - {0}: ΔΕΝ αντιγράφεται (κλειδιά: κάθε εργαλείο τα ζητά ξανά εδώ). Ούτε .dev.vars, .env, *.pem, *.key ή *.dat από κανέναν φάκελο.' -f $KeyDir) }
$total = [double]0
foreach ($p in $plan) {
    $m = Measure-Tree $p.src
    $p.n = $m.n
    $total += $m.bytes
    $where = 'νέος εδώ'
    if ($p.name -eq 'Downloads') { $where = 'στα Downloads σου' }
    elseif ($p.here) { $where = 'υπάρχει ήδη εδώ: μπαίνουν μόνο όσα λείπουν' }
    Say ('  - {0}: {1} αρχεία, {2} ({3})' -f $p.name, $m.n, (Format-Size $m.bytes), $where)
}
$free = [double]0
try { $free = [double](Get-PSDrive -Name $HomeDir.Substring(0, 1)).Free } catch { }
Say ('Σύνολο: {0} · ελεύθερος χώρος στο {1}: {2}' -f (Format-Size $total), $HomeDir.Substring(0, 2), $(if ($free -gt 0) { Format-Size $free } else { 'άγνωστος' }))
$need = $total + ([double]$MinFreeGB * 1GB)
if ($free -gt 0 -and $free -lt $need) { Say ('  ΠΡΟΒΛΗΜΑ: χρειάζονται {0} και να μείνουν {1} GB ελεύθερα (L245). Ελευθέρωσε χώρο πριν από την αντιγραφή.' -f (Format-Size $total), $MinFreeGB) 'Red' }
$hubToml = Join-Path (Join-Path $files 'gear-world-hub') 'wrangler.toml'
if (-not (Test-Path -LiteralPath $hubToml)) { Say '  ΠΡΟΣΟΧΗ: ο φάκελος gear-world-hub του δίσκου δεν έχει wrangler.toml: οι εντολές του Hub δεν θα δουλέψουν εδώ. Στείλε την αναφορά στο Claude.' 'Yellow' }

# ---------------- what else this computer needs ----------------
Say ''
Say 'Τι άλλο χρειάζεται αυτός ο υπολογιστής:'
$node = Get-Command node -ErrorAction SilentlyContinue
if ($node) {
    $nv = ''
    try { $nv = [string](& node --version 2>$null) } catch { }
    Say ('  - Node.js: ΕΝΤΑΞΕΙ ({0})' -f $nv)
} else { Say '  - Node.js: ΛΕΙΠΕΙ. Εγκατάστησέ το (LTS) από https://nodejs.org/ και ξανάνοιξε το PowerShell.' 'Yellow' }
Say '  - Σύνδεση στο Cloudflare: μία φορά σε αυτόν τον υπολογιστή, με την εντολή «npx wrangler login» που θα σου δώσει το Claude (ο κωδικός σου μπαίνει μόνο στη σελίδα του Cloudflare).'
$secrets = Join-Path $HomeDir 'gear-world-secrets'
$missingKeys = @()
foreach ($k in $Keys) { if (-not (Test-Path -LiteralPath (Join-Path $secrets $k.file))) { $missingKeys += $k } }
if ($missingKeys.Count -eq 0) { Say '  - Κλειδιά: όλα υπάρχουν ήδη εδώ.' }
else {
    Say ('  - Κλειδιά που δεν έχει ακόμα αυτός ο υπολογιστής ({0}): κάθε εργαλείο τα ζητά μία φορά, την πρώτη φορά που τρέχει εδώ. Τα γράφεις μόνο στο PowerShell, ποτέ σε chat:' -f $missingKeys.Count)
    foreach ($k in $missingKeys) { Say ('      {0} (εργαλείο {1})' -f $k.what, $k.tool) }
}
if (-not $NoAntivirusCheck) {
    $av = @()
    try { $av = @(Get-CimInstance -Namespace 'root/SecurityCenter2' -ClassName AntiVirusProduct -ErrorAction Stop | ForEach-Object { [string]$_.displayName }) } catch { }
    if (@($av | Where-Object { $_ -match 'Norton' }).Count -gt 0) {
        Say ('  - Norton: υπάρχει. Βάλε εξαίρεση μόνο για τον φάκελο {0}\* (όπως στο angelo, 23/11/2026), αλλιώς μπορεί να κρύψει το gw-run.ps1.' -f (Join-Path $HomeDir 'gear-world-tools')) 'Yellow'
    } elseif ($av.Count -gt 0) { Say ('  - Antivirus: {0}' -f ($av -join ', ')) }
}

if (-not $Apply) { Say ''; Say 'Δοκιμή μόνο (χωρίς -Apply): δεν αντιγράφηκε τίποτα.' 'Green'; Finish 0 }
if ($free -gt 0 -and $free -lt $need) { Say 'Δεν φτάνει ο χώρος: δεν αντιγράφηκε τίποτα.' 'Red'; Finish 4 }
if (-not (Confirm-Approval $Phrase)) { Say 'Δεν δόθηκε η έγκριση: σταμάτησα χωρίς αλλαγές.' 'Yellow'; Finish 1 }

# ---------------- copy: only what is not here ----------------
Say ''
Say 'Αντιγραφή (μόνο ό,τι λείπει εδώ):'
$newDirs = @()
$failed = 0
foreach ($p in $plan) {
    $wasHere = Test-Path -LiteralPath $p.dst
    $before = (Measure-Tree $p.dst).n
    $rcArgs = @($p.src, $p.dst, '/E', '/XC', '/XN', '/XO', '/XD') + $SkipDirs + @($KeyDir, '/XF') + $SkipFiles + @('/R:1', '/W:1', '/NP', '/NFL', '/NDL', '/NJH', '/NJS')
    & robocopy @rcArgs | Out-Null
    $rc = $LASTEXITCODE
    $after = (Measure-Tree $p.dst).n
    if ($rc -ge 8) { $failed++; Say ('  - {0}: ΠΡΟΒΛΗΜΑ (robocopy {1}): κάποια αρχεία δεν αντιγράφηκαν. {2} νέα αρχεία.' -f $p.name, $rc, ($after - $before)) 'Red' }
    else { Say ('  - {0}: ΕΝΤΑΞΕΙ, {1} νέα αρχεία{2}' -f $p.name, ($after - $before), $(if ($wasHere) { '' } else { ' (νέος φάκελος)' })) }
    if (-not $wasHere) { $newDirs += $p.dst }
}
$hubHere = Join-Path (Join-Path $HomeDir 'gear-world-hub') 'wrangler.toml'
Say ''
if (Test-Path -LiteralPath $hubHere) { Say ('Ο φάκελος του Hub είναι εδώ ({0}): οι εντολές του Hub μπορούν να τρέξουν σε αυτόν τον υπολογιστή μετά τη σύνδεση στο Cloudflare.' -f (Split-Path -Parent $hubHere)) 'Green' }
else { Say 'Ο φάκελος του Hub ΔΕΝ έχει wrangler.toml εδώ: οι εντολές του Hub θα σταματήσουν. Στείλε την αναφορά στο Claude.' 'Red'; $failed++ }
Say ''
if ($newDirs.Count -gt 0) {
    Say 'Για να γυρίσει πίσω (μόνο αν το θέλεις): αυτοί οι φάκελοι δεν υπήρχαν πριν· αν σβηστούν, ο υπολογιστής είναι όπως πριν:'
    foreach ($nd in $newDirs) { Say ('  {0}' -f $nd) }
} else { Say 'Κανένας νέος φάκελος: μπήκαν μόνο αρχεία που έλειπαν μέσα σε φακέλους που υπήρχαν.' }
if ($failed -gt 0) { Say ''; Say ('ΤΕΛΟΣ ΜΕ {0} ΠΡΟΒΛΗΜΑΤΑ. Ξανατρέξε την ίδια εντολή (συνεχίζει από όπου σταμάτησε) ή στείλε την αναφορά στο Claude.' -f $failed) 'Red'; Finish 12 }
Say ''
Say 'ΕΤΟΙΜΟ: οι φάκελοι του Gear World είναι σε αυτόν τον υπολογιστή.' 'Green'
Finish 0
