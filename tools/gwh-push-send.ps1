<#
.SYNOPSIS
  Sends a notification of Gear World Hub (lessons L373, L387) to the browsers and app phones that said yes.
  Read-only plan unless -Apply with the campaign's own approval phrase (for New Year: ΕΓΚΡΙΝΩ PUSH 01/01/2027).

.DESCRIPTION
  The messages are in tools/gwh-push-campaigns.json of this code version: one per audience, by the subscribers' language
  (en: the UK text, el: the Greek text; other languages get nothing). Browsers get url_web, the app url_app.
  The send key of the Hub (PUSH_ADMIN_TOKEN) is read from <home>\gear-world-tools\gwh-push-admin.dat, encrypted for this
  Windows user by tools/gwh-push-setup.ps1 (on GW-PC). It is never shown, written to a report or sent anywhere but the Hub.

  -Step plan (default)  READ-ONLY. For each audience: the subscribers by kind, language and country (the Hub's dry_run,
                        nothing is sent), and the Hub's own check of the text (title up to 40, text up to 100, a page of
                        ours, no words of L107). An audience with ready=false, or any problem, is never sent.
  -Step send -Apply     SENDS. Only between the campaign's from_utc and until_utc; with -Wait it waits for from_utc (up to
                        36 hours, the window stays open). The phrase is asked once, then page after page (40 at a time).
                        Addresses the push service says are gone (404/410, DeviceNotRegistered) are removed by the Hub.
                        A notification that has gone out cannot be called back.
  Report: <home>\gear-world-reports\GWH_PUSH_SEND_<PLAN|SEND>_<time>.txt (also copied to the clipboard)
#>
param(
    [ValidateSet('plan', 'send')]
    [string]$Step = 'plan',
    [string]$Campaign = 'newyear-2027',
    [switch]$Apply,
    [string]$Approve = '',
    [switch]$Wait,
    [string]$Base = 'https://gearworldhub.com',
    [string]$TokenFile = '',
    [string]$CampaignFile = '',
    [string]$OutDir = '',
    [string]$NowUtc = '',
    [switch]$NoClipboard
)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
if (-not $OutDir) { $OutDir = Join-Path $HOME 'gear-world-reports' }
if (-not $TokenFile) { $TokenFile = Join-Path (Join-Path $HOME 'gear-world-tools') 'gwh-push-admin.dat' }
if (-not $CampaignFile) { $CampaignFile = Join-Path $PSScriptRoot 'gwh-push-campaigns.json' }
$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'
# Colours without red and green (lessons L35): cyan = OK, yellow = attention, magenta = problem. Their names start
# with Col: PowerShell names ignore case, so $Ok would be the same variable as $ok further down.
$ColOk = 'Cyan'
$ColWarn = 'Yellow'
$ColBad = 'Magenta'
$TitleMax = 40
$BodyMax = 100

$L = New-Object System.Collections.Generic.List[string]
function Say([string]$text, [string]$color = '') {
    $L.Add($text)
    if ($color) { Write-Host $text -ForegroundColor $color } else { Write-Host $text }
}

function Finish([int]$code) {
    if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }
    $file = Join-Path $OutDir ('GWH_PUSH_SEND_{0}_{1}.txt' -f $Step.ToUpper(), $stamp)
    $n = 2
    while (Test-Path -LiteralPath $file) { $file = Join-Path $OutDir ('GWH_PUSH_SEND_{0}_{1}_{2}.txt' -f $Step.ToUpper(), $stamp, $n); $n++ }
    $text = $L -join "`r`n"
    [System.IO.File]::WriteAllText($file, $text, (New-Object System.Text.UTF8Encoding($true)))
    if (-not $NoClipboard) { try { Set-Clipboard -Value $text } catch { } }
    Write-Host ''
    Write-Host ('Η αναφορά γράφτηκε: {0}' -f $file)
    if (-not $NoClipboard) { Write-Host 'Αντιγράφηκε στο πρόχειρο. Πήγαινε στη συζήτηση με το Claude «4 · Sites & Κώδικας» και πάτα Ctrl+V.' }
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
    $given = @()
    if ($Approve) { $given = @($Approve -split ';') }
    else {
        Write-Host ''
        Write-Host ('Για να φύγουν οι ειδοποιήσεις, γράψε ακριβώς: {0}' -f $phrase) -ForegroundColor $ColWarn
        Write-Host '(ή πάτα Enter για να σταματήσω χωρίς να φύγει τίποτα)'
        $given = @(Read-Host 'Έγκριση')
    }
    foreach ($g in $given) { if ((Normalize-Phrase $g) -eq (Normalize-Phrase $phrase)) { return $true } }
    return $false
}

