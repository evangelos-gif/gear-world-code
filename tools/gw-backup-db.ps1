<#
.SYNOPSIS
  gw-backup-db.ps1 (25-26 Dec 2026, the two lines of the repo joined, L378): the version of gw-backup.ps1 of the sites line
  (L342, L343), kept for ONE job: sites-hub-all.ps1 -BackupDatabases calls it with -OnlyDatabases for the big databases
  gear-world-prices and mega-stores-gear-world-catalog, whose WITHOUT ROWID tables it reads in pages by their primary key
  (gw-backup.ps1 reads them with OFFSET, too slow for a 1 GB table). The FULL backup is tools/gw-backup.ps1 (L113: no
  keys and no customer e-mails on the drive). Use this one only with -OnlyDatabases and databases without customer data.
  Gear World - full backup of everything on this PC, the GitHub code and the site databases, to an external drive.

.DESCRIPTION
  Without -Apply: READ-ONLY. Shows what WOULD be copied (folders, feeds, GitHub branches, databases), how big it is
  and whether it fits on the drive. Writes nothing to the drive.

  With -Apply and the approval phrase (ΕΓΚΡΙΝΩ BACKUP <drive letter>, e.g. ΕΓΚΡΙΝΩ BACKUP D) it writes to
  <drive>:\GearWorldBackup\ :
    files\     the Gear World folders in your user folder (gear-world-hub, construction-gear-uk, mens-gear-world ...,
               *-engine, car-gear-world, sporty-gear-world, every <name>-gear-world, gear-world-import, gear-world-reports ...) and the Awin feeds in Downloads
               (GW_AWIN_BULK_ARCHIVE and <advertiserId>-*.csv.gz). node_modules and .wrangler are skipped (they come
               back with npm). Files are only ADDED or UPDATED: nothing on the drive is ever deleted, so a file that
               breaks or disappears on the PC is still on the drive.
    github\    a zip of every branch of evangelos-gif/gear-world-code and of gearworld-media (latest version).
    d1\        every Cloudflare D1 database: schema.sql (tables, indexes, triggers) and the rows of every table as
               JSON pages (D1 cannot export databases with search tables, so the rows are read with SELECT).
               READ-ONLY for Cloudflare: only SELECT.
    README-RESTORE.txt  how to get everything back.
  The site databases are only READ. No site, database, Worker or GitHub change.

  The drive then holds your site settings (.dev.vars, wrangler files) and customer emails (Rewards, Hub sign-ups):
  keep it at home. Run it again any time: it only copies what changed (the databases are read again in full).

  -OnlyDatabases 'gear-world-prices,mega-stores-gear-world-catalog' (L343): ONLY those databases, nothing else (no
  folders, feeds or GitHub zips); the same phrase. Tables WITHOUT ROWID (price_log 8.6 million rows, price_last,
  the Mega Stores catalogue) are read in pages by their primary key, ~4 MB a page (-KeyPageBytes).

  Report: <home>\gear-world-reports\GW_BACKUP_<time>.txt (also copied to the clipboard)
#>
param(
    [string]$Target = 'D:\GearWorldBackup',
    [switch]$Apply,
    [string]$Approve = '',
    [switch]$SkipFeeds,
    [switch]$SkipDatabases,
    [switch]$SkipGitHub,
    [switch]$AllowSystemDrive,
    [string]$HomeDir = '',
    [string]$WorkDir = '',
    [string]$OutDir = '',
    [int]$PageRows = 3000,
    [string]$OnlyDatabases = '',
    [int]$KeyPageBytes = 4000000,
    [switch]$NoClipboard
)

$ErrorActionPreference = 'Stop'
# L343: without this, Invoke-WebRequest on Windows PowerShell 5.1 draws a progress bar for every block and a big zip
# downloads many times slower (backup 19-20/12: still on the GitHub zips after hours).
$ProgressPreference = 'SilentlyContinue'
# HTTPS with TLS 1.2: Windows PowerShell 5.1 may still offer only older TLS, which GitHub and Cloudflare refuse (L106).
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
if (-not $HomeDir) { $HomeDir = $HOME }
if (-not $OutDir) { $OutDir = Join-Path $HomeDir 'gear-world-reports' }
if (-not $WorkDir) { $WorkDir = Join-Path $HomeDir 'gear-world-backup-work' }
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$Owner = 'evangelos-gif'
# L343: -OnlyDatabases: only these databases (names of the d1 list), no folders, feeds or GitHub zips.
$onlyDbs = @()
if ($OnlyDatabases) {
    foreach ($nm in ($OnlyDatabases -split '[,;\s]+')) { if ($nm) { if ($nm -notmatch '^[a-z0-9\-]{2,60}$') { Write-Host ('Λάθος όνομα βάσης: {0}' -f $nm) -ForegroundColor Red; exit 2 }; $onlyDbs += $nm } }
    $SkipFeeds = $true
    $SkipGitHub = $true
}
$Repos = @('gear-world-code', 'gearworld-media')
$SkipDirs = @('node_modules', '.wrangler', '.cache', '.npm')

