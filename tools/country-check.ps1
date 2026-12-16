<#
.SYNOPSIS
  READ-ONLY customer check after a live update (lessons L322, chat 1 block «Δευ 14/12 23:25»: «έλεγχος πελάτη πριν από
  κάθε live»): searches as a visitor from each open country, and from the US, on Gear World Hub.

.DESCRIPTION
  For each country it runs a few searches on the Hub's /api/search (gearworld.gr for Greece, gearworldhub.com for the
  others) with ?country=<code>, and looks at every product that comes back: its "delivers_to" must name that country,
  'WORLD', or (for a country of the European Union) 'EU'. Nothing is clicked, no /out/ or /go/ link is opened, nothing
  changes anywhere.
  ΕΝΤΑΞΕΙ only with 0 products that do not deliver to the visitor's country. Otherwise ΠΡΟΒΛΗΜΑ with the country, the
  search and the retailers. There is NO automatic rollback: the report says what to look at and the rollback is a
  decision of the owner.
  -IncludeLatest <pattern>: the end of the newest report of that kind (e.g. 'SITES_UPDATE_ALL_APPLY_*') written since
  -Since (yyyyMMddHHmmss) goes at the top, so one paste gives one report.
  Report: <home>\gear-world-reports\COUNTRY_CHECK_<time>.txt, also on the clipboard.
  Exit: 0 ΕΝΤΑΞΕΙ, 9 ΠΡΟΒΛΗΜΑ (a product that does not deliver), 10 searches that could not be read.
#>
param(
    [string]$Countries = 'GR,GB,US,CY,IE,NL,BE,DE,AT,ES',
    [string]$IncludeLatest = '',
    [string]$Since = '',
    [string]$OutDir = '',
    [int]$TimeoutSec = 60,
    [int]$PauseMs = 1500,
    [string]$ChatName = '4 · Sites & Κώδικας',
    [switch]$NoClipboard
)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
if (-not $OutDir) { $OutDir = Join-Path $HOME 'gear-world-reports' }
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss_fff'

$L = New-Object System.Collections.Generic.List[string]
function Say([string]$text, [string]$color = '') {
    $L.Add($text)
    if ($color) { Write-Host $text -ForegroundColor $color } else { Write-Host $text }
}

function Finish([int]$code) {
    if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
    $file = Join-Path $OutDir ('COUNTRY_CHECK_{0}.txt' -f $stamp)
    $text = $L -join "`r`n"
    [System.IO.File]::WriteAllText($file, $text, (New-Object System.Text.UTF8Encoding($true)))
    if (-not $NoClipboard) { try { Set-Clipboard -Value $text } catch { } }
    Write-Host ''
    Write-Host ('Η αναφορά γράφτηκε: {0}' -f $file)
    if (-not $NoClipboard) { Write-Host ('Αντιγράφηκε στο πρόχειρο. Πήγαινε στη συζήτηση με το Claude «{0}» και πάτα Ctrl+V.' -f $ChatName) }
    exit $code
}

# The searches of each country (chat 1's list: 10 for Greece, 5 for the UK and the US, 3 for every other country).
$Searches = @{
    'GR' = @('βαλίτσα καμπίνας', 'γυναικεία τσάντα', 'κρεβάτι σκύλου', 'ασύρματα ακουστικά', 'γυναικείες μπότες', 'ανδρικά παπούτσια', 'χαλιά', 'μπάλα ποδοσφαίρου', 'αξεσουάρ αυτοκινήτου', 'ξύστρα πάγου')
    'GB' = @('cabin suitcase', 'wireless headphones', 'dog bed', 'tyre inflator', 'womens boots')
    'US' = @('wireless headphones', 'dog bed', 'cabin suitcase', 'running shoes', 'air fryer')
    'CY' = @('βαλίτσα καμπίνας', 'ασύρματα ακουστικά', 'χαλιά')
    'IE' = @('winter tyres', 'running shoes', 'headphones')
    'NL' = @('winterbanden', 'fietstas', 'lamp')
    'BE' = @('schoenen', 'puzzel', 'banden')
    'DE' = @('Winterreifen', 'Puzzle', 'Lampe')
    'AT' = @('Winterreifen', 'Schuhe', 'Tischtennis')
    'ES' = @('neumaticos', 'zapatillas', 'auriculares')
}
$EuCountries = @('AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK')

function Test-Delivers($codes, [string]$cc) {
    $list = @($codes | ForEach-Object { ([string]$_).ToUpperInvariant() })
    if ($list -contains $cc) { return $true }
    if ($list -contains 'WORLD') { return $true }
    if (($list -contains 'EU') -and ($EuCountries -contains $cc)) { return $true }
    return $false
}

function Read-Search([string]$hostName, [string]$query, [string]$cc) {
    $url = 'https://{0}/api/search?q={1}&country={2}' -f $hostName, [uri]::EscapeDataString($query), $cc
    $wc = New-Object System.Net.WebClient
    $wc.Encoding = [System.Text.Encoding]::UTF8
    $wc.Headers.Add('User-Agent', 'GearWorldQA-bot/country-check')
    $wc.Headers.Add('Accept', 'application/json')
    $raw = $wc.DownloadString($url)
    return ($raw | ConvertFrom-Json)
}