# The number of characters as people count them (an emoji is one), like the Hub's [...text].length.
function Count-Chars([string]$s) {
    $n = 0
    for ($i = 0; $i -lt $s.Length; $i++) {
        if ([char]::IsHighSurrogate($s[$i]) -and ($i + 1) -lt $s.Length -and [char]::IsLowSurrogate($s[$i + 1])) { $i++ }
        $n++
    }
    return $n
}

# POST JSON to the Hub's send route: @{ status; json }. status 0 = no answer. The key goes only in the header.
function Post-Send($obj, [string]$token) {
    $bytes = [System.Text.Encoding]::UTF8.GetBytes(($obj | ConvertTo-Json -Depth 6 -Compress))
    try {
        $req = [System.Net.HttpWebRequest]::Create($Base.TrimEnd('/') + '/api/push/send')
        $req.Method = 'POST'
        $req.ContentType = 'application/json'
        $req.UserAgent = 'GearWorld-push-tool/1.0 (owner)'
        $req.Headers.Add('Authorization', 'Bearer ' + $token)
        $req.Timeout = 60000
        $req.ReadWriteTimeout = 60000
        $req.ContentLength = $bytes.Length
        $s = $req.GetRequestStream()
        $s.Write($bytes, 0, $bytes.Length)
        $s.Close()
        $resp = $req.GetResponse()
    } catch [System.Net.WebException] {
        $resp = $_.Exception.Response
        if (-not $resp) { return @{ status = 0; json = $null } }
    } catch {
        return @{ status = 0; json = $null }
    }
    try {
        $sr = New-Object System.IO.StreamReader($resp.GetResponseStream(), [System.Text.Encoding]::UTF8)
        $text = $sr.ReadToEnd()
        $json = $null
        try { $json = $text | ConvertFrom-Json } catch { }
        return @{ status = [int]$resp.StatusCode; json = $json }
    } catch {
        return @{ status = 0; json = $null }
    } finally {
        try { $resp.Close() } catch { }
    }
}

Say ('GEAR WORLD HUB - ΕΙΔΟΠΟΙΗΣΕΙΣ - step: {0}{1} - {2}' -f $Step, $(if ($Apply) { ' - APPLY' } else { '' }), (Get-Date -Format 'yyyy-MM-dd HH:mm'))
Say ('Code version: {0}' -f (Split-Path -Leaf (Split-Path -Parent $PSScriptRoot)))

