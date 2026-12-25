<#
.SYNOPSIS
  Gear World Hub - bring the Hub folder of THIS computer to the version that runs live (owner, 25 Dec 2026: the new
  computer GW-PC got its Hub folder from the 12:03 backup, and the Hub went live from the laptop at 13:26, L377).

.DESCRIPTION
  The Hub tools (gwh-hub-v2, gwh-hub-all) deploy only when the Hub folder of the computer is exactly the version of
  sites/gwh/live-baseline.txt (or already the new one), so a deploy never undoes a change made somewhere else. A folder
  copied from an older backup is one version behind and they stop (rightly). This tool fixes only that case.

  Without -Apply: READ-ONLY. Reads the live version (https://gearworldhub.com/api/version), compares every file of
  live-baseline.txt with this computer's Hub folder, and shows the files that are behind or missing, and the files
  that are in public\ here but not in the live version. Changes nothing.
  With -Apply: one approval (ΕΓΚΡΙΝΩ HUB PC SYNC). Each file that is behind is taken from this code version when it is
  the same, otherwise from GitHub at the live commit, and is written only if its sha256 is exactly the one of
  live-baseline.txt (if one is not, NOTHING is written). First every file that will be replaced, and every extra file,
  is copied to <home>\gear-world-tools\hub-pc-refresh\<time>\ (the extra files are moved there). wrangler.toml, the
  other settings of the folder, the live site, Cloudflare and the D1 do NOT change. Undo: copy that folder back.
  Report: <home>\gear-world-reports\GWH_PC_REFRESH_<CHECK|APPLY>_<time>.txt (copied to the clipboard).
#>
param(
    [switch]$Apply,
    [string]$Approve = '',
    [string]$HubDir = '',
    [string]$BaselineFile = '',
    [string]$OutDir = '',
    [string]$WorkDir = '',
    [string]$LiveUrl = 'https://gearworldhub.com',
    [string]$RawBase = 'https://raw.githubusercontent.com/evangelos-gif/gear-world-code',
    [string]$LiveCommit = '',
    [string]$RawDir = '',
    [string]$ChatName = '4 · Sites & Κώδικας',
    [switch]$NoClipboard
)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$repo = Split-Path -Parent $PSScriptRoot
$sep = [System.IO.Path]::DirectorySeparatorChar
if (-not $HubDir) { $HubDir = Join-Path $HOME 'gear-world-hub' }
if (-not $OutDir) { $OutDir = Join-Path $HOME 'gear-world-reports' }
if (-not $WorkDir) { $WorkDir = Join-Path (Join-Path $HOME 'gear-world-tools') 'hub-pc-refresh' }
if (-not $BaselineFile) { $BaselineFile = Join-Path (Join-Path (Join-Path $repo 'sites') 'gwh') 'live-baseline.txt' }
$gwhRepo = Join-Path (Join-Path $repo 'sites') 'gwh'
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$Phrase = 'ΕΓΚΡΙΝΩ HUB PC SYNC'
$Ok = 'Green'; $Bad = 'Red'; $Warn = 'Yellow'

$L = New-Object System.Collections.Generic.List[string]
function Say([string]$text, [string]$color = '') {
    $L.Add($text)
    if ($color) { Write-Host $text -ForegroundColor $color } else { Write-Host $text }
}
function Finish([int]$code) {
    if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
    $kind = 'CHECK'
    if ($Apply) { $kind = 'APPLY' }
    $file = Join-Path $OutDir ('GWH_PC_REFRESH_{0}_{1}.txt' -f $kind, $stamp)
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
function Get-Sha([byte[]]$bytes) {
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try { return ([BitConverter]::ToString($sha.ComputeHash($bytes))).Replace('-', '').ToLowerInvariant() } finally { $sha.Dispose() }
}
function Local-Path([string]$root, [string]$rel) { return (Join-Path $root ($rel.Replace('/', $sep))) }
function Get-FileSha([string]$path) {
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { return '' }
    return (Get-Sha ([System.IO.File]::ReadAllBytes($path)))
}
# The bytes of a URL, or $null.
function Get-Bytes([string]$url) {
    try {
        $req = [System.Net.HttpWebRequest]::Create($url)
        $req.UserAgent = 'GearWorldQA-bot/1.0 (+read-only check)'
        $req.Timeout = 30000
        $resp = $req.GetResponse()
        try {
            $ms = New-Object System.IO.MemoryStream
            $resp.GetResponseStream().CopyTo($ms)
            if ([int]$resp.StatusCode -ne 200) { return $null }
            return ,($ms.ToArray())
        } finally { $resp.Close() }
    } catch { return $null }
}

Say ('GEAR WORLD HUB - ΦΑΚΕΛΟΣ ΤΟΥ HUB ΣΕ ΑΥΤΟΝ ΤΟΝ ΥΠΟΛΟΓΙΣΤΗ ΙΔΙΟΣ ΜΕ ΤΟ LIVE - {0} - {1}' -f $(if ($Apply) { 'APPLY (με έγκριση)' } else { 'ΜΟΝΟ ΕΛΕΓΧΟΣ (δεν αλλάζει τίποτα)' }), (Get-Date -Format 'yyyy-MM-dd HH:mm'))
Say ('Υπολογιστής: {0} · φάκελος του Hub: {1}' -f $env:COMPUTERNAME, $HubDir)
Say ('Code version: {0}' -f (Split-Path -Leaf $repo))

# 1. The live version and its files (live-baseline.txt)
$baseline = @()
$label = 'live-baseline.txt'
foreach ($line in [System.IO.File]::ReadAllLines($BaselineFile)) {
    if ($line -match '^\s*#\s*version:\s*(.+)$') { continue }
    if ($line -match '^\s*#' -or -not $line.Trim()) { continue }
    $p = $line -split ' \| '
    if ($p.Count -ge 4) { $baseline += @{ path = $p[0]; bytes = [long]$p[1]; sha = $p[2].ToLowerInvariant() } }
}
if ($baseline.Count -eq 0) { Say 'Το live-baseline.txt είναι άδειο: ΔΕΝ αλλάζω τίποτα. Στείλε στο Claude αυτό το μήνυμα.' $Bad; Finish 13 }
$baseSha = @{}
foreach ($b in $baseline) { $baseSha[$b.path] = $b.sha }
if (-not $LiveCommit) {
    $v = Get-Bytes ($LiveUrl + '/api/version?gwcheck=' + $stamp)
    if ($null -ne $v) {
        $m = [regex]::Match((New-Object System.Text.UTF8Encoding($false)).GetString($v), '"commit"\s*:\s*"([0-9a-f]{40})"')
        if ($m.Success) { $LiveCommit = $m.Groups[1].Value }
    }
}
if ($LiveCommit -notmatch '^[0-9a-f]{40}$') { Say ('Δεν μπόρεσα να διαβάσω την έκδοση του live ({0}/api/version): ΔΕΝ αλλάζω τίποτα. Ξανατρέξε σε λίγο.' -f $LiveUrl) $Bad; Finish 11 }
Say ('Έκδοση του live: {0} · αρχεία του live-baseline.txt: {1}' -f $LiveCommit, $baseline.Count)

# 2. This computer's Hub folder
$cfgPc = Join-Path $HubDir 'wrangler.toml'
if (-not (Test-Path -LiteralPath $cfgPc)) { Say ('Δεν βρήκα το Hub στον υπολογιστή ({0}). Πρώτα η μεταφορά των φακέλων (gw-pc-move). Δεν άλλαξε τίποτα.' -f $HubDir) $Bad; Finish 2 }
if ([System.IO.File]::ReadAllText($cfgPc) -notmatch '(?m)^\s*name\s*=\s*"gear-world-hub"') { Say 'Το wrangler.toml του Hub δεν είναι αυτό που περίμενα: σταμάτησα χωρίς αλλαγές.' $Bad; Finish 2 }
$behind = @()
foreach ($b in $baseline) {
    $sha = Get-FileSha (Local-Path $HubDir $b.path)
    if ($sha -ne $b.sha) { $behind += @{ path = $b.path; sha = $b.sha; missing = (-not $sha) } }
}
$extra = @()
$pub = Join-Path $HubDir 'public'
if (Test-Path -LiteralPath $pub) {
    foreach ($f in @(Get-ChildItem -LiteralPath $pub -Recurse -File -Force)) {
        $rel = 'public/' + $f.FullName.Substring($pub.Length).TrimStart('\', '/').Replace('\', '/')
        if (-not $baseSha.ContainsKey($rel)) { $extra += $rel }
    }
}
Say ''
if ($behind.Count -eq 0 -and $extra.Count -eq 0) {
    Say ('ΕΝΤΑΞΕΙ: ο φάκελος του Hub εδώ είναι ήδη ίδιος με το live ({0} αρχεία). Τίποτα να κάνω.' -f $baseline.Count) $Ok
    Finish 0
}
Say ('Ο φάκελος του Hub εδώ ΔΕΝ είναι ίδιος με το live: {0} αρχεία πίσω ή λείπουν, {1} αρχεία που το live δεν έχει.' -f $behind.Count, $extra.Count) $Warn
foreach ($x in $behind) { Say ('  - {0}: {1}' -f $x.path, $(if ($x.missing) { 'λείπει εδώ' } else { 'παλιότερο εδώ' })) }
foreach ($x in $extra) { Say ('  - {0}: δεν είναι στο live (θα μπει στην άκρη, στο αντίγραφο)' -f $x) }

# 3. The live files, each checked against its sha256 (from this version when it is the same, else GitHub at the live commit)
$got = @{}
$fails = @()
foreach ($x in $behind) {
    $bytes = $null
    $mine = Local-Path $gwhRepo $x.path
    if ((Get-FileSha $mine) -eq $x.sha) { $bytes = [System.IO.File]::ReadAllBytes($mine) }
    elseif ($RawDir) {
        $rf = Local-Path $RawDir $x.path
        if (Test-Path -LiteralPath $rf -PathType Leaf) { $bytes = [System.IO.File]::ReadAllBytes($rf) }
    } else {
        $bytes = Get-Bytes ('{0}/{1}/sites/gwh/{2}' -f $RawBase, $LiveCommit, $x.path)
    }
    if ($null -eq $bytes -or (Get-Sha $bytes) -ne $x.sha) { $fails += $x.path } else { $got[$x.path] = $bytes }
}
if ($fails.Count -gt 0) {
    Say ''
    Say ('ΠΡΟΒΛΗΜΑ: {0} αρχεία δεν βρέθηκαν ακριβώς όπως στο live-baseline.txt (ούτε σε αυτή την έκδοση ούτε στο GitHub στο {1}): ΔΕΝ άλλαξα τίποτα. Στείλε την αναφορά στο Claude:' -f $fails.Count, $LiveCommit.Substring(0, 8)) $Bad
    foreach ($x in $fails) { Say ('  - ' + $x) }
    Finish 13
}
Say ''
Say ('Όλα τα {0} αρχεία του live βρέθηκαν και ελέγχθηκαν ένα-ένα (sha256): ΕΝΤΑΞΕΙ.' -f $behind.Count) $Ok
$bdir = Join-Path $WorkDir $stamp
Say 'Τι θα γίνει με την έγκριση:'
Say ('  1. Αντίγραφο ό,τι αλλάζει ή μπαίνει στην άκρη: {0}' -f $bdir)
Say ('  2. Τα {0} αρχεία γράφονται στον φάκελο του Hub εδώ, ακριβώς όπως στο live.' -f $behind.Count)
Say '  - Το wrangler.toml, το live site, η Cloudflare και η D1 ΔΕΝ αλλάζουν.'
if (-not $Apply) { Say ''; Say 'Δοκιμή μόνο (χωρίς -Apply): δεν άλλαξε τίποτα.' $Ok; Finish 0 }
if (-not (Confirm-Approval $Phrase)) { Say 'Δεν δόθηκε η έγκριση: σταμάτησα χωρίς αλλαγές.' $Warn; Finish 1 }

# 4. Backup, then the files
New-Item -ItemType Directory -Path $bdir -Force | Out-Null
foreach ($x in $behind) {
    if ($x.missing) { continue }
    $dst = Local-Path $bdir $x.path
    New-Item -ItemType Directory -Path (Split-Path -Parent $dst) -Force | Out-Null
    Copy-Item -LiteralPath (Local-Path $HubDir $x.path) -Destination $dst -Force
    if ((Get-FileSha $dst) -ne (Get-FileSha (Local-Path $HubDir $x.path))) { Say 'Το αντίγραφο δεν γράφτηκε σωστά: ΔΕΝ άλλαξα τίποτα.' $Bad; Finish 11 }
}
foreach ($rel in $extra) {
    $dst = Local-Path $bdir $rel
    New-Item -ItemType Directory -Path (Split-Path -Parent $dst) -Force | Out-Null
    Copy-Item -LiteralPath (Local-Path $HubDir $rel) -Destination $dst -Force
}
[System.IO.File]::WriteAllText((Join-Path $bdir 'README.txt'), ("The Hub folder of {0} before it was brought to the live version {1} ({2}).`r`nTo go back: copy everything in this folder (except this README) into {3}." -f $env:COMPUTERNAME, $LiveCommit, (Get-Date -Format 'yyyy-MM-dd HH:mm'), $HubDir), (New-Object System.Text.UTF8Encoding($true)))
Say ('Αντίγραφο: {0}' -f $bdir) $Ok
foreach ($x in $behind) {
    $dst = Local-Path $HubDir $x.path
    New-Item -ItemType Directory -Path (Split-Path -Parent $dst) -Force | Out-Null
    [System.IO.File]::WriteAllBytes($dst, $got[$x.path])
}
foreach ($rel in $extra) { Remove-Item -LiteralPath (Local-Path $HubDir $rel) -Force }

# 5. Check again
$still = @()
foreach ($b in $baseline) { if ((Get-FileSha (Local-Path $HubDir $b.path)) -ne $b.sha) { $still += $b.path } }
if ($still.Count -gt 0) {
    Say ('ΠΡΟΒΛΗΜΑ: {0} αρχεία δεν είναι ακόμα ίδια με το live. Επαναφορά: αντίγραψε πίσω το {1}. Στείλε την αναφορά στο Claude.' -f $still.Count, $bdir) $Bad
    foreach ($x in $still) { Say ('  - ' + $x) }
    Finish 12
}
Say ''
Say ('ΕΤΟΙΜΟ: ο φάκελος του Hub εδώ είναι ίδιος με το live ({0}, {1} αρχεία). Οι εντολές του Hub μπορούν να τρέξουν σε αυτόν τον υπολογιστή.' -f $LiveCommit.Substring(0, 8), $baseline.Count) $Ok
Say ('Για να γυρίσει πίσω (μόνο αν το θέλεις): αντίγραψε τα αρχεία του {0} πίσω στο {1}.' -f $bdir, $HubDir)
Finish 0