Say ('GEAR WORLD - ΕΛΕΓΧΟΣ ΠΕΛΑΤΗ ΑΝΑ ΧΩΡΑ (μόνο ανάγνωση) - {0}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm'))
Say ''

if ($IncludeLatest) {
    $files = @(Get-ChildItem -LiteralPath $OutDir -Filter $IncludeLatest -File -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending)
    if ($Since) {
        try {
            $from = [datetime]::ParseExact($Since, 'yyyyMMddHHmmss', [System.Globalization.CultureInfo]::InvariantCulture)
            $files = @($files | Where-Object { $_.LastWriteTime -ge $from })
        } catch { }
    }
    if ($files.Count -gt 0) {
        $tail = @(Get-Content -LiteralPath $files[0].FullName -Encoding UTF8 | Select-Object -Last 40)
        Say ('===== Το τέλος της αναφοράς {0} =====' -f $files[0].Name)
        foreach ($t in $tail) { Say ('  ' + $t) }
        Say ''
    } else {
        Say ('(δεν βρέθηκε νέα αναφορά {0})' -f $IncludeLatest)
        Say ''
    }
}

Say '===== Έλεγχος πελάτη: μόνο προϊόντα που στέλνουν στη χώρα του επισκέπτη ====='
$bad = 0
$unread = 0
$total = 0
$problems = New-Object System.Collections.Generic.List[string]
foreach ($cc in @($Countries.Split(',') | ForEach-Object { $_.Trim().ToUpperInvariant() } | Where-Object { $_ })) {
    if (-not $Searches.ContainsKey($cc)) { Say ('  {0}: καμία αναζήτηση γι'' αυτή τη χώρα, παραλείπεται' -f $cc); continue }
    $hostName = 'gearworldhub.com'
    if ($cc -eq 'GR') { $hostName = 'gearworld.gr' }
    $ccBad = 0
    $ccTotal = 0
    foreach ($q in $Searches[$cc]) {
        # L324: a pause between searches, and up to 2 more tries 20 seconds apart when the Hub answers 429 (its rate limit,
        # 15 Dec 2026: 4 searches were not read on the first run).
        Start-Sleep -Milliseconds $PauseMs
        $d = $null
        $err = ''
        for ($try = 1; $try -le 3; $try++) {
            try {
                $d = Read-Search $hostName $q $cc
                $err = ''
                break
            } catch {
                $err = $_.Exception.Message
                if ($err -match '429' -and $try -lt 3) { Start-Sleep -Seconds 20; continue }
                break
            }
        }
        if ($null -eq $d) {
            $unread++
            Say ('  {0} «{1}»: δεν διαβάστηκε ({2})' -f $cc, $q, $err) 'Yellow'
            continue
        }
        $rows = @($d.results)
        $wrong = @($rows | Where-Object { -not (Test-Delivers $_.delivers_to $cc) })
        $ccTotal += $rows.Count
        $ccBad += $wrong.Count
        $top = @($rows | Select-Object -First 3 | ForEach-Object { $_.retailer }) -join ', '
        if ($wrong.Count -gt 0) {
            $names = @($wrong | ForEach-Object { $_.retailer } | Sort-Object -Unique) -join ', '
            Say ('  {0} «{1}»: {2} προϊόντα, {3} ΔΕΝ στέλνουν στη χώρα ({4})' -f $cc, $q, $rows.Count, $wrong.Count, $names) 'Red'
            $problems.Add(('{0} «{1}»: {2}' -f $cc, $q, $names))
        } else {
            Say ('  {0} «{1}»: {2} προϊόντα, όλα στέλνουν στη χώρα. Πρώτα: {3}' -f $cc, $q, $rows.Count, $top)
        }
    }
    $total += $ccTotal
    $bad += $ccBad
    if ($ccBad -eq 0) { Say ('  {0}: 🔵 ΕΝΤΑΞΕΙ ({1} προϊόντα)' -f $cc, $ccTotal) 'Cyan' } else { Say ('  {0}: 🔴 ΠΡΟΒΛΗΜΑ ({1} από {2} δεν στέλνουν εκεί)' -f $cc, $ccBad, $ccTotal) 'Red' }
    Say ''
}

if ($bad -gt 0) {
    Say ('Αποτέλεσμα: 🔴 ΠΡΟΒΛΗΜΑ - {0} από {1} προϊόντα δεν στέλνουν στη χώρα του επισκέπτη.' -f $bad, $total) 'Red'
    foreach ($p in $problems) { Say ('  - ' + $p) }
    Say '  Δεν έγινε αυτόματη επαναφορά. Στείλε αυτή την αναφορά στο Claude: αποφασίζεις εσύ αν θα γίνει επαναφορά.'
    Finish 9
}
if ($unread -gt 0) {
    Say ('Αποτέλεσμα: 🟠 ΠΡΟΣΟΧΗ - {0} αναζητήσεις δεν διαβάστηκαν· όσες διαβάστηκαν ({1} προϊόντα) είναι εντάξει.' -f $unread, $total) 'Yellow'
    Finish 10
}
Say ('Αποτέλεσμα: 🔵 ΕΝΤΑΞΕΙ - {0} προϊόντα, όλα στέλνουν στη χώρα του επισκέπτη.' -f $total) 'Cyan'
Finish 0