$L = New-Object System.Collections.Generic.List[string]
function Say([string]$text, [string]$color = '') {
    $L.Add($text)
    if ($color) { Write-Host $text -ForegroundColor $color } else { Write-Host $text }
}
function Finish([int]$code) {
    if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
    $file = Join-Path $OutDir ('GW_BACKUP_{0}.txt' -f $stamp)
    $text = $L -join "`r`n"
    [System.IO.File]::WriteAllText($file, $text, (New-Object System.Text.UTF8Encoding($true)))
    if (-not $NoClipboard) { try { Set-Clipboard -Value $text } catch { } }
    Write-Host ''
    Write-Host ('Η αναφορά γράφτηκε: {0}' -f $file)
    if (-not $NoClipboard) { Write-Host 'Αντιγράφηκε στο πρόχειρο. Πήγαινε στη συζήτηση με το Claude και πάτα Ctrl+V.' -ForegroundColor Green }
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
        # Lines left over from the paste (an empty last line) would answer the prompt by themselves (8 Nov 2026).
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
# Size of a folder without node_modules and the other skipped folders.
function Get-FolderSize([string]$dir) {
    $total = [double]0; $count = 0
    $stack = New-Object System.Collections.Stack
    $stack.Push($dir)
    while ($stack.Count -gt 0) {
        $d = $stack.Pop()
        try {
            foreach ($f in [System.IO.Directory]::GetFiles($d)) { try { $total += (New-Object System.IO.FileInfo($f)).Length; $count++ } catch { } }
            foreach ($s in [System.IO.Directory]::GetDirectories($d)) {
                $name = [System.IO.Path]::GetFileName($s)
                if ($SkipDirs -contains $name) { continue }
                $attr = [System.IO.File]::GetAttributes($s)
                if (($attr -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) { continue }
                $stack.Push($s)
            }
        } catch { }
    }
    return @{ bytes = $total; files = $count }
}

# Runs wrangler through a temporary .cmd file, so output is plain text in Windows PowerShell 5.1.
function Invoke-Wrangler([string]$Folder, [string]$Arguments) {
    if ($Arguments -match '[&|<>^%]') { throw 'Unsafe characters in wrangler arguments' }
    $tmp = [System.IO.Path]::GetTempPath()
    $lines = @('@echo off', ('cd /d "{0}"' -f $Folder), 'set CI=true', 'set WRANGLER_SEND_METRICS=false', 'set FORCE_COLOR=0', 'set NO_COLOR=1', ('call npx --yes wrangler {0} 2>&1' -f $Arguments))
    $result = $null
    for ($try = 1; $try -le 3; $try++) {
        $cmdFile = Join-Path $tmp ('gw-wrangler-' + [guid]::NewGuid().ToString('N').Substring(0, 8) + '.cmd')
        [System.IO.File]::WriteAllText($cmdFile, ($lines -join "`r`n") + "`r`n", [System.Text.Encoding]::ASCII)
        # L343: wrangler (Node) writes UTF-8; Windows PowerShell 5.1 read it with the console code page, so euros and Greek
        # letters of the rows could be written wrong into the backup.
        $oldEnc = [Console]::OutputEncoding
        try {
            try { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { }
            $out = @(& $cmdFile)
            $code = $LASTEXITCODE
        } finally {
            try { [Console]::OutputEncoding = $oldEnc } catch { }
            Remove-Item -LiteralPath $cmdFile -ErrorAction SilentlyContinue
        }
        $text = (($out | ForEach-Object { "$_" }) -join "`n") -replace '\x1b\[[0-9;]*m', ''
        $result = @{ code = $code; text = $text }
        $network = $text -match '(?i)fetch failed|connectivity issue|ECONNRESET|ETIMEDOUT|EAI_AGAIN|ENOTFOUND|socket hang up|code: 7403|code: 10000|Not currently importing anything'
        if ($code -eq 0 -or -not $network -or $try -eq 3) { break }
        Start-Sleep -Seconds (5 * $try)
    }
    return $result
}
function Get-JsonText([string]$text) {
    $i = $text.IndexOf('[')
    $j = $text.LastIndexOf(']')
    if ($i -lt 0 -or $j -le $i) { return '' }
    return $text.Substring($i, $j - $i + 1)
}
# Only SELECT, only on the Cloudflare databases. Returns the rows, or $null.
function Select-Rows([string]$db, [string]$sql) {
    if ($sql -notmatch '^\s*SELECT ') { throw 'Only SELECT here' }
    $r = Invoke-Wrangler $WorkDir ('d1 execute {0} --remote --json --command "{1}"' -f $db, $sql)
    if ($r.code -ne 0) { return $null }
    $j = Get-JsonText $r.text
    if (-not $j) { return $null }
    try { $parsed = ConvertFrom-Json $j; $first = @($parsed | ForEach-Object { $_ })[0]; return @($first.results | ForEach-Object { $_ }) } catch { return $null }
}

# L343: a big JSON page (more than 2 MB) is too long for ConvertFrom-Json of Windows PowerShell 5.1.
function Read-BigJson([string]$text) {
    Add-Type -AssemblyName System.Web.Extensions
    $ser = New-Object System.Web.Script.Serialization.JavaScriptSerializer
    $ser.MaxJsonLength = [int]::MaxValue
    $ser.RecursionLimit = 100
    # The comma keeps the list whole: PowerShell unrolls an array a function returns, so a list of one answer became the
    # answer itself and $o[0] found nothing (L343, the first test run on Windows).
    return ,($ser.DeserializeObject($text))
}
# L343: a primary key value as SQL text that survives the .cmd file and cmd.exe: text as hex (no quote, %, & or
# non-English letter ever reaches the command line), numbers as numbers.
function Format-KeyValue($v) {
    if ($null -eq $v) { return $null }
    if ($v -is [string]) {
        $bytes = [System.Text.Encoding]::UTF8.GetBytes($v)
        $hex = -join ($bytes | ForEach-Object { $_.ToString('X2') })
        return ("CAST(X'{0}' AS TEXT)" -f $hex)
    }
    if ($v -is [int] -or $v -is [long] -or $v -is [int16] -or $v -is [byte]) { return ([long]$v).ToString([System.Globalization.CultureInfo]::InvariantCulture) }
    if ($v -is [decimal] -or $v -is [double] -or $v -is [single]) { return ([double]$v).ToString('R', [System.Globalization.CultureInfo]::InvariantCulture) }
    return $null
}
# L343: a table WITHOUT ROWID (price_log, price_last, the Mega Stores catalogue) read in pages by its primary key:
# WHERE (k1, k2, ...) BETWEEN (last values) AND (X'FF', ...) AND (k1, k2, ...) != (last values) ORDER BY k1, k2, ... LIMIT n. The first page (1,000 rows) sets the page size so a
# page is about $KeyPageBytes. Returns @{ ok; rows; pages; why }.
function Backup-KeyTable([string]$db, [string]$t, [string]$dir) {
    $res = @{ ok = $false; rows = 0; pages = 0; why = '' }
    $cols = Select-Rows $db ("SELECT name FROM pragma_table_info('{0}') WHERE pk != 0 ORDER BY pk" -f $t)
    $keys = @()
    if ($null -ne $cols) { foreach ($c in $cols) { $k = [string]$c.name; if ($k -match '^[A-Za-z_][A-Za-z0-9_]*$') { $keys += $k } } }
    if ($keys.Count -eq 0) { $res.why = 'δεν βρήκα το κλειδί του πίνακα'; return $res }
    $order = $keys -join ', '
    $top = (@($keys | ForEach-Object { "X'FF'" })) -join ', '
    $limit = 1000
    $where = ''
    $lastSig = ''
    for ($guard = 0; $guard -lt 100000; $guard++) {
        $sql = 'SELECT * FROM {0}{1} ORDER BY {2} LIMIT {3}' -f $t, $where, $order, $limit
        $x = Invoke-Wrangler $WorkDir ('d1 execute {0} --remote --json --command "{1}"' -f $db, $sql)
        $j = Get-JsonText $x.text
        if ($x.code -ne 0 -or -not $j) { $res.why = ('σελίδα {0}: η βάση δεν απάντησε' -f ($res.pages + 1)); return $res }
        $rows = @()
        try { $o = Read-BigJson $j; $first = $o; if ($o -is [System.Array]) { $first = $o[0] }; $rows = @($first['results']) } catch { $res.why = ('σελίδα {0}: δεν διαβάστηκε ({1})' -f ($res.pages + 1), $_.Exception.Message); return $res }
        $n = $rows.Count
        if ($n -eq 0) { break }
        $res.pages++
        $res.rows += $n
        [System.IO.File]::WriteAllText((Join-Path $dir ('{0}-{1:D4}.json' -f $t, $res.pages)), $j, (New-Object System.Text.UTF8Encoding($false)))
        if ($n -lt $limit) { break }
        $last = $rows[$n - 1]
        $vals = @()
        foreach ($k in $keys) {
            $lit = Format-KeyValue $last[$k]
            if ($null -eq $lit) { $res.why = ('το κλειδί {0} δεν έχει τιμή που να διαβάζεται' -f $k); return $res }
            $vals += $lit
        }
        $sig = $vals -join ', '
        if ($sig -eq $lastSig) { $res.why = 'η σελίδα δεν προχώρησε'; return $res }
        $lastSig = $sig
        # No < or > (Invoke-Wrangler refuses them, they redirect in cmd.exe): BETWEEN the last key and X'FF' (a BLOB sorts
        # after every number and text), without the last key itself.
        $where = ' WHERE ({0}) BETWEEN ({1}) AND ({2}) AND ({0}) != ({1})' -f $order, $sig, $top
        if ($res.pages -eq 1) {
            $per = [Math]::Max(1, [int]($j.Length / $n))
            $limit = [Math]::Max(500, [Math]::Min(50000, [int]($KeyPageBytes / $per)))
        }
    }
    $res.ok = $true
    return $res
}

Write-Host ''
$mode = 'ΔΟΚΙΜΗ - ΜΟΝΟ ΑΝΑΓΝΩΣΗ (δεν γράφει τίποτα στον δίσκο)'
if ($Apply) { $mode = 'ΑΝΤΙΓΡΑΦΟ ΑΣΦΑΛΕΙΑΣ (με έγκριση)' }
Say ('Gear World backup - {0}' -f $mode) 'Cyan'
Say ('Ώρα: {0}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm'))

# 1. The drive.
$qual = Split-Path -Qualifier $Target
$letter = $qual.TrimEnd(':').ToUpper()
$sysLetter = ([string]$env:SystemDrive).TrimEnd(':').ToUpper()
if (-not (Test-Path -LiteralPath ($qual + '\'))) {
    Say ('Δεν βρίσκω τον δίσκο {0}:. Σύνδεσε τον εξωτερικό δίσκο και ξανατρέξε την εντολή. Δεν άλλαξε τίποτα.' -f $letter) 'Red'
    Finish 2
}
if ($letter -eq $sysLetter -and -not $AllowSystemDrive) {
    Say ('Ο {0}: είναι ο δίσκος των Windows, όχι εξωτερικός. Δεν άλλαξε τίποτα.' -f $letter) 'Red'
    Finish 2
}
$di = New-Object System.IO.DriveInfo($letter)
$label = ''
try { $label = $di.VolumeLabel } catch { }
$free = [double]$di.AvailableFreeSpace
Say ('Δίσκος {0}: "{1}" ({2}), ελεύθερα {3} από {4}' -f $letter, $label, $di.DriveType, (Format-Size $free), (Format-Size ([double]$di.TotalSize)))
Say ('Φάκελος αντιγράφου: {0}' -f $Target)

# 2. What would be copied from this PC.
$copies = @()
# Every site folder: the old names, plus any '<name>-gear-world...' folder, so a new site (e.g. sporty-gear-world)
# is backed up without changing this script.
$namePattern = '^(gear-world|gearworld|construction-gear|constraction-gear|mens-gear|womens-gear|kids-gear|home-gear|garden-gear|technology-gear|car-gear|travel-gear|gaming-gear)|^[a-z]+-gear-world'
foreach ($d in @(Get-ChildItem -LiteralPath $HomeDir -Directory -Force -ErrorAction SilentlyContinue | Sort-Object Name)) {
    if ($onlyDbs.Count -gt 0) { break }
    if ($d.Name -notmatch $namePattern) { continue }
    if ($d.FullName -eq $WorkDir) { continue }
    $copies += @{ src = $d.FullName; dst = (Join-Path (Join-Path $Target 'files') $d.Name); kind = 'folder'; files = @() }
}
$downloads = Join-Path $HomeDir 'Downloads'
if (-not $SkipFeeds) {
    $arch = Join-Path $downloads 'GW_AWIN_BULK_ARCHIVE'
    if (Test-Path -LiteralPath $arch) { $copies += @{ src = $arch; dst = (Join-Path (Join-Path (Join-Path $Target 'files') 'Downloads') 'GW_AWIN_BULK_ARCHIVE'); kind = 'feeds'; files = @() } }
    $loose = @(Get-ChildItem -LiteralPath $downloads -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -match '^\d+-.+\.csv(\.gz)?$' } | ForEach-Object { $_.Name })
    if ($loose.Count -gt 0) { $copies += @{ src = $downloads; dst = (Join-Path (Join-Path $Target 'files') 'Downloads'); kind = 'loose feeds'; files = $loose } }
}
$need = [double]0
Say ''
Say '== Από αυτόν τον υπολογιστή =='
if ($copies.Count -eq 0) { Say '  Δεν βρέθηκαν φάκελοι του Gear World.' 'Yellow' }
foreach ($c in $copies) {
    if ($c.files.Count -gt 0) {
        $b = [double]0
        foreach ($n in $c.files) { $b += (Get-Item -LiteralPath (Join-Path $c.src $n)).Length }
        $c.bytes = $b
        Say ('  {0,-40} {1,10}  ({2} feeds στα Downloads)' -f 'Downloads\<id>-*.csv.gz', (Format-Size $b), $c.files.Count)
    } else {
        $s = Get-FolderSize $c.src
        $c.bytes = $s.bytes
        Say ('  {0,-40} {1,10}  ({2} αρχεία)' -f ($c.src.Substring($HomeDir.Length).TrimStart('\', '/')), (Format-Size $s.bytes), $s.files)
    }
    $need += $c.bytes
}
Say ('  Σύνολο: {0} (χωρίς node_modules και .wrangler). Μόνο όσα άλλαξαν αντιγράφονται ξανά.' -f (Format-Size $need))

# 3. GitHub (public repos, read-only).
$branches = @{}
if (-not $SkipGitHub) {
    Say ''
    Say '== GitHub (μόνο ανάγνωση) =='
    foreach ($r in $Repos) {
        try {
            # L343: Windows PowerShell 5.1 hands a JSON array back as ONE object, so @(Invoke-RestMethod ...) was a list of
            # one item (all the branches together) and every zip failed. Each page is unrolled (| ForEach-Object) and the
            # pages are read until one has fewer than 100 (gear-world-code has more than 250 branches).
            $list = New-Object System.Collections.Generic.List[object]
            for ($pg = 1; $pg -le 30; $pg++) {
                $resp = Invoke-RestMethod -UseBasicParsing -Uri ('https://api.github.com/repos/{0}/{1}/branches?per_page=100&page={2}' -f $Owner, $r, $pg) -Headers @{ 'User-Agent' = 'gear-world-backup' }
                $items = @($resp | ForEach-Object { $_ })
                foreach ($it in $items) { if ($it -and $it.name) { $list.Add($it) } }
                if ($items.Count -lt 100) { break }
            }
            $branches[$r] = $list.ToArray()
            Say ('  {0}: {1} κλάδοι' -f $r, $list.Count)
        } catch {
            Say ('  {0}: δεν μπόρεσα να διαβάσω τους κλάδους ({1})' -f $r, $_.Exception.Message) 'Yellow'
        }
    }
}

# 4. Databases (read-only list).
$dbs = @()
if (-not $SkipDatabases) {
    Say ''
    Say '== Βάσεις Cloudflare D1 (μόνο ανάγνωση) =='
    if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
        Say '  Δεν βρέθηκε το Node.js: οι βάσεις παραλείπονται.' 'Yellow'
    } else {
        if (-not (Test-Path -LiteralPath $WorkDir)) { New-Item -ItemType Directory -Path $WorkDir -Force | Out-Null }
        $r = Invoke-Wrangler $WorkDir 'd1 list --json'
        $j = Get-JsonText $r.text
        if ($r.code -ne 0 -or -not $j) {
            Say '  Δεν μπόρεσα να διαβάσω τις βάσεις (σύνδεση στο Cloudflare;). Οι βάσεις παραλείπονται.' 'Yellow'
        } else {
            # L343: unroll the JSON array (Windows PowerShell 5.1 gives it as ONE object, and every database name was
            # joined into one: "1 βάσεις: mega-stores-gear-world-catalog gear-world-prices ...").
            $parsed = ConvertFrom-Json $j
            foreach ($x in @($parsed | ForEach-Object { $_ })) { $nm = [string]$x.name; if ($nm -match '^[a-z0-9\-]{2,60}$') { $dbs += $nm } }
            if ($onlyDbs.Count -gt 0) {
                $missing = @($onlyDbs | Where-Object { $dbs -notcontains $_ })
                if ($missing.Count -gt 0) { Say ('  Δεν βρίσκω τις βάσεις: {0}. Δεν άλλαξε τίποτα.' -f ($missing -join ', ')) 'Red'; Finish 2 }
                $dbs = @($onlyDbs)
                Say '  ΜΟΝΟ αυτές οι βάσεις (-OnlyDatabases): χωρίς φακέλους, feeds και GitHub (L343).'
            }
            Say ('  {0} βάσεις: {1}' -f $dbs.Count, ($dbs -join ', '))
            Say '  Οι γραμμές τους διαβάζονται με SELECT (λίγα λεπτά για τις μεγάλες).'
        }
    }
}

Say ''
$fits = $need -lt ($free * 0.95)
if (-not $fits) { Say ('ΔΕΝ χωράει: χρειάζονται περίπου {0}, ο δίσκος έχει {1} ελεύθερα.' -f (Format-Size $need), (Format-Size $free)) 'Red' }
Say 'Τι θα γίνει με -Apply:'
Say ('  - Αντιγραφή στο {0}: μόνο προσθήκη ή ενημέρωση αρχείων, τίποτα δεν σβήνεται στον δίσκο.' -f $Target)
Say '  - Zip κάθε κλάδου του GitHub, και αντίγραφο κάθε βάσης D1 (μόνο ανάγνωση, με SELECT).'
Say '  - Καμία αλλαγή σε site, βάση, Worker ή GitHub.'
Say '  - Ο δίσκος θα έχει ρυθμίσεις των sites και emails πελατών: φύλαξέ τον στο σπίτι.'
$phrase = 'ΕΓΚΡΙΝΩ BACKUP {0}' -f $letter
if (-not $Apply) { Say ''; Say 'Δοκιμή μόνο (χωρίς -Apply): δεν γράφτηκε τίποτα στον δίσκο.' 'Green'; Say ('Η φράση έγκρισης: {0}' -f $phrase); Finish 0 }
if (-not $fits) { Finish 3 }
if (-not (Confirm-Approval $phrase)) { Say 'Δεν δόθηκε έγκριση: σταμάτησα χωρίς αλλαγές.' 'Yellow'; Finish 1 }

$problems = 0
if (-not (Test-Path -LiteralPath $Target)) { New-Item -ItemType Directory -Path $Target -Force | Out-Null }

# 5. Copy (robocopy: only new or changed files; never deletes on the drive).
Say ''
Say ('== Αντιγραφή αρχείων == ({0})' -f (Get-Date -Format 'HH:mm')) 'Cyan'
foreach ($c in $copies) {
    if (-not (Test-Path -LiteralPath $c.dst)) { New-Item -ItemType Directory -Path $c.dst -Force | Out-Null }
    $a = @($c.src, $c.dst)
    if ($c.files.Count -gt 0) { $a += $c.files } else { $a += @('/E', '/XD') + $SkipDirs }
    $a += @('/R:1', '/W:1', '/XJ', '/NP', '/NFL', '/NDL', '/NJH', '/NJS')
    & robocopy @a | Out-Null
    $rc = $LASTEXITCODE
    if ($rc -ge 8) { $problems++; Say ('  ΠΡΟΒΛΗΜΑ στο {0} (robocopy {1})' -f $c.src, $rc) 'Red' }
    else { Say ('  OK  {0}' -f $c.dst) }
}

# 6. Databases (before the GitHub zips, L343): schema + every table as JSON pages (SELECT only).
if ($dbs.Count -gt 0) {
    Say ''
    Say ('== Βάσεις D1 == ({0})' -f (Get-Date -Format 'HH:mm')) 'Cyan'
    foreach ($db in $dbs) {
        $dir = Join-Path (Join-Path $Target 'd1') $db
        if (Test-Path -LiteralPath $dir) { Remove-Item -LiteralPath $dir -Recurse -Force }
        New-Item -ItemType Directory -Path $dir -Force | Out-Null
        $objs = Select-Rows $db "SELECT type, name, tbl_name, sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY type DESC, name"
        if ($null -eq $objs) { $problems++; Say ('  ΠΡΟΒΛΗΜΑ: δεν διάβασα το {0}' -f $db) 'Red'; continue }
        $schema = New-Object System.Text.StringBuilder
        $virtual = @()
        foreach ($o in $objs) {
            [void]$schema.AppendLine(([string]$o.sql).Trim() + ';')
            if ([string]$o.sql -match '^\s*CREATE\s+VIRTUAL\s+TABLE') { $virtual += [string]$o.name }
        }
        [System.IO.File]::WriteAllText((Join-Path $dir 'schema.sql'), $schema.ToString(), (New-Object System.Text.UTF8Encoding($false)))
        $rowsTotal = 0; $tables = 0
        foreach ($o in $objs) {
            if ([string]$o.type -ne 'table') { continue }
            $t = [string]$o.name
            if ($t -notmatch '^[A-Za-z_][A-Za-z0-9_]*$' -or $t -like 'sqlite_*' -or $t -like '_cf_*') { continue }
            if ($virtual -contains $t) { continue }
            $shadow = $false
            foreach ($v in $virtual) { if ($t.StartsWith($v + '_')) { $shadow = $true } }
            if ($shadow) { continue } # the search index is rebuilt from the table itself
            $range = Select-Rows $db ("SELECT MIN(rowid) AS a, MAX(rowid) AS b, COUNT(*) AS n FROM {0}" -f $t)
            $page = 0
            if ($null -eq $range) {
                # L343: a table WITHOUT ROWID (no rowid to page by): in pages by its primary key. In one go, price_log
                # (8.6 million rows), price_last and the Mega Stores catalogue were too big (backup of 20/12/2026).
                $kt = Backup-KeyTable $db $t $dir
                if (-not $kt.ok) { $problems++; Say ('  ΠΡΟΒΛΗΜΑ: {0}.{1}: {2} ({3} γραμμές σε {4} σελίδες γράφτηκαν)' -f $db, $t, $kt.why, $kt.rows, $kt.pages) 'Red'; continue }
                Say ('  {0}.{1}: {2} γραμμές σε {3} σελίδες (κλειδί)' -f $db, $t, $kt.rows, $kt.pages)
                $rowsTotal += $kt.rows; $tables++
                continue
            }
            $n = [int]$range[0].n
            if ($n -gt 0) {
                $lo = [long]$range[0].a; $hi = [long]$range[0].b
                for ($s = $lo; $s -le $hi; $s += $PageRows) {
                    $page++
                    $e = $s + $PageRows - 1
                    $x = Invoke-Wrangler $WorkDir ('d1 execute {0} --remote --json --command "SELECT rowid AS _rowid, * FROM {1} WHERE rowid BETWEEN {2} AND {3}"' -f $db, $t, $s, $e)
                    $j = Get-JsonText $x.text
                    if ($x.code -ne 0 -or -not $j) { $problems++; Say ('  ΠΡΟΒΛΗΜΑ: {0}.{1} σελίδα {2}' -f $db, $t, $page) 'Red'; continue }
                    [System.IO.File]::WriteAllText((Join-Path $dir ('{0}-{1:D4}.json' -f $t, $page)), $j, (New-Object System.Text.UTF8Encoding($false)))
                }
            }
            $rowsTotal += $n; $tables++
        }
        Say ('  OK  {0}: {1} πίνακες, {2} γραμμές' -f $db, $tables, $rowsTotal)
    }
}

# 7. GitHub zips (after the databases: the code is also on GitHub itself, the databases are not).
if (-not $SkipGitHub) {
    Say ''
    Say ('== GitHub == ({0})' -f (Get-Date -Format 'HH:mm')) 'Cyan'
    foreach ($r in $branches.Keys) {
        $dir = Join-Path (Join-Path $Target 'github') $r
        if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
        $manifest = New-Object System.Collections.Generic.List[string]
        # L343: a branch whose last commit is the same as in the last backup (branches.txt) keeps its zip: only new or
        # changed branches are downloaded again (each zip of gear-world-code is ~30 MB).
        $known = @{}
        $mf = Join-Path $dir 'branches.txt'
        if (Test-Path -LiteralPath $mf) {
            foreach ($ln in [System.IO.File]::ReadAllLines($mf)) { $pp = $ln -split '\s+'; if ($pp.Count -ge 2) { $known[$pp[0]] = $pp[1] } }
        }
        $kept = 0; $got = 0
        foreach ($b in @($branches[$r])) {
            $name = [string]$b.name
            # L343: the media repository keeps videos; only its main branch is zipped (each zip is GBs).
            if ($r -eq 'gearworld-media' -and $name -ne 'main') { continue }
            $sha = [string]$b.commit.sha
            $file = Join-Path $dir (($name -replace '[^A-Za-z0-9._-]', '_') + '.zip')
            if ($sha -and $known.ContainsKey($name) -and $known[$name] -eq $sha -and (Test-Path -LiteralPath $file)) {
                $manifest.Add(('{0}  {1}' -f $name, $sha)); $kept++
                continue
            }
            try {
                Invoke-WebRequest -UseBasicParsing -OutFile $file -Uri ('https://codeload.github.com/{0}/{1}/zip/refs/heads/{2}' -f $Owner, $r, $name)
                $manifest.Add(('{0}  {1}' -f $name, $sha)); $got++
            } catch {
                $problems++; Say ('  ΠΡΟΒΛΗΜΑ: {0} {1}' -f $r, $name) 'Red'
            }
        }
        [System.IO.File]::WriteAllText($mf, (($manifest -join "`r`n") + "`r`n"), (New-Object System.Text.UTF8Encoding($false)))
        Say ('  OK  {0}: {1} κλάδοι ({2} νέα ή αλλαγμένα, {3} ίδια με την προηγούμενη φορά)' -f $r, $manifest.Count, $got, $kept)
    }
}

# 8. How to restore.
$readme = @(
    'GEAR WORLD - ΑΝΤΙΓΡΑΦΟ ΑΣΦΑΛΕΙΑΣ / BACKUP',
    ('Τελευταία ενημέρωση / last run: {0}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm')),
    '',
    'ΤΙ ΕΧΕΙ ΜΕΣΑ',
    '  files\    οι φάκελοι του Gear World από τον φάκελο χρήστη (C:\Users\<όνομα>\) και τα feeds του Awin (Downloads)',
    '  github\   zip κάθε κλάδου του κώδικα (gear-world-code) και των εικόνων (gearworld-media), branches.txt = commit',
    '  d1\       κάθε βάση των sites: schema.sql (πίνακες) και <πίνακας>-0001.json ... (όλες οι γραμμές)',
    '',
    'ΑΝ ΧΑΛΑΣΕΙ Ο ΥΠΟΛΟΓΙΣΤΗΣ',
    '  1. Σε νέο υπολογιστή: εγκατάστησε Node.js (LTS) από https://nodejs.org',
    '  2. Αντέγραψε τα περιεχόμενα του files\ στον φάκελο χρήστη (C:\Users\<όνομα>\), και το files\Downloads\ στα Downloads.',
    '  3. Στο PowerShell: npx wrangler login (σύνδεση στο Cloudflare ξανά, ο κωδικός δεν αντιγράφεται).',
    '  4. Ο κώδικας είναι και στο GitHub (evangelos-gif/gear-world-code). Τα zip εδώ είναι για την περίπτωση που λείπει.',
    '  5. Οι βάσεις: τα sites ζουν στο Cloudflare και δεν χάνονται με τον υπολογιστή. Το d1\ είναι για την περίπτωση',
    '     που χαλάσει μια βάση: πες στο Claude «επαναφορά βάσης από το backup» και δείξε του αυτόν τον φάκελο.',
    '     Για αλλαγές των τελευταίων 7-30 ημερών υπάρχει και το Cloudflare Time Travel.',
    '',
    'ΠΡΟΣΟΧΗ: εδώ υπάρχουν ρυθμίσεις των sites (.dev.vars, wrangler) και emails πελατών. Φύλαξε τον δίσκο στο σπίτι.'
) -join "`r`n"
[System.IO.File]::WriteAllText((Join-Path $Target 'README-RESTORE.txt'), $readme + "`r`n", (New-Object System.Text.UTF8Encoding($true)))
$logDir = Join-Path $Target 'logs'
if (-not (Test-Path -LiteralPath $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }

Say ''
if ($problems -gt 0) {
    Say ('ΤΕΛΟΣ ΜΕ {0} ΠΡΟΒΛΗΜΑΤΑ: τα υπόλοιπα αντιγράφηκαν. Στείλε την αναφορά στο Claude.' -f $problems) 'Yellow'
    [System.IO.File]::WriteAllText((Join-Path $logDir ('GW_BACKUP_{0}.txt' -f $stamp)), ($L -join "`r`n"), (New-Object System.Text.UTF8Encoding($true)))
    Finish 12
}
Say ('ΕΤΟΙΜΟ: όλο το Gear World είναι στο {0}. Οδηγίες επαναφοράς: {1}' -f $Target, (Join-Path $Target 'README-RESTORE.txt')) 'Green'
[System.IO.File]::WriteAllText((Join-Path $logDir ('GW_BACKUP_{0}.txt' -f $stamp)), ($L -join "`r`n"), (New-Object System.Text.UTF8Encoding($true)))
Finish 0