# 1. The campaign.
if (-not (Test-Path -LiteralPath $CampaignFile)) { Say ('Λείπει το {0}. Στείλε αυτή την αναφορά στο Claude.' -f $CampaignFile) $ColBad; Finish 3 }
$all = [System.IO.File]::ReadAllText($CampaignFile, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
$c = $all.campaigns.$Campaign
if (-not $c) { Say ('Δεν υπάρχει η καμπάνια «{0}» στο {1}. Στείλε αυτή την αναφορά στο Claude.' -f $Campaign, (Split-Path -Leaf $CampaignFile)) $ColBad; Finish 3 }
$from = [DateTime]::Parse([string]$c.from_utc, [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]'AdjustToUniversal,AssumeUniversal')
$until = [DateTime]::Parse([string]$c.until_utc, [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]'AdjustToUniversal,AssumeUniversal')
Say ('Καμπάνια: {0} · αποστολή {1} · φράση {2}' -f $Campaign, [string]$c.when, [string]$c.phrase)

# 2. The send key, never shown.
if (-not (Test-Path -LiteralPath $TokenFile)) {
    Say ('Δεν βρίσκω το κλειδί αποστολής σε αυτόν τον υπολογιστή ({0}). Το έγραψε το εργαλείο ρύθμισης στο GW-PC στις 26/12: τρέξε την εντολή στο GW-PC. Τίποτα δεν στάλθηκε.' -f $TokenFile) $ColBad
    Finish 4
}
try {
    $sec = ConvertTo-SecureString ([System.IO.File]::ReadAllText($TokenFile, [System.Text.Encoding]::ASCII).Trim())
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
    try { $token = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
} catch {
    Say 'Το κλειδί αποστολής δεν ανοίγει με αυτόν τον χρήστη των Windows (κρυπτογραφήθηκε για άλλον χρήστη ή άλλον υπολογιστή). Τρέξε την εντολή στο GW-PC. Τίποτα δεν στάλθηκε.' $ColBad
    Finish 4
}
Say 'Κλειδί αποστολής: ΕΝΤΑΞΕΙ (δεν φαίνεται πουθενά)' $ColOk

# 3. Who is subscribed, by kind, language and country (dry_run: nothing is sent).
$probe = @{ dry_run = $true; title = 'Gear World'; body = 'Plan only, nothing is sent.'; url = 'https://gearworldhub.com/'; topic = 'news' }
$groups = @()
$topicsSeen = @{}
foreach ($a in @($c.audiences)) { $topicsSeen[[string]$a.topic] = $true }
$byTopic = @{}
foreach ($t in $topicsSeen.Keys) {
    $probe.topic = $t
    $r = Post-Send $probe $token
    if ($r.status -eq 403) { Say 'Το Hub δεν δέχτηκε το κλειδί αποστολής (403). Τίποτα δεν στάλθηκε. Στείλε αυτή την αναφορά στο Claude.' $ColBad; Finish 5 }
    if ($r.status -ne 200 -or -not $r.json -or -not $r.json.ok) { Say ('Το Hub δεν απάντησε σωστά στο σχέδιο (απάντηση {0}). Τίποτα δεν στάλθηκε. Στείλε αυτή την αναφορά στο Claude.' -f $r.status) $ColBad; Finish 6 }
    $byTopic[$t] = @($r.json.groups)
}

# 4. Each audience: its languages, its numbers and the Hub's check of its text.
$plan = @()
$problems = 0
foreach ($a in @($c.audiences)) {
    $prefix = ([string]$a.prefix).ToLowerInvariant()
    $rows = @($byTopic[[string]$a.topic] | Where-Object { ([string]$_.lang).ToLowerInvariant() -eq $prefix -or ([string]$_.lang).ToLowerInvariant().StartsWith($prefix + '-') })
    $langs = @($rows | ForEach-Object { [string]$_.lang } | Select-Object -Unique)
    # The Hub sends to every language when the list it gets is empty or holds no valid language: never let that happen.
    $badLang = @($langs | Where-Object { $_ -cnotmatch '^[a-z]{2}(-[A-Z]{2})?$' })
    $web = 0; $app = 0
    foreach ($g in $rows) { if ([string]$g.kind -eq 'expo') { $app += [int]$g.n } else { $web += [int]$g.n } }
    $tl = Count-Chars ([string]$a.title)
    $bl = Count-Chars ([string]$a.body)
    Say ''
    Say ('{0} (γλώσσα {1}, θέμα {2}): {3} browsers, {4} κινητά με την εφαρμογή' -f $a.name, $prefix, $a.topic, $web, $app)
    if ($rows.Count -gt 0) { Say ('  ανά χώρα: {0}' -f ((@($rows | ForEach-Object { '{0} {1} {2}: {3}' -f $_.kind, $_.lang, $(if ($_.country) { $_.country } else { '-' }), $_.n }) -join ' · '))) }
    Say ('  τίτλος ({0}/{1}): {2}' -f $tl, $TitleMax, $a.title)
    Say ('  κείμενο ({0}/{1}): {2}' -f $bl, $BodyMax, $a.body)
    Say ('  link browser: {0}' -f $a.url_web)
    Say ('  link εφαρμογής: {0}' -f $a.url_app)
    $ok = $true
    foreach ($u in @([string]$a.url_web, [string]$a.url_app)) {
        $m = @{ dry_run = $true; title = [string]$a.title; body = [string]$a.body; url = $u; topic = [string]$a.topic }
        $chk = Post-Send $m $token
        if ($chk.status -ne 200 -or -not $chk.json -or -not $chk.json.ok) {
            $ok = $false
            $why = ''
            if ($chk.json -and $chk.json.problems) { $why = ((@($chk.json.problems)) -join '; ') }
            Say ('  Έλεγχος του Hub: ΠΡΟΒΛΗΜΑ - {0} (απάντηση {1})' -f $why, $chk.status) $ColBad
            break
        }
    }
    if ($badLang.Count -gt 0) { $ok = $false; Say ('  Γλώσσες: ΠΡΟΒΛΗΜΑ - {0}' -f ($badLang -join ', ')) $ColBad }
    if ($ok) { Say '  Έλεγχος του Hub: ΕΝΤΑΞΕΙ (μήκη, σελίδα μας, λέξεις L107)' $ColOk }
    if (-not $a.ready) { Say ('  ΠΡΟΣΟΧΗ: δεν είναι έτοιμο για αποστολή ({0}). Δεν φεύγει.' -f $a.source) $ColWarn }
    elseif (-not $ok) { $problems++ }
    $plan += @{ a = $a; langs = $langs; web = $web; app = $app; ok = ($ok -and [bool]$a.ready) }
}

$now = [DateTime]::UtcNow
if ($NowUtc) { $now = [DateTime]::Parse($NowUtc, [Globalization.CultureInfo]::InvariantCulture, [Globalization.DateTimeStyles]'AdjustToUniversal,AssumeUniversal') }
$sendable = @($plan | Where-Object { $_.ok -and ($_.web + $_.app) -gt 0 })
Say ''
Say ('Θα φύγουν: {0}' -f $(if ($sendable.Count) { (@($sendable | ForEach-Object { '{0} ({1} browsers, {2} κινητά)' -f $_.a.name, $_.web, $_.app }) -join ', ') } else { 'κανένα' }))

if ($Step -eq 'plan' -or -not $Apply) {
    if ($problems -gt 0) { Say 'ΣΧΕΔΙΟ ΜΕ ΠΡΟΒΛΗΜΑ: δες τις γραμμές ΠΡΟΒΛΗΜΑ. Τίποτα δεν στάλθηκε.' $ColBad; Finish 2 }
    Say ('ΣΧΕΔΙΟ ΕΤΟΙΜΟ: τίποτα δεν στάλθηκε. Η αποστολή γίνεται {0}, με -Step send -Apply και τη φράση {1}.' -f [string]$c.when, [string]$c.phrase) $ColOk
    Finish 0
}

# 5. Sending.
if ($problems -gt 0) { Say 'ΔΕΝ ΣΤΕΛΝΩ: κάποιο κείμενο έχει ΠΡΟΒΛΗΜΑ. Τίποτα δεν στάλθηκε.' $ColBad; Finish 2 }
if ($sendable.Count -eq 0) { Say 'Δεν υπάρχει τίποτα έτοιμο για αποστολή. Τίποτα δεν στάλθηκε.' $ColWarn; Finish 0 }
if ($now -gt $until) { Say ('ΔΕΝ ΣΤΕΛΝΩ: η ώρα της αποστολής πέρασε ({0}). Τίποτα δεν στάλθηκε.' -f [string]$c.when) $ColBad; Finish 8 }
if ($now -lt $from) {
    if (-not $Wait) { Say ('ΔΕΝ ΣΤΕΛΝΩ ΑΚΟΜΑ: η αποστολή είναι {0}. Τίποτα δεν στάλθηκε.' -f [string]$c.when) $ColWarn; Finish 7 }
    if (($from - $now).TotalHours -gt 36) { Say 'ΔΕΝ ΠΕΡΙΜΕΝΩ: η αποστολή είναι σε πάνω από 36 ώρες. Τίποτα δεν στάλθηκε.' $ColWarn; Finish 7 }
}
if (-not (Confirm-Approval ([string]$c.phrase))) { Say 'Δεν δόθηκε η φράση. Τίποτα δεν στάλθηκε.' $ColWarn; Finish 1 }
Say 'Έγκριση: ΕΝΤΑΞΕΙ.' $ColOk
if (-not $NowUtc) {
    while ([DateTime]::UtcNow -lt $from) {
        $left = $from - [DateTime]::UtcNow
        Write-Host ('Περιμένω την ώρα της αποστολής ({0}): απομένουν {1:hh\:mm\:ss}. Μην κλείσεις αυτό το παράθυρο.' -f [string]$c.when, $left)
        Start-Sleep -Seconds ([Math]::Min(300, [Math]::Max(1, [int]$left.TotalSeconds)))
    }
}
$total = @{ sent = 0; removed = 0; failed = 0 }
foreach ($p in $sendable) {
    foreach ($kind in @('web', 'expo')) {
        if (($kind -eq 'web' -and $p.web -eq 0) -or ($kind -eq 'expo' -and $p.app -eq 0)) { continue }
        $url = [string]$p.a.url_web
        if ($kind -eq 'expo') { $url = [string]$p.a.url_app }
        $after = 0
        $pages = 0
        do {
            $m = @{ id = $Campaign; title = [string]$p.a.title; body = [string]$p.a.body; url = $url; topic = [string]$p.a.topic; langs = @($p.langs); kinds = @($kind); after_id = $after }
            # Windows PowerShell can turn a one-item list into a plain value: the languages and the kind must go as lists.
            $mj = $m | ConvertTo-Json -Depth 6 -Compress
            if ($mj -notmatch '"langs":\["[a-z]{2}' -or $mj -notmatch '"kinds":\["(web|expo)"\]') {
                Say ('{0} {1}: ΠΡΟΒΛΗΜΑ - οι γλώσσες ή το είδος δεν είναι λίστα. Τίποτα άλλο δεν στάλθηκε. Στείλε αυτή την αναφορά στο Claude.' -f $p.a.name, $kind) $ColBad
                Finish 9
            }
            $r = Post-Send $m $token
            if ($r.status -ne 200 -or -not $r.json -or -not $r.json.ok) {
                Say ('{0} {1}: ΠΡΟΒΛΗΜΑ στη σελίδα {2} (απάντηση {3}). Σταματώ εδώ· όσα έφυγαν δεν γυρίζουν πίσω. Στείλε αυτή την αναφορά στο Claude.' -f $p.a.name, $kind, ($pages + 1), $r.status) $ColBad
                Say ('Σύνολο ως εδώ: έφυγαν {0}, σβήστηκαν {1} παλιές διευθύνσεις, απέτυχαν {2}.' -f $total.sent, $total.removed, $total.failed)
                Finish 9
            }
            $total.sent += [int]$r.json.sent
            $total.removed += [int]$r.json.removed
            $total.failed += [int]$r.json.failed
            $pages++
            $next = $r.json.next_after_id
            # The Hub's next page starts after the last id it sent: an id that does not move on would send the same page again.
            if ($next -and ([long]$next -le [long]$after -or $pages -ge 5000)) {
                Say ('{0} {1}: ΠΡΟΒΛΗΜΑ - η επόμενη σελίδα δεν προχωρά (μετά το {2}). Σταματώ εδώ· όσα έφυγαν δεν γυρίζουν πίσω. Στείλε αυτή την αναφορά στο Claude.' -f $p.a.name, $kind, $next) $ColBad
                Say ('Σύνολο ως εδώ: έφυγαν {0}, σβήστηκαν {1} παλιές διευθύνσεις, απέτυχαν {2}.' -f $total.sent, $total.removed, $total.failed)
                Finish 9
            }
            $after = $next
        } while ($after)
        Say ('{0} {1}: ΕΝΤΑΞΕΙ ({2} σελίδες)' -f $p.a.name, $(if ($kind -eq 'expo') { 'εφαρμογή' } else { 'browsers' }), $pages) $ColOk
    }
}
Say ('ΕΤΟΙΜΟ: έφυγαν {0}, σβήστηκαν {1} παλιές διευθύνσεις, απέτυχαν {2}.' -f $total.sent, $total.removed, $total.failed) $ColOk
Finish 0
