# Gear World code - test runner.
# Runs on Windows PowerShell 5.1 (GitHub Actions, windows-latest) and on PowerShell 7.
# Exit code 0 = all checks passed.

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$failures = New-Object System.Collections.ArrayList
$passes = 0
$isWin = [System.Environment]::OSVersion.Platform -eq [System.PlatformID]::Win32NT

function Check([bool]$Cond, [string]$Name) {
    if ($Cond) { $script:passes++; Write-Host ('  PASS  ' + $Name) -ForegroundColor Green }
    else { [void]$script:failures.Add($Name); Write-Host ('  FAIL  ' + $Name) -ForegroundColor Red }
}

function Write-Utf8([string]$Path, [string]$Text) {
    $dir = Split-Path -Parent $Path
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    [System.IO.File]::WriteAllText($Path, $Text, (New-Object System.Text.UTF8Encoding($false)))
}

function Get-TreeHash([string]$Dir) {
    $sb = New-Object System.Text.StringBuilder
    foreach ($f in (Get-ChildItem -LiteralPath $Dir -Recurse -File -Force | Sort-Object FullName)) {
        [void]$sb.Append($f.FullName + '=' + (Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash + ';')
    }
    return $sb.ToString()
}

Write-Host ('PowerShell ' + $PSVersionTable.PSVersion + ' on ' + [System.Environment]::OSVersion.VersionString)
# L156: the live-version guard asks the live sites and GitHub. Here the tests answer for them (no network): every test
# that is not about the guard sees a live version that the new one contains.
$env:GW_GUARD_TEST_COMMIT = ('ab' * 20)
$env:GW_GUARD_TEST_LIVE = '*=none'
$env:GW_GUARD_TEST_COMPARE = 'ahead'
# L245: the free-space rule is 30 GB; the CI disk may have less, so every test that is not about the rule sets it to 0.
$env:GW_GUARD_TEST_MIN_FREE_GB = '0'
# L250: no sound and no Windows notification from gw-run during the tests (one test below reads the notice from a file).
$env:GW_NO_NOTIFY = '1'
if ($env:CI -eq 'true' -and $isWin) {
    Check ($PSVersionTable.PSVersion.Major -eq 5) 'CI runs on Windows PowerShell 5.1'
}

# 1. Every .ps1 parses without errors, and any .ps1 with non-ASCII text starts with a UTF-8 BOM
Write-Host 'Syntax and encoding'
$byteReturnPattern = '\breturn\s+\(?\s*(\$[A-Za-z_][A-Za-z0-9_.]*\.ToArray\(\)|\[System\.IO\.File\]::ReadAllBytes\(|\$[A-Za-z_][A-Za-z0-9_.]*\.GetBytes\()'
$psFiles = @(Get-ChildItem -LiteralPath $repo -Recurse -File -Filter '*.ps1' | Where-Object { $_.FullName -notmatch '[\\/](\.git|node_modules|\.wrangler)[\\/]' })
foreach ($f in $psFiles) {
    $tokens = $null; $errors = $null
    [void][System.Management.Automation.Language.Parser]::ParseFile($f.FullName, [ref]$tokens, [ref]$errors)
    Check ($errors.Count -eq 0) ('parses: ' + $f.Name)
    $bytes = [System.IO.File]::ReadAllBytes($f.FullName)
    $hasBom = $bytes.Length -ge 3 -and $bytes[0] -eq 0xEF -and $bytes[1] -eq 0xBB -and $bytes[2] -eq 0xBF
    $nonAscii = $false
    foreach ($b in $bytes) { if ($b -gt 127) { $nonAscii = $true; break } }
    Check ((-not $nonAscii) -or $hasBom) ('UTF-8 BOM when non-ASCII: ' + $f.Name)
    # A function that returns bytes needs "return , $x": without the comma PowerShell unrolls the array (lessons L73).
    $byteReturn = [regex]::Matches([System.IO.File]::ReadAllText($f.FullName), $byteReturnPattern)
    Check ($byteReturn.Count -eq 0) ('returns byte arrays with the comma (L73): ' + $f.Name)
}
# (the samples are split in two, so this file does not match its own check)
$byteReturnSample = @(('function A { return $ms.' + 'ToArray() }'), ('function B { return [System.IO.File]::' + 'ReadAllBytes($p) }'), ('function C { return $enc.' + 'GetBytes($s) }'), ('function D { return , $ms.' + 'ToArray() }'), 'function E { return ([BitConverter]::ToString($sha.ComputeHash($b))) }')
Check ((@($byteReturnSample | Where-Object { $_ -match $byteReturnPattern }).Count -eq 3) -and -not ($byteReturnSample[3] -match $byteReturnPattern)) 'the L73 check finds a byte array returned without the comma'
# L58: a tool that reads database rows through wrangler (--json) reads its output as UTF-8, not with the console code page.
foreach ($f in @($psFiles | Where-Object { $_.Name -like 'legacy-*.ps1' -and $_.DirectoryName -match '[\\/]tools$' })) {
    $t = [System.IO.File]::ReadAllText($f.FullName)
    if ($t.Contains('--json') -and $t.Contains('& $cmdFile')) {
        Check ($t.Contains('[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)')) ('reads wrangler output as UTF-8 (L58): ' + $f.Name)
    }
}

# 2. No secrets or Cloudflare IDs committed
Write-Host 'Secret scan'
$patterns = @(
    ('gh' + 'p_[A-Za-z0-9]{30,}'),
    ('github' + '_pat_[A-Za-z0-9_]{20,}'),
    ('AK' + 'IA[0-9A-Z]{16}'),
    ('sk' + '_live_[A-Za-z0-9]{10,}'),
    ('-----BEGIN [A-Z ]*PRIVATE' + ' KEY-----'),
    '\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b'
)
# Files git would commit (tracked + new, not ignored). Ignored local files such as node_modules are skipped.
$listed = @(& git -C $repo ls-files --cached --others --exclude-standard 2>$null)
if ($LASTEXITCODE -ne 0 -or $listed.Count -eq 0) { throw 'git ls-files failed' }
$textFiles = @($listed | ForEach-Object { Get-Item -LiteralPath (Join-Path $repo $_) -ErrorAction SilentlyContinue } | Where-Object { $_ -and $_.Length -lt 2MB })
$hits = @()
foreach ($f in $textFiles) {
    $t = [System.IO.File]::ReadAllText($f.FullName)
    foreach ($p in $patterns) { if ($t -match $p) { $hits += ($f.Name + ' matches ' + $p) } }
}
foreach ($h in $hits) { Write-Host ('    ' + $h) -ForegroundColor Yellow }
Check ($hits.Count -eq 0) 'no secrets, tokens or Cloudflare IDs in the repo'

# 3. gw-site-snapshot.ps1 on a fake site folder
Write-Host 'gw-site-snapshot.ps1'
$exe = (Get-Process -Id $PID).Path
$snap = Join-Path $repo 'tools/gw-site-snapshot.ps1'
$work = Join-Path ([System.IO.Path]::GetTempPath()) ('gw-test-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
$root = Join-Path $work 'home'
$site = Join-Path $root 'garden-gear-world'
$out = Join-Path $work 'out'
$fakeSecret = ('Ab9' * 8)
$fakeDbId = [guid]::NewGuid().ToString()
$fakeAccount = [guid]::NewGuid().ToString('N')
Write-Utf8 (Join-Path $site 'worker.js') ("// test worker`nconst API_TOKEN = `"$fakeSecret`";`nexport default { fetch() { return new Response('ok') } };`n")
Write-Utf8 (Join-Path $site 'wrangler.jsonc') ("{`n  // comment`n  `"name`": `"garden-gear-world`",`n  `"account_id`": `"$fakeAccount`",`n  `"d1_databases`": [{ `"binding`": `"DB`", `"database_name`": `"garden-gear-world`", `"database_id`": `"$fakeDbId`" }]`n}`n")
Write-Utf8 (Join-Path $site 'package.json') '{ "name": "ggw", "private": true }'
Write-Utf8 (Join-Path $site '.dev.vars') 'TURNSTILE_SECRET=TOPSECRETVALUE123'
Write-Utf8 (Join-Path $site 'public/robots.txt') "User-agent: *`nAllow: /`n"
Write-Utf8 (Join-Path $site 'public/_headers') "/*`n  X-Content-Type-Options: nosniff`n"
Write-Utf8 (Join-Path $site 'public/big.json') ('{"x":"' + ('y' * 20000) + '"}')
Write-Utf8 (Join-Path $site 'public/index.html') '<!doctype html><title>t</title>'
$before = Get-TreeHash $site

& $exe -NoProfile -ExecutionPolicy Bypass -File $snap -Site GGW -Root $root -OutDir $out -SkipD1 -NoClipboard
Check ($LASTEXITCODE -eq 0) 'exit code 0'
$reports = @(Get-ChildItem -LiteralPath $out -Filter 'GW_SNAPSHOT_GGW_*.txt' -ErrorAction SilentlyContinue)
Check ($reports.Count -eq 1) 'one report written'
if ($reports.Count -ge 1) {
    $r = [System.IO.File]::ReadAllText($reports[0].FullName)
    Check ($r.Contains('--- FILE: worker.js')) 'report has worker.js'
    Check ($r.Contains('--- FILE: wrangler.jsonc')) 'report has wrangler.jsonc'
    Check (-not $r.Contains($fakeSecret)) 'hard-coded secret is masked'
    Check ($r.Contains('masked 1 suspicious line')) 'secret is reported once'
    Check (-not $r.Contains($fakeDbId)) 'database_id is masked'
    Check (-not $r.Contains($fakeAccount)) 'account_id is masked'
    Check (-not $r.Contains('TOPSECRETVALUE123')) '.dev.vars is never read'
    Check ($r.Contains('.dev.vars: present')) '.dev.vars presence is reported'
    Check ($r.Contains('--- FILE: public/robots.txt')) 'small public text file included'
    Check ($r.Contains('--- FILE: public/_headers')) 'file without extension included'
    Check (-not $r.Contains('--- FILE: public/big.json')) 'big public file not included'
    Check ($r.Contains('skipped (-SkipD1)')) 'D1 skipped when asked'
}
Check ((Get-TreeHash $site) -eq $before) 'site folder unchanged (read-only)'

# 3b. Folder found by wrangler name when the folder has another name
$root2 = Join-Path $work 'home2'
New-Item -ItemType Directory -Path $root2 -Force | Out-Null
Copy-Item -LiteralPath $site -Destination (Join-Path $root2 'ggw-renamed') -Recurse
& $exe -NoProfile -ExecutionPolicy Bypass -File $snap -Site GGW -Root $root2 -OutDir (Join-Path $work 'out2') -SkipD1 -NoClipboard
Check ($LASTEXITCODE -eq 0) 'finds the site folder by wrangler name'

# 3c. Missing site gives exit code 2
& $exe -NoProfile -ExecutionPolicy Bypass -File $snap -Site MGW -Root $root -OutDir (Join-Path $work 'out3') -SkipD1 -NoClipboard
Check ($LASTEXITCODE -eq 2) 'missing site gives exit code 2'

# 3c2. Router folder (gear-world-import): code files only, no worker.js needed, backups and packages skipped
$router = Join-Path $root 'gear-world-import'
Write-Utf8 (Join-Path $router 'router.mjs') ("// router`nconst TOKEN_SECRET = `"$fakeSecret`";`nexport const sites = ['cgw'];`n")
Write-Utf8 (Join-Path $router 'scripts/split-feeds.ps1') "Write-Host 'split'`n"
Write-Utf8 (Join-Path $router 'router-before-v2.mjs') "// old copy`n"
Write-Utf8 (Join-Path $router 'node_modules/x/index.js') "// package`n"
Write-Utf8 (Join-Path $router 'backups/old.js') "// backup`n"
Write-Utf8 (Join-Path $router 'data.csv') "a,b`n"
$routerBefore = Get-TreeHash $router
& $exe -NoProfile -ExecutionPolicy Bypass -File $snap -Site ROUTER -Root $root -OutDir (Join-Path $work 'out-router') -SkipD1 -NoClipboard
Check ($LASTEXITCODE -eq 0) 'router snapshot exit code 0'
$repR = @(Get-ChildItem -LiteralPath (Join-Path $work 'out-router') -Filter 'GW_SNAPSHOT_ROUTER_*.txt' -ErrorAction SilentlyContinue)
if ($repR.Count -ge 1) {
    $rr = [System.IO.File]::ReadAllText($repR[0].FullName)
    Check ($rr.Contains('--- FILE: router.mjs')) 'router code file included'
    Check ($rr.Contains('--- FILE: scripts/split-feeds.ps1')) 'router script in a subfolder included'
    Check (-not $rr.Contains('--- FILE: router-before-v2.mjs')) 'router backup copy not read'
    Check (-not $rr.Contains('--- FILE: node_modules')) 'router packages not read'
    Check (-not $rr.Contains('backups/old.js')) 'router backups folder skipped'
    Check (-not $rr.Contains('--- FILE: data.csv')) 'router data files not read'
    Check (-not $rr.Contains($fakeSecret)) 'router secret masked'
} else { Check $false 'router report written' }
Check ((Get-TreeHash $router) -eq $routerBefore) 'router folder unchanged (read-only)'

# 3d. D1 read path with a fake npx (Windows only, because it runs a .cmd file)
if ($isWin) {
    $bin = Join-Path $work 'bin'
    $fake = @(
        '@echo off',
        'echo %* | findstr /C:"COUNT(" >nul',
        'if %errorlevel%==0 goto counts',
        'echo [',
        'echo {"results":[{"type":"table","name":"products","sql":"CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT)"},{"type":"table","name":"products_fts","sql":"CREATE VIRTUAL TABLE products_fts USING fts5(name)"},{"type":"table","name":"products_fts_data","sql":"CREATE TABLE ''products_fts_data''(id INTEGER PRIMARY KEY, block BLOB)"}],"success":true}',
        'echo ]',
        'exit /b 0',
        ':counts',
        'echo %* | findstr /C:"products_fts" >nul',
        'if %errorlevel%==0 goto bad',
        'echo [{"results":[{"products":42}],"success":true}]',
        'exit /b 0',
        ':bad',
        'echo shadow table queried 1>&2',
        'exit /b 1'
    ) -join "`r`n"
    Write-Utf8 (Join-Path $bin 'npx.cmd') $fake
    $oldPath = $env:PATH
    $env:PATH = $bin + ';' + $oldPath
    try {
        & $exe -NoProfile -ExecutionPolicy Bypass -File $snap -Site GGW -Root $root -OutDir (Join-Path $work 'out4') -NoClipboard
        Check ($LASTEXITCODE -eq 0) 'D1 run exit code 0'
    } finally { $env:PATH = $oldPath }
    $rep4 = @(Get-ChildItem -LiteralPath (Join-Path $work 'out4') -Filter '*.txt' -ErrorAction SilentlyContinue)
    if ($rep4.Count -ge 1) {
        $r4 = [System.IO.File]::ReadAllText($rep4[0].FullName)
        Check ($r4.Contains('-- [table] products')) 'D1 schema parsed'
        Check ($r4 -match 'products\s+42') 'D1 row count parsed (FTS shadow tables skipped)'
        Check ($r4.Contains('gw-site-snapshot v3')) 'report shows tool version'
        Check ($r4.Contains('--- CLOUDFLARE ACCOUNTS AND D1 DATABASES')) 'report lists Cloudflare accounts and D1 databases'
    } else { Check $false 'D1 report written' }
}

# 4. tgw-import-plan.ps1 (needs Node.js) and gw-run.ps1
Write-Host 'tgw-import-plan.ps1 and gw-run.ps1'
if (Get-Command node -ErrorAction SilentlyContinue) {
    $arch = Join-Path $work 'awin'
    New-Item -ItemType Directory -Path $arch -Force | Out-Null
    $csv = "aw_deep_link,product_name,aw_product_id,merchant_product_id,merchant_image_url,merchant_category,search_price,currency,brand_name,in_stock,ean`n" +
        "https://www.awin1.com/pclick.php?p=1&a=1&m=123932,Sony WH-1000XM5 Wireless Headphones,1,JB-1,https://img.example/1.jpg,Audio,279.00,GBP,Sony,1,4006381333931`n" +
        "https://www.awin1.com/pclick.php?p=2&a=1&m=123932,Makita Trim Router 240V,2,JB-2,https://img.example/2.jpg,Tools,120,GBP,Makita,1,`n"
    $gzPath = Join-Path $arch 'AWIN_123932_114093.csv.gz'
    $fs = [System.IO.File]::Create($gzPath)
    $gz = New-Object System.IO.Compression.GZipStream($fs, [System.IO.Compression.CompressionMode]::Compress)
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($csv)
    $gz.Write($bytes, 0, $bytes.Length); $gz.Close(); $fs.Close()
    $archHash = (Get-FileHash -LiteralPath $gzPath -Algorithm SHA256).Hash
    $planTool = Join-Path (Join-Path $repo 'tools') 'tgw-import-plan.ps1'
    $runTool = Join-Path (Join-Path $repo 'tools') 'gw-run.ps1'

    $planOut = Join-Path $work 'plan'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $planTool -Archive $arch -OutDir $planOut -NoClipboard
    Check ($LASTEXITCODE -eq 0) 'import plan: exit code 0'
    $plans = @(Get-ChildItem -LiteralPath $planOut -Directory -Filter 'TGW_IMPORT_PLAN_*' -ErrorAction SilentlyContinue)
    Check ($plans.Count -eq 1) 'import plan: report folder written'
    if ($plans.Count -ge 1) {
        $rep = [System.IO.File]::ReadAllText((Join-Path $plans[0].FullName 'report.txt'))
        Check ($rep.Contains('1 of 2 rows would be imported')) 'import plan: 1 of 2 rows accepted'
        Check ($rep.Contains('woodworking or power tool')) 'import plan: router rejected with its reason'
        Check (Test-Path -LiteralPath (Join-Path (Join-Path $plans[0].FullName 'sql') '0001.sql')) 'import plan: SQL written, not executed'
    }
    Check ((Get-FileHash -LiteralPath $gzPath -Algorithm SHA256).Hash -eq $archHash) 'import plan: Awin archive unchanged'

    & $exe -NoProfile -ExecutionPolicy Bypass -File $planTool -Archive (Join-Path $work 'no-such-folder') -OutDir $planOut -NoClipboard
    Check ($LASTEXITCODE -eq 2) 'import plan: missing archive gives exit code 2'

    $runOut = Join-Path $work 'plan-run'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool tgw-import-plan -Archive $arch -OutDir $runOut -NoClipboard
    Check ($LASTEXITCODE -eq 0) 'gw-run: runs a tool from a local copy'
    Check (@(Get-ChildItem -LiteralPath $runOut -Directory -ErrorAction SilentlyContinue).Count -eq 1) 'gw-run: passes the arguments to the tool'

    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool 'bad name!' -NoClipboard
    Check ($LASTEXITCODE -eq 2) 'gw-run: rejects a bad tool name'

    $sampleOut = Join-Path $work 'sample-run'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool awin-feed-sample -Advertiser 123932 -Archive $arch -OutDir $sampleOut -NoClipboard
    Check ($LASTEXITCODE -eq 0) 'feed sample: exit code 0 through gw-run'
    $samples = @(Get-ChildItem -LiteralPath $sampleOut -Directory -Filter 'AWIN_FEED_SAMPLE_123932_*' -ErrorAction SilentlyContinue)
    Check ($samples.Count -eq 1) 'feed sample: report folder written'
    if ($samples.Count -ge 1) {
        $srep = [System.IO.File]::ReadAllText((Join-Path $samples[0].FullName 'report.txt'))
        Check ($srep.Contains('Products: 2')) 'feed sample: counts the products'
        Check ($srep.Contains('Sony WH-1000XM5')) 'feed sample: shows sample products'
    }
    Check ((Get-FileHash -LiteralPath $gzPath -Algorithm SHA256).Hash -eq $archHash) 'feed sample: Awin archive unchanged'
    $multiOut = Join-Path $work 'sample-multi'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool awin-feed-sample -Advertiser '123932,30645' -Archive $arch -OutDir $multiOut -NoClipboard
    Check ($LASTEXITCODE -eq 0) 'feed sample: several retailers in one run'
    $multi = @(Get-ChildItem -LiteralPath $multiOut -Directory -Filter 'AWIN_FEED_SAMPLE_123932-30645_*' -ErrorAction SilentlyContinue)
    Check ($multi.Count -eq 1) 'feed sample: one report folder for several retailers'
    if ($multi.Count -ge 1) {
        $mrep = [System.IO.File]::ReadAllText((Join-Path $multi[0].FullName 'report.txt'))
        Check ($mrep.Contains('##### ADVERTISER 123932') -and $mrep.Contains('##### ADVERTISER 30645')) 'feed sample: one section per retailer'
    }

    $carOut = Join-Path $work 'car-scan-run'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool car-feed-scan -Archive $arch -OutDir $carOut -KeyFile (Join-Path $work 'no-key.dat') -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 0) 'car feed scan: exit code 0 through gw-run, without a saved key'
    $cars = @(Get-ChildItem -LiteralPath $carOut -Directory -Filter 'CAR_FEED_SCAN_*' -ErrorAction SilentlyContinue)
    Check ($cars.Count -eq 1) 'car feed scan: report folder written'
    if ($cars.Count -ge 1) { Check ([System.IO.File]::ReadAllText((Join-Path $cars[0].FullName 'report.txt')).Contains('Retailers in the archive: 1')) 'car feed scan: reads the archive' }
    Check ((Get-FileHash -LiteralPath $gzPath -Algorithm SHA256).Hash -eq $archHash) 'car feed scan: Awin archive unchanged'
    $miniOut = Join-Path $work 'mini-pc-scan-run'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool mini-pc-scan -Archive $arch -OutDir $miniOut -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 0) 'mini PC scan (L97): exit code 0 through gw-run'
    $minis = @(Get-ChildItem -LiteralPath $miniOut -Directory -Filter 'MINI_PC_SCAN_*' -ErrorAction SilentlyContinue)
    Check ($minis.Count -eq 1) 'mini PC scan: report folder written'
    if ($minis.Count -ge 1) { Check ([System.IO.File]::ReadAllText((Join-Path $minis[0].FullName 'report.txt'), [System.Text.Encoding]::UTF8).Contains('Feeds που διαβάστηκαν: 1.')) 'mini PC scan: reads the archive' }
    Check ((Get-FileHash -LiteralPath $gzPath -Algorithm SHA256).Hash -eq $archHash) 'mini PC scan: Awin archive unchanged'
    $profOut = Join-Path $work 'feed-profile-run'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool feed-profile -Archive $arch -Days 3650 -OutDir $profOut -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 0) 'feed profile: exit code 0 through gw-run'
    $profs = @(Get-ChildItem -LiteralPath $profOut -Directory -Filter 'FEED_PROFILE_*' -ErrorAction SilentlyContinue)
    Check ($profs.Count -eq 1) 'feed profile: report folder written'
    if ($profs.Count -ge 1) { Check ([System.IO.File]::ReadAllText((Join-Path $profs[0].FullName 'report.txt'), [System.Text.Encoding]::UTF8).Contains('Προϊόντα: ')) 'feed profile: profiles the archive feed' }
    Check ((Get-FileHash -LiteralPath $gzPath -Algorithm SHA256).Hash -eq $archHash) 'feed profile: Awin archive unchanged'
    # Chat 9 (16 Nov 2026): -Network Daisycon reads the files per country (DAISYCON_<programme>_<country>, L163) and only
    # that network; gw-run -Chat '<name>' ends with the line naming the chat (owner, 11 Nov 2026), and is not passed to the tool.
    $dcArch = Join-Path $work 'daisycon-arch'
    New-Item -ItemType Directory -Path $dcArch -Force | Out-Null
    foreach ($dcName in @('DAISYCON_14965_DE.csv.gz', 'AWIN_14965_1.csv.gz')) {
        $dcCsv = "merchant_name,product_name,search_price,currency,in_stock,merchant_category,merchant_deep_link,last_updated`n" +
            ("{0},Vintage Logo Hoodie,59.99,EUR,1,Hoodies,https://www.superdry.de/p/1,2026-11-15 22:10:00`n" -f $dcName.Substring(0, 5))
        $dcFs = [System.IO.File]::Create((Join-Path $dcArch $dcName))
        $dcGz = New-Object System.IO.Compression.GZipStream($dcFs, [System.IO.Compression.CompressionMode]::Compress)
        $dcBytes = [System.Text.Encoding]::UTF8.GetBytes($dcCsv)
        $dcGz.Write($dcBytes, 0, $dcBytes.Length); $dcGz.Close(); $dcFs.Close()
    }
    $dcOut = Join-Path $work 'feed-profile-daisycon'
    $chatText = (& $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool feed-profile -Archive $dcArch -Days 3650 -Network Daisycon -OutDir $dcOut -NoClipboard -Chat '9 · Retailers & Feeds B' | Out-String)
    Check ($LASTEXITCODE -eq 0) 'feed profile -Network Daisycon: exit code 0 through gw-run with -Chat'
    Check ($chatText.Contains('Retailers & Feeds B')) 'gw-run -Chat: the last line names the chat'
    $dcProfs = @(Get-ChildItem -LiteralPath $dcOut -Directory -Filter 'FEED_PROFILE_*' -ErrorAction SilentlyContinue)
    Check ($dcProfs.Count -eq 1) 'feed profile -Network Daisycon: report folder written (-Chat did not reach the tool)'
    if ($dcProfs.Count -ge 1) {
        $dcRep = [System.IO.File]::ReadAllText((Join-Path $dcProfs[0].FullName 'report.txt'), [System.Text.Encoding]::UTF8)
        Check ($dcRep.Contains('(Daisycon 14965 DE)')) 'feed profile: reads the Daisycon file per country (L163)'
        Check (-not $dcRep.Contains('(Awin 14965')) 'feed profile -Network Daisycon: not the Awin shop with the same number'
        Check ($dcRep.Contains('2026-11-15')) 'feed profile: shows the newest product change (L147)'
    }
    $badText = (& $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool feed-profile -Archive $dcArch -Days 3650 -Network Daisy -OutDir $dcOut -NoClipboard -Chat '9 · Retailers & Feeds B' | Out-String)
    Check ($LASTEXITCODE -eq 2) 'feed profile: an unknown -Network stops with exit code 2 (never an empty report)'
    Check ($badText.Contains('Retailers & Feeds B')) 'gw-run -Chat: names the chat after a stop too'
    # L250 (owner, 29 Nov 2026): a sound and a Windows notification at the end of every command; -NoNotify on the earlier
    # steps of a paste tells only once, but a step that STOPS always tells.
    $noticeFile = Join-Path $work 'notice.txt'
    $env:GW_NOTIFY_TEST_FILE = $noticeFile
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool feed-profile -Archive $dcArch -Days 3650 -Network Daisycon -OutDir (Join-Path $work 'fp-notice-1') -NoClipboard -Chat '1 · Gear World Manager' | Out-Null
    $n1 = ''; if (Test-Path -LiteralPath $noticeFile) { $n1 = [System.IO.File]::ReadAllText($noticeFile, [System.Text.Encoding]::UTF8) }
    Check ($n1.Contains('Gear World – feed-profile: ΕΤΟΙΜΟ') -and $n1.Contains('Done') -and $n1.Contains('1 · Gear World Manager')) 'gw-run (L250): notice «Gear World – <tool>: ΕΤΟΙΜΟ», the voice line and the chat at the end (rule of 27 Nov 2026)'
    Remove-Item -LiteralPath $noticeFile -Force -ErrorAction SilentlyContinue
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool feed-profile -Archive $dcArch -Days 3650 -Network Daisycon -OutDir (Join-Path $work 'fp-notice-2') -NoClipboard -NoNotify -Chat '1 · Gear World Manager' | Out-Null
    Check ($LASTEXITCODE -eq 0 -and -not (Test-Path -LiteralPath $noticeFile)) 'gw-run (L250): -NoNotify (not the last step) gives no notice when it went well, and is not passed to the tool'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool feed-profile -Archive $dcArch -Days 3650 -Network Daisy -OutDir (Join-Path $work 'fp-notice-3') -NoClipboard -NoNotify -Chat '1 · Gear World Manager' | Out-Null
    $n3 = ''; if (Test-Path -LiteralPath $noticeFile) { $n3 = [System.IO.File]::ReadAllText($noticeFile, [System.Text.Encoding]::UTF8) }
    Check ($n3.Contains(': ΣΦΑΛΜΑ') -and $n3.Contains('κωδικός 2') -and $n3.Contains('Stopped')) 'gw-run (L250): a stopped step always gives the ΣΦΑΛΜΑ notice, even with -NoNotify'
    Remove-Item Env:\GW_NOTIFY_TEST_FILE -ErrorAction SilentlyContinue
    $travelOut = Join-Path $work 'travel-scan-run'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool travel-feed-scan -Archive $arch -OutDir $travelOut -KeyFile (Join-Path $work 'no-key.dat') -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 0) 'travel feed scan: exit code 0 through gw-run, without a saved key'
    $travels = @(Get-ChildItem -LiteralPath $travelOut -Directory -Filter 'TRAVEL_FEED_SCAN_*' -ErrorAction SilentlyContinue)
    Check ($travels.Count -eq 1) 'travel feed scan: report folder written'
    if ($travels.Count -ge 1) { Check ([System.IO.File]::ReadAllText((Join-Path $travels[0].FullName 'report.txt')).Contains('Retailers in the archive: 1')) 'travel feed scan: reads the archive' }
    Check ((Get-FileHash -LiteralPath $gzPath -Algorithm SHA256).Hash -eq $archHash) 'travel feed scan: Awin archive unchanged'
    $sportsOut = Join-Path $work 'sports-scan-run'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool sports-feed-scan -Archive $arch -OutDir $sportsOut -KeyFile (Join-Path $work 'no-key.dat') -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 0) 'sports feed scan: exit code 0 through gw-run, without a saved key'
    $sportsRuns = @(Get-ChildItem -LiteralPath $sportsOut -Directory -Filter 'SPORTS_FEED_SCAN_*' -ErrorAction SilentlyContinue)
    Check ($sportsRuns.Count -eq 1) 'sports feed scan: report folder written'
    if ($sportsRuns.Count -ge 1) { Check ([System.IO.File]::ReadAllText((Join-Path $sportsRuns[0].FullName 'report.txt')).Contains('Retailers in the feeds: 1')) 'sports feed scan: reads the archive' }
    Check ((Get-FileHash -LiteralPath $gzPath -Algorithm SHA256).Hash -eq $archHash) 'sports feed scan: Awin archive unchanged'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool sports-feed-scan -Archive (Join-Path $work 'no-such-folder') -OutDir $sportsOut -KeyFile (Join-Path $work 'no-key.dat') -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 2) 'sports feed scan: missing archive gives exit code 2'
    $motoOut = Join-Path $work 'moto-scan-run'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool moto-feed-scan -Archive $arch -OutDir $motoOut -KeyFile (Join-Path $work 'no-key.dat') -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 0) 'moto feed scan: exit code 0 through gw-run, without a saved key'
    $motoRuns = @(Get-ChildItem -LiteralPath $motoOut -Directory -Filter 'MOTO_FEED_SCAN_*' -ErrorAction SilentlyContinue)
    Check ($motoRuns.Count -eq 1) 'moto feed scan: report folder written'
    if ($motoRuns.Count -ge 1) { Check ([System.IO.File]::ReadAllText((Join-Path $motoRuns[0].FullName 'report.txt')).Contains('BIKER FEED SCAN')) 'moto feed scan: BGW report' }
    Check ((Get-FileHash -LiteralPath $gzPath -Algorithm SHA256).Hash -eq $archHash) 'moto feed scan: Awin archive unchanged'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool moto-feed-scan -Archive (Join-Path $work 'no-such-folder') -OutDir $motoOut -KeyFile (Join-Path $work 'no-key.dat') -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 2) 'moto feed scan: missing archive gives exit code 2'
    $gamingOut = Join-Path $work 'gaming-scan-run'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool gaming-feed-scan -Archive $arch -OutDir $gamingOut -KeyFile (Join-Path $work 'no-key.dat') -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 0) 'gaming feed scan: exit code 0 through gw-run, without a saved key'
    $gamingRuns = @(Get-ChildItem -LiteralPath $gamingOut -Directory -Filter 'GAMING_FEED_SCAN_*' -ErrorAction SilentlyContinue)
    Check ($gamingRuns.Count -eq 1) 'gaming feed scan: report folder written'
    if ($gamingRuns.Count -ge 1) { Check ([System.IO.File]::ReadAllText((Join-Path $gamingRuns[0].FullName 'report.txt')).Contains('GAMING FEED SCAN')) 'gaming feed scan: PGW report' }
    Check ((Get-FileHash -LiteralPath $gzPath -Algorithm SHA256).Hash -eq $archHash) 'gaming feed scan: Awin archive unchanged'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool gaming-feed-scan -Archive (Join-Path $work 'no-such-folder') -OutDir $gamingOut -KeyFile (Join-Path $work 'no-key.dat') -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 2) 'gaming feed scan: missing archive gives exit code 2'
    $petsOut = Join-Path $work 'pets-scan-run'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool pets-feed-scan -Archive $arch -OutDir $petsOut -KeyFile (Join-Path $work 'no-key.dat') -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 0) 'pets feed scan: exit code 0 through gw-run, without a saved key'
    $petsRuns = @(Get-ChildItem -LiteralPath $petsOut -Directory -Filter 'PETS_FEED_SCAN_*' -ErrorAction SilentlyContinue)
    Check ($petsRuns.Count -eq 1) 'pets feed scan: report folder written'
    if ($petsRuns.Count -ge 1) { Check ([System.IO.File]::ReadAllText((Join-Path $petsRuns[0].FullName 'report.txt')).Contains('PETS FEED SCAN')) 'pets feed scan: ZGW report' }
    Check ((Get-FileHash -LiteralPath $gzPath -Algorithm SHA256).Hash -eq $archHash) 'pets feed scan: Awin archive unchanged'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool pets-feed-scan -Archive (Join-Path $work 'no-such-folder') -OutDir $petsOut -KeyFile (Join-Path $work 'no-key.dat') -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 2) 'pets feed scan: missing archive gives exit code 2'
    $agwOut = Join-Path $work 'agw-plan-run'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool agw-import-plan -Archive $arch -OutDir $agwOut -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 0) 'agw import plan: exit code 0 through gw-run'
    $agwPlans = @(Get-ChildItem -LiteralPath $agwOut -Directory -Filter 'AGW_IMPORT_PLAN_*' -ErrorAction SilentlyContinue)
    Check ($agwPlans.Count -eq 1) 'agw import plan: report folder written'
    if ($agwPlans.Count -ge 1) { Check ([System.IO.File]::ReadAllText((Join-Path $agwPlans[0].FullName 'report.txt')).Contains('AGW IMPORT PLAN')) 'agw import plan: AGW report' }
    Check ((Get-FileHash -LiteralPath $gzPath -Algorithm SHA256).Hash -eq $archHash) 'agw import plan: Awin archive unchanged'
    $vgwOut = Join-Path $work 'vgw-plan-run'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool vgw-import-plan -Archive $arch -OutDir $vgwOut -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 0) 'vgw import plan: exit code 0 through gw-run'
    $vgwPlans = @(Get-ChildItem -LiteralPath $vgwOut -Directory -Filter 'VGW_IMPORT_PLAN_*' -ErrorAction SilentlyContinue)
    Check ($vgwPlans.Count -eq 1) 'vgw import plan: report folder written'
    if ($vgwPlans.Count -ge 1) { Check ([System.IO.File]::ReadAllText((Join-Path $vgwPlans[0].FullName 'report.txt')).Contains('VGW IMPORT PLAN')) 'vgw import plan: VGW report' }
    Check ((Get-FileHash -LiteralPath $gzPath -Algorithm SHA256).Hash -eq $archHash) 'vgw import plan: Awin archive unchanged'
    $sgwOut = Join-Path $work 'sgw-plan-run'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool sgw-import-plan -Archive $arch -OutDir $sgwOut -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 0) 'sgw import plan: exit code 0 through gw-run'
    $sgwPlans = @(Get-ChildItem -LiteralPath $sgwOut -Directory -Filter 'SGW_IMPORT_PLAN_*' -ErrorAction SilentlyContinue)
    Check ($sgwPlans.Count -eq 1) 'sgw import plan: report folder written'
    if ($sgwPlans.Count -ge 1) { Check ([System.IO.File]::ReadAllText((Join-Path $sgwPlans[0].FullName 'report.txt')).Contains('SGW IMPORT PLAN')) 'sgw import plan: SGW report' }
    Check ((Get-FileHash -LiteralPath $gzPath -Algorithm SHA256).Hash -eq $archHash) 'sgw import plan: Awin archive unchanged'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool sgw-import-plan -Archive ($arch + ';' + (Join-Path $work 'no-such-folder')) -OutDir $sgwOut -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 2) 'sgw import plan: a missing archive folder gives exit code 2'
    $bgwOut = Join-Path $work 'bgw-plan-run'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool bgw-import-plan -Archive $arch -OutDir $bgwOut -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 0) 'bgw import plan: exit code 0 through gw-run'
    $bgwPlans = @(Get-ChildItem -LiteralPath $bgwOut -Directory -Filter 'BGW_IMPORT_PLAN_*' -ErrorAction SilentlyContinue)
    Check ($bgwPlans.Count -eq 1) 'bgw import plan: report folder written'
    if ($bgwPlans.Count -ge 1) { Check ([System.IO.File]::ReadAllText((Join-Path $bgwPlans[0].FullName 'report.txt')).Contains('BGW IMPORT PLAN')) 'bgw import plan: BGW report' }
    Check ((Get-FileHash -LiteralPath $gzPath -Algorithm SHA256).Hash -eq $archHash) 'bgw import plan: Awin archive unchanged'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool bgw-import-plan -Archive ($arch + ';' + (Join-Path $work 'no-such-folder')) -OutDir $bgwOut -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 2) 'bgw import plan: a missing archive folder gives exit code 2'
    $pgwOut = Join-Path $work 'pgw-plan-run'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool pgw-import-plan -Archive $arch -OutDir $pgwOut -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 0) 'pgw import plan: exit code 0 through gw-run'
    $pgwPlans = @(Get-ChildItem -LiteralPath $pgwOut -Directory -Filter 'PGW_IMPORT_PLAN_*' -ErrorAction SilentlyContinue)
    Check ($pgwPlans.Count -eq 1) 'pgw import plan: report folder written'
    if ($pgwPlans.Count -ge 1) { Check ([System.IO.File]::ReadAllText((Join-Path $pgwPlans[0].FullName 'report.txt')).Contains('PGW IMPORT PLAN')) 'pgw import plan: PGW report' }
    Check ((Get-FileHash -LiteralPath $gzPath -Algorithm SHA256).Hash -eq $archHash) 'pgw import plan: Awin archive unchanged'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool pgw-import-plan -Archive ($arch + ';' + (Join-Path $work 'no-such-folder')) -OutDir $pgwOut -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 2) 'pgw import plan: a missing archive folder gives exit code 2'
    $zgwOut = Join-Path $work 'zgw-plan-run'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool zgw-import-plan -Archive $arch -OutDir $zgwOut -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 0) 'zgw import plan: exit code 0 through gw-run'
    $zgwPlans = @(Get-ChildItem -LiteralPath $zgwOut -Directory -Filter 'ZGW_IMPORT_PLAN_*' -ErrorAction SilentlyContinue)
    Check ($zgwPlans.Count -eq 1) 'zgw import plan: report folder written'
    if ($zgwPlans.Count -ge 1) { Check ([System.IO.File]::ReadAllText((Join-Path $zgwPlans[0].FullName 'report.txt')).Contains('ZGW IMPORT PLAN')) 'zgw import plan: ZGW report' }
    Check ((Get-FileHash -LiteralPath $gzPath -Algorithm SHA256).Hash -eq $archHash) 'zgw import plan: Awin archive unchanged'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool zgw-import-plan -Archive ($arch + ';' + (Join-Path $work 'no-such-folder')) -OutDir $zgwOut -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 2) 'zgw import plan: a missing archive folder gives exit code 2'
    # Hub shadow catalogue (phase 1): every shop on the PC offered to the 5 sites, read-only, no SQL.
    $hubOut = Join-Path $work 'hub-shadow-run'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool hub-shadow-catalog -Archive $arch -OutDir $hubOut -KeyFile (Join-Path $work 'no-key.dat') -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 0) 'hub shadow catalogue: exit code 0 through gw-run, without a saved key'
    $hubRuns = @(Get-ChildItem -LiteralPath $hubOut -Directory -Filter 'HUB_SHADOW_*' -ErrorAction SilentlyContinue)
    Check ($hubRuns.Count -eq 1) 'hub shadow catalogue: report folder written'
    if ($hubRuns.Count -ge 1) {
        $hs = [System.IO.File]::ReadAllText((Join-Path $hubRuns[0].FullName 'summary.txt'))
        Check ($hs.Contains('BGW Biker') -and $hs.Contains('TGW Technology')) 'hub shadow catalogue: summary for the 5 sites'
        Check (Test-Path -LiteralPath (Join-Path (Join-Path $hubRuns[0].FullName 'BGW') 'report.txt')) 'hub shadow catalogue: full report per site'
        Check (-not (Test-Path -LiteralPath (Join-Path (Join-Path $hubRuns[0].FullName 'TGW') 'sql'))) 'hub shadow catalogue: no SQL written'
    }
    Check ((Get-FileHash -LiteralPath $gzPath -Algorithm SHA256).Hash -eq $archHash) 'hub shadow catalogue: Awin archive unchanged'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool hub-shadow-catalog -Archive ($arch + ';' + (Join-Path $work 'no-such-folder')) -OutDir $hubOut -KeyFile (Join-Path $work 'no-key.dat') -NoClipboard | Out-Null
    Check ($LASTEXITCODE -eq 2) 'hub shadow catalogue: a missing archive folder gives exit code 2'

    $coesCsv = "merchant_name,aw_product_id,brand_name,merchant_product_id,merchant_category,product_name,merchant_deep_link,merchant_image_url,search_price,stock_quantity`n" +
        "Coes,1,Barbour,10,Menswear,Barbour Beaufort Wax Jacket,https://www.coes.co.uk/products/beaufort?variant=10,https://cdn.shopify.com/1.png,299,1`n" +
        "Coes,2,Barbour,20,Menswear,Barbour Beaufort Wax Jacket,https://www.coes.co.uk/products/beaufort?variant=20,https://cdn.shopify.com/1.png,289,2`n" +
        "Coes,3,Joules,30,Womenswear,Joules Ladies Dress,https://www.coes.co.uk/products/dress?variant=30,https://cdn.shopify.com/3.png,59,1`n"
    $coesGz = Join-Path $arch 'AWIN_30645_116078.csv.gz'
    $fs = [System.IO.File]::Create($coesGz)
    $gz = New-Object System.IO.Compression.GZipStream($fs, [System.IO.Compression.CompressionMode]::Compress)
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($coesCsv)
    $gz.Write($bytes, 0, $bytes.Length); $gz.Close(); $fs.Close()
    $coesHash = (Get-FileHash -LiteralPath $coesGz -Algorithm SHA256).Hash
    $lipOut = Join-Path $work 'legacy-plan-run'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool legacy-import-plan -Retailer coes -Archive $arch -OutDir $lipOut -NoClipboard
    Check ($LASTEXITCODE -eq 0) 'legacy import plan: exit code 0 through gw-run'
    $lips = @(Get-ChildItem -LiteralPath $lipOut -Directory -Filter 'IMPORT_PLAN_coes_*' -ErrorAction SilentlyContinue)
    Check ($lips.Count -eq 1) 'legacy import plan: report folder written'
    if ($lips.Count -ge 1) {
        $lrep = [System.IO.File]::ReadAllText((Join-Path $lips[0].FullName 'report.txt'))
        Check ($lrep.Contains('3 (one row per size) -> 2 products -> 2 would be imported')) 'legacy import plan: sizes joined, both products placed'
        Check (Test-Path -LiteralPath (Join-Path (Join-Path (Join-Path $lips[0].FullName 'sql') 'mgw') '0001.sql')) 'legacy import plan: MGW SQL written, not executed'
        Check (Test-Path -LiteralPath (Join-Path (Join-Path (Join-Path $lips[0].FullName 'sql') 'wgw') '0001.sql')) 'legacy import plan: WGW SQL written, not executed'
    }
    Check ((Get-FileHash -LiteralPath $coesGz -Algorithm SHA256).Hash -eq $coesHash) 'legacy import plan: Awin archive unchanged'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool legacy-import-plan -Retailer 'no-rules' -Archive $arch -OutDir $lipOut -NoClipboard
    Check ($LASTEXITCODE -eq 2) 'legacy import plan: unknown retailer gives exit code 2'

    $nsArch = Join-Path $work 'ns-archive'
    New-Item -ItemType Directory -Path $nsArch -Force | Out-Null
    $nsCsv = "merchant_name,product_name,search_price,currency,in_stock,merchant_category`n" +
        "Game Shop,EA Sports FC 25 (PS5),39.99,GBP,1,Video Games`n" +
        "Bag World,Samsonite Spinner 55cm Cabin Suitcase,159,GBP,1,Luggage`n" +
        "Tool Shop,Makita Drill,99,GBP,1,Tools`n"
    $nsGz = Join-Path $nsArch 'AWIN_100_1.csv.gz'
    $fs = [System.IO.File]::Create($nsGz)
    $gz = New-Object System.IO.Compression.GZipStream($fs, [System.IO.Compression.CompressionMode]::Compress)
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($nsCsv)
    $gz.Write($bytes, 0, $bytes.Length); $gz.Close(); $fs.Close()
    $nsHash = (Get-FileHash -LiteralPath $nsGz -Algorithm SHA256).Hash
    $nsOut = Join-Path $work 'ns-run'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool gw-new-site-scan -Archive $nsArch -OutDir $nsOut -KeyFile (Join-Path $work 'no-key.dat') -NoClipboard
    Check ($LASTEXITCODE -eq 0) 'new site scan: exit code 0 through gw-run'
    $nsRuns = @(Get-ChildItem -LiteralPath $nsOut -Directory -Filter 'GW_NEW_SITE_SCAN_*' -ErrorAction SilentlyContinue)
    Check ($nsRuns.Count -eq 1) 'new site scan: report folder written'
    if ($nsRuns.Count -ge 1) {
        $nsRep = [System.IO.File]::ReadAllText((Join-Path $nsRuns[0].FullName 'report.txt'), [System.Text.Encoding]::UTF8)
        Check ($nsRep.Contains('SIDE BY SIDE') -and $nsRep.Contains('Samsonite Spinner') -and $nsRep.Contains('EA Sports FC 25')) 'new site scan: travel and gaming products counted'
        Check (-not $nsRep.Contains('Makita')) 'new site scan: other products left out'
        Check ($nsRep.Contains('NOT checked')) 'new site scan: without a saved key, membership is not checked'
    }
    Check ((Get-FileHash -LiteralPath $nsGz -Algorithm SHA256).Hash -eq $nsHash) 'new site scan: Awin archive unchanged'
    Check (-not (Test-Path -LiteralPath (Join-Path $work 'no-key.dat'))) 'new site scan: never asks for or saves a key'

    if ($env:CI -eq 'true' -and $env:GITHUB_SHA) {
        $dlOut = Join-Path $work 'plan-download'
        & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -Ref $env:GITHUB_SHA -Tool tgw-import-plan -Archive $arch -OutDir $dlOut -NoClipboard
        Check ($LASTEXITCODE -eq 0) 'gw-run: downloads this commit from GitHub and runs the tool'
        Check (@(Get-ChildItem -LiteralPath $dlOut -Directory -ErrorAction SilentlyContinue).Count -eq 1) 'gw-run: downloaded tool wrote its report'
    }
} else {
    Write-Host '  (Node.js not installed: import plan tests skipped)' -ForegroundColor Yellow
}

# 4b. gw-run.ps1 without codeload.github.com (lessons L212): the version is built from an older copy in the temporary
# folder plus the files the compare API lists, each checked by its git blob SHA-1; a wrong SHA-1 builds nothing.
Write-Host 'gw-run.ps1 without codeload'
function Get-TestBlobSha([byte[]]$Bytes) {
    $head = [System.Text.Encoding]::ASCII.GetBytes('blob ' + $Bytes.Length + [char]0)
    $all = New-Object byte[] ($head.Length + $Bytes.Length)
    [Array]::Copy($head, $all, $head.Length)
    [Array]::Copy($Bytes, 0, $all, $head.Length, $Bytes.Length)
    $sha = [System.Security.Cryptography.SHA1]::Create()
    return (-join ($sha.ComputeHash($all) | ForEach-Object { $_.ToString('x2') }))
}
$gwRun = Join-Path (Join-Path $repo 'tools') 'gw-run.ps1'
$grTemp = Join-Path $work 'gwrun-temp'
$grApi = Join-Path $work 'gwrun-api'
$grRaw = Join-Path $work 'gwrun-raw'
$grOld = ('1' * 40)
$grNew = ('2' * 40)
$grBad = ('3' * 40)
$grOldCache = Join-Path $grTemp ('gear-world-code-' + $grOld.Substring(0, 12))
$grOldRoot = Join-Path $grOldCache ('gear-world-code-' + $grOld)
Write-Utf8 (Join-Path (Join-Path $grOldRoot 'tools') 'gw-hello.ps1') "Write-Output 'old version'"
Write-Utf8 (Join-Path (Join-Path $grOldRoot 'tools') 'gone.txt') 'removed in the new version'
Write-Utf8 (Join-Path (Join-Path $grOldRoot 'docs') 'same.txt') 'unchanged'
Set-Content -LiteralPath (Join-Path $grOldCache 'download-complete.txt') -Value $grOld -Encoding ASCII
$grText = "Write-Output ('new version ' + (`$args -join ','))"
Write-Utf8 (Join-Path (Join-Path $grRaw 'tools') 'gw-hello.ps1') $grText
$grSha = Get-TestBlobSha ([System.IO.File]::ReadAllBytes((Join-Path (Join-Path $grRaw 'tools') 'gw-hello.ps1')))
$grFiles = '[{"filename":"tools/gw-hello.ps1","status":"modified","sha":"' + $grSha + '"},{"filename":"tools/gone.txt","status":"removed","sha":"' + ('0' * 40) + '"}]'
Write-Utf8 (Join-Path $grApi ($grOld + '...' + $grNew + '.json')) ('{"status":"ahead","files":' + $grFiles + '}')
Write-Utf8 (Join-Path $grApi ($grOld + '...' + $grBad + '.json')) ('{"status":"ahead","files":' + ($grFiles -replace $grSha, ('4' * 40)) + '}')
$env:GW_RUN_TEST_TEMP = $grTemp
$env:GW_RUN_TEST_CODELOAD = 'fail'
$env:GW_RUN_TEST_API = $grApi
$env:GW_RUN_TEST_RAW = $grRaw
$grOut = (@(& $exe -NoProfile -ExecutionPolicy Bypass -File $gwRun -Ref $grNew -Tool gw-hello -Name 'x' -Chat 'Test Chat') | ForEach-Object { "$_" }) -join "`n"
$grCode = $LASTEXITCODE
$grNewRoot = Join-Path (Join-Path $grTemp ('gear-world-code-' + $grNew.Substring(0, 12))) ('gear-world-code-' + $grNew)
Check ($grCode -eq 0) 'gw-run without codeload: exit code 0'
Check ($grOut.Contains('new version -Name,x')) 'gw-run without codeload: runs the new version with its arguments'
Check ($grOut.Contains('Test Chat')) 'gw-run without codeload: still names the chat'
Check (-not (Test-Path -LiteralPath (Join-Path (Join-Path $grNewRoot 'tools') 'gone.txt'))) 'gw-run without codeload: a removed file is gone'
Check (Test-Path -LiteralPath (Join-Path (Join-Path $grNewRoot 'docs') 'same.txt')) 'gw-run without codeload: unchanged files come from the older copy'
Check (Test-Path -LiteralPath (Join-Path (Join-Path $grTemp ('gear-world-code-' + $grNew.Substring(0, 12))) 'download-complete.txt')) 'gw-run without codeload: the new version is marked complete'
Check ((Get-Content -LiteralPath (Join-Path (Join-Path $grOldRoot 'tools') 'gw-hello.ps1') -Raw).Contains('old version')) 'gw-run without codeload: the older copy is unchanged'
$grOut2 = (@(& $exe -NoProfile -ExecutionPolicy Bypass -File $gwRun -Ref $grBad -Tool gw-hello) | ForEach-Object { "$_" }) -join "`n"
Check ($LASTEXITCODE -eq 3) 'gw-run without codeload: a file with a wrong SHA-1 stops it (exit 3)'
Check (-not (Test-Path -LiteralPath (Join-Path (Join-Path $grTemp ('gear-world-code-' + $grBad.Substring(0, 12))) 'download-complete.txt'))) 'gw-run without codeload: nothing marked complete after a wrong SHA-1'
Check (-not $grOut2.Contains('new version')) 'gw-run without codeload: the tool does not run after a wrong SHA-1'
Remove-Item Env:\GW_RUN_TEST_TEMP, Env:\GW_RUN_TEST_CODELOAD, Env:\GW_RUN_TEST_API, Env:\GW_RUN_TEST_RAW -ErrorAction SilentlyContinue

# 5. tgw-cloudflare.ps1 with a fake wrangler (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'tgw-cloudflare.ps1 (fake wrangler)'
    $cfTool = Join-Path (Join-Path $repo 'tools') 'tgw-cloudflare.ps1'
    $state = Join-Path $work 'cf-state'
    $cfWork = Join-Path $work 'cf-work'
    $cfOut = Join-Path $work 'cf-out'
    $cfBin = Join-Path $work 'cf-bin'
    New-Item -ItemType Directory -Path $state, $cfBin -Force | Out-Null
    $fakeDb = [guid]::NewGuid().ToString()
    $fakeAcct = [guid]::NewGuid().ToString('N')
    $fakeBookmark = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    $fakeNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /C:"d1 list" >nul && goto d1list',
        'echo %* | findstr /C:"d1 create" >nul && goto d1create',
        'echo %* | findstr /C:"migrations apply" >nul && goto ok',
        'echo %* | findstr /C:"time-travel info" >nul && goto ttinfo',
        'echo %* | findstr /C:"--command" >nul && goto query',
        'echo %* | findstr /C:"--file" >nul && goto execfile',
        'echo %* | findstr /C:"d1 execute" >nul && goto ok',
        'echo %* | findstr /C:" deploy" >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'if defined GW_FAKE_NOLOGIN goto nologin',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        ('echo ^| Test Account ^| ' + $fakeAcct + ' ^|'),
        'exit /b 0',
        ':nologin',
        'echo You are not authenticated. Please run wrangler login.',
        'exit /b 1',
        ':d1list',
        'if not defined GW_FAKE_FLAKY goto d1listreal',
        'if exist "%GW_FAKE_STATE%\flaky.txt" goto d1listreal',
        'echo flaky > "%GW_FAKE_STATE%\flaky.txt"',
        'echo X [ERROR] fetch failed',
        'exit /b 1',
        ':d1listreal',
        'if exist "%GW_FAKE_STATE%\db.txt" goto d1listyes',
        'echo []',
        'exit /b 0',
        ':d1listyes',
        ('echo [{"uuid":"' + $fakeDb + '","name":"technology-gear-world"}]'),
        'exit /b 0',
        ':d1create',
        'echo created > "%GW_FAKE_STATE%\db.txt"',
        'echo Successfully created DB',
        'exit /b 0',
        ':ttinfo',
        ('echo The current bookmark is ' + $fakeBookmark),
        'exit /b 0',
        ':query',
        'echo [{"results":[{"category_slug":"audio","n":1}],"success":true}]',
        'exit /b 0',
        ':deploy',
        'echo Uploaded technology-gear-world',
        'echo   https://technology-gear-world.example-test.workers.dev',
        'exit /b 0',
        ':execfile',
        'if not defined GW_FAKE_IMPORTFLAKY goto ok',
        'if exist "%GW_FAKE_STATE%\importflaky.txt" goto ok',
        'echo flaky > "%GW_FAKE_STATE%\importflaky.txt"',
        'echo X [ERROR] Not currently importing anything.',
        'exit /b 1',
        ':ok',
        'echo OK',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $cfBin 'npx.cmd'), $fakeNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $cfBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $state
    $calls = Join-Path $state 'calls.log'
    function Run-Cf([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $cfTool, '-WorkDir', $cfWork, '-OutDir', $cfOut, '-SkipInstall', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function Calls { if (Test-Path -LiteralPath $calls) { return [System.IO.File]::ReadAllText($calls) } else { return '' } }
    try {
        $env:GW_FAKE_NOLOGIN = '1'
        Check ((Run-Cf @('-Step', 'check')) -eq 4) 'cloudflare: not logged in gives exit 4'
        Remove-Item Env:\GW_FAKE_NOLOGIN
        $lastReport = @(Get-ChildItem -LiteralPath $cfOut -Filter 'TGW_CLOUDFLARE_CHECK_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)
        Check ($lastReport.Count -eq 1 -and ([System.IO.File]::ReadAllText($lastReport[0].FullName)).Contains('not authenticated')) 'cloudflare: report shows the wrangler output'
        $env:GW_FAKE_FLAKY = '1'
        Check ((Run-Cf @('-Step', 'check')) -eq 0) 'cloudflare: one network error is retried'
        Remove-Item Env:\GW_FAKE_FLAKY
        Check (([regex]::Matches((Calls), 'd1 list')).Count -eq 2) 'cloudflare: the D1 list was read twice'
        Check ((Run-Cf @('-Step', 'check')) -eq 0) 'cloudflare check: exit 0'
        Check (-not ((Calls) -match 'd1 create|deploy|execute|migrations')) 'cloudflare check: only reads'
        Check ((Run-Cf @('-Step', 'd1')) -eq 0) 'cloudflare d1 without -Apply: exit 0'
        Check (-not ((Calls) -match 'd1 create')) 'cloudflare d1 without -Apply: creates nothing'
        Check ((Run-Cf @('-Step', 'd1', '-Apply', '-Approve', 'yes please')) -eq 1) 'cloudflare d1 with wrong phrase: stops'
        Check (-not ((Calls) -match 'd1 create')) 'cloudflare d1 with wrong phrase: creates nothing'
        Check ((Run-Cf @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ TGW PREVIEW')) -eq 8) 'cloudflare preview before d1: refused'
        Check ((Run-Cf @('-Step', 'd1', '-Apply', '-Approve', 'egkrino tgw d1')) -eq 0) 'cloudflare d1 with approval (Latin form): exit 0'
        $c = Calls
        Check ($c -match 'd1 create technology-gear-world' -and $c -match 'migrations apply technology-gear-world --remote') 'cloudflare d1: creates the database and its tables'
        $cfg = Join-Path $cfWork 'wrangler.jsonc'
        Check ((Test-Path -LiteralPath $cfg) -and ([System.IO.File]::ReadAllText($cfg)).Contains($fakeDb)) 'cloudflare d1: local wrangler.jsonc has the database id'
        Check ((Run-Cf @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ TGW PREVIEW')) -eq 0) 'cloudflare preview with approval: exit 0'
        Check ((Calls) -match '(?m)wrangler deploy') 'cloudflare preview: deploys'
        Check (@(Get-ChildItem -LiteralPath (Join-Path $cfWork 'deploy') -Recurse -Filter 'promos.js' -ErrorAction SilentlyContinue).Count -ge 1) 'cloudflare preview: the deploy copy has promos/ (the site config imports it)'
        Check (-not ((Calls) -match 'routes|custom_domain|technologygearworld\.com')) 'cloudflare preview: no custom domain'
        Check ((Run-Cf @('-Step', 'import', '-Archive', $arch)) -eq 0) 'cloudflare import without -Apply: exit 0'
        Check (-not ((Calls) -match 'd1 execute .*--file')) 'cloudflare import without -Apply: loads nothing'
        Check ((Run-Cf @('-Step', 'import', '-Archive', $arch, '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ TGW IMPORT')) -eq 0) 'cloudflare import with approval: exit 0'
        $c = Calls
        $iBackup = $c.IndexOf('time-travel info')
        $iExec = $c.IndexOf('--file')
        Check ($iBackup -ge 0 -and $iExec -gt $iBackup) 'cloudflare import: restore point before loading'
        $notes = @(Get-ChildItem -LiteralPath (Join-Path $cfWork 'backups') -Filter '*.txt' -ErrorAction SilentlyContinue)
        Check ($notes.Count -eq 1 -and ([System.IO.File]::ReadAllText($notes[0].FullName)).Contains($fakeBookmark)) 'cloudflare import: restore point written with the bookmark'
        # Lessons L206: the tool asks the database for the photo column first (the fake answers n = 1), and with it the plan's SQL writes the photos.
        $tgwPlan = @(Get-ChildItem -LiteralPath $cfOut -Directory -Filter 'TGW_IMPORT_PLAN_*' | Sort-Object LastWriteTime | Select-Object -Last 1)
        $tgwSql = ''
        if ($tgwPlan.Count -eq 1 -and (Test-Path -LiteralPath (Join-Path (Join-Path $tgwPlan[0].FullName 'sql') '0001.sql'))) { $tgwSql = [System.IO.File]::ReadAllText((Join-Path (Join-Path $tgwPlan[0].FullName 'sql') '0001.sql')) }
        $tgwRep = [System.IO.File]::ReadAllText((@(Get-ChildItem -LiteralPath $cfOut -Filter 'TGW_CLOUDFLARE_IMPORT_*.txt' | Sort-Object LastWriteTime) | Select-Object -Last 1).FullName)
        # This feed has no photo columns (an older download): the SQL never names the column, so the photos on the site stay (Manager, 20 Nov 2026).
        Check (((Calls) -match "pragma_table_info\('products'\) WHERE name = 'images'") -and $tgwRep.Contains('η D1 έχει τη στήλη images') -and $tgwSql.Contains('INSERT INTO products') -and -not $tgwSql.Contains('images')) 'cloudflare import (L206): asks for the photo column; a feed without the photo columns leaves the photos as they are'
        # The same shop with the photo columns (a new download): the plan's SQL writes them (dry run, nothing loaded).
        $phArch = Join-Path $work 'awin-photos'
        New-Item -ItemType Directory -Path $phArch -Force | Out-Null
        $phCsv = "aw_deep_link,product_name,aw_product_id,merchant_product_id,merchant_image_url,merchant_category,search_price,currency,brand_name,in_stock,ean,alternate_image,alternate_image_two,alternate_image_three,alternate_image_four`n" +
            "https://www.awin1.com/pclick.php?p=1&a=1&m=123932,Sony WH-1000XM5 Wireless Headphones,1,JB-1,https://img.example/1.jpg,Audio,279.00,GBP,Sony,1,4006381333931,https://img.example/1b.jpg,,,`n"
        $fs = [System.IO.File]::Create((Join-Path $phArch 'AWIN_123932_114093.csv.gz'))
        $gz = New-Object System.IO.Compression.GZipStream($fs, [System.IO.Compression.CompressionMode]::Compress)
        $bytes = [System.Text.Encoding]::UTF8.GetBytes($phCsv)
        $gz.Write($bytes, 0, $bytes.Length); $gz.Close(); $fs.Close()
        Start-Sleep -Seconds 1
        Check ((Run-Cf @('-Step', 'import', '-Archive', $phArch)) -eq 0) 'cloudflare import (L206) with photo columns, without -Apply: exit 0'
        $phPlan = @(Get-ChildItem -LiteralPath $cfOut -Directory -Filter 'TGW_IMPORT_PLAN_*' | Sort-Object LastWriteTime | Select-Object -Last 1)
        $phSql = ''
        if ($phPlan.Count -eq 1 -and (Test-Path -LiteralPath (Join-Path (Join-Path $phPlan[0].FullName 'sql') '0001.sql'))) { $phSql = [System.IO.File]::ReadAllText((Join-Path (Join-Path $phPlan[0].FullName 'sql') '0001.sql')) }
        Check ($phSql.Contains(', images) VALUES') -and $phSql.Contains("'https://img.example/1b.jpg'") -and $phSql.Contains('images = excluded.images')) 'cloudflare import (L206): a feed with the photo columns writes them when the database has the column'
        # 25 Oct 2026 (lessons L64): D1 answered "Not currently importing anything" after loading 0005.sql. The same file is sent again.
        $env:GW_FAKE_IMPORTFLAKY = '1'
        $fileCallsBefore = ([regex]::Matches((Calls), '--file')).Count
        Check ((Run-Cf @('-Step', 'import', '-Archive', $arch, '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ TGW IMPORT')) -eq 0) 'cloudflare import: "Not currently importing anything" is retried, exit 0'
        Remove-Item Env:\GW_FAKE_IMPORTFLAKY
        $sqlCount = @(Get-ChildItem -LiteralPath $cfOut -Directory -Filter 'TGW_IMPORT_PLAN_*' | Sort-Object LastWriteTime | Select-Object -Last 1 | ForEach-Object { Get-ChildItem -LiteralPath (Join-Path $_.FullName 'sql') -Filter '*.sql' }).Count
        Check ((Test-Path -LiteralPath (Join-Path $state 'importflaky.txt')) -and ([regex]::Matches((Calls), '--file')).Count -eq $fileCallsBefore + $sqlCount + 1) 'cloudflare import: the file with the passing error is sent twice, every other file once'
        # A big import needs -PaidPlan (lessons L49): about 8 D1 rows written per product; Workers Free allows 100,000 a day.
        $bigArch = Join-Path $work 'awin-big'
        New-Item -ItemType Directory -Path $bigArch -Force | Out-Null
        $sbBig = New-Object System.Text.StringBuilder
        [void]$sbBig.Append("aw_deep_link,product_name,aw_product_id,merchant_product_id,merchant_image_url,merchant_category,search_price,currency,brand_name,in_stock`n")
        for ($i = 1; $i -le 11400; $i++) {
            [void]$sbBig.Append(('https://www.awin1.com/pclick.php?p={0}&a=1&m=123932,Sony WH-1000XM{0} Wireless Headphones,{0},JB-{0},https://img.example/{0}.jpg,Audio,{1}.99,GBP,Sony,1' -f $i, (20 + ($i % 50))) + "`n")
        }
        $bigGz = Join-Path $bigArch 'AWIN_123932_114093.csv.gz'
        $fs = [System.IO.File]::Create($bigGz)
        $gz = New-Object System.IO.Compression.GZipStream($fs, [System.IO.Compression.CompressionMode]::Compress)
        $bytes = [System.Text.Encoding]::UTF8.GetBytes($sbBig.ToString())
        $gz.Write($bytes, 0, $bytes.Length); $gz.Close(); $fs.Close()
        $execBefore = ([regex]::Matches((Calls), '--file')).Count
        Check ((Run-Cf @('-Step', 'import', '-Archive', $bigArch, '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ TGW IMPORT')) -eq 13) 'cloudflare import of 91,200 rows written without -PaidPlan: stops (exit 13)'
        Check (([regex]::Matches((Calls), '--file')).Count -eq $execBefore) 'cloudflare import stopped by the free-plan limit: loads nothing'
        Check ((Run-Cf @('-Step', 'import', '-Archive', $bigArch, '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ TGW IMPORT', '-PaidPlan')) -eq 0) 'cloudflare import with -PaidPlan: exit 0'
        Check (([regex]::Matches((Calls), '--file')).Count -gt $execBefore) 'cloudflare import with -PaidPlan: loads the files'
        $deploysBefore = ([regex]::Matches((Calls), 'wrangler deploy')).Count
        Check ((Run-Cf @('-Step', 'domain')) -eq 0) 'cloudflare domain without -Apply: exit 0'
        Check (([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore -and -not ([System.IO.File]::ReadAllText($cfg) -match '(?m)^\s*"routes"\s*:')) 'cloudflare domain without -Apply: changes nothing'
        Check ((Run-Cf @('-Step', 'domain', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ TGW DOMAIN', '-NoHttpCheck')) -eq 0) 'cloudflare domain with approval: exit 0'
        $cfgNow = [System.IO.File]::ReadAllText($cfg)
        Check ($cfgNow.Contains('"pattern": "technologygearworld.com", "custom_domain": true') -and $cfgNow.Contains('"pattern": "www.technologygearworld.com", "custom_domain": true') -and $cfgNow.Contains($fakeDb)) 'cloudflare domain: config has both custom domains and keeps the database id'
        Check (@(Get-ChildItem -LiteralPath $cfWork -Filter 'wrangler.jsonc.before-domain-*').Count -eq 1) 'cloudflare domain: old config saved first'
        Check (([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore + 1) 'cloudflare domain: deploys once'
        Check ((Run-Cf @('-Step', 'domain', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ TGW DOMAIN', '-NoHttpCheck')) -eq 0 -and ([regex]::Matches([System.IO.File]::ReadAllText($cfg), '(?m)^\s*"routes"\s*:')).Count -eq 1) 'cloudflare domain twice: routes added only once'
        $deploysBefore = ([regex]::Matches((Calls), 'wrangler deploy')).Count
        Check ((Run-Cf @('-Step', 'update', '-Apply', '-Approve', 'wrong')) -eq 1 -and ([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore) 'cloudflare update with wrong phrase: no deploy'
        Check ((Run-Cf @('-Step', 'update', '-Apply', '-Approve', 'egkrino tgw update', '-NoHttpCheck')) -eq 0 -and ([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore + 1) 'cloudflare update with approval: deploys once'
        Check ((Calls) -match ('wrangler deploy --var GW_COMMIT:' + ('ab' * 20))) 'L156: the deploy writes its version into the Worker (--var GW_COMMIT)'
        # L156: a version that does not contain the live one is refused before the phrase is used: nothing is deployed.
        $gBefore = ([regex]::Matches((Calls), 'wrangler deploy')).Count
        $env:GW_GUARD_TEST_COMPARE = 'diverged'
        Check ((Run-Cf @('-Step', 'update', '-Apply', '-Approve', 'egkrino tgw update', '-NoHttpCheck')) -eq 13 -and ([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $gBefore) 'L156: an update from a branch without the live version: refused (13), no deploy'
        $env:GW_GUARD_TEST_COMPARE = 'behind'
        Check ((Run-Cf @('-Step', 'update', '-Apply', '-Approve', 'egkrino tgw update', '-NoHttpCheck')) -eq 13 -and ([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $gBefore) 'L156: an older version than the live one: refused (13), no deploy'
        $env:GW_GUARD_TEST_COMPARE = 'error'
        Check ((Run-Cf @('-Step', 'update', '-Apply', '-Approve', 'egkrino tgw update', '-NoHttpCheck')) -eq 13 -and ([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $gBefore) 'L156: GitHub does not answer: refused (13), no deploy'
        $env:GW_GUARD_TEST_COMPARE = 'ahead'
        $env:GW_GUARD_TEST_LIVE = 'technologygearworld.com=error'
        Check ((Run-Cf @('-Step', 'update', '-Apply', '-Approve', 'egkrino tgw update', '-NoHttpCheck')) -eq 13 -and ([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $gBefore) 'L156: the live version cannot be read: refused (13), no deploy'
        $env:GW_GUARD_TEST_LIVE = 'technologygearworld.com=' + ('ab' * 20)
        $env:GW_GUARD_TEST_COMPARE = 'diverged'
        Check ((Run-Cf @('-Step', 'update', '-Apply', '-Approve', 'egkrino tgw update', '-NoHttpCheck')) -eq 0 -and ([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $gBefore + 1) 'L156: the same version as the live one again: allowed (GitHub not asked)'
        $env:GW_GUARD_TEST_LIVE = '*=none'
        $env:GW_GUARD_TEST_COMPARE = 'ahead'
        $deploysBefore = ([regex]::Matches((Calls), 'wrangler deploy')).Count
        # F04 (lessons L106): the live config ends with workers.dev and the preview URLs off. A config from before (on) is
        # changed by the update step, after a copy of it; a preview on a live site is refused (it would publish live).
        $cfgT = Join-Path $cfWork 'wrangler.jsonc'
        $tNow = [System.IO.File]::ReadAllText($cfgT)
        Check ($tNow -match '"workers_dev"\s*:\s*false' -and $tNow -match '"preview_urls"\s*:\s*false') 'tgw cloudflare domain: workers.dev and the preview URLs off in the live config (F04)'
        [System.IO.File]::WriteAllText($cfgT, (($tNow -replace '"workers_dev"\s*:\s*false', '"workers_dev": true') -replace '\r?\n\s*"preview_urls"\s*:\s*false,', ''), (New-Object System.Text.UTF8Encoding($false)))
        $dBefore = ([regex]::Matches((Calls), 'wrangler deploy')).Count
        Check ((Run-Cf @('-Step', 'update', '-Apply', '-Approve', 'egkrino tgw update', '-NoHttpCheck')) -eq 0 -and ([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $dBefore + 1) 'tgw cloudflare update (old config with workers.dev on): deploys once'
        $tAfter = [System.IO.File]::ReadAllText($cfgT)
        Check ($tAfter -match '"workers_dev"\s*:\s*false' -and $tAfter -match '"preview_urls"\s*:\s*false' -and $tAfter.Contains('custom_domain')) 'tgw cloudflare update: workers.dev and the preview URLs switched off, domains kept (F04)'
        Check (@(Get-ChildItem -LiteralPath $cfWork -Filter 'wrangler.jsonc.before-no-test-address-*').Count -eq 1) 'tgw cloudflare update: the old config was copied first (rollback)'
        $dBefore = ([regex]::Matches((Calls), 'wrangler deploy')).Count
        Check ((Run-Cf @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ TGW PREVIEW')) -eq 8 -and ([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $dBefore) 'tgw cloudflare preview on a live site: refused, nothing published'
        $reports = @(Get-ChildItem -LiteralPath $cfOut -Filter 'TGW_CLOUDFLARE_*.txt' -ErrorAction SilentlyContinue)
        Check ($reports.Count -ge 6) 'cloudflare: a report for every run'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 5b. agw-cloudflare.ps1 (Car Gear World, same steps as TGW) with a fake wrangler (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'agw-cloudflare.ps1 (fake wrangler)'
    $cfTool = Join-Path (Join-Path $repo 'tools') 'agw-cloudflare.ps1'
    $state = Join-Path $work 'acf-state'
    $cfWork = Join-Path $work 'acf-work'
    $cfOut = Join-Path $work 'acf-out'
    $cfBin = Join-Path $work 'acf-bin'
    New-Item -ItemType Directory -Path $state, $cfBin -Force | Out-Null
    $fakeDb = [guid]::NewGuid().ToString()
    $fakeAcct = [guid]::NewGuid().ToString('N')
    $fakeBookmark = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    $fakeNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /C:"d1 list" >nul && goto d1list',
        'echo %* | findstr /C:"d1 create" >nul && goto d1create',
        'echo %* | findstr /C:"migrations apply" >nul && goto ok',
        'echo %* | findstr /C:"time-travel info" >nul && goto ttinfo',
        'echo %* | findstr /C:"--command" >nul && goto query',
        'echo %* | findstr /C:"d1 execute" >nul && goto ok',
        'echo %* | findstr /C:" deploy" >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'if defined GW_FAKE_NOLOGIN goto nologin',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        ('echo ^| Test Account ^| ' + $fakeAcct + ' ^|'),
        'exit /b 0',
        ':nologin',
        'echo You are not authenticated. Please run wrangler login.',
        'exit /b 1',
        ':d1list',
        'if not defined GW_FAKE_FLAKY goto d1listreal',
        'if exist "%GW_FAKE_STATE%\flaky.txt" goto d1listreal',
        'echo flaky > "%GW_FAKE_STATE%\flaky.txt"',
        'echo X [ERROR] fetch failed',
        'exit /b 1',
        ':d1listreal',
        'if exist "%GW_FAKE_STATE%\db.txt" goto d1listyes',
        'echo []',
        'exit /b 0',
        ':d1listyes',
        ('echo [{"uuid":"' + $fakeDb + '","name":"car-gear-world"}]'),
        'exit /b 0',
        ':d1create',
        'echo created > "%GW_FAKE_STATE%\db.txt"',
        'echo Successfully created DB',
        'exit /b 0',
        ':ttinfo',
        ('echo The current bookmark is ' + $fakeBookmark),
        'exit /b 0',
        ':query',
        'echo [{"results":[{"category_slug":"audio","n":1}],"success":true}]',
        'exit /b 0',
        ':deploy',
        'echo Uploaded car-gear-world',
        'echo   https://car-gear-world.example-test.workers.dev',
        'exit /b 0',
        ':ok',
        'echo OK',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $cfBin 'npx.cmd'), $fakeNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $cfBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $state
    $calls = Join-Path $state 'calls.log'
    function Run-Cf([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $cfTool, '-WorkDir', $cfWork, '-OutDir', $cfOut, '-SkipInstall', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function Calls { if (Test-Path -LiteralPath $calls) { return [System.IO.File]::ReadAllText($calls) } else { return '' } }
    try {
        $env:GW_FAKE_NOLOGIN = '1'
        Check ((Run-Cf @('-Step', 'check')) -eq 4) 'agw cloudflare: not logged in gives exit 4'
        Remove-Item Env:\GW_FAKE_NOLOGIN
        $lastReport = @(Get-ChildItem -LiteralPath $cfOut -Filter 'AGW_CLOUDFLARE_CHECK_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)
        Check ($lastReport.Count -eq 1 -and ([System.IO.File]::ReadAllText($lastReport[0].FullName)).Contains('not authenticated')) 'agw cloudflare: report shows the wrangler output'
        $env:GW_FAKE_FLAKY = '1'
        Check ((Run-Cf @('-Step', 'check')) -eq 0) 'agw cloudflare: one network error is retried'
        Remove-Item Env:\GW_FAKE_FLAKY
        Check (([regex]::Matches((Calls), 'd1 list')).Count -eq 2) 'agw cloudflare: the D1 list was read twice'
        Check ((Run-Cf @('-Step', 'check')) -eq 0) 'agw cloudflare check: exit 0'
        Check (-not ((Calls) -match 'd1 create|deploy|execute|migrations')) 'agw cloudflare check: only reads'
        Check ((Run-Cf @('-Step', 'd1')) -eq 0) 'agw cloudflare d1 without -Apply: exit 0'
        Check (-not ((Calls) -match 'd1 create')) 'agw cloudflare d1 without -Apply: creates nothing'
        Check ((Run-Cf @('-Step', 'd1', '-Apply', '-Approve', 'yes please')) -eq 1) 'agw cloudflare d1 with wrong phrase: stops'
        Check (-not ((Calls) -match 'd1 create')) 'agw cloudflare d1 with wrong phrase: creates nothing'
        Check ((Run-Cf @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ AGW PREVIEW')) -eq 8) 'agw cloudflare preview before d1: refused'
        Check ((Run-Cf @('-Step', 'd1', '-Apply', '-Approve', 'egkrino agw d1')) -eq 0) 'agw cloudflare d1 with approval (Latin form): exit 0'
        $c = Calls
        Check ($c -match 'd1 create car-gear-world' -and $c -match 'migrations apply car-gear-world --remote') 'agw cloudflare d1: creates the database and its tables'
        $cfg = Join-Path $cfWork 'wrangler.jsonc'
        Check ((Test-Path -LiteralPath $cfg) -and ([System.IO.File]::ReadAllText($cfg)).Contains($fakeDb)) 'agw cloudflare d1: local wrangler.jsonc has the database id'
        Check ((Run-Cf @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ AGW PREVIEW')) -eq 0) 'agw cloudflare preview with approval: exit 0'
        Check ((Calls) -match '(?m)wrangler deploy') 'agw cloudflare preview: deploys'
        Check (@(Get-ChildItem -LiteralPath (Join-Path $cfWork 'deploy') -Recurse -Filter 'promos.js' -ErrorAction SilentlyContinue).Count -ge 1) 'agw cloudflare preview: the deploy copy has promos/ (the site config imports it)'
        Check (-not ((Calls) -match 'routes|custom_domain|cargearworld\.com')) 'agw cloudflare preview: no custom domain'
        Check ((Run-Cf @('-Step', 'import', '-Archive', $arch)) -eq 0) 'agw cloudflare import without -Apply: exit 0'
        Check (-not ((Calls) -match 'd1 execute .*--file')) 'agw cloudflare import without -Apply: loads nothing'
        Check ((Run-Cf @('-Step', 'import', '-Archive', $arch, '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ AGW IMPORT')) -eq 0) 'agw cloudflare import with approval: exit 0'
        $c = Calls
        $iBackup = $c.IndexOf('time-travel info')
        $iExec = $c.IndexOf('--file')
        Check ($iBackup -ge 0 -and $iExec -gt $iBackup) 'agw cloudflare import: restore point before loading'
        $notes = @(Get-ChildItem -LiteralPath (Join-Path $cfWork 'backups') -Filter '*.txt' -ErrorAction SilentlyContinue)
        Check ($notes.Count -eq 1 -and ([System.IO.File]::ReadAllText($notes[0].FullName)).Contains($fakeBookmark)) 'agw cloudflare import: restore point written with the bookmark'
        $deploysBefore = ([regex]::Matches((Calls), 'wrangler deploy')).Count
        Check ((Run-Cf @('-Step', 'domain')) -eq 0) 'agw cloudflare domain without -Apply: exit 0'
        Check (([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore -and -not ([System.IO.File]::ReadAllText($cfg) -match '(?m)^\s*"routes"\s*:')) 'agw cloudflare domain without -Apply: changes nothing'
        Check ((Run-Cf @('-Step', 'domain', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ AGW DOMAIN', '-NoHttpCheck')) -eq 0) 'agw cloudflare domain with approval: exit 0'
        $cfgNow = [System.IO.File]::ReadAllText($cfg)
        Check ($cfgNow.Contains('"pattern": "cargearworld.com", "custom_domain": true') -and $cfgNow.Contains('"pattern": "www.cargearworld.com", "custom_domain": true') -and $cfgNow.Contains($fakeDb)) 'agw cloudflare domain: config has both custom domains and keeps the database id'
        Check (@(Get-ChildItem -LiteralPath $cfWork -Filter 'wrangler.jsonc.before-domain-*').Count -eq 1) 'agw cloudflare domain: old config saved first'
        Check (([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore + 1) 'agw cloudflare domain: deploys once'
        Check ((Run-Cf @('-Step', 'domain', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ AGW DOMAIN', '-NoHttpCheck')) -eq 0 -and ([regex]::Matches([System.IO.File]::ReadAllText($cfg), '(?m)^\s*"routes"\s*:')).Count -eq 1) 'agw cloudflare domain twice: routes added only once'
        $deploysBefore = ([regex]::Matches((Calls), 'wrangler deploy')).Count
        Check ((Run-Cf @('-Step', 'update', '-Apply', '-Approve', 'wrong')) -eq 1 -and ([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore) 'agw cloudflare update with wrong phrase: no deploy'
        Check ((Run-Cf @('-Step', 'update', '-Apply', '-Approve', 'egkrino agw update', '-NoHttpCheck')) -eq 0 -and ([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore + 1) 'agw cloudflare update with approval: deploys once'
        $reports = @(Get-ChildItem -LiteralPath $cfOut -Filter 'AGW_CLOUDFLARE_*.txt' -ErrorAction SilentlyContinue)
        Check ($reports.Count -ge 6) 'agw cloudflare: a report for every run'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 5c. vgw-cloudflare.ps1 (Travel Gear World, same steps as the car site) with a fake wrangler (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'vgw-cloudflare.ps1 (fake wrangler)'
    $cfTool = Join-Path (Join-Path $repo 'tools') 'vgw-cloudflare.ps1'
    $state = Join-Path $work 'vcf-state'
    $cfWork = Join-Path $work 'vcf-work'
    $cfOut = Join-Path $work 'vcf-out'
    $cfBin = Join-Path $work 'vcf-bin'
    New-Item -ItemType Directory -Path $state, $cfBin -Force | Out-Null
    $fakeDb = [guid]::NewGuid().ToString()
    $fakeAcct = [guid]::NewGuid().ToString('N')
    $fakeBookmark = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    $fakeNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /C:"d1 list" >nul && goto d1list',
        'echo %* | findstr /C:"d1 create" >nul && goto d1create',
        'echo %* | findstr /C:"migrations apply" >nul && goto ok',
        'echo %* | findstr /C:"time-travel info" >nul && goto ttinfo',
        'echo %* | findstr /C:"--command" >nul && goto query',
        'echo %* | findstr /C:"d1 execute" >nul && goto ok',
        'echo %* | findstr /C:" deploy" >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'if defined GW_FAKE_NOLOGIN goto nologin',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        ('echo ^| Test Account ^| ' + $fakeAcct + ' ^|'),
        'exit /b 0',
        ':nologin',
        'echo You are not authenticated. Please run wrangler login.',
        'exit /b 1',
        ':d1list',
        'if not defined GW_FAKE_FLAKY goto d1listreal',
        'if exist "%GW_FAKE_STATE%\flaky.txt" goto d1listreal',
        'echo flaky > "%GW_FAKE_STATE%\flaky.txt"',
        'echo X [ERROR] fetch failed',
        'exit /b 1',
        ':d1listreal',
        'if exist "%GW_FAKE_STATE%\db.txt" goto d1listyes',
        'echo []',
        'exit /b 0',
        ':d1listyes',
        ('echo [{"uuid":"' + $fakeDb + '","name":"travel-gear-world"}]'),
        'exit /b 0',
        ':d1create',
        'echo created > "%GW_FAKE_STATE%\db.txt"',
        'echo Successfully created DB',
        'exit /b 0',
        ':ttinfo',
        ('echo The current bookmark is ' + $fakeBookmark),
        'exit /b 0',
        ':query',
        'echo [{"results":[{"category_slug":"audio","n":1}],"success":true}]',
        'exit /b 0',
        ':deploy',
        'echo Uploaded travel-gear-world',
        'echo   https://travel-gear-world.example-test.workers.dev',
        'exit /b 0',
        ':ok',
        'echo OK',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $cfBin 'npx.cmd'), $fakeNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $cfBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $state
    $calls = Join-Path $state 'calls.log'
    function Run-Cf([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $cfTool, '-WorkDir', $cfWork, '-OutDir', $cfOut, '-SkipInstall', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function Calls { if (Test-Path -LiteralPath $calls) { return [System.IO.File]::ReadAllText($calls) } else { return '' } }
    try {
        $env:GW_FAKE_NOLOGIN = '1'
        Check ((Run-Cf @('-Step', 'check')) -eq 4) 'vgw cloudflare: not logged in gives exit 4'
        Remove-Item Env:\GW_FAKE_NOLOGIN
        $lastReport = @(Get-ChildItem -LiteralPath $cfOut -Filter 'VGW_CLOUDFLARE_CHECK_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)
        Check ($lastReport.Count -eq 1 -and ([System.IO.File]::ReadAllText($lastReport[0].FullName)).Contains('not authenticated')) 'vgw cloudflare: report shows the wrangler output'
        $env:GW_FAKE_FLAKY = '1'
        Check ((Run-Cf @('-Step', 'check')) -eq 0) 'vgw cloudflare: one network error is retried'
        Remove-Item Env:\GW_FAKE_FLAKY
        Check (([regex]::Matches((Calls), 'd1 list')).Count -eq 2) 'vgw cloudflare: the D1 list was read twice'
        Check ((Run-Cf @('-Step', 'check')) -eq 0) 'vgw cloudflare check: exit 0'
        Check (-not ((Calls) -match 'd1 create|deploy|execute|migrations')) 'vgw cloudflare check: only reads'
        Check ((Run-Cf @('-Step', 'd1')) -eq 0) 'vgw cloudflare d1 without -Apply: exit 0'
        Check (-not ((Calls) -match 'd1 create')) 'vgw cloudflare d1 without -Apply: creates nothing'
        Check ((Run-Cf @('-Step', 'd1', '-Apply', '-Approve', 'yes please')) -eq 1) 'vgw cloudflare d1 with wrong phrase: stops'
        Check (-not ((Calls) -match 'd1 create')) 'vgw cloudflare d1 with wrong phrase: creates nothing'
        Check ((Run-Cf @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ VGW PREVIEW')) -eq 8) 'vgw cloudflare preview before d1: refused'
        Check ((Run-Cf @('-Step', 'd1', '-Apply', '-Approve', 'egkrino vgw d1')) -eq 0) 'vgw cloudflare d1 with approval (Latin form): exit 0'
        $c = Calls
        Check ($c -match 'd1 create travel-gear-world' -and $c -match 'migrations apply travel-gear-world --remote') 'vgw cloudflare d1: creates the database and its tables'
        $cfg = Join-Path $cfWork 'wrangler.jsonc'
        Check ((Test-Path -LiteralPath $cfg) -and ([System.IO.File]::ReadAllText($cfg)).Contains($fakeDb)) 'vgw cloudflare d1: local wrangler.jsonc has the database id'
        Check ((Run-Cf @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ VGW PREVIEW')) -eq 0) 'vgw cloudflare preview with approval: exit 0'
        Check ((Calls) -match '(?m)wrangler deploy') 'vgw cloudflare preview: deploys'
        Check (@(Get-ChildItem -LiteralPath (Join-Path $cfWork 'deploy') -Recurse -Filter 'promos.js' -ErrorAction SilentlyContinue).Count -ge 1) 'vgw cloudflare preview: the deploy copy has promos/ (the site config imports it)'
        Check (-not ((Calls) -match 'routes|custom_domain|travelgearworld\.com')) 'vgw cloudflare preview: no custom domain'
        Check ((Run-Cf @('-Step', 'import', '-Archive', $arch)) -eq 0) 'vgw cloudflare import without -Apply: exit 0'
        Check (-not ((Calls) -match 'd1 execute .*--file')) 'vgw cloudflare import without -Apply: loads nothing'
        Check ((Run-Cf @('-Step', 'import', '-Archive', $arch, '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ VGW IMPORT')) -eq 0) 'vgw cloudflare import with approval: exit 0'
        $c = Calls
        $iBackup = $c.IndexOf('time-travel info')
        $iExec = $c.IndexOf('--file')
        Check ($iBackup -ge 0 -and $iExec -gt $iBackup) 'vgw cloudflare import: restore point before loading'
        $notes = @(Get-ChildItem -LiteralPath (Join-Path $cfWork 'backups') -Filter '*.txt' -ErrorAction SilentlyContinue)
        Check ($notes.Count -eq 1 -and ([System.IO.File]::ReadAllText($notes[0].FullName)).Contains($fakeBookmark)) 'vgw cloudflare import: restore point written with the bookmark'
        $deploysBefore = ([regex]::Matches((Calls), 'wrangler deploy')).Count
        Check ((Run-Cf @('-Step', 'domain')) -eq 0) 'vgw cloudflare domain without -Apply: exit 0'
        Check (([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore -and -not ([System.IO.File]::ReadAllText($cfg) -match '(?m)^\s*"routes"\s*:')) 'vgw cloudflare domain without -Apply: changes nothing'
        Check ((Run-Cf @('-Step', 'domain', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ VGW DOMAIN', '-NoHttpCheck')) -eq 0) 'vgw cloudflare domain with approval: exit 0'
        $cfgNow = [System.IO.File]::ReadAllText($cfg)
        Check ($cfgNow.Contains('"pattern": "travelgearworld.com", "custom_domain": true') -and $cfgNow.Contains('"pattern": "www.travelgearworld.com", "custom_domain": true') -and $cfgNow.Contains($fakeDb)) 'vgw cloudflare domain: config has both custom domains and keeps the database id'
        Check (@(Get-ChildItem -LiteralPath $cfWork -Filter 'wrangler.jsonc.before-domain-*').Count -eq 1) 'vgw cloudflare domain: old config saved first'
        Check (([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore + 1) 'vgw cloudflare domain: deploys once'
        Check ((Run-Cf @('-Step', 'domain', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ VGW DOMAIN', '-NoHttpCheck')) -eq 0 -and ([regex]::Matches([System.IO.File]::ReadAllText($cfg), '(?m)^\s*"routes"\s*:')).Count -eq 1) 'vgw cloudflare domain twice: routes added only once'
        $deploysBefore = ([regex]::Matches((Calls), 'wrangler deploy')).Count
        Check ((Run-Cf @('-Step', 'update', '-Apply', '-Approve', 'wrong')) -eq 1 -and ([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore) 'vgw cloudflare update with wrong phrase: no deploy'
        Check ((Run-Cf @('-Step', 'update', '-Apply', '-Approve', 'egkrino vgw update', '-NoHttpCheck')) -eq 0 -and ([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore + 1) 'vgw cloudflare update with approval: deploys once'
        $reports = @(Get-ChildItem -LiteralPath $cfOut -Filter 'VGW_CLOUDFLARE_*.txt' -ErrorAction SilentlyContinue)
        Check ($reports.Count -ge 6) 'vgw cloudflare: a report for every run'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 5d. sgw-cloudflare.ps1 (Sporty Gear World, same steps as the travel site) with a fake wrangler (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'sgw-cloudflare.ps1 (fake wrangler)'
    $cfTool = Join-Path (Join-Path $repo 'tools') 'sgw-cloudflare.ps1'
    $state = Join-Path $work 'scf-state'
    $cfWork = Join-Path $work 'scf-work'
    $cfOut = Join-Path $work 'scf-out'
    $cfBin = Join-Path $work 'scf-bin'
    New-Item -ItemType Directory -Path $state, $cfBin -Force | Out-Null
    $fakeDb = [guid]::NewGuid().ToString()
    $fakeAcct = [guid]::NewGuid().ToString('N')
    $fakeBookmark = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    $fakeNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /C:"d1 list" >nul && goto d1list',
        'echo %* | findstr /C:"d1 create" >nul && goto d1create',
        'echo %* | findstr /C:"migrations apply" >nul && goto ok',
        'echo %* | findstr /C:"time-travel info" >nul && goto ttinfo',
        'echo %* | findstr /C:"--command" >nul && goto query',
        'echo %* | findstr /C:"d1 execute" >nul && goto ok',
        'echo %* | findstr /C:" deploy" >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'if defined GW_FAKE_NOLOGIN goto nologin',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        ('echo ^| Test Account ^| ' + $fakeAcct + ' ^|'),
        'exit /b 0',
        ':nologin',
        'echo You are not authenticated. Please run wrangler login.',
        'exit /b 1',
        ':d1list',
        'if not defined GW_FAKE_FLAKY goto d1listreal',
        'if exist "%GW_FAKE_STATE%\flaky.txt" goto d1listreal',
        'echo flaky > "%GW_FAKE_STATE%\flaky.txt"',
        'echo X [ERROR] fetch failed',
        'exit /b 1',
        ':d1listreal',
        'if exist "%GW_FAKE_STATE%\db.txt" goto d1listyes',
        'echo []',
        'exit /b 0',
        ':d1listyes',
        ('echo [{"uuid":"' + $fakeDb + '","name":"sporty-gear-world"}]'),
        'exit /b 0',
        ':d1create',
        'echo created > "%GW_FAKE_STATE%\db.txt"',
        'echo Successfully created DB',
        'exit /b 0',
        ':ttinfo',
        ('echo The current bookmark is ' + $fakeBookmark),
        'exit /b 0',
        ':query',
        'echo [{"results":[{"category_slug":"audio","n":1}],"success":true}]',
        'exit /b 0',
        ':deploy',
        'echo Uploaded sporty-gear-world',
        'echo   https://sporty-gear-world.example-test.workers.dev',
        'exit /b 0',
        ':ok',
        'echo OK',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $cfBin 'npx.cmd'), $fakeNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $cfBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $state
    $calls = Join-Path $state 'calls.log'
    function Run-Cf([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $cfTool, '-WorkDir', $cfWork, '-OutDir', $cfOut, '-SkipInstall', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function Calls { if (Test-Path -LiteralPath $calls) { return [System.IO.File]::ReadAllText($calls) } else { return '' } }
    try {
        $env:GW_FAKE_NOLOGIN = '1'
        Check ((Run-Cf @('-Step', 'check')) -eq 4) 'sgw cloudflare: not logged in gives exit 4'
        Remove-Item Env:\GW_FAKE_NOLOGIN
        $lastReport = @(Get-ChildItem -LiteralPath $cfOut -Filter 'SGW_CLOUDFLARE_CHECK_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)
        Check ($lastReport.Count -eq 1 -and ([System.IO.File]::ReadAllText($lastReport[0].FullName)).Contains('not authenticated')) 'sgw cloudflare: report shows the wrangler output'
        $env:GW_FAKE_FLAKY = '1'
        Check ((Run-Cf @('-Step', 'check')) -eq 0) 'sgw cloudflare: one network error is retried'
        Remove-Item Env:\GW_FAKE_FLAKY
        Check (([regex]::Matches((Calls), 'd1 list')).Count -eq 2) 'sgw cloudflare: the D1 list was read twice'
        Check ((Run-Cf @('-Step', 'check')) -eq 0) 'sgw cloudflare check: exit 0'
        Check (-not ((Calls) -match 'd1 create|deploy|execute|migrations')) 'sgw cloudflare check: only reads'
        Check ((Run-Cf @('-Step', 'd1')) -eq 0) 'sgw cloudflare d1 without -Apply: exit 0'
        Check (-not ((Calls) -match 'd1 create')) 'sgw cloudflare d1 without -Apply: creates nothing'
        Check ((Run-Cf @('-Step', 'd1', '-Apply', '-Approve', 'yes please')) -eq 1) 'sgw cloudflare d1 with wrong phrase: stops'
        Check (-not ((Calls) -match 'd1 create')) 'sgw cloudflare d1 with wrong phrase: creates nothing'
        Check ((Run-Cf @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ SGW PREVIEW')) -eq 8) 'sgw cloudflare preview before d1: refused'
        Check ((Run-Cf @('-Step', 'd1', '-Apply', '-Approve', 'egkrino sgw d1')) -eq 0) 'sgw cloudflare d1 with approval (Latin form): exit 0'
        $c = Calls
        Check ($c -match 'd1 create sporty-gear-world' -and $c -match 'migrations apply sporty-gear-world --remote') 'sgw cloudflare d1: creates the database and its tables'
        $cfg = Join-Path $cfWork 'wrangler.jsonc'
        Check ((Test-Path -LiteralPath $cfg) -and ([System.IO.File]::ReadAllText($cfg)).Contains($fakeDb)) 'sgw cloudflare d1: local wrangler.jsonc has the database id'
        Check ((Run-Cf @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ SGW PREVIEW')) -eq 0) 'sgw cloudflare preview with approval: exit 0'
        Check ((Calls) -match '(?m)wrangler deploy') 'sgw cloudflare preview: deploys'
        Check (@(Get-ChildItem -LiteralPath (Join-Path $cfWork 'deploy') -Recurse -Filter 'promos.js' -ErrorAction SilentlyContinue).Count -ge 1) 'sgw cloudflare preview: the deploy copy has promos/ (the site config imports it)'
        Check (-not ((Calls) -match 'routes|custom_domain|sportygearworld\.com')) 'sgw cloudflare preview: no custom domain'
        Check ((Run-Cf @('-Step', 'import', '-Archive', $arch)) -eq 0) 'sgw cloudflare import without -Apply: exit 0'
        Check (-not ((Calls) -match 'd1 execute .*--file')) 'sgw cloudflare import without -Apply: loads nothing'
        Check ((Run-Cf @('-Step', 'import', '-Archive', ($arch + ';' + (Join-Path $work 'no-such-folder')))) -eq 2) 'sgw cloudflare import: a missing archive folder in the list stops it'
        Check ((Run-Cf @('-Step', 'import', '-Archive', $arch, '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ SGW IMPORT')) -eq 0) 'sgw cloudflare import with approval: exit 0'
        $c = Calls
        $iBackup = $c.IndexOf('time-travel info')
        $iExec = $c.IndexOf('--file')
        Check ($iBackup -ge 0 -and $iExec -gt $iBackup) 'sgw cloudflare import: restore point before loading'
        $notes = @(Get-ChildItem -LiteralPath (Join-Path $cfWork 'backups') -Filter '*.txt' -ErrorAction SilentlyContinue)
        Check ($notes.Count -eq 1 -and ([System.IO.File]::ReadAllText($notes[0].FullName)).Contains($fakeBookmark)) 'sgw cloudflare import: restore point written with the bookmark'
        $deploysBefore = ([regex]::Matches((Calls), 'wrangler deploy')).Count
        Check ((Run-Cf @('-Step', 'domain')) -eq 0) 'sgw cloudflare domain without -Apply: exit 0'
        Check (([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore -and -not ([System.IO.File]::ReadAllText($cfg) -match '(?m)^\s*"routes"\s*:')) 'sgw cloudflare domain without -Apply: changes nothing'
        Check ((Run-Cf @('-Step', 'domain', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ SGW DOMAIN', '-NoHttpCheck')) -eq 0) 'sgw cloudflare domain with approval: exit 0'
        $cfgNow = [System.IO.File]::ReadAllText($cfg)
        Check ($cfgNow.Contains('"pattern": "sportygearworld.com", "custom_domain": true') -and $cfgNow.Contains('"pattern": "www.sportygearworld.com", "custom_domain": true') -and $cfgNow.Contains($fakeDb)) 'sgw cloudflare domain: config has both custom domains and keeps the database id'
        Check (@(Get-ChildItem -LiteralPath $cfWork -Filter 'wrangler.jsonc.before-domain-*').Count -eq 1) 'sgw cloudflare domain: old config saved first'
        Check (([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore + 1) 'sgw cloudflare domain: deploys once'
        Check ((Run-Cf @('-Step', 'domain', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ SGW DOMAIN', '-NoHttpCheck')) -eq 0 -and ([regex]::Matches([System.IO.File]::ReadAllText($cfg), '(?m)^\s*"routes"\s*:')).Count -eq 1) 'sgw cloudflare domain twice: routes added only once'
        $deploysBefore = ([regex]::Matches((Calls), 'wrangler deploy')).Count
        Check ((Run-Cf @('-Step', 'update', '-Apply', '-Approve', 'wrong')) -eq 1 -and ([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore) 'sgw cloudflare update with wrong phrase: no deploy'
        Check ((Run-Cf @('-Step', 'update', '-Apply', '-Approve', 'egkrino sgw update', '-NoHttpCheck')) -eq 0 -and ([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore + 1) 'sgw cloudflare update with approval: deploys once'
        $reports = @(Get-ChildItem -LiteralPath $cfOut -Filter 'SGW_CLOUDFLARE_*.txt' -ErrorAction SilentlyContinue)
        Check ($reports.Count -ge 6) 'sgw cloudflare: a report for every run'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 5e. bgw-cloudflare.ps1 (Biker Gear World, same steps as the sports site) with a fake wrangler (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'bgw-cloudflare.ps1 (fake wrangler)'
    $cfTool = Join-Path (Join-Path $repo 'tools') 'bgw-cloudflare.ps1'
    $state = Join-Path $work 'bcf-state'
    $cfWork = Join-Path $work 'bcf-work'
    $cfOut = Join-Path $work 'bcf-out'
    $cfBin = Join-Path $work 'bcf-bin'
    New-Item -ItemType Directory -Path $state, $cfBin -Force | Out-Null
    $fakeDb = [guid]::NewGuid().ToString()
    $fakeAcct = [guid]::NewGuid().ToString('N')
    $fakeBookmark = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    $fakeNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /C:"d1 list" >nul && goto d1list',
        'echo %* | findstr /C:"d1 create" >nul && goto d1create',
        'echo %* | findstr /C:"migrations apply" >nul && goto ok',
        'echo %* | findstr /C:"time-travel info" >nul && goto ttinfo',
        'echo %* | findstr /C:"--command" >nul && goto query',
        'echo %* | findstr /C:"d1 execute" >nul && goto ok',
        'echo %* | findstr /C:" deploy" >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'if defined GW_FAKE_NOLOGIN goto nologin',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        ('echo ^| Test Account ^| ' + $fakeAcct + ' ^|'),
        'exit /b 0',
        ':nologin',
        'echo You are not authenticated. Please run wrangler login.',
        'exit /b 1',
        ':d1list',
        'if not defined GW_FAKE_FLAKY goto d1listreal',
        'if exist "%GW_FAKE_STATE%\flaky.txt" goto d1listreal',
        'echo flaky > "%GW_FAKE_STATE%\flaky.txt"',
        'echo X [ERROR] fetch failed',
        'exit /b 1',
        ':d1listreal',
        'if exist "%GW_FAKE_STATE%\db.txt" goto d1listyes',
        'echo []',
        'exit /b 0',
        ':d1listyes',
        ('echo [{"uuid":"' + $fakeDb + '","name":"biker-gear-world"}]'),
        'exit /b 0',
        ':d1create',
        'echo created > "%GW_FAKE_STATE%\db.txt"',
        'echo Successfully created DB',
        'exit /b 0',
        ':ttinfo',
        ('echo The current bookmark is ' + $fakeBookmark),
        'exit /b 0',
        ':query',
        'echo [{"results":[{"category_slug":"audio","n":1}],"success":true}]',
        'exit /b 0',
        ':deploy',
        'echo Uploaded biker-gear-world',
        'echo   https://biker-gear-world.example-test.workers.dev',
        'exit /b 0',
        ':ok',
        'echo OK',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $cfBin 'npx.cmd'), $fakeNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $cfBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $state
    $calls = Join-Path $state 'calls.log'
    function Run-Cf([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $cfTool, '-WorkDir', $cfWork, '-OutDir', $cfOut, '-SkipInstall', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function Calls { if (Test-Path -LiteralPath $calls) { return [System.IO.File]::ReadAllText($calls) } else { return '' } }
    try {
        $env:GW_FAKE_NOLOGIN = '1'
        Check ((Run-Cf @('-Step', 'check')) -eq 4) 'bgw cloudflare: not logged in gives exit 4'
        Remove-Item Env:\GW_FAKE_NOLOGIN
        $lastReport = @(Get-ChildItem -LiteralPath $cfOut -Filter 'BGW_CLOUDFLARE_CHECK_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)
        Check ($lastReport.Count -eq 1 -and ([System.IO.File]::ReadAllText($lastReport[0].FullName)).Contains('not authenticated')) 'bgw cloudflare: report shows the wrangler output'
        $env:GW_FAKE_FLAKY = '1'
        Check ((Run-Cf @('-Step', 'check')) -eq 0) 'bgw cloudflare: one network error is retried'
        Remove-Item Env:\GW_FAKE_FLAKY
        Check (([regex]::Matches((Calls), 'd1 list')).Count -eq 2) 'bgw cloudflare: the D1 list was read twice'
        Check ((Run-Cf @('-Step', 'check')) -eq 0) 'bgw cloudflare check: exit 0'
        Check (-not ((Calls) -match 'd1 create|deploy|execute|migrations')) 'bgw cloudflare check: only reads'
        Check ((Run-Cf @('-Step', 'd1')) -eq 0) 'bgw cloudflare d1 without -Apply: exit 0'
        Check (-not ((Calls) -match 'd1 create')) 'bgw cloudflare d1 without -Apply: creates nothing'
        Check ((Run-Cf @('-Step', 'd1', '-Apply', '-Approve', 'yes please')) -eq 1) 'bgw cloudflare d1 with wrong phrase: stops'
        Check (-not ((Calls) -match 'd1 create')) 'bgw cloudflare d1 with wrong phrase: creates nothing'
        Check ((Run-Cf @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ BGW PREVIEW')) -eq 8) 'bgw cloudflare preview before d1: refused'
        Check ((Run-Cf @('-Step', 'd1', '-Apply', '-Approve', 'egkrino bgw d1')) -eq 0) 'bgw cloudflare d1 with approval (Latin form): exit 0'
        $c = Calls
        Check ($c -match 'd1 create biker-gear-world' -and $c -match 'migrations apply biker-gear-world --remote') 'bgw cloudflare d1: creates the database and its tables'
        $cfg = Join-Path $cfWork 'wrangler.jsonc'
        Check ((Test-Path -LiteralPath $cfg) -and ([System.IO.File]::ReadAllText($cfg)).Contains($fakeDb)) 'bgw cloudflare d1: local wrangler.jsonc has the database id'
        Check ((Run-Cf @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ BGW PREVIEW')) -eq 0) 'bgw cloudflare preview with approval: exit 0'
        Check ((Calls) -match '(?m)wrangler deploy') 'bgw cloudflare preview: deploys'
        Check (@(Get-ChildItem -LiteralPath (Join-Path $cfWork 'deploy') -Recurse -Filter 'promos.js' -ErrorAction SilentlyContinue).Count -ge 1) 'bgw cloudflare preview: the deploy copy has promos/ (the site config imports it)'
        Check (-not ((Calls) -match 'routes|custom_domain|bikergearworld\.com')) 'bgw cloudflare preview: no custom domain'
        Check ((Run-Cf @('-Step', 'import', '-Archive', $arch)) -eq 0) 'bgw cloudflare import without -Apply: exit 0'
        Check (-not ((Calls) -match 'd1 execute .*--file')) 'bgw cloudflare import without -Apply: loads nothing'
        Check ((Run-Cf @('-Step', 'import', '-Archive', ($arch + ';' + (Join-Path $work 'no-such-folder')))) -eq 2) 'bgw cloudflare import: a missing archive folder in the list stops it'
        Check ((Run-Cf @('-Step', 'import', '-Archive', $arch, '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ BGW IMPORT')) -eq 0) 'bgw cloudflare import with approval: exit 0'
        $c = Calls
        $iBackup = $c.IndexOf('time-travel info')
        $iExec = $c.IndexOf('--file')
        Check ($iBackup -ge 0 -and $iExec -gt $iBackup) 'bgw cloudflare import: restore point before loading'
        $notes = @(Get-ChildItem -LiteralPath (Join-Path $cfWork 'backups') -Filter '*.txt' -ErrorAction SilentlyContinue)
        Check ($notes.Count -eq 1 -and ([System.IO.File]::ReadAllText($notes[0].FullName)).Contains($fakeBookmark)) 'bgw cloudflare import: restore point written with the bookmark'
        $deploysBefore = ([regex]::Matches((Calls), 'wrangler deploy')).Count
        Check ((Run-Cf @('-Step', 'domain')) -eq 0) 'bgw cloudflare domain without -Apply: exit 0'
        Check (([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore -and -not ([System.IO.File]::ReadAllText($cfg) -match '(?m)^\s*"routes"\s*:')) 'bgw cloudflare domain without -Apply: changes nothing'
        Check ((Run-Cf @('-Step', 'domain', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ BGW DOMAIN', '-NoHttpCheck')) -eq 0) 'bgw cloudflare domain with approval: exit 0'
        $cfgNow = [System.IO.File]::ReadAllText($cfg)
        Check ($cfgNow.Contains('"pattern": "bikergearworld.com", "custom_domain": true') -and $cfgNow.Contains('"pattern": "www.bikergearworld.com", "custom_domain": true') -and $cfgNow.Contains($fakeDb)) 'bgw cloudflare domain: config has both custom domains and keeps the database id'
        Check (@(Get-ChildItem -LiteralPath $cfWork -Filter 'wrangler.jsonc.before-domain-*').Count -eq 1) 'bgw cloudflare domain: old config saved first'
        Check (([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore + 1) 'bgw cloudflare domain: deploys once'
        Check ((Run-Cf @('-Step', 'domain', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ BGW DOMAIN', '-NoHttpCheck')) -eq 0 -and ([regex]::Matches([System.IO.File]::ReadAllText($cfg), '(?m)^\s*"routes"\s*:')).Count -eq 1) 'bgw cloudflare domain twice: routes added only once'
        $deploysBefore = ([regex]::Matches((Calls), 'wrangler deploy')).Count
        Check ((Run-Cf @('-Step', 'update', '-Apply', '-Approve', 'wrong')) -eq 1 -and ([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore) 'bgw cloudflare update with wrong phrase: no deploy'
        Check ((Run-Cf @('-Step', 'update', '-Apply', '-Approve', 'egkrino bgw update', '-NoHttpCheck')) -eq 0 -and ([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore + 1) 'bgw cloudflare update with approval: deploys once'
        $reports = @(Get-ChildItem -LiteralPath $cfOut -Filter 'BGW_CLOUDFLARE_*.txt' -ErrorAction SilentlyContinue)
        Check ($reports.Count -ge 6) 'bgw cloudflare: a report for every run'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 5f. pgw-cloudflare.ps1 (Gaming Gear World, same steps as the motorbike site; the domain step also turns the test address off) with a fake wrangler (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'pgw-cloudflare.ps1 (fake wrangler)'
    $cfTool = Join-Path (Join-Path $repo 'tools') 'pgw-cloudflare.ps1'
    $state = Join-Path $work 'pcf-state'
    $cfWork = Join-Path $work 'pcf-work'
    $cfOut = Join-Path $work 'pcf-out'
    $cfBin = Join-Path $work 'pcf-bin'
    New-Item -ItemType Directory -Path $state, $cfBin -Force | Out-Null
    $fakeDb = [guid]::NewGuid().ToString()
    $fakeAcct = [guid]::NewGuid().ToString('N')
    $fakeBookmark = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    $fakeNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /C:"d1 list" >nul && goto d1list',
        'echo %* | findstr /C:"d1 create" >nul && goto d1create',
        'echo %* | findstr /C:"migrations apply" >nul && goto ok',
        'echo %* | findstr /C:"time-travel info" >nul && goto ttinfo',
        'echo %* | findstr /C:"--command" >nul && goto query',
        'echo %* | findstr /C:"d1 execute" >nul && goto ok',
        'echo %* | findstr /C:" deploy" >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'if defined GW_FAKE_NOLOGIN goto nologin',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        ('echo ^| Test Account ^| ' + $fakeAcct + ' ^|'),
        'exit /b 0',
        ':nologin',
        'echo You are not authenticated. Please run wrangler login.',
        'exit /b 1',
        ':d1list',
        'if not defined GW_FAKE_FLAKY goto d1listreal',
        'if exist "%GW_FAKE_STATE%\flaky.txt" goto d1listreal',
        'echo flaky > "%GW_FAKE_STATE%\flaky.txt"',
        'echo X [ERROR] fetch failed',
        'exit /b 1',
        ':d1listreal',
        'if exist "%GW_FAKE_STATE%\db.txt" goto d1listyes',
        'echo []',
        'exit /b 0',
        ':d1listyes',
        ('echo [{"uuid":"' + $fakeDb + '","name":"gaming-gear-world"}]'),
        'exit /b 0',
        ':d1create',
        'echo created > "%GW_FAKE_STATE%\db.txt"',
        'echo Successfully created DB',
        'exit /b 0',
        ':ttinfo',
        ('echo The current bookmark is ' + $fakeBookmark),
        'exit /b 0',
        ':query',
        'echo [{"results":[{"category_slug":"audio","n":1}],"success":true}]',
        'exit /b 0',
        ':deploy',
        'echo Uploaded gaming-gear-world',
        'echo   https://gaming-gear-world.example-test.workers.dev',
        'exit /b 0',
        ':ok',
        'echo OK',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $cfBin 'npx.cmd'), $fakeNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $cfBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $state
    $calls = Join-Path $state 'calls.log'
    function Run-Cf([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $cfTool, '-WorkDir', $cfWork, '-OutDir', $cfOut, '-SkipInstall', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function Calls { if (Test-Path -LiteralPath $calls) { return [System.IO.File]::ReadAllText($calls) } else { return '' } }
    try {
        $env:GW_FAKE_NOLOGIN = '1'
        Check ((Run-Cf @('-Step', 'check')) -eq 4) 'pgw cloudflare: not logged in gives exit 4'
        Remove-Item Env:\GW_FAKE_NOLOGIN
        $lastReport = @(Get-ChildItem -LiteralPath $cfOut -Filter 'PGW_CLOUDFLARE_CHECK_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)
        Check ($lastReport.Count -eq 1 -and ([System.IO.File]::ReadAllText($lastReport[0].FullName)).Contains('not authenticated')) 'pgw cloudflare: report shows the wrangler output'
        $env:GW_FAKE_FLAKY = '1'
        Check ((Run-Cf @('-Step', 'check')) -eq 0) 'pgw cloudflare: one network error is retried'
        Remove-Item Env:\GW_FAKE_FLAKY
        Check (([regex]::Matches((Calls), 'd1 list')).Count -eq 2) 'pgw cloudflare: the D1 list was read twice'
        Check ((Run-Cf @('-Step', 'check')) -eq 0) 'pgw cloudflare check: exit 0'
        Check (-not ((Calls) -match 'd1 create|deploy|execute|migrations')) 'pgw cloudflare check: only reads'
        Check ((Run-Cf @('-Step', 'd1')) -eq 0) 'pgw cloudflare d1 without -Apply: exit 0'
        Check (-not ((Calls) -match 'd1 create')) 'pgw cloudflare d1 without -Apply: creates nothing'
        Check ((Run-Cf @('-Step', 'd1', '-Apply', '-Approve', 'yes please')) -eq 1) 'pgw cloudflare d1 with wrong phrase: stops'
        Check (-not ((Calls) -match 'd1 create')) 'pgw cloudflare d1 with wrong phrase: creates nothing'
        Check ((Run-Cf @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ PGW PREVIEW')) -eq 8) 'pgw cloudflare preview before d1: refused'
        Check ((Run-Cf @('-Step', 'd1', '-Apply', '-Approve', 'egkrino pgw d1')) -eq 0) 'pgw cloudflare d1 with approval (Latin form): exit 0'
        $c = Calls
        Check ($c -match 'd1 create gaming-gear-world' -and $c -match 'migrations apply gaming-gear-world --remote') 'pgw cloudflare d1: creates the database and its tables'
        $cfg = Join-Path $cfWork 'wrangler.jsonc'
        Check ((Test-Path -LiteralPath $cfg) -and ([System.IO.File]::ReadAllText($cfg)).Contains($fakeDb)) 'pgw cloudflare d1: local wrangler.jsonc has the database id'
        Check ((Run-Cf @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ PGW PREVIEW')) -eq 0) 'pgw cloudflare preview with approval: exit 0'
        Check ((Calls) -match '(?m)wrangler deploy') 'pgw cloudflare preview: deploys'
        Check (@(Get-ChildItem -LiteralPath (Join-Path $cfWork 'deploy') -Recurse -Filter 'promos.js' -ErrorAction SilentlyContinue).Count -ge 1) 'pgw cloudflare preview: the deploy copy has promos/ (the site config imports it)'
        Check (-not ((Calls) -match 'routes|custom_domain|gaminggearworld\.com')) 'pgw cloudflare preview: no custom domain'
        Check ((Run-Cf @('-Step', 'import', '-Archive', $arch)) -eq 0) 'pgw cloudflare import without -Apply: exit 0'
        Check (-not ((Calls) -match 'd1 execute .*--file')) 'pgw cloudflare import without -Apply: loads nothing'
        Check ((Run-Cf @('-Step', 'import', '-Archive', ($arch + ';' + (Join-Path $work 'no-such-folder')))) -eq 2) 'pgw cloudflare import: a missing archive folder in the list stops it'
        Check ((Run-Cf @('-Step', 'import', '-Archive', $arch, '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ PGW IMPORT')) -eq 0) 'pgw cloudflare import with approval: exit 0'
        $c = Calls
        $iBackup = $c.IndexOf('time-travel info')
        $iExec = $c.IndexOf('--file')
        Check ($iBackup -ge 0 -and $iExec -gt $iBackup) 'pgw cloudflare import: restore point before loading'
        $notes = @(Get-ChildItem -LiteralPath (Join-Path $cfWork 'backups') -Filter '*.txt' -ErrorAction SilentlyContinue)
        Check ($notes.Count -eq 1 -and ([System.IO.File]::ReadAllText($notes[0].FullName)).Contains($fakeBookmark)) 'pgw cloudflare import: restore point written with the bookmark'
        $deploysBefore = ([regex]::Matches((Calls), 'wrangler deploy')).Count
        Check ((Run-Cf @('-Step', 'domain')) -eq 0) 'pgw cloudflare domain without -Apply: exit 0'
        Check (([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore -and -not ([System.IO.File]::ReadAllText($cfg) -match '(?m)^\s*"routes"\s*:')) 'pgw cloudflare domain without -Apply: changes nothing'
        Check ((Run-Cf @('-Step', 'domain', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ PGW DOMAIN', '-NoHttpCheck')) -eq 0) 'pgw cloudflare domain with approval: exit 0'
        $cfgNow = [System.IO.File]::ReadAllText($cfg)
        Check ($cfgNow.Contains('"pattern": "gaminggearworld.com", "custom_domain": true') -and $cfgNow.Contains('"pattern": "www.gaminggearworld.com", "custom_domain": true') -and $cfgNow.Contains($fakeDb)) 'pgw cloudflare domain: config has both custom domains and keeps the database id'
        Check (@(Get-ChildItem -LiteralPath $cfWork -Filter 'wrangler.jsonc.before-domain-*').Count -eq 1) 'pgw cloudflare domain: old config saved first'
        Check (([System.IO.File]::ReadAllText($cfg)) -match '"workers_dev"\s*:\s*false') 'pgw cloudflare domain: the test address (*.workers.dev) is switched off in the same step'
        Check (([System.IO.File]::ReadAllText($cfg)) -match '"preview_urls"\s*:\s*false') 'pgw cloudflare domain: the preview URLs are off too (F04, L106)'
        Check (([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore + 1) 'pgw cloudflare domain: deploys once'
        Check ((Run-Cf @('-Step', 'domain', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ PGW DOMAIN', '-NoHttpCheck')) -eq 0 -and ([regex]::Matches([System.IO.File]::ReadAllText($cfg), '(?m)^\s*"routes"\s*:')).Count -eq 1) 'pgw cloudflare domain twice: routes added only once'
        $deploysBefore = ([regex]::Matches((Calls), 'wrangler deploy')).Count
        Check ((Run-Cf @('-Step', 'update', '-Apply', '-Approve', 'wrong')) -eq 1 -and ([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore) 'pgw cloudflare update with wrong phrase: no deploy'
        Check ((Run-Cf @('-Step', 'update', '-Apply', '-Approve', 'egkrino pgw update', '-NoHttpCheck')) -eq 0 -and ([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore + 1) 'pgw cloudflare update with approval: deploys once'
        $reports = @(Get-ChildItem -LiteralPath $cfOut -Filter 'PGW_CLOUDFLARE_*.txt' -ErrorAction SilentlyContinue)
        Check ($reports.Count -ge 6) 'pgw cloudflare: a report for every run'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 5g. zgw-cloudflare.ps1 (Pets Gear World, same steps as the gaming site; the domain step also turns the test address off) with a fake wrangler (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'zgw-cloudflare.ps1 (fake wrangler)'
    $cfTool = Join-Path (Join-Path $repo 'tools') 'zgw-cloudflare.ps1'
    $state = Join-Path $work 'zcf-state'
    $cfWork = Join-Path $work 'zcf-work'
    $cfOut = Join-Path $work 'zcf-out'
    $cfBin = Join-Path $work 'zcf-bin'
    New-Item -ItemType Directory -Path $state, $cfBin -Force | Out-Null
    $fakeDb = [guid]::NewGuid().ToString()
    $fakeAcct = [guid]::NewGuid().ToString('N')
    $fakeBookmark = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    $fakeNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /C:"d1 list" >nul && goto d1list',
        'echo %* | findstr /C:"d1 create" >nul && goto d1create',
        'echo %* | findstr /C:"migrations apply" >nul && goto ok',
        'echo %* | findstr /C:"time-travel info" >nul && goto ttinfo',
        'echo %* | findstr /C:"--command" >nul && goto query',
        'echo %* | findstr /C:"d1 execute" >nul && goto ok',
        'echo %* | findstr /C:" deploy" >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'if defined GW_FAKE_NOLOGIN goto nologin',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        ('echo ^| Test Account ^| ' + $fakeAcct + ' ^|'),
        'exit /b 0',
        ':nologin',
        'echo You are not authenticated. Please run wrangler login.',
        'exit /b 1',
        ':d1list',
        'if not defined GW_FAKE_FLAKY goto d1listreal',
        'if exist "%GW_FAKE_STATE%\flaky.txt" goto d1listreal',
        'echo flaky > "%GW_FAKE_STATE%\flaky.txt"',
        'echo X [ERROR] fetch failed',
        'exit /b 1',
        ':d1listreal',
        'if exist "%GW_FAKE_STATE%\db.txt" goto d1listyes',
        'echo []',
        'exit /b 0',
        ':d1listyes',
        ('echo [{"uuid":"' + $fakeDb + '","name":"pets-gear-world"}]'),
        'exit /b 0',
        ':d1create',
        'echo created > "%GW_FAKE_STATE%\db.txt"',
        'echo Successfully created DB',
        'exit /b 0',
        ':ttinfo',
        ('echo The current bookmark is ' + $fakeBookmark),
        'exit /b 0',
        ':query',
        'echo [{"results":[{"category_slug":"audio","n":1}],"success":true}]',
        'exit /b 0',
        ':deploy',
        'echo Uploaded pets-gear-world',
        'echo   https://pets-gear-world.example-test.workers.dev',
        'exit /b 0',
        ':ok',
        'echo OK',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $cfBin 'npx.cmd'), $fakeNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $cfBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $state
    $calls = Join-Path $state 'calls.log'
    function Run-Cf([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $cfTool, '-WorkDir', $cfWork, '-OutDir', $cfOut, '-SkipInstall', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function Calls { if (Test-Path -LiteralPath $calls) { return [System.IO.File]::ReadAllText($calls) } else { return '' } }
    try {
        $env:GW_FAKE_NOLOGIN = '1'
        Check ((Run-Cf @('-Step', 'check')) -eq 4) 'zgw cloudflare: not logged in gives exit 4'
        Remove-Item Env:\GW_FAKE_NOLOGIN
        $lastReport = @(Get-ChildItem -LiteralPath $cfOut -Filter 'ZGW_CLOUDFLARE_CHECK_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)
        Check ($lastReport.Count -eq 1 -and ([System.IO.File]::ReadAllText($lastReport[0].FullName)).Contains('not authenticated')) 'zgw cloudflare: report shows the wrangler output'
        $env:GW_FAKE_FLAKY = '1'
        Check ((Run-Cf @('-Step', 'check')) -eq 0) 'zgw cloudflare: one network error is retried'
        Remove-Item Env:\GW_FAKE_FLAKY
        Check (([regex]::Matches((Calls), 'd1 list')).Count -eq 2) 'zgw cloudflare: the D1 list was read twice'
        Check ((Run-Cf @('-Step', 'check')) -eq 0) 'zgw cloudflare check: exit 0'
        Check (-not ((Calls) -match 'd1 create|deploy|execute|migrations')) 'zgw cloudflare check: only reads'
        Check ((Run-Cf @('-Step', 'd1')) -eq 0) 'zgw cloudflare d1 without -Apply: exit 0'
        Check (-not ((Calls) -match 'd1 create')) 'zgw cloudflare d1 without -Apply: creates nothing'
        Check ((Run-Cf @('-Step', 'd1', '-Apply', '-Approve', 'yes please')) -eq 1) 'zgw cloudflare d1 with wrong phrase: stops'
        Check (-not ((Calls) -match 'd1 create')) 'zgw cloudflare d1 with wrong phrase: creates nothing'
        Check ((Run-Cf @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ZGW PREVIEW')) -eq 8) 'zgw cloudflare preview before d1: refused'
        Check ((Run-Cf @('-Step', 'd1', '-Apply', '-Approve', 'egkrino zgw d1')) -eq 0) 'zgw cloudflare d1 with approval (Latin form): exit 0'
        $c = Calls
        Check ($c -match 'd1 create pets-gear-world' -and $c -match 'migrations apply pets-gear-world --remote') 'zgw cloudflare d1: creates the database and its tables'
        $cfg = Join-Path $cfWork 'wrangler.jsonc'
        Check ((Test-Path -LiteralPath $cfg) -and ([System.IO.File]::ReadAllText($cfg)).Contains($fakeDb)) 'zgw cloudflare d1: local wrangler.jsonc has the database id'
        Check ((Run-Cf @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ZGW PREVIEW')) -eq 0) 'zgw cloudflare preview with approval: exit 0'
        Check ((Calls) -match '(?m)wrangler deploy') 'zgw cloudflare preview: deploys'
        Check (@(Get-ChildItem -LiteralPath (Join-Path $cfWork 'deploy') -Recurse -Filter 'promos.js' -ErrorAction SilentlyContinue).Count -ge 1) 'zgw cloudflare preview: the deploy copy has promos/ (the site config imports it)'
        Check (-not ((Calls) -match 'routes|custom_domain|petsgearworld\.com')) 'zgw cloudflare preview: no custom domain'
        Check ((Run-Cf @('-Step', 'import', '-Archive', $arch)) -eq 0) 'zgw cloudflare import without -Apply: exit 0'
        Check (-not ((Calls) -match 'd1 execute .*--file')) 'zgw cloudflare import without -Apply: loads nothing'
        Check ((Run-Cf @('-Step', 'import', '-Archive', ($arch + ';' + (Join-Path $work 'no-such-folder')))) -eq 2) 'zgw cloudflare import: a missing archive folder in the list stops it'
        Check ((Run-Cf @('-Step', 'import', '-Archive', $arch, '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ZGW IMPORT')) -eq 0) 'zgw cloudflare import with approval: exit 0'
        $c = Calls
        $iBackup = $c.IndexOf('time-travel info')
        $iExec = $c.IndexOf('--file')
        Check ($iBackup -ge 0 -and $iExec -gt $iBackup) 'zgw cloudflare import: restore point before loading'
        $notes = @(Get-ChildItem -LiteralPath (Join-Path $cfWork 'backups') -Filter '*.txt' -ErrorAction SilentlyContinue)
        Check ($notes.Count -eq 1 -and ([System.IO.File]::ReadAllText($notes[0].FullName)).Contains($fakeBookmark)) 'zgw cloudflare import: restore point written with the bookmark'
        $deploysBefore = ([regex]::Matches((Calls), 'wrangler deploy')).Count
        Check ((Run-Cf @('-Step', 'domain')) -eq 0) 'zgw cloudflare domain without -Apply: exit 0'
        Check (([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore -and -not ([System.IO.File]::ReadAllText($cfg) -match '(?m)^\s*"routes"\s*:')) 'zgw cloudflare domain without -Apply: changes nothing'
        Check ((Run-Cf @('-Step', 'domain', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ZGW DOMAIN', '-NoHttpCheck')) -eq 0) 'zgw cloudflare domain with approval: exit 0'
        $cfgNow = [System.IO.File]::ReadAllText($cfg)
        Check ($cfgNow.Contains('"pattern": "petsgearworld.com", "custom_domain": true') -and $cfgNow.Contains('"pattern": "www.petsgearworld.com", "custom_domain": true') -and $cfgNow.Contains($fakeDb)) 'zgw cloudflare domain: config has both custom domains and keeps the database id'
        Check (@(Get-ChildItem -LiteralPath $cfWork -Filter 'wrangler.jsonc.before-domain-*').Count -eq 1) 'zgw cloudflare domain: old config saved first'
        Check (([System.IO.File]::ReadAllText($cfg)) -match '"workers_dev"\s*:\s*false') 'zgw cloudflare domain: the test address (*.workers.dev) is switched off in the same step'
        Check (([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore + 1) 'zgw cloudflare domain: deploys once'
        Check ((Run-Cf @('-Step', 'domain', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ZGW DOMAIN', '-NoHttpCheck')) -eq 0 -and ([regex]::Matches([System.IO.File]::ReadAllText($cfg), '(?m)^\s*"routes"\s*:')).Count -eq 1) 'zgw cloudflare domain twice: routes added only once'
        $deploysBefore = ([regex]::Matches((Calls), 'wrangler deploy')).Count
        Check ((Run-Cf @('-Step', 'update', '-Apply', '-Approve', 'wrong')) -eq 1 -and ([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore) 'zgw cloudflare update with wrong phrase: no deploy'
        Check ((Run-Cf @('-Step', 'update', '-Apply', '-Approve', 'egkrino zgw update', '-NoHttpCheck')) -eq 0 -and ([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore + 1) 'zgw cloudflare update with approval: deploys once'
        # As live on 8/11/2026: the PC config of ZGW had POSTERS but no HUB (no "Get deal updates", no translation limit).
        $zFull = '"services": [{ "binding": "HUB", "service": "gear-world-hub" }, { "binding": "POSTERS", "service": "gear-world-posters" }, { "binding": "PRICES", "service": "gear-world-prices" }],'
        $zText = [System.IO.File]::ReadAllText($cfg)
        Check ($zText.Contains($zFull)) 'zgw cloudflare: the config made from the template has HUB, POSTERS and PRICES'
        [System.IO.File]::WriteAllText($cfg, $zText.Replace($zFull, '"services": [{ "binding": "POSTERS", "service": "gear-world-posters" }],'), (New-Object System.Text.UTF8Encoding($false)))
        Check ((Run-Cf @('-Step', 'update')) -eq 0 -and ([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore + 1 -and -not ([System.IO.File]::ReadAllText($cfg)).Contains('gear-world-hub')) 'zgw cloudflare update without -Apply: HUB missing, nothing changes'
        $zPlan = @(Get-ChildItem -LiteralPath $cfOut -Filter 'ZGW_CLOUDFLARE_UPDATE_*.txt' | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        Check ($zPlan.Count -eq 1 -and ([System.IO.File]::ReadAllText($zPlan[0].FullName)).Contains('παίρνει για πρώτη φορά το «Get deal updates»')) 'zgw cloudflare update plan: petsgearworld.com gets "Get deal updates" for the first time'
        Check (([System.IO.File]::ReadAllText($zPlan[0].FullName)).Contains('Η σύνδεση PRICES (gear-world-prices) λείπει')) 'zgw cloudflare update plan: says PRICES (price history) will be added'
        Check ((Run-Cf @('-Step', 'update', '-Apply', '-Approve', 'egkrino zgw update', '-NoHttpCheck')) -eq 0 -and ([regex]::Matches((Calls), 'wrangler deploy')).Count -eq $deploysBefore + 2) 'zgw cloudflare update (config without HUB): deploys once'
        $zAfter = [System.IO.File]::ReadAllText($cfg)
        $zBind = @(Get-ChildItem -LiteralPath $cfWork -Filter 'wrangler.jsonc.before-bindings-*')
        Check ($zAfter.Contains('{ "binding": "HUB", "service": "gear-world-hub" }') -and $zAfter.Contains('gear-world-posters') -and $zAfter -match '"workers_dev"\s*:\s*false' -and $zBind.Count -eq 1 -and -not ([System.IO.File]::ReadAllText($zBind[0].FullName)).Contains('gear-world-hub')) 'zgw cloudflare update: HUB added after a copy of the config, POSTERS and the rest kept (L106)'
        Check (([regex]::Matches($zAfter, '"PRICES"')).Count -eq 1 -and -not ([System.IO.File]::ReadAllText($zBind[0].FullName)).Contains('gear-world-prices')) 'zgw cloudflare update: PRICES (price history, gear-world-prices) added once in the same step, after the same copy'
        Check ((Run-Cf @('-Step', 'update', '-Apply', '-Approve', 'egkrino zgw update', '-NoHttpCheck')) -eq 0 -and @(Get-ChildItem -LiteralPath $cfWork -Filter 'wrangler.jsonc.before-bindings-*').Count -eq 1) 'zgw cloudflare update again: HUB already there, no new copy'
        $reports = @(Get-ChildItem -LiteralPath $cfOut -Filter 'ZGW_CLOUDFLARE_*.txt' -ErrorAction SilentlyContinue)
        Check ($reports.Count -ge 6) 'zgw cloudflare: a report for every run'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 6. gwh-tgw-link.ps1 with a fake hub folder and a fake wrangler (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'gwh-tgw-link.ps1 (fake hub, fake wrangler)'
    $hubTool = Join-Path $repo 'tools\gwh-tgw-link.ps1'
    $hub = Join-Path $work 'hub'
    $hubState = Join-Path $work 'hub-state'
    $hubBin = Join-Path $work 'hub-bin'
    $hubOut = Join-Path $work 'hub-out'
    New-Item -ItemType Directory -Path $hubState, $hubBin -Force | Out-Null
    & node (Join-Path $repo 'tests\fixtures\make-hub-fixture.mjs') $hub
    $hubBookmark = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    $hubFake = @(
        '@echo off',
        'echo %* >> "%GW_HUB_STATE%\calls.log"',
        'echo %* | findstr /C:"time-travel info" >nul && goto tt',
        'echo %* | findstr /C:"--command" >nul && goto sites',
        'echo %* | findstr /C:"--file" >nul && goto ok',
        'echo %* | findstr /C:"deployments list" >nul && goto deps',
        'echo %* | findstr /C:" deploy" >nul && goto ok',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':tt',
        ('echo The current bookmark is ' + $hubBookmark),
        'exit /b 0',
        ':sites',
        'echo [{"results":[{"site_key":"GGW","domain":"gardengearworld.com","priority":60,"is_active":1}],"success":true}]',
        'exit /b 0',
        ':deps',
        'echo []',
        'exit /b 0',
        ':ok',
        'echo OK',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $hubBin 'npx.cmd'), $hubFake + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $hubBin + ';' + $oldPath
    $env:GW_HUB_STATE = $hubState
    $hubCalls = Join-Path $hubState 'calls.log'
    $indexPath = Join-Path $hub 'public\index.html'
    function Run-Hub([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $hubTool, '-HubDir', $hub, '-OutDir', $hubOut, '-SkipOnline', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function HubCalls { if (Test-Path -LiteralPath $hubCalls) { return [System.IO.File]::ReadAllText($hubCalls) } else { return '' } }
    try {
        $before = [System.IO.File]::ReadAllText($indexPath)
        Check ((Run-Hub @()) -eq 0) 'hub link check: exit 0'
        Check ([System.IO.File]::ReadAllText($indexPath) -eq $before -and -not ((HubCalls) -match ' deploy|--file')) 'hub link check: changes nothing'
        Check ((Run-Hub @('-Apply', '-Approve', 'yes')) -eq 1 -and [System.IO.File]::ReadAllText($indexPath) -eq $before) 'hub link wrong phrase: changes nothing'
        Check ((Run-Hub @('-Apply', '-Approve', 'EGKRINO TGW HUB LINK')) -eq 0) 'hub link with approval: exit 0'
        $after = [System.IO.File]::ReadAllText($indexPath)
        Check ($after.Contains('https://technologygearworld.com/') -and (Test-Path -LiteralPath (Join-Path $hub 'public\hub-tgw.jpg'))) 'hub link: card and photo added'
        $c = HubCalls
        $iT = $c.IndexOf('time-travel info'); $iD = $c.IndexOf(' deploy'); $iF = $c.IndexOf('--file')
        Check ($iT -ge 0 -and $iD -gt $iT -and $iF -gt $iD) 'hub link: restore point, then deploy, then D1 row'
        $rb = @(Get-ChildItem -LiteralPath (Join-Path $hub 'backups') -Recurse -Filter 'ROLLBACK.txt')
        Check ($rb.Count -eq 1 -and ([System.IO.File]::ReadAllText($rb[0].FullName)).Contains($hubBookmark) -and (Test-Path -LiteralPath (Join-Path $rb[0].DirectoryName 'index.html'))) 'hub link: backup and rollback written first'
        $sqlFile = @(Get-ChildItem -LiteralPath (Join-Path $hub 'backups') -Recurse -Filter 'add-tgw-site.sql')
        Check ($sqlFile.Count -eq 1 -and ([System.IO.File]::ReadAllText($sqlFile[0].FullName)).Contains('INSERT OR IGNORE INTO sites')) 'hub link: D1 row can never be added twice'
        Check ((Run-Hub @()) -eq 0 -and [System.IO.File]::ReadAllText($indexPath) -eq $after) 'hub link second check: files stay the same'
        $broken = Join-Path $work 'hub-broken'
        & node (Join-Path $repo 'tests\fixtures\make-hub-fixture.mjs') $broken
        $bi = Join-Path $broken 'public\index.html'
        [System.IO.File]::WriteAllText($bi, ([System.IO.File]::ReadAllText($bi)).Replace('data-world="GGW"', 'data-world="XXX"'))
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $hubTool, '-HubDir', $broken, '-OutDir', $hubOut, '-SkipOnline', '-NoClipboard', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ TGW HUB LINK')
        & $exe @all | Out-Null
        Check ($LASTEXITCODE -eq 6 -and -not ([System.IO.File]::ReadAllText($bi)).Contains('TGW')) 'hub link: unexpected hub files change nothing'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_HUB_STATE -ErrorAction SilentlyContinue
    }
}

# 6b. gwh-agw-link.ps1 (Car Gear World as the 8th hub card) on a fake hub that already has TGW
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'gwh-agw-link.ps1 (fake hub with TGW, fake wrangler)'
    $aHubTool = Join-Path $repo 'tools\gwh-agw-link.ps1'
    $aHub = Join-Path $work 'ahub'
    $aState = Join-Path $work 'ahub-state'
    $aBin = Join-Path $work 'ahub-bin'
    $aOut = Join-Path $work 'ahub-out'
    New-Item -ItemType Directory -Path $aState, $aBin -Force | Out-Null
    & node (Join-Path $repo 'tests\fixtures\make-hub-fixture.mjs') $aHub
    & node (Join-Path $repo 'tools\gwh-tgw-link.mjs') --hub $aHub --write | Out-Null
    $aBookmark = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    $aFake = @(
        '@echo off',
        'echo %* >> "%GW_AHUB_STATE%\calls.log"',
        'echo %* | findstr /C:"time-travel info" >nul && goto tt',
        'echo %* | findstr /C:"--command" >nul && goto sites',
        'echo %* | findstr /C:"--file" >nul && goto ok',
        'echo %* | findstr /C:"deployments list" >nul && goto deps',
        'echo %* | findstr /C:" deploy" >nul && goto ok',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':tt',
        ('echo The current bookmark is ' + $aBookmark),
        'exit /b 0',
        ':sites',
        'echo [{"results":[{"site_key":"TGW","domain":"technologygearworld.com","priority":70,"is_active":1}],"success":true}]',
        'exit /b 0',
        ':deps',
        'echo []',
        'exit /b 0',
        ':ok',
        'echo OK',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $aBin 'npx.cmd'), $aFake + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $aBin + ';' + $oldPath
    $env:GW_AHUB_STATE = $aState
    $aCalls = Join-Path $aState 'calls.log'
    $aIndex = Join-Path $aHub 'public\index.html'
    function Run-AHub([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $aHubTool, '-HubDir', $aHub, '-OutDir', $aOut, '-SkipOnline', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function AHubCalls { if (Test-Path -LiteralPath $aCalls) { return [System.IO.File]::ReadAllText($aCalls) } else { return '' } }
    try {
        $before = [System.IO.File]::ReadAllText($aIndex)
        Check ($before.Contains('data-world="TGW"')) 'agw hub link: fake hub has the TGW card'
        Check ((Run-AHub @()) -eq 0 -and [System.IO.File]::ReadAllText($aIndex) -eq $before -and -not ((AHubCalls) -match ' deploy|--file')) 'agw hub link check: changes nothing'
        Check ((Run-AHub @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ TGW HUB LINK')) -eq 1 -and [System.IO.File]::ReadAllText($aIndex) -eq $before) 'agw hub link: the TGW phrase is not accepted'
        Check ((Run-AHub @('-Apply', '-Approve', 'EGKRINO AGW HUB LINK')) -eq 0) 'agw hub link with approval: exit 0'
        $after = [System.IO.File]::ReadAllText($aIndex)
        Check ($after.Contains('https://cargearworld.com/') -and (Test-Path -LiteralPath (Join-Path $aHub 'public\hub-agw.jpg'))) 'agw hub link: card and photo added'
        $c = AHubCalls
        $iT = $c.IndexOf('time-travel info'); $iD = $c.IndexOf(' deploy'); $iF = $c.IndexOf('--file')
        Check ($iT -ge 0 -and $iD -gt $iT -and $iF -gt $iD) 'agw hub link: restore point, then deploy, then D1 row'
        $sqlFile = @(Get-ChildItem -LiteralPath (Join-Path $aHub 'backups') -Recurse -Filter 'add-agw-site.sql')
        Check ($sqlFile.Count -eq 1 -and ([System.IO.File]::ReadAllText($sqlFile[0].FullName)).Contains("'AGW', 'Car Gear World', 'cargearworld.com'")) 'agw hub link: D1 row for AGW'
        Check ((Run-AHub @()) -eq 0 -and [System.IO.File]::ReadAllText($aIndex) -eq $after) 'agw hub link second check: files stay the same'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_AHUB_STATE -ErrorAction SilentlyContinue
    }
}

# 6c. gwh-vgw-link.ps1 (Travel Gear World as the 9th hub card) on a fake hub that already has TGW and AGW
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'gwh-vgw-link.ps1 (fake hub with TGW and AGW, fake wrangler)'
    $aHubTool = Join-Path $repo 'tools\gwh-vgw-link.ps1'
    $aHub = Join-Path $work 'vhub'
    $aState = Join-Path $work 'vhub-state'
    $aBin = Join-Path $work 'vhub-bin'
    $aOut = Join-Path $work 'vhub-out'
    New-Item -ItemType Directory -Path $aState, $aBin -Force | Out-Null
    & node (Join-Path $repo 'tests\fixtures\make-hub-fixture.mjs') $aHub
    & node (Join-Path $repo 'tools\gwh-tgw-link.mjs') --hub $aHub --write | Out-Null
    & node (Join-Path $repo 'tools\gwh-agw-link.mjs') --hub $aHub --write | Out-Null
    $aBookmark = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    $aFake = @(
        '@echo off',
        'echo %* >> "%GW_VHUB_STATE%\calls.log"',
        'echo %* | findstr /C:"time-travel info" >nul && goto tt',
        'echo %* | findstr /C:"--command" >nul && goto sites',
        'echo %* | findstr /C:"--file" >nul && goto ok',
        'echo %* | findstr /C:"deployments list" >nul && goto deps',
        'echo %* | findstr /C:" deploy" >nul && goto ok',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':tt',
        ('echo The current bookmark is ' + $aBookmark),
        'exit /b 0',
        ':sites',
        'echo [{"results":[{"site_key":"TGW","domain":"technologygearworld.com","priority":70,"is_active":1}],"success":true}]',
        'exit /b 0',
        ':deps',
        'echo []',
        'exit /b 0',
        ':ok',
        'echo OK',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $aBin 'npx.cmd'), $aFake + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $aBin + ';' + $oldPath
    $env:GW_VHUB_STATE = $aState
    $aCalls = Join-Path $aState 'calls.log'
    $aIndex = Join-Path $aHub 'public\index.html'
    function Run-VHub([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $aHubTool, '-HubDir', $aHub, '-OutDir', $aOut, '-SkipOnline', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function VHubCalls { if (Test-Path -LiteralPath $aCalls) { return [System.IO.File]::ReadAllText($aCalls) } else { return '' } }
    try {
        $before = [System.IO.File]::ReadAllText($aIndex)
        Check ($before.Contains('data-world="AGW"')) 'vgw hub link: fake hub has the AGW card'
        Check ((Run-VHub @()) -eq 0 -and [System.IO.File]::ReadAllText($aIndex) -eq $before -and -not ((VHubCalls) -match ' deploy|--file')) 'vgw hub link check: changes nothing'
        Check ((Run-VHub @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ AGW HUB LINK')) -eq 1 -and [System.IO.File]::ReadAllText($aIndex) -eq $before) 'vgw hub link: the AGW phrase is not accepted'
        Check ((Run-VHub @('-Apply', '-Approve', 'EGKRINO VGW HUB LINK')) -eq 0) 'vgw hub link with approval: exit 0'
        $after = [System.IO.File]::ReadAllText($aIndex)
        Check ($after.Contains('https://travelgearworld.com/') -and (Test-Path -LiteralPath (Join-Path $aHub 'public\hub-vgw.jpg'))) 'vgw hub link: card and photo added'
        $c = VHubCalls
        $iT = $c.IndexOf('time-travel info'); $iD = $c.IndexOf(' deploy'); $iF = $c.IndexOf('--file')
        Check ($iT -ge 0 -and $iD -gt $iT -and $iF -gt $iD) 'vgw hub link: restore point, then deploy, then D1 row'
        $sqlFile = @(Get-ChildItem -LiteralPath (Join-Path $aHub 'backups') -Recurse -Filter 'add-vgw-site.sql')
        Check ($sqlFile.Count -eq 1 -and ([System.IO.File]::ReadAllText($sqlFile[0].FullName)).Contains("'VGW', 'Travel Gear World', 'travelgearworld.com'")) 'vgw hub link: D1 row for VGW'
        Check ((Run-VHub @()) -eq 0 -and [System.IO.File]::ReadAllText($aIndex) -eq $after) 'vgw hub link second check: files stay the same'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_VHUB_STATE -ErrorAction SilentlyContinue
    }
}

# 6d. gwh-sgw-link.ps1 (Sporty Gear World as the 10th hub card) on a fake hub that already has TGW, AGW and VGW
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'gwh-sgw-link.ps1 (fake hub with TGW, AGW and VGW, fake wrangler)'
    $aHubTool = Join-Path $repo 'tools\gwh-sgw-link.ps1'
    $aHub = Join-Path $work 'shub'
    $aState = Join-Path $work 'shub-state'
    $aBin = Join-Path $work 'shub-bin'
    $aOut = Join-Path $work 'shub-out'
    New-Item -ItemType Directory -Path $aState, $aBin -Force | Out-Null
    & node (Join-Path $repo 'tests\fixtures\make-hub-fixture.mjs') $aHub
    & node (Join-Path $repo 'tools\gwh-tgw-link.mjs') --hub $aHub --write | Out-Null
    & node (Join-Path $repo 'tools\gwh-agw-link.mjs') --hub $aHub --write | Out-Null
    & node (Join-Path $repo 'tools\gwh-vgw-link.mjs') --hub $aHub --write | Out-Null
    $aBookmark = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    $aFake = @(
        '@echo off',
        'echo %* >> "%GW_SHUB_STATE%\calls.log"',
        'echo %* | findstr /C:"time-travel info" >nul && goto tt',
        'echo %* | findstr /C:"--command" >nul && goto sites',
        'echo %* | findstr /C:"--file" >nul && goto ok',
        'echo %* | findstr /C:"deployments list" >nul && goto deps',
        'echo %* | findstr /C:" deploy" >nul && goto ok',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':tt',
        ('echo The current bookmark is ' + $aBookmark),
        'exit /b 0',
        ':sites',
        'echo [{"results":[{"site_key":"TGW","domain":"technologygearworld.com","priority":70,"is_active":1}],"success":true}]',
        'exit /b 0',
        ':deps',
        'echo []',
        'exit /b 0',
        ':ok',
        'echo OK',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $aBin 'npx.cmd'), $aFake + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $aBin + ';' + $oldPath
    $env:GW_SHUB_STATE = $aState
    $aCalls = Join-Path $aState 'calls.log'
    $aIndex = Join-Path $aHub 'public\index.html'
    function Run-SHub([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $aHubTool, '-HubDir', $aHub, '-OutDir', $aOut, '-SkipOnline', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function SHubCalls { if (Test-Path -LiteralPath $aCalls) { return [System.IO.File]::ReadAllText($aCalls) } else { return '' } }
    try {
        $before = [System.IO.File]::ReadAllText($aIndex)
        Check ($before.Contains('data-world="VGW"')) 'sgw hub link: fake hub has the VGW card'
        Check ((Run-SHub @()) -eq 0 -and [System.IO.File]::ReadAllText($aIndex) -eq $before -and -not ((SHubCalls) -match ' deploy|--file')) 'sgw hub link check: changes nothing'
        Check ((Run-SHub @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ VGW HUB LINK')) -eq 1 -and [System.IO.File]::ReadAllText($aIndex) -eq $before) 'sgw hub link: the VGW phrase is not accepted'
        Check ((Run-SHub @('-Apply', '-Approve', 'EGKRINO SGW HUB LINK')) -eq 0) 'sgw hub link with approval: exit 0'
        $after = [System.IO.File]::ReadAllText($aIndex)
        Check ($after.Contains('https://sportygearworld.com/') -and (Test-Path -LiteralPath (Join-Path $aHub 'public\hub-sgw.jpg'))) 'sgw hub link: card and photo added'
        $c = SHubCalls
        $iT = $c.IndexOf('time-travel info'); $iD = $c.IndexOf(' deploy'); $iF = $c.IndexOf('--file')
        Check ($iT -ge 0 -and $iD -gt $iT -and $iF -gt $iD) 'sgw hub link: restore point, then deploy, then D1 row'
        $sqlFile = @(Get-ChildItem -LiteralPath (Join-Path $aHub 'backups') -Recurse -Filter 'add-sgw-site.sql')
        Check ($sqlFile.Count -eq 1 -and ([System.IO.File]::ReadAllText($sqlFile[0].FullName)).Contains("'SGW', 'Sporty Gear World', 'sportygearworld.com'")) 'sgw hub link: D1 row for SGW'
        Check ((Run-SHub @()) -eq 0 -and [System.IO.File]::ReadAllText($aIndex) -eq $after) 'sgw hub link second check: files stay the same'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_SHUB_STATE -ErrorAction SilentlyContinue
    }
}

# 7. ggw-engine.ps1 with a fake wrangler (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'ggw-engine.ps1 (fake wrangler)'
    $gTool = Join-Path (Join-Path $repo 'tools') 'ggw-engine.ps1'
    $gState = Join-Path $work 'ggw-state'
    $gWork = Join-Path $work 'ggw-work'
    $gOut = Join-Path $work 'ggw-out'
    $gBin = Join-Path $work 'ggw-bin'
    $gOld = Join-Path $work 'ggw-old-site'
    New-Item -ItemType Directory -Path $gState, $gBin -Force | Out-Null
    $gDb = [guid]::NewGuid().ToString()
    $gVer = [guid]::NewGuid().ToString()
    $gNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /C:"d1 list" >nul && goto d1list',
        'echo %* | findstr /C:"--command" >nul && goto query',
        'echo %* | findstr /C:"deployments list" >nul && goto deployments',
        'echo %* | findstr /C:" delete " >nul && goto delete',
        'echo %* | findstr /C:" deploy" >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        'exit /b 0',
        ':d1list',
        ('echo [{"uuid":"' + $gDb + '","name":"garden-gear-world"},{"uuid":"x","name":"other-site"}]'),
        'exit /b 0',
        ':query',
        'echo [{"results":[{"site_category":"Garden Tools","retailer":"Tooled Up","n":5,"awin":0}],"success":true}]',
        'exit /b 0',
        ':deployments',
        ('echo Version(s):  (100%%) ' + $gVer),
        'exit /b 0',
        ':delete',
        'echo Successfully deleted garden-gear-world-preview',
        'exit /b 0',
        ':deploy',
        'echo Uploaded garden-gear-world',
        'echo   https://garden-gear-world-preview.example-test.workers.dev',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $gBin 'npx.cmd'), $gNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $gBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $gState
    $gCalls = Join-Path $gState 'calls.log'
    function Run-G([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $gTool, '-WorkDir', $gWork, '-OldSiteDir', $gOld, '-OutDir', $gOut, '-SkipInstall', '-NoClipboard', '-NoHttpCheck') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function GCalls { if (Test-Path -LiteralPath $gCalls) { return [System.IO.File]::ReadAllText($gCalls) } else { return '' } }
    function GDeploys { return ([regex]::Matches((GCalls), 'wrangler deploy --config')).Count }
    try {
        Check ((Run-G @('-Step', 'check')) -eq 0) 'ggw check: exit 0'
        $c = GCalls
        Check ($c -match 'd1 execute garden-gear-world --remote --json --command "SELECT ' -and $c -match 'deployments list --name garden-gear-world') 'ggw check: reads products and the live version'
        Check ((GDeploys) -eq 0 -and -not ($c -match 'delete|rollback|INSERT|UPDATE')) 'ggw check: only reads'
        $rep = @(Get-ChildItem -LiteralPath $gOut -Filter 'GGW_ENGINE_CHECK_*.txt' | Select-Object -Last 1)
        Check ($rep.Count -eq 1 -and ([System.IO.File]::ReadAllText($rep[0].FullName)).Contains($gVer)) 'ggw check: report shows the live version'
        Check ((Run-G @('-Step', 'preview')) -eq 0 -and (GDeploys) -eq 0) 'ggw preview without -Apply: no deploy'
        Check ((Run-G @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ GGW SWITCH')) -eq 1 -and (GDeploys) -eq 0) 'ggw preview with the wrong phrase: no deploy'
        Check ((Run-G @('-Step', 'preview', '-Apply', '-Approve', 'egkrino ggw preview')) -eq 0 -and (GDeploys) -eq 1) 'ggw preview with approval: deploys once'
        $pc = Join-Path $gWork 'wrangler.preview.jsonc'
        $pt = $(if (Test-Path -LiteralPath $pc) { [System.IO.File]::ReadAllText($pc) } else { '' })
        Check ($pt.Contains('"name": "garden-gear-world-preview"') -and $pt.Contains($gDb) -and $pt.Contains('"CLICK_LOG": "off"') -and -not $pt.Contains('custom_domain')) 'ggw preview: separate test Worker, same database, clicks off, no domain'
        Check ($pt.Contains('"workers_dev": true,') -and -not $pt.Contains('"workers_dev": false')) 'ggw preview: only the -preview test Worker gets a workers.dev address (F04, L106)'
        Check ((GCalls) -match 'deploy --config "[^"]*wrangler\.preview\.jsonc"') 'ggw preview: deploys the preview config'
        Check (@(Get-ChildItem -LiteralPath (Join-Path $gWork 'deploy') -Recurse -Filter 'promos.js' -ErrorAction SilentlyContinue).Count -ge 1) 'ggw preview: the deploy copy has promos/ (the site configs import it)'
        Check ((Run-G @('-Step', 'switch', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ GGW SWITCH')) -eq 11 -and (GDeploys) -eq 1) 'ggw switch without the old site code: refused, no deploy'
        Write-Utf8 (Join-Path $gOld 'worker.js') 'export default {}'
        Write-Utf8 (Join-Path $gOld 'wrangler.jsonc') '{ "name": "garden-gear-world" }'
        Write-Utf8 (Join-Path $gOld '.dev.vars') 'SECRET=never-copy'
        Write-Utf8 (Join-Path (Join-Path $gOld 'public') 'index.html') '<!doctype html>'
        Check ((Run-G @('-Step', 'switch', '-Apply', '-Approve', 'wrong')) -eq 1 -and (GDeploys) -eq 1) 'ggw switch with the wrong phrase: no deploy'
        Check ((Run-G @('-Step', 'switch', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ GGW SWITCH')) -eq 0 -and (GDeploys) -eq 2) 'ggw switch with approval: deploys once'
        $zips = @(Get-ChildItem -LiteralPath (Join-Path $gWork 'backups') -Filter 'old-ggw-site-*.zip' -ErrorAction SilentlyContinue)
        Check ($zips.Count -eq 1) 'ggw switch: old site code zipped first'
        if ($zips.Count -eq 1) {
            Add-Type -AssemblyName System.IO.Compression.FileSystem
            $z = [System.IO.Compression.ZipFile]::OpenRead($zips[0].FullName)
            $names = @($z.Entries | ForEach-Object { $_.FullName -replace '\\', '/' })
            $z.Dispose()
            Check (($names -contains 'worker.js') -and ($names -contains 'public/index.html') -and -not ($names -contains '.dev.vars')) 'ggw switch: backup has the code and site files, never .dev.vars'
        }
        $notes = @(Get-ChildItem -LiteralPath (Join-Path $gWork 'backups') -Filter 'ggw-before-switch-*.txt' -ErrorAction SilentlyContinue)
        Check ($notes.Count -eq 1 -and ([System.IO.File]::ReadAllText($notes[0].FullName)).Contains('rollback ' + $gVer)) 'ggw switch: rollback note with the old live version'
        $lc = [System.IO.File]::ReadAllText((Join-Path $gWork 'wrangler.jsonc'))
        Check ($lc.Contains('"name": "garden-gear-world"') -and $lc.Contains($gDb) -and $lc.Contains('"pattern": "gardengearworld.com", "custom_domain": true') -and $lc.Contains('"pattern": "www.gardengearworld.com", "custom_domain": true') -and $lc.Contains('"keep_vars": true') -and -not $lc.Contains('CLICK_LOG')) 'ggw switch: live config has the domains, the same database, keeps dashboard settings'
        Check ($lc.Contains('"workers_dev": false,') -and $lc.Contains('"preview_urls": false,') -and -not $lc.Contains('"workers_dev": true')) 'ggw switch: the live Worker has workers.dev and the preview URLs off (F04, L106)'
        $c = GCalls
        Check ($c.LastIndexOf('deployments list') -lt $c.LastIndexOf('deploy --config')) 'ggw switch: live version read before deploying'
        Check ((Run-G @('-Step', 'update', '-Apply', '-Approve', 'EGKRINO GGW UPDATE')) -eq 0 -and (GDeploys) -eq 3) 'ggw update with approval: deploys once'
        function GDeletes { return ([regex]::Matches((GCalls), 'wrangler delete ')).Count }
        Check ((Run-G @('-Step', 'remove-preview')) -eq 0 -and (GDeletes) -eq 0) 'ggw remove-preview without -Apply: deletes nothing'
        Check ((Run-G @('-Step', 'remove-preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ GGW SWITCH')) -eq 1 -and (GDeletes) -eq 0) 'ggw remove-preview with the wrong phrase: deletes nothing'
        Check ((Run-G @('-Step', 'remove-preview', '-Apply', '-Approve', 'egkrino ggw remove preview')) -eq 0 -and (GDeletes) -eq 1) 'ggw remove-preview with approval: one delete'
        $c = GCalls
        Check ($c -match 'wrangler delete garden-gear-world-preview\s' -and -not ($c -match 'delete garden-gear-world\s') -and (GDeploys) -eq 3) 'ggw remove-preview: only the test Worker, no deploy'
        Check (@(Get-ChildItem -LiteralPath $gOut -Filter 'GGW_ENGINE_*.txt').Count -ge 8) 'ggw: a report for every run'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 8. mgw-engine.ps1 (same tool for Men's Gear World) with a fake wrangler (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'mgw-engine.ps1 (fake wrangler)'
    $mTool = Join-Path (Join-Path $repo 'tools') 'mgw-engine.ps1'
    $mState = Join-Path $work 'mgw-state'
    $mWork = Join-Path $work 'mgw-work'
    $mOut = Join-Path $work 'mgw-out'
    $mBin = Join-Path $work 'mgw-bin'
    $mOld = Join-Path $work 'mgw-old-site'
    New-Item -ItemType Directory -Path $mState, $mBin -Force | Out-Null
    $mDb = [guid]::NewGuid().ToString()
    $mVer = [guid]::NewGuid().ToString()
    $mNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /C:"d1 list" >nul && goto d1list',
        'echo %* | findstr /C:"--command" >nul && goto query',
        'echo %* | findstr /C:"deployments list" >nul && goto deployments',
        'echo %* | findstr /C:" delete " >nul && goto delete',
        'echo %* | findstr /C:" deploy" >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        'exit /b 0',
        ':d1list',
        ('echo [{"uuid":"' + $mDb + '","name":"mens-gear-world"},{"uuid":"x","name":"other-site"}]'),
        'exit /b 0',
        ':query',
        'echo [{"results":[{"site_category":"Garden Tools","retailer":"Tooled Up","n":5,"awin":0}],"success":true}]',
        'exit /b 0',
        ':deployments',
        ('echo Version(s):  (100%%) ' + $mVer),
        'exit /b 0',
        ':delete',
        'echo Successfully deleted mens-gear-world-preview',
        'exit /b 0',
        ':deploy',
        'echo Uploaded mens-gear-world',
        'echo   https://mens-gear-world-preview.example-test.workers.dev',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $mBin 'npx.cmd'), $mNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $mBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $mState
    $mCalls = Join-Path $mState 'calls.log'
    function Run-M([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $mTool, '-WorkDir', $mWork, '-OldSiteDir', $mOld, '-OutDir', $mOut, '-SkipInstall', '-NoClipboard', '-NoHttpCheck') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function MCalls { if (Test-Path -LiteralPath $mCalls) { return [System.IO.File]::ReadAllText($mCalls) } else { return '' } }
    function MDeploys { return ([regex]::Matches((MCalls), 'wrangler deploy --config')).Count }
    try {
        Check ((Run-M @('-Step', 'check')) -eq 0) 'mgw check: exit 0'
        $c = MCalls
        Check ($c -match 'd1 execute mens-gear-world --remote --json --command "SELECT ' -and $c -match 'deployments list --name mens-gear-world') 'mgw check: reads products and the live version'
        Check ((MDeploys) -eq 0 -and -not ($c -match 'delete|rollback|INSERT|UPDATE')) 'mgw check: only reads'
        $rep = @(Get-ChildItem -LiteralPath $mOut -Filter 'MGW_ENGINE_CHECK_*.txt' | Select-Object -Last 1)
        Check ($rep.Count -eq 1 -and ([System.IO.File]::ReadAllText($rep[0].FullName)).Contains($mVer)) 'mgw check: report shows the live version'
        Check ((Run-M @('-Step', 'preview')) -eq 0 -and (MDeploys) -eq 0) 'mgw preview without -Apply: no deploy'
        Check ((Run-M @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ MGW SWITCH')) -eq 1 -and (MDeploys) -eq 0) 'mgw preview with the wrong phrase: no deploy'
        Check ((Run-M @('-Step', 'preview', '-Apply', '-Approve', 'egkrino mgw preview')) -eq 0 -and (MDeploys) -eq 1) 'mgw preview with approval: deploys once'
        $pc = Join-Path $mWork 'wrangler.preview.jsonc'
        $pt = $(if (Test-Path -LiteralPath $pc) { [System.IO.File]::ReadAllText($pc) } else { '' })
        Check ($pt.Contains('"name": "mens-gear-world-preview"') -and $pt.Contains($mDb) -and $pt.Contains('"CLICK_LOG": "off"') -and -not $pt.Contains('custom_domain')) 'mgw preview: separate test Worker, same database, clicks off, no domain'
        Check ((MCalls) -match 'deploy --config "[^"]*wrangler\.preview\.jsonc"') 'mgw preview: deploys the preview config'
        Check (@(Get-ChildItem -LiteralPath (Join-Path $mWork 'deploy') -Recurse -Filter 'promos.js' -ErrorAction SilentlyContinue).Count -ge 1) 'mgw preview: the deploy copy has promos/ (the site configs import it)'
        Check ((Run-M @('-Step', 'switch', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ MGW SWITCH')) -eq 11 -and (MDeploys) -eq 1) 'mgw switch without the old site code: refused, no deploy'
        Write-Utf8 (Join-Path $mOld 'worker.js') 'export default {}'
        Write-Utf8 (Join-Path $mOld 'wrangler.jsonc') '{ "name": "mens-gear-world" }'
        Write-Utf8 (Join-Path $mOld '.dev.vars') 'SECRET=never-copy'
        Write-Utf8 (Join-Path (Join-Path $mOld 'public') 'index.html') '<!doctype html>'
        Check ((Run-M @('-Step', 'switch', '-Apply', '-Approve', 'wrong')) -eq 1 -and (MDeploys) -eq 1) 'mgw switch with the wrong phrase: no deploy'
        Check ((Run-M @('-Step', 'switch', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ MGW SWITCH')) -eq 0 -and (MDeploys) -eq 2) 'mgw switch with approval: deploys once'
        $zips = @(Get-ChildItem -LiteralPath (Join-Path $mWork 'backups') -Filter 'old-mgw-site-*.zip' -ErrorAction SilentlyContinue)
        Check ($zips.Count -eq 1) 'mgw switch: old site code zipped first'
        if ($zips.Count -eq 1) {
            Add-Type -AssemblyName System.IO.Compression.FileSystem
            $z = [System.IO.Compression.ZipFile]::OpenRead($zips[0].FullName)
            $names = @($z.Entries | ForEach-Object { $_.FullName -replace '\\', '/' })
            $z.Dispose()
            Check (($names -contains 'worker.js') -and ($names -contains 'public/index.html') -and -not ($names -contains '.dev.vars')) 'mgw switch: backup has the code and site files, never .dev.vars'
        }
        $notes = @(Get-ChildItem -LiteralPath (Join-Path $mWork 'backups') -Filter 'mgw-before-switch-*.txt' -ErrorAction SilentlyContinue)
        Check ($notes.Count -eq 1 -and ([System.IO.File]::ReadAllText($notes[0].FullName)).Contains('rollback ' + $mVer)) 'mgw switch: rollback note with the old live version'
        $lc = [System.IO.File]::ReadAllText((Join-Path $mWork 'wrangler.jsonc'))
        Check ($lc.Contains('"name": "mens-gear-world"') -and $lc.Contains($mDb) -and $lc.Contains('"pattern": "mensgearworld.com", "custom_domain": true') -and $lc.Contains('"pattern": "www.mensgearworld.com", "custom_domain": true') -and $lc.Contains('"keep_vars": true') -and -not $lc.Contains('CLICK_LOG')) 'mgw switch: live config has the domains, the same database, keeps dashboard settings'
        $c = MCalls
        Check ($c.LastIndexOf('deployments list') -lt $c.LastIndexOf('deploy --config')) 'mgw switch: live version read before deploying'
        Check ((Run-M @('-Step', 'update', '-Apply', '-Approve', 'EGKRINO MGW UPDATE')) -eq 0 -and (MDeploys) -eq 3) 'mgw update with approval: deploys once'
        function MDeletes { return ([regex]::Matches((MCalls), 'wrangler delete ')).Count }
        Check ((Run-M @('-Step', 'remove-preview')) -eq 0 -and (MDeletes) -eq 0) 'mgw remove-preview without -Apply: deletes nothing'
        Check ((Run-M @('-Step', 'remove-preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ MGW SWITCH')) -eq 1 -and (MDeletes) -eq 0) 'mgw remove-preview with the wrong phrase: deletes nothing'
        Check ((Run-M @('-Step', 'remove-preview', '-Apply', '-Approve', 'egkrino mgw remove preview')) -eq 0 -and (MDeletes) -eq 1) 'mgw remove-preview with approval: one delete'
        $c = MCalls
        Check ($c -match 'wrangler delete mens-gear-world-preview\s' -and -not ($c -match 'delete mens-gear-world\s') -and (MDeploys) -eq 3) 'mgw remove-preview: only the test Worker, no deploy'
        Check (@(Get-ChildItem -LiteralPath $mOut -Filter 'MGW_ENGINE_*.txt').Count -ge 8) 'mgw: a report for every run'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 8b. wgw-engine.ps1 (same tool for Women's Gear World) with a fake wrangler (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'wgw-engine.ps1 (fake wrangler)'
    $wTool = Join-Path (Join-Path $repo 'tools') 'wgw-engine.ps1'
    $wState = Join-Path $work 'wgw-state'
    $wWork = Join-Path $work 'wgw-work'
    $wOut = Join-Path $work 'wgw-out'
    $wBin = Join-Path $work 'wgw-bin'
    $wOld = Join-Path $work 'wgw-old-site'
    New-Item -ItemType Directory -Path $wState, $wBin -Force | Out-Null
    $wDb = [guid]::NewGuid().ToString()
    $wVer = [guid]::NewGuid().ToString()
    $wNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /C:"d1 list" >nul && goto d1list',
        'echo %* | findstr /C:"--command" >nul && goto query',
        'echo %* | findstr /C:"deployments list" >nul && goto deployments',
        'echo %* | findstr /C:" delete " >nul && goto delete',
        'echo %* | findstr /C:" deploy" >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        'exit /b 0',
        ':d1list',
        ('echo [{"uuid":"' + $wDb + '","name":"womens-gear-world"},{"uuid":"x","name":"other-site"}]'),
        'exit /b 0',
        ':query',
        'echo [{"results":[{"site_category":"Garden Tools","retailer":"Tooled Up","n":5,"awin":0}],"success":true}]',
        'exit /b 0',
        ':deployments',
        ('echo Version(s):  (100%%) ' + $wVer),
        'exit /b 0',
        ':delete',
        'echo Successfully deleted womens-gear-world-preview',
        'exit /b 0',
        ':deploy',
        'echo Uploaded womens-gear-world',
        'echo   https://womens-gear-world-preview.example-test.workers.dev',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $wBin 'npx.cmd'), $wNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $wBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $wState
    $wCalls = Join-Path $wState 'calls.log'
    function Run-W([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $wTool, '-WorkDir', $wWork, '-OldSiteDir', $wOld, '-OutDir', $wOut, '-SkipInstall', '-NoClipboard', '-NoHttpCheck') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function WCalls { if (Test-Path -LiteralPath $wCalls) { return [System.IO.File]::ReadAllText($wCalls) } else { return '' } }
    function WDeploys { return ([regex]::Matches((WCalls), 'wrangler deploy --config')).Count }
    try {
        Check ((Run-W @('-Step', 'check')) -eq 0) 'wgw check: exit 0'
        $c = WCalls
        Check ($c -match 'd1 execute womens-gear-world --remote --json --command "SELECT ' -and $c -match 'deployments list --name womens-gear-world') 'wgw check: reads products and the live version'
        Check ((WDeploys) -eq 0 -and -not ($c -match 'delete|rollback|INSERT|UPDATE')) 'wgw check: only reads'
        $rep = @(Get-ChildItem -LiteralPath $wOut -Filter 'WGW_ENGINE_CHECK_*.txt' | Select-Object -Last 1)
        Check ($rep.Count -eq 1 -and ([System.IO.File]::ReadAllText($rep[0].FullName)).Contains($wVer)) 'wgw check: report shows the live version'
        # 10 Dec 2026 (chat 4): a retailer without Awin links is named by the network of its links, never "no commission"
        # (the fake rows have no link of a known network: "άλλο δίκτυο").
        $wRepText = $(if ($rep.Count -eq 1) { [System.IO.File]::ReadAllText($rep[0].FullName) } else { '' })
        Check ($wRepText.Contains('Tooled Up') -and $wRepText.Contains('άλλο δίκτυο') -and -not $wRepText.Contains('χωρίς προμήθεια')) 'wgw check: the report names the network of the links (no "no commission")'
        Check ((WCalls) -match 'SUM\(net = ''linkwise''\) AS linkwise' -and (WCalls) -match 'instr\(affiliate_url, ''anrdoezrs\.net/''\)') 'wgw check: the report counts the links of each network (Linkwise, CJ ...)'
        Check ((Run-W @('-Step', 'preview')) -eq 0 -and (WDeploys) -eq 0) 'wgw preview without -Apply: no deploy'
        Check ((Run-W @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ WGW SWITCH')) -eq 1 -and (WDeploys) -eq 0) 'wgw preview with the wrong phrase: no deploy'
        Check ((Run-W @('-Step', 'preview', '-Apply', '-Approve', 'egkrino wgw preview')) -eq 0 -and (WDeploys) -eq 1) 'wgw preview with approval: deploys once'
        $pc = Join-Path $wWork 'wrangler.preview.jsonc'
        $pt = $(if (Test-Path -LiteralPath $pc) { [System.IO.File]::ReadAllText($pc) } else { '' })
        Check ($pt.Contains('"name": "womens-gear-world-preview"') -and $pt.Contains($wDb) -and $pt.Contains('"CLICK_LOG": "off"') -and -not $pt.Contains('custom_domain')) 'wgw preview: separate test Worker, same database, clicks off, no domain'
        Check ((WCalls) -match 'deploy --config "[^"]*wrangler\.preview\.jsonc"') 'wgw preview: deploys the preview config'
        Check (@(Get-ChildItem -LiteralPath (Join-Path $wWork 'deploy') -Recurse -Filter 'promos.js' -ErrorAction SilentlyContinue).Count -ge 1) 'wgw preview: the deploy copy has promos/ (the site configs import it)'
        Check ((Run-W @('-Step', 'switch', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ WGW SWITCH')) -eq 11 -and (WDeploys) -eq 1) 'wgw switch without the old site code: refused, no deploy'
        Write-Utf8 (Join-Path $wOld 'worker.js') 'export default {}'
        Write-Utf8 (Join-Path $wOld 'wrangler.jsonc') '{ "name": "womens-gear-world" }'
        Write-Utf8 (Join-Path $wOld '.dev.vars') 'SECRET=never-copy'
        Write-Utf8 (Join-Path (Join-Path $wOld 'public') 'index.html') '<!doctype html>'
        Check ((Run-W @('-Step', 'switch', '-Apply', '-Approve', 'wrong')) -eq 1 -and (WDeploys) -eq 1) 'wgw switch with the wrong phrase: no deploy'
        Check ((Run-W @('-Step', 'switch', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ WGW SWITCH')) -eq 0 -and (WDeploys) -eq 2) 'wgw switch with approval: deploys once'
        $zips = @(Get-ChildItem -LiteralPath (Join-Path $wWork 'backups') -Filter 'old-wgw-site-*.zip' -ErrorAction SilentlyContinue)
        Check ($zips.Count -eq 1) 'wgw switch: old site code zipped first'
        if ($zips.Count -eq 1) {
            Add-Type -AssemblyName System.IO.Compression.FileSystem
            $z = [System.IO.Compression.ZipFile]::OpenRead($zips[0].FullName)
            $names = @($z.Entries | ForEach-Object { $_.FullName -replace '\\', '/' })
            $z.Dispose()
            Check (($names -contains 'worker.js') -and ($names -contains 'public/index.html') -and -not ($names -contains '.dev.vars')) 'wgw switch: backup has the code and site files, never .dev.vars'
        }
        $notes = @(Get-ChildItem -LiteralPath (Join-Path $wWork 'backups') -Filter 'wgw-before-switch-*.txt' -ErrorAction SilentlyContinue)
        Check ($notes.Count -eq 1 -and ([System.IO.File]::ReadAllText($notes[0].FullName)).Contains('rollback ' + $wVer)) 'wgw switch: rollback note with the old live version'
        $lc = [System.IO.File]::ReadAllText((Join-Path $wWork 'wrangler.jsonc'))
        Check ($lc.Contains('"name": "womens-gear-world"') -and $lc.Contains($wDb) -and $lc.Contains('"pattern": "womensgearworld.com", "custom_domain": true') -and $lc.Contains('"pattern": "www.womensgearworld.com", "custom_domain": true') -and $lc.Contains('"keep_vars": true') -and -not $lc.Contains('CLICK_LOG')) 'wgw switch: live config has the domains, the same database, keeps dashboard settings'
        $c = WCalls
        Check ($c.LastIndexOf('deployments list') -lt $c.LastIndexOf('deploy --config')) 'wgw switch: live version read before deploying'
        Check ((Run-W @('-Step', 'update', '-Apply', '-Approve', 'EGKRINO WGW UPDATE')) -eq 0 -and (WDeploys) -eq 3) 'wgw update with approval: deploys once'
        function WDeletes { return ([regex]::Matches((WCalls), 'wrangler delete ')).Count }
        Check ((Run-W @('-Step', 'remove-preview')) -eq 0 -and (WDeletes) -eq 0) 'wgw remove-preview without -Apply: deletes nothing'
        Check ((Run-W @('-Step', 'remove-preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ WGW SWITCH')) -eq 1 -and (WDeletes) -eq 0) 'wgw remove-preview with the wrong phrase: deletes nothing'
        Check ((Run-W @('-Step', 'remove-preview', '-Apply', '-Approve', 'egkrino wgw remove preview')) -eq 0 -and (WDeletes) -eq 1) 'wgw remove-preview with approval: one delete'
        $c = WCalls
        Check ($c -match 'wrangler delete womens-gear-world-preview\s' -and -not ($c -match 'delete womens-gear-world\s') -and (WDeploys) -eq 3) 'wgw remove-preview: only the test Worker, no deploy'
        Check (@(Get-ChildItem -LiteralPath $wOut -Filter 'WGW_ENGINE_*.txt').Count -ge 8) 'wgw: a report for every run'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 8b2. awin-feed-source.ps1 (where the feeds come from) on a fake folder
Write-Host 'awin-feed-source.ps1'
$fsRoot = Join-Path $work 'fs-home'
$fsArch = Join-Path $fsRoot 'GW_AWIN_BULK_ARCHIVE'
$fsOut = Join-Path $work 'fs-out'
New-Item -ItemType Directory -Path $fsArch, (Join-Path $fsRoot 'scripts') -Force | Out-Null
Write-Utf8 (Join-Path $fsArch 'AWIN_30645_116078.csv.gz') 'x'
$fsKey = 'a1b2c3d4e5f6a7b8c9d0a1b2c3d4e5f6'
Write-Utf8 (Join-Path (Join-Path $fsRoot 'scripts') 'get-feeds.ps1') ("`$out = 'C:\Users\x\Downloads\GW_AWIN_BULK_ARCHIVE'`nInvoke-WebRequest -Uri 'https://productdata.awin.com/datafeed/download/apikey/$fsKey/fid/116078/format/csv' -OutFile `$out`n")
& $exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path (Join-Path $repo 'tools') 'awin-feed-source.ps1') -Archive $fsArch -SearchRoot @($fsRoot) -OutDir $fsOut -NoClipboard | Out-Null
Check ($LASTEXITCODE -eq 0) 'feed source: exit code 0'
$fsRep = @(Get-ChildItem -LiteralPath $fsOut -Filter 'AWIN_FEED_SOURCE_*.txt' -ErrorAction SilentlyContinue)
if ($fsRep.Count -ge 1) {
    $fr = [System.IO.File]::ReadAllText($fsRep[0].FullName)
    Check ($fr.Contains('get-feeds.ps1')) 'feed source: finds the download script'
    Check ($fr.Contains('Αρχεία: 1')) 'feed source: counts the feed files'
    Check (-not $fr.Contains($fsKey)) 'feed source: the download key is masked'
} else { Check $false 'feed source: report written' }

# 8b3. kgw-engine.ps1 (same tool for Kids' Gear World) with a fake wrangler (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'kgw-engine.ps1 (fake wrangler)'
    $kTool = Join-Path (Join-Path $repo 'tools') 'kgw-engine.ps1'
    $kState = Join-Path $work 'kgw-state'
    $kWork = Join-Path $work 'kgw-work'
    $kOut = Join-Path $work 'kgw-out'
    $kBin = Join-Path $work 'kgw-bin'
    $kOld = Join-Path $work 'kgw-old-site'
    New-Item -ItemType Directory -Path $kState, $kBin -Force | Out-Null
    $kDb = [guid]::NewGuid().ToString()
    $kVer = [guid]::NewGuid().ToString()
    $kNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /C:"d1 list" >nul && goto d1list',
        'echo %* | findstr /C:"--command" >nul && goto query',
        'echo %* | findstr /C:"deployments list" >nul && goto deployments',
        'echo %* | findstr /C:" delete " >nul && goto delete',
        'echo %* | findstr /C:" deploy" >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        'exit /b 0',
        ':d1list',
        ('echo [{"uuid":"' + $kDb + '","name":"kids-gear-world"},{"uuid":"x","name":"other-site"}]'),
        'exit /b 0',
        ':query',
        'echo [{"results":[{"site_category":"Garden Tools","retailer":"Tooled Up","n":5,"awin":0}],"success":true}]',
        'exit /b 0',
        ':deployments',
        ('echo Version(s):  (100%%) ' + $kVer),
        'exit /b 0',
        ':delete',
        'echo Successfully deleted kids-gear-world-preview',
        'exit /b 0',
        ':deploy',
        'echo Uploaded kids-gear-world',
        'echo   https://kids-gear-world-preview.example-test.workers.dev',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $kBin 'npx.cmd'), $kNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $kBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $kState
    $kCalls = Join-Path $kState 'calls.log'
    function Run-K([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $kTool, '-WorkDir', $kWork, '-OldSiteDir', $kOld, '-OutDir', $kOut, '-SkipInstall', '-NoClipboard', '-NoHttpCheck') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function KCalls { if (Test-Path -LiteralPath $kCalls) { return [System.IO.File]::ReadAllText($kCalls) } else { return '' } }
    function KDeploys { return ([regex]::Matches((KCalls), 'wrangler deploy --config')).Count }
    try {
        Check ((Run-K @('-Step', 'check')) -eq 0) 'kgw check: exit 0'
        $c = KCalls
        Check ($c -match 'd1 execute kids-gear-world --remote --json --command "SELECT ' -and $c -match 'deployments list --name kids-gear-world') 'kgw check: reads products and the live version'
        Check ((KDeploys) -eq 0 -and -not ($c -match 'delete|rollback|INSERT|UPDATE')) 'kgw check: only reads'
        $rep = @(Get-ChildItem -LiteralPath $kOut -Filter 'KGW_ENGINE_CHECK_*.txt' | Select-Object -Last 1)
        Check ($rep.Count -eq 1 -and ([System.IO.File]::ReadAllText($rep[0].FullName)).Contains($kVer)) 'kgw check: report shows the live version'
        Check ((Run-K @('-Step', 'preview')) -eq 0 -and (KDeploys) -eq 0) 'kgw preview without -Apply: no deploy'
        Check ((Run-K @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ KGW SWITCH')) -eq 1 -and (KDeploys) -eq 0) 'kgw preview with the wrong phrase: no deploy'
        Check ((Run-K @('-Step', 'preview', '-Apply', '-Approve', 'egkrino kgw preview')) -eq 0 -and (KDeploys) -eq 1) 'kgw preview with approval: deploys once'
        $pc = Join-Path $kWork 'wrangler.preview.jsonc'
        $pt = $(if (Test-Path -LiteralPath $pc) { [System.IO.File]::ReadAllText($pc) } else { '' })
        Check ($pt.Contains('"name": "kids-gear-world-preview"') -and $pt.Contains($kDb) -and $pt.Contains('"CLICK_LOG": "off"') -and -not $pt.Contains('custom_domain')) 'kgw preview: separate test Worker, same database, clicks off, no domain'
        Check ((KCalls) -match 'deploy --config "[^"]*wrangler\.preview\.jsonc"') 'kgw preview: deploys the preview config'
        Check (@(Get-ChildItem -LiteralPath (Join-Path $kWork 'deploy') -Recurse -Filter 'promos.js' -ErrorAction SilentlyContinue).Count -ge 1) 'kgw preview: the deploy copy has promos/ (the site configs import it)'
        Check ((Run-K @('-Step', 'switch', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ KGW SWITCH')) -eq 11 -and (KDeploys) -eq 1) 'kgw switch without the old site code: refused, no deploy'
        Write-Utf8 (Join-Path $kOld 'worker.js') 'export default {}'
        Write-Utf8 (Join-Path $kOld 'wrangler.jsonc') '{ "name": "kids-gear-world" }'
        Write-Utf8 (Join-Path $kOld '.dev.vars') 'SECRET=never-copy'
        Write-Utf8 (Join-Path (Join-Path $kOld 'public') 'index.html') '<!doctype html>'
        Check ((Run-K @('-Step', 'switch', '-Apply', '-Approve', 'wrong')) -eq 1 -and (KDeploys) -eq 1) 'kgw switch with the wrong phrase: no deploy'
        Check ((Run-K @('-Step', 'switch', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ KGW SWITCH')) -eq 0 -and (KDeploys) -eq 2) 'kgw switch with approval: deploys once'
        $zips = @(Get-ChildItem -LiteralPath (Join-Path $kWork 'backups') -Filter 'old-kgw-site-*.zip' -ErrorAction SilentlyContinue)
        Check ($zips.Count -eq 1) 'kgw switch: old site code zipped first'
        if ($zips.Count -eq 1) {
            Add-Type -AssemblyName System.IO.Compression.FileSystem
            $z = [System.IO.Compression.ZipFile]::OpenRead($zips[0].FullName)
            $names = @($z.Entries | ForEach-Object { $_.FullName -replace '\\', '/' })
            $z.Dispose()
            Check (($names -contains 'worker.js') -and ($names -contains 'public/index.html') -and -not ($names -contains '.dev.vars')) 'kgw switch: backup has the code and site files, never .dev.vars'
        }
        $notes = @(Get-ChildItem -LiteralPath (Join-Path $kWork 'backups') -Filter 'kgw-before-switch-*.txt' -ErrorAction SilentlyContinue)
        Check ($notes.Count -eq 1 -and ([System.IO.File]::ReadAllText($notes[0].FullName)).Contains('rollback ' + $kVer)) 'kgw switch: rollback note with the old live version'
        $lc = [System.IO.File]::ReadAllText((Join-Path $kWork 'wrangler.jsonc'))
        Check ($lc.Contains('"name": "kids-gear-world"') -and $lc.Contains($kDb) -and $lc.Contains('"pattern": "kidsgearworld.com", "custom_domain": true') -and $lc.Contains('"pattern": "www.kidsgearworld.com", "custom_domain": true') -and $lc.Contains('"keep_vars": true') -and -not $lc.Contains('CLICK_LOG')) 'kgw switch: live config has the domains, the same database, keeps dashboard settings'
        $c = KCalls
        Check ($c.LastIndexOf('deployments list') -lt $c.LastIndexOf('deploy --config')) 'kgw switch: live version read before deploying'
        Check ((Run-K @('-Step', 'update', '-Apply', '-Approve', 'EGKRINO KGW UPDATE')) -eq 0 -and (KDeploys) -eq 3) 'kgw update with approval: deploys once'
        function KDeletes { return ([regex]::Matches((KCalls), 'wrangler delete ')).Count }
        Check ((Run-K @('-Step', 'remove-preview')) -eq 0 -and (KDeletes) -eq 0) 'kgw remove-preview without -Apply: deletes nothing'
        Check ((Run-K @('-Step', 'remove-preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ KGW SWITCH')) -eq 1 -and (KDeletes) -eq 0) 'kgw remove-preview with the wrong phrase: deletes nothing'
        Check ((Run-K @('-Step', 'remove-preview', '-Apply', '-Approve', 'egkrino kgw remove preview')) -eq 0 -and (KDeletes) -eq 1) 'kgw remove-preview with approval: one delete'
        $c = KCalls
        Check ($c -match 'wrangler delete kids-gear-world-preview\s' -and -not ($c -match 'delete kids-gear-world\s') -and (KDeploys) -eq 3) 'kgw remove-preview: only the test Worker, no deploy'
        Check (@(Get-ChildItem -LiteralPath $kOut -Filter 'KGW_ENGINE_*.txt').Count -ge 8) 'kgw: a report for every run'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 8b5. cgw-engine.ps1 (same tool for Construction Gear World) with a fake wrangler (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'cgw-engine.ps1 (fake wrangler)'
    $cTool = Join-Path (Join-Path $repo 'tools') 'cgw-engine.ps1'
    $cState = Join-Path $work 'cgw-state'
    $cWork = Join-Path $work 'cgw-work'
    $cOut = Join-Path $work 'cgw-out'
    $cBin = Join-Path $work 'cgw-bin'
    $cOld = Join-Path $work 'cgw-old-site'
    New-Item -ItemType Directory -Path $cState, $cBin -Force | Out-Null
    $cDb = [guid]::NewGuid().ToString()
    $cVer = [guid]::NewGuid().ToString()
    $cNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /C:"d1 list" >nul && goto d1list',
        'echo %* | findstr /C:"--command" >nul && goto query',
        'echo %* | findstr /C:"deployments list" >nul && goto deployments',
        'echo %* | findstr /C:" delete " >nul && goto delete',
        'echo %* | findstr /C:" deploy" >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        'exit /b 0',
        ':d1list',
        ('echo [{"uuid":"' + $cDb + '","name":"construction-gear-customers"},{"uuid":"x","name":"other-site"}]'),
        'exit /b 0',
        ':query',
        'echo [{"results":[{"site_category":"Garden Tools","retailer":"Tooled Up","n":5,"awin":0}],"success":true}]',
        'exit /b 0',
        ':deployments',
        ('echo Version(s):  (100%%) ' + $cVer),
        'exit /b 0',
        ':delete',
        'echo Successfully deleted construction-gear-uk-preview',
        'exit /b 0',
        ':deploy',
        'echo Uploaded construction-gear-uk',
        'echo   https://construction-gear-uk-preview.example-test.workers.dev',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $cBin 'npx.cmd'), $cNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $cBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $cState
    $cCalls = Join-Path $cState 'calls.log'
    function Run-C([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $cTool, '-WorkDir', $cWork, '-OldSiteDir', $cOld, '-OutDir', $cOut, '-SkipInstall', '-NoClipboard', '-NoHttpCheck') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function CCalls { if (Test-Path -LiteralPath $cCalls) { return [System.IO.File]::ReadAllText($cCalls) } else { return '' } }
    function CDeploys { return ([regex]::Matches((CCalls), 'wrangler deploy --config')).Count }
    try {
        Check ((Run-C @('-Step', 'check')) -eq 0) 'cgw check: exit 0'
        $c = CCalls
        Check ($c -match 'd1 execute construction-gear-customers --remote --json --command "SELECT ' -and $c -match 'deployments list --name construction-gear-uk') 'cgw check: reads products and the live version'
        Check ((CDeploys) -eq 0 -and -not ($c -match 'delete|rollback|INSERT|UPDATE')) 'cgw check: only reads'
        $rep = @(Get-ChildItem -LiteralPath $cOut -Filter 'CGW_ENGINE_CHECK_*.txt' | Select-Object -Last 1)
        Check ($rep.Count -eq 1 -and ([System.IO.File]::ReadAllText($rep[0].FullName)).Contains($cVer)) 'cgw check: report shows the live version'
        Check ((Run-C @('-Step', 'preview')) -eq 0 -and (CDeploys) -eq 0) 'cgw preview without -Apply: no deploy'
        Check ((Run-C @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ CGW SWITCH')) -eq 1 -and (CDeploys) -eq 0) 'cgw preview with the wrong phrase: no deploy'
        Check ((Run-C @('-Step', 'preview', '-Apply', '-Approve', 'egkrino cgw preview')) -eq 0 -and (CDeploys) -eq 1) 'cgw preview with approval: deploys once'
        $pc = Join-Path $cWork 'wrangler.preview.jsonc'
        $pt = $(if (Test-Path -LiteralPath $pc) { [System.IO.File]::ReadAllText($pc) } else { '' })
        Check ($pt.Contains('"name": "construction-gear-uk-preview"') -and $pt.Contains($cDb) -and $pt.Contains('"CLICK_LOG": "off"') -and -not $pt.Contains('custom_domain')) 'cgw preview: separate test Worker, same database, clicks off, no domain'
        Check ((CCalls) -match 'deploy --config "[^"]*wrangler\.preview\.jsonc"') 'cgw preview: deploys the preview config'
        Check (@(Get-ChildItem -LiteralPath (Join-Path $cWork 'deploy') -Recurse -Filter 'promos.js' -ErrorAction SilentlyContinue).Count -ge 1) 'cgw preview: the deploy copy has promos/ (the site configs import it)'
        Check ((Run-C @('-Step', 'switch', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ CGW SWITCH')) -eq 11 -and (CDeploys) -eq 1) 'cgw switch without the old site code: refused, no deploy'
        Write-Utf8 (Join-Path $cOld 'worker.js') 'export default {}'
        Write-Utf8 (Join-Path $cOld 'wrangler.jsonc') '{ "name": "construction-gear-uk" }'
        Write-Utf8 (Join-Path $cOld '.dev.vars') 'SECRET=never-copy'
        Write-Utf8 (Join-Path (Join-Path $cOld 'public') 'index.html') '<!doctype html>'
        Check ((Run-C @('-Step', 'switch', '-Apply', '-Approve', 'wrong')) -eq 1 -and (CDeploys) -eq 1) 'cgw switch with the wrong phrase: no deploy'
        Check ((Run-C @('-Step', 'switch', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ CGW SWITCH')) -eq 0 -and (CDeploys) -eq 2) 'cgw switch with approval: deploys once'
        $zips = @(Get-ChildItem -LiteralPath (Join-Path $cWork 'backups') -Filter 'old-cgw-site-*.zip' -ErrorAction SilentlyContinue)
        Check ($zips.Count -eq 1) 'cgw switch: old site code zipped first'
        if ($zips.Count -eq 1) {
            Add-Type -AssemblyName System.IO.Compression.FileSystem
            $z = [System.IO.Compression.ZipFile]::OpenRead($zips[0].FullName)
            $names = @($z.Entries | ForEach-Object { $_.FullName -replace '\\', '/' })
            $z.Dispose()
            Check (($names -contains 'worker.js') -and ($names -contains 'public/index.html') -and -not ($names -contains '.dev.vars')) 'cgw switch: backup has the code and site files, never .dev.vars'
        }
        $notes = @(Get-ChildItem -LiteralPath (Join-Path $cWork 'backups') -Filter 'cgw-before-switch-*.txt' -ErrorAction SilentlyContinue)
        Check ($notes.Count -eq 1 -and ([System.IO.File]::ReadAllText($notes[0].FullName)).Contains('rollback ' + $cVer)) 'cgw switch: rollback note with the old live version'
        $lc = [System.IO.File]::ReadAllText((Join-Path $cWork 'wrangler.jsonc'))
        Check ($lc.Contains('"name": "construction-gear-uk"') -and $lc.Contains($cDb) -and $lc.Contains('"pattern": "constructiongearworld.com", "custom_domain": true') -and $lc.Contains('"pattern": "www.constructiongearworld.com", "custom_domain": true') -and $lc.Contains('"keep_vars": true') -and -not $lc.Contains('CLICK_LOG')) 'cgw switch: live config has the domains, the same database, keeps dashboard settings'
        $c = CCalls
        Check ($c.LastIndexOf('deployments list') -lt $c.LastIndexOf('deploy --config')) 'cgw switch: live version read before deploying'
        Check ((Run-C @('-Step', 'update', '-Apply', '-Approve', 'EGKRINO CGW UPDATE')) -eq 0 -and (CDeploys) -eq 3) 'cgw update with approval: deploys once'
        function CDeletes { return ([regex]::Matches((CCalls), 'wrangler delete ')).Count }
        Check ((Run-C @('-Step', 'remove-preview')) -eq 0 -and (CDeletes) -eq 0) 'cgw remove-preview without -Apply: deletes nothing'
        Check ((Run-C @('-Step', 'remove-preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ CGW SWITCH')) -eq 1 -and (CDeletes) -eq 0) 'cgw remove-preview with the wrong phrase: deletes nothing'
        # A folder left by an earlier run (wrangler writes its own .wrangler there) must not block the delete (L83).
        $leftover = Join-Path (Join-Path (Join-Path $cWork 'empty-for-delete') '.wrangler') 'tmp'
        New-Item -ItemType Directory -Path $leftover -Force | Out-Null
        [System.IO.File]::WriteAllText((Join-Path $leftover 'x.txt'), 'left by wrangler')
        Check ((Run-C @('-Step', 'remove-preview', '-Apply', '-Approve', 'egkrino cgw remove preview')) -eq 0 -and (CDeletes) -eq 1) 'cgw remove-preview with approval: one delete'
        Check (@(Get-ChildItem -LiteralPath $cWork -Directory -Filter 'empty-for-delete-*').Count -eq 0) 'cgw remove-preview: its own empty folder is removed afterwards'
        $c = CCalls
        Check ($c -match 'wrangler delete construction-gear-uk-preview\s' -and -not ($c -match 'delete construction-gear-uk\s') -and (CDeploys) -eq 3) 'cgw remove-preview: only the test Worker, no deploy'
        Check (@(Get-ChildItem -LiteralPath $cOut -Filter 'CGW_ENGINE_*.txt').Count -ge 8) 'cgw: a report for every run'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 8b4. hgw-engine.ps1 (same tool for Home Gear World) with a fake wrangler (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'hgw-engine.ps1 (fake wrangler)'
    $hTool = Join-Path (Join-Path $repo 'tools') 'hgw-engine.ps1'
    $hState = Join-Path $work 'hgw-state'
    $hWork = Join-Path $work 'hgw-work'
    $hOut = Join-Path $work 'hgw-out'
    $hBin = Join-Path $work 'hgw-bin'
    $hOld = Join-Path $work 'hgw-old-site'
    New-Item -ItemType Directory -Path $hState, $hBin -Force | Out-Null
    $hDb = [guid]::NewGuid().ToString()
    $hVer = [guid]::NewGuid().ToString()
    $hNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /C:"d1 list" >nul && goto d1list',
        'echo %* | findstr /C:"--command" >nul && goto query',
        'echo %* | findstr /C:"deployments list" >nul && goto deployments',
        'echo %* | findstr /C:" delete " >nul && goto delete',
        'echo %* | findstr /C:" deploy" >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        'exit /b 0',
        ':d1list',
        ('echo [{"uuid":"' + $hDb + '","name":"home-gear-world"},{"uuid":"x","name":"other-site"}]'),
        'exit /b 0',
        ':query',
        'echo [{"results":[{"site_category":"Garden Tools","retailer":"Tooled Up","n":5,"awin":0}],"success":true}]',
        'exit /b 0',
        ':deployments',
        ('echo Version(s):  (100%%) ' + $hVer),
        'exit /b 0',
        ':delete',
        'echo Successfully deleted home-gear-world-preview',
        'exit /b 0',
        ':deploy',
        'echo Uploaded home-gear-world',
        'echo   https://home-gear-world-preview.example-test.workers.dev',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $hBin 'npx.cmd'), $hNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $hBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $hState
    $hCalls = Join-Path $hState 'calls.log'
    function Run-H([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $hTool, '-WorkDir', $hWork, '-OldSiteDir', $hOld, '-OutDir', $hOut, '-SkipInstall', '-NoClipboard', '-NoHttpCheck') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function HCalls { if (Test-Path -LiteralPath $hCalls) { return [System.IO.File]::ReadAllText($hCalls) } else { return '' } }
    function HDeploys { return ([regex]::Matches((HCalls), 'wrangler deploy --config')).Count }
    try {
        Check ((Run-H @('-Step', 'check')) -eq 0) 'hgw check: exit 0'
        $c = HCalls
        Check ($c -match 'd1 execute home-gear-world --remote --json --command "SELECT ' -and $c -match 'deployments list --name home-gear-world') 'hgw check: reads products and the live version'
        Check ((HDeploys) -eq 0 -and -not ($c -match 'delete|rollback|INSERT|UPDATE')) 'hgw check: only reads'
        $rep = @(Get-ChildItem -LiteralPath $hOut -Filter 'HGW_ENGINE_CHECK_*.txt' | Select-Object -Last 1)
        Check ($rep.Count -eq 1 -and ([System.IO.File]::ReadAllText($rep[0].FullName)).Contains($hVer)) 'hgw check: report shows the live version'
        Check ((Run-H @('-Step', 'preview')) -eq 0 -and (HDeploys) -eq 0) 'hgw preview without -Apply: no deploy'
        Check ((Run-H @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HGW SWITCH')) -eq 1 -and (HDeploys) -eq 0) 'hgw preview with the wrong phrase: no deploy'
        Check ((Run-H @('-Step', 'preview', '-Apply', '-Approve', 'egkrino hgw preview')) -eq 0 -and (HDeploys) -eq 1) 'hgw preview with approval: deploys once'
        $pc = Join-Path $hWork 'wrangler.preview.jsonc'
        $pt = $(if (Test-Path -LiteralPath $pc) { [System.IO.File]::ReadAllText($pc) } else { '' })
        Check ($pt.Contains('"name": "home-gear-world-preview"') -and $pt.Contains($hDb) -and $pt.Contains('"CLICK_LOG": "off"') -and -not $pt.Contains('custom_domain')) 'hgw preview: separate test Worker, same database, clicks off, no domain'
        Check ((HCalls) -match 'deploy --config "[^"]*wrangler\.preview\.jsonc"') 'hgw preview: deploys the preview config'
        Check (@(Get-ChildItem -LiteralPath (Join-Path $hWork 'deploy') -Recurse -Filter 'promos.js' -ErrorAction SilentlyContinue).Count -ge 1) 'hgw preview: the deploy copy has promos/ (the site configs import it)'
        Check ((Run-H @('-Step', 'switch', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HGW SWITCH')) -eq 11 -and (HDeploys) -eq 1) 'hgw switch without the old site code: refused, no deploy'
        Write-Utf8 (Join-Path $hOld 'worker.js') 'export default {}'
        Write-Utf8 (Join-Path $hOld 'wrangler.jsonc') '{ "name": "home-gear-world" }'
        Write-Utf8 (Join-Path $hOld '.dev.vars') 'SECRET=never-copy'
        Write-Utf8 (Join-Path (Join-Path $hOld 'public') 'index.html') '<!doctype html>'
        Check ((Run-H @('-Step', 'switch', '-Apply', '-Approve', 'wrong')) -eq 1 -and (HDeploys) -eq 1) 'hgw switch with the wrong phrase: no deploy'
        Check ((Run-H @('-Step', 'switch', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HGW SWITCH')) -eq 0 -and (HDeploys) -eq 2) 'hgw switch with approval: deploys once'
        $zips = @(Get-ChildItem -LiteralPath (Join-Path $hWork 'backups') -Filter 'old-hgw-site-*.zip' -ErrorAction SilentlyContinue)
        Check ($zips.Count -eq 1) 'hgw switch: old site code zipped first'
        if ($zips.Count -eq 1) {
            Add-Type -AssemblyName System.IO.Compression.FileSystem
            $z = [System.IO.Compression.ZipFile]::OpenRead($zips[0].FullName)
            $names = @($z.Entries | ForEach-Object { $_.FullName -replace '\\', '/' })
            $z.Dispose()
            Check (($names -contains 'worker.js') -and ($names -contains 'public/index.html') -and -not ($names -contains '.dev.vars')) 'hgw switch: backup has the code and site files, never .dev.vars'
        }
        $notes = @(Get-ChildItem -LiteralPath (Join-Path $hWork 'backups') -Filter 'hgw-before-switch-*.txt' -ErrorAction SilentlyContinue)
        Check ($notes.Count -eq 1 -and ([System.IO.File]::ReadAllText($notes[0].FullName)).Contains('rollback ' + $hVer)) 'hgw switch: rollback note with the old live version'
        $lc = [System.IO.File]::ReadAllText((Join-Path $hWork 'wrangler.jsonc'))
        Check ($lc.Contains('"name": "home-gear-world"') -and $lc.Contains($hDb) -and $lc.Contains('"pattern": "homegearworld.com", "custom_domain": true') -and $lc.Contains('"pattern": "www.homegearworld.com", "custom_domain": true') -and $lc.Contains('"keep_vars": true') -and -not $lc.Contains('CLICK_LOG')) 'hgw switch: live config has the domains, the same database, keeps dashboard settings'
        $c = HCalls
        Check ($c.LastIndexOf('deployments list') -lt $c.LastIndexOf('deploy --config')) 'hgw switch: live version read before deploying'
        Check ((Run-H @('-Step', 'update', '-Apply', '-Approve', 'EGKRINO HGW UPDATE')) -eq 0 -and (HDeploys) -eq 3) 'hgw update with approval: deploys once'
        function HDeletes { return ([regex]::Matches((HCalls), 'wrangler delete ')).Count }
        Check ((Run-H @('-Step', 'remove-preview')) -eq 0 -and (HDeletes) -eq 0) 'hgw remove-preview without -Apply: deletes nothing'
        Check ((Run-H @('-Step', 'remove-preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HGW SWITCH')) -eq 1 -and (HDeletes) -eq 0) 'hgw remove-preview with the wrong phrase: deletes nothing'
        Check ((Run-H @('-Step', 'remove-preview', '-Apply', '-Approve', 'egkrino hgw remove preview')) -eq 0 -and (HDeletes) -eq 1) 'hgw remove-preview with approval: one delete'
        $c = HCalls
        Check ($c -match 'wrangler delete home-gear-world-preview\s' -and -not ($c -match 'delete home-gear-world\s') -and (HDeploys) -eq 3) 'hgw remove-preview: only the test Worker, no deploy'
        Check (@(Get-ChildItem -LiteralPath $hOut -Filter 'HGW_ENGINE_*.txt').Count -ge 8) 'hgw: a report for every run'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 8b3. awin-feed-download.ps1 against a local fake Awin server (Windows only: the key is kept with DPAPI)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'awin-feed-download.ps1 (fake Awin server)'
    $fdDir = Join-Path $work 'fd'
    $fdArch = Join-Path $fdDir 'archive'
    $fdOut = Join-Path $fdDir 'out'
    New-Item -ItemType Directory -Path $fdArch -Force | Out-Null
    $fdKey = 'TestKey' + ([guid]::NewGuid().ToString('N').Substring(0, 10))
    $fdKeyFile = Join-Path $fdDir 'key.dat'
    [System.IO.File]::WriteAllText($fdKeyFile, (ConvertFrom-SecureString (ConvertTo-SecureString $fdKey -AsPlainText -Force)), [System.Text.Encoding]::ASCII)
    $srv = Join-Path $fdDir 'server.js'
    Write-Utf8 $srv ("const http=require('http'),zlib=require('zlib');const key=process.argv[2];" +
      "const list='Advertiser ID,Advertiser Name,Membership Status,Feed ID,No of products,Last Imported\n30645,Coes,active,116078,2,2026-10-20\n55555,Other,not joined,1,9,2026-10-20\n';" +
      "const feed=zlib.gzipSync('aw_product_id,product_name,merchant_deep_link,search_price\n1,A Jacket,https://www.coes.co.uk/products/a,10\n2,B Shirt,https://www.coes.co.uk/products/b,20\n');" +
      # The list of the Google format (L402): 77001 joined, 77002 not joined, 77003 two countries, 30645 also in the usual list.
      "const gu=n=>'http://127.0.0.1:8799/productdata-darwin-download/publisher/3057233/'+key+'/1/feed/'+n+'.csv.gz';" +
      "const glist='Advertiser ID,Advertiser Name,Primary Region,Membership Status,Feed Type,Feed ID,Feed Name,Language,Vertical,Last Imported,Last Checked,No of products,URL\n'+[['77001','Fila Test','GB','active','F4930','English','2'],['77002','Not Mine','GB','not joined','F4931','English','5'],['77003','Two Lands','DE','active','F4932','German','7'],['77003','Two Lands','AT','active','F4933','German','6'],['30645','Coes','GB','active','F4934','English','2']].map(r=>[r[0],r[1],r[2],r[3],'Google',r[4],'feed',r[5],'Retail','2026-12-30 01:00:00','2026-12-30',r[6],gu(r[4])].join(',')).join('\n')+'\n';" +
      "const gfeed=zlib.gzipSync('advertiser_id,id,title,link,price\n77001,1,Cap,https://example.com/a,10.00 GBP\n77001,2,Shoe,https://example.com/b,20.00 GBP\n');" +
      "http.createServer((q,s)=>{if(q.url==='/productdata-darwin-download/publisher/3057233/'+key+'/1/feedList'){s.writeHead(200,{'Content-Type':'text/csv'});return s.end(glist)}" +
      "if(q.url.startsWith('/productdata-darwin-download/publisher/3057233/'+key+'/1/feed/F')){s.writeHead(200,{'Content-Type':'application/x-gzip'});return s.end(gfeed)}" +
      "if(!q.url.includes('/apikey/'+key+'/')&&!q.url.endsWith('/apikey/'+key)){s.writeHead(403);return s.end('bad key')}" +
      "if(q.url.startsWith('/datafeed/list/')){s.writeHead(200,{'Content-Type':'text/csv'});return s.end(list)}" +
      "if(q.url.includes('/fid/116078/')&&q.url.includes('columns/')&&q.url.includes('merchant_product_category_path')&&q.url.includes('large_image,alternate_image,alternate_image_two,alternate_image_three,alternate_image_four,')){s.writeHead(200,{'Content-Type':'application/x-gzip'});return s.end(feed)}" +
      "s.writeHead(404);s.end('no')}).listen(8799,'127.0.0.1');")
    $node = (Get-Command node).Source
    $proc = Start-Process -FilePath $node -ArgumentList @($srv, $fdKey) -PassThru -WindowStyle Hidden
    Start-Sleep -Seconds 2
    function Run-Fd([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path (Join-Path $repo 'tools') 'awin-feed-download.ps1'), '-Archive', $fdArch, '-KeyFile', $fdKeyFile, '-BaseUrl', 'http://127.0.0.1:8799', '-OutDir', $fdOut, '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    try {
        Check ((Run-Fd @('-Advertiser', '30645,55555')) -eq 0) 'feed download without -Apply: exit 0'
        Check (@(Get-ChildItem -LiteralPath $fdArch -File).Count -eq 0) 'feed download without -Apply: downloads nothing'
        $fdRep = [System.IO.File]::ReadAllText((@(Get-ChildItem -LiteralPath $fdOut -Filter '*.txt')[0]).FullName)
        Check ($fdRep.Contains('116078') -and $fdRep.Contains('ΕΓΚΡΙΝΩ FEED DOWNLOAD')) 'feed download report: the feed and the phrase'
        Check ($fdRep.Contains('δεν είσαι ενεργό μέλος')) 'feed download: a programme not joined is skipped'
        Check (-not $fdRep.Contains($fdKey)) 'feed download: the key is never in the report'
        $nsArch2 = Join-Path $fdDir 'ns-archive'
        New-Item -ItemType Directory -Path $nsArch2 -Force | Out-Null
        Write-Utf8 (Join-Path $nsArch2 'AWIN_30645_116078.csv') "merchant_name,product_name,search_price,currency,in_stock`nCoes,Antler Holdall,89,GBP,1`n"
        $nsOut2 = Join-Path $fdDir 'ns-out'
        & $exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path (Join-Path $repo 'tools') 'gw-new-site-scan.ps1') -Archive $nsArch2 -OutDir $nsOut2 -KeyFile $fdKeyFile -BaseUrl 'http://127.0.0.1:8799' -NoClipboard | Out-Null
        Check ($LASTEXITCODE -eq 0) 'new site scan with the Awin list: exit 0'
        $nsAll = (@(Get-ChildItem -LiteralPath $nsOut2 -Recurse -File) | ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }) -join ' '
        Check ($nsAll -match 'Coes\s+1\s+median 89 GBP.*MEMBER') 'new site scan: marks the retailers where you are a member'
        Check (-not $nsAll.Contains($fdKey)) 'new site scan: the key is in no report or list'
        Check ((Run-Fd @('-Apply', '-Approve', 'wrong')) -eq 1) 'feed download with wrong phrase: stops'
        Write-Utf8 (Join-Path $fdArch 'AWIN_30645_116078.csv.gz') 'old copy'
        Check ((Run-Fd @('-Apply', '-Approve', 'egkrino feed download')) -eq 0) 'feed download with approval: exit 0'
        $new = Join-Path $fdArch 'AWIN_30645_116078.csv.gz'
        $b = [System.IO.File]::ReadAllBytes($new)
        Check ($b[0] -eq 0x1f -and $b[1] -eq 0x8b) 'feed download: the new feed is in place'
        Check (@(Get-ChildItem -LiteralPath (Join-Path $fdArch '_old') -Recurse -File -Filter 'AWIN_30645_116078.csv.gz').Count -eq 1) 'feed download: the old copy is kept in _old'
        # 22 Dec 2026 (L354): a feed with less than half the rows of the old copy keeps the old copy, unless the owner
        # accepts that shop's smaller feed with -AcceptSmaller (Narwal EU: 28 rows of 132, the shop really has 28 now).
        $bigCsv = "aw_product_id,product_name,merchant_deep_link,search_price`n" + ((1..150 | ForEach-Object { '{0},Item {0},https://www.coes.co.uk/products/i{0},10' -f $_ }) -join "`n") + "`n"
        $bigFs = [System.IO.File]::Create($new)
        $bigGz = New-Object System.IO.Compression.GZipStream($bigFs, [System.IO.Compression.CompressionMode]::Compress)
        $bigBytes = [System.Text.Encoding]::UTF8.GetBytes($bigCsv)
        $bigGz.Write($bigBytes, 0, $bigBytes.Length); $bigGz.Close(); $bigFs.Close()
        $bigHash = (Get-FileHash -LiteralPath $new -Algorithm SHA256).Hash
        Check ((Run-Fd @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ FEED DOWNLOAD')) -eq 0 -and (Get-FileHash -LiteralPath $new -Algorithm SHA256).Hash -eq $bigHash -and (Test-Path -LiteralPath ($new + '.part'))) 'feed download (L354): 2 rows instead of 150 keep the old copy, the new one stays as .part'
        Check ((Run-Fd @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ FEED DOWNLOAD', '-AcceptSmaller', 'x1')) -eq 2 -and (Get-FileHash -LiteralPath $new -Algorithm SHA256).Hash -eq $bigHash) 'feed download (L354): a wrong number in -AcceptSmaller stops and changes nothing'
        Check ((Run-Fd @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ FEED DOWNLOAD', '-AcceptSmaller', '30645')) -eq 0 -and (Get-FileHash -LiteralPath $new -Algorithm SHA256).Hash -ne $bigHash) 'feed download -AcceptSmaller (L354): the smaller feed of the accepted shop is used'
        $fdAcc = [System.IO.File]::ReadAllText((@(Get-ChildItem -LiteralPath $fdOut -Filter '*.txt' | Sort-Object LastWriteTime) | Select-Object -Last 1).FullName)
        Check ($fdAcc.Contains('-AcceptSmaller, L354') -and $fdAcc.Contains('πριν 150')) 'feed download -AcceptSmaller (L354): the report says the smaller feed was accepted'
        $all = (@(Get-ChildItem -LiteralPath $fdOut -Filter '*.txt') | ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }) -join ' '
        Check (-not $all.Contains($fdKey)) 'feed download: the key is in no report'
        Check ((Run-Fd @('-AllJoined')) -eq 0) 'feed download -AllJoined: exit 0'
        $fdLast = [System.IO.File]::ReadAllText((@(Get-ChildItem -LiteralPath $fdOut -Filter '*.txt' | Sort-Object LastWriteTime) | Select-Object -Last 1).FullName)
        Check ($fdLast.Contains('Όλα τα προγράμματα όπου είσαι μέλος και έχουν feed: 1') -and -not $fdLast.Contains('55555')) 'feed download -AllJoined: only joined programmes'
        Check ($fdLast.Contains('σχεδόν άδειο')) 'feed download -AllJoined: an almost empty copy is listed as missing'
        Check ((Run-Fd @('-AllJoined', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ FEED DOWNLOAD')) -eq 2) 'feed download -AllJoined -Apply without -OnlyMissing: refused'
        # -Refresh (8 Nov 2026): a feed that is already here (a big copy) is downloaded again with -OnlyMissing; a wrong number is refused.
        Check ((Run-Fd @('-AllJoined', '-OnlyMissing', '-Refresh', 'abc')) -eq 2) 'feed download -Refresh with a wrong number: refused'
        $bigCopy = Join-Path $fdArch 'AWIN_30645_116078.csv.gz'
        [System.IO.File]::WriteAllText($bigCopy, ('x' * 300000), [System.Text.Encoding]::ASCII)
        Check ((Run-Fd @('-AllJoined', '-OnlyMissing')) -eq 0) 'feed download -OnlyMissing with a full copy here: exit 0'
        $fdNo = [System.IO.File]::ReadAllText((@(Get-ChildItem -LiteralPath $fdOut -Filter '*.txt' | Sort-Object LastWriteTime) | Select-Object -Last 1).FullName)
        Check ($fdNo.Contains('δεν ξανακατεβαίνει')) 'feed download -OnlyMissing: a full copy is not downloaded again'
        Check ((Run-Fd @('-AllJoined', '-OnlyMissing', '-Refresh', '30645')) -eq 0) 'feed download -Refresh: exit 0'
        $fdRe = [System.IO.File]::ReadAllText((@(Get-ChildItem -LiteralPath $fdOut -Filter '*.txt' | Sort-Object LastWriteTime) | Select-Object -Last 1).FullName)
        Check ($fdRe.Contains('κατεβαίνει ξανά (-Refresh)')) 'feed download -Refresh: the copy here is downloaded again'
        Remove-Item -LiteralPath $bigCopy -Force
        # 31 Dec 2026 (L402): the shops that have a feed only in Awin's Google format.
        function Fd-Last { return [System.IO.File]::ReadAllText((@(Get-ChildItem -LiteralPath $fdOut -Filter '*.txt' | Sort-Object LastWriteTime, Name) | Select-Object -Last 1).FullName) }
        Check ((Run-Fd @('-ListGoogle')) -eq 0) 'feed download -ListGoogle (L402): exit 0'
        $gl = Fd-Last
        Check ($gl.Contains('ΜΟΝΟ αυτή τη μορφή: 2.') -and $gl.Contains('77001 | Fila Test | GB | en | 2 |') -and $gl.Contains('77003 | Two Lands | AT | de') -and -not $gl.Contains('Not Mine') -and -not $gl.Contains('30645 | Coes')) 'feed download -ListGoogle (L402): only joined shops without a usual feed'
        Check ((Run-Fd @('-ListGoogle', '-Apply')) -eq 2) 'feed download -ListGoogle (L402): never with -Apply'
        Check ((Run-Fd @('-Advertiser', '77001,77002')) -eq 0 -and @(Get-ChildItem -LiteralPath $fdArch -File -Filter '7700*').Count -eq 0) 'feed download of a Google feed without -Apply (L402): downloads nothing'
        $gd = Fd-Last
        Check ($gd.Contains('77001 Fila Test, feed F4930 (μορφή Google)') -and $gd.Contains('77002: δεν υπάρχει στη λίστα σου')) 'feed download of a Google feed (L402): the joined shop is found, the other is not'
        Check ((Run-Fd @('-Advertiser', '77001,77003', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ FEED DOWNLOAD')) -eq 0) 'feed download of Google feeds with approval (L402): exit 0'
        $gn = (@(Get-ChildItem -LiteralPath $fdArch -File -Filter '7700*') | ForEach-Object { $_.Name } | Sort-Object) -join ','
        Check ($gn -eq '77001-retail-en_GB.csv.gz,77003-retail-de_AT.csv.gz,77003-retail-de_DE.csv.gz') ('feed download of Google feeds (L402): one file per country, named as the rules read them (' + $gn + ')')
        # The copy the shop already has keeps its name; another country's feed does not appear beside it by itself.
        Rename-Item -LiteralPath (Join-Path $fdArch '77001-retail-en_GB.csv.gz') -NewName '77001-retail-gb-old_GB.csv.gz'
        Remove-Item -LiteralPath (Join-Path $fdArch '77003-retail-de_AT.csv.gz') -Force
        Check ((Run-Fd @('-Advertiser', '77001,77003', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ FEED DOWNLOAD')) -eq 0) 'feed download of Google feeds again (L402): exit 0'
        $gn = (@(Get-ChildItem -LiteralPath $fdArch -File -Filter '7700*') | ForEach-Object { $_.Name } | Sort-Object) -join ','
        Check ($gn -eq '77001-retail-gb-old_GB.csv.gz,77003-retail-de_DE.csv.gz') ('feed download of Google feeds (L402): the names here stay (' + $gn + ')')
        $gb = Join-Path $fdDir 'google-bad.dat'
        [System.IO.File]::WriteAllText($gb, (ConvertFrom-SecureString (ConvertTo-SecureString 'WrongKey12345' -AsPlainText -Force)), [System.Text.Encoding]::ASCII)
        Check ((Run-Fd @('-ListGoogle', '-GoogleKeyFile', $gb)) -eq 4 -and (Fd-Last).Contains('-AskGoogleKey')) 'feed download -ListGoogle with a refused key (L402): says what to do'
        $all = (@(Get-ChildItem -LiteralPath $fdOut -Filter '*.txt') | ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }) -join ' '
        Check (-not $all.Contains($fdKey) -and -not $all.Contains('WrongKey12345')) 'feed download of Google feeds (L402): no key in any report'
    } finally {
        if ($proc -and -not $proc.HasExited) { Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue }
    }
}

# 8b2. L301 (11 Dec 2026, VidaXL.gr HGW): a D1 that is busy or was reset, or an upload Cloudflare refused, is tried again
# after a pause in the three tools that write the six older sites (wrangler: the database returns to its state before the file).
foreach ($bt in @('legacy-import', 'legacy-cleanup', 'legacy-refresh')) {
    $btText = [System.IO.File]::ReadAllText((Join-Path (Join-Path $repo 'tools') ($bt + '.ps1')), [System.Text.Encoding]::UTF8)
    $btOk = $true
    foreach ($needle in @('exceeded its CPU time limit', 'DB is overloaded', 'File could not be uploaded', 'ServiceUnavailable', 'code: 7429', '$wait = 45 * $try', 'Start-Sleep -Seconds $wait')) { if ($btText.IndexOf($needle) -lt 0) { $btOk = $false } }
    Check $btOk ($bt + '.ps1 tries again when D1 is busy or was reset, or an upload was refused (L301)')
}

# 8c. legacy-import.ps1 (new retailer into MGW/WGW) with a fake wrangler (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'legacy-import.ps1 (fake wrangler)'
    $liTool = Join-Path (Join-Path $repo 'tools') 'legacy-import.ps1'
    $liState = Join-Path $work 'li-state'
    $liBin = Join-Path $work 'li-bin'
    $liWork = Join-Path $work 'li-work'
    $liOut = Join-Path $work 'li-out'
    New-Item -ItemType Directory -Path $liState, $liBin -Force | Out-Null
    $liBookmark = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    $liNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"time-travel info" >nul && goto ttinfo',
        'echo %* | findstr /C:"sqlite_master" >nul && goto layout',
        'echo %* | findstr /C:"GROUP BY" >nul && goto group',
        'echo %* | findstr /C:"awin_product_id, is_active" >nul && goto curids',
        'echo %* | findstr /C:"--command" >nul && goto count',
        'echo %* | findstr /C:"--file" >nul && goto ok',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':ttinfo',
        'if not defined GW_FAKE_AUTHFLAKY goto ttinforeal',
        'if exist "%GW_FAKE_STATE%\authflaky.txt" goto ttinforeal',
        'echo once > "%GW_FAKE_STATE%\authflaky.txt"',
        'echo X [ERROR] A request to the Cloudflare API failed.',
        'echo   Authentication error [code: 10000]',
        'exit /b 1',
        ':ttinforeal',
        ('echo The current bookmark is ' + $liBookmark),
        'exit /b 0',
        ':layout',
        'if defined GW_FAKE_BADLAYOUT goto layoutbad',
        'echo [{"results":[{"n":1}],"success":true}]',
        'exit /b 0',
        ':layoutbad',
        'echo [{"results":[{"n":0}],"success":true}]',
        'exit /b 0',
        ':curids',
        'echo [{"results":[{"id":77,"awin_product_id":"30645:old-product","is_active":1},{"id":78,"awin_product_id":"30645:beaufort","is_active":1}],"success":true}]',
        'exit /b 0',
        ':group',
        'echo [{"results":[{"site_category":"Clothing","n":1}],"success":true}]',
        'exit /b 0',
        ':count',
        'echo [{"results":[{"n":0,"active":0}],"success":true}]',
        'exit /b 0',
        ':ok',
        'echo OK',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $liBin 'npx.cmd'), $liNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $liBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $liState
    $liCalls = Join-Path $liState 'calls.log'
    function Run-Li([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $liTool, '-Retailer', 'coes', '-Archive', $arch, '-WorkDir', $liWork, '-OutDir', $liOut, '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function LiCalls { if (Test-Path -LiteralPath $liCalls) { return [System.IO.File]::ReadAllText($liCalls) } else { return '' } }
    try {
        Check ((Run-Li @('-Site', 'mgw')) -eq 0) 'legacy import without -Apply: exit 0'
        Check (-not ((LiCalls) -match '--file|time-travel')) 'legacy import without -Apply: only reads'
        Check (-not ((LiCalls) -match 'INSERT|UPDATE|DELETE')) 'legacy import without -Apply: only SELECT sent'
        $liPlan = @(Get-ChildItem -LiteralPath $liOut -Directory -Filter 'IMPORT_PLAN_coes_*' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime | Select-Object -Last 1)
        $liSql = ''
        if ($liPlan.Count -eq 1) { $liSql = (@(Get-ChildItem -LiteralPath $liPlan[0].FullName -Recurse -Filter '*.sql') | ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }) -join '' }
        Check (((LiCalls) -match "pragma_table_info\('products'\) WHERE name = 'images'") -and $liSql.Contains('INSERT INTO products') -and -not $liSql.Contains(', images)')) 'legacy import (L206): asks for the photo column; without it the SQL is as before'
        Check ((Run-Li @('-Site', 'mgw', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ COES WGW')) -eq 1) 'legacy import with the other site''s phrase: stops'
        Check (-not ((LiCalls) -match '--file')) 'legacy import with wrong phrase: loads nothing'
        $env:GW_FAKE_BADLAYOUT = '1'
        Check ((Run-Li @('-Site', 'mgw', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ COES MGW')) -eq 5) 'legacy import: unexpected table layout stops before anything'
        Remove-Item Env:\GW_FAKE_BADLAYOUT
        Check (-not ((LiCalls) -match '--file')) 'legacy import: bad layout loads nothing'
        Check ((Run-Li @('-Site', 'mgw', '-Apply', '-Approve', 'egkrino coes mgw')) -eq 0) 'legacy import with approval (Latin form): exit 0'
        $c = LiCalls
        $iBackup = $c.IndexOf('time-travel info mens-gear-world')
        $iExec = $c.IndexOf('d1 execute mens-gear-world --remote --file')
        Check ($iBackup -ge 0 -and $iExec -gt $iBackup) 'legacy import: restore point before loading'
        Check (-not ($c -match 'womens-gear-world')) 'legacy import: the other site is not touched'
        Check ($c -match 'hide-gone\.sql') 'legacy import: a product no longer in the feed is hidden'
        $goneUndo = @(Get-ChildItem -LiteralPath (Join-Path $liWork 'backups') -Filter '*-gone-*-rollback.sql' -ErrorAction SilentlyContinue)
        Check ($goneUndo.Count -eq 1 -and ([System.IO.File]::ReadAllText($goneUndo[0].FullName)).Contains('SET is_active = 1') -and ([System.IO.File]::ReadAllText($goneUndo[0].FullName)).Contains('WHERE id IN (77)')) 'legacy import: rollback for the hidden products, by id'
        $liNotes = @(Get-ChildItem -LiteralPath (Join-Path $liWork 'backups') -Filter '*-restore-point-*.txt' -ErrorAction SilentlyContinue)
        Check ($liNotes.Count -eq 1 -and ([System.IO.File]::ReadAllText($liNotes[0].FullName)).Contains($liBookmark)) 'legacy import: restore point written with the bookmark'
        $liReports = @(Get-ChildItem -LiteralPath $liOut -Filter 'IMPORT_COES_MGW_*.txt' -ErrorAction SilentlyContinue)
        Check ($liReports.Count -ge 4) 'legacy import: a report for every run'
        $lastLi = [System.IO.File]::ReadAllText(($liReports | Sort-Object LastWriteTime | Select-Object -Last 1).FullName)
        Check ($lastLi.Contains("DELETE FROM products WHERE retailer = 'Coes'")) 'legacy import: report shows how to remove only this retailer'

        # A passing Cloudflare sign-in error (10000) when the restore point is taken: tried again, then the import goes on
        # with the restore point before loading (L43).
        $liBefore = (LiCalls).Length
        $env:GW_FAKE_AUTHFLAKY = '1'
        Check ((Run-Li @('-Site', 'mgw', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ COES MGW')) -eq 0) 'legacy import: a passing sign-in error (10000) is tried again'
        Remove-Item Env:\GW_FAKE_AUTHFLAKY
        $ca = (LiCalls).Substring($liBefore)
        Check (([regex]::Matches($ca, 'time-travel info mens-gear-world')).Count -eq 2 -and $ca.IndexOf('--file') -gt $ca.LastIndexOf('time-travel info')) 'legacy import: after the retry, restore point before loading'

        # Add-only plan (Joybuy beauty on WGW, where Joybuy is already on the site): hides nothing, never offers
        # to delete the shop's products, and its quick undo hides only the products it adds.
        $jArch = Join-Path $work 'joybuy-arch'
        New-Item -ItemType Directory -Path $jArch -Force | Out-Null
        $jCsv = "merchant_name,aw_product_id,brand_name,merchant_product_id,merchant_category,product_name,merchant_deep_link,merchant_image_url,search_price,currency`n" +
            "Joybuy UK,1,Paco Rabanne,10551,Health & Beauty > Personal Care > Cosmetics > Perfume & Cologne,Paco Rabanne Olympea Women's Eau de Parfum 30ml,https://www.joybuy.co.uk/landingPage/dp/olympea/10551?siteCode=GB,https://images1.joy-sourcing.com/1.jpg,37.70,GBP`n" +
            "Joybuy UK,2,Dior,10552,Health & Beauty > Personal Care > Cosmetics > Perfume & Cologne,Dior Sauvage Eau de Toilette 100ml,https://www.joybuy.co.uk/landingPage/dp/sauvage/10552?siteCode=GB,https://images1.joy-sourcing.com/2.jpg,89,GBP`n"
        $jGz = Join-Path $jArch 'AWIN_123932_114093.csv.gz'
        $fs = [System.IO.File]::Create($jGz)
        $gz = New-Object System.IO.Compression.GZipStream($fs, [System.IO.Compression.CompressionMode]::Compress)
        $bytes = [System.Text.Encoding]::UTF8.GetBytes($jCsv)
        $gz.Write($bytes, 0, $bytes.Length); $gz.Close(); $fs.Close()
        if (Test-Path -LiteralPath $liCalls) { Remove-Item -LiteralPath $liCalls -Force }
        $jAll = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $liTool, '-Retailer', 'joybuy', '-Site', 'wgw', '-Archive', $jArch, '-WorkDir', $liWork, '-OutDir', $liOut, '-NoClipboard', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ JOYBUY WGW')
        & $exe @jAll | Out-Null
        Check ($LASTEXITCODE -eq 0) 'legacy import add-only (Joybuy WGW): exit 0'
        $jc = LiCalls
        Check ($jc -match 'd1 execute womens-gear-world --remote --file') 'legacy import add-only: loads into WGW'
        Check (-not ($jc -match 'hide-gone\.sql')) 'legacy import add-only: hides nothing'
        $jUndo = @(Get-ChildItem -LiteralPath (Join-Path $liWork 'backups') -Filter 'wgw-joybuy-added-*-rollback.sql' -ErrorAction SilentlyContinue)
        Check ($jUndo.Count -eq 1 -and ([System.IO.File]::ReadAllText($jUndo[0].FullName)).Contains("awin_product_id IN ('123932:10551')")) 'legacy import add-only: undo hides only the new products'
        $jRep = @(Get-ChildItem -LiteralPath $liOut -Filter 'IMPORT_JOYBUY_WGW_*.txt' -ErrorAction SilentlyContinue)
        Check ($jRep.Count -eq 1 -and -not ([System.IO.File]::ReadAllText($jRep[0].FullName)).Contains('DELETE FROM products')) 'legacy import add-only: never offers to delete the shop''s products'

        # legacy-import-batch.ps1: several pairs, read-only, one report with every summary and plan.
        $bOut = Join-Path $work 'batch-out'
        $bAll = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $repo 'tools\legacy-import-batch.ps1'), '-Pairs', 'joybuy:wgw,joybuy:mgw', '-Archive', $jArch, '-WorkDir', $liWork, '-OutDir', $bOut, '-NoClipboard')
        if (Test-Path -LiteralPath $liCalls) { Remove-Item -LiteralPath $liCalls -Force }
        & $exe @bAll | Out-Null
        Check ($LASTEXITCODE -eq 0) 'import batch (read-only): exit 0'
        $bRep = @(Get-ChildItem -LiteralPath $bOut -File -Filter 'IMPORT_BATCH_*.txt')
        Check ($bRep.Count -eq 1) 'import batch: one combined report'
        if ($bRep.Count -ge 1) {
            $bt = [System.IO.File]::ReadAllText($bRep[0].FullName)
            Check ($bt.Contains('joybuy -> WGW: exit 0') -and $bt.Contains('joybuy -> MGW: exit 0') -and $bt.Contains('##### PLAN joybuy')) 'import batch: both pairs and the plan in the report'
        }
        Check (-not ((LiCalls) -match '--file|time-travel')) 'import batch without -Apply: only reads'
        # -Tgw: the read-only TGW plan after the pairs, in the same report.
        $tOut = Join-Path $work 'batch-tgw-out'
        $bTgw = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $repo 'tools\legacy-import-batch.ps1'), '-Pairs', 'joybuy:wgw', '-Tgw', '-Archive', $jArch, '-WorkDir', $liWork, '-OutDir', $tOut, '-NoClipboard')
        & $exe @bTgw | Out-Null
        Check ($LASTEXITCODE -eq 0) 'import batch with -Tgw (read-only): exit 0'
        $tRep = @(Get-ChildItem -LiteralPath $tOut -File -Filter 'IMPORT_BATCH_*.txt')
        if ($tRep.Count -ge 1) {
            $tt = [System.IO.File]::ReadAllText($tRep[0].FullName)
            Check ($tt.Contains('TGW: exit 0') -and $tt.Contains('##### PLAN TGW') -and $tt.Contains('TGW IMPORT PLAN (dry run, nothing imported)')) 'import batch with -Tgw: the TGW plan is in the report'
        } else { Check $false 'import batch with -Tgw: one combined report' }
        Check (-not ((LiCalls) -match '--file|time-travel')) 'import batch with -Tgw without -Apply: only reads'
        # -CategoriesOnly (L223): the batch passes it on; the import loads only the category file, never the product SQL.
        $coOut = Join-Path $work 'batch-cat-out'
        if (Test-Path -LiteralPath $liCalls) { Remove-Item -LiteralPath $liCalls -Force }
        & $exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repo 'tools\legacy-import-batch.ps1') -Pairs 'joybuy:wgw' -CategoriesOnly -Apply -Approve 'egkrino all imports' -Archive $jArch -WorkDir $liWork -OutDir $coOut -NoClipboard | Out-Null
        $coCalls = LiCalls
        Check (-not ($coCalls -match '[\\/]sql[\\/]wgw[\\/]')) 'import batch -CategoriesOnly: no product SQL file is loaded'
        $coRep = (@(Get-ChildItem -LiteralPath $coOut -File -Filter 'IMPORT_*.txt' -ErrorAction SilentlyContinue) | ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }) -join "`n"
        Check ($coRep.Contains('ΜΟΝΟ ΚΑΤΗΓΟΡΙΕΣ') -and $coRep.Contains('ΕΤΟΙΜΟ (μόνο κατηγορίες)')) 'import batch -CategoriesOnly: the report says categories only and ends ready'
        # -Pairs 'file:<file>' (22 Nov 2026, the Greek wave of 108 shops): the list from a file, comments and blank lines skipped.
        $pfOut = Join-Path $work 'batch-file-out'
        $pfFile = Join-Path $work 'pairs-test.txt'
        [System.IO.File]::WriteAllText($pfFile, "# test list`r`njoybuy:wgw`r`n`r`njoybuy:mgw  # second`r`n", (New-Object System.Text.UTF8Encoding($false)))
        & $exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repo 'tools\legacy-import-batch.ps1') -Pairs ('file:' + $pfFile) -Archive $jArch -WorkDir $liWork -OutDir $pfOut -NoClipboard | Out-Null
        Check ($LASTEXITCODE -eq 0) 'import batch -Pairs file: (read-only): exit 0'
        $pfRep = @(Get-ChildItem -LiteralPath $pfOut -File -Filter 'IMPORT_BATCH_*.txt' -ErrorAction SilentlyContinue)
        Check ($pfRep.Count -eq 1 -and ([System.IO.File]::ReadAllText($pfRep[0].FullName)).Contains('joybuy -> WGW: exit 0') -and ([System.IO.File]::ReadAllText($pfRep[0].FullName)).Contains('joybuy -> MGW: exit 0')) 'import batch -Pairs file: both pairs of the file in the report'
        & $exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repo 'tools\legacy-import-batch.ps1') -Pairs ('file:' + (Join-Path $work 'no-such-pairs.txt')) -OutDir $pfOut -NoClipboard | Out-Null
        Check ($LASTEXITCODE -eq 2) 'import batch -Pairs file: a missing file is refused (exit 2)'
        $gwFile = Join-Path $repo 'tools\massive\gr-wave-1122.txt'
        $gwPairs = @()
        foreach ($l in [System.IO.File]::ReadAllLines($gwFile, [System.Text.Encoding]::UTF8)) { $x = ($l -split '#', 2)[0].Trim(); if ($x) { $gwPairs += $x } }
        Check ($gwPairs.Count -eq 108 -and @($gwPairs | Where-Object { $_ -notmatch '^lw-\d+:(wgw|mgw|hgw|kgw)$' }).Count -eq 0) 'the Greek wave list of 22 Nov 2026: 108 Linkwise pairs, all valid'
        foreach ($gp in $gwPairs) {
            $gr = ($gp -split ':')[0]
            if (-not (Test-Path -LiteralPath (Join-Path $repo ('tools\import-rules\' + $gr + '.mjs')))) { Check $false ('the Greek wave list: rules for ' + $gr) }
        }
        # The category fix of 23-24 Nov 2026 (L223): only the pairs of gr-refresh-1124.txt whose dry run showed changes.
        $gcPairs = @(); $grPairs = @()
        foreach ($l in [System.IO.File]::ReadAllLines((Join-Path $repo 'tools\massive\gr-categories-1123.txt'), [System.Text.Encoding]::UTF8)) { $x = ($l -split '#', 2)[0].Trim(); if ($x) { $gcPairs += $x } }
        foreach ($l in [System.IO.File]::ReadAllLines((Join-Path $repo 'tools\massive\gr-refresh-1124.txt'), [System.Text.Encoding]::UTF8)) { $x = ($l -split '#', 2)[0].Trim(); if ($x) { $grPairs += $x } }
        Check ($gcPairs.Count -eq 118 -and @($gcPairs | Select-Object -Unique).Count -eq 118 -and @($gcPairs | Where-Object { $grPairs -notcontains $_ }).Count -eq 0 -and $gcPairs -notcontains 'lw-10483:wgw') 'the Greek category list of 23 Nov 2026: 118 pairs, all from gr-refresh-1124.txt, no Theodoras'
        $bBad = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $repo 'tools\legacy-import-batch.ps1'), '-Pairs', 'joybuy:xyz', '-OutDir', $bOut, '-NoClipboard')
        & $exe @bBad | Out-Null
        Check ($LASTEXITCODE -eq 2) 'import batch: a wrong site is refused'
        $bBadC = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $repo 'tools\legacy-import-batch.ps1'), '-Pairs', 'none', '-Cleanups', 'viaduct-sizes:xyz', '-OutDir', $bOut, '-NoClipboard')
        & $exe @bBadC | Out-Null
        Check ($LASTEXITCODE -eq 2) 'import batch: a wrong clean-up site is refused'
        # One phrase for the whole batch (owner, 8 Nov 2026): a wrong phrase changes nothing, not even the first pair.
        $oOut = Join-Path $work 'batch-one-phrase-out'
        if (Test-Path -LiteralPath $liCalls) { Remove-Item -LiteralPath $liCalls -Force }
        & $exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repo 'tools\legacy-import-batch.ps1') -Pairs 'joybuy:wgw,joybuy:mgw' -Apply -Approve 'ΕΓΚΡΙΝΩ JOYBUY WGW' -Archive $jArch -WorkDir $liWork -OutDir $oOut -NoClipboard | Out-Null
        Check ($LASTEXITCODE -eq 1) 'import batch -Apply: a single shop''s phrase is not the batch phrase, exit 1'
        Check (-not ((LiCalls) -match '--file|time-travel')) 'import batch -Apply with a wrong phrase: nothing imported'
        $oRep = @(Get-ChildItem -LiteralPath $oOut -File -Filter 'IMPORT_BATCH_*.txt' -ErrorAction SilentlyContinue)
        Check ($oRep.Count -eq 1 -and ([System.IO.File]::ReadAllText($oRep[0].FullName)).Contains('joybuy -> MGW')) 'import batch -Apply with a wrong phrase: the report lists what would have run'
        # The one phrase (Latin EGKRINO accepted): each pair runs with its own approval, no second question.
        if (Test-Path -LiteralPath $liCalls) { Remove-Item -LiteralPath $liCalls -Force }
        & $exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repo 'tools\legacy-import-batch.ps1') -Pairs 'joybuy:wgw' -Apply -Approve 'egkrino all imports' -Archive $jArch -WorkDir $liWork -OutDir $oOut -NoClipboard | Out-Null
        Check ((LiCalls) -match 'd1 execute womens-gear-world --remote --file') 'import batch -Apply with ΕΓΚΡΙΝΩ ALL IMPORTS: the pair is imported without a second phrase'
        $oRep2 = @(Get-ChildItem -LiteralPath $oOut -File -Filter 'IMPORT_BATCH_*.txt' | Sort-Object LastWriteTime)
        Check ($oRep2.Count -ge 1 -and ([System.IO.File]::ReadAllText($oRep2[$oRep2.Count - 1].FullName)).Contains('joybuy -> WGW: exit 0')) 'import batch -Apply with the one phrase: exit 0 in the report'
        # L371: no connection -> the import does not start, nothing is written, and the report says exit 4.
        if (Test-Path -LiteralPath $liCalls) { Remove-Item -LiteralPath $liCalls -Force }
        $nOut = Join-Path $work 'batch-no-net-out'
        & $exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repo 'tools\legacy-import-batch.ps1') -Pairs 'joybuy:wgw' -Apply -Approve 'egkrino all imports' -NetHost 'gw-no-such-host.invalid' -NetWaitMinutes 0 -Archive $jArch -WorkDir $liWork -OutDir $nOut -NoClipboard | Out-Null
        $nRep = @(Get-ChildItem -LiteralPath $nOut -File -Filter 'IMPORT_BATCH_*.txt')
        Check (-not ((LiCalls) -match 'd1 execute|time-travel') -and $nRep.Count -eq 1 -and ([System.IO.File]::ReadAllText($nRep[0].FullName)).Contains('joybuy -> WGW: exit 4')) 'import batch without internet (L371): the shop does not start, nothing changes, exit 4 in the report'
        # -Sites: new-engine sites with Awin numbers; anything else is refused before anything runs.
        & $exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repo 'tools\legacy-import-batch.ps1') -Pairs none -Sites 'xyz:123' -OutDir $bOut -NoClipboard | Out-Null
        Check ($LASTEXITCODE -eq 2) 'import batch: a wrong -Sites site is refused'
        & $exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repo 'tools\legacy-import-batch.ps1') -Pairs none -Sites 'sgw:abc' -OutDir $bOut -NoClipboard | Out-Null
        Check ($LASTEXITCODE -eq 2) 'import batch: -Sites needs Awin numbers'
        # 8 Nov 2026 (ENOSPC): with too little free disk space nothing starts, not even the dry run.
        & $exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repo 'tools\legacy-import-batch.ps1') -Pairs 'joybuy:wgw' -Apply -Approve 'egkrino all imports' -MinFreeMb 2000000000 -Archive $jArch -WorkDir $liWork -OutDir $bOut -NoClipboard | Out-Null
        $bLow = @(Get-ChildItem -LiteralPath $bOut -Filter 'IMPORT_BATCH_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)
        Check ($LASTEXITCODE -eq 6 -and $bLow.Count -eq 1 -and ([System.IO.File]::ReadAllText($bLow[0].FullName)).Contains('pc-disk-cleanup')) 'import batch: too little free disk space stops before anything (exit 6)'
        # A pair for Construction Gear World is accepted (legacy-import.ps1 has CGW; lessons L63): an empty archive only ends that pair.
        $cgwArch = Join-Path $work 'batch-cgw-empty-archive'
        New-Item -ItemType Directory -Path $cgwArch -Force | Out-Null
        $cOut = Join-Path $work 'batch-cgw-out'
        & $exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repo 'tools\legacy-import-batch.ps1') -Pairs 'grabo:cgw' -Archive $cgwArch -WorkDir $liWork -OutDir $cOut -NoClipboard | Out-Null
        $cRep = @(Get-ChildItem -LiteralPath $cOut -File -Filter 'IMPORT_BATCH_*.txt' -ErrorAction SilentlyContinue)
        Check ($LASTEXITCODE -eq 0 -and $cRep.Count -eq 1 -and ([System.IO.File]::ReadAllText($cRep[0].FullName)).Contains('grabo -> CGW: exit')) 'import batch: a CGW pair is accepted'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 8c2. legacy-refresh.ps1 (price, picture and stock of shops already on a site, lessons L57) with a fake wrangler (Windows only)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'legacy-refresh.ps1 (fake wrangler)'
    $rfTool = Join-Path (Join-Path $repo 'tools') 'legacy-refresh.ps1'
    $rfState = Join-Path $work 'rf-state'
    $rfBin = Join-Path $work 'rf-bin'
    $rfWork = Join-Path $work 'rf-work'
    $rfOut = Join-Path $work 'rf-out'
    $rfArch = Join-Path $work 'rf-arch'
    New-Item -ItemType Directory -Path $rfState, $rfBin, $rfArch -Force | Out-Null
    $rfBookmark = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    $rfNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"time-travel info" >nul && goto ttinfo',
        'echo %* | findstr /C:"GROUP BY retailer" >nul && goto shops',
        'echo %* | findstr /C:"sqlite_master" >nul && goto idx',
        'echo %* | findstr /C:"id BETWEEN" >nul && goto rows',
        'echo %* | findstr /C:"AS n FROM products WHERE retailer" >nul && goto after',
        'echo %* | findstr /C:"--file" >nul && goto ok',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':ttinfo',
        ('echo The current bookmark is ' + $rfBookmark),
        'exit /b 0',
        ':shops',
        'echo [{"results":[{"retailer":"Tooled Up","n":2},{"retailer":"Reidl","n":5}],"success":true}]',
        'exit /b 0',
        ':idx',
        'echo [{"results":[{"name":"idx_products_active_price","sql":"CREATE INDEX idx_products_active_price ON products(is_active, price)"},{"name":"idx_products_active_id","sql":"CREATE INDEX idx_products_active_id ON products(is_active, id)"}],"success":true}]',
        'exit /b 0',
        ':rows',
        'type "%GW_FAKE_STATE%\rows.json"',
        'exit /b 0',
        ':after',
        'echo [{"results":[{"n":1}],"success":true}]',
        'exit /b 0',
        ':ok',
        'echo OK',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $rfBin 'npx.cmd'), $rfNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $rfCsv = "merchant_name,aw_product_id,merchant_product_id,product_name,merchant_image_url,search_price,currency,in_stock,stock_status,last_updated`n" +
        ('Tooled Up,100046875,100005800,Bahco Spanner,https://x/a.jpg,12.50,GBP,1,In Stock,{0}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss')) + "`n"
    [System.IO.File]::WriteAllText((Join-Path $rfArch 'AWIN_496_1001.csv'), $rfCsv, (New-Object System.Text.UTF8Encoding($false)))
    # wrangler writes UTF-8 (L58): 'Bahco Schl<u umlaut>ssel' must reach the plan as it is, not as the console code page's 'Schl├╝ssel'.
    $rfName = 'Bahco Schl' + [string][char]0x00FC + 'ssel'
    [System.IO.File]::WriteAllText((Join-Path $rfState 'rows.json'), ('[{"results":[{"id":1,"awin_product_id":"100046875","merchant_product_id":"100005800","product_name":"NAME","price":11.99,"currency":"GBP","stock_status":"In Stock","image_url":"https://x/a.jpg","is_active":1},{"id":5,"awin_product_id":"555","merchant_product_id":"555","product_name":"Gone","price":7,"currency":"GBP","stock_status":"In Stock","image_url":"https://x/5.jpg","is_active":1}],"success":true}]').Replace('NAME', $rfName), (New-Object System.Text.UTF8Encoding($false)))
    $oldPath = $env:PATH
    $env:PATH = $rfBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $rfState
    $rfCalls = Join-Path $rfState 'calls.log'
    function Run-Rf([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $rfTool, '-Archive', $rfArch, '-WorkDir', $rfWork, '-OutDir', $rfOut, '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function RfCalls { if (Test-Path -LiteralPath $rfCalls) { return [System.IO.File]::ReadAllText($rfCalls) } else { return '' } }
    try {
        Check ((Run-Rf @('-Pairs', 'tooled-up:cgw')) -eq 0) 'refresh without -Apply: exit 0'
        Check (-not ((RfCalls) -match '--file|time-travel')) 'refresh without -Apply: only reads'
        Check ((RfCalls) -match 'construction-gear-customers') 'refresh: reads the CGW database'
        $rfRep = @(Get-ChildItem -LiteralPath $rfOut -Filter 'REFRESH_*.txt' -ErrorAction SilentlyContinue)
        Check ($rfRep.Count -eq 1 -and ([System.IO.File]::ReadAllText($rfRep[0].FullName)).Contains('ΕΓΚΡΙΝΩ REFRESH TOOLED-UP CGW')) 'refresh: report with the plan and the approval phrase'
        Check ($rfRep.Count -eq 1 -and ([System.IO.File]::ReadAllText($rfRep[0].FullName)).Contains($rfName + ': 11.99 -> 12.5')) 'refresh: names read as UTF-8 from wrangler (L58)'
        Check ((Run-Rf @('-Pairs', 'tooled-up:cgw', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ REFRESH TOOLED-UP MGW')) -eq 1) 'refresh with the wrong phrase: stops'
        Check (-not ((RfCalls) -match '--file')) 'refresh with the wrong phrase: changes nothing'
        Check ((Run-Rf @('-Pairs', 'tooled-up:cgw', '-Apply', '-Approve', 'egkrino refresh tooled-up cgw')) -eq 0) 'refresh with approval (Latin form): exit 0'
        $rc = RfCalls
        $iTT = $rc.IndexOf('time-travel info construction-gear-customers')
        $iUp = $rc.IndexOf('update-0001.sql')
        $iHide = $rc.IndexOf('hide.sql')
        Check ($iTT -ge 0 -and $iUp -gt $iTT -and $iHide -gt $iUp) 'refresh: restore point, then the updates, then the hiding'
        $rfUndo = @(Get-ChildItem -LiteralPath (Join-Path $rfWork 'backups') -Filter 'cgw-refresh-tooled-up-*-rollback.sql' -ErrorAction SilentlyContinue)
        Check ($rfUndo.Count -eq 1 -and ([System.IO.File]::ReadAllText($rfUndo[0].FullName)).Contains('price = 11.99') -and ([System.IO.File]::ReadAllText($rfUndo[0].FullName)).Contains('SET is_active = 1')) 'refresh: rollback with the old price and the hidden product'
        # L81: the shops named in -SlowShops / -AcceptJumps must be in -Pairs; the slow check needs -FromShop. Nothing is read or changed.
        Check ((Run-Rf @('-Pairs', 'tooled-up:cgw', '-FromShop', '-SlowShops', 'instock-uk')) -eq 2) 'refresh -SlowShops with a shop not in -Pairs: stops'
        Check ((Run-Rf @('-Pairs', 'tooled-up:cgw', '-SlowShops', 'tooled-up')) -eq 2) 'refresh -SlowShops without -FromShop: stops'
        Check ((Run-Rf @('-Pairs', 'tooled-up:cgw', '-AcceptJumps', 'reidl')) -eq 2) 'refresh -AcceptJumps with a shop not in -Pairs: stops'
        Check ((Run-Rf @('-Pairs', 'tooled-up:cgw', '-FromShop', '-SampleShops', 'tooled-up', '-SlowShops', 'tooled-up')) -eq 2) 'refresh: a shop in both -SampleShops and -SlowShops: stops'
        Check ((Run-Rf @('-Pairs', 'tooled-up:cgw', '-FromShop', '-FeedShops', 'reidl')) -eq 2) 'refresh -FeedShops with a shop not in -Pairs: stops'
        $rfBefore = @(Get-ChildItem -LiteralPath $rfOut -Filter 'REFRESH_*.txt').Count
        Check ((Run-Rf @('-Pairs', 'tooled-up:cgw', '-FromShop', '-FeedShops', 'tooled-up')) -eq 0) 'refresh -FromShop -FeedShops: exit 0 without the network'
        $rfNew = @(Get-ChildItem -LiteralPath $rfOut -Filter 'REFRESH_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)
        Check (@(Get-ChildItem -LiteralPath $rfOut -Filter 'REFRESH_*.txt').Count -eq ($rfBefore + 1) -and ([System.IO.File]::ReadAllText($rfNew[0].FullName)).Contains($rfName + ': 11.99 -> 12.5')) 'refresh -FeedShops: that shop is planned from its Awin feed'
        $rfNote = @(Get-ChildItem -LiteralPath (Join-Path $rfWork 'backups') -Filter 'cgw-restore-point-before-tooled-up-refresh-*.txt' -ErrorAction SilentlyContinue)
        Check ($rfNote.Count -eq 1 -and ([System.IO.File]::ReadAllText($rfNote[0].FullName)).Contains($rfBookmark)) 'refresh: restore point written with the bookmark'
        Check ((Run-Rf @('-Pairs', 'nobody:cgw')) -eq 5) 'refresh: a shop not on the site is reported'
        Check ((Run-Rf @('-Pairs', 'tooled up:cgw')) -eq 2) 'refresh: a wrong pair is refused'
        # L60: -FromShop reads the shop address from the products' links; without one it stops and changes nothing.
        $fileCallsBefore = ([regex]::Matches((RfCalls), '--file')).Count
        Check ((Run-Rf @('-Pairs', 'tooled-up:cgw', '-FromShop', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ REFRESH TOOLED-UP CGW')) -eq 10) 'refresh -FromShop without a shop address in the links: stops (exit 10)'
        Check (([regex]::Matches((RfCalls), '--file')).Count -eq $fileCallsBefore) 'refresh -FromShop without a shop address: changes nothing'
        Check ((RfCalls) -match 'is_active, affiliate_url FROM products') 'refresh -FromShop: reads the product links'
        $rfLast = @(Get-ChildItem -LiteralPath $rfOut -Filter 'REFRESH_*.txt' | Sort-Object LastWriteTime)
        Check (([System.IO.File]::ReadAllText($rfLast[$rfLast.Count - 1].FullName)).Contains('Δεν βρήκα τη διεύθυνση του καταστήματος')) 'refresh -FromShop: says why it stopped'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 8c4. reports-to-clipboard.ps1 (one paste, several tools, one Ctrl+V; lessons L122)
Write-Host 'reports-to-clipboard.ps1'
$rcTool = Join-Path (Join-Path $repo 'tools') 'reports-to-clipboard.ps1'
$rcOut = Join-Path $work 'rc-out'
New-Item -ItemType Directory -Path (Join-Path $rcOut 'REFRESH_PLAN_x') -Force | Out-Null
$rcOld = Join-Path $rcOut 'IMPORT_OLD_CGW_20261001_100000.txt'
[System.IO.File]::WriteAllText($rcOld, 'old report', (New-Object System.Text.UTF8Encoding($true)))
(Get-Item -LiteralPath $rcOld).LastWriteTime = (Get-Date).AddDays(-2)
$rcSince = (Get-Date).AddMinutes(-1).ToString('yyyyMMddHHmmss')
[System.IO.File]::WriteAllText((Join-Path $rcOut 'IMPORT_SGS-CONSTRUCTION_CGW_x.txt'), 'first report Ω', (New-Object System.Text.UTF8Encoding($true)))
[System.IO.File]::WriteAllText((Join-Path $rcOut 'REFRESH_x.txt'), 'second report', (New-Object System.Text.UTF8Encoding($true)))
[System.IO.File]::WriteAllText((Join-Path (Join-Path $rcOut 'REFRESH_PLAN_x') 'report.txt'), 'inner plan file', (New-Object System.Text.UTF8Encoding($true)))
New-Item -ItemType Directory -Path (Join-Path $rcOut 'IMPORT_PLAN_sgs-construction_x') -Force | Out-Null
[System.IO.File]::WriteAllText((Join-Path (Join-Path $rcOut 'IMPORT_PLAN_sgs-construction_x') 'report.txt'), 'import plan samples', (New-Object System.Text.UTF8Encoding($true)))
# Clear, different times (two files written in the same instant would have no order).
(Get-Item -LiteralPath (Join-Path $rcOut 'IMPORT_SGS-CONSTRUCTION_CGW_x.txt')).LastWriteTime = (Get-Date).AddSeconds(-30)
(Get-Item -LiteralPath (Join-Path (Join-Path $rcOut 'IMPORT_PLAN_sgs-construction_x') 'report.txt')).LastWriteTime = (Get-Date).AddSeconds(-25)
(Get-Item -LiteralPath (Join-Path $rcOut 'REFRESH_x.txt')).LastWriteTime = (Get-Date).AddSeconds(-20)
New-Item -ItemType Directory -Path (Join-Path $rcOut 'AGW_IMPORT_PLAN_x'), (Join-Path $rcOut 'AWIN_FEED_SAMPLE_31711_x') -Force | Out-Null
[System.IO.File]::WriteAllText((Join-Path (Join-Path $rcOut 'AGW_IMPORT_PLAN_x') 'report.txt'), 'agw plan text', (New-Object System.Text.UTF8Encoding($true)))
[System.IO.File]::WriteAllText((Join-Path (Join-Path $rcOut 'AWIN_FEED_SAMPLE_31711_x') 'report.txt'), 'feed sample text', (New-Object System.Text.UTF8Encoding($true)))
& $exe -NoProfile -ExecutionPolicy Bypass -File $rcTool -Since $rcSince -OutDir $rcOut -NoClipboard | Out-Null
Check ($LASTEXITCODE -eq 0) 'reports-to-clipboard: exit 0'
$rcAll = @(Get-ChildItem -LiteralPath $rcOut -File -Filter 'REPORTS_*.txt')
$rcText = ''
if ($rcAll.Count -eq 1) { $rcText = [System.IO.File]::ReadAllText($rcAll[0].FullName, [System.Text.Encoding]::UTF8) }
Check ($rcText.Contains('first report ' + [string][char]0x03A9) -and $rcText.Contains('second report')) 'reports-to-clipboard: joins the reports of this paste (UTF-8 kept)'
Check ($rcText.IndexOf('first report') -lt $rcText.IndexOf('second report')) 'reports-to-clipboard: oldest first'
Check (-not $rcText.Contains('old report') -and -not $rcText.Contains('inner plan file')) 'reports-to-clipboard: leaves out older reports and refresh plan folders'
Check ($rcText.Contains('import plan samples') -and $rcText.Contains('IMPORT_PLAN_sgs-construction_x\report.txt')) 'reports-to-clipboard: adds the full import plan of the same paste (L14 samples)'
Check ($rcText.Contains('agw plan text') -and $rcText.Contains('feed sample text')) 'reports-to-clipboard: adds the AGW plan and the Awin feed sample of the same paste'
# A batch report already holds every plan of its batch: the plans are not added twice; a massive inventory is added.
New-Item -ItemType Directory -Path (Join-Path $rcOut 'MASSIVE_INVENTORY_x') -Force | Out-Null
[System.IO.File]::WriteAllText((Join-Path (Join-Path $rcOut 'MASSIVE_INVENTORY_x') 'report.txt'), 'inventory lines', (New-Object System.Text.UTF8Encoding($true)))
[System.IO.File]::WriteAllText((Join-Path $rcOut 'IMPORT_BATCH_x.txt'), 'batch with its plans', (New-Object System.Text.UTF8Encoding($true)))
Get-ChildItem -LiteralPath $rcOut -File -Filter 'REPORTS_*.txt' | Remove-Item
& $exe -NoProfile -ExecutionPolicy Bypass -File $rcTool -Since $rcSince -OutDir $rcOut -NoClipboard | Out-Null
$rcAll = @(Get-ChildItem -LiteralPath $rcOut -File -Filter 'REPORTS_*.txt')
$rcText = ''
if ($rcAll.Count -eq 1) { $rcText = [System.IO.File]::ReadAllText($rcAll[0].FullName, [System.Text.Encoding]::UTF8) }
Check ($rcText.Contains('batch with its plans') -and $rcText.Contains('inventory lines') -and -not $rcText.Contains('import plan samples') -and -not $rcText.Contains('agw plan text') -and $rcText.Contains('feed sample text')) 'reports-to-clipboard: with a batch report the plans are not added twice; the massive inventory is added'
& $exe -NoProfile -ExecutionPolicy Bypass -File $rcTool -Since 'yesterday' -OutDir $rcOut -NoClipboard | Out-Null
Check ($LASTEXITCODE -eq 2) 'reports-to-clipboard: a wrong -Since stops'

# 8c5. import-why.ps1 (lessons L352): read-only reasons for pairs a night run left out.
Write-Host 'import-why.ps1'
$iwTool = Join-Path (Join-Path $repo 'tools') 'import-why.ps1'
$iwOut = Join-Path $work 'iw-out'
$iwArch = Join-Path $work 'iw-archive'
New-Item -ItemType Directory -Path $iwOut, $iwArch -Force | Out-Null
& $exe -NoProfile -ExecutionPolicy Bypass -File $iwTool -Archive (Join-Path $work 'iw-none') -OutDir $iwOut -NoClipboard | Out-Null
Check ($LASTEXITCODE -eq 2) 'import-why: no feed folder, stops and changes nothing'
& $exe -NoProfile -ExecutionPolicy Bypass -File $iwTool -Archive $iwArch -OutDir $iwOut -NoClipboard | Out-Null
Check ($LASTEXITCODE -eq 2) 'import-why: no OVERNIGHT_IMPORT report, stops'
[System.IO.File]::WriteAllText((Join-Path $iwArch 'AWIN_116033_1001.csv.gz'), 'x', (New-Object System.Text.UTF8Encoding($false)))
(Get-Item -LiteralPath (Join-Path $iwArch 'AWIN_116033_1001.csv.gz')).LastWriteTime = (Get-Date).AddHours(-50)
$iwRep = '  ' + [string][char]0x03AD + [string][char]0x03BE + [string][char]0x03C9 + ': bazta-ie:wgw: exit 10'
[System.IO.File]::WriteAllText((Join-Path $iwOut 'OVERNIGHT_IMPORT_20261222_030200.txt'), ("x`r`n" + $iwRep + "`r`n"), (New-Object System.Text.UTF8Encoding($true)))
& $exe -NoProfile -ExecutionPolicy Bypass -File $iwTool -Archive $iwArch -OutDir $iwOut -NoClipboard | Out-Null
Check ($LASTEXITCODE -eq 0) 'import-why: reads the newest OVERNIGHT_IMPORT report, exit 0'
$iwAll = @(Get-ChildItem -LiteralPath $iwOut -File -Filter 'IMPORT_WHY_*.txt')
$iwText = ''
if ($iwAll.Count -eq 1) { $iwText = [System.IO.File]::ReadAllText($iwAll[0].FullName, [System.Text.Encoding]::UTF8) }
Check ($iwText.Contains('bazta-ie -> WGW') -and $iwText.Contains('AWIN_116033_1001.csv.gz')) 'import-why: lists the pair and its feed file'
Check ($iwText.Contains([string][char]0x03A0 + [string][char]0x0391 + [string][char]0x039B + [string][char]0x0399 + [string][char]0x039F)) 'import-why: an old feed file is marked (Greek kept)'
Check (@(Get-ChildItem -LiteralPath $iwArch -File).Count -eq 1) 'import-why: the feed folder is left as it was'

# 8c5. cj-feed-download.ps1 (CJ Affiliate catalogues, lessons L86) with a fake CJ API (Windows only: DPAPI token file)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'cj-feed-download.ps1 (fake CJ API)'
    $cjDir = Join-Path $work 'cj'
    $cjArch = Join-Path $cjDir 'archive'
    $cjOut = Join-Path $cjDir 'out'
    New-Item -ItemType Directory -Path $cjArch, $cjOut -Force | Out-Null
    $cjToken = 'cjToken' + ([guid]::NewGuid().ToString('N').Substring(0, 16))
    $cjTokenFile = Join-Path $cjDir 'cj-token.dat'
    [System.IO.File]::WriteAllText($cjTokenFile, (ConvertFrom-SecureString (ConvertTo-SecureString $cjToken -AsPlainText -Force)), [System.Text.Encoding]::ASCII)
    $cjSrv = Join-Path $cjDir 'server.js'
    Write-Utf8 $cjSrv @'
const http = require('http');
const token = process.argv[2];
const p = i => ({ id: 'XP-' + i, title: 'Xplora X6Play Kids Smartwatch ' + i, brand: 'Xplora', link: 'https://xplora.co.uk/products/x6play-' + i,
  imageLink: 'https://cdn.shopify.com/x' + i + '.png', availability: 'in stock', advertiserId: '5175167', advertiserName: 'XPLORA UK',
  price: { amount: 149.99, currency: 'GBP' }, salePrice: { amount: 129.99, currency: 'GBP' }, linkCode: { clickUrl: 'https://www.anrdoezrs.net/click-101917444-1?u=' + i } });
http.createServer((q, s) => {
  let b = ''; q.on('data', c => b += c); q.on('end', () => {
    const send = x => { s.writeHead(200, { 'Content-Type': 'application/json' }); s.end(JSON.stringify(x)); };
    if (q.headers.authorization !== 'Bearer ' + token) { s.writeHead(401); return s.end('{"errors":[{"message":"Unauthorized"}]}'); }
    const query = JSON.parse(b).query;
    if (query.includes('__schema') || query.includes('__type')) return send({ errors: [{ message: 'introspection is off' }] });
    if (!query.includes('companyId: "7806395"')) return send({ errors: [{ message: 'Not authorized for this company' }] });
    send({ data: { shoppingProducts: { totalCount: 2, count: 2, resultList: [p(1), p(2)] } } });
  });
}).listen(8799, '127.0.0.1');
'@
    $cjProc = Start-Process -FilePath (Get-Command node).Source -ArgumentList @($cjSrv, $cjToken) -PassThru -WindowStyle Hidden
    Start-Sleep -Seconds 2
    try {
        $cjTool = Join-Path (Join-Path $repo 'tools') 'cj-feed-download.ps1'
        $cjArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $cjTool, '-TokenFile', $cjTokenFile, '-Archive', $cjArch, '-Api', 'http://127.0.0.1:8799/query',
            '-Cid', '8114224,7806395', '-PauseMs', '0', '-OutDir', $cjOut, '-NoClipboard')
        & $exe @cjArgs | Out-Null
        Check ($LASTEXITCODE -eq 0) 'cj-feed-download: read-only run, exit 0'
        $cjRep = [System.IO.File]::ReadAllText((@(Get-ChildItem -LiteralPath $cjOut -Filter 'CJ_FEED_DOWNLOAD_*.txt')[0]).FullName)
        Check ($cjRep.Contains('(CID) που δούλεψε: 7806395') -and $cjRep.Contains('CID 8114224 δεν δούλεψε')) 'cj-feed-download: finds the CJ account id that works'
        Check ($cjRep.Contains('5175167: προϊόντα στο CJ: 2') -and $cjRep.Contains('link CJ: www.anrdoezrs.net')) 'cj-feed-download: products and samples with the CJ link'
        Check (@(Get-ChildItem -LiteralPath $cjArch -File).Count -eq 0) 'cj-feed-download: read-only writes no feed'
        & $exe @($cjArgs + @('-Apply', '-Approve', 'wrong phrase')) | Out-Null
        Check ($LASTEXITCODE -eq 1 -and @(Get-ChildItem -LiteralPath $cjArch -File).Count -eq 0) 'cj-feed-download: a wrong phrase changes nothing'
        & $exe @($cjArgs + @('-Apply', '-Approve', ('ΕΓΚΡΙΝΩ CJ FEED DOWNLOAD'))) | Out-Null
        Check ($LASTEXITCODE -eq 0 -and (Test-Path -LiteralPath (Join-Path $cjArch 'CJ_5175167.csv.gz'))) 'cj-feed-download: with the phrase the feed is saved as CJ_5175167.csv.gz'
        $cjAll = (@(Get-ChildItem -LiteralPath $cjOut -Filter 'CJ_FEED_DOWNLOAD_*.txt') | ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }) -join "`n"
        Check ($cjAll.Contains('OK, 2 προϊόντα') -and $cjAll.Contains('με link του CJ: 2')) 'cj-feed-download: report counts the products and their CJ links'
        Check (-not $cjAll.Contains($cjToken)) 'cj-feed-download: the token is in no report'
        # L96: -ListFeeds is read-only (with -Apply it refuses); this fake API has no feed list, so the report says so.
        $cjFiles = @(Get-ChildItem -LiteralPath $cjArch -File).Count
        & $exe @($cjArgs + @('-ListFeeds', '-Apply')) | Out-Null
        Check ($LASTEXITCODE -eq 2 -and @(Get-ChildItem -LiteralPath $cjArch -File).Count -eq $cjFiles) 'cj-feed-download: -ListFeeds with -Apply refuses and changes nothing'
        Remove-Item -LiteralPath (Join-Path $cjOut '*') -Force -ErrorAction SilentlyContinue
        & $exe @($cjArgs + @('-ListFeeds')) | Out-Null
        $cjList = (@(Get-ChildItem -LiteralPath $cjOut -Filter 'CJ_FEED_DOWNLOAD_*.txt') | ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }) -join "`n"
        Check ($LASTEXITCODE -eq 0 -and $cjList.Contains('Η λίστα feeds δεν ήρθε') -and $cjList.Contains('Μόνο ανάγνωση: δεν κατέβηκε τίποτα') -and @(Get-ChildItem -LiteralPath $cjArch -File).Count -eq $cjFiles) 'cj-feed-download: -ListFeeds is read-only and says when the feed list is missing'
        # L161: -Search reads only what CJ's keyword search finds; without a keyword argument in the API it reads nothing.
        $cjFiles = @(Get-ChildItem -LiteralPath $cjArch -File).Count
        & $exe @($cjArgs + @('-Search', 'Bad Name!')) | Out-Null
        Check ($LASTEXITCODE -eq 2) 'cj-feed-download: a wrong search name stops (exit 2)'
        Remove-Item -LiteralPath (Join-Path $cjOut '*') -Force -ErrorAction SilentlyContinue
        & $exe @($cjArgs + @('-Advertiser', '3992613', '-Search', 'kids-winter-boots', '-Apply', '-Approve', ('ΕΓΚΡΙΝΩ CJ FEED DOWNLOAD'))) | Out-Null
        $cjSearch = (@(Get-ChildItem -LiteralPath $cjOut -Filter 'CJ_FEED_DOWNLOAD_*.txt') | ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }) -join "`n"
        Check ($LASTEXITCODE -eq 4 -and $cjSearch.Contains('keyword search') -and @(Get-ChildItem -LiteralPath $cjArch -File).Count -eq $cjFiles) 'cj-feed-download: -Search without keyword search in the API downloads nothing'
        $cjPlanOut = Join-Path $cjDir 'plan'
        & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool legacy-import-plan -Retailer 'xplora' -Archive $cjArch -OutDir $cjPlanOut -NoClipboard | Out-Null
        $cjPlan = @(Get-ChildItem -LiteralPath $cjPlanOut -Recurse -Filter 'report.txt')
        $cjPlanText = ''
        if ($cjPlan.Count -eq 1) { $cjPlanText = [System.IO.File]::ReadAllText($cjPlan[0].FullName) }
        Check ($cjPlanText.Contains('XPLORA UK - CJ 5175167') -and $cjPlanText.Contains('2 would be imported')) 'cj-feed-download: the import plan reads the CJ feed'
    } finally {
        if ($cjProc -and -not $cjProc.HasExited) { Stop-Process -Id $cjProc.Id -Force -ErrorAction SilentlyContinue }
    }
}

# 8c6. daisycon-feed-download.ps1 (Daisycon product feeds through its API, lessons L128) with a fake Daisycon (Windows only: DPAPI)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'daisycon-feed-download.ps1 (fake Daisycon sign-in, API and feed)'
    $dcDir = Join-Path $work 'dc'
    $dcArch = Join-Path $dcDir 'archive'
    $dcOut = Join-Path $dcDir 'out'
    New-Item -ItemType Directory -Path $dcArch, $dcOut -Force | Out-Null
    $dcRefresh = 'dcRefresh' + ([guid]::NewGuid().ToString('N').Substring(0, 16))
    $dcSecretFile = Join-Path $dcDir 'daisycon-oauth.dat'
    $dcJson = (New-Object PSObject -Property @{ client = 'gwclient1'; secret = 'dcSecretValue1'; refresh = $dcRefresh }) | ConvertTo-Json -Compress
    [System.IO.File]::WriteAllText($dcSecretFile, (ConvertFrom-SecureString (ConvertTo-SecureString $dcJson -AsPlainText -Force)), [System.Text.Encoding]::ASCII)
    $dcSrv = Join-Path $dcDir 'server.js'
    Write-Utf8 $dcSrv @'
const http = require('http');
const refresh = process.argv[2];
let current = refresh;
const p = i => ({ product_info: { title: 'Wollen trui ' + i, link: 'https://ds1.nl/c/?si=16029&li=1&wi=447289&dl=https%3A%2F%2Fwww.laredoute.nl%2Fp' + i, price: '39.99',
  images: [{ location: 'https://img.laredoute.nl/' + i + '.jpg' }], in_stock: true, sku: 'LR-' + i } });
http.createServer((q, s) => {
  let b = ''; q.on('data', c => b += c); q.on('end', () => {
    const u = new URL(q.url, 'http://127.0.0.1:8798');
    const send = (code, x) => { s.writeHead(code, { 'Content-Type': 'application/json' }); s.end(JSON.stringify(x)); };
    if (u.pathname === '/oauth/access-token') {
      const f = new URLSearchParams(b);
      if (f.get('grant_type') !== 'refresh_token' || f.get('refresh_token') !== current || f.get('client_id') !== 'gwclient1') return send(400, { error: 'invalid_grant' });
      current = 'rotated' + Date.now();
      return send(200, { access_token: 'acc1', refresh_token: current, expires_in: 3600 });
    }
    if (q.headers.authorization !== 'Bearer acc1' && u.pathname.startsWith('/publishers')) return send(401, { error: 'unauthorized' });
    if (u.pathname === '/publishers') return send(200, [{ id: 777 }]);
    if (u.pathname === '/publishers/777/productfeeds.v2/program') {
      if (u.searchParams.get('program_id') !== '16029') return send(200, []);
      return send(200, [{ id: 5, url: 'http://127.0.0.1:8798/datafeed/?media_id=#MEDIA_ID#&program_id=16029&standard_id=2&language_code=en&locale_id=#LOCALE_ID#', language_code: 'en', locale_ids: [6], currency_code: 'EUR', products: 3 }]);
    }
    if (u.pathname === '/datafeed/') {
      if (u.searchParams.get('media_id') !== '447289' || u.searchParams.get('locale_id') !== '6') return send(400, { error: 'Missing the following parameters: locale_id' });
      const n = Number(u.searchParams.get('per_page')) === 2 ? 2 : 3;
      return send(200, { datafeed: { programs: [{ program_info: { id: 16029, name: 'La Redoute NL', currency: 'EUR' }, products: Array.from({ length: n }, (_, i) => p(i + 1)) }] } });
    }
    send(404, { error: 'not found' });
  });
}).listen(8798, '127.0.0.1');
'@
    $dcProc = Start-Process -FilePath (Get-Command node).Source -ArgumentList @($dcSrv, $dcRefresh) -PassThru -WindowStyle Hidden
    Start-Sleep -Seconds 2
    try {
        $dcTool = Join-Path (Join-Path $repo 'tools') 'daisycon-feed-download.ps1'
        $dcArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $dcTool, '-Program', '16029,22318', '-Base', 'http://127.0.0.1:8798', '-SecretFile', $dcSecretFile,
            '-Archive', $dcArch, '-PauseMs', '0', '-OutDir', $dcOut, '-NoClipboard')
        $dcBefore = [System.IO.File]::ReadAllText($dcSecretFile)
        & $exe @dcArgs | Out-Null
        Check ($LASTEXITCODE -eq 0) 'daisycon-feed-download: read-only run, exit 0'
        $dcRep = [System.IO.File]::ReadAllText((@(Get-ChildItem -LiteralPath $dcOut -Filter 'DAISYCON_FEED_DOWNLOAD_*.txt')[0]).FullName)
        Check ($dcRep.Contains('16029 La Redoute NL') -and $dcRep.Contains('link Daisycon: ds1.nl') -and $dcRep.Contains('22318: δεν βγήκε feed')) 'daisycon-feed-download: feeds from the API, samples with the Daisycon link, a programme without a feed reported'
        Check (@(Get-ChildItem -LiteralPath $dcArch -File).Count -eq 0) 'daisycon-feed-download: read-only writes no feed'
        Check ([System.IO.File]::ReadAllText($dcSecretFile) -ne $dcBefore) 'daisycon-feed-download: the renewed sign-in is saved (encrypted)'
        & $exe @($dcArgs + @('-Apply', '-Approve', 'wrong phrase')) | Out-Null
        Check ($LASTEXITCODE -eq 1 -and @(Get-ChildItem -LiteralPath $dcArch -File).Count -eq 0) 'daisycon-feed-download: a wrong phrase changes nothing'
        & $exe @($dcArgs + @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ DAISYCON FEED DOWNLOAD')) | Out-Null
        Check ($LASTEXITCODE -eq 0 -and (Test-Path -LiteralPath (Join-Path $dcArch 'DAISYCON_16029.csv.gz'))) 'daisycon-feed-download: with the phrase the feed is saved as DAISYCON_16029.csv.gz'
        $dcAll = (@(Get-ChildItem -LiteralPath $dcOut -Filter 'DAISYCON_FEED_DOWNLOAD_*.txt') | ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }) -join "`n"
        Check ($dcAll.Contains('OK, 3 προϊόντα') -and $dcAll.Contains('με link του Daisycon: 3') -and $dcAll.Contains('νόμισμα: EUR')) 'daisycon-feed-download: report counts the products and their Daisycon links'
        Check (-not $dcAll.Contains($dcRefresh) -and -not $dcAll.Contains('dcSecretValue1') -and -not $dcAll.Contains('rotated')) 'daisycon-feed-download: no key or sign-in in any report'
        # Lessons L163 (TEMU INT): every feed listed, -Country keeps only a feed for that country, -MaxProducts stops a big one.
        Get-ChildItem -LiteralPath $dcOut -Filter 'DAISYCON_FEED_DOWNLOAD_*.txt' | Remove-Item -Force
        & $exe @($dcArgs + @('-Country', 'GB', '-Currency', 'GBP')) | Out-Null
        $dcGb = (@(Get-ChildItem -LiteralPath $dcOut -Filter 'DAISYCON_FEED_DOWNLOAD_*.txt') | ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }) -join "`n"
        Check ($LASTEXITCODE -eq 0 -and $dcGb.Contains('feed 5: γλώσσα en, νόμισμα EUR, προϊόντα 3') -and $dcGb.Contains('no product feed for GB') -and $dcGb.Contains('χώρα GB | νόμισμα GBP')) 'daisycon-feed-download: every feed listed, -Country GB leaves out a feed that does not serve the UK'
        Get-ChildItem -LiteralPath $dcOut -Filter 'DAISYCON_FEED_DOWNLOAD_*.txt' | Remove-Item -Force
        & $exe @($dcArgs + @('-MaxProducts', '2')) | Out-Null
        $dcMax = (@(Get-ChildItem -LiteralPath $dcOut -Filter 'DAISYCON_FEED_DOWNLOAD_*.txt') | ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }) -join "`n"
        Check ($LASTEXITCODE -eq 0 -and $dcMax.Contains('πάνω από το όριο 2')) 'daisycon-feed-download: a feed over -MaxProducts is listed but not downloaded'
        & $exe @($dcArgs + @('-Country', 'GBR')) | Out-Null
        Check ($LASTEXITCODE -eq 2) 'daisycon-feed-download: a wrong country is refused'
        & $exe @($dcArgs + @('-Country', 'GB,US', '-Currency', 'GBP')) | Out-Null
        Check ($LASTEXITCODE -eq 2) 'daisycon-feed-download: several countries take each their own currency (no -Currency)'
        & $exe -NoProfile -ExecutionPolicy Bypass -File $dcTool -Program '16029' -Base 'https://evil.example' -SecretFile $dcSecretFile -Archive $dcArch -OutDir $dcOut -NoClipboard | Out-Null
        Check ($LASTEXITCODE -eq 2) 'daisycon-feed-download: refuses an address that is not Daisycon or the local test server'
    } finally {
        if ($dcProc -and -not $dcProc.HasExited) { Stop-Process -Id $dcProc.Id -Force -ErrorAction SilentlyContinue }
    }
}

# 8c6b. linkwise-feed-download.ps1 (Linkwise product feeds, Greece and Cyprus, lessons L199) with a fake Linkwise (Windows only: DPAPI)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'linkwise-feed-download.ps1 (code in DPAPI, fake feed, old copy kept)'
    $lwDir = Join-Path $work 'lw'
    $lwArch = Join-Path $lwDir 'archive'
    $lwOut = Join-Path $lwDir 'out'
    New-Item -ItemType Directory -Path $lwArch, $lwOut -Force | Out-Null
    # A made-up code, written in two parts so no affiliate code appears in the repository (L199).
    $lwCode = 'CD' + '0004321'
    $lwSecretFile = Join-Path $lwDir 'linkwise-code.dat'
    [System.IO.File]::WriteAllText($lwSecretFile, (ConvertFrom-SecureString (ConvertTo-SecureString $lwCode -AsPlainText -Force)), [System.Text.Encoding]::ASCII)
    $lwSrv = Join-Path $lwDir 'server.js'
    Write-Utf8 $lwSrv @'
const http = require('http');
const code = process.argv[2];
const cols = ['product_id', 'product_name', 'category', 'tracking_url', 'image_url', 'in_stock', 'price', 'program_name'];
http.createServer((q, s) => {
  const m = /^\/feeds\/1\.2\/([^/]+)\/programs-joined\/columns-[^/]+\/catinc-0\/catex-0\/proginc-(\d+)\/progex-0\/feed\.csv$/.exec(q.url);
  if (!m || m[1] !== code) { s.writeHead(403); return s.end('no'); }
  if (m[2] === '5') { s.writeHead(200, { 'Content-Type': 'text/csv' }); return s.end(''); }
  if (m[2] !== '11532') { s.writeHead(200); return s.end(cols.join(',') + '\n'); }
  const rows = [1, 2, 3].map(i => [String(i), 'Βάζο κεραμικό ' + i, 'Διακόσμηση&gt;Βάζα', 'https://go.linkwi.se/z/11532-0/' + code + '/?lnkurl=https%3A%2F%2Fwww.24home.gr%2Fp' + i,
    'https://img.24home.gr/' + i + '.jpg', 'Y', '24,90', '24home.gr'].map(v => '"' + v + '"').join(','));
  s.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8' });
  s.end(cols.join(',') + '\n' + rows.join('\n') + '\n');
}).listen(8799, '127.0.0.1');
'@
    $lwProc = Start-Process -FilePath (Get-Command node).Source -ArgumentList @($lwSrv, $lwCode) -PassThru -WindowStyle Hidden
    Start-Sleep -Seconds 2
    try {
        $lwTool = Join-Path (Join-Path $repo 'tools') 'linkwise-feed-download.ps1'
        $lwArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $lwTool, '-Program', '11532,11533,5', '-Base', 'http://127.0.0.1:8799', '-SecretFile', $lwSecretFile,
            '-Archive', $lwArch, '-OutDir', $lwOut, '-NoClipboard')
        & $exe @lwArgs | Out-Null
        Check ($LASTEXITCODE -eq 0 -and @(Get-ChildItem -LiteralPath $lwArch -File).Count -eq 0) 'linkwise-feed-download: read-only run, exit 0, nothing downloaded'
        & $exe @($lwArgs + @('-Apply', '-Approve', 'wrong phrase')) | Out-Null
        Check ($LASTEXITCODE -eq 1 -and @(Get-ChildItem -LiteralPath $lwArch -File).Count -eq 0) 'linkwise-feed-download: a wrong phrase changes nothing'
        # L230: an old unfinished file of a programme of this run is cleared, the one of another programme is left alone.
        $lwStale = Join-Path $lwArch 'LINKWISE_11533.csv.gz.part'
        $lwOther = Join-Path $lwArch 'LINKWISE_99999.csv.gz.part'
        Write-Utf8 $lwStale 'half'
        Write-Utf8 $lwOther 'other'
        (Get-Item -LiteralPath $lwStale).LastWriteTime = (Get-Date).AddHours(-2)
        (Get-Item -LiteralPath $lwOther).LastWriteTime = (Get-Date).AddHours(-2)
        & $exe @($lwArgs + @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ LINKWISE FEED DOWNLOAD')) | Out-Null
        Check ($LASTEXITCODE -eq 0 -and (Test-Path -LiteralPath (Join-Path $lwArch 'LINKWISE_11532.csv.gz')) -and -not (Test-Path -LiteralPath (Join-Path $lwArch 'LINKWISE_11533.csv.gz'))) 'linkwise-feed-download: with the phrase the feed is saved as LINKWISE_11532.csv.gz, an empty one is not'
        $lwAll = (@(Get-ChildItem -LiteralPath $lwOut -Filter 'LINKWISE_FEED_DOWNLOAD_*.txt') | ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }) -join "`n"
        Check ($lwAll.Contains('11532: OK, 3 προϊόντα') -and $lwAll.Contains('11533: δεν κατέβηκε')) 'linkwise-feed-download: report counts the products and names the empty feed'
        Check ($lwAll.Contains('5: δεν κατέβηκε (empty answer (0 bytes') -and $lwAll.Contains('δεν έχει product feed για εμάς')) 'linkwise-feed-download (L230): a one-digit programme is asked, and an empty answer is explained'
        Check (-not (Test-Path -LiteralPath $lwStale) -and (Test-Path -LiteralPath $lwOther) -and $lwAll.Contains('LINKWISE_11533.csv.gz.part') -and -not $lwAll.Contains('LINKWISE_99999')) 'linkwise-feed-download (L230): clears only the old unfinished file of its own programme'
        Check (-not $lwAll.Contains($lwCode) -and -not $lwAll.Contains('0004321')) 'linkwise-feed-download: the code is in no report'
        & $exe @($lwArgs + @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ LINKWISE FEED DOWNLOAD')) | Out-Null
        Check ($LASTEXITCODE -eq 0 -and @(Get-ChildItem -LiteralPath (Join-Path $lwArch '_old') -Recurse -File -Filter 'LINKWISE_11532.csv.gz').Count -eq 1) 'linkwise-feed-download: a second download keeps the old copy in _old'
        # L230: a .part written a moment ago means another download is running: stop, change nothing.
        $lwBusy = Join-Path $lwArch 'LINKWISE_11532.csv.gz.part'
        Write-Utf8 $lwBusy 'busy'
        $lwBefore = (Get-Item -LiteralPath (Join-Path $lwArch 'LINKWISE_11532.csv.gz')).LastWriteTimeUtc
        & $exe @($lwArgs + @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ LINKWISE FEED DOWNLOAD')) | Out-Null
        Check ($LASTEXITCODE -eq 5 -and (Test-Path -LiteralPath $lwBusy) -and (Get-Item -LiteralPath (Join-Path $lwArch 'LINKWISE_11532.csv.gz')).LastWriteTimeUtc -eq $lwBefore) 'linkwise-feed-download (L230): another download still writing stops the run, nothing changes'
        Remove-Item -LiteralPath $lwBusy -Force
        & $exe -NoProfile -ExecutionPolicy Bypass -File $lwTool -Program '11532' -Base 'https://evil.example' -SecretFile $lwSecretFile -Archive $lwArch -OutDir $lwOut -NoClipboard | Out-Null
        Check ($LASTEXITCODE -eq 2) 'linkwise-feed-download: refuses an address that is not Linkwise or the local test server'
        & $exe -NoProfile -ExecutionPolicy Bypass -File $lwTool -Program 'x1' -SecretFile $lwSecretFile -Archive $lwArch -OutDir $lwOut -NoClipboard | Out-Null
        Check ($LASTEXITCODE -eq 2) 'linkwise-feed-download: a wrong programme number is refused'
    } finally {
        if ($lwProc -and -not $lwProc.HasExited) { Stop-Process -Id $lwProc.Id -Force -ErrorAction SilentlyContinue }
    }
}

# 8c6d. adtraction-feed-download.ps1 (Adtraction API v3, UK programmes of 23 Nov 2026, lessons L221) with a fake Adtraction
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'adtraction-feed-download.ps1 (token in DPAPI, approved programmes, JSON feed to ADTRACTION_<id>.csv.gz)'
    $atDir = Join-Path $work 'at'
    $atArch = Join-Path $atDir 'archive'
    $atOut = Join-Path $atDir 'out'
    New-Item -ItemType Directory -Path $atArch, $atOut -Force | Out-Null
    # A made-up token, written in two parts so no token appears in the repository.
    $atToken = 'TEST' + 'TOKEN0123456789ABCDEF'
    $atSecretFile = Join-Path $atDir 'adtraction-token.dat'
    [System.IO.File]::WriteAllText($atSecretFile, (ConvertFrom-SecureString (ConvertTo-SecureString $atToken -AsPlainText -Force)), [System.Text.Encoding]::ASCII)
    $atSrv = Join-Path $atDir 'server.js'
    Write-Utf8 $atSrv @'
const http = require('http');
const token = process.argv[2];
http.createServer((q, s) => {
  let b = '';
  q.on('data', c => { b += c; });
  q.on('end', () => {
    if (q.headers['x-token'] !== token) { s.writeHead(401); return s.end('{}'); }
    const body = b ? JSON.parse(b) : {};
    s.writeHead(200, { 'Content-Type': 'application/json' });
    if (q.url === '/v3/partner/programs/') {
      return s.end(JSON.stringify([
        { programId: 1500, programName: 'Living Chic', market: 'GB', currency: 'GBP', approvalStatus: 1, feeds: [{ feedId: 1, name: 'Main', numberOfProducts: 3, lastUpdated: '2026-11-23' }] },
        { programId: 1501, programName: 'Empty Shop', market: 'GB', currency: 'GBP', approvalStatus: 1, feeds: [{ feedId: 2, name: 'Main', numberOfProducts: 0, lastUpdated: '2026-11-23' }] }]));
    }
    if (q.url === '/v3/partner/products/feed/' && body.programId === 1500 && body.channelId === 12345) {
      return s.end(JSON.stringify([1, 2, 3].map(i => ({ productName: 'Sofa ' + i, productPrice: 199 + i, currency: 'GBP', productUrl: 'https://www.livingchic.co.uk/p' + i,
        trackingUrl: i === 1 ? 'https://at.livingchic.co.uk/t/t?a=1500&as=12345&t=2&tk=1&url=x' : '', imageUrl: 'https://img.livingchic.co.uk/' + i + '.jpg', inStock: true, sku: 'S' + i }))));
    }
    s.end('[]');
  });
}).listen(8798, '127.0.0.1');
'@
    $atProc = Start-Process -FilePath (Get-Command node).Source -ArgumentList @($atSrv, $atToken) -PassThru -WindowStyle Hidden
    Start-Sleep -Seconds 2
    try {
        $atTool = Join-Path (Join-Path $repo 'tools') 'adtraction-feed-download.ps1'
        $atArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $atTool, '-Channel', '12345', '-Base', 'http://127.0.0.1:8798', '-SecretFile', $atSecretFile,
            '-Archive', $atArch, '-OutDir', $atOut, '-NoClipboard')
        & $exe @atArgs | Out-Null
        Check ($LASTEXITCODE -eq 0 -and @(Get-ChildItem -LiteralPath $atArch -File).Count -eq 0) 'adtraction-feed-download check: read-only, exit 0, nothing downloaded'
        $atChk = (@(Get-ChildItem -LiteralPath $atOut -Filter 'ADTRACTION_FEED_CHECK_*.txt') | ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }) -join "`n"
        Check ($atChk.Contains('1500  Living Chic  [GB, GBP]  feed: 3') -and $atChk.Contains('Εγκεκριμένα προγράμματα (GB): 2')) 'adtraction-feed-download check: lists the approved programmes with their products'
        & $exe @($atArgs + @('-Step', 'download', '-Apply', '-Approve', 'wrong phrase')) | Out-Null
        Check ($LASTEXITCODE -eq 1 -and @(Get-ChildItem -LiteralPath $atArch -File).Count -eq 0) 'adtraction-feed-download: a wrong phrase changes nothing'
        & $exe @($atArgs + @('-Step', 'download', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ADTRACTION FEED DOWNLOAD')) | Out-Null
        Check ($LASTEXITCODE -eq 0 -and (Test-Path -LiteralPath (Join-Path $atArch 'ADTRACTION_1500.csv.gz')) -and -not (Test-Path -LiteralPath (Join-Path $atArch 'ADTRACTION_1501.csv.gz'))) 'adtraction-feed-download: with the phrase only the feed with products is saved'
        $atAll = (@(Get-ChildItem -LiteralPath $atOut -Filter 'ADTRACTION_FEED_*.txt') | ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }) -join "`n"
        Check ($atAll.Contains('1500 Living Chic: OK, 3 προϊόντα (2 με το βασικό deep link του Adtraction)')) 'adtraction-feed-download: the report counts the products and the built links'
        Check (-not $atAll.Contains($atToken) -and -not $atAll.Contains('TOKEN0123456789')) 'adtraction-feed-download: the token is in no report'
        & $exe -NoProfile -ExecutionPolicy Bypass -File $atTool -Channel '12345' -Base 'https://evil.example' -SecretFile $atSecretFile -Archive $atArch -OutDir $atOut -NoClipboard | Out-Null
        Check ($LASTEXITCODE -eq 2) 'adtraction-feed-download: refuses an address that is not Adtraction or the local test server'
        & $exe -NoProfile -ExecutionPolicy Bypass -File $atTool -Channel 'abc' -SecretFile $atSecretFile -Archive $atArch -OutDir $atOut -NoClipboard | Out-Null
        Check ($LASTEXITCODE -eq 2) 'adtraction-feed-download: a wrong channel is refused'
    } finally {
        if ($atProc -and -not $atProc.HasExited) { Stop-Process -Id $atProc.Id -Force -ErrorAction SilentlyContinue }
    }
}

# 8c6c. rakuten-feed-download.ps1 by SFTP only (lessons L219) with a fake SFTP server (Windows only: DPAPI, .cmd for npm ci)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'rakuten-feed-download.ps1 (SFTP only, host key pinned, one download per file, stream converter)'
    $rkSftp = Join-Path (Join-Path $repo 'tools') 'rakuten-sftp'
    $rkCmd = Join-Path ([System.IO.Path]::GetTempPath()) 'gw-test-rk-npm.cmd'
    [System.IO.File]::WriteAllText($rkCmd, "@echo off`r`ncd /d `"$rkSftp`"`r`ncall npm ci --omit=optional --no-audit --no-fund >nul 2>&1`r`n", [System.Text.Encoding]::ASCII)
    & $rkCmd
    Check ($LASTEXITCODE -eq 0 -and (Test-Path -LiteralPath (Join-Path (Join-Path $rkSftp 'node_modules') 'ssh2'))) 'rakuten sftp: npm ci of the pinned ssh2'
    Remove-Item -LiteralPath $rkCmd -ErrorAction SilentlyContinue
    $rkNodeTest = @(& node --test (Join-Path $rkSftp 'sftp.test.mjs') | ForEach-Object { "$_" })
    Check ($LASTEXITCODE -eq 0) ('rakuten sftp: client tests against the fake server (' + (($rkNodeTest | Where-Object { $_ -match '^# (pass|fail)' }) -join ' ') + ')')
    $rkDir = Join-Path $work 'rk'
    $rkSrvDir = Join-Path $rkDir 'server'
    $rkArch = Join-Path $rkDir 'archive'
    $rkOut = Join-Path $rkDir 'out'
    New-Item -ItemType Directory -Path $rkSrvDir, $rkArch, $rkOut -Force | Out-Null
    $rkMake = Join-Path $rkDir 'make.js'
    Write-Utf8 $rkMake @'
const zlib = require('zlib'), fs = require('fs');
const L = ['HDR|1606623|Cotton On UK|11/13/2026 06:00:00'];
for (let i = 1; i <= 3; i++) {
  const f = new Array(28).fill('');
  f[0] = String(i); f[1] = 'Classic Tee ' + i; f[2] = 'CO-' + i; f[3] = 'Mens'; f[4] = 'Tops';
  f[5] = 'https://click.linksynergy.com/link?id=abc123&offerid=1606623.100' + i + '&type=15&murl=' + encodeURIComponent('https://cottonon.com/GB/p/100' + i + '.html');
  f[6] = 'https://cottonon.com/img/' + i + '.jpg'; f[12] = '8.00'; f[13] = '12.00'; f[16] = 'Cotton On'; f[22] = 'in-stock'; f[25] = 'GBP';
  L.push(f.join('|'));
}
L.push('TRL|3');
fs.writeFileSync(process.argv[2], zlib.gzipSync(L.join('\n')));
'@
    & node $rkMake (Join-Path $rkSrvDir '1606623_4561_mp.txt.gz')
    Copy-Item -LiteralPath (Join-Path $rkSrvDir '1606623_4561_mp.txt.gz') -Destination (Join-Path $rkSrvDir '1606623_4561_mp.xml.gz')
    $rkUser = 'gw' + 'tester'
    $rkPass = 'pw-' + 'not-real-7731'
    $rkPortFile = Join-Path $rkDir 'port.txt'
    $rkProc = Start-Process -FilePath (Get-Command node).Source -ArgumentList @((Join-Path $rkSftp 'fake-server.mjs'), '--dir', $rkSrvDir, '--user', $rkUser, '--pass', $rkPass, '--port-file', $rkPortFile) -PassThru -WindowStyle Hidden
    for ($w = 0; $w -lt 40 -and -not (Test-Path -LiteralPath $rkPortFile); $w++) { Start-Sleep -Milliseconds 250 }
    try {
        $rkPort = ([System.IO.File]::ReadAllText($rkPortFile)).Trim()
        $rkSecret = Join-Path $rkDir 'rakuten-ftp.dat'
        $rkJson = (New-Object PSObject -Property @{ server = '127.0.0.1'; user = $rkUser; pass = $rkPass }) | ConvertTo-Json -Compress
        [System.IO.File]::WriteAllText($rkSecret, (ConvertFrom-SecureString (ConvertTo-SecureString $rkJson -AsPlainText -Force)), [System.Text.Encoding]::ASCII)
        $rkKey = Join-Path $rkDir 'hostkey.txt'
        $rkTool = Join-Path (Join-Path $repo 'tools') 'rakuten-feed-download.ps1'
        $rkArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $rkTool, '-Port', $rkPort, '-SecretFile', $rkSecret, '-HostKeyFile', $rkKey, '-Archive', $rkArch, '-OutDir', $rkOut, '-NoClipboard')
        & $exe @rkArgs | Out-Null
        $rkRep = (@(Get-ChildItem -LiteralPath $rkOut -Filter 'RAKUTEN_FEED_DOWNLOAD_*.txt') | ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }) -join "`n"
        Check ($LASTEXITCODE -eq 0 -and @(Get-ChildItem -LiteralPath $rkArch -File).Count -eq 0 -and (Test-Path -LiteralPath $rkKey)) 'rakuten: read-only run by SFTP, exit 0, nothing in the feed folder, host key kept'
        Check ($rkRep.Contains('κρυπτογραφημένη (SFTP)') -and $rkRep.Contains('MID 1606623 Cotton On UK') -and $rkRep.Contains('Classic Tee 1')) 'rakuten: the catalogue list and a sample from the first part of the file'
        Check ($rkRep.Contains('κρατάω το .txt.gz') -and $rkRep.Contains('Κατάλογοι στον server: 1 ')) 'rakuten: the same catalogue as .txt.gz and .xml.gz is one catalogue (the .txt.gz)'
        & $exe @($rkArgs + @('-Apply', '-Approve', 'wrong phrase')) | Out-Null
        Check ($LASTEXITCODE -eq 1 -and @(Get-ChildItem -LiteralPath $rkArch -File).Count -eq 0) 'rakuten: a wrong phrase changes nothing'
        & $exe @($rkArgs + @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ RAKUTEN FEED DOWNLOAD')) | Out-Null
        $rkRep = (@(Get-ChildItem -LiteralPath $rkOut -Filter 'RAKUTEN_FEED_DOWNLOAD_*.txt') | ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }) -join "`n"
        Check ($LASTEXITCODE -eq 0 -and (Test-Path -LiteralPath (Join-Path $rkArch 'RAKUTEN_1606623.csv.gz')) -and $rkRep.Contains('MID 1606623 Cotton On UK: OK, 3 προϊόντα')) 'rakuten: with the phrase the catalogue is downloaded once, converted and saved as RAKUTEN_1606623.csv.gz'
        Check (-not $rkRep.Contains($rkPass) -and -not $rkRep.Contains($rkUser)) 'rakuten: the user name and password are in no report'
        [System.IO.File]::WriteAllText($rkKey, 'SHA256:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', [System.Text.Encoding]::ASCII)
        & $exe @rkArgs | Out-Null
        $rkRep = (@(Get-ChildItem -LiteralPath $rkOut -Filter 'RAKUTEN_FEED_DOWNLOAD_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1) | ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }) -join "`n"
        Check ($LASTEXITCODE -eq 4 -and $rkRep.Contains('άλλο κλειδί')) 'rakuten: a server with another host key stops the tool before the password is sent'
        $rkCode = [System.IO.File]::ReadAllText($rkTool)
        Check (-not $rkCode.Contains('FtpWebRequest') -and -not $rkCode.Contains('UsePassive')) 'rakuten: no plain FTP or FTPS code left (L219)'
    } finally {
        if ($rkProc -and -not $rkProc.HasExited) { Stop-Process -Id $rkProc.Id -Force -ErrorAction SilentlyContinue }
    }
}

# 8c7. bol-feed-download.ps1 (bol.com Marketing Catalog API, lessons L154) with a fake bol.com (Windows only: DPAPI)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'bol-feed-download.ps1 (keys in DPAPI, one token per run, one search)'
    $bolDir = Join-Path $work 'bol'
    $bolOut = Join-Path $bolDir 'out'
    New-Item -ItemType Directory -Path $bolOut -Force | Out-Null
    $bolSecretFile = Join-Path $bolDir 'bol-api.dat'
    $bolId = 'gwBolClient' + ([guid]::NewGuid().ToString('N').Substring(0, 8))
    $bolSecret = 'gwBolSecret' + ([guid]::NewGuid().ToString('N').Substring(0, 16))
    $bolBasic = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($bolId + ':' + $bolSecret))
    $bolSrv = Join-Path $bolDir 'server.js'
    Write-Utf8 $bolSrv @'
const http = require('http');
const want = 'Basic ' + process.argv[2];
let tokens = 0;
http.createServer((q, s) => {
  const u = new URL(q.url, 'http://127.0.0.1:8797');
  const send = (code, x) => { s.writeHead(code, { 'Content-Type': 'application/json' }); s.end(JSON.stringify(x)); };
  if (u.pathname === '/token') {
    tokens++;
    if (q.method !== 'POST' || u.searchParams.get('grant_type') !== 'client_credentials' || q.headers.accept !== 'application/json' || q.headers['content-length'] !== '0') return send(400, { error: 'bad request' });
    if (q.headers.authorization !== want) return send(401, { error: 'invalid_client' });
    return send(200, { access_token: 'bolTokenValue' + tokens + 'x', token_type: 'Bearer', expires_in: 299, scope: 'catalog' });
  }
  if (u.pathname === '/tokens-asked') return send(200, { tokens });
  if (u.pathname === '/marketing/catalog/v1/products/search') {
    if (!/^Bearer bolTokenValue\d+x$/.test(q.headers.authorization || '')) return send(401, { title: 'Unauthorized' });
    if (q.headers['accept-language'] !== 'nl' || u.searchParams.get('country-code') !== 'NL' || u.searchParams.get('search-term') !== 'Strauss werkschoenen' || u.searchParams.get('include-offer') !== 'true') return send(400, { title: 'Bad request' });
    return send(200, { page: 1, totalResults: 42, results: [{ ean: '8712345678901', title: 'STRAUSS werkschoenen S3 Okomu', offer: { price: 129.99 } }] });
  }
  if (u.pathname === '/marketing/catalog/v1/products/lists/popular') {
    if (!/^Bearer bolTokenValue\d+x$/.test(q.headers.authorization || '')) return send(401, { title: 'Unauthorized' });
    if (q.headers['accept-language'] !== 'nl' || u.searchParams.get('country-code') !== 'NL') return send(400, { title: 'Bad request' });
    const cat = u.searchParams.get('category-id');
    if (!cat) return send(200, { totalResults: 0, results: [], allRelevantCategories: [{ categoryId: '12382', categoryName: 'Auto en Motor', productCount: 150000, subcategories: [{ categoryId: '20639', categoryName: 'Autoaccessoires', productCount: 4000 }] }] });
    const page = Number(u.searchParams.get('page'));
    const mk = n => ({ ean: String(8710000000000 + n), bolProductId: String(9200000000000 + n), title: 'Auto product ' + n, url: 'https://www.bol.com/nl/nl/p/auto-' + n + '/' + (9200000000000 + n) + '/', image: { url: 'https://media.s-bol.com/' + n + '.jpg' }, offer: { price: 10 + n, strikethroughPrice: 99 }, gpc: [{ level: 1, name: 'Auto' }] });
    if (page === 1) return send(200, { page: 1, totalPages: 2, totalResults: 51, results: Array.from({ length: 50 }, (_, i) => mk(i)) });
    return send(200, { page: 2, totalPages: 2, totalResults: 51, results: [mk(50)] });
  }
  send(404, { title: 'Not found' });
}).listen(8797, '127.0.0.1');
'@
    $bolProc = Start-Process -FilePath (Get-Command node).Source -ArgumentList @($bolSrv, $bolBasic) -PassThru -WindowStyle Hidden
    Start-Sleep -Seconds 2
    try {
        $bolTool = Join-Path (Join-Path $repo 'tools') 'bol-feed-download.ps1'
        $bolBase = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $bolTool, '-SecretFile', $bolSecretFile, '-LoginBase', 'http://127.0.0.1:8797', '-ApiBase', 'http://127.0.0.1:8797', '-OutDir', $bolOut, '-NoClipboard')
        $bolLast = { [System.IO.File]::ReadAllText((@(Get-ChildItem -LiteralPath $bolOut -Filter 'BOL_FEED_*.txt' | Sort-Object LastWriteTime, Name)[-1]).FullName) }
        $bolAsked = { [int]((Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:8797/tokens-asked').Content | ConvertFrom-Json).tokens }
        & $exe @($bolBase + @('-Step', 'keys')) | Out-Null
        Check ($LASTEXITCODE -eq 0 -and -not (Test-Path -LiteralPath $bolSecretFile)) 'bol-feed-download keys: without -Apply only the plan, no file'
        $env:GW_BOL_TEST_KEYS = $bolId + '|' + $bolSecret
        & $exe @($bolBase + @('-Step', 'keys', '-Apply', '-Approve', 'wrong phrase')) | Out-Null
        Check ($LASTEXITCODE -eq 1 -and -not (Test-Path -LiteralPath $bolSecretFile)) 'bol-feed-download keys: a wrong phrase saves nothing'
        & $exe @($bolBase + @('-Step', 'keys', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ BOL KEYS')) | Out-Null
        $bolKeysRep = & $bolLast
        Check ($LASTEXITCODE -eq 0 -and (Test-Path -LiteralPath $bolSecretFile) -and $bolKeysRep.Contains('φυλάχτηκαν κρυπτογραφημένα')) 'bol-feed-download keys: with the phrase the keys are saved (DPAPI)'
        $bolFileText = [System.IO.File]::ReadAllText($bolSecretFile)
        Check (-not $bolFileText.Contains($bolSecret) -and -not $bolFileText.Contains($bolId) -and -not $bolKeysRep.Contains($bolSecret) -and -not $bolKeysRep.Contains($bolId)) 'bol-feed-download keys: neither key in the file in clear, nor in the report'
        Check ((& $bolAsked) -eq 0) 'bol-feed-download keys: no token asked in the keys step'
        & $exe @($bolBase + @('-Step', 'check')) | Out-Null
        $bolCheckRep = & $bolLast
        Check ($LASTEXITCODE -eq 0 -and $bolCheckRep.Contains('βρέθηκαν 42 προϊόντα') -and $bolCheckRep.Contains('Πρώτο: STRAUSS werkschoenen S3 Okomu - ') -and $bolCheckRep.Contains('129.99')) 'bol-feed-download check: how many and the first name and price'
        Check ((& $bolAsked) -eq 1) 'bol-feed-download check: ONE token for the run'
        Check (-not $bolCheckRep.Contains('bolTokenValue') -and -not $bolCheckRep.Contains($bolSecret) -and -not $bolCheckRep.Contains($bolId) -and -not $bolCheckRep.Contains($bolBasic)) 'bol-feed-download check: no key, Basic header or token in the report'
        # Chat 9 (16 Nov 2026): the categories (read-only) and the download (files on this PC only, its own phrase).
        & $exe @($bolBase + @('-Step', 'categories')) | Out-Null
        $bolCatRep = & $bolLast
        Check ($LASTEXITCODE -eq 0 -and $bolCatRep.Contains('12382 | Auto en Motor | 150,000') -and $bolCatRep.Contains('20639 | Autoaccessoires | 4,000')) 'bol-feed-download categories: ids, names and counts'
        Check ((& $bolAsked) -eq 2) 'bol-feed-download categories: ONE token'
        $bolArch = Join-Path $bolDir 'feeds'
        New-Item -ItemType Directory -Path $bolArch -Force | Out-Null
        & $exe @($bolBase + @('-Step', 'download', '-Categories', '12382=Auto en Motor', '-Archive', $bolArch)) | Out-Null
        Check ($LASTEXITCODE -eq 0 -and @(Get-ChildItem -LiteralPath $bolArch -File).Count -eq 0 -and (& $bolAsked) -eq 2) 'bol-feed-download download: without -Apply only the plan, no token, no file'
        & $exe @($bolBase + @('-Step', 'download', '-Categories', '12382=Auto en Motor', '-Archive', $bolArch, '-Apply', '-Approve', 'wrong phrase')) | Out-Null
        Check ($LASTEXITCODE -eq 1 -and @(Get-ChildItem -LiteralPath $bolArch -File).Count -eq 0 -and (& $bolAsked) -eq 2) 'bol-feed-download download: a wrong phrase downloads nothing'
        & $exe @($bolBase + @('-Step', 'download', '-Categories', '12382=Auto en Motor', '-Archive', $bolArch, '-PauseMs', '0', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ BOL FEED DOWNLOAD')) | Out-Null
        $bolDlRep = & $bolLast
        Check ($LASTEXITCODE -eq 0 -and (Test-Path -LiteralPath (Join-Path $bolArch 'BOL_12382_NL.csv.gz')) -and $bolDlRep.Contains('γράφτηκαν: 51') -and $bolDlRep.Contains('Auto en Motor')) 'bol-feed-download download: 2 pages, 51 products, BOL_12382_NL.csv.gz'
        Check ((& $bolAsked) -eq 3) 'bol-feed-download download: ONE token for the whole run'
        Check (-not $bolDlRep.Contains('bolTokenValue') -and -not $bolDlRep.Contains($bolSecret) -and -not $bolDlRep.Contains($bolId) -and -not $bolDlRep.Contains($bolBasic)) 'bol-feed-download download: no key, Basic header or token in the report'
        & $exe @($bolBase + @('-Step', 'download', '-Categories', '12382', '-Archive', $bolArch, '-PauseMs', '0', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ BOL FEED DOWNLOAD')) | Out-Null
        Check ($LASTEXITCODE -eq 0 -and @(Get-ChildItem -LiteralPath (Join-Path $bolArch '_old') -Recurse -File -Filter 'BOL_12382_NL.csv.gz').Count -eq 1) 'bol-feed-download download: the old copy goes to _old first'
        # L205: -Standard = the 12 lists and 2 searches of src/lib/bol-lists.js, the same as the daily refresh Worker.
        & $exe @($bolBase + @('-Step', 'download', '-Standard', '-Archive', $bolArch)) | Out-Null
        $bolStdRep = & $bolLast
        Check ($LASTEXITCODE -eq 0 -and $bolStdRep.Contains('(12 κατηγορίες, 2 αναζητήσεις)') -and $bolStdRep.Contains('κατηγορία 43646=Auto & Motor') -and $bolStdRep.Contains('κατηγορία 16947=Kindermode') -and $bolStdRep.Contains('αναζήτηση «werkschoenen»') -and (& $bolAsked) -eq 4) 'bol-feed-download download -Standard: the lists of src/lib/bol-lists.js, no token without -Apply'
        & $exe @($bolBase + @('-Step', 'download', '-Standard', '-Categories', '12382', '-Archive', $bolArch)) | Out-Null
        Check ($LASTEXITCODE -eq 2 -and (& $bolAsked) -eq 4) 'bol-feed-download download -Standard with -Categories too: refused (exit 2)'
        & $exe @($bolBase + @('-Step', 'keys', '-Apply', '-Approve', 'egkrino bol keys')) | Out-Null
        Check ($LASTEXITCODE -eq 0 -and @(Get-ChildItem -LiteralPath $bolDir -Filter 'bol-api.dat.old-*').Count -eq 1) 'bol-feed-download keys: new keys keep the old file as .old-<time> first'
        $env:GW_BOL_TEST_KEYS = 'wrongClient1|wrongSecret1234'
        $bolBad = Join-Path $bolDir 'bol-bad.dat'
        $bolBadArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $bolTool, '-SecretFile', $bolBad, '-LoginBase', 'http://127.0.0.1:8797', '-ApiBase', 'http://127.0.0.1:8797', '-OutDir', $bolOut, '-NoClipboard')
        & $exe @($bolBadArgs + @('-Step', 'keys', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ BOL KEYS')) | Out-Null
        & $exe @($bolBadArgs + @('-Step', 'check')) | Out-Null
        Check ($LASTEXITCODE -eq 3 -and (& $bolAsked) -eq 5) 'bol-feed-download check: keys that bol.com refuses stop at once (exit 3), one token asked'
        $env:GW_BOL_TEST_KEYS = $null
        & $exe -NoProfile -ExecutionPolicy Bypass -File $bolTool -Step check -SecretFile $bolSecretFile -LoginBase 'https://evil.example' -OutDir $bolOut -NoClipboard | Out-Null
        Check ($LASTEXITCODE -eq 2 -and (& $bolAsked) -eq 5) 'bol-feed-download: the keys go only to login.bol.com and api.bol.com'
        & $exe -NoProfile -ExecutionPolicy Bypass -File $bolTool -Step check -SecretFile (Join-Path $bolDir 'none.dat') -LoginBase 'http://127.0.0.1:8797' -ApiBase 'http://127.0.0.1:8797' -OutDir $bolOut -NoClipboard | Out-Null
        Check ($LASTEXITCODE -eq 3 -and (& $bolAsked) -eq 5) 'bol-feed-download check: without saved keys it asks for none (run keys first)'
    } finally {
        $env:GW_BOL_TEST_KEYS = $null
        if ($bolProc -and -not $bolProc.HasExited) { Stop-Process -Id $bolProc.Id -Force -ErrorAction SilentlyContinue }
    }
}

# 8c3. awin-membership-check.ps1 (which Awin programmes still pay, lessons L61): fake wrangler and fake Awin server (Windows only)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'awin-membership-check.ps1 (fake wrangler, fake Awin server)'
    $amDir = Join-Path $work 'am'
    $amBin = Join-Path $amDir 'bin'
    $amOut = Join-Path $amDir 'out'
    New-Item -ItemType Directory -Path $amBin -Force | Out-Null
    $amKey = 'TestKey' + ([guid]::NewGuid().ToString('N').Substring(0, 10))
    $amKeyFile = Join-Path $amDir 'key.dat'
    [System.IO.File]::WriteAllText($amKeyFile, (ConvertFrom-SecureString (ConvertTo-SecureString $amKey -AsPlainText -Force)), [System.Text.Encoding]::ASCII)
    $amRows = '[{"results":[{"retailer":"Coes","n":10,"link":"https://www.awin1.com/cread.php?awinmid=30645&awinaffid=3057233&ued=https%3A%2F%2Fwww.coes.co.uk%2Fa","bad":0},' +
        '{"retailer":"Finediam","n":5,"link":"https://www.awin1.com/cread.php?awinmid=125248&awinaffid=3057233&ued=https%3A%2F%2Ffinediam.com%2Fa","bad":0},' +
        '{"retailer":"Juicy Couture UK","n":3,"link":"https://www.awin1.com/cread.php?awinmid=19471&awinaffid=3057233&ued=%26utm_source%3Daw","bad":3},' +
        '{"retailer":"Tooled Up","n":7,"link":"https://www.tooled-up.com/x/?Referrer=affwin","bad":0}],"success":true}]'
    [System.IO.File]::WriteAllText((Join-Path $amDir 'rows.json'), $amRows, (New-Object System.Text.UTF8Encoding($false)))
    $amNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"GROUP BY retailer" >nul && goto rows',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':rows',
        'type "%GW_FAKE_STATE%\rows.json"',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $amBin 'npx.cmd'), $amNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $today = Get-Date -Format 'yyyy-MM-dd'
    $amSrv = Join-Path $amDir 'server.js'
    Write-Utf8 $amSrv ("const http=require('http');const key=process.argv[2];const today=process.argv[3];" +
      "const list='Advertiser ID,Advertiser Name,Primary Region,Membership Status,Feed ID,Last Imported,No of products,URL\n'+" +
      "'30645,Coes,GB,active,116078,'+today+' 06:00:00,2,https://productdata.awin.com/datafeed/download/apikey/'+key+'/fid/116078/\n'+" +
      "'125248,Finediam,GB,not joined,9,'+today+' 06:00:00,9,https://productdata.awin.com/datafeed/download/apikey/'+key+'/fid/9/\n';" +
      "http.createServer((q,s)=>{if(!q.url.endsWith('/apikey/'+key)){s.writeHead(403);return s.end('bad key')}" +
      "if(q.url.startsWith('/datafeed/list/')){s.writeHead(200,{'Content-Type':'text/csv'});return s.end(list)}" +
      "s.writeHead(404);s.end('no')}).listen(8798,'127.0.0.1');")
    $amProc = Start-Process -FilePath (Get-Command node).Source -ArgumentList @($amSrv, $amKey, $today) -PassThru -WindowStyle Hidden
    Start-Sleep -Seconds 2
    $oldPath = $env:PATH
    $env:PATH = $amBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $amDir
    try {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path (Join-Path $repo 'tools') 'awin-membership-check.ps1'), '-Sites', 'mgw', '-KeyFile', $amKeyFile,
            '-BaseUrl', 'http://127.0.0.1:8798', '-WorkDir', $amDir, '-OutDir', $amOut, '-NoClipboard')
        & $exe @all | Out-Null
        Check ($LASTEXITCODE -eq 0) 'membership check: exit 0'
        $amRep = [System.IO.File]::ReadAllText((@(Get-ChildItem -LiteralPath $amOut -Filter 'AWIN_MEMBERSHIP_*.txt')[0]).FullName)
        Check ($amRep.Contains('ΕΝΤΑΞΕΙ: Coes (Awin 30645)')) 'membership check: a member with a fresh feed is fine'
        Check ($amRep.Contains('ΠΡΟΒΛΗΜΑ: Finediam (Awin 125248)') -and $amRep.Contains('δεν είσαι μέλος')) 'membership check: not a member is a problem'
        # L121: not in the feed list, but the owner saw "Joined" on its Awin page (tools/awin-known-members.json): fine, links still counted.
        Check ($amRep.Contains('ΕΝΤΑΞΕΙ: Juicy Couture UK (Awin 19471)') -and $amRep.Contains('«Joined» στη σελίδα του Awin') -and $amRep.Contains('3 links χωρίς διεύθυνση προϊόντος')) 'membership check: a confirmed member without a feed, and broken links'
        Check ($amRep.Contains('MGW: Tooled Up (7)')) 'membership check: a plain shop link is listed'
        Check ($amRep.Contains('merchant-profile/125248')) 'membership check: the Awin page of a programme to check'
        $amList = [System.IO.File]::ReadAllText((@(Get-ChildItem -LiteralPath $amOut -Recurse -Filter 'awin-list.csv')[0]).FullName)
        Check (-not $amRep.Contains($amKey) -and -not $amList.Contains($amKey) -and -not $amList.Contains('apikey')) 'membership check: the key is in no file'
        Check (-not ([System.IO.File]::ReadAllText((Join-Path $amDir 'calls.log')) -match '--file|UPDATE|DELETE|INSERT')) 'membership check: only reads'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
        if ($amProc -and -not $amProc.HasExited) { Stop-Process -Id $amProc.Id -Force -ErrorAction SilentlyContinue }
    }
}

# 8d. legacy-cleanup.ps1 (hide wrong products on MGW/WGW) with a fake wrangler (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'legacy-cleanup.ps1 (fake wrangler)'
    $lcTool = Join-Path (Join-Path $repo 'tools') 'legacy-cleanup.ps1'
    $lcState = Join-Path $work 'lc-state'
    $lcBin = Join-Path $work 'lc-bin'
    $lcWork = Join-Path $work 'lc-work'
    $lcOut = Join-Path $work 'lc-out'
    New-Item -ItemType Directory -Path $lcState, $lcBin -Force | Out-Null
    $lcBookmark = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    $lcNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"time-travel info" >nul && goto ttinfo',
        'echo %* | findstr /C:"--file" >nul && goto file',
        'echo %* | findstr /C:"GROUP BY reason" >nul && goto summary',
        'echo %* | findstr /C:"PARTITION BY reason" >nul && goto samples',
        'echo %* | findstr /C:"NOT IN" >nul && goto kept',
        'echo %* | findstr /C:"SELECT id FROM h" >nul && goto ids',
        'echo %* | findstr /C:"SELECT id FROM x" >nul && goto ids',
        'echo %* | findstr /C:"--command" >nul && goto count',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':ttinfo',
        ('echo The current bookmark is ' + $lcBookmark),
        'exit /b 0',
        ':file',
        'echo hidden > "%GW_FAKE_STATE%\hidden.txt"',
        'echo OK',
        'exit /b 0',
        ':summary',
        'if exist "%GW_FAKE_STATE%\hidden.txt" goto empty',
        'echo [{"results":[{"reason":"political merchandise","site_category":"Clothing","n":2},{"reason":"same product, other size or colour","site_category":"Clothing","n":1}],"success":true}]',
        'exit /b 0',
        ':empty',
        'echo [{"results":[],"success":true}]',
        'exit /b 0',
        ':samples',
        'echo [{"results":[{"reason":"political merchandise","product_name":"Restore Britain Hoodie"}],"success":true}]',
        'exit /b 0',
        ':kept',
        'echo [{"results":[{"site_category":"Clothing","n":7}],"success":true}]',
        'exit /b 0',
        ':ids',
        'echo [{"results":[{"id":4},{"id":5},{"id":9}],"success":true}]',
        'exit /b 0',
        ':count',
        'echo [{"results":[{"n":10}],"success":true}]',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $lcBin 'npx.cmd'), $lcNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $lcBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $lcState
    $lcCalls = Join-Path $lcState 'calls.log'
    function Run-Lc([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $lcTool, '-Rules', 'instock', '-WorkDir', $lcWork, '-OutDir', $lcOut, '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function LcCalls { if (Test-Path -LiteralPath $lcCalls) { return [System.IO.File]::ReadAllText($lcCalls) } else { return '' } }
    try {
        Check ((Run-Lc @('-Site', 'mgw')) -eq 0) 'cleanup without -Apply: exit 0'
        Check (-not ((LcCalls) -match '--file|time-travel')) 'cleanup without -Apply: only reads'
        $lcRep = [System.IO.File]::ReadAllText((@(Get-ChildItem -LiteralPath $lcOut -Filter 'CLEANUP_INSTOCK_MGW_*.txt')[0]).FullName)
        Check ($lcRep.Contains('Restore Britain Hoodie') -and $lcRep.Contains('ΕΓΚΡΙΝΩ INSTOCK CLEANUP MGW')) 'cleanup report: samples and the approval phrase'
        # KGW with the family rules (medicines, supplements, adult clothing, items for the mother): read-only and its own phrase.
        & $exe -NoProfile -ExecutionPolicy Bypass -File $lcTool -Rules family -Site kgw -WorkDir $lcWork -OutDir $lcOut -NoClipboard | Out-Null
        Check ($LASTEXITCODE -eq 0) 'cleanup family kgw without -Apply: exit 0'
        $c = LcCalls
        Check ($c -match 'd1 execute kids-gear-world --remote --json --command "WITH ' -and -not ($c -match '--file|time-travel')) 'cleanup family kgw: reads the KGW database only'
        $kgRep = @(Get-ChildItem -LiteralPath $lcOut -Filter 'CLEANUP_FAMILY_KGW_*.txt')
        Check ($kgRep.Count -eq 1 -and ([System.IO.File]::ReadAllText($kgRep[0].FullName)).Contains('ΕΓΚΡΙΝΩ FAMILY CLEANUP KGW')) 'cleanup family kgw: report with its own approval phrase'
        & $exe -NoProfile -ExecutionPolicy Bypass -File $lcTool -Rules family -Site kgw -WorkDir $lcWork -OutDir $lcOut -NoClipboard -Apply -Approve 'ΕΓΚΡΙΝΩ INSTOCK CLEANUP KGW' | Out-Null
        Check ($LASTEXITCODE -eq 1 -and -not ((LcCalls) -match '--file|time-travel')) 'cleanup family kgw with the instock phrase: stops, changes nothing'
        Check ((Run-Lc @('-Site', 'mgw', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ INSTOCK CLEANUP WGW')) -eq 1) 'cleanup with the other site''s phrase: stops'
        Check (-not ((LcCalls) -match '--file')) 'cleanup with wrong phrase: changes nothing'
        Check ((Run-Lc @('-Site', 'mgw', '-Apply', '-Approve', 'egkrino instock cleanup mgw')) -eq 0) 'cleanup with approval (Latin form): exit 0'
        $c = LcCalls
        $iBackup = $c.IndexOf('time-travel info mens-gear-world')
        $iExec = $c.IndexOf('d1 execute mens-gear-world --remote --file')
        Check ($iBackup -ge 0 -and $iExec -gt $iBackup) 'cleanup: restore point before the change'
        Check (-not ($c -match 'womens-gear-world')) 'cleanup: the other site is not touched'
        $bk = Join-Path $lcWork 'backups'
        $idsF = @(Get-ChildItem -LiteralPath $bk -Filter '*-ids.txt' -ErrorAction SilentlyContinue)
        $undoF = @(Get-ChildItem -LiteralPath $bk -Filter '*-rollback.sql' -ErrorAction SilentlyContinue)
        $hideF = @(Get-ChildItem -LiteralPath $bk -Filter '*-hide.sql' -ErrorAction SilentlyContinue)
        Check ($idsF.Count -eq 1 -and ([System.IO.File]::ReadAllText($idsF[0].FullName)) -match '4\s+5\s+9') 'cleanup: the list of hidden products is saved'
        Check ($hideF.Count -eq 1 -and ([System.IO.File]::ReadAllText($hideF[0].FullName)).Contains('SET is_active = 0') -and ([System.IO.File]::ReadAllText($hideF[0].FullName)).Contains('WHERE id IN (4, 5, 9)')) 'cleanup: hides by id only'
        Check ($undoF.Count -eq 1 -and ([System.IO.File]::ReadAllText($undoF[0].FullName)).Contains('SET is_active = 1')) 'cleanup: rollback file written'
        $rp = @(Get-ChildItem -LiteralPath $bk -Filter '*-restore-point.txt' -ErrorAction SilentlyContinue)
        Check ($rp.Count -eq 1 -and ([System.IO.File]::ReadAllText($rp[0].FullName)).Contains($lcBookmark)) 'cleanup: restore point written with the bookmark'
        # legacy-import-batch.ps1 -Cleanups: the clean-up in the same paste and the same report (read-only here, no imports).
        if (Test-Path -LiteralPath $lcCalls) { Remove-Item -LiteralPath $lcCalls -Force }
        $cbOut = Join-Path $work 'batch-cleanup-out'
        & $exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repo 'tools\legacy-import-batch.ps1') -Pairs none -Cleanups 'instock:mgw' -WorkDir $lcWork -OutDir $cbOut -NoClipboard | Out-Null
        Check ($LASTEXITCODE -eq 0) 'import batch with -Cleanups (read-only): exit 0'
        $cbRep = @(Get-ChildItem -LiteralPath $cbOut -File -Filter 'IMPORT_BATCH_*.txt')
        $cbText = ''
        if ($cbRep.Count -eq 1) { $cbText = [System.IO.File]::ReadAllText($cbRep[0].FullName) }
        Check ($cbText.Contains('cleanup instock -> MGW: exit 0') -and $cbText.Contains('##### CLEANUP_INSTOCK_MGW_')) 'import batch with -Cleanups: the clean-up report is in the batch report'
        Check (-not ((LcCalls) -match '--file|time-travel')) 'import batch with -Cleanups without -Apply: only reads'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 8e. legacy-tidy.ps1 (names and products of the other site, MGW/WGW) with a fake wrangler (Windows only)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'legacy-tidy.ps1 (fake wrangler)'
    $tdTool = Join-Path (Join-Path $repo 'tools') 'legacy-tidy.ps1'
    $tdState = Join-Path $work 'td-state'
    $tdBin = Join-Path $work 'td-bin'
    $tdWork = Join-Path $work 'td-work'
    $tdOut = Join-Path $work 'td-out'
    New-Item -ItemType Directory -Path $tdState, $tdBin -Force | Out-Null
    $tdBookmark = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    $tdNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"time-travel info" >nul && goto ttinfo',
        'echo %* | findstr /C:"--file" >nul && goto file',
        'echo %* | findstr /C:"substr(lower(retailer)" >nul && goto names',
        'echo %* | findstr /C:"instr(lower(product_name)" >nul && goto gender',
        'echo %* | findstr /C:"--command" >nul && goto count',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':ttinfo',
        ('echo The current bookmark is ' + $tdBookmark),
        'exit /b 0',
        ':file',
        'echo done > "%GW_FAKE_STATE%\done.txt"',
        'echo OK',
        'exit /b 0',
        ':names',
        'if exist "%GW_FAKE_STATE%\done.txt" goto empty',
        'type "%GW_FAKE_STATE%\names.json"',
        'exit /b 0',
        ':gender',
        'if exist "%GW_FAKE_STATE%\done.txt" goto empty',
        'echo [{"results":[{"id":2,"retailer":"Watch Enclave","site_category":"Watches","product_name":"Hugo Boss Hera Womens Watch"},{"id":3,"retailer":"InStock UK","site_category":"Clothing","product_name":"Mens and Ladies Socks"}],"success":true}]',
        'exit /b 0',
        ':empty',
        'echo [{"results":[],"success":true}]',
        'exit /b 0',
        ':count',
        'echo [{"results":[{"n":10}],"success":true}]',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $tdBin 'npx.cmd'), $tdNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $tdBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $tdState
    $tdCalls = Join-Path $tdState 'calls.log'
    # wrangler writes UTF-8: a name with a right single quote must come back as it is, not as the console code page's ÔÇÖ.
    $rsq = [string][char]0x2019
    [System.IO.File]::WriteAllText((Join-Path $tdState 'names.json'), ('[{"results":[{"id":1,"retailer":"InStock UK","site_category":"Clothing","product_name":"Organic Poplin Shirt: Mens - 3XL / Cream"},{"id":7,"retailer":"InStock UK","site_category":"Clothing","product_name":"Acme KIDSRSQ Helmet – Matt - XS / Grey"}],"success":true}]').Replace('RSQ', $rsq), (New-Object System.Text.UTF8Encoding($false)))
    function Run-Td([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $tdTool, '-WorkDir', $tdWork, '-OutDir', $tdOut, '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function TdCalls { if (Test-Path -LiteralPath $tdCalls) { return [System.IO.File]::ReadAllText($tdCalls) } else { return '' } }
    try {
        Check ((Run-Td @('-Site', 'mgw')) -eq 0) 'tidy without -Apply: exit 0'
        Check (-not ((TdCalls) -match '--file|time-travel')) 'tidy without -Apply: only reads'
        $tdRep = [System.IO.File]::ReadAllText((@(Get-ChildItem -LiteralPath $tdOut -Filter 'TIDY_MGW_*.txt')[0]).FullName)
        Check ($tdRep.Contains('Hugo Boss Hera') -and $tdRep.Contains('-> Organic Poplin Shirt: Mens') -and -not $tdRep.Contains('Mens and Ladies Socks')) 'tidy report: women-only hidden, unisex kept, name sample'
        Check ($tdRep.Contains('ΕΓΚΡΙΝΩ TIDY MGW')) 'tidy report: approval phrase'
        Check ((Run-Td @('-Site', 'mgw', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ TIDY WGW')) -eq 1) 'tidy with the other site''s phrase: stops'
        Check (-not ((TdCalls) -match '--file')) 'tidy with wrong phrase: changes nothing'
        Check ((Run-Td @('-Site', 'mgw', '-Apply', '-Approve', 'egkrino tidy mgw')) -eq 0) 'tidy with approval (Latin form): exit 0'
        $c = TdCalls
        Check ($c.IndexOf('time-travel info mens-gear-world') -ge 0 -and $c.IndexOf('d1 execute mens-gear-world --remote --file') -gt $c.IndexOf('time-travel info mens-gear-world')) 'tidy: restore point before the change'
        Check (-not ($c -match 'womens-gear-world')) 'tidy: the other site is not touched'
        $runs = @(Get-ChildItem -LiteralPath (Join-Path $tdWork 'backups') -Directory -Filter 'mgw-tidy-*' | Sort-Object Name)
        $last = $runs[$runs.Count - 1].FullName
        $chg = [System.IO.File]::ReadAllText((Join-Path $last 'change.sql'))
        $und = [System.IO.File]::ReadAllText((Join-Path $last 'rollback.sql'))
        Check ($chg.Contains('SET is_active = 0') -and $chg.Contains('WHERE id IN (2)') -and $chg.Contains("product_name = 'Organic Poplin Shirt: Mens'")) 'tidy: change file by id'
        Check ($und.Contains('SET is_active = 1') -and $und.Contains("product_name = 'Organic Poplin Shirt: Mens - 3XL / Cream'")) 'tidy: rollback file has the old name'
        $chgU = [System.IO.File]::ReadAllText((Join-Path $last 'change.sql'), [System.Text.Encoding]::UTF8)
        Check ($chgU.Contains("product_name = 'Acme KIDS" + $rsq + " Helmet – Matt'") -and -not $chgU.Contains([string][char]0x2500) -and -not $chgU.Contains('Ô')) 'tidy: names with curly quotes and – are read as UTF-8 and written back unchanged'
        Check (([System.IO.File]::ReadAllText((Join-Path $last 'restore-point.txt'))).Contains($tdBookmark)) 'tidy: restore point written with the bookmark'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 8f. legacy-fix-names.ps1 (repair names broken by the tidy step) with a fake wrangler (Windows only)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'legacy-fix-names.ps1 (fake wrangler)'
    $fnTool = Join-Path (Join-Path $repo 'tools') 'legacy-fix-names.ps1'
    $fnState = Join-Path $work 'fn-state'
    $fnBin = Join-Path $work 'fn-bin'
    $fnWork = Join-Path $work 'fn-work'
    $fnOut = Join-Path $work 'fn-out'
    New-Item -ItemType Directory -Path $fnState, $fnBin -Force | Out-Null
    $fnBookmark = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    $fnNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"time-travel info" >nul && goto ttinfo',
        'echo %* | findstr /C:"--file" >nul && goto file',
        'echo %* | findstr /C:"feed_product_name" >nul && goto rows',
        'echo %* | findstr /C:"--command" >nul && goto count',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':ttinfo',
        ('echo The current bookmark is ' + $fnBookmark),
        'exit /b 0',
        ':file',
        'echo done > "%GW_FAKE_STATE%\done.txt"',
        'echo OK',
        'exit /b 0',
        ':rows',
        'if exist "%GW_FAKE_STATE%\done.txt" goto empty',
        'type "%GW_FAKE_STATE%\rows.json"',
        'exit /b 0',
        ':empty',
        'echo [{"results":[],"success":true}]',
        'exit /b 0',
        ':count',
        'echo [{"results":[{"n":10}],"success":true}]',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $fnBin 'npx.cmd'), $fnNpx + "`r`n", [System.Text.Encoding]::ASCII)
    # Broken names exactly as the tidy step wrote them, the untouched feed names, and one that is not safe to fix.
    $fnRows = '[{"results":[' +
        '{"id":11,"retailer":"InStock UK","product_name":"Acme KIDSÔÇÖ Helmet","feed_product_name":"Acme KIDSRSQ Helmet - Matt Grey / XS"},' +
        '{"id":12,"retailer":"InStock UK","product_name":"Acme Banz┬« Sunglasses","feed_product_name":"Acme Banz® Sunglasses - Green / S"},' +
        '{"id":13,"retailer":"InStock UK","product_name":"Other ÔÇô Name","feed_product_name":"Different – Name - Red / S"}' +
        '],"success":true}]'
    $rsq = [string][char]0x2019
    $fnRows = $fnRows.Replace('RSQ', $rsq)
    [System.IO.File]::WriteAllText((Join-Path $fnState 'rows.json'), $fnRows, (New-Object System.Text.UTF8Encoding($false)))
    $oldPath = $env:PATH
    $env:PATH = $fnBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $fnState
    $fnCalls = Join-Path $fnState 'calls.log'
    function Run-Fn([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $fnTool, '-WorkDir', $fnWork, '-OutDir', $fnOut, '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function FnCalls { if (Test-Path -LiteralPath $fnCalls) { return [System.IO.File]::ReadAllText($fnCalls) } else { return '' } }
    try {
        Check ((Run-Fn @('-Site', 'kgw')) -eq 0) 'fix names without -Apply: exit 0'
        Check (-not ((FnCalls) -match '--file|time-travel')) 'fix names without -Apply: only reads'
        $fnRep = [System.IO.File]::ReadAllText((@(Get-ChildItem -LiteralPath $fnOut -Filter 'FIXNAMES_KGW_*.txt')[0]).FullName, [System.Text.Encoding]::UTF8)
        Check ($fnRep.Contains('-> Acme KIDS' + $rsq + ' Helmet') -and $fnRep.Contains('-> Acme Banz® Sunglasses') -and $fnRep.Contains('[13]') -and $fnRep.Contains('ΕΓΚΡΙΝΩ FIX NAMES KGW')) 'fix names report: every name before -> after, the unsafe one listed, approval phrase'
        Check ((Run-Fn @('-Site', 'kgw', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ TIDY KGW')) -eq 1 -and -not ((FnCalls) -match '--file')) 'fix names with another phrase: changes nothing'
        Check ((Run-Fn @('-Site', 'kgw', '-Apply', '-Approve', 'egkrino fix names kgw')) -eq 0) 'fix names with approval (Latin form): exit 0'
        $c = FnCalls
        Check ($c.IndexOf('time-travel info kids-gear-world') -ge 0 -and $c.IndexOf('d1 execute kids-gear-world --remote --file') -gt $c.IndexOf('time-travel info kids-gear-world')) 'fix names: restore point before the change'
        $runs = @(Get-ChildItem -LiteralPath (Join-Path $fnWork 'backups') -Directory -Filter 'kgw-fixnames-*' | Sort-Object Name)
        $last = $runs[$runs.Count - 1].FullName
        $chg = [System.IO.File]::ReadAllText((Join-Path $last 'change.sql'), [System.Text.Encoding]::UTF8)
        $und = [System.IO.File]::ReadAllText((Join-Path $last 'rollback.sql'), [System.Text.Encoding]::UTF8)
        Check ($chg.Contains("product_name = 'Acme KIDS" + $rsq + " Helmet'") -and $chg.Contains("product_name = 'Acme Banz® Sunglasses'") -and -not $chg.Contains('id = 13') -and -not $chg.Contains('is_active')) 'fix names: only the safe names, by id, nothing hidden'
        Check ($und.Contains("product_name = 'Acme KIDSÔÇÖ Helmet'")) 'fix names: rollback file has the old name'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 9. group-site.ps1 with a fake wrangler (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'group-site.ps1 (fake wrangler)'
    $grTool = Join-Path (Join-Path $repo 'tools') 'group-site.ps1'
    $grState = Join-Path $work 'group-state'
    $grWork = Join-Path $work 'group-work'
    $grOut = Join-Path $work 'group-out'
    $grBin = Join-Path $work 'group-bin'
    New-Item -ItemType Directory -Path $grState, $grBin -Force | Out-Null
    $grNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /C:"deployments list" >nul && goto deployments',
        'echo %* | findstr /C:" deploy" >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        'exit /b 0',
        ':deployments',
        'echo No deployments found',
        'exit /b 0',
        ':deploy',
        'echo Uploaded gear-world-group',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $grBin 'npx.cmd'), $grNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $grBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $grState
    $grCalls = Join-Path $grState 'calls.log'
    function Run-Gr([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $grTool, '-WorkDir', $grWork, '-OutDir', $grOut, '-SkipInstall', '-NoClipboard', '-NoHttpCheck') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function GrDeploys { if (Test-Path -LiteralPath $grCalls) { return ([regex]::Matches([System.IO.File]::ReadAllText($grCalls), 'wrangler deploy --config')).Count } else { return 0 } }
    try {
        Check ((Run-Gr @('-Step', 'check')) -eq 0 -and (GrDeploys) -eq 0) 'group check: exit 0, no deploy'
        Check ((Run-Gr @('-Step', 'launch')) -eq 0 -and (GrDeploys) -eq 0) 'group launch without -Apply: no deploy'
        Check ((Run-Gr @('-Step', 'launch', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ GROUP UPDATE')) -eq 1 -and (GrDeploys) -eq 0) 'group launch with the wrong phrase: no deploy'
        Check ((Run-Gr @('-Step', 'launch', '-Apply', '-Approve', 'egkrino group site')) -eq 0 -and (GrDeploys) -eq 1) 'group launch with approval: deploys once'
        $gc = [System.IO.File]::ReadAllText((Join-Path $grWork 'wrangler.jsonc'))
        Check ($gc.Contains('"pattern": "gearworldgroup.com", "custom_domain": true') -and $gc.Contains('"pattern": "www.gearworldgroup.com", "custom_domain": true') -and -not $gc.Contains('d1_databases')) 'group launch: both domains, no database'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 9b. ogw-site.ps1 (Mega Stores Gear World: test address, live, remove the test address) with a fake wrangler (Windows only)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'ogw-site.ps1 (fake wrangler)'
    $ogTool = Join-Path (Join-Path $repo 'tools') 'ogw-site.ps1'
    $ogState = Join-Path $work 'ogw-state'
    $ogWork = Join-Path $work 'ogw-work'
    $ogOut = Join-Path $work 'ogw-out'
    $ogBin = Join-Path $work 'ogw-bin'
    New-Item -ItemType Directory -Path $ogState, $ogBin -Force | Out-Null
    $ogVer = [guid]::NewGuid().ToString()
    $ogNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /C:"d1 list" >nul && goto d1list',
        'echo %* | findstr /C:"time-travel" >nul && goto d1tt',
        'echo %* | findstr /C:"d1 execute" >nul && goto d1exec',
        'echo %* | findstr /C:"deployments list" >nul && goto deployments',
        'echo %* | findstr /C:" delete " >nul && goto delete',
        'echo %* | findstr /C:" deploy" >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        'exit /b 0',
        ':d1list',
        'if exist "%GW_FAKE_STATE%\awindb.txt" goto d1awin',
        'if exist "%GW_FAKE_STATE%\catalogdb.txt" goto d1have',
        'echo []',
        'exit /b 0',
        ':d1have',
        'echo [{"uuid":"fakecatalogdb01","name":"mega-stores-gear-world-catalog"}]',
        'exit /b 0',
        # L375: the Awin database of the clicks and its table hub_clicks (made by the --file of the step clicks-table).
        ':d1awin',
        'echo [{"uuid":"fakecatalogdb01","name":"mega-stores-gear-world-catalog"},{"uuid":"fakeawindb0001","name":"gear-world-awin"}]',
        'exit /b 0',
        ':d1hc',
        'echo %* | findstr /C:"--file" >nul && goto d1hcmake',
        'if exist "%GW_FAKE_STATE%\hubclicks.txt" goto d1hcyes',
        'echo [{"results":[],"success":true}]',
        'exit /b 0',
        ':d1hcyes',
        'echo [{"results":[{"name":"hub_clicks"}],"success":true}]',
        'exit /b 0',
        ':d1hcmake',
        'echo yes> "%GW_FAKE_STATE%\hubclicks.txt"',
        'echo Executed 2 queries in 0.50ms (0 rows read, 2 rows written)',
        'exit /b 0',
        # L231: a restore point, the files of the catalogue (with the rows D1 wrote, or a failure), the photo column.
        ':d1tt',
        ('echo Current bookmark: ' + ('a' * 8) + '-' + ('b' * 8) + '-' + ('c' * 8) + '-' + ('d' * 32)),
        'exit /b 0',
        ':d1exec',
        'echo %* | findstr /C:"hub_clicks" >nul && goto d1hc',
        'if exist "%GW_FAKE_STATE%\catalogbusy.txt" goto d1busy',
        'echo %* | findstr /C:"--file" >nul && goto d1file',
        'echo %* | findstr /C:"ALTER TABLE" >nul && goto d1alter',
        'echo %* | findstr /C:"SELECT name, sql" >nul && goto d1schema',
        'echo %* | findstr /C:"COUNT" >nul && goto d1count',
        'if exist "%GW_FAKE_STATE%\catalogloaded.txt" goto d1loaded',
        'echo [{"results":[],"success":true}]',
        'exit /b 0',
        ':d1file',
        'if exist "%GW_FAKE_STATE%\filefail.txt" goto d1filefail',
        'echo Executed 3 queries in 1.20ms (10 rows read, 4 rows written)',
        'exit /b 0',
        ':d1filefail',
        'echo [ERROR] A request to the Cloudflare API failed.',
        'exit /b 1',
        ':d1alter',
        'echo yes> "%GW_FAKE_STATE%\image.txt"',
        'echo [{"results":[],"success":true}]',
        'exit /b 0',
        ':d1schema',
        'if exist "%GW_FAKE_STATE%\image.txt" goto d1img',
        'echo [{"results":[{"name":"categories","sql":"CREATE TABLE categories (program INTEGER, id INTEGER)"},{"name":"stores","sql":"CREATE TABLE stores (program INTEGER)"}],"success":true}]',
        'exit /b 0',
        ':d1img',
        'echo [{"results":[{"name":"categories","sql":"CREATE TABLE categories (program INTEGER, id INTEGER, image TEXT)"},{"name":"stores","sql":"CREATE TABLE stores (program INTEGER, run TEXT)"}],"success":true}]',
        'exit /b 0',
        ':d1count',
        'echo [{"results":[{"n":3}],"success":true}]',
        'exit /b 0',
        ':d1loaded',
        'set CA=none',
        'if exist "%GW_FAKE_STATE%\checkedat.txt" set /p CA=<"%GW_FAKE_STATE%\checkedat.txt"',
        'echo [{"results":[{"program":"138","products":5,"loading":0,"run":"%CA%"},{"program":"469","products":7,"loading":1,"run":"x"}],"success":true}]',
        'exit /b 0',
        ':d1busy',
        'echo [WARNING] D1 is busy importing',
        'exit /b 1',
        'exit /b 0',
        ':deployments',
        'echo %* | findstr /C:"-preview" >nul && goto nodeps',
        'if exist "%GW_FAKE_STATE%\weird.txt" goto weird',
        'if exist "%GW_FAKE_STATE%\live.txt" goto livever',
        ':nodeps',
        'echo No deployments found',
        'exit /b 0',
        ':livever',
        ('echo Version(s):  (100%%) ' + $ogVer),
        'exit /b 0',
        ':weird',
        'echo Something unexpected happened on the Cloudflare API',
        'exit /b 1',
        ':delete',
        'echo Successfully deleted mega-stores-gear-world-preview',
        'exit /b 0',
        ':deploy',
        'echo Uploaded mega-stores-gear-world',
        'echo %* | findstr /C:"wrangler.preview.jsonc" >nul && echo   https://mega-stores-gear-world-preview.test-account.workers.dev',
        ':sfargs',
        'if "%~1"=="" exit /b 0',
        'if "%~1"=="--secrets-file" type "%~2" >> "%GW_FAKE_STATE%\secrets.log"',
        'shift',
        'goto sfargs'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $ogBin 'npx.cmd'), $ogNpx + "`r`n", [System.Text.Encoding]::ASCII)
    # L226: a fake Linkwise code, encrypted for this Windows user like the real one (DPAPI).
    $ogFakeCode = 'CD' + '24680'
    $ogSecret = Join-Path $ogState 'linkwise-code.dat'
    [System.IO.File]::WriteAllText($ogSecret, (ConvertFrom-SecureString (ConvertTo-SecureString $ogFakeCode -AsPlainText -Force)), [System.Text.Encoding]::ASCII)
    $script:ogSecretArg = $ogSecret
    $ogTempBefore = @(Get-ChildItem -LiteralPath ([System.IO.Path]::GetTempPath()) -Filter 'gw-lw-*.env' -File -ErrorAction SilentlyContinue).Count
    # L227: a fake Linkwise feed of Kotsovolos as chat 3's tool writes it (gz, Awin column names), read an hour ago; the
    # other stores have none. The tool reads it (only reads) and sends the price with the code, in the same secrets file.
    $ogArch = Join-Path $work 'ogw-archive'
    New-Item -ItemType Directory -Path $ogArch -Force | Out-Null
    $ogFeed = Join-Path $ogArch 'LINKWISE_138.csv.gz'
    $ogCsv = "product_name,merchant_deep_link,search_price,currency,in_stock,merchant_image_url,merchant_category`n" + 'Delonghi,https://www.kotsovolos.gr/ProductDisplay?partNumber=273143,399.00,EUR,1,https://assets.kotsovolos.gr/product/273143-l.jpg,Cafe' + "`n" + 'Other,https://www.kotsovolos.gr/other,9.00,EUR,1,https://assets.kotsovolos.gr/o.jpg,Cafe' + "`n"
    $ogFs = [System.IO.File]::Create($ogFeed)
    try {
        $ogGz = New-Object System.IO.Compression.GZipStream($ogFs, [System.IO.Compression.CompressionMode]::Compress)
        $ogBytes = [System.Text.Encoding]::UTF8.GetBytes($ogCsv)
        $ogGz.Write($ogBytes, 0, $ogBytes.Length)
        $ogGz.Close()
    } finally { $ogFs.Close() }
    (Get-Item -LiteralPath $ogFeed).LastWriteTime = (Get-Date).AddHours(-1)
    $ogPriceTempBefore = @(Get-ChildItem -LiteralPath ([System.IO.Path]::GetTempPath()) -Filter 'gw-lwp-*.b64' -File -ErrorAction SilentlyContinue).Count
    $oldPath = $env:PATH
    $env:PATH = $ogBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $ogState
    $ogCalls = Join-Path $ogState 'calls.log'
    function Run-Og([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $ogTool, '-WorkDir', $ogWork, '-OutDir', $ogOut, '-SkipInstall', '-NoClipboard', '-NoHttpCheck', '-SecretFile', $script:ogSecretArg, '-Archive', $ogArch) + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function OgCalls { if (Test-Path -LiteralPath $ogCalls) { return [System.IO.File]::ReadAllText($ogCalls) } else { return '' } }
    function OgDeploys { return ([regex]::Matches((OgCalls), 'wrangler deploy --config')).Count }
    function OgLastReport([string]$step) {
        $f = @(Get-ChildItem -LiteralPath $ogOut -Filter ('OGW_SITE_' + $step + '_*.txt') -File -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($f.Count -eq 0) { return '' }
        return [System.IO.File]::ReadAllText($f[0].FullName, [System.Text.Encoding]::UTF8)
    }
    try {
        Check ((Run-Og @('-Step', 'check')) -eq 0 -and (OgDeploys) -eq 0) 'ogw check: exit 0, no deploy'
        Check ((Run-Og @('-Step', 'preview')) -eq 0 -and (OgDeploys) -eq 0) 'ogw preview without -Apply: no deploy'
        Check ((Run-Og @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ OGW LIVE')) -eq 1 -and (OgDeploys) -eq 0) 'ogw preview with the wrong phrase: no deploy'
        Check ((Run-Og @('-Step', 'live', '-Apply', '-AfterPreview', '-Approve', 'ΕΓΚΡΙΝΩ OGW LIVE')) -eq 23 -and (OgDeploys) -eq 0) 'ogw live -AfterPreview without a clean preview report of this version: exit 23, no deploy'
        Check ((Run-Og @('-Step', 'preview', '-Apply', '-Approve', 'egkrino ogw preview')) -eq 0 -and (OgDeploys) -eq 1) 'ogw preview with approval: deploys once'
        $pc = [System.IO.File]::ReadAllText((Join-Path $ogWork 'wrangler.preview.jsonc'))
        Check ($pc.Contains('"name": "mega-stores-gear-world-preview",') -and $pc.Contains('"workers_dev": true,') -and -not $pc.Contains('custom_domain')) 'ogw preview: the test Worker on workers.dev, no domain'
        Check ((OgCalls) -match 'AMAZON_LINKS:preview' -and (OgCalls) -match 'GW_COMMIT:') 'ogw preview: Amazon links without the Associates ID, and the version'
        Check ((OgLastReport 'PREVIEW').Contains('ΕΤΟΙΜΟ: άνοιξε τη δοκιμαστική διεύθυνση') -and (OgLastReport 'PREVIEW').Contains('https://mega-stores-gear-world-preview.test-account.workers.dev')) 'ogw preview: the report ends ΕΤΟΙΜΟ with the test address'
        # L226: the Linkwise code goes to Cloudflare only as a secret (a temporary file, deleted), never into a report.
        $ogSecretsLog = Join-Path $ogState 'secrets.log'
        $ogSl = ''
        if (Test-Path -LiteralPath $ogSecretsLog) { $ogSl = [System.IO.File]::ReadAllText($ogSecretsLog) }
        $ogSlLines = @($ogSl.Trim() -split "`r?`n")
        Check (([regex]::Matches((OgCalls), '--secrets-file "[^"]+gw-lw-[0-9a-f]{12}\.env"')).Count -eq 1 -and $ogSlLines[0] -eq ('LINKWISE_CODE=' + $ogFakeCode)) 'ogw preview: the Linkwise code goes to the deploy as a secret (--secrets-file) (L226)'
        # L227: the prices go in the same file, as LINKWISE_PRICES (base64 of the store's own prices of the last 24 hours).
        $ogPv = ''
        if ($ogSlLines.Count -eq 2 -and $ogSlLines[1] -match '^LINKWISE_PRICES=([A-Za-z0-9+/=]+)$') { $ogPv = $Matches[1] }
        $ogPj = $null
        if ($ogPv) { try { $ogPj = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String($ogPv)) | ConvertFrom-Json } catch { $ogPj = $null } }
        Check ($ogPj -and $ogPj.v -eq 1 -and @($ogPj.s.PSObject.Properties).Count -eq 1 -and @($ogPj.s.'138'.p.PSObject.Properties).Count -eq 1 -and @($ogPj.s.'138'.p.PSObject.Properties)[0].Value -eq 399) 'ogw preview: the price of Kotsovolos goes with the code, as LINKWISE_PRICES (only its own product, L227)'
        $ogPr = OgLastReport 'PREVIEW'
        Check ($ogPr.Contains('Τιμές kotsovolos-gr: 1 από τα 9 προϊόντα, από το feed της Linkwise') -and $ogPr.Contains('Τιμές public-gr: ΠΡΟΣΟΧΗ - δεν βρήκα το feed LINKWISE_469.csv.gz') -and $ogPr.Contains('Τιμές ab-gr: δεν έχει product feed') -and -not $ogPr.Contains('ΠΡΟΒΛΗΜΑ') -and -not ($ogPv -and $ogPr.Contains($ogPv))) 'ogw preview: one line per store about its prices, a missing feed only a warning, the prices themselves in no report (L227)'
        Check (@(Get-ChildItem -LiteralPath ([System.IO.Path]::GetTempPath()) -Filter 'gw-lwp-*.b64' -File -ErrorAction SilentlyContinue).Count -le $ogPriceTempBefore) 'ogw preview: the temporary file of the prices is deleted (L227)'
        Check (-not (OgCalls).Contains($ogFakeCode) -and -not (OgLastReport 'PREVIEW').Contains($ogFakeCode) -and (OgLastReport 'PREVIEW').Contains('ο κωδικός σου πάει στην Cloudflare ως μυστικό')) 'ogw preview: the code is in no command line and no report (L226)'
        $ogSfPaths = @([regex]::Matches((OgCalls), '--secrets-file "([^"]+)"') | ForEach-Object { $_.Groups[1].Value })
        Check ($ogSfPaths.Count -ge 1 -and @($ogSfPaths | Where-Object { Test-Path -LiteralPath $_ }).Count -eq 0 -and @(Get-ChildItem -LiteralPath ([System.IO.Path]::GetTempPath()) -Filter 'gw-lw-*.env' -File -ErrorAction SilentlyContinue).Count -le $ogTempBefore) 'ogw preview: the temporary secrets file is deleted (L226)'
        Check ((Run-Og @('-Step', 'live', '-Apply', '-AfterPreview', '-Approve', 'ΕΓΚΡΙΝΩ OGW PREVIEW')) -eq 1 -and (OgDeploys) -eq 1) 'ogw live with the wrong phrase: no deploy'
        Check ((Run-Og @('-Step', 'live', '-Apply', '-AfterPreview', '-Approve', 'ΕΓΚΡΙΝΩ OGW LIVE')) -eq 0 -and (OgDeploys) -eq 2) 'ogw live after a clean preview: deploys once'
        $lc = [System.IO.File]::ReadAllText((Join-Path $ogWork 'wrangler.jsonc'))
        Check ($lc.Contains('"pattern": "megastoresgearworld.com", "custom_domain": true') -and $lc.Contains('"pattern": "www.megastoresgearworld.com", "custom_domain": true') -and $lc.Contains('"name": "mega-stores-gear-world",') -and $lc.Contains('"workers_dev": false,') -and -not $lc.Contains('d1_databases')) 'ogw live: both domains, no test address, no database'
        $lastDeploy = @((OgCalls) -split "`n" | Where-Object { $_ -match 'wrangler deploy --config' } | Select-Object -Last 1)[0]
        Check ($lastDeploy -match 'AMAZON_LINKS:off') 'ogw live without the Amazon phrase: no Amazon links'
        Check ((Run-Og @('-Step', 'live', '-Apply', '-AfterPreview', '-Approve', 'ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS')) -eq 0 -and (OgDeploys) -eq 3) 'ogw live with both phrases: deploys once more'
        $lastDeploy = @((OgCalls) -split "`n" | Where-Object { $_ -match 'wrangler deploy --config' } | Select-Object -Last 1)[0]
        Check ($lastDeploy -match 'AMAZON_LINKS:on') 'ogw live with the Amazon phrase: Amazon links with the Associates ID'
        # L156: an update of the live site from a version that lacks the live one stops before anything changes.
        [System.IO.File]::WriteAllText((Join-Path $ogState 'live.txt'), 'yes')
        $env:GW_GUARD_TEST_LIVE = 'megastoresgearworld.com=' + ('cd' * 20)
        $env:GW_GUARD_TEST_COMPARE = 'diverged'
        Check ((Run-Og @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ OGW LIVE')) -eq 13 -and (OgDeploys) -eq 3) 'ogw live update from a version without the live one: exit 13, no deploy (L156)'
        $env:GW_GUARD_TEST_COMPARE = 'ahead'
        # L227: a feed older than 24 hours gives no prices: the deploy goes on with the code only, and the report says so.
        (Get-Item -LiteralPath $ogFeed).LastWriteTime = (Get-Date).AddHours(-25)
        [System.IO.File]::WriteAllText($ogSecretsLog, '', [System.Text.Encoding]::ASCII)
        Check ((Run-Og @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ OGW LIVE')) -eq 0 -and (OgDeploys) -eq 4 -and (OgLastReport 'LIVE').Contains('rollback ' + $ogVer)) 'ogw live update: deploys, with the rollback line of the live version'
        $ogSl = [System.IO.File]::ReadAllText($ogSecretsLog)
        Check ($ogSl.Trim() -eq ('LINKWISE_CODE=' + $ogFakeCode) -and (OgLastReport 'LIVE').Contains('παλιότερο από 23 ώρες (οι τιμές κρύβονται στις 24): χωρίς νέες τιμές') -and -not (OgLastReport 'LIVE').Contains('ΠΡΟΒΛΗΜΑ')) 'ogw live with a feed older than 24 hours: the code only, no prices, a warning (L227)'
        (Get-Item -LiteralPath $ogFeed).LastWriteTime = (Get-Date).AddMinutes(-5)
        [System.IO.File]::WriteAllText($ogSecretsLog, '', [System.Text.Encoding]::ASCII)
        Check ((Run-Og @('-Step', 'live', '-Apply', '-AmazonOff', '-Approve', 'ΕΓΚΡΙΝΩ OGW LIVE;ΕΓΚΡΙΝΩ OGW AMAZON LINKS')) -eq 0 -and (OgDeploys) -eq 5) 'ogw live -AmazonOff: deploys once'
        $lastDeploy = @((OgCalls) -split "`n" | Where-Object { $_ -match 'wrangler deploy --config' } | Select-Object -Last 1)[0]
        Check ($lastDeploy -match 'AMAZON_LINKS:off') 'ogw live -AmazonOff: no Amazon links even with the Amazon phrase'
        Check ($lastDeploy -match '--secrets-file "' -and ([regex]::Matches((OgCalls), '--secrets-file').Count -eq (OgDeploys))) 'ogw live: every deploy with the Linkwise code gives it as a secret (L226)'
        Check ([System.IO.File]::ReadAllText($ogSecretsLog) -match ('^LINKWISE_CODE=' + $ogFakeCode + '\r?\nLINKWISE_PRICES=[A-Za-z0-9+/=]+\s*$')) 'ogw live with a fresh feed: the code and the prices again (L227)'
        # L226: no code file: the deploy goes on without --secrets-file (the Worker keeps the secret it has); a file that
        # cannot be read stops everything before a change (exit 3).
        $script:ogSecretArg = Join-Path $ogState 'no-such-linkwise-code.dat'
        Check ((Run-Og @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ OGW LIVE')) -eq 0 -and (OgDeploys) -eq 6 -and -not (@((OgCalls) -split "`n" | Where-Object { $_ -match 'wrangler deploy --config' } | Select-Object -Last 1)[0] -match 'secrets-file') -and (OgLastReport 'LIVE').Contains('δεν βρήκα τον φυλαγμένο κωδικό')) 'ogw live without the code file: deploys without a secret, says so (L226)'
        $ogBadSecret = Join-Path $ogState 'bad-linkwise-code.dat'
        [System.IO.File]::WriteAllText($ogBadSecret, 'not encrypted for this user', [System.Text.Encoding]::ASCII)
        $script:ogSecretArg = $ogBadSecret
        Check ((Run-Og @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ OGW LIVE')) -eq 3 -and (OgDeploys) -eq 6) 'ogw live with an unreadable code file: exit 3, no deploy (L226)'
        Check ((Run-Og @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ OGW PREVIEW')) -eq 3 -and (OgDeploys) -eq 6) 'ogw preview with an unreadable code file: exit 3, no deploy (L226)'
        $script:ogSecretArg = $ogSecret
        [System.IO.File]::WriteAllText((Join-Path $ogState 'weird.txt'), 'yes')
        Check ((Run-Og @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ OGW LIVE')) -eq 11 -and (OgDeploys) -eq 6) 'ogw live when Cloudflare does not say whether the Worker exists: exit 11, no deploy'
        Remove-Item -LiteralPath (Join-Path $ogState 'weird.txt') -Force
        $env:GW_GUARD_TEST_LIVE = '*=none'
        Check ((Run-Og @('-Step', 'remove-preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ OGW LIVE')) -eq 1 -and -not ((OgCalls) -match 'delete mega-stores-gear-world-preview')) 'ogw remove-preview with the wrong phrase: nothing deleted'
        Check ((Run-Og @('-Step', 'remove-preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ OGW REMOVE PREVIEW')) -eq 0 -and ((OgCalls) -match 'wrangler delete mega-stores-gear-world-preview') -and -not ((OgCalls) -match 'delete mega-stores-gear-world\s')) 'ogw remove-preview: only the test Worker is deleted'
        # L228: the catalogue's own database: first made (its own phrase), then the stores loaded into it (theirs).
        Check ((Run-Og @('-Step', 'catalog-db')) -eq 0 -and (OgLastReport 'CATALOG-DB').Contains('Νέα βάση D1 "mega-stores-gear-world-catalog"') -and -not ((OgCalls) -match 'd1 create')) 'ogw catalog-db without -Apply: says it would make the database, makes nothing (L228)'
        Check ((Run-Og @('-Step', 'catalog-db', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ OGW LIVE')) -eq 1 -and -not ((OgCalls) -match 'd1 create')) 'ogw catalog-db with the wrong phrase: no database (L228)'
        Check ((Run-Og @('-Step', 'catalog', '-Program', '138')) -eq 14) 'ogw catalog without its database: exit 14 (L228)'
        Check ((Run-Og @('-Step', 'catalog', '-Program', '999')) -eq 2) 'ogw catalog for another programme: exit 2 (L228)'
        [System.IO.File]::WriteAllText((Join-Path $ogState 'catalogdb.txt'), 'yes')
        Check ((Run-Og @('-Step', 'catalog-db')) -eq 0 -and (OgLastReport 'CATALOG-DB').Contains('μπαίνουν μόνο οι νέες στήλες «image»') -and -not ((OgCalls) -match 'ALTER TABLE')) 'ogw catalog-db on a database made before the photos: says it adds their column, adds nothing without -Apply (L231)'
        Check ((Run-Og @('-Step', 'catalog', '-Program', '138,469')) -eq 0 -and (OgLastReport 'CATALOG').Contains('kotsovolos-gr: ΠΛΗΡΗΣ φόρτωση (νέο κατάστημα στον κατάλογο): μπαίνουν 2 προϊόντα') -and (OgLastReport 'CATALOG').Contains('Πρώτα: νέες στήλες «image»') -and (OgLastReport 'CATALOG').Contains('public-gr: ΠΡΟΣΟΧΗ - δεν βρήκα το feed LINKWISE_469.csv.gz') -and -not ((OgCalls) -match 'd1 execute mega-stores-gear-world-catalog --remote --file')) 'ogw catalog without -Apply: the plan per store from its feed (a new store in full), the photo column first, nothing loaded (L228, L231)'
        Check ((Run-Og @('-Step', 'catalog', '-Program', '138', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ OGW ΒΑΣΗ')) -eq 1 -and -not ((OgCalls) -match 'time-travel')) 'ogw catalog with the wrong phrase: no restore point, nothing loaded (L228)'
        # Review 24/11/2026: a store already in the database is not loaded again (D1 bills every row written) unless -Reload;
        # one whose last load stopped half-way is; no answer from the database stops.
        [System.IO.File]::WriteAllText((Join-Path $ogState 'catalogloaded.txt'), 'yes')
        Check ((Run-Og @('-Step', 'catalog', '-Program', '138')) -eq 0 -and (OgLastReport 'CATALOG').Contains('kotsovolos-gr: ανανέωση: 2 προϊόντα στο feed· ελέγχονται όλα') -and -not (OgLastReport 'CATALOG').Contains('ΠΛΗΡΗΣ')) 'ogw catalog: a store already in the catalogue is only refreshed, never loaded in full without -Reload (D1 cost, L231)'
        Check ((Run-Og @('-Step', 'catalog', '-Program', '138', '-Reload')) -eq 0 -and (OgLastReport 'CATALOG').Contains('kotsovolos-gr: ΠΛΗΡΗΣ φόρτωση (με -Reload): μπαίνουν 2 προϊόντα')) 'ogw catalog -Reload: the store is loaded again in full (L228)'
        # L231: with the phrase: restore point, the photo column, the store's files, then its state file for the next run.
        $ogStateFile = Join-Path (Join-Path $ogWork 'catalog-state') '138.tsv'
        Check ((Run-Og @('-Step', 'catalog', '-Program', '138', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ')) -eq 0 -and ((OgCalls) -match 'd1 time-travel info mega-stores-gear-world-catalog') -and ((OgCalls) -match 'ADD COLUMN image') -and ((OgCalls) -match '--file "[^"]+138-0001\.sql"') -and (Test-Path -LiteralPath $ogStateFile) -and @([System.IO.File]::ReadAllLines($ogStateFile) | Where-Object { $_ -match '^[^\t]+\t[0-9a-f]{16}\t[0-9a-f]{8}$' }).Count -eq 2 -and @([System.IO.File]::ReadAllLines($ogStateFile))[0] -match '^#loaded [0-9a-f]{16}$' -and (OgLastReport 'CATALOG').Contains('(όπως τις μέτρησε η Cloudflare): 4')) 'ogw catalog with the phrase: restore point, the new columns, the files, the rows D1 wrote, and the state file of the store under the id of its load (L231)'
        Check ((Run-Og @('-Step', 'catalog', '-Program', '138')) -eq 0 -and (OgLastReport 'CATALOG').Contains('kotsovolos-gr: ανανέωση: 2 προϊόντα στο feed· ελέγχονται όλα') -and -not (OgLastReport 'CATALOG').Contains('νέες στήλες')) 'ogw catalog: a state file of another load than the database has (a restore, another PC) is not trusted (L231 review)'
        # The database has the id of the load the state file is of (stores.run): only what changed.
        $ogHdr = @([System.IO.File]::ReadAllLines($ogStateFile))[0] -replace '^#loaded ', ''
        [System.IO.File]::WriteAllText((Join-Path $ogState 'checkedat.txt'), $ogHdr, [System.Text.Encoding]::ASCII)
        Check ($ogHdr -match '^[0-9a-f]{16}$' -and (Run-Og @('-Step', 'catalog', '-Program', '138,138')) -eq 0 -and (OgLastReport 'CATALOG').Contains('kotsovolos-gr: ανανέωση μόνο με ό,τι άλλαξε: 2 προϊόντα στο feed, αλλάζουν ή μπαίνουν 0, φεύγουν 0') -and ([regex]::Matches((OgLastReport 'CATALOG'), 'kotsovolos-gr: ανανέωση')).Count -eq 1 -and -not (OgLastReport 'CATALOG').Contains('νέες στήλες')) 'ogw catalog the next day: only what changed (nothing here), each store once, the column already there (L231)'
        [System.IO.File]::WriteAllText((Join-Path $ogState 'filefail.txt'), 'yes')
        Check ((Run-Og @('-Step', 'catalog', '-Program', '138', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ')) -eq 12 -and -not (Test-Path -LiteralPath $ogStateFile) -and (OgLastReport 'CATALOG').Contains('μένει στο site· ξαναγίνεται σωστά με το ίδιο βήμα catalog')) 'ogw catalog: a file that fails stops (exit 12) and the store has no state file, so the next run checks every product (L231)'
        Remove-Item -LiteralPath (Join-Path $ogState 'filefail.txt') -Force
        Check ((Run-Og @('-Step', 'catalog', '-Program', '138')) -eq 0 -and (OgLastReport 'CATALOG').Contains('kotsovolos-gr: ανανέωση: 2 προϊόντα στο feed· ελέγχονται όλα')) 'ogw catalog after a failed file: every product is checked (L231)'
        Remove-Item -LiteralPath (Join-Path $ogState 'image.txt'), (Join-Path $ogState 'checkedat.txt') -Force -ErrorAction SilentlyContinue
        Remove-Item -LiteralPath (Join-Path $ogState 'catalogloaded.txt') -Force
        [System.IO.File]::WriteAllText((Join-Path $ogState 'catalogbusy.txt'), 'yes')
        $ogTt = ([regex]::Matches((OgCalls), 'time-travel')).Count
        Check ((Run-Og @('-Step', 'catalog', '-Program', '138')) -eq 11 -and ([regex]::Matches((OgCalls), 'time-travel')).Count -eq $ogTt) 'ogw catalog: the catalogue database does not answer: exit 11, nothing loaded (L228)'
        Remove-Item -LiteralPath (Join-Path $ogState 'catalogbusy.txt') -Force
        Check ((Run-Og @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ OGW PREVIEW')) -eq 0 -and [System.IO.File]::ReadAllText((Join-Path $ogWork 'wrangler.preview.jsonc')).Contains('"d1_databases": [ { "binding": "CATALOG", "database_name": "mega-stores-gear-world-catalog", "database_id": "fakecatalogdb01" } ],')) 'ogw preview with the catalogue database: the Worker reads it (binding CATALOG, its id from Cloudflare) (L228)'
        Remove-Item -LiteralPath (Join-Path $ogState 'catalogdb.txt') -Force
        # L375: the table hub_clicks in gear-world-awin (restore point first, its own phrase) and the binding CLICKS.
        Check ((Run-Og @('-Step', 'clicks-table')) -eq 11 -and (OgLastReport 'CLICKS-TABLE').Contains('Δεν βρήκα τη βάση "gear-world-awin"')) 'ogw clicks-table without the Awin database: exit 11, nothing changes (L375)'
        Set-Content -LiteralPath (Join-Path $ogState 'awindb.txt') -Value 'yes' -Encoding ASCII
        Check ((Run-Og @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ OGW PREVIEW')) -eq 0 -and -not [System.IO.File]::ReadAllText((Join-Path $ogWork 'wrangler.preview.jsonc')).Contains('"binding": "CLICKS"')) 'ogw preview before the table hub_clicks: no binding CLICKS (L375)'
        Check ((Run-Og @('-Step', 'clicks-table')) -eq 0 -and (OgLastReport 'CLICKS-TABLE').Contains('Νέος πίνακας hub_clicks') -and -not ((OgCalls) -match '0002_hub_clicks')) 'ogw clicks-table without -Apply: shows the plan, runs nothing (L375)'
        Check ((Run-Og @('-Step', 'clicks-table', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ')) -eq 1 -and -not ((OgCalls) -match '0002_hub_clicks')) 'ogw clicks-table with the wrong phrase: exit 1, nothing runs (L375)'
        Check ((Run-Og @('-Step', 'clicks-table', '-Apply', '-Approve', 'egkrino ogw clicks')) -eq 0 -and ((OgCalls) -match 'd1 time-travel info gear-world-awin') -and ((OgCalls) -match '0002_hub_clicks\.sql') -and (OgLastReport 'CLICKS-TABLE').Contains('ΕΤΟΙΜΟ: ο πίνακας hub_clicks')) 'ogw clicks-table with approval: restore point, then the table (L375)'
        $ogHcNote = @(Get-ChildItem -LiteralPath (Join-Path $ogWork 'backups') -Filter 'ogw-before-hub-clicks-*.txt' -File -ErrorAction SilentlyContinue)
        Check ($ogHcNote.Count -eq 1 -and [System.IO.File]::ReadAllText($ogHcNote[0].FullName).Contains('time-travel restore gear-world-awin --bookmark=') -and [System.IO.File]::ReadAllText($ogHcNote[0].FullName).Contains('DROP TABLE IF EXISTS hub_clicks')) 'ogw clicks-table: the note with the restore point and the rollback (L375)'
        $ogCallsN = ([regex]::Matches((OgCalls), '0002_hub_clicks')).Count
        Check ((Run-Og @('-Step', 'clicks-table', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ OGW CLICKS')) -eq 0 -and (OgLastReport 'CLICKS-TABLE').Contains('υπάρχει ήδη') -and ([regex]::Matches((OgCalls), '0002_hub_clicks')).Count -eq $ogCallsN) 'ogw clicks-table again: the table is there, nothing runs (L375)'
        Check ((Run-Og @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ OGW PREVIEW')) -eq 0 -and [System.IO.File]::ReadAllText((Join-Path $ogWork 'wrangler.preview.jsonc')).Contains('{ "binding": "CLICKS", "database_name": "gear-world-awin", "database_id": "fakeawindb0001" }')) 'ogw preview with the table: the Worker writes the clicks (binding CLICKS) (L375)'
        Remove-Item -LiteralPath (Join-Path $ogState 'awindb.txt'), (Join-Path $ogState 'hubclicks.txt') -Force -ErrorAction SilentlyContinue
    } finally {
        $env:PATH = $oldPath
        $env:GW_GUARD_TEST_LIVE = '*=none'
        $env:GW_GUARD_TEST_COMPARE = 'ahead'
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# gw-backup.ps1 with a fake home, a fake drive folder and a fake wrangler (Windows only: runs .cmd files and robocopy).
# Lessons L113: no keys or customer e-mails on the drive, WITHOUT ROWID tables in pages, never a question, stops at once
# when something is missing, a failing table does not stop the rest, the last line is ΤΕΛΟΣ BACKUP.
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'gw-backup.ps1 (fake home and wrangler)'
    $bTool = Join-Path (Join-Path $repo 'tools') 'gw-backup.ps1'
    $bHome = Join-Path $work 'bk-home'
    $bTarget = Join-Path $work 'bk-drive\GearWorldBackup'
    $bState = Join-Path $work 'bk-state'
    $bBin = Join-Path $work 'bk-bin'
    New-Item -ItemType Directory -Path $bState, $bBin -Force | Out-Null
    Write-Utf8 (Join-Path $bHome 'gear-world-hub\worker.js') "export default {}`nconst CONTACT = 'contact@gearworldhub.com';`n"
    Write-Utf8 (Join-Path $bHome 'gear-world-hub\.dev.vars') 'X=1'
    Write-Utf8 (Join-Path $bHome 'gear-world-hub\.env.local') 'Y=2'
    Write-Utf8 (Join-Path $bHome 'gear-world-hub\node_modules\pkg\index.js') '// package'
    Write-Utf8 (Join-Path $bHome 'gear-world-hub\old-deploy.ps1') ("`$env:CLOUDFLARE_API_TOKEN = '" + $fakeSecret + "'`n")
    Write-Utf8 (Join-Path $bHome 'gear-world-hub\registry-export.sql') "INSERT INTO hub_subscribers VALUES ('a1@shop-test.invalid');`nINSERT INTO hub_subscribers VALUES ('b2@shop-test.invalid');`nINSERT INTO hub_subscribers VALUES ('c3@shop-test.invalid');`n"
    Write-Utf8 (Join-Path $bHome 'gear-world-hub\notes.sql') "SELECT 1; -- contact@gearworldhub.com, help@example.com`n"
    Write-Utf8 (Join-Path $bHome 'gear-world-secrets\awin-feed-key.dat') 'encrypted for this Windows user'
    Write-Utf8 (Join-Path $bHome 'construction-gear-world-engine\backups\note.txt') 'bookmark'
    Write-Utf8 (Join-Path $bHome 'sporty-gear-world\wrangler.jsonc') '{}'
    Write-Utf8 (Join-Path $bHome 'Documents\private.txt') 'not gear world'
    Write-Utf8 (Join-Path $bHome 'Downloads\GW_AWIN_BULK_ARCHIVE\AWIN_1_2.csv.gz') 'feed'
    Write-Utf8 (Join-Path $bHome 'Downloads\48473-retail-en_GB.csv.gz') 'google feed'
    Write-Utf8 (Join-Path $bHome 'Downloads\holiday.jpg') 'photo'
    # Review 10/11 (L113): a 5 MB export read in pieces, more key formats, a public sitekey, archives, many key files.
    Write-Utf8 (Join-Path $bHome 'gear-world-import\big-export.sql') ((('x' * 1023) + "`n") * 5120 + "INSERT INTO t VALUES ('d4@shop-test.invalid');`nINSERT INTO t VALUES ('e5@shop-test.invalid');`nINSERT INTO t VALUES ('f6@shop-test.invalid');`n")
    Write-Utf8 (Join-Path $bHome 'gear-world-import\feeds-list.txt') ('https://productdata.awin.com/datafeed/download/api' + 'key/' + ('ab12' * 8) + '/language/en/fid/1/')
    Write-Utf8 (Join-Path $bHome 'gear-world-import\push.cmd') ('set GH=' + 'gh' + 'p_' + ('A1b2' * 9))
    Write-Utf8 (Join-Path $bHome 'gear-world-import\remote.txt') ('https://user:' + ('pw12' * 3) + '@example.org/repo.git')
    Write-Utf8 (Join-Path $bHome 'gear-world-hub\site.config.js') ("export default { turnstileSiteKey: '0x4AAAAAAA" + 'B1c2D3e4F5g6H7' + "' };`n")
    # Cloudflare's published Turnstile test secret (always passes): not a key (lessons L118).
    Write-Utf8 (Join-Path $bHome 'gear-world-hub\security.js') ('const TEST_SECRET_KEY = "1x' + ('0' * 31) + 'AA";' + "`n")
    Write-Utf8 (Join-Path $bHome 'gear-world-hub\old.7z') 'not readable here'
    $gzPath = Join-Path $bHome 'gear-world-hub\old-list.csv.gz'
    $gzFile = [System.IO.File]::Create($gzPath)
    $gz = New-Object System.IO.Compression.GZipStream($gzFile, [System.IO.Compression.CompressionMode]::Compress)
    $gzBytes = [System.Text.Encoding]::UTF8.GetBytes("email`na7@shop-test.invalid`nb8@shop-test.invalid`nc9@shop-test.invalid`n")
    $gz.Write($gzBytes, 0, $gzBytes.Length); $gz.Dispose(); $gzFile.Dispose()
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    Write-Utf8 (Join-Path $work 'bk-zipsrc\members.csv') "email`ng1@shop-test.invalid`nh2@shop-test.invalid`ni3@shop-test.invalid`n"
    [System.IO.Compression.ZipFile]::CreateFromDirectory((Join-Path $work 'bk-zipsrc'), (Join-Path $bHome 'gear-world-hub\members-export.zip'))
    for ($k = 1; $k -le 420; $k++) { Write-Utf8 (Join-Path $bHome ('gear-world-keys\deploy-key-script-{0:D3}.ps1' -f $k)) ("`$apiKey = '" + ('Zz9' * 8) + "'`n") }
    Write-Utf8 (Join-Path $bHome 'gear-world-keys\readme.txt') 'how the old keys were made'
    Write-Utf8 (Join-Path $bHome 'gear-world-keys\sub\deploy-key-script-001.ps1') "Write-Host 'no key here'`n"
    # A warning before the JSON (L113), 3 databases: test-db (rowid, search, customer tables), prices-db (WITHOUT ROWID),
    # broken-db (one table fails). "noauth" in the state folder = wrangler not logged in.
    $bNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'if exist "%GW_FAKE_STATE%\noauth" goto noauth',
        'echo %* | findstr /C:"d1 list" >nul && goto d1list',
        'echo %* | findstr /C:"sqlite_master" >nul && echo %* | findstr /C:"prices-db" >nul && goto schemaprices',
        'echo %* | findstr /C:"sqlite_master" >nul && echo %* | findstr /C:"broken-db" >nul && goto schemabroken',
        'echo %* | findstr /C:"sqlite_master" >nul && goto schema',
        'echo %* | findstr /C:"FROM bad" >nul && goto fail',
        'echo %* | findstr /C:"MIN(rowid)" >nul && goto range',
        'echo %* | findstr /C:"COUNT(" >nul && goto count',
        'echo %* | findstr /C:"FROM grow" >nul && goto growpage',
        'echo %* | findstr /C:"FROM price_log" >nul && echo %* | findstr /C:"BETWEEN" >nul && goto page2',
        'echo %* | findstr /C:"FROM price_log" >nul && goto page1',
        'echo %* | findstr /C:"OFFSET" >nul && goto pageempty',
        'echo %* | findstr /C:"BETWEEN" >nul && goto rows',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':noauth',
        'echo You are not authenticated. Please run wrangler login.',
        'exit /b 1',
        ':fail',
        'echo D1_ERROR no such table 1>&2',
        'exit /b 1',
        ':d1list',
        'echo [WARNING] a warning printed before the JSON',
        'echo [{"name":"test-db","file_size":1000},{"name":"prices-db","file_size":1000},{"name":"broken-db","file_size":1000}]',
        'exit /b 0',
        ':keyed',
        'node "%GW_FAKE_STATE%\fake-keyed.js" %*',
        'exit /b %ERRORLEVEL%',
        ':schema',
        'echo [{"results":[{"type":"table","name":"products","tbl_name":"products","sql":"CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT)"},{"type":"table","name":"products_fts","tbl_name":"products_fts","sql":"CREATE VIRTUAL TABLE products_fts USING fts5(name)"},{"type":"table","name":"products_fts_data","tbl_name":"products_fts_data","sql":"CREATE TABLE products_fts_data(id INTEGER PRIMARY KEY, block BLOB)"},{"type":"table","name":"newsletter","tbl_name":"newsletter","sql":"CREATE TABLE newsletter (id INTEGER PRIMARY KEY, email TEXT)"},{"type":"table","name":"signups","tbl_name":"signups","sql":"CREATE TABLE signups (id INTEGER PRIMARY KEY, email TEXT NOT NULL)"}],"success":true}]',
        'exit /b 0',
        ':schemaprices',
        'echo [{"results":[{"type":"table","name":"price_log","tbl_name":"price_log","sql":"CREATE TABLE price_log (site TEXT NOT NULL, pkey TEXT NOT NULL, day TEXT NOT NULL, price REAL NOT NULL, PRIMARY KEY (site, pkey, day)) WITHOUT ROWID"}],"success":true}]',
        'exit /b 0',
        ':schemabroken',
        'echo [{"results":[{"type":"table","name":"bad","tbl_name":"bad","sql":"CREATE TABLE bad (id INTEGER PRIMARY KEY)"},{"type":"table","name":"items","tbl_name":"items","sql":"CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT)"},{"type":"table","name":"grow","tbl_name":"grow","sql":"CREATE TABLE grow (k TEXT PRIMARY KEY, v TEXT) WITHOUT ROWID"}],"success":true}]',
        'exit /b 0',
        ':range',
        'echo [{"results":[{"a":1,"b":5,"n":5}],"success":true}]',
        'exit /b 0',
        ':count',
        'echo [{"results":[{"n":5}],"success":true}]',
        'exit /b 0',
        ':page1',
        'echo [{"results":[{"site":"cgw","pkey":"a","day":"2026-11-01","price":1},{"site":"cgw","pkey":"b","day":"2026-11-01","price":2},{"site":"cgw","pkey":"c","day":"2026-11-01","price":3}],"success":true}]',
        'exit /b 0',
        ':page2',
        'echo [{"results":[{"site":"cgw","pkey":"d","day":"2026-11-01","price":4},{"site":"cgw","pkey":"e","day":"2026-11-01","price":5}],"success":true}]',
        'exit /b 0',
        ':growpage',
        'echo [{"results":[{"k":"a","v":"1"},{"k":"a","v":"1"},{"k":"a","v":"1"}],"success":true}]',
        'exit /b 0',
        ':pageempty',
        'echo [{"results":[],"success":true}]',
        'exit /b 0',
        ':rows',
        'echo [{"results":[{"_rowid":1,"id":1,"name":"Drill"}],"success":true}]',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $bBin 'npx.cmd'), $bNpx + "`r`n", [System.Text.Encoding]::ASCII)
    # L343: a table WITHOUT ROWID of 2,600 rows (keys site, day; Greek and a euro in the rows), answered page by page by
    # the key the tool sends (BETWEEN the last key and X'FF', without the last key), and no rowid.
    $fakeKeyed = @(
        'const a = process.argv.slice(2).join(" ");',
        'if (/MIN\(rowid\)/.test(a)) { process.stderr.write("no such column: rowid"); process.exit(1); }',
        'if (/pragma_table_info/.test(a)) { process.stdout.write(JSON.stringify([{ results: [{ name: "site" }, { name: "day" }], success: true }])); process.exit(0); }',
        'const rows = [];',
        'for (const site of ["agw", "gr-Ελλάδα"]) for (let i = 0; i < 1300; i++) rows.push({ site, day: "d" + String(i).padStart(5, "0"), note: "Ελλάδα €" });',
        'const cmp = (x, y) => (x.site < y.site ? -1 : x.site > y.site ? 1 : x.day < y.day ? -1 : x.day > y.day ? 1 : 0);',
        'rows.sort((x, y) => Buffer.compare(Buffer.from(x.site), Buffer.from(y.site)) || cmp(x, y));',
        'const lim = Number((a.match(/LIMIT (\d+)/) || [])[1] || 0);',
        'const m = a.match(/BETWEEN \(CAST\(X.([0-9A-F]+). AS TEXT\), CAST\(X.([0-9A-F]+). AS TEXT\)\) AND \(X.FF., X.FF.\) AND \(site, day\) != /);',
        'if (/[<>]/.test(a) || !lim || (/WHERE/.test(a) && !m)) { process.stderr.write("bad query: " + a); process.exit(1); }',
        'let from = 0;',
        'if (m) { const k = { site: Buffer.from(m[1], "hex").toString("utf8"), day: Buffer.from(m[2], "hex").toString("utf8") }; from = rows.findIndex(r => r.site === k.site && r.day === k.day) + 1; }',
        'process.stdout.write(JSON.stringify([{ results: rows.slice(from, from + lim), success: true }]));'
    ) -join "`n"
    [System.IO.File]::WriteAllText((Join-Path $bState 'fake-keyed.js'), $fakeKeyed + "`n", (New-Object System.Text.UTF8Encoding($false)))
    $oldPath = $env:PATH
    $env:PATH = $bBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $bState
    function Run-B([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $bTool, '-Target', $bTarget, '-HomeDir', $bHome, '-AllowSystemDrive', '-SkipGitHub', '-SkipNetworkCheck', '-PageRows', '3', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function Get-BReport {
        $rep = @(Get-ChildItem -LiteralPath (Join-Path $bHome 'gear-world-reports') -Filter 'GW_BACKUP_*.txt' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime | Select-Object -Last 1)
        if ($rep.Count) { return [System.IO.File]::ReadAllText($rep[0].FullName) }
        return ''
    }
    try {
        $drive = ([string]$env:SystemDrive).TrimEnd(':').ToUpper()
        $ok = 'ΕΓΚΡΙΝΩ BACKUP ' + $drive
        Check ((Run-B @()) -eq 0 -and -not (Test-Path -LiteralPath $bTarget)) 'backup check without -Apply: exit 0, writes nothing'
        $rt = Get-BReport
        Check ($rt.Contains('gear-world-hub') -and $rt.Contains('test-db') -and $rt.Contains($ok) -and -not $rt.Contains('Documents')) 'backup plan: Gear World folders and databases, not other folders'
        Check ($rt.Contains('old-deploy.ps1') -and $rt.Contains('registry-export.sql') -and $rt.Contains('.dev.vars') -and $rt.Contains('.env.local') -and $rt.Contains('gear-world-secrets') -and -not $rt.Contains('notes.sql') -and -not $rt.Contains($fakeSecret) -and -not $rt.Contains('shop-test.invalid')) 'backup check: files with keys or customer e-mails listed as left out, by path only (L113)'
        Check ($rt.Contains('Σύνδεση wrangler: ΕΝΤΑΞΕΙ') -and $rt.Contains('ΤΕΛΟΣ ΕΛΕΓΧΟΥ BACKUP')) 'backup check: wrangler login checked past a warning, last line written'
        Check ($rt.Contains('big-export.sql  (έχει emails)') -and $rt.Contains('old-list.csv.gz  (έχει emails)') -and $rt.Contains('members-export.zip  (έχει emails)') -and $rt.Contains('old.7z  (αρχείο .7z')) 'backup check: e-mails found past the first 1 MB pieces, inside .gz and .zip; .7z left out (L113)'
        Check ($rt.Contains('feeds-list.txt') -and $rt.Contains('push.cmd') -and $rt.Contains('remote.txt') -and -not $rt.Contains('site.config.js') -and -not $rt.Contains('security.js') -and -not $rt.Contains(('ab12' * 8))) 'backup check: Awin feed key, GitHub token and password in a link found; a public sitekey and the Turnstile test secret are not keys (L113, L118)'
        Check ((Run-B @('-ScanMaxMB', '1')) -eq 0 -and (Get-BReport).Contains('big-export.sql  (πάνω από 1 MB')) 'backup check: a file over -ScanMaxMB stays out (L113)'
        Check ($rt.Contains('ξύπνιος') -and $rt.Contains('κανονικό ύπνο')) 'backup check: the PC is kept awake in the check too, back to normal at the end (L115)'
        Check ((Run-B @('-FileBudgetSec', '0')) -eq 0 -and (Get-BReport).Contains('big-export.sql  (δεν ελέγχθηκε εγκαίρως)')) 'backup check: a file that takes longer than -FileBudgetSec stays out as slow, the check goes on (L115)'
        $po = (& $exe @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $bTool, '-Target', $bTarget, '-HomeDir', $bHome, '-AllowSystemDrive', '-SkipGitHub', '-SkipNetworkCheck', '-SkipDatabases', '-NoClipboard', '-ProgressSec', '0') | Out-String)
        Check ($LASTEXITCODE -eq 0 -and $po -match '\.\.\. 0 \S+, \d+ ') 'backup check: a progress line inside a folder (here for every file) does not break the check (L115)'
        Check ((Run-B @('-Apply')) -eq 1 -and -not (Test-Path -LiteralPath $bTarget) -and (Get-BReport).Contains('-Approve')) 'backup -Apply without -Approve: stops at once without asking, writes nothing (L113)'
        Check ((Run-B @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ BACKUP Q')) -eq 1 -and -not (Test-Path -LiteralPath $bTarget)) 'backup with the wrong phrase: writes nothing'
        $ic = Run-B @('-Apply', '-Approve', ('egkrino backup ' + $drive), '-TestInterrupt')
        $ir = Get-BReport
        Check ($ic -eq 15 -and $ir.Contains('ΔΙΑΚΟΠΗ') -and $ir.Contains('Χρόνοι: ') -and $ir.TrimEnd().EndsWith('ΤΕΛΟΣ BACKUP') -and -not (Test-Path -LiteralPath $bTarget)) 'backup: Ctrl+C still writes the report (.NET only), ending with ΤΕΛΟΣ BACKUP (L117)'
        Write-Utf8 (Join-Path $bState 'noauth') 'x'
        $code = Run-B @('-Apply', '-Approve', $ok)
        Remove-Item -LiteralPath (Join-Path $bState 'noauth') -Force
        $rt = Get-BReport
        Check ($code -eq 4 -and -not (Test-Path -LiteralPath $bTarget) -and $rt.Contains('wrangler') -and $rt.TrimEnd().EndsWith('ΤΕΛΟΣ BACKUP')) 'backup with wrangler not logged in: stops at once (exit 4), writes nothing, last line ΤΕΛΟΣ BACKUP'
        & $exe -NoProfile -ExecutionPolicy Bypass -File $bTool -Target $bTarget -HomeDir $bHome -AllowSystemDrive -SkipGitHub -NoClipboard -NetworkUrls 'https://gw-backup-test.invalid/' -Apply -Approve $ok | Out-Null
        Check ($LASTEXITCODE -eq 5 -and -not (Test-Path -LiteralPath $bTarget)) 'backup with no network: stops at once (exit 5), writes nothing'
        $noDrive = @('Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z') | Where-Object { -not (Test-Path -LiteralPath ($_ + ':\')) } | Select-Object -First 1
        if ($noDrive) {
            & $exe -NoProfile -ExecutionPolicy Bypass -File $bTool -Target ($noDrive + ':\GearWorldBackup') -HomeDir $bHome -SkipGitHub -SkipNetworkCheck -NoClipboard -Apply -Approve ('ΕΓΚΡΙΝΩ BACKUP ' + $noDrive) | Out-Null
            Check ($LASTEXITCODE -eq 2 -and (Get-BReport).Contains('GWBackup')) 'backup with the drive not connected: stops at once (exit 2)'
        }
        # Old copies from an earlier backup: keys, the secrets folder, an export with e-mails, customer-table pages.
        $f = Join-Path $bTarget 'files'
        Write-Utf8 (Join-Path $f 'gear-world-hub\.dev.vars') 'OLD=1'
        Write-Utf8 (Join-Path $f 'gear-world-hub\registry-export.sql') 'old export'
        Write-Utf8 (Join-Path $f 'gear-world-secrets\awin-feed-key.dat') 'old'
        Write-Utf8 (Join-Path $bTarget 'd1\broken-db\schema.sql') "CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT);`r`nCREATE TABLE signups (id INTEGER PRIMARY KEY, email TEXT NOT NULL);`r`n"
        Write-Utf8 (Join-Path $bTarget 'd1\broken-db\items-0001.json') '[{"results":[{"_rowid":1,"id":1,"name":"Old"}]}]'
        Write-Utf8 (Join-Path $bTarget 'd1\broken-db\signups-0001.json') '[{"results":[]}]'
        Write-Utf8 (Join-Path $bTarget 'd1\test-db\newsletter-0001.json') '[{"results":[]}]'
        Write-Utf8 (Join-Path $f 'gear-world-hub\gone-list.csv') "x1@shop-test.invalid`nx2@shop-test.invalid`nx3@shop-test.invalid`n"
        Write-Utf8 (Join-Path $f 'gear-world-hub\gone-notes.txt') 'old notes'
        # A file open in another program (locked) cannot be checked now: its old copy on the drive must stay (L113).
        Write-Utf8 (Join-Path $bHome 'gear-world-hub\locked-notes.txt') 'new notes'
        Write-Utf8 (Join-Path $f 'gear-world-hub\locked-notes.txt') 'old locked copy'
        # A locked file whose old drive copy (from an earlier backup that did not check) has e-mails: that copy goes.
        Write-Utf8 (Join-Path $bHome 'gear-world-hub\locked-list.csv') 'new list'
        Write-Utf8 (Join-Path $f 'gear-world-hub\locked-list.csv') "y1@shop-test.invalid`ny2@shop-test.invalid`ny3@shop-test.invalid`n"
        # A zip that cannot be opened (on the PC and its old drive copy): the old copy cannot be checked, so it goes.
        Write-Utf8 (Join-Path $bHome 'gear-world-hub\broken-pack.zip') 'not a zip'
        Write-Utf8 (Join-Path $f 'gear-world-hub\broken-pack.zip') 'not a zip either'
        # Old drive files no longer on the PC that cannot be checked (.7z): they go too.
        Write-Utf8 (Join-Path $f 'gear-world-hub\gone-pack.7z') 'old archive'
        Check ((Run-B @()) -eq 0 -and (Test-Path -LiteralPath (Join-Path $f 'gear-world-hub\.dev.vars')) -and (Get-BReport).Contains('παλιά αντίγραφα')) 'backup check: old copies of keys and customers on the drive reported, not removed'
        $lock = [System.IO.File]::Open((Join-Path $bHome 'gear-world-hub\locked-notes.txt'), 'Open', 'Read', 'None')
        $lock2 = [System.IO.File]::Open((Join-Path $bHome 'gear-world-hub\locked-list.csv'), 'Open', 'Read', 'None')
        try { $code = Run-B @('-Apply', '-Approve', ('egkrino backup ' + $drive)) } finally { $lock.Close(); $lock2.Close() }
        $rt = Get-BReport
        Check ($code -eq 12 -and $rt.Contains('broken-db.bad') -and $rt.TrimEnd().EndsWith('ΤΕΛΟΣ BACKUP')) 'backup with approval and one failing table: goes on to the end (exit 12, ΤΕΛΟΣ BACKUP)'
        Check ($rt.Contains('broken-db.grow: δεν έφτασα στο τέλος')) 'backup: a WITHOUT ROWID table that does not end is a problem, not a silent cut (L113)'
        Check ($rt.Contains('Χρόνοι: ') -and $rt.Contains('Από αυτόν τον υπολογιστή: ') -and $rt.Contains('Αντιγραφή αρχείων: ') -and $rt.Contains('Βάσεις D1: ') -and $rt.Contains('== Βάσεις D1 (')) 'backup: how long each part took is in the report (L117)'
        Check ((-not (Test-Path -LiteralPath (Join-Path $f 'gear-world-hub\gone-list.csv'))) -and (Test-Path -LiteralPath (Join-Path $f 'gear-world-hub\gone-notes.txt'))) 'backup: an old drive file no longer on the PC is read: e-mails removed, notes kept (L113)'
        Check ((@(Get-ChildItem -LiteralPath (Join-Path $f 'gear-world-keys') -Filter '*.ps1' -File -ErrorAction SilentlyContinue).Count -eq 0) -and (Test-Path -LiteralPath (Join-Path $f 'gear-world-keys\readme.txt'))) 'backup: 420 key files left out, the readme copied (L113)'
        Check ($rt.Contains('αρχεία έξω, άρα μένουν έξω και όσα έχουν το ίδιο όνομα') -and -not (Test-Path -LiteralPath (Join-Path $f 'gear-world-keys\sub\deploy-key-script-001.ps1'))) 'backup: too many paths for robocopy: names only (a file of the same name elsewhere stays out too), and the report says so (L113)'
        Check ($rt.Contains('locked-notes.txt  (δεν διαβάστηκε') -and $rt.Contains('είναι καθαρό και μένει') -and (Test-Path -LiteralPath (Join-Path $f 'gear-world-hub\locked-notes.txt')) -and ([System.IO.File]::ReadAllText((Join-Path $f 'gear-world-hub\locked-notes.txt'))).Contains('old locked copy') -and -not $rt.Contains('gear-world-hub (robocopy')) 'backup: a locked file is left out (not a copy error), and its old clean copy on the drive is kept (L113)'
        Check (-not (Test-Path -LiteralPath (Join-Path $f 'gear-world-hub\locked-list.csv'))) 'backup: a locked file whose old drive copy has e-mails: that copy is removed (L113)'
        Check (-not (Test-Path -LiteralPath (Join-Path $f 'gear-world-hub\broken-pack.zip')) -and -not (Test-Path -LiteralPath (Join-Path $f 'gear-world-hub\gone-pack.7z'))) 'backup: old drive copies that cannot be checked (broken zip, .7z no longer on the PC) are removed (L113)'
        $lo = @(Get-ChildItem -LiteralPath (Join-Path $bHome 'gear-world-reports') -Filter 'GW_LEFT_OUT_*.txt' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime | Select-Object -Last 1)
        $lt = ''; if ($lo.Count) { $lt = [System.IO.File]::ReadAllText($lo[0].FullName) }
        Check ($lt.Contains('deploy-key-script-420.ps1') -and $lt.Contains('locked-notes.txt') -and -not $lt.Contains($fakeSecret) -and -not $lt.Contains('shop-test.invalid')) 'backup: the whole left-out list (past the 60 shown) written to a file, paths only'
        Check (-not (Test-Path -LiteralPath (Join-Path $f 'gear-world-import\big-export.sql')) -and -not (Test-Path -LiteralPath (Join-Path $f 'gear-world-hub\old-list.csv.gz')) -and -not (Test-Path -LiteralPath (Join-Path $f 'gear-world-hub\members-export.zip')) -and -not (Test-Path -LiteralPath (Join-Path $f 'gear-world-hub\old.7z')) -and (Test-Path -LiteralPath (Join-Path $f 'gear-world-hub\site.config.js'))) 'backup: big export, .gz, .zip and .7z not on the drive; the config with a sitekey is (L113)'
        Check ($rt.Contains('ξύπνιος') -and $rt.Contains('κανονικό ύπνο')) 'backup: PC kept awake while it runs, back to normal at the end'
        Check ((Test-Path -LiteralPath (Join-Path $f 'gear-world-hub\worker.js')) -and (Test-Path -LiteralPath (Join-Path $f 'gear-world-hub\notes.sql')) -and (Test-Path -LiteralPath (Join-Path $f 'construction-gear-world-engine\backups\note.txt')) -and (Test-Path -LiteralPath (Join-Path $f 'sporty-gear-world\wrangler.jsonc'))) 'backup: Gear World folders copied (a new site folder too)'
        Check (-not (Test-Path -LiteralPath (Join-Path $f 'gear-world-hub\node_modules')) -and -not (Test-Path -LiteralPath (Join-Path $f 'Documents'))) 'backup: node_modules and other folders skipped'
        Check ((Test-Path -LiteralPath (Join-Path $f 'Downloads\GW_AWIN_BULK_ARCHIVE\AWIN_1_2.csv.gz')) -and (Test-Path -LiteralPath (Join-Path $f 'Downloads\48473-retail-en_GB.csv.gz')) -and -not (Test-Path -LiteralPath (Join-Path $f 'Downloads\holiday.jpg'))) 'backup: Awin feeds copied, other downloads not'
        Check (-not (Test-Path -LiteralPath (Join-Path $f 'gear-world-hub\.dev.vars')) -and -not (Test-Path -LiteralPath (Join-Path $f 'gear-world-hub\.env.local')) -and -not (Test-Path -LiteralPath (Join-Path $f 'gear-world-hub\old-deploy.ps1')) -and -not (Test-Path -LiteralPath (Join-Path $f 'gear-world-hub\registry-export.sql')) -and -not (Test-Path -LiteralPath (Join-Path $f 'gear-world-secrets'))) 'backup: no keys, secrets folder or customer e-mails on the drive, old copies removed (L113)'
        $d = Join-Path $bTarget 'd1\test-db'
        $tt = ''
        if (Test-Path -LiteralPath (Join-Path $d 'tables.txt')) { $tt = [System.IO.File]::ReadAllText((Join-Path $d 'tables.txt')) }
        Check ((Test-Path -LiteralPath (Join-Path $d 'products-0001.json')) -and (Test-Path -LiteralPath (Join-Path $d 'products-0002.json')) -and -not (Test-Path -LiteralPath (Join-Path $d 'products_fts_data-0001.json'))) 'backup: table rows in pages, search index not copied'
        Check (-not (Test-Path -LiteralPath (Join-Path $d 'newsletter-0001.json')) -and -not (Test-Path -LiteralPath (Join-Path $d 'signups-0001.json')) -and $tt.Contains('newsletter  5  0') -and $tt.Contains('signups  5  0')) 'backup: customer tables (by name or e-mail column) only as a count (L113)'
        Check (([System.IO.File]::ReadAllText((Join-Path $d 'schema.sql'))).Contains('CREATE VIRTUAL TABLE products_fts')) 'backup: schema has every table'
        $p = Join-Path $bTarget 'd1\prices-db'
        $calls = [System.IO.File]::ReadAllText((Join-Path $bState 'calls.log'))
        Check ((Test-Path -LiteralPath (Join-Path $p 'price_log-0001.json')) -and (Test-Path -LiteralPath (Join-Path $p 'price_log-0002.json')) -and -not (Test-Path -LiteralPath (Join-Path $p 'price_log-0003.json')) -and $calls.Contains("WHERE (site, pkey, day) BETWEEN (CAST(X'636777' AS TEXT), CAST(X'63' AS TEXT), CAST(X'323032362D31312D3031' AS TEXT))") -and -not ($calls -match 'OFFSET')) 'backup: WITHOUT ROWID table read in key-order pages (L113)'
        $bd = Join-Path $bTarget 'd1\broken-db'
        Check ((Test-Path -LiteralPath (Join-Path $bd 'items-0001.json')) -and ([System.IO.File]::ReadAllText((Join-Path $bd 'items-0001.json'))).Contains('Old') -and -not (Test-Path -LiteralPath (Join-Path $bd 'signups-0001.json')) -and (Test-Path -LiteralPath (Join-Path $bTarget 'd1\broken-db.incomplete\items-0001.json'))) 'backup: a database with a failing table keeps its old copy (without customers), the new one is .incomplete'
        Check (-not ($calls -match '(?i)INSERT|UPDATE|DELETE|DROP|deploy|time-travel restore')) 'backup: databases only read'
        Check ((Test-Path -LiteralPath (Join-Path $bTarget 'README-RESTORE.txt')) -and ([System.IO.File]::ReadAllText((Join-Path $bTarget 'README-RESTORE.txt'))).Contains('wrangler secret put')) 'backup: restore instructions, with how keys come back'
        Remove-Item -LiteralPath (Join-Path $bHome 'gear-world-hub\worker.js')
        Check ((Run-B @('-Apply', '-Approve', $ok, '-SkipDatabases')) -eq 0 -and (Test-Path -LiteralPath (Join-Path $f 'gear-world-hub\worker.js'))) 'backup again: a file deleted on the PC stays on the drive'
        $gc = Run-B @('-Apply', '-Approve', $ok, '-OnlyGitHub')
        $gr = Get-BReport
        Check ($gc -eq 0 -and $gr.Contains('Μόνο GitHub') -and -not $gr.Contains('== Αντιγραφή αρχείων') -and -not $gr.Contains('== Βάσεις D1 (') -and -not $gr.Contains('== Καθάρισμα')) 'backup -OnlyGitHub: no folders, no cleaning, no databases (L118)'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# gw-wrangler-check.ps1 (lessons L114) with a fake home and a fake npx/npm (Windows only: runs .cmd files): read-only,
# versions found, token words in the wrangler logs counted but never shown, and -BackupCheck adds the backup check.
if ($isWin) {
    Write-Host 'gw-wrangler-check.ps1 (fake home and npx)'
    $wTool = Join-Path (Join-Path $repo 'tools') 'gw-wrangler-check.ps1'
    $wHome = Join-Path $work 'wc-home'
    $wBin = Join-Path $work 'wc-bin'
    $wReports = Join-Path $wHome 'gear-world-reports'
    $wRef = 'ef67a8f007241b50f2a624b13082707605dcf9e2'
    New-Item -ItemType Directory -Path $wBin -Force | Out-Null
    Write-Utf8 (Join-Path $wHome ('gear-world-posters\deploy\gear-world-code-' + $wRef + '\node_modules\wrangler\package.json')) '{"name":"wrangler","version":"4.158.0"}'
    Write-Utf8 (Join-Path $wHome 'gear-world-hub\node_modules\wrangler\package.json') '{"name":"wrangler","version":"4.148.0"}'
    Write-Utf8 (Join-Path $wHome 'gear-world-import\notes.txt') 'notes'
    $wSecret = 'zz' + 'LOGSECRET' + 'zz'
    Write-Utf8 (Join-Path $wHome '.wrangler\logs\wrangler-1.log') ('oauth_token = "' + $wSecret + '"')
    Write-Utf8 (Join-Path $wHome '.wrangler\logs\wrangler-2.log') 'nothing here'
    $wNpx = @('@echo off', 'echo %* | findstr /C:"--version" >nul && goto ver', 'echo Not logged in.', 'exit /b 1', ':ver', 'echo 4.158.0', 'exit /b 0') -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $wBin 'npx.cmd'), $wNpx + "`r`n", [System.Text.Encoding]::ASCII)
    [System.IO.File]::WriteAllText((Join-Path $wBin 'npm.cmd'), "@echo off`r`necho (empty)`r`nexit /b 1`r`n", [System.Text.Encoding]::ASCII)
    function Get-WFiles { return (@(Get-ChildItem -LiteralPath $wHome -Recurse -File -Force | Where-Object { -not $_.FullName.StartsWith($wReports, [System.StringComparison]::OrdinalIgnoreCase) } | Sort-Object FullName | ForEach-Object { $_.FullName + '|' + $_.Length + '|' + $_.LastWriteTimeUtc.Ticks }) -join "`n") }
    function Get-WReport {
        $r = @(Get-ChildItem -LiteralPath $wReports -Filter 'GW_WRANGLER_CHECK_*.txt' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime | Select-Object -Last 1)
        if ($r.Count) { return [System.IO.File]::ReadAllText($r[0].FullName) }
        return ''
    }
    $wBefore = Get-WFiles
    $oldPath = $env:PATH
    $env:PATH = $wBin + ';' + $oldPath
    try {
        & $exe -NoProfile -ExecutionPolicy Bypass -File $wTool -HomeDir $wHome -WranglerRef 'abc' -SkipPosterStats -NoClipboard | Out-Null
        Check ($LASTEXITCODE -eq 2 -and -not (Test-Path -LiteralPath $wReports)) 'wrangler check: a wrong -WranglerRef stops at once (exit 2)'
        & $exe -NoProfile -ExecutionPolicy Bypass -File $wTool -HomeDir $wHome -SkipPosterStats -NoClipboard | Out-Null
        $code = $LASTEXITCODE
        $wr = Get-WReport
        Check ($code -eq 0 -and $wr.Contains('package.json version: 4.158.0') -and $wr.Contains('wrangler --version: 4.158.0') -and $wr.Contains('gear-world-hub: 4.148.0') -and $wr.Contains('gear-world-import: δικό του wrangler δεν έχει') -and $wr.Contains('παραλείφθηκε') -and $wr.Contains('ξύπνιος') -and $wr.Contains('κανονικό ύπνο') -and $wr.TrimEnd().EndsWith('ΤΕΛΟΣ ΕΛΕΓΧΟΥ')) 'wrangler check: versions in the deploy folder and the Gear World folders, last line ΤΕΛΟΣ ΕΛΕΓΧΟΥ (L114)'
        Check ($wr.Contains('2 αρχεία') -and $wr.Contains('1 με λέξη token') -and -not $wr.Contains($wSecret)) 'wrangler check: token words in the wrangler logs counted, never shown (L114)'
        Start-Sleep -Seconds 1
        & $exe -NoProfile -ExecutionPolicy Bypass -File $wTool -HomeDir $wHome -SkipPosterStats -BackupCheck -NoClipboard | Out-Null
        $code2 = $LASTEXITCODE
        $wr2 = Get-WReport
        Check ($code2 -ne 0 -and $wr2.Contains('=== 6.') -and $wr2.Contains('gw-backup (έλεγχος) exit ' + $code2) -and $wr2.Contains('ΤΕΛΟΣ ΕΛΕΓΧΟΥ BACKUP') -and $wr2.TrimEnd().EndsWith('ΤΕΛΟΣ ΕΛΕΓΧΟΥ') -and -not $wr2.Contains($wSecret)) 'wrangler check -BackupCheck: the backup check (no -Apply) runs and its report is added (L114)'
        Check ((Get-WFiles) -eq $wBefore) 'wrangler check: no file changed outside the reports folder'
    } finally {
        $env:PATH = $oldPath
    }
}

# Lessons L116: the last line names the chat that gave the command.
foreach ($cn in @('gw-backup.ps1', 'gw-wrangler-check.ps1')) {
    $ct = [System.IO.File]::ReadAllText((Join-Path (Join-Path $repo 'tools') $cn))
    Check ($ct.Contains("[string]`$Chat = '4 · Sites & Κώδικας'") -and $ct.Contains('Πήγαινε στη συζήτηση με το Claude «{0}» και πάτα Ctrl+V.') -and -not $ct.Contains('Πήγαινε στη συζήτηση με το Claude και πάτα')) ($cn + ': the clipboard line names the chat «4 · Sites & Κώδικας» (-Chat) (L116)')
}

$ogSrc = [System.IO.File]::ReadAllText((Join-Path (Join-Path $repo 'tools') 'ogw-site.ps1'))
Check ($ogSrc.Contains("[string]`$Chat = '1 · Gear World Manager'") -and $ogSrc.Contains('Πήγαινε στη συζήτηση με το Claude «{0}» και πάτα Ctrl+V.') -and -not $ogSrc.Contains('Claude «1 · Gear World Manager» και πάτα')) 'ogw-site.ps1: the clipboard line names the chat that gave the command (-Chat, the Manager by default) (L116, L208)'
# L216: the Hub tool checks that a gift guide has its quick answers and FAQPage live.
$l216Hub = [System.IO.File]::ReadAllText((Join-Path (Join-Path $repo 'tools') 'gwh-hub-v2.ps1'))
# L381 (26 Dec 2026): the Greek home page check asks for the Christmas line only until 25 Dec (Athens), and for no line from 26 Dec (grXmasLineOver, L373).
Check ($l216Hub.Contains("ConvertTimeBySystemTimeZoneId(`$now, 'GTB Standard Time')") -and $l216Hub.Contains('($xmasOver -and $xmasLine) -or (-not $xmasOver -and -not $xmasLine)')) 'gwh-hub-v2.ps1: gearworld.gr without the Christmas line from 26 Dec, Athens time (L381)'
Check ($l216Hub.Contains("Get-Web (`$base + '/guides/christmas-gifts-for-him/?gwcheck=' + `$stamp) 'GB'") -and $l216Hub.Contains('"@type":"FAQPage"')) 'gwh-hub-v2.ps1: a gift guide with its Quick answers and FAQPage is checked (L216)'
# L221: the store page of a Greek store shows its Linkwise logo, its sets and its gift ideas.
Check ($ogSrc.Contains("if (`$url -match '\.workers\.dev') {") -and $ogSrc.Contains('function Get-PageOnce(')) 'ogw-site.ps1: a preview page is asked again on 0, 404 or 5xx, the live domain once (L221)'
Check ($ogSrc.Contains("`$lw.text.Contains('/assets/logos/kouzinika-gr.png?v=') -and `$lwLogo.status -eq 200 -and -not `$lw.text.Contains('/out/')") -and $ogSrc.Contains('-not $lw.text.Contains([string][char]0x20AC)') -and $ogSrc.Contains('for ($try = 1; $try -le 3 -and ($lwSets -lt 1 -or $lwIdeas -lt 1); $try++)') -and $ogSrc.Contains('for ($try = 1; $try -le 2 -and $p.status -ne 200; $try++)')) 'ogw-site.ps1: the Kouzinika logo (the file too), no /out/ or euro sign; sets and ideas tried again, then a warning; pages tried again on a 404 (L221)'
# L215: Linkwise approved megastoresgearworld.com (23/11/2026): both tools check that Greece sees the 7 Greek stores again.
Check ($ogSrc.Contains("`$grMissing.Count -eq 0 -and -not `$gr.text.Contains('stores-none')") -and $ogSrc.Contains("Get-Page (`$base + '/stores/kouzinika-gr/') 'GR'") -and $ogSrc.Contains("`$lw.status -eq 200")) 'ogw-site.ps1: from Greece the 7 Linkwise stores and /stores/kouzinika-gr/ after the approval (L215)'
$l215Hub = [System.IO.File]::ReadAllText((Join-Path (Join-Path $repo 'tools') 'gwh-hub-v2.ps1'))
Check ($l215Hub.Contains("`$grOk = (`$grHome.status -eq 200 -and `$grMissing.Count -eq 0") -and -not $l215Hub.Contains('$grLinkwise')) 'gwh-hub-v2.ps1: from Greece the bar names the 7 Greek stores after the approval (L215)'
# L214: Mega Stores for Greece at /gr/: the Mega Stores tool checks /gr/, a Greek store page and the sitemap; the Hub tool
# goes live only when /gr/ is live (exit 25), never with -NoHttpCheck (the tests), and checks the Greek bar and card.
Check ($ogSrc.Contains("Get-Page (`$base + '/gr/')") -and $ogSrc.Contains("Get-Page (`$base + '/gr/stores/kouzinika-gr/')") -and $ogSrc.Contains("'/gr/</loc>'")) 'ogw-site.ps1: checks /gr/, a Greek store page and the sitemap (L214)'
Check ($ogSrc.Contains("Get-Page (`$base + '/gr/stores/kotsovolos-gr/')") -and $ogSrc.Contains('rel="sponsored nofollow noopener" target="_blank"') -and $ogSrc.Contains('$dCodes[0] -eq $script:LwCode') -and -not ($ogSrc -match 'Get-Page[^\r\n]*linkwi\.se')) 'ogw-site.ps1: checks the 5 direct stores and their Linkwise links with this code, never opens one (L226)'
Check ($ogSrc.Contains('function Mask([string]$s)') -and $ogSrc.Contains('$text = Mask $text') -and $ogSrc.Contains("Remove-Item -LiteralPath `$sf -Force") -and $ogSrc.Contains('ZeroFreeBSTR')) 'ogw-site.ps1: the Linkwise code masked on the screen and in the report, its temporary file deleted (L226)'
Check ($ogSrc.Contains('$lines = @(& node $tool --archive $Archive --out $out 2>$null)') -and $ogSrc.Contains("`$ErrorActionPreference = 'Continue'") -and $ogSrc.Contains("if (`$script:LwPrices) { `$body += 'LINKWISE_PRICES=' + `$script:LwPrices") -and -not ($ogSrc -match 'Say[^\r\n]*LwPrices\b[^.]')) 'ogw-site.ps1: the prices are read by tools/ogw-prices.mjs (stderr never stops PowerShell 5.1), sent in the same secrets file, never written on the screen (L227)'
Check ($ogSrc.Contains("`$PhraseDb = 'ΕΓΚΡΙΝΩ OGW ΒΑΣΗ'") -and $ogSrc.Contains("`$PhraseCatalog = 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ'") -and $ogSrc.Contains('d1 time-travel info {0}') -and $ogSrc.Contains('if (-not $f.ok) { Say ''Η Cloudflare δεν απάντησε για τη βάση του καταλόγου (L228)')) 'ogw-site.ps1: the catalogue: its own phrases, a restore point before loading, no deploy without knowing its database (L228)'
Check (-not ($ogSrc -cmatch 'foreach \(\$l in |\$l\s*=[^=]')) 'ogw-site.ps1: no variable $l (it is $L, the report list, for PowerShell: Say would break) (L227)'
Check ($ogSrc.Contains('$dRest = [regex]::Replace($dp.text, ''<p class="sc-price">.*?</p>'', '''')') -and $ogSrc.Contains('-not $dEuro -and $dPriceOk') -and $ogSrc.Contains("(-not `$dExpect -or `$dPrices -gt 0)") -and $ogSrc.Contains("`$script:KotsUntil -gt (Get-Date).AddMinutes(10)") -and $ogSrc.Contains('if (-not $script:LwPrices) { $script:KotsPrices = 0 }')) 'ogw-site.ps1: a euro sign only inside the prices; prices sent but not shown is ΠΡΟΒΛΗΜΑ (L227)'
Check ($ogSrc.Contains('elseif ($dMissing.Count -lt $dStores.Count -or $dp.status -eq 200) {') -and $ogSrc.Contains("-Filter 'gw-lw-*.env' -File") -and $ogSrc.Contains('if (Test-Path -LiteralPath $sf) {')) 'ogw-site.ps1: the 5 shown but wrong is ΠΡΟΒΛΗΜΑ even without the code file; an old temporary file is deleted, one that stays is said (L226 review)'
$l214Hub = [System.IO.File]::ReadAllText((Join-Path (Join-Path $repo 'tools') 'gwh-hub-v2.ps1'))
Check ($l214Hub.Contains('function Assert-MegaStoresGr {') -and $l214Hub.Contains("if (`$Step -eq 'live') { Assert-MegaStoresGr }") -and $l214Hub.Contains("Say-Stores (Test-Stores)`r`n    Assert-MegaStoresGr") -and $l214Hub.Contains("if (`$NoHttpCheck) { return }") -and $l214Hub.Contains("if (-not `$workerText.Contains(`$edUrl)) { continue }") -and $l214Hub.Contains("@('us', 'en-US', 'τις ΗΠΑ')") -and $l214Hub.Contains('Finish 25') -and $l214Hub.Contains('megastoresgearworld\.com/gr/')) 'gwh-hub-v2.ps1: the Hub preview and live go on only when every Mega Stores edition it links to (/gr/, and the six of L232) is live (exit 25), never asked with -NoHttpCheck, and the Greek bar and card are checked (L214)'

# gw-last-report.ps1: the newest report of a tool back on the clipboard, read-only.
Write-Host 'gw-last-report.ps1'
$lHome = Join-Path $work 'lr-home'
$lTool = Join-Path (Join-Path $repo 'tools') 'gw-last-report.ps1'
$lRep = Join-Path $lHome 'gear-world-reports'
foreach ($lf in @(@('GW_BACKUP_20261111_220000.txt', '2026-11-11 22:00'), @('GW_BACKUP_20261112_020000.txt', '2026-11-12 02:00'), @('GW_BACKUPX_20261112_030000.txt', '2026-11-12 03:00'), @('GW_LEFT_OUT_20261112_040000.txt', '2026-11-12 04:00'))) {
    Write-Utf8 (Join-Path $lRep $lf[0]) ("report " + $lf[0] + "`nΤΕΛΟΣ BACKUP`n")
    (Get-Item -LiteralPath (Join-Path $lRep $lf[0])).LastWriteTime = [datetime]::ParseExact($lf[1], 'yyyy-MM-dd HH:mm', $null)
}
$lo = (& $exe -NoProfile -ExecutionPolicy Bypass -File $lTool -HomeDir $lHome -NoClipboard | Out-String)
Check ($LASTEXITCODE -eq 0 -and $lo.Contains('GW_BACKUP_20261112_020000.txt') -and -not $lo.Contains('GW_BACKUPX_') -and -not $lo.Contains('GW_LEFT_OUT_')) 'last report: the newest backup report is found, never another tool''s report'
& $exe -NoProfile -ExecutionPolicy Bypass -File $lTool -HomeDir $lHome -Name 'bad name!' -NoClipboard | Out-Null
Check ($LASTEXITCODE -eq 2) 'last report: a wrong -Name stops at once (exit 2)'
& $exe -NoProfile -ExecutionPolicy Bypass -File $lTool -HomeDir (Join-Path $work 'lr-empty') -NoClipboard | Out-Null
Check ($LASTEXITCODE -eq 3) 'last report: no report found says so (exit 3)'
# L119: the preview, live and remove-preview reports of one paste, in that order, only from this run (-SinceMinutes).
$lNow = Get-Date
foreach ($lf in @(@('GWH_HUB_V2_PREVIEW_20261109_210000.txt', -5000), @('GWH_HUB_V2_PREVIEW_20261113_200000.txt', -30), @('GWH_HUB_V2_LIVE_20261113_200500.txt', -25), @('GWH_HUB_V2_REMOVE-PREVIEW_20261113_200600.txt', -24), @('GWH_HUB_V2_CHECK_20261113_200700.txt', -23))) {
    Write-Utf8 (Join-Path $lRep $lf[0]) ("report " + $lf[0] + "`nΤΕΛΟΣ`n")
    (Get-Item -LiteralPath (Join-Path $lRep $lf[0])).LastWriteTime = $lNow.AddMinutes($lf[1])
}
$lSave = Join-Path $work 'lr-three.txt'
$lo = (& $exe -NoProfile -ExecutionPolicy Bypass -File $lTool -HomeDir $lHome -Name 'GWH_HUB_V2_PREVIEW,GWH_HUB_V2_LIVE,GWH_HUB_V2_REMOVE-PREVIEW' -SinceMinutes 180 -NoClipboard -SaveTo $lSave | Out-String)
$lt = $(if (Test-Path -LiteralPath $lSave) { [System.IO.File]::ReadAllText($lSave) } else { '' })
$lA = $lt.IndexOf('===== GWH_HUB_V2_PREVIEW_20261113_200000.txt')
$lB = $lt.IndexOf('===== GWH_HUB_V2_LIVE_20261113_200500.txt')
$lC = $lt.IndexOf('===== GWH_HUB_V2_REMOVE-PREVIEW_20261113_200600.txt')
Check ($LASTEXITCODE -eq 0 -and $lA -ge 0 -and $lA -lt $lB -and $lB -lt $lC -and $lt.Contains('report GWH_HUB_V2_LIVE_20261113_200500.txt')) 'last report: three names give the three newest reports, in the order asked (L119)'
Check (-not $lt.Contains('20261109') -and -not $lt.Contains('GWH_HUB_V2_CHECK_') -and -not $lt.Contains('ΔΕΝ βρέθηκε')) 'last report: an older report of the same tool and the reports of other steps stay out'
Remove-Item -LiteralPath $lSave -Force -ErrorAction SilentlyContinue
& $exe -NoProfile -ExecutionPolicy Bypass -File $lTool -HomeDir $lHome -Name 'GWH_HUB_V2_PREVIEW,GWH_HUB_V2_LIVE' -SinceMinutes 10 -NoClipboard -SaveTo $lSave | Out-Null
Check ($LASTEXITCODE -eq 3 -and -not (Test-Path -LiteralPath $lSave)) 'last report: with -SinceMinutes only reports of this run count; none gives exit 3'
& $exe -NoProfile -ExecutionPolicy Bypass -File $lTool -HomeDir $lHome -Name 'GWH_HUB_V2_LIVE,GWH_HUB_V2_INDEXNOW' -NoClipboard -SaveTo $lSave | Out-Null
$lt = $(if (Test-Path -LiteralPath $lSave) { [System.IO.File]::ReadAllText($lSave) } else { '' })
Check ($LASTEXITCODE -eq 0 -and $lt.Contains('===== GWH_HUB_V2_LIVE_') -and $lt.Contains('ΔΕΝ βρέθηκε αναφορά: GWH_HUB_V2_INDEXNOW')) 'last report: a name without a report is named on the clipboard, the others are still there'
& $exe -NoProfile -ExecutionPolicy Bypass -File $lTool -HomeDir $lHome -Name 'GWH_HUB_V2_LIVE,bad name!' -NoClipboard | Out-Null
Check ($LASTEXITCODE -eq 2) 'last report: one wrong name in the list stops at once (exit 2)'

# Lessons L118: the GitHub branch list is unrolled (Windows PowerShell 5.1 gives a JSON array back as one object).
$gbt = [System.IO.File]::ReadAllText((Join-Path (Join-Path $repo 'tools') 'gw-backup.ps1'))
Check ($gbt.Contains('$items = @($resp | ForEach-Object { $_ })') -and $gbt.Contains('branches?per_page=100&page={2}') -and -not $gbt.Contains('$list = @(Invoke-RestMethod')) 'gw-backup: the GitHub branch list is unrolled and paged (L118)'

# gw-backup-remove-old.ps1 (lessons L117): deletes the old backup folder only after a complete new one, with the phrase.
if ($isWin) {
    Write-Host 'gw-backup-remove-old.ps1'
    $rTool = Join-Path (Join-Path $repo 'tools') 'gw-backup-remove-old.ps1'
    $rBase = Join-Path $work 'rm-drive'
    $rOld = Join-Path $rBase 'GearWorldBackup'
    $rNew = Join-Path $rBase 'GearWorldBackup-2026-11-12'
    $rHome = Join-Path $work 'rm-home'
    function New-ROld {
        Write-Utf8 (Join-Path $rOld 'files\gear-world-hub\old.txt') 'old copy'
        Write-Utf8 (Join-Path $rOld 'd1\test-db\schema.sql') 'CREATE TABLE t (a);'
    }
    New-ROld
    Write-Utf8 (Join-Path $rNew 'files\gear-world-hub\new.txt') 'new copy'
    Write-Utf8 (Join-Path $rNew 'd1\test-db\schema.sql') 'CREATE TABLE t (a);'
    # Like the real 12/11 log: problems only in the GitHub part.
    Write-Utf8 (Join-Path $rNew 'logs\GW_BACKUP_20261112_223400.txt') ("== Καθάρισμα παλιών αντιγράφων με κλειδιά ή πελάτες ==`n  Σβήστηκαν 0 από 0.`n`n== Αντιγραφή αρχείων ==`n  OK  x`n`n== GitHub ==`n  ΠΡΟΒΛΗΜΑ: gearworld-media a b`n  OK  gearworld-media: 0 κλάδοι`n`n== Βάσεις D1 ==`n  OK  test-db`n`nΤΕΛΟΣ ΜΕ 2 ΠΡΟΒΛΗΜΑΤΑ: τα υπόλοιπα αντιγράφηκαν.`n")
    Write-Utf8 (Join-Path $rOld 'github\gear-world-code\main.zip') 'old zip'
    function Run-R([string[]]$extra) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $rTool, '-HomeDir', $rHome, '-AllowSystemDrive', '-NoClipboard') + $extra
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function Get-RReport { $r = @(Get-ChildItem -LiteralPath (Join-Path $rHome 'gear-world-reports') -Filter 'GW_BACKUP_REMOVE_OLD_*.txt' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime | Select-Object -Last 1); if ($r.Count) { return [System.IO.File]::ReadAllText($r[0].FullName) }; return '' }
    Check ((Run-R @('-Old', $rOld, '-Keep', $rNew)) -eq 3 -and (Test-Path -LiteralPath $rOld) -and (Get-RReport).Contains('README-RESTORE.txt')) 'remove old backup: a new backup without README-RESTORE.txt is not complete, nothing deleted (exit 3)'
    Write-Utf8 (Join-Path $rNew 'README-RESTORE.txt') 'how to restore'
    Check ((Run-R @('-Old', $rOld, '-Keep', $rNew)) -eq 3 -and (Get-RReport).Contains('zip του GitHub για gear-world-code')) 'remove old backup: refused while only the old folder has the GitHub zips of a repo (exit 3)'
    Write-Utf8 (Join-Path $rNew 'github\gear-world-code\main.zip') 'new zip'
    New-Item -ItemType Directory -Path (Join-Path $rNew 'd1\test-db.incomplete') -Force | Out-Null
    Check ((Run-R @('-Old', $rOld, '-Keep', $rNew)) -eq 3 -and (Test-Path -LiteralPath $rOld)) 'remove old backup: a database that failed (d1\*.incomplete) means not complete (exit 3)'
    Remove-Item -LiteralPath (Join-Path $rNew 'd1\test-db.incomplete') -Recurse -Force
    Write-Utf8 (Join-Path $rNew 'logs\GW_BACKUP_20261113_090000.txt') ("== Αντιγραφή αρχείων ==`n  ΠΡΟΒΛΗΜΑ στο C:\x (robocopy 8)`n`n== Βάσεις D1 ==`n  OK  test-db`n")
    Check ((Run-R @('-Old', $rOld, '-Keep', $rNew)) -eq 3 -and (Get-RReport).Contains('γραμμές ΠΡΟΒΛΗΜΑ')) 'remove old backup: a newest full run with a copy problem means not complete (exit 3)'
    Remove-Item -LiteralPath (Join-Path $rNew 'logs\GW_BACKUP_20261113_090000.txt') -Force
    Check ((Run-R @('-Old', 'GearWorldBackup', '-Keep', $rNew)) -eq 2) 'remove old backup: a path that is not a full D:\... path is refused (exit 2)'
    Check ((Run-R @('-Old', ($rOld + '%USERNAME%'), '-Keep', $rNew)) -eq 2 -and (Test-Path -LiteralPath $rOld)) 'remove old backup: a path with % is refused (exit 2)'
    $rLink = Join-Path $rBase 'GearWorldBackup-link'
    & cmd /c ('mklink /J "{0}" "{1}" >nul 2>nul' -f $rLink, $rNew)
    if (Test-Path -LiteralPath $rLink) {
        Check ((Run-R @('-Old', $rOld, '-Keep', $rLink)) -eq 2 -and (Test-Path -LiteralPath $rOld)) 'remove old backup: a junction as -Keep is refused (exit 2)'
        & cmd /c ('rmdir "{0}"' -f $rLink)
    }
    Write-Utf8 (Join-Path $rOld 'logs\GW_BACKUP_20991231_235900.txt') 'a newer report in the old folder'
    (Get-Item -LiteralPath (Join-Path $rOld 'logs\GW_BACKUP_20991231_235900.txt')).LastWriteTime = (Get-Date).AddDays(1)
    Check ((Run-R @('-Old', $rOld, '-Keep', $rNew)) -eq 3 -and (Get-RReport).Contains('νεότερη αναφορά')) 'remove old backup: refused when the old folder has a newer report (mixed up?) (exit 3)'
    Remove-Item -LiteralPath (Join-Path $rOld 'logs') -Recurse -Force
    Check ((Run-R @('-Old', $rOld, '-Keep', $rNew)) -eq 0 -and (Test-Path -LiteralPath (Join-Path $rOld 'files\gear-world-hub\old.txt')) -and (Get-RReport).Contains('Μόνο έλεγχος') -and (Get-RReport).TrimEnd().EndsWith('ΤΕΛΟΣ ΣΒΗΣΙΜΑΤΟΣ')) 'remove old backup: without -Apply only shows what would go, deletes nothing'
    Check ((Run-R @('-Old', $rOld, '-Keep', $rNew, '-Apply')) -eq 1 -and (Test-Path -LiteralPath $rOld)) 'remove old backup: -Apply without the phrase deletes nothing (exit 1)'
    Check ((Run-R @('-Old', $rOld, '-Keep', $rNew, '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ BACKUP D')) -eq 1 -and (Test-Path -LiteralPath $rOld)) 'remove old backup: the wrong phrase deletes nothing'
    Check ((Run-R @('-Old', $rNew, '-Keep', $rNew, '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΣΒΗΣΙΜΟ ΠΑΛΙΟΥ BACKUP')) -eq 2 -and (Test-Path -LiteralPath $rNew)) 'remove old backup: the same folder twice is refused (exit 2)'
    Write-Utf8 (Join-Path $rBase 'Photos\files\x.txt') 'not a backup'
    Check ((Run-R @('-Old', (Join-Path $rBase 'Photos'), '-Keep', $rNew, '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΣΒΗΣΙΜΟ ΠΑΛΙΟΥ BACKUP')) -eq 2 -and (Test-Path -LiteralPath (Join-Path $rBase 'Photos\files\x.txt'))) 'remove old backup: only folders named GearWorldBackup* are deleted (exit 2)'
    Check ((Run-R @('-Old', $rOld, '-Keep', $rNew, '-Apply', '-Approve', 'egkrino ΣΒΗΣΙΜΟ ΠΑΛΙΟΥ BACKUP')) -eq 0 -and -not (Test-Path -LiteralPath $rOld) -and (Test-Path -LiteralPath (Join-Path $rNew 'files\gear-world-hub\new.txt')) -and (Get-RReport).Contains('σβήστηκε')) 'remove old backup: with the phrase the old folder goes, the new one stays'
}

# gw-cloudflare-export.ps1 (lessons L120): the Cloudflare settings of every domain on the backup drive. Reads Cloudflare
# only (GET), with a read-only token kept encrypted on the PC (never in a report, never on the drive).
$cft = [System.IO.File]::ReadAllText((Join-Path (Join-Path $repo 'tools') 'gw-cloudflare-export.ps1'))
Check (-not ($cft -match '(?i)-Method\s+(Post|Put|Patch|Delete)') -and -not $cft.Contains('Invoke-RestMethod') -and ([regex]::Matches($cft, 'Invoke-WebRequest ')).Count -eq ([regex]::Matches($cft, 'Invoke-WebRequest -UseBasicParsing -Method Get ')).Count) 'cloudflare export: every request to Cloudflare is a GET (L120)'
Check ($gbt.Contains("'gear-world-secrets'")) 'cloudflare export: the backup leaves gear-world-secrets (where the token is kept) out (L120)'
if ($isWin) {
    Write-Host 'gw-cloudflare-export.ps1'
    $cTool = Join-Path (Join-Path $repo 'tools') 'gw-cloudflare-export.ps1'
    $cHome = Join-Path $work 'cf-home'
    $cApi = Join-Path $work 'cf-api'
    $cClip = Join-Path $work 'cf-clip.txt'
    $cTarget = Join-Path (Join-Path $work 'cf-drive') 'GearWorldBackup-2026-11-12'
    $cToken = 'cfReadOnly' + ('A' * 20) + 'x9_-Zq01'
    $cTokFile = Join-Path (Join-Path $cHome 'gear-world-secrets') 'cloudflare-read.token'
    $cPhrase = 'ΕΓΚΡΙΝΩ BACKUP ' + (Split-Path -Qualifier $cTarget).TrimEnd(':').ToUpper()
    function CfFake([string]$name, [string]$text) { Write-Utf8 (Join-Path $cApi ($name + '.txt')) $text }
    CfFake 'user_tokens_verify' '{"success":true,"result":{"id":"t1","status":"active"}}'
    CfFake 'accounts_per_page_50' '{"success":true,"result":[{"id":"acc1","name":"Gear World"}],"result_info":{"page":1,"total_pages":1}}'
    CfFake 'zones_per_page_50_page_1' '{"success":true,"result":[{"id":"zone2","name":"second-gear.com"},{"id":"zone1","name":"example-gear.com"}],"result_info":{"page":1,"total_pages":1}}'
    CfFake 'accounts_acc1_workers_domains' '{"success":true,"result":[{"hostname":"example-gear.com","service":"example-worker"}]}'
    CfFake 'accounts_acc1_workers_scripts' '{"success":true,"result":[{"id":"example-worker"}]}'
    CfFake 'accounts_acc1_d1_database_per_page_100_page_1' '{"success":true,"result":[{"name":"example-db"}],"result_info":{"page":1,"total_pages":1}}'
    CfFake 'zones_zone1_dns_records_per_page_500_page_1' '{"success":true,"result":[{"name":"example-gear.com","type":"A"},{"name":"www.example-gear.com","type":"CNAME"}],"result_info":{"page":1,"total_pages":2}}'
    CfFake 'zones_zone1_dns_records_per_page_500_page_2' '{"success":true,"result":[{"name":"example-gear.com","type":"MX"}],"result_info":{"page":2,"total_pages":2}}'
    $cBind = ";; Ζώνη example-gear.com`nexample-gear.com.`t300`tIN`tA`t192.0.2.1`n"
    CfFake 'zones_zone1_dns_records_export' $cBind
    CfFake 'zones_zone1_settings' '{"success":true,"result":[{"id":"ssl","value":"strict"},{"id":"min_tls_version","value":"1.2"}]}'
    CfFake 'zones_zone1_dnssec' '{"success":true,"result":{"status":"active"}}'
    CfFake 'zones_zone1_rulesets' '{"success":true,"result":[{"id":"rs1","kind":"zone","phase":"http_ratelimit"},{"id":"rs2","kind":"managed","phase":"http_request_firewall_managed"},{"id":"rs3","kind":"zone","phase":"http_request_firewall_custom"}]}'
    CfFake 'zones_zone1_rulesets_rs1' '{"success":true,"result":{"phase":"http_ratelimit","rules":[{"description":"Όριο αναζήτησης"}]}}'
    CfFake 'zones_zone1_rulesets_rs3' '{"success":true,"result":{"phase":"http_request_firewall_custom","rules":[{"description":"Bots on /out/"},{"description":"Skip"}]}}'
    CfFake 'zones_zone1_workers_routes' '{"success":true,"result":[]}'
    CfFake 'zones_zone2_dns_records_per_page_500_page_1' '{"success":true,"result":[{"name":"second-gear.com","type":"A"}],"result_info":{"page":1,"total_pages":1}}'
    CfFake 'zones_zone2_dns_records_export' "second-gear.com.`t300`tIN`tA`t192.0.2.2`n"
    CfFake 'zones_zone2_settings' '{"success":true,"result":[{"id":"ssl","value":"strict"}]}'
    CfFake 'zones_zone2_dnssec' '#403'
    CfFake 'zones_zone2_rulesets' '{"success":true,"result":[]}'
    CfFake 'zones_zone2_workers_routes' '{"success":true,"result":[{"pattern":"second-gear.com/sitemap.xml"}]}'
    function Run-C([string[]]$extra) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $cTool, '-HomeDir', $cHome, '-FakeApiDir', $cApi, '-ClipboardFile', $cClip, '-NoClipboard', '-AllowSystemDrive') + $extra
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function Get-CReport([string]$st) { $r = @(Get-ChildItem -LiteralPath (Join-Path $cHome 'gear-world-reports') -Filter ('GW_CLOUDFLARE_' + $st + '_*.txt') -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name | Select-Object -Last 1); if ($r.Count) { return [System.IO.File]::ReadAllText($r[0].FullName) }; return '' }
    # The token: only what is copied while it waits counts; it is saved encrypted and leaves the clipboard.
    Check ((Run-C @('-Step', 'token')) -eq 3 -and (Get-CReport 'TOKEN').Contains('Δεν υπάρχει ακόμα κλειδί') -and -not (Test-Path -LiteralPath $cTokFile)) 'cloudflare export: token check without a token says so (exit 3), nothing saved'
    Check ((Run-C @('-Step', 'token', '-Apply')) -eq 1 -and -not (Test-Path -LiteralPath $cTokFile)) 'cloudflare export: token -Apply without the phrase saves nothing (exit 1)'
    Write-Utf8 $cClip $cToken
    Check ((Run-C @('-Step', 'token', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΚΛΕΙΔΙ ΑΝΑΓΝΩΣΗΣ CLOUDFLARE', '-WaitSec', '3')) -eq 3 -and -not (Test-Path -LiteralPath $cTokFile)) 'cloudflare export: a token already on the clipboard before the wait is not taken (exit 3)'
    Write-Utf8 $cClip 'powershell -NoProfile -ExecutionPolicy Bypass -File x.ps1'
    $cJob = Start-Job -ScriptBlock { param($f, $t) Start-Sleep -Seconds 5; [System.IO.File]::WriteAllText($f, $t) } -ArgumentList $cClip, $cToken
    $cCode = Run-C @('-Step', 'token', '-Apply', '-Approve', 'egkrino ΚΛΕΙΔΙ ΑΝΑΓΝΩΣΗΣ CLOUDFLARE', '-WaitSec', '40')
    $null = Wait-Job $cJob -Timeout 60; Remove-Job $cJob -Force
    $cRep = Get-CReport 'TOKEN'
    Check ($cCode -eq 0 -and (Test-Path -LiteralPath $cTokFile) -and $cRep.Contains('σώθηκε κρυπτογραφημένο') -and $cRep.Contains('domains: 2')) 'cloudflare export: the token copied while it waits is checked and saved (exit 0)'
    Check (-not ([System.IO.File]::ReadAllText($cTokFile)).Contains($cToken) -and -not $cRep.Contains($cToken) -and ([System.IO.File]::ReadAllText($cClip)).Trim() -eq '') 'cloudflare export: the token is encrypted on the PC, never in the report, and leaves the clipboard'
    $cTokHash = (Get-FileHash -LiteralPath $cTokFile).Hash
    Check ((Run-C @('-Step', 'token', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΚΛΕΙΔΙ ΑΝΑΓΝΩΣΗΣ CLOUDFLARE')) -eq 0 -and (Get-CReport 'TOKEN').Contains('υπάρχει ήδη') -and (Get-FileHash -LiteralPath $cTokFile).Hash -eq $cTokHash) 'cloudflare export: a saved token that works is kept'
    $cUuid = (@('a1b2c3d4', 'e5f6', 'a7b8', 'c9d0', 'e1f2a3b4c5d6') -join '-')
    Write-Utf8 $cClip 'something else'
    $cJob = Start-Job -ScriptBlock { param($f, $t) Start-Sleep -Seconds 4; [System.IO.File]::WriteAllText($f, $t) } -ArgumentList $cClip, $cUuid
    $cCode = Run-C @('-Step', 'token', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΚΛΕΙΔΙ ΑΝΑΓΝΩΣΗΣ CLOUDFLARE', '-Replace', '-WaitSec', '12')
    $null = Wait-Job $cJob -Timeout 60; Remove-Job $cJob -Force
    Check ($cCode -eq 3 -and (Get-FileHash -LiteralPath $cTokFile).Hash -eq $cTokHash) 'cloudflare export: a UUID on the clipboard (an Awin key has that form) is never taken; the saved token stays'
    # check and export
    Check ((Run-C @('-Step', 'check')) -eq 0 -and (Get-CReport 'CHECK').Contains('domains: 2 (example-gear.com, second-gear.com)') -and -not (Test-Path -LiteralPath (Join-Path $cTarget 'cloudflare'))) 'cloudflare export: check lists the domains and writes nothing'
    Check ((Run-C @('-Step', 'export')) -eq 2) 'cloudflare export: export without -Target stops (exit 2)'
    New-Item -ItemType Directory -Path $cTarget -Force | Out-Null
    Check ((Run-C @('-Step', 'export', '-Target', $cTarget, '-Apply', '-Approve', $cPhrase)) -eq 2 -and -not (Test-Path -LiteralPath (Join-Path $cTarget 'cloudflare'))) 'cloudflare export: a folder that is not a backup (no README-RESTORE.txt) is refused (exit 2)'
    Write-Utf8 (Join-Path $cTarget 'README-RESTORE.txt') 'how to restore'
    $cPhotos = Join-Path (Join-Path $work 'cf-drive') 'Photos'
    Write-Utf8 (Join-Path $cPhotos 'README-RESTORE.txt') 'x'
    Check ((Run-C @('-Step', 'export', '-Target', $cPhotos, '-Apply', '-Approve', $cPhrase)) -eq 2 -and -not (Test-Path -LiteralPath (Join-Path $cPhotos 'cloudflare'))) 'cloudflare export: only a folder named GearWorldBackup* is written (exit 2)'
    Check ((Run-C @('-Step', 'export', '-Target', $cTarget)) -eq 0 -and -not (Test-Path -LiteralPath (Join-Path $cTarget 'cloudflare'))) 'cloudflare export: without -Apply it only shows what it would write'
    Check ((Run-C @('-Step', 'export', '-Target', $cTarget, '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΚΛΕΙΔΙ ΑΝΑΓΝΩΣΗΣ CLOUDFLARE')) -eq 1 -and -not (Test-Path -LiteralPath (Join-Path $cTarget 'cloudflare'))) 'cloudflare export: the wrong phrase writes nothing (exit 1)'
    Check ((Run-C @('-Step', 'export', '-Target', $cTarget, '-Apply', '-Approve', $cPhrase)) -eq 0) 'cloudflare export: export with the backup phrase (exit 0)'
    $cOut = @(Get-ChildItem -LiteralPath (Join-Path $cTarget 'cloudflare') -Directory | Sort-Object Name | Select-Object -Last 1)[0].FullName
    $cZ1 = Join-Path $cOut 'example-gear.com'
    Check (([System.IO.File]::ReadAllText((Join-Path $cZ1 'dns.bind'))) -eq $cBind -and (Test-Path -LiteralPath (Join-Path $cZ1 'dns-1.json')) -and (Test-Path -LiteralPath (Join-Path $cZ1 'dns-2.json'))) 'cloudflare export: the DNS zone file exactly as Cloudflare sent it (UTF-8), and every page of records'
    Check ((Test-Path -LiteralPath (Join-Path $cZ1 'rulesets\http_ratelimit.json')) -and (Test-Path -LiteralPath (Join-Path $cZ1 'rulesets\http_request_firewall_custom.json')) -and -not (Test-Path -LiteralPath (Join-Path $cZ1 'rulesets\http_request_firewall_managed.json')) -and ([System.IO.File]::ReadAllText((Join-Path $cZ1 'rulesets\http_ratelimit.json'))).Contains('Όριο αναζήτησης')) 'cloudflare export: the zone''s own rules per phase (Cloudflare''s managed sets only named)'
    Check ((Test-Path -LiteralPath (Join-Path $cOut 'second-gear.com\settings.json')) -and (Test-Path -LiteralPath (Join-Path $cOut '_account\workers-domains.json')) -and (Test-Path -LiteralPath (Join-Path $cOut 'README-CLOUDFLARE.txt')) -and (Test-Path -LiteralPath (Join-Path $cOut 'summary.txt'))) 'cloudflare export: settings, Worker domains, how to restore and a summary are written'
    $cRep = Get-CReport 'EXPORT'
    Check ($cRep.Contains('example-gear.com: DNS 3, ρυθμίσεις 2, DNSSEC active, κανόνες 3') -and $cRep.Contains('ΠΡΟΣΟΧΗ: DNSSEC') -and $cRep.Contains('ΤΕΛΟΣ ΑΝΤΙΓΡΑΦΟΥ CLOUDFLARE') -and -not $cRep.Contains('zone1') -and -not $cRep.Contains('acc1')) 'cloudflare export: the report has domains and counts, no IDs'
    $cLeak = @(Get-ChildItem -LiteralPath $cTarget -Recurse -File | Where-Object { ([System.IO.File]::ReadAllText($_.FullName)).Contains($cToken) })
    Check ($cLeak.Count -eq 0) 'cloudflare export: the token is in no file on the drive'
    CfFake 'zones_zone2_settings' '#500'
    Check ((Run-C @('-Step', 'export', '-Target', $cTarget, '-Apply', '-Approve', $cPhrase)) -eq 12 -and (Get-CReport 'EXPORT').Contains('ΠΡΟΒΛΗΜΑ: ρυθμίσεις')) 'cloudflare export: a needed part that cannot be read is a problem (exit 12), the rest is written'
    CfFake 'zones_zone2_settings' '{"success":true,"result":[{"id":"ssl","value":"strict"}]}'
    CfFake 'user_tokens_verify' '{"success":true,"result":{"id":"t1","status":"disabled"}}'
    Check ((Run-C @('-Step', 'export', '-Target', $cTarget, '-Apply', '-Approve', $cPhrase)) -eq 3 -and (Get-CReport 'EXPORT').Contains('δεν δουλεύει')) 'cloudflare export: a token that no longer works stops before writing (exit 3)'
    CfFake 'user_tokens_verify' '#000'
    Check ((Run-C @('-Step', 'check')) -eq 4) 'cloudflare export: no answer from Cloudflare (exit 4)'
    CfFake 'user_tokens_verify' '{"success":true,"result":{"id":"t1","status":"active"}}'
}

# 10. gwh-code-export.ps1 (Hub code into the repo) on a fake hub folder: read-only, secrets/IDs/emails masked, exact text blocks
Write-Host 'gwh-code-export.ps1'
$hx = Join-Path $repo 'tools/gwh-code-export.ps1'
$hxRoot = Join-Path $work 'hx-home'
$hub = Join-Path $hxRoot 'gear-world-hub'
$hxOut = Join-Path $work 'hx-out'
$hxDb = [guid]::NewGuid().ToString()
$hxAcc = [guid]::NewGuid().ToString('N')
$hxMail = 'private.person' + '@gmail.com'
New-Item -ItemType Directory -Path (Join-Path $hub 'public') -Force | Out-Null
Write-Utf8 (Join-Path $hub 'worker.js') ("import { helper } from './lib/util.js';`r`nconst API_TOKEN = `"$fakeSecret`";`r`nconst OWNER = '$hxMail';`r`nconst CONTACT = 'contact@gearworldhub.com';`r`nconst MODEL = '@cf/meta/llama-3.1-8b-instruct-fp8';`r`nexport default { fetch(r, env) { return env.ASSETS.fetch(r) } };`r`n")
Write-Utf8 (Join-Path $hub 'lib/util.js') "export function helper() { return 1 }`n"
Write-Utf8 (Join-Path $hub 'wrangler.toml') ("name = `"gear-world-hub`"`nmain = `"worker.js`"`naccount_id = `"$hxAcc`"`n[assets]`ndirectory = `"./public`"`nbinding = `"ASSETS`"`n[[d1_databases]]`nbinding = `"DB`"`ndatabase_name = `"gear-world-registry`"`ndatabase_id = `"$hxDb`"`n")
Write-Utf8 (Join-Path $hub 'package.json') '{ "name": "gear-world-hub", "private": true }'
Write-Utf8 (Join-Path $hub '.dev.vars') 'TURNSTILE_SECRET=HUBSECRETVALUE123'
Write-Utf8 (Join-Path $hub 'registry-export.sql') "INSERT INTO subscribers VALUES ('ROWDATA-MARKER');`n"
Write-Utf8 (Join-Path $hub 'fix-hub-v3.ps1') "# PATCHSCRIPT-MARKER`n"
Write-Utf8 (Join-Path $hub 'backups/vgw-hub-link-1/index.html') 'BACKUPDIR-MARKER'
Write-Utf8 (Join-Path $hub 'node_modules/x/index.js') 'PACKAGE-MARKER'
# index.html with a BOM and CRLF line ends, app.js without a final line end
[System.IO.File]::WriteAllText((Join-Path $hub 'public/index.html'), "<!doctype html>`r`n<title>Hub</title>`r`n<p>Ελληνικά ✓</p>`r`n", (New-Object System.Text.UTF8Encoding($true)))
Write-Utf8 (Join-Path $hub 'public/app.js') "console.log('app');"
Write-Utf8 (Join-Path $hub 'public/privacy/index.html') "<h1>Privacy</h1>`n"
Write-Utf8 (Join-Path $hub 'public/_headers') "/*`n  X-Content-Type-Options: nosniff`n"
Write-Utf8 (Join-Path $hub 'public/index-before-rebrand.html') 'OLDPAGE-MARKER'
Write-Utf8 (Join-Path $hub 'public/big.js') ('/*' + ('z' * 3000) + '*/')
[System.IO.File]::WriteAllBytes((Join-Path $hub 'public/hub-tgw.jpg'), [byte[]](0xFF, 0xD8, 0xFF, 0x00, 0x10, 0x4A))
[System.IO.File]::WriteAllBytes((Join-Path $hub 'public/latin1.txt'), [byte[]](0x63, 0x61, 0x66, 0xE9))
$hxBefore = Get-TreeHash $hub
& $exe -NoProfile -ExecutionPolicy Bypass -File $hx -Root $hxRoot -OutDir $hxOut -MaxTextKB 2 -SkipD1 -NoClipboard
Check ($LASTEXITCODE -eq 0) 'hub export: exit code 0'
$hxRep = @(Get-ChildItem -LiteralPath $hxOut -Filter 'GWH_CODE_EXPORT_*.txt' -ErrorAction SilentlyContinue)
Check ($hxRep.Count -eq 1) 'hub export: one report written'
if ($hxRep.Count -ge 1) {
    $hr = [System.IO.File]::ReadAllText($hxRep[0].FullName)
    $want = @('worker.js', 'lib/util.js', 'wrangler.toml', 'package.json', 'public/index.html', 'public/app.js', 'public/privacy/index.html', 'public/_headers')
    $missing = @($want | Where-Object { -not $hr.Contains('<<<GW-FILE-BEGIN path=' + $_ + ' ') })
    Check ($missing.Count -eq 0) ('hub export: Worker code, imports, config and public text files included ' + ($missing -join ','))
    Check (-not $hr.Contains($fakeSecret)) 'hub export: hard-coded secret masked'
    Check (-not $hr.Contains($hxDb) -and -not $hr.Contains($hxAcc)) 'hub export: database_id and account_id masked'
    Check (-not $hr.Contains('HUBSECRETVALUE123') -and $hr.Contains('.dev.vars: present')) 'hub export: .dev.vars never read, presence reported'
    Check (-not $hr.Contains($hxMail) -and $hr.Contains('contact@gearworldhub.com')) 'hub export: personal email masked, Gear World email kept'
    Check ($hr.Contains("'@cf/meta/llama-3.1-8b-instruct-fp8'")) 'hub export: Workers AI model name is not taken for an email'
    Check ($hr.Contains('secrets masked: 1 line(s)') -and $hr.Contains('personal email addresses masked: 1 line(s)') -and $hr.Contains('IDs masked: 2 line(s)')) 'hub export: masking reported'
    $markers = @('ROWDATA-MARKER', 'PATCHSCRIPT-MARKER', 'BACKUPDIR-MARKER', 'PACKAGE-MARKER', 'OLDPAGE-MARKER', ('z' * 3000))
    $leaked = @($markers | Where-Object { $hr.Contains($_) })
    Check ($leaked.Count -eq 0) ('hub export: data files, patch scripts, backups, packages, old pages and big files not read ' + $leaked.Count)
    Check ($hr.Contains('registry-export.sql') -and $hr.Contains('fix-hub-v3.ps1')) 'hub export: other files listed by name'
    $jpgSha = (Get-FileHash -LiteralPath (Join-Path $hub 'public/hub-tgw.jpg') -Algorithm SHA256).Hash.ToLowerInvariant()
    Check ($hr.Contains('BINARY | public/hub-tgw.jpg | 6 | ' + $jpgSha + ' | - |')) 'hub export: image listed with size and sha256'
    Check ($hr.Contains('BACKUP | public/index-before-rebrand.html |')) 'hub export: backup-like public page listed (L04)'
    Check ($hr.Contains('BIG | public/big.js |')) 'hub export: big file listed, text not included'
    Check ($hr.Contains('NOTUTF8 | public/latin1.txt |')) 'hub export: non UTF-8 file listed, text not included'
    $idx = [regex]::Match($hr, '(?m)^ASSET \| public/index\.html \| [0-9]+ \| [0-9a-f]{64} \| [0-9a-f]{64} \| [0-9: -]+ \| eol=crlf bom=yes')
    Check $idx.Success 'hub export: line ends and BOM of the file recorded'
    # Every text block must give back exactly its sha256 (this is what Claude checks after the paste)
    $norm = $hr.Replace("`r`n", "`n")
    $blocks = [regex]::Matches($norm, '(?s)<<<GW-FILE-BEGIN path=(\S+) sha256=([0-9a-f]{64}) >>>\n(.*?)\n<<<GW-FILE-END path=\1 >>>')
    $hxSha = [System.Security.Cryptography.SHA256]::Create()
    $badBlocks = @()
    $byPath = @{}
    foreach ($b in $blocks) {
        $calc = ([BitConverter]::ToString($hxSha.ComputeHash((New-Object System.Text.UTF8Encoding($false)).GetBytes($b.Groups[3].Value)))).Replace('-', '').ToLowerInvariant()
        if ($calc -ne $b.Groups[2].Value) { $badBlocks += $b.Groups[1].Value }
        $byPath[$b.Groups[1].Value] = $b.Groups[3].Value
    }
    $hxSha.Dispose()
    Check ($blocks.Count -eq 8 -and $badBlocks.Count -eq 0) ('hub export: every text block matches its sha256 ' + $blocks.Count + ' ' + ($badBlocks -join ','))
    Check ($byPath['public/index.html'] -eq "<!doctype html>`n<title>Hub</title>`n<p>Ελληνικά ✓</p>`n") 'hub export: text block exact (BOM removed, LF, Greek kept)'
    Check ($byPath['public/app.js'] -eq "console.log('app');") 'hub export: text without a final line end kept exact'
} else { Check $false 'hub export report written' }
Check ((Get-TreeHash $hub) -eq $hxBefore) 'hub export: hub folder unchanged (read-only)'
New-Item -ItemType Directory -Path (Join-Path $work 'hx-empty') -Force | Out-Null
& $exe -NoProfile -ExecutionPolicy Bypass -File $hx -Root (Join-Path $work 'hx-empty') -OutDir $hxOut -SkipD1 -NoClipboard
Check ($LASTEXITCODE -eq 2) 'hub export: no hub folder gives exit code 2'
& $exe -NoProfile -ExecutionPolicy Bypass -File $hx -HubDir $site -OutDir $hxOut -SkipD1 -NoClipboard
Check ($LASTEXITCODE -eq 3) 'hub export: a folder of another Worker gives exit code 3'

# 11. gwh-photo.ps1 (Hub photo search: check and preview) with a fake wrangler (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'gwh-photo.ps1 (fake wrangler)'
    $pTool = Join-Path (Join-Path $repo 'tools') 'gwh-photo.ps1'
    $pState = Join-Path $work 'gwhp-state'
    $pWork = Join-Path $work 'gwhp-work'
    $pOut = Join-Path $work 'gwhp-out'
    $pBin = Join-Path $work 'gwhp-bin'
    $pHub = Join-Path $work 'gwhp-hub'
    New-Item -ItemType Directory -Path $pState, $pBin -Force | Out-Null
    $pDb = [guid]::NewGuid().ToString()
    $pBm = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    $pVer = [guid]::NewGuid().ToString()
    # A fake hub folder on the "PC" and its own baseline list (same format as sites/gwh/live-baseline.txt).
    Write-Utf8 (Join-Path $pHub 'wrangler.toml') ("name = `"gear-world-hub`"`nmain = `"worker.js`"`n[[d1_databases]]`ndatabase_name = `"gear-world-registry`"`ndatabase_id = `"$pDb`"`n")
    Write-Utf8 (Join-Path $pHub 'worker.js') 'export default { fetch() { return new Response("hub") } };'
    Write-Utf8 (Join-Path $pHub 'public/index.html') '<!doctype html><title>Hub</title>'
    Write-Utf8 (Join-Path $pHub 'public/index-before-kgw-live.html') '<!doctype html><title>old</title>'
    Write-Utf8 (Join-Path $pHub '.dev.vars') 'SECRET=never-in-the-zip'
    $pBase = Join-Path $work 'gwhp-baseline.txt'
    $bl = @('# test baseline', '# version: test hub v0', '# path | bytes | sha256 | kind')
    foreach ($rel in @('worker.js', 'public/index.html', 'public/index-before-kgw-live.html')) {
        $f = Join-Path $pHub $rel
        $kind = 'file'
        if ($rel -match 'before') { $kind = 'old-copy' }
        $bl += ('{0} | {1} | {2} | {3}' -f $rel, (Get-Item -LiteralPath $f).Length, (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash.ToLowerInvariant(), $kind)
    }
    Write-Utf8 $pBase (($bl -join "`n") + "`n")
    $pNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /C:"d1 list" >nul && goto d1list',
        'echo %* | findstr /C:"time-travel info" >nul && goto tt',
        'echo %* | findstr /C:"--file" >nul && goto file',
        'echo %* | findstr /C:"--command" >nul && goto query',
        'echo %* | findstr /C:"secret bulk" >nul && goto secret',
        'echo %* | findstr /C:"secret list" >nul && goto secretlist',
        'echo %* | findstr /C:"deployments list" >nul && goto deployments',
        'echo %* | findstr /C:" deploy" >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        'exit /b 0',
        ':d1list',
        ('echo [{"uuid":"' + $pDb + '","name":"gear-world-registry"},{"uuid":"x","name":"other-site"}]'),
        'exit /b 0',
        ':tt',
        ('echo Current bookmark: ' + $pBm),
        'exit /b 0',
        ':file',
        'echo done> "%GW_FAKE_STATE%\tables.flag"',
        'echo [{"results":[],"success":true}]',
        'exit /b 0',
        ':query',
        'if exist "%GW_FAKE_STATE%\tables.flag" goto qyes',
        'echo [{"results":[],"success":true}]',
        'exit /b 0',
        ':qyes',
        'echo [{"results":[{"name":"photo_search_usage"},{"name":"photo_search_daily"}],"success":true}]',
        'exit /b 0',
        ':secret',
        'copy /y %5 "%GW_FAKE_STATE%\secret-copy.json" >nul',
        'echo Finished processing secrets file',
        'exit /b 0',
        ':secretlist',
        'if exist "%GW_FAKE_STATE%\livesalt.flag" echo Secret Name: PHOTO_LIMIT_SALT',
        'exit /b 0',
        ':deployments',
        'if exist "%GW_FAKE_STATE%\split.flag" goto split',
        ('echo Version(s):  (100%%) ' + $pVer),
        'exit /b 0',
        ':split',
        ('echo Version(s):  (50%%) ' + [guid]::NewGuid().ToString()),
        ('echo               (50%%) ' + [guid]::NewGuid().ToString()),
        'exit /b 0',
        ':deploy',
        'if exist "%GW_FAKE_STATE%\failother.flag" goto deployfail',
        'if not exist "%GW_FAKE_STATE%\fail10007.flag" goto deployok',
        'del "%GW_FAKE_STATE%\fail10007.flag"',
        'echo Uploaded gear-world-hub-preview',
        'echo X [ERROR] A request to the Cloudflare API failed. This Worker does not exist on your account. [code: 10007]',
        'exit /b 1',
        ':deployfail',
        'echo X [ERROR] A request to the Cloudflare API failed. Something else. [code: 10021]',
        'exit /b 1',
        ':deployok',
        'echo Uploaded gear-world-hub-preview',
        'echo   https://gear-world-hub-preview.example-test.workers.dev',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $pBin 'npx.cmd'), $pNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $pBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $pState
    $pCalls = Join-Path $pState 'calls.log'
    function Run-P([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $pTool, '-HubDir', $pHub, '-WorkDir', $pWork, '-OutDir', $pOut, '-BaselineFile', $pBase, '-SkipInstall', '-NoClipboard', '-NoHttpCheck') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function PCalls { if (Test-Path -LiteralPath $pCalls) { return [System.IO.File]::ReadAllText($pCalls) } else { return '' } }
    function PCount([string]$pattern) { return ([regex]::Matches((PCalls), $pattern)).Count }
    function PLast { return [System.IO.File]::ReadAllText((@(Get-ChildItem -LiteralPath $pOut -Filter 'GWH_PHOTO_*.txt' | Sort-Object LastWriteTime, Name | Select-Object -Last 1)[0]).FullName) }
    $pHubBefore = Get-TreeHash $pHub
    try {
        Check ((Run-P @('-Step', 'check')) -eq 0) 'hub photo check: exit 0'
        $r = PLast
        Check ($r.Contains('ίδιος με αυτόν που έτρεχε live (test hub v0') -and $r.Contains('δεν υπάρχουν ακόμα')) 'hub photo check: hub folder same as the baseline (its version named), tables not there yet'
        Check ((PCount 'deploy --config') -eq 0 -and (PCount '--file') -eq 0 -and (PCount 'secret') -eq 0 -and (PCount 'time-travel') -eq 0) 'hub photo check: only reads'
        Check (-not $r.Contains($pDb)) 'hub photo check: database id not in the report'
        Check ((Run-P @('-Step', 'preview')) -eq 0 -and (PCount 'deploy --config') -eq 0 -and (PCount '--file') -eq 0) 'hub photo preview without -Apply: nothing changes'
        Check ((Run-P @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB PHOTO LIVE')) -eq 1 -and (PCount '--file') -eq 0 -and (PCount 'deploy --config') -eq 0) 'hub photo preview with the wrong phrase: nothing changes'
        Check ((Run-P @('-Step', 'preview', '-Apply', '-Approve', 'egkrino hub photo d1')) -eq 1 -and (PCount '--file') -eq 1 -and (PCount 'deploy --config') -eq 0) 'hub photo preview with only the D1 phrase: tables added, no deploy'
        $c = PCalls
        Check ($c.IndexOf('time-travel info gear-world-registry') -ge 0 -and $c.IndexOf('time-travel info') -lt $c.IndexOf('--file')) 'hub photo D1: restore point taken before the change'
        Check ($c -match 'd1 execute gear-world-registry --remote --file "[^"]*0001_photo_search_limits\.sql"') 'hub photo D1: runs the migration file of the repo'
        $notes = @(Get-ChildItem -LiteralPath (Join-Path $pWork 'backups') -Filter 'hub-photo-d1-*.txt' -ErrorAction SilentlyContinue)
        Check ($notes.Count -eq 1 -and ([System.IO.File]::ReadAllText($notes[0].FullName)).Contains('--bookmark=' + $pBm)) 'hub photo D1: rollback note with the restore point'
        Check ((Run-P @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB PHOTO PREVIEW')) -eq 0 -and (PCount '--file') -eq 1 -and (PCount 'deploy --config') -eq 1) 'hub photo preview with approval: tables already there, deploys once'
        $c = PCalls
        Check ($c -match 'deploy --config "[^"]*wrangler\.preview\.toml"' -and $c -match 'secret bulk "[^"]+" --name gear-world-hub-preview') 'hub photo preview: deploys the preview config and sets its secret'
        $cfgs = @(Get-ChildItem -LiteralPath (Join-Path $pWork 'deploy') -Recurse -Filter 'wrangler.preview.toml' -ErrorAction SilentlyContinue)
        $pc = $(if ($cfgs.Count) { [System.IO.File]::ReadAllText($cfgs[0].FullName) } else { '' })
        Check ($pc -match '(?m)^name = "gear-world-hub-preview"' -and $pc -notmatch '(?m)^name = "gear-world-hub"\r?$' -and $pc.Contains('workers_dev = true') -and $pc.Contains('GWH_PREVIEW = "1"') -and $pc.Contains($pDb) -and $pc.Contains('binding = "AI"')) 'hub photo preview: separate test Worker, workers.dev, same D1 and AI, preview rules on'
        $sc = Join-Path $pState 'secret-copy.json'
        $sj = $(if (Test-Path -LiteralPath $sc) { [System.IO.File]::ReadAllText($sc) } else { '' })
        Check ($sj -match '^\{"PHOTO_LIMIT_SALT":"[A-Za-z0-9_\-]{40,}"\}$') 'hub photo preview: a long random secret'
        Check (@(Get-ChildItem -LiteralPath ([System.IO.Path]::GetTempPath()) -Filter 'gw-hubphoto-secret-*.json' -ErrorAction SilentlyContinue).Count -eq 0) 'hub photo preview: the secret file is deleted at once'
        $r = PLast
        Check ($r.Contains('https://gear-world-hub-preview.example-test.workers.dev') -and -not $r.Contains($pDb)) 'hub photo preview: report has the test address, not the database id'
        Remove-Item -LiteralPath (Join-Path $pState 'tables.flag') -Force
        Check ((Run-P @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB PHOTO D1;ΕΓΚΡΙΝΩ HUB PHOTO PREVIEW')) -eq 0 -and (PCount '--file') -eq 2 -and (PCount 'deploy --config') -eq 2) 'hub photo preview: both phrases in one paste, D1 then deploy'
        Write-Utf8 (Join-Path $pHub 'public/index.html') '<!doctype html><title>Hub changed</title>'
        Check ((Run-P @('-Step', 'check')) -eq 0 -and (PLast).Contains('ΑΛΛΑΞΕ') -and (PLast).Contains('public/index.html')) 'hub photo check: a changed hub file on the PC is reported'
        Write-Utf8 (Join-Path $pHub 'public/index.html') '<!doctype html><title>Hub</title>'
        Check ((Get-TreeHash $pHub) -eq $pHubBefore) 'hub photo: the hub folder on the PC is never changed'
        # live: backup, secret, new files, old copies moved, deploy from the hub folder
        $pHubLive = Get-TreeHash $pHub
        Check ((Run-P @('-Step', 'live')) -eq 0 -and (PCount 'deploy --config') -eq 2 -and (Get-TreeHash $pHub) -eq $pHubLive) 'hub photo live without -Apply: nothing changes'
        Check ((Run-P @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB PHOTO PREVIEW')) -eq 1 -and (PCount 'deploy --config') -eq 2 -and (PCount '(?m)secret bulk "[^"]+" --name gear-world-hub\s*$') -eq 0 -and (Get-TreeHash $pHub) -eq $pHubLive) 'hub photo live with the wrong phrase: nothing changes'
        Write-Utf8 (Join-Path $pState 'split.flag') 'split'
        Check ((Run-P @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB PHOTO LIVE')) -eq 11 -and (PCount 'deploy --config') -eq 2 -and (PCount '(?m)secret bulk "[^"]+" --name gear-world-hub\s*$') -eq 0 -and (Get-TreeHash $pHub) -eq $pHubLive) 'hub photo live: no single live version to go back to: stops before any change'
        Remove-Item -LiteralPath (Join-Path $pState 'split.flag') -Force
        Check ((Run-P @('-Step', 'live', '-Apply', '-Approve', 'egkrino hub photo live')) -eq 0 -and (PCount 'deploy --config') -eq 3) 'hub photo live with approval: deploys once'
        $c = PCalls
        $liveCfg = [regex]::Escape((Join-Path $pHub 'wrangler.toml'))
        Check ($c -match ('deploy --config "' + $liveCfg + '"')) 'hub photo live: deploys the hub folder with its own wrangler.toml'
        $secretAt = [regex]::Match($c, '(?m)secret bulk "[^"]+" --name gear-world-hub\s*$').Index
        Check ($secretAt -gt 0 -and $secretAt -lt $c.LastIndexOf('deploy --config')) 'hub photo live: the secret is set before the new code goes live'
        Check ($c.LastIndexOf('deployments list --name gear-world-hub') -lt $c.LastIndexOf('deploy --config')) 'hub photo live: live version read before deploying'
        $zips = @(Get-ChildItem -LiteralPath (Join-Path $pWork 'backups') -Filter 'gwh-before-photo-live-*.zip' -ErrorAction SilentlyContinue)
        Check ($zips.Count -eq 1) 'hub photo live: hub folder zipped first'
        if ($zips.Count -eq 1) {
            Add-Type -AssemblyName System.IO.Compression.FileSystem
            $z = [System.IO.Compression.ZipFile]::OpenRead($zips[0].FullName)
            $names = @($z.Entries | ForEach-Object { $_.FullName -replace '\\', '/' })
            $z.Dispose()
            Check (($names -contains 'worker.js') -and ($names -contains 'wrangler.toml') -and ($names -contains 'public/index.html') -and ($names -contains 'public/index-before-kgw-live.html') -and -not ($names -contains '.dev.vars')) 'hub photo live: backup has the code, the config and every public file, never .dev.vars'
        }
        $lnotes = @(Get-ChildItem -LiteralPath (Join-Path $pWork 'backups') -Filter 'gwh-before-photo-live-*.txt' -ErrorAction SilentlyContinue)
        Check ($lnotes.Count -eq 1 -and ([System.IO.File]::ReadAllText($lnotes[0].FullName)).Contains('rollback ' + $pVer + ' --name gear-world-hub')) 'hub photo live: rollback note with the old live version'
        $gwhRepoDir = Join-Path (Join-Path $repo 'sites') 'gwh'
        Check ((Get-FileHash -LiteralPath (Join-Path $pHub 'worker.js')).Hash -eq (Get-FileHash -LiteralPath (Join-Path $gwhRepoDir 'worker.js')).Hash -and (Test-Path -LiteralPath (Join-Path $pHub 'photo-search.js')) -and (Test-Path -LiteralPath (Join-Path $pHub 'public/gear-world-camera.js'))) 'hub photo live: the hub folder has the new files'
        $movedOld = @(Get-ChildItem -LiteralPath (Join-Path $pWork 'backups') -Recurse -Filter 'index-before-kgw-live.html' -ErrorAction SilentlyContinue | Where-Object { $_.FullName -match 'gwh-old-copies-' })
        Check (-not (Test-Path -LiteralPath (Join-Path $pHub 'public/index-before-kgw-live.html')) -and $movedOld.Count -eq 1) 'hub photo live: the old copy left public/ and was moved, not deleted'
        Check ((Test-Path -LiteralPath (Join-Path $pHub '.dev.vars'))) 'hub photo live: .dev.vars on the PC is left alone'
        Write-Utf8 (Join-Path $pState 'livesalt.flag') 'the live Worker has the secret now'
        Check ((Run-P @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB PHOTO LIVE')) -eq 0 -and (PCount 'deploy --config') -eq 4) 'hub photo live: a second run (folder already new) can deploy again'
        Check ((PCount '(?m)secret bulk "[^"]+" --name gear-world-hub\s*$') -eq 1 -and (PLast).Contains('υπάρχει ήδη, έμεινε ίδιο')) 'hub photo live: an existing secret of the live Worker is kept'
        Write-Utf8 (Join-Path $pHub 'public/index.html') '<!doctype html><title>someone else changed this</title>'
        Check ((Run-P @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB PHOTO LIVE')) -eq 7 -and (PCount 'deploy --config') -eq 4) 'hub photo live: refused when the hub folder was changed by someone else'
        # L72: "This Worker does not exist [code: 10007]" right after an upload: one more deploy; any other error: none
        Write-Utf8 (Join-Path $pState 'fail10007.flag') 'once'
        Check ((Run-P @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB PHOTO PREVIEW')) -eq 0 -and (PCount 'deploy --config') -eq 6 -and -not (Test-Path -LiteralPath (Join-Path $pState 'fail10007.flag'))) 'hub photo: a deploy answered with code 10007 is repeated once (L72)'
        Write-Utf8 (Join-Path $pState 'failother.flag') 'always'
        Check ((Run-P @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB PHOTO PREVIEW')) -eq 9 -and (PCount 'deploy --config') -eq 7) 'hub photo: any other deploy error stops at once, no repeat'
        Remove-Item -LiteralPath (Join-Path $pState 'failother.flag') -Force
        & $exe -NoProfile -ExecutionPolicy Bypass -File $pTool -Step check -HubDir (Join-Path $work 'no-hub-here') -WorkDir $pWork -OutDir $pOut -BaselineFile $pBase -SkipInstall -NoClipboard -NoHttpCheck | Out-Null
        Check ($LASTEXITCODE -eq 2) 'hub photo: no hub folder gives exit code 2'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 11b. gwh-search-labels.ps1 (Hub search labels: check and live) with a fake wrangler (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'gwh-search-labels.ps1 (fake wrangler)'
    $lTool = Join-Path (Join-Path $repo 'tools') 'gwh-search-labels.ps1'
    $lState = Join-Path $work 'gwhl-state'
    $lWork = Join-Path $work 'gwhl-work'
    $lOut = Join-Path $work 'gwhl-out'
    $lBin = Join-Path $work 'gwhl-bin'
    $lHub = Join-Path $work 'gwhl-hub'
    New-Item -ItemType Directory -Path $lState, $lBin, $lHub -Force | Out-Null
    $lDb = [guid]::NewGuid().ToString()
    $lVer = [guid]::NewGuid().ToString()
    $lRepo = Join-Path (Join-Path $repo 'sites') 'gwh'
    $lRepoPub = Join-Path $lRepo 'public'
    # The fake hub on the "PC" runs the version before the change: the files of the repo, except the 3 files of the
    # change, which get one more line (so they differ). The baseline lists the fake hub exactly as it is.
    Write-Utf8 (Join-Path $lHub 'wrangler.toml') ("name = `"gear-world-hub`"`nmain = `"worker.js`"`n[[d1_databases]]`ndatabase_name = `"gear-world-registry`"`ndatabase_id = `"$lDb`"`n")
    foreach ($n in @('worker.js', 'photo-search.js')) { Copy-Item -LiteralPath (Join-Path $lRepo $n) -Destination (Join-Path $lHub $n) -Force }
    Copy-Item -LiteralPath $lRepoPub -Destination $lHub -Recurse -Force
    $lPub = Join-Path $lHub 'public'
    foreach ($n in @('app.js', 'translations.js', 'index.html')) { [System.IO.File]::AppendAllText((Join-Path $lPub $n), "`n/* before the search labels */`n") }
    Write-Utf8 (Join-Path $lHub '.dev.vars') 'SECRET=never-in-the-zip'
    $lBase = Join-Path $work 'gwhl-baseline.txt'
    $bl = @('# test baseline', '# version: test hub v1', '# path | bytes | sha256 | kind')
    $lRels = @('worker.js', 'photo-search.js') + @(Get-ChildItem -LiteralPath $lPub -Recurse -File | Sort-Object FullName | ForEach-Object { 'public/' + $_.FullName.Substring($lPub.Length).TrimStart('\', '/').Replace('\', '/') })
    foreach ($rel in $lRels) {
        $f = Join-Path $lHub ($rel.Replace('/', '\'))
        $bl += ('{0} | {1} | {2} | file' -f $rel, (Get-Item -LiteralPath $f).Length, (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash.ToLowerInvariant())
    }
    Write-Utf8 $lBase (($bl -join "`n") + "`n")
    $lNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /C:"deployments list" >nul && goto deployments',
        'echo %* | findstr /C:" deploy" >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        'exit /b 0',
        ':deployments',
        'if exist "%GW_FAKE_STATE%\split.flag" goto split',
        ('echo Version(s):  (100%%) ' + $lVer),
        'exit /b 0',
        ':split',
        ('echo Version(s):  (50%%) ' + [guid]::NewGuid().ToString()),
        ('echo               (50%%) ' + [guid]::NewGuid().ToString()),
        'exit /b 0',
        ':deploy',
        'if exist "%GW_FAKE_STATE%\failother.flag" goto deployfail',
        'echo Uploaded gear-world-hub',
        'exit /b 0',
        ':deployfail',
        'echo X [ERROR] A request to the Cloudflare API failed. Something else. [code: 10021]',
        'exit /b 1'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $lBin 'npx.cmd'), $lNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $lBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $lState
    $lCalls = Join-Path $lState 'calls.log'
    function Run-L([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $lTool, '-HubDir', $lHub, '-WorkDir', $lWork, '-OutDir', $lOut, '-BaselineFile', $lBase, '-SkipInstall', '-NoClipboard', '-NoHttpCheck') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function LCalls { if (Test-Path -LiteralPath $lCalls) { return [System.IO.File]::ReadAllText($lCalls) } else { return '' } }
    function LCount([string]$pattern) { return ([regex]::Matches((LCalls), $pattern)).Count }
    function LLast { return [System.IO.File]::ReadAllText((@(Get-ChildItem -LiteralPath $lOut -Filter 'GWH_LABELS_*.txt' | Sort-Object LastWriteTime, Name | Select-Object -Last 1)[0]).FullName) }
    function LSha([string]$path) { return (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash }
    $lHubBefore = Get-TreeHash $lHub
    $lOldApp = LSha (Join-Path $lPub 'app.js')
    try {
        Check ((Run-L @('-Step', 'check')) -eq 0) 'hub labels check: exit 0'
        $r = LLast
        Check ($r.Contains('ίδιος με την έκδοση που τρέχει live (test hub v1') -and $r.Contains('Αποτέλεσμα: ΕΝΤΑΞΕΙ')) 'hub labels check: the hub folder is the live version (named), ready for live'
        Check ($r.Contains('Στον φάκελο του Hub μπαίνουν 3 αρχεία') -and $r.Contains('public/app.js:') -and $r.Contains('public/translations.js:') -and $r.Contains('public/index.html:') -and -not $r.Contains('public/styles.css:')) 'hub labels check: the plan is exactly app.js, translations.js and index.html'
        Check ((LCount 'deploy --config') -eq 0 -and (Get-TreeHash $lHub) -eq $lHubBefore) 'hub labels check: only reads'
        Check (-not $r.Contains($lDb) -and -not $r.Contains($lVer)) 'hub labels check: no database id or version id in the report'
        Check ((Run-L @('-Step', 'live')) -eq 0 -and (LCount 'deploy --config') -eq 0 -and (Get-TreeHash $lHub) -eq $lHubBefore) 'hub labels live without -Apply: nothing changes'
        Check ((Run-L @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB PHOTO LIVE')) -eq 1 -and (LCount 'deploy --config') -eq 0 -and (Get-TreeHash $lHub) -eq $lHubBefore) 'hub labels live with the wrong phrase: nothing changes'
        Write-Utf8 (Join-Path $lState 'split.flag') 'split'
        Check ((Run-L @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB LABELS LIVE')) -eq 11 -and (LCount 'deploy --config') -eq 0 -and (Get-TreeHash $lHub) -eq $lHubBefore) 'hub labels live: no single live version to go back to: stops before any change'
        Remove-Item -LiteralPath (Join-Path $lState 'split.flag') -Force
        Write-Utf8 (Join-Path $lState 'failother.flag') 'always'
        Check ((Run-L @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB LABELS LIVE')) -eq 9 -and (LCount 'deploy --config') -eq 1) 'hub labels live: a failed deploy stops at once (exit 9), no repeat'
        Check ((Get-TreeHash $lHub) -eq $lHubBefore) 'hub labels live: after a failed deploy the hub folder is back as it was (= the live site)'
        Remove-Item -LiteralPath (Join-Path $lState 'failother.flag') -Force
        Check ((Run-L @('-Step', 'live', '-Apply', '-Approve', 'egkrino hub labels live')) -eq 0 -and (LCount 'deploy --config') -eq 2) 'hub labels live with approval: deploys once'
        $c = LCalls
        Check ($c -match ('deploy --config "' + [regex]::Escape((Join-Path $lHub 'wrangler.toml')) + '"')) 'hub labels live: deploys the hub folder with its own wrangler.toml'
        Check ($c.LastIndexOf('deployments list --name gear-world-hub') -lt $c.LastIndexOf('deploy --config')) 'hub labels live: live version read before deploying'
        foreach ($n in @('app.js', 'translations.js', 'index.html')) {
            Check ((LSha (Join-Path $lPub $n)) -eq (LSha (Join-Path $lRepoPub $n))) ('hub labels live: ' + $n + ' in the hub folder is the new one')
        }
        Check ((LSha (Join-Path $lPub 'styles.css')) -eq (LSha (Join-Path $lRepoPub 'styles.css')) -and (LSha (Join-Path $lHub 'worker.js')) -eq (LSha (Join-Path $lRepo 'worker.js')) -and (Test-Path -LiteralPath (Join-Path $lHub '.dev.vars'))) 'hub labels live: the other files and .dev.vars are left alone'
        $zips = @(Get-ChildItem -LiteralPath (Join-Path $lWork 'backups') -Filter 'gwh-before-labels-live-*.zip' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime)
        Check ($zips.Count -ge 1) 'hub labels live: the hub folder was zipped first'
        if ($zips.Count -ge 1) {
            Add-Type -AssemblyName System.IO.Compression.FileSystem
            $z = [System.IO.Compression.ZipFile]::OpenRead($zips[-1].FullName)
            $names = @($z.Entries | ForEach-Object { $_.FullName -replace '\\', '/' })
            $z.Dispose()
            Check (($names -contains 'worker.js') -and ($names -contains 'wrangler.toml') -and ($names -contains 'photo-search.js') -and ($names -contains 'public/app.js') -and ($names -contains 'public/hub-sgw.jpg') -and -not ($names -contains '.dev.vars')) 'hub labels live: the zip has the code, the config and every public file, never .dev.vars'
        }
        $lNotes = @(Get-ChildItem -LiteralPath (Join-Path $lWork 'backups') -Filter 'gwh-before-labels-live-*.txt' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime)
        Check ($lNotes.Count -ge 1 -and ([System.IO.File]::ReadAllText($lNotes[-1].FullName)).Contains('rollback ' + $lVer + ' --name gear-world-hub')) 'hub labels live: rollback note with the old live version'
        $kept = @(Get-ChildItem -LiteralPath (Join-Path $lWork 'backups') -Recurse -Filter 'app.js' -ErrorAction SilentlyContinue | Where-Object { $_.FullName -match 'gwh-before-labels-files-' })
        Check ($kept.Count -ge 1 -and (LSha $kept[0].FullName) -eq $lOldApp) 'hub labels live: the old app.js is kept as a plain copy'
        $r = LLast
        Check ($r.Contains('public/app.js | ') -and $r.Contains('ΕΤΟΙΜΟ') -and -not $r.Contains($lVer)) 'hub labels live: the report has the new baseline lines, not the version id'
        Check ((Run-L @('-Step', 'check')) -eq 0 -and (LLast).Contains('έχει ήδη αυτή την έκδοση')) 'hub labels check after live: the hub folder has this version'
        Write-Utf8 (Join-Path $lPub 'styles.css') 'body{}'
        Check ((Run-L @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB LABELS LIVE')) -eq 7 -and (LCount 'deploy --config') -eq 2) 'hub labels live: refused when someone else changed the hub folder'
        Check ((LLast).Contains('public/styles.css')) 'hub labels: the changed file is named in the report'
        & $exe -NoProfile -ExecutionPolicy Bypass -File $lTool -Step check -HubDir (Join-Path $work 'no-hub-here') -WorkDir $lWork -OutDir $lOut -BaselineFile $lBase -SkipInstall -NoClipboard -NoHttpCheck | Out-Null
        Check ($LASTEXITCODE -eq 2) 'hub labels: no hub folder gives exit code 2'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 11c. gwh-hub-v2.ps1 (the new Hub page "Συνδυασμός": check, preview, live) with a fake wrangler (Windows only)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'gwh-hub-v2.ps1 (fake wrangler)'
    $vTool = Join-Path (Join-Path $repo 'tools') 'gwh-hub-v2.ps1'
    $vState = Join-Path $work 'gwhv-state'
    $vWork = Join-Path $work 'gwhv-work'
    $vOut = Join-Path $work 'gwhv-out'
    $vBin = Join-Path $work 'gwhv-bin'
    $vHub = Join-Path $work 'gwhv-hub'
    New-Item -ItemType Directory -Path $vState, $vBin, $vHub -Force | Out-Null
    $vDb = [guid]::NewGuid().ToString()
    $vVer = [guid]::NewGuid().ToString()
    $vRepo = Join-Path (Join-Path $repo 'sites') 'gwh'
    $vRepoPub = Join-Path $vRepo 'public'
    # The fake hub on the "PC" runs the version before the change: the files of the repo, except worker.js and
    # index.html (one more line, so they differ) and the 3 new files (not there yet). The baseline lists it exactly.
    $vCfg = "name = `"gear-world-hub`"`nmain = `"worker.js`"`n[[d1_databases]]`ndatabase_name = `"gear-world-registry`"`ndatabase_id = `"$vDb`"`n`n[[services]]`nbinding = `"POSTERS`"`nservice = `"gear-world-posters`"`n"
    Write-Utf8 (Join-Path $vHub 'wrangler.toml') $vCfg
    # remind.js (L182) is on the "PC" already here, so the plan of this check stays the same 6 files.
    foreach ($n in @('worker.js', 'photo-search.js', 'poster-scan.js', 'mailerlite.js', 'members.js', 'remind.js', 'gr-pages.js', 'photos-blocked.js', 'gr-texts.js', 'gr-lists.js', 'blog.js', 'day-pick.js', 'push.js')) { Copy-Item -LiteralPath (Join-Path $vRepo $n) -Destination (Join-Path $vHub $n) -Force }
    Copy-Item -LiteralPath $vRepoPub -Destination $vHub -Recurse -Force
    $vPub = Join-Path $vHub 'public'
    foreach ($n in @('hub-v2.css', 'hub-v2.js', 'hub-deals.json')) { Remove-Item -LiteralPath (Join-Path $vPub $n) -Force }
    [System.IO.File]::AppendAllText((Join-Path $vHub 'worker.js'), "`n// before the Hub V2`n")
    [System.IO.File]::AppendAllText((Join-Path $vPub 'index.html'), "`n<!-- before the Hub V2 -->`n")
    Write-Utf8 (Join-Path $vHub '.dev.vars') 'SECRET=never-in-the-zip'
    $vBase = Join-Path $work 'gwhv-baseline.txt'
    $bl = @('# test baseline', '# version: test hub v2-before', '# path | bytes | sha256 | kind')
    $vRels = @('worker.js', 'photo-search.js', 'poster-scan.js', 'mailerlite.js', 'members.js', 'remind.js', 'gr-pages.js', 'photos-blocked.js', 'gr-texts.js', 'gr-lists.js', 'blog.js', 'day-pick.js', 'push.js') + @(Get-ChildItem -LiteralPath $vPub -Recurse -File | Sort-Object FullName | ForEach-Object { 'public/' + $_.FullName.Substring($vPub.Length).TrimStart('\', '/').Replace('\', '/') })
    foreach ($rel in $vRels) {
        $f = Join-Path $vHub ($rel.Replace('/', '\'))
        $bl += ('{0} | {1} | {2} | file' -f $rel, (Get-Item -LiteralPath $f).Length, (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash.ToLowerInvariant())
    }
    Write-Utf8 $vBase (($bl -join "`n") + "`n")
    $vNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /C:"d1 list" >nul && goto d1list',
        'echo %* | findstr /C:"secret list" >nul && goto secretlist',
        'echo %* | findstr /C:"secret bulk" >nul && goto secret',
        'echo %* | findstr /C:"deployments list" >nul && goto deployments',
        'echo %* | findstr /C:"time-travel info" >nul && goto ttinfo',
        'echo %* | findstr /C:"PRAGMA table_info" >nul && goto pragma',
        'echo %* | findstr /C:"--file" >nul && goto d1file',
        'echo %* | findstr /C:"FROM products WHERE id IN" >nul && goto guard',
        'echo %* | findstr /C:"--command" >nul && goto d1query',
        'echo %* | findstr /C:"delete gear-world-hub-preview" >nul && goto delpreview',
        'echo %* | findstr /C:" deploy" >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':ttinfo',
        ('echo The current bookmark is 00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')),
        'exit /b 0',
        ':pragma',
        'echo [{"results":[{"name":"email"},{"name":"ml_status"},{"name":"member_source"}],"success":true}]',
        'exit /b 0',
        ':d1file',
        'echo added> "%GW_FAKE_STATE%\zgw.flag"',
        'echo OK',
        'exit /b 0',
        ':guard',
        'if exist "%GW_FAKE_STATE%\stale.flag" goto guardstale',
        'if exist "%GW_FAKE_STATE%\price.flag" goto guardprice',
        'type "%GW_FAKE_STATE%\products.json"',
        'exit /b 0',
        ':guardstale',
        'type "%GW_FAKE_STATE%\products-stale.json"',
        'exit /b 0',
        ':guardprice',
        'type "%GW_FAKE_STATE%\products-price.json"',
        'exit /b 0',
        ':d1query',
        'if exist "%GW_FAKE_STATE%\zgw.flag" goto d1yes',
        'echo [{"results":[],"success":true}]',
        'exit /b 0',
        ':d1yes',
        'echo [{"results":[{"site_key":"ZGW"}],"success":true}]',
        'exit /b 0',
        ':delpreview',
        'if exist "%GW_FAKE_STATE%\deleted.flag" goto delgone',
        'echo deleted> "%GW_FAKE_STATE%\deleted.flag"',
        'echo Successfully deleted gear-world-hub-preview',
        'exit /b 0',
        ':delgone',
        'echo X [ERROR] This Worker does not exist on your account. [code: 10007]',
        'exit /b 1',
        ':whoami',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        'exit /b 0',
        ':d1list',
        ('echo [{"uuid":"' + $vDb + '","name":"gear-world-registry"},{"uuid":"x","name":"other-site"}]'),
        'exit /b 0',
        ':secretlist',
        'echo %* | findstr /C:"gear-world-hub-preview" >nul && goto secretprev',
        'if exist "%GW_FAKE_STATE%\nots.flag" goto secretnone',
        'echo [{"name":"MAILERLITE_API_KEY","type":"secret_text"},{"name":"TURNSTILE_SECRET_KEY","type":"secret_text"},{"name":"TURNSTILE_SECRET_KEY_2","type":"secret_text"},{"name":"TURNSTILE_SITE_KEY","type":"secret_text"}]',
        'exit /b 0',
        ':secretnone',
        'echo [{"name":"MAILERLITE_API_KEY","type":"secret_text"}]',
        'exit /b 0',
        ':secretprev',
        'if exist "%GW_FAKE_STATE%\salt.flag" echo Secret Name: PHOTO_LIMIT_SALT',
        'exit /b 0',
        ':secret',
        'if exist "%GW_FAKE_STATE%\secretfail.flag" goto secretfail',
        'for %%a in (%*) do @if exist %%a type %%a >> "%GW_FAKE_STATE%\secrets.log"',
        'echo.>> "%GW_FAKE_STATE%\secrets.log"',
        'echo set> "%GW_FAKE_STATE%\salt.flag"',
        'echo Finished processing secrets file',
        'exit /b 0',
        ':secretfail',
        'echo X [ERROR] A request to the Cloudflare API failed. [code: 10013]',
        'exit /b 1',
        ':deployments',
        'if exist "%GW_FAKE_STATE%\split.flag" goto split',
        ('echo Version(s):  (100%%) ' + $vVer),
        'exit /b 0',
        ':split',
        ('echo Version(s):  (50%%) ' + [guid]::NewGuid().ToString()),
        ('echo               (50%%) ' + [guid]::NewGuid().ToString()),
        'exit /b 0',
        ':deploy',
        'if exist "%GW_FAKE_STATE%\halfmade.flag" goto halfmade',
        'if exist "%GW_FAKE_STATE%\failother.flag" goto deployfail',
        'echo Uploaded the Worker',
        'echo   https://gear-world-hub-preview.example-test.workers.dev',
        'if exist "%GW_FAKE_STATE%\livewd.flag" echo   https://gear-world-hub.example-test.workers.dev',
        'exit /b 0',
        ':deployfail',
        'echo X [ERROR] A request to the Cloudflare API failed. Something else. [code: 10021]',
        'exit /b 1',
        ':halfmade',
        'del "%GW_FAKE_STATE%\halfmade.flag"',
        'echo X [ERROR] Cannot read properties of null (reading ''tag'')',
        'exit /b 1'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $vBin 'npx.cmd'), $vNpx + "`r`n", [System.Text.Encoding]::ASCII)
    # L107: the products of the Hub gift guides as the sites' databases answer (checked now; stale.flag: 40 days ago).
    # L109: the other retailers a card names (offers with an id) are read too; price.flag: one product at another price.
    $vIds = @{}
    foreach ($g in (ConvertFrom-Json ([System.IO.File]::ReadAllText((Join-Path (Join-Path $vRepo 'guides') 'guides.json'), [System.Text.Encoding]::UTF8))).guides) {
        foreach ($it in $g.items) {
            $vIds[[regex]::Match($it.url, '-(\d+)/$').Groups[1].Value] = $it.price
            foreach ($o in @($it.offers)) { if ($null -ne $o -and $null -ne $o.id) { $vIds[[string]$o.id] = $o.price } }
        }
    }
    $vFirst = @($vIds.Keys | Sort-Object)[0]
    foreach ($pair in @(@('products.json', 0, 0), @('products-stale.json', -40, 0), @('products-price.json', 0, 10))) {
        $day = (Get-Date).ToUniversalTime().AddDays($pair[1]).ToString('yyyy-MM-dd HH:mm:ss')
        $rows = @($vIds.Keys | ForEach-Object { $vp = [double]$vIds[$_]; if ($_ -eq $vFirst) { $vp = $vp + $pair[2] }; '{"id":' + $_ + ',"retailer":"Test Shop","price":' + $vp.ToString([System.Globalization.CultureInfo]::InvariantCulture) + ',"stock_status":"In Stock","in_stock":1,"is_active":1,"updated_at":"' + $day + '","last_seen_at":"' + $day + '"}' })
        Write-Utf8 (Join-Path $vState $pair[0]) ('[{"results":[' + ($rows -join ',') + '],"success":true}]')
    }
    $oldPath = $env:PATH
    $env:PATH = $vBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $vState
    # L166: the Stores pages are checked against one fixed day, so the test gives the same result after their codes end.
    $env:GW_STORES_TODAY = '2026-11-16'
    $vCalls = Join-Path $vState 'calls.log'
    function Run-V([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $vTool, '-HubDir', $vHub, '-WorkDir', $vWork, '-OutDir', $vOut, '-BaselineFile', $vBase, '-SkipInstall', '-NoClipboard', '-NoHttpCheck') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function VCalls { if (Test-Path -LiteralPath $vCalls) { return [System.IO.File]::ReadAllText($vCalls) } else { return '' } }
    function VCount([string]$pattern) { return ([regex]::Matches((VCalls), $pattern)).Count }
    function VLast { return [System.IO.File]::ReadAllText((@(Get-ChildItem -LiteralPath $vOut -Filter 'GWH_HUB_V2_*.txt' | Sort-Object LastWriteTime, Name | Select-Object -Last 1)[0]).FullName) }
    function VSha([string]$path) { return (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash }
    $vHubBefore = Get-TreeHash $vHub
    $vOldIndex = VSha (Join-Path $vPub 'index.html')
    try {
        Check ((Run-V @('-Step', 'check')) -eq 0) 'hub v2 check: exit 0'
        $r = VLast
        Check ($r.Contains('ίδιος με την έκδοση που τρέχει live (test hub v2-before') -and $r.Contains('Αποτέλεσμα: ΕΝΤΑΞΕΙ') -and $r.Contains('POSTERS) στη ρύθμιση του Hub: υπάρχει')) 'hub v2 check: the hub folder is the live version, posters on, ready'
        Check ($r.Contains('Κλειδιά Turnstile του Hub (TURNSTILE_SECRET_KEY, TURNSTILE_SECRET_KEY_2, TURNSTILE_SITE_KEY): υπάρχουν: ΕΝΤΑΞΕΙ') -and $r.Contains('workers_dev = false και preview_urls = false')) 'hub v2 check: the Turnstile keys of the Hub are there; the plan turns workers.dev off (L106)'
        Check ($r.Contains('Στον φάκελο του Hub μπαίνουν 6 αρχεία') -and $r.Contains('- security.js:') -and $r.Contains('- worker.js:') -and $r.Contains('public/index.html:') -and $r.Contains('public/hub-v2.css:') -and $r.Contains('public/hub-v2.js:') -and $r.Contains('public/hub-deals.json:') -and -not $r.Contains('public/styles.css:') -and -not $r.Contains('poster-scan.js:')) 'hub v2 check: the plan is exactly worker.js, index.html and the 3 new files'
        Check ((VCount 'deploy --config') -eq 0 -and (VCount 'secret bulk') -eq 0 -and (Get-TreeHash $vHub) -eq $vHubBefore) 'hub v2 check: only reads'
        Check (-not $r.Contains($vDb) -and -not $r.Contains($vVer)) 'hub v2 check: no database id or version id in the report'
        # preview
        Check ((Run-V @('-Step', 'preview')) -eq 0 -and (VCount 'deploy --config') -eq 0) 'hub v2 preview without -Apply: nothing changes'
        Check ((Run-V @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR LIVE')) -eq 1 -and (VCount 'deploy --config') -eq 0) 'hub v2 preview with the live phrase: nothing changes'
        Check ((Run-V @('-Step', 'preview', '-Apply', '-Approve', 'egkrino hub gr preview')) -eq 0 -and (VCount 'deploy --config') -eq 1) 'hub v2 preview with approval: deploys once'
        $c = VCalls
        Check ($c -match 'deploy --config "[^"]*wrangler\.preview\.toml"' -and $c -match 'secret bulk "[^"]+" --name gear-world-hub-preview') 'hub v2 preview: deploys the preview config, sets the photo secret of the test Worker'
        $cfgs = @(Get-ChildItem -LiteralPath (Join-Path $vWork 'deploy') -Recurse -Filter 'wrangler.preview.toml' -ErrorAction SilentlyContinue)
        $pc = $(if ($cfgs.Count) { [System.IO.File]::ReadAllText($cfgs[0].FullName) } else { '' })
        Check ($pc -match '(?m)^name = "gear-world-hub-preview"' -and $pc -notmatch '(?m)^name = "gear-world-hub"\r?$' -and $pc.Contains('workers_dev = true') -and $pc.Contains('GWH_PREVIEW = "1"') -and $pc.Contains($vDb) -and -not $pc.Contains('POSTERS')) 'hub v2 preview: separate test Worker, workers.dev, preview rules on, no poster counting'
        $r = VLast
        Check ($r.Contains('https://gear-world-hub-preview.example-test.workers.dev') -and -not $r.Contains('?gwh-date=') -and $r.Contains('Η Black Friday είναι ΚΛΕΙΣΤΗ') -and -not $r.Contains($vDb)) 'hub v2 preview: report has the test address, no Black Friday link while it is off (L107), not the database id'
        Check ($r.Contains('Προϊόντα των οδηγών δώρων: όλα φαίνονται κανονικά') -and (VCount 'FROM products WHERE id IN \(') -ge 5) 'hub v2 preview: every product of the gift guides read by id from its site (SELECT only) and reported (L107)'
        Check ((Get-TreeHash $vHub) -eq $vHubBefore) 'hub v2 preview: the hub folder on the PC is not changed'
        Check ((Run-V @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR PREVIEW')) -eq 0 -and (VCount 'secret bulk') -eq 1) 'hub v2 preview again: the existing secret of the test Worker is kept'
        # live: the posters go first
        Write-Utf8 (Join-Path $vHub 'wrangler.toml') ($vCfg.Substring(0, $vCfg.IndexOf('[[services]]')))
        Check ((Run-V @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR LIVE')) -eq 8 -and (VCount 'deploy --config') -eq 2) 'hub v2 live: refused before the poster counting is on the Hub'
        Write-Utf8 (Join-Path $vHub 'wrangler.toml') $vCfg
        Check ((Run-V @('-Step', 'live')) -eq 0 -and (VCount 'deploy --config') -eq 2 -and (Get-TreeHash $vHub) -eq $vHubBefore) 'hub v2 live without -Apply: nothing changes'
        Check ((Run-V @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR PREVIEW')) -eq 1 -and (VCount 'deploy --config') -eq 2 -and (Get-TreeHash $vHub) -eq $vHubBefore) 'hub v2 live with the preview phrase: nothing changes'
        Write-Utf8 (Join-Path $vState 'split.flag') 'split'
        Check ((Run-V @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR LIVE')) -eq 11 -and (VCount 'deploy --config') -eq 2 -and (Get-TreeHash $vHub) -eq $vHubBefore) 'hub v2 live: no single live version to go back to: stops before any change'
        Remove-Item -LiteralPath (Join-Path $vState 'split.flag') -Force
        Write-Utf8 (Join-Path $vState 'failother.flag') 'always'
        Check ((Run-V @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR LIVE')) -eq 9 -and (VCount 'deploy --config') -eq 3) 'hub v2 live: a failed deploy stops at once (exit 9), no repeat'
        Check ((Get-TreeHash $vHub) -eq $vHubBefore) 'hub v2 live: after a failed deploy the hub folder is back as it was (new files removed too)'
        Remove-Item -LiteralPath (Join-Path $vState 'failother.flag') -Force
        # Security fixes (L106): without the Hub's Turnstile keys the live step refuses, after the phrase, before any change.
        Write-Utf8 (Join-Path $vState 'nots.flag') 'no keys'
        Check ((Run-V @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR LIVE')) -eq 16 -and (VCount 'deploy --config') -eq 3 -and (Get-TreeHash $vHub) -eq $vHubBefore) 'hub v2 live without the Turnstile keys of the Hub: refused (exit 16), nothing changed'
        Check ((VLast).Contains('gw-security-fixes.ps1 -Step turnstile')) 'hub v2 live: the report says which step goes first'
        Remove-Item -LiteralPath (Join-Path $vState 'nots.flag') -Force
        # A wrangler.toml whose top-level workers_dev has another form: the step stops before any change (L106).
        Write-Utf8 (Join-Path $vHub 'wrangler.toml') $vCfg.Replace('name = "gear-world-hub"', "name = `"gear-world-hub`"`nworkers_dev = `"true`"")
        $vTreeT = Get-TreeHash $vHub
        Check ((Run-V @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR LIVE')) -eq 18 -and (VCount 'deploy --config') -eq 3 -and (Get-TreeHash $vHub) -eq $vTreeT) 'hub v2 live: workers_dev = false not certain at the top of wrangler.toml: stops before any change (exit 18)'
        Write-Utf8 (Join-Path $vHub 'wrangler.toml') $vCfg
        # L107: a gift guide product whose page would show a notice (price checked 40 days ago): the live step refuses.
        Write-Utf8 (Join-Path $vState 'stale.flag') 'old'
        $vTreeS = Get-TreeHash $vHub
        Check ((Run-V @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR LIVE')) -eq 20 -and (VCount 'deploy --config') -eq 3 -and (Get-TreeHash $vHub) -eq $vTreeS -and (VLast).Contains('NOTICE ')) 'hub v2 live: refused while a gift guide links to a product that would show a notice (exit 20, L107)'
        Remove-Item -LiteralPath (Join-Path $vState 'stale.flag') -Force
        # L109: a gift guide price that is not the price its site shows (PRICE): the preview only reports it, the live step
        # refuses (exit 20) before any change, and the report says in Greek that nothing went live.
        Write-Utf8 (Join-Path $vState 'price.flag') 'price'
        Check ((Run-V @('-Step', 'preview')) -eq 0 -and (VLast).Contains('PRICE ') -and (VLast).Contains('Τιμές των οδηγών δώρων: ΠΡΟΒΛΗΜΑ') -and (VCount 'deploy --config') -eq 3) 'hub v2 preview: a gift guide price that is not the price of its site is reported (L109)'
        $vTreeP = Get-TreeHash $vHub
        Check ((Run-V @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR LIVE')) -eq 20 -and (VCount 'deploy --config') -eq 3 -and (Get-TreeHash $vHub) -eq $vTreeP) 'hub v2 live: refused while a gift guide price is not the price of its site (exit 20, L109)'
        $r = VLast
        Check ($r.Contains('PRICE ') -and -not $r.Contains('NOTICE ') -and $r.Contains('Τίποτα δεν ανέβηκε live') -and $r.Contains('θα ενημερώσει τις τιμές των οδηγών') -and -not $r.Contains('ΕΤΟΙΜΟ')) 'hub v2 live: the report says in Greek that nothing went live and Claude will update the guide prices (L109)'
        Remove-Item -LiteralPath (Join-Path $vState 'price.flag') -Force
        # L166: a code of the Stores pages that ended (UK day): the live step refuses (exit 24) before any change. The codes of
        # 6/12/2026 left stores.json for the release of 7/12 (L282): the Joybuy campaigns end on 31/12, so the day after them.
        $env:GW_STORES_TODAY = '2027-01-01'
        $vTreeR = Get-TreeHash $vHub
        Check ((Run-V @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR LIVE')) -eq 24 -and (VCount 'deploy --config') -eq 3 -and (Get-TreeHash $vHub) -eq $vTreeR -and (VLast).Contains('ENDED ') -and (VLast).Contains('Σελίδες Stores: ΠΡΟΒΛΗΜΑ')) 'L166: hub v2 live refused while a Stores code has ended (exit 24), nothing changed'
        $env:GW_STORES_TODAY = '2026-11-16'
        Check ((Run-V @('-Step', 'live', '-Apply', '-Approve', 'egkrino hub gr live')) -eq 0 -and (VCount 'deploy --config') -eq 4) 'hub v2 live with approval: deploys once'
        $c = VCalls
        Check ($c -match ('deploy --config "' + [regex]::Escape((Join-Path $vHub 'wrangler.toml')) + '"')) 'hub v2 live: deploys the hub folder with its own wrangler.toml (POSTERS kept)'
        Check ($c.LastIndexOf('deployments list --name gear-world-hub') -lt $c.LastIndexOf('deploy --config')) 'hub v2 live: live version read before deploying'
        foreach ($n in @('index.html', 'hub-v2.css', 'hub-v2.js', 'hub-deals.json')) {
            Check ((VSha (Join-Path $vPub $n)) -eq (VSha (Join-Path $vRepoPub $n))) ('hub v2 live: public/' + $n + ' in the hub folder is the new one')
        }
        Check ((VSha (Join-Path $vHub 'worker.js')) -eq (VSha (Join-Path $vRepo 'worker.js'))) 'hub v2 live: worker.js in the hub folder is the new one'
        Check ((Test-Path -LiteralPath (Join-Path $vPub 'styles.css')) -and (Test-Path -LiteralPath (Join-Path $vPub 'gwh-hero.png')) -and (Test-Path -LiteralPath (Join-Path $vHub '.dev.vars')) -and ([System.IO.File]::ReadAllText((Join-Path $vHub 'wrangler.toml'))) -eq $vCfg.Replace('name = "gear-world-hub"', "name = `"gear-world-hub`"`nworkers_dev = false`npreview_urls = false")) 'hub v2 live: styles.css, the old picture, .dev.vars and wrangler.toml are left alone'
        $oldTomls = @(Get-ChildItem -LiteralPath (Join-Path $vWork 'backups') -Recurse -Filter 'wrangler.toml' -ErrorAction SilentlyContinue | Where-Object { $_.FullName -match 'gwh-before-v2-files-' })
        Check ($oldTomls.Count -ge 1 -and ([System.IO.File]::ReadAllText($oldTomls[-1].FullName)) -eq $vCfg) 'hub v2 live: the wrangler.toml from before (workers.dev on) is kept for rollback (F04)'
        Check ((VSha (Join-Path $vHub 'security.js')) -eq (VSha (Join-Path $vRepo 'security.js'))) 'hub v2 live: security.js (new) is in the hub folder'
        $zips = @(Get-ChildItem -LiteralPath (Join-Path $vWork 'backups') -Filter 'gwh-before-v2-live-*.zip' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime)
        Check ($zips.Count -ge 1) 'hub v2 live: the hub folder was zipped first'
        if ($zips.Count -ge 1) {
            Add-Type -AssemblyName System.IO.Compression.FileSystem
            $z = [System.IO.Compression.ZipFile]::OpenRead($zips[-1].FullName)
            $names = @($z.Entries | ForEach-Object { $_.FullName -replace '\\', '/' })
            $z.Dispose()
            Check (($names -contains 'worker.js') -and ($names -contains 'wrangler.toml') -and ($names -contains 'poster-scan.js') -and ($names -contains 'public/index.html') -and -not ($names -contains 'public/hub-v2.js') -and -not ($names -contains '.dev.vars')) 'hub v2 live: the zip has the code, the config and the old public files, never .dev.vars'
        }
        $vNotes = @(Get-ChildItem -LiteralPath (Join-Path $vWork 'backups') -Filter 'gwh-before-v2-live-*.txt' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime)
        $vn = $(if ($vNotes.Count) { [System.IO.File]::ReadAllText($vNotes[-1].FullName) } else { '' })
        Check ($vn.Contains('rollback ' + $vVer + ' --name gear-world-hub') -and $vn.Contains('public/hub-v2.js')) 'hub v2 live: rollback note with the old live version and the new files to delete'
        $kept = @(Get-ChildItem -LiteralPath (Join-Path $vWork 'backups') -Recurse -Filter 'index.html' -ErrorAction SilentlyContinue | Where-Object { $_.FullName -match 'gwh-before-v2-files-' })
        Check ($kept.Count -ge 1 -and (VSha $kept[0].FullName) -eq $vOldIndex) 'hub v2 live: the old index.html is kept as a plain copy'
        $r = VLast
        Check ($r.Contains('public/hub-v2.js | ') -and $r.Contains('ΕΤΟΙΜΟ') -and -not $r.Contains($vVer)) 'hub v2 live: the report has the new baseline lines, not the version id'
        # The live Hub must answer only on its domain (L106): a deploy that lists gear-world-hub.<...>.workers.dev is a problem.
        Write-Utf8 (Join-Path $vState 'livewd.flag') 'x'
        Check ((Run-V @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR LIVE')) -eq 19 -and (VCount 'deploy --config') -eq 5) 'hub v2 live: a deploy that still lists a workers.dev address of the live Hub ends as a problem (exit 19)'
        $r = VLast
        Check ($r.Contains('απαντά ακόμα και σε *.workers.dev') -and $r.Contains('https://dash.cloudflare.com/?to=/:account/workers-and-pages') -and -not $r.Contains('ΕΤΟΙΜΟ: το νέο Hub')) 'hub v2 live: the report says how to close workers.dev, and not READY'
        Remove-Item -LiteralPath (Join-Path $vState 'livewd.flag') -Force
        Check ((Run-V @('-Step', 'check')) -eq 0 -and (VLast).Contains('έχει ήδη αυτή την έκδοση')) 'hub v2 check after live: the hub folder has this version'
        # L119: the Mitgo code is a Worker secret given with -MitgoCode; here a code of the same form is built at run time
        # (the runner refuses UUIDs written in files). -AfterPreview: live only after a clean preview of this version.
        $vMitgo = (@('a1b2c3d4', 'e5f6', 'a7b8', 'c9d0', 'e1f2a3b4c5d6') -join '-')
        $vSecrets = Join-Path $vState 'secrets.log'
        $vDeploys = VCount 'deploy --config'
        $vBulk = VCount 'secret bulk'
        $vTreeM = Get-TreeHash $vHub
        Check ((Run-V @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR PREVIEW', '-MitgoCode', 'not-a-code')) -eq 21 -and (VCount 'deploy --config') -eq $vDeploys -and (VCount 'secret bulk') -eq $vBulk) 'L119: a -MitgoCode of another form: exit 21, nothing deployed, no secret'
        Check ((VLast).Contains('δεν έχει τη μορφή που δίνει το Mitgo')) 'L119: the report says the code has another form'
        Check ((Run-V @('-Step', 'check', '-MitgoCode', $vMitgo)) -eq 0 -and (VCount 'secret bulk') -eq $vBulk -and (VLast).Contains('μυστικό MITGO_VERIFICATION του Worker "gear-world-hub"') -and -not (VLast).Contains($vMitgo)) 'L119: check with the code: the plan names the secret, nothing is set, the code is never in the report'
        Check ((Run-V @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR PREVIEW', '-MitgoCode', (' ' + $vMitgo.ToUpperInvariant() + ' '))) -eq 0 -and (VCount 'deploy --config') -eq ($vDeploys + 1) -and (VCount 'secret bulk') -eq ($vBulk + 1)) 'L119: preview with the Mitgo code: one deploy of the test Worker, one secret'
        $c = VCalls
        Check ($c.Substring($c.LastIndexOf('secret bulk')) -match '^secret bulk "[^"]+" --name gear-world-hub-preview\s') 'L119: the preview sets the code on the test Worker only'
        $vSec = $(if (Test-Path -LiteralPath $vSecrets) { [System.IO.File]::ReadAllText($vSecrets) } else { '' })
        Check ($vSec.Contains('{"MITGO_VERIFICATION":"' + $vMitgo + '"}')) 'L119: the secret is MITGO_VERIFICATION with the code in small letters, without spaces'
        $r = VLast
        Check ($r.Contains('Ο κωδικός επαλήθευσης του Mitgo μπήκε στο preview') -and $r.Contains('ΕΤΟΙΜΟ: άνοιξε τη δοκιμαστική') -and -not $r.Contains($vMitgo) -and -not $r.Contains($vMitgo.ToUpperInvariant()) -and -not $r.Contains('ΠΡΟΒΛΗΜΑ')) 'L119: the preview report says the code went in, never shows it, ends READY'
        Check (@(Get-ChildItem -LiteralPath ([System.IO.Path]::GetTempPath()) -Filter 'gw-hubv2-secret-*.json' -ErrorAction SilentlyContinue).Count -eq 0 -and (Get-TreeHash $vHub) -eq $vTreeM) 'L119: the temporary secret file is gone; the preview does not change the hub folder on the PC'
        # -AfterPreview: a preview report older than 2 hours stops the live step before any change.
        $vPrevs = @(Get-ChildItem -LiteralPath $vOut -Filter 'GWH_HUB_V2_PREVIEW_*.txt' | Sort-Object LastWriteTime, Name)
        $vPrevTimes = @($vPrevs | ForEach-Object { $_.LastWriteTime })
        foreach ($f in $vPrevs) { $f.LastWriteTime = (Get-Date).AddHours(-3) }
        Check ((Run-V @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR LIVE', '-MitgoCode', $vMitgo, '-AfterPreview')) -eq 23 -and (VCount 'deploy --config') -eq ($vDeploys + 1) -and (VCount 'secret bulk') -eq ($vBulk + 1) -and (Get-TreeHash $vHub) -eq $vTreeM) 'L119: live -AfterPreview with an old preview report: exit 23, nothing changes'
        Check ((VLast).Contains('πιο παλιά από 2 ώρες') -and (VLast).Contains('ΔΕΝ ανεβάζω το Hub')) 'L119: the report says why the live step did not go on'
        for ($i = 0; $i -lt $vPrevs.Count; $i++) { $vPrevs[$i].LastWriteTime = $vPrevTimes[$i] }
        # The code cannot go into the live Worker: the files go back, nothing is deployed (exit 22).
        Write-Utf8 (Join-Path $vState 'secretfail.flag') 'fail'
        Check ((Run-V @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR LIVE', '-MitgoCode', $vMitgo, '-AfterPreview')) -eq 22 -and (VCount 'deploy --config') -eq ($vDeploys + 1) -and (Get-TreeHash $vHub) -eq $vTreeM) 'L119: the code did not go into the live Worker: exit 22, nothing deployed, the hub folder as it was'
        Check ((VLast).Contains('ΔΕΝ ανέβηκε τίποτα') -and -not (VLast).Contains('ΕΤΟΙΜΟ: το νέο Hub')) 'L119: the report says nothing went live'
        Remove-Item -LiteralPath (Join-Path $vState 'secretfail.flag') -Force
        # A clean preview of this version, then live with the code: the secret on gear-world-hub right before the deploy.
        Check ((Run-V @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR LIVE', '-MitgoCode', $vMitgo, '-AfterPreview')) -eq 0 -and (VCount 'deploy --config') -eq ($vDeploys + 2)) 'L119: live -AfterPreview after a clean preview: deploys once'
        $c = VCalls
        $vLiveBulk = [regex]::Matches($c, '(?m)^.*secret bulk "[^"]+" --name gear-world-hub\s*$')
        Check ($vLiveBulk.Count -eq 2 -and $vLiveBulk[1].Index -lt $c.LastIndexOf('deploy --config') -and $vLiveBulk[1].Index -gt $c.LastIndexOf('deployments list --name gear-world-hub')) 'L119: the code goes into the live Worker (2 tries: the failed one above and this one), after the live version is read and before the deploy'
        $vSec = [System.IO.File]::ReadAllText($vSecrets)
        Check (([regex]::Matches($vSec, [regex]::Escape('{"MITGO_VERIFICATION":"' + $vMitgo + '"}'))).Count -eq 2) 'L119: the same secret on the live Worker'
        $r = VLast
        Check ($r.Contains('Preview αυτής της έκδοσης') -and $r.Contains('μπήκε στον Worker "gear-world-hub"') -and $r.Contains('ΕΤΟΙΜΟ: το νέο Hub') -and -not $r.Contains($vMitgo)) 'L119: the live report: clean preview, code in, READY, the code never shown'
        $vNotes = @(Get-ChildItem -LiteralPath (Join-Path $vWork 'backups') -Filter 'gwh-before-v2-live-*.txt' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name)
        Check ($vNotes.Count -ge 1 -and ([System.IO.File]::ReadAllText($vNotes[-1].FullName)).Contains('npx wrangler secret delete MITGO_VERIFICATION --name gear-world-hub') -and -not ([System.IO.File]::ReadAllText($vNotes[-1].FullName)).Contains($vMitgo)) 'L119: the rollback note says how to take the tag away, without the code'
        # A preview that reported a problem (and was not approved) is not a clean preview.
        Write-Utf8 (Join-Path $vState 'price.flag') 'price'
        Check ((Run-V @('-Step', 'preview')) -eq 0) 'L119: a preview check that reports a PRICE'
        Remove-Item -LiteralPath (Join-Path $vState 'price.flag') -Force
        Check ((Run-V @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR LIVE', '-MitgoCode', $vMitgo, '-AfterPreview')) -eq 23 -and (VCount 'deploy --config') -eq ($vDeploys + 2) -and (VLast).Contains('δεν τελείωσε με ΕΤΟΙΜΟ') -and (VLast).Contains('λέει ΠΡΟΒΛΗΜΑ')) 'L119: live -AfterPreview after a preview with a problem: exit 23, nothing deployed'
        # L150: the Impact code, the same way as Mitgo (a secret, never in a report); built at run time (no UUID in files).
        $vImpact = (@('0a1b2c3d', '4e5f', '6a7b', '8c9d', '0e1f2a3b4c5d') -join '-')
        $vDeploysI = VCount 'deploy --config'
        Check ((Run-V @('-Step', 'check', '-ImpactCode', 'bad-code')) -eq 21 -and (VLast).Contains('δεν έχει τη μορφή που δίνει το Impact')) 'L150: an -ImpactCode of another form: exit 21, nothing changes'
        Check ((Run-V @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR PREVIEW', '-ImpactCode', $vImpact)) -eq 0 -and (VCount 'deploy --config') -eq ($vDeploysI + 1)) 'L150: preview with the Impact code'
        $c = VCalls
        Check ($c.Substring($c.LastIndexOf('secret bulk')) -match '^secret bulk "[^"]+" --name gear-world-hub-preview\s' -and ([System.IO.File]::ReadAllText($vSecrets)).Contains('{"IMPACT_VERIFICATION":"' + $vImpact + '"}') -and (VLast).Contains('Ο κωδικός επαλήθευσης του Impact μπήκε στο preview') -and -not (VLast).Contains($vImpact)) 'L150: the Impact code goes into the test Worker as IMPACT_VERIFICATION, never into the report'
        Check ((Run-V @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR LIVE', '-ImpactCode', $vImpact, '-AfterPreview')) -eq 0 -and (VCount 'deploy --config') -eq ($vDeploysI + 2)) 'L150: live with the Impact code after a clean preview'
        $c = VCalls
        $vLiveImp = [regex]::Matches($c, '(?m)^.*secret bulk "[^"]+" --name gear-world-hub\s*$')
        Check ($vLiveImp.Count -ge 1 -and $vLiveImp[$vLiveImp.Count - 1].Index -lt $c.LastIndexOf('deploy --config') -and $vLiveImp[$vLiveImp.Count - 1].Index -gt $c.LastIndexOf('deployments list --name gear-world-hub') -and ([regex]::Matches(([System.IO.File]::ReadAllText($vSecrets)), [regex]::Escape('{"IMPACT_VERIFICATION":"' + $vImpact + '"}'))).Count -eq 2) 'L150: the Impact code goes into the live Worker after the live version is read and before the deploy'
        $r = VLast
        $vNotes = @(Get-ChildItem -LiteralPath (Join-Path $vWork 'backups') -Filter 'gwh-before-v2-live-*.txt' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name)
        Check ($r.Contains('μπήκε στον Worker "gear-world-hub" (μυστικό IMPACT_VERIFICATION') -and -not $r.Contains($vImpact) -and ([System.IO.File]::ReadAllText($vNotes[-1].FullName)).Contains('npx wrangler secret delete IMPACT_VERIFICATION --name gear-world-hub')) 'L150: the live report never shows the code; the rollback note says how to take the tag away'
        # L213: the Convertiser code (Poland, 40 hex characters), the same way as Impact: a secret on the test Worker, then on
        # the live Worker right before the deploy.
        $vConv = ('0123456789abcdef' * 2) + '01234567'
        $vDeploysC = VCount 'deploy --config'
        Check ((Run-V @('-Step', 'check', '-ConvertiserCode', 'bad-code')) -eq 21 -and (VLast).Contains('δεν έχει τη μορφή που δίνει το Convertiser')) 'L213: a -ConvertiserCode of another form: exit 21, nothing changes'
        Check ((Run-V @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR PREVIEW', '-ConvertiserCode', $vConv)) -eq 0 -and (VCount 'deploy --config') -eq ($vDeploysC + 1)) 'L213: preview with the Convertiser code'
        $c = VCalls
        Check ($c.Substring($c.LastIndexOf('secret bulk')) -match '^secret bulk "[^"]+" --name gear-world-hub-preview\s' -and ([System.IO.File]::ReadAllText($vSecrets)).Contains('{"CONVERTISER_VERIFICATION":"' + $vConv + '"}') -and (VLast).Contains('Ο κωδικός επαλήθευσης του Convertiser μπήκε στο preview')) 'L213: the Convertiser code goes into the test Worker as a secret'
        Check ((Run-V @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR LIVE', '-ConvertiserCode', $vConv, '-AfterPreview')) -eq 0 -and (VCount 'deploy --config') -eq ($vDeploysC + 2)) 'L213: live with the Convertiser code after a clean preview'
        $c = VCalls
        $vLiveConv = [regex]::Matches($c, '(?m)^.*secret bulk "[^"]+" --name gear-world-hub\s*$')
        Check ($vLiveConv.Count -ge 1 -and $vLiveConv[$vLiveConv.Count - 1].Index -lt $c.LastIndexOf('deploy --config') -and ([regex]::Matches(([System.IO.File]::ReadAllText($vSecrets)), [regex]::Escape('{"CONVERTISER_VERIFICATION":"' + $vConv + '"}'))).Count -eq 2 -and (VLast).Contains('μπήκε στον Worker "gear-world-hub" (μυστικό CONVERTISER_VERIFICATION')) 'L213: the Convertiser code goes into the live Worker right before the deploy'
        $vD = VCount 'deploy --config'
        Write-Utf8 (Join-Path $vPub 'styles.css') 'body{}'
        Check ((Run-V @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR LIVE')) -eq 7 -and (VCount 'deploy --config') -eq $vD) 'hub v2 live: refused when someone else changed the hub folder'
        Check ((VLast).Contains('public/styles.css')) 'hub v2: the changed file is named in the report'
        # register: Pets Gear World in the Hub's list of sites (one D1 row, restore point first)
        Check ((Run-V @('-Step', 'register')) -eq 0 -and (VCount '--file') -eq 0) 'hub register without -Apply: nothing changes'
        Check ((Run-V @('-Step', 'register', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR LIVE')) -eq 1 -and (VCount '--file') -eq 0) 'hub register with the live phrase: nothing changes'
        Check ((Run-V @('-Step', 'register', '-Apply', '-Approve', 'egkrino hub zgw search')) -eq 0 -and (VCount '--file') -eq 1) 'hub register with approval: one SQL file runs'
        $c = VCalls
        Check ($c.LastIndexOf('time-travel info gear-world-registry') -lt $c.LastIndexOf('--file') -and $c.LastIndexOf('time-travel info gear-world-registry') -ge 0) 'hub register: restore point read before the change'
        $sqls = @(Get-ChildItem -LiteralPath (Join-Path $vWork 'backups') -Filter 'add-zgw-site-*.sql' -ErrorAction SilentlyContinue)
        Check ($sqls.Count -eq 1 -and ([System.IO.File]::ReadAllText($sqls[0].FullName)).Contains("INSERT OR IGNORE INTO sites") -and ([System.IO.File]::ReadAllText($sqls[0].FullName)).Contains("'ZGW', 'Pets Gear World', 'petsgearworld.com'")) 'hub register: INSERT OR IGNORE of the ZGW row'
        Check (@(Get-ChildItem -LiteralPath (Join-Path $vWork 'backups') -Filter 'gwh-registry-before-zgw-*.txt').Count -eq 1) 'hub register: restore note written'
        Check ((Run-V @('-Step', 'register', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB ZGW SEARCH')) -eq 0 -and (VCount '--file') -eq 1 -and (VLast).Contains('ήδη στη λίστα')) 'hub register twice: the row is there, nothing runs again'
        # remove-preview: the test Worker goes, from a new empty folder (L83)
        Check ((Run-V @('-Step', 'remove-preview')) -eq 0 -and (VCount 'delete gear-world-hub-preview') -eq 0) 'hub remove-preview without -Apply: nothing deleted'
        Check ((Run-V @('-Step', 'remove-preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR LIVE')) -eq 1 -and (VCount 'delete gear-world-hub-preview') -eq 0) 'hub remove-preview with the live phrase: nothing deleted'
        $deploysNow = VCount 'deploy --config'
        Check ((Run-V @('-Step', 'remove-preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW')) -eq 0 -and (VCount 'delete gear-world-hub-preview') -eq 1 -and (VCount 'deploy --config') -eq $deploysNow) 'hub remove-preview with approval: deletes only the test Worker, no deploy'
        Check (-not ((VCalls) -match 'delete gear-world-hub(\s|$)')) 'hub remove-preview: the live Worker is never named'
        Check (@(Get-ChildItem -LiteralPath $vWork -Directory -Filter 'empty-for-delete-*' -ErrorAction SilentlyContinue).Count -eq 0) 'hub remove-preview: the empty folder is removed afterwards'
        Check ((Run-V @('-Step', 'remove-preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW')) -eq 0 -and (VLast).Contains('δεν υπάρχει ήδη')) 'hub remove-preview twice: already gone is fine'
        # gr-domain (L293): gearworld.gr on the Hub Worker, the 4 Custom Domains from a temporary copy of wrangler.toml
        $vT = VCount 'triggers deploy'
        $vToml = [System.IO.File]::ReadAllText((Join-Path $vHub 'wrangler.toml'))
        Check ((Run-V @('-Step', 'gr-domain')) -eq 0 -and (VCount 'triggers deploy') -eq $vT) 'L293: gr-domain without -Apply: nothing changes'
        Check ((Run-V @('-Step', 'gr-domain', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR LIVE')) -eq 1 -and (VCount 'triggers deploy') -eq $vT) 'L293: gr-domain with the live phrase: nothing changes'
        Check ((Run-V @('-Step', 'gr-domain', '-Apply', '-Approve', 'egkrino hub gr domain')) -eq 0 -and (VCount 'triggers deploy --config "[^"]*wrangler\.gr-domains\.toml"') -eq ($vT + 1)) 'L293: gr-domain with approval: one triggers deploy from the copy'
        Check ((-not (Test-Path -LiteralPath (Join-Path $vHub 'wrangler.gr-domains.toml'))) -and [System.IO.File]::ReadAllText((Join-Path $vHub 'wrangler.toml')) -eq $vToml) 'L293: gr-domain: the copy is gone, the Hub wrangler.toml is unchanged'
        Check ((VLast).Contains('gearworldhub.com, www.gearworldhub.com, gearworld.gr, www.gearworld.gr') -and -not ((VCalls) -match 'wrangler deploy --config[^\r\n]*gr-domains')) 'L293: gr-domain: all 4 domains, and the code is not uploaded again'
        # L293: a half-made test Worker (Cloudflare, 10/12/2026) is deleted and uploaded once more, on the preview only
        [System.IO.File]::WriteAllText((Join-Path $vState 'halfmade.flag'), 'x')
        $vDel = VCount 'delete gear-world-hub-preview'
        $vDep = VCount 'wrangler deploy --config'
        Check ((Run-V @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB GR PREVIEW')) -eq 0 -and (VCount 'delete gear-world-hub-preview') -eq ($vDel + 1) -and (VCount 'wrangler deploy --config') -eq ($vDep + 2) -and -not (Test-Path -LiteralPath (Join-Path $vState 'halfmade.flag'))) 'L293: preview: a half-made test Worker is deleted and uploaded once more'
        Check (-not ((VCalls) -match 'delete gear-world-hub(\s|$)')) 'L293: the half-made retry never names the live Worker'
        & $exe -NoProfile -ExecutionPolicy Bypass -File $vTool -Step check -HubDir (Join-Path $work 'no-hub-here') -WorkDir $vWork -OutDir $vOut -BaselineFile $vBase -SkipInstall -NoClipboard -NoHttpCheck | Out-Null
        Check ($LASTEXITCODE -eq 2) 'hub v2: no hub folder gives exit code 2'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
        Remove-Item Env:\GW_STORES_TODAY -ErrorAction SilentlyContinue
    }
}

# 11d. gwh-sitemap.ps1 (the gift guides in the Hub sitemap: check, preview, live, remove-preview) with a fake wrangler (Windows only)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'gwh-sitemap.ps1 (fake wrangler)'
    $sTool = Join-Path (Join-Path $repo 'tools') 'gwh-sitemap.ps1'
    $sState = Join-Path $work 'gwsm-state'
    $sWork = Join-Path $work 'gwsm-work'
    $sOut = Join-Path $work 'gwsm-out'
    $sBin = Join-Path $work 'gwsm-bin'
    New-Item -ItemType Directory -Path $sState, $sBin -Force | Out-Null
    $sVer = [guid]::NewGuid().ToString()
    $sNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /C:"deployments list" >nul && goto deployments',
        'echo %* | findstr /C:"delete gwh-sitemap-preview" >nul && goto delpreview',
        'echo %* | findstr /C:" deploy" >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        'exit /b 0',
        ':deployments',
        'if exist "%GW_FAKE_STATE%\nover.flag" exit /b 0',
        ('echo Version(s):  (100%%) ' + $sVer),
        'exit /b 0',
        ':deploy',
        'echo %* | findstr /C:"wrangler.preview.toml" >nul && copy /y wrangler.preview.toml "%GW_FAKE_STATE%\preview.toml" >nul',
        'echo %* | findstr /C:"gwh-sitemap.toml" >nul && copy /y gwh-sitemap.toml "%GW_FAKE_STATE%\live.toml" >nul',
        'echo Uploaded the Worker',
        'echo   https://gwh-sitemap-preview.example-test.workers.dev',
        'exit /b 0',
        ':delpreview',
        'if exist "%GW_FAKE_STATE%\deleted.flag" goto delgone',
        'echo deleted> "%GW_FAKE_STATE%\deleted.flag"',
        'echo Successfully deleted gwh-sitemap-preview',
        'exit /b 0',
        ':delgone',
        'echo X [ERROR] This Worker does not exist on your account. [code: 10007]',
        'exit /b 1'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $sBin 'npx.cmd'), $sNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $sBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $sState
    $sCalls = Join-Path $sState 'calls.log'
    function Run-S([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $sTool, '-WorkDir', $sWork, '-OutDir', $sOut, '-SkipInstall', '-NoClipboard', '-NoHttpCheck') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function SCalls { if (Test-Path -LiteralPath $sCalls) { return [System.IO.File]::ReadAllText($sCalls) } else { return '' } }
    function SCount([string]$pattern) { return ([regex]::Matches((SCalls), $pattern)).Count }
    function SLast { return [System.IO.File]::ReadAllText((@(Get-ChildItem -LiteralPath $sOut -Filter 'GWH_SITEMAP_*.txt' | Sort-Object LastWriteTime, Name | Select-Object -Last 1)[0]).FullName) }
    try {
        Check ((Run-S @('-Step', 'check')) -eq 0) 'sitemap check: exit 0'
        $r = SLast
        Check ($r.Contains('Cloudflare login: ΕΝΤΑΞΕΙ') -and $r.Contains('Αποτέλεσμα: ΕΝΤΑΞΕΙ') -and $r.Contains('6 σελίδες των οδηγών')) 'sitemap check: login, live version, ready'
        Check ((SCount 'deploy --config') -eq 0 -and (SCount 'delete') -eq 0) 'sitemap check: only reads'
        Check (-not $r.Contains($sVer)) 'sitemap check: no version id in the report'
        Check ((Run-S @('-Step', 'preview')) -eq 0 -and (SCount 'deploy --config') -eq 0) 'sitemap preview without -Apply: nothing changes'
        Check ((Run-S @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ SITEMAP LIVE')) -eq 1 -and (SCount 'deploy --config') -eq 0) 'sitemap preview with the live phrase: nothing changes'
        Check ((Run-S @('-Step', 'preview', '-Apply', '-Approve', 'egkrino sitemap preview')) -eq 0 -and (SCount 'deploy --config') -eq 1) 'sitemap preview with approval: deploys once'
        $pt = $(if (Test-Path -LiteralPath (Join-Path $sState 'preview.toml')) { [System.IO.File]::ReadAllText((Join-Path $sState 'preview.toml')) } else { '' })
        Check ($pt.Contains('name = "gwh-sitemap-preview"') -and $pt.Contains('workers_dev = true') -and -not $pt.Contains('routes') -and -not $pt.Contains('name = "gwh-sitemap"')) 'sitemap preview: its own test Worker, workers.dev, no route'
        Check ((SLast).Contains('https://gwh-sitemap-preview.example-test.workers.dev/sitemap.xml')) 'sitemap preview: the report has the test address'
        Check ((Run-S @('-Step', 'live')) -eq 0 -and (SCount 'deploy --config') -eq 1) 'sitemap live without -Apply: nothing changes'
        Check ((Run-S @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ SITEMAP PREVIEW')) -eq 1 -and (SCount 'deploy --config') -eq 1) 'sitemap live with the preview phrase: nothing changes'
        Write-Utf8 (Join-Path $sState 'nover.flag') 'x'
        Check ((Run-S @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ SITEMAP LIVE')) -eq 11 -and (SCount 'deploy --config') -eq 1) 'sitemap live: no live version to go back to: stops before any change'
        Remove-Item -LiteralPath (Join-Path $sState 'nover.flag') -Force
        Check ((Run-S @('-Step', 'live', '-Apply', '-Approve', 'egkrino sitemap live')) -eq 0 -and (SCount 'deploy --config') -eq 2) 'sitemap live with approval: deploys once'
        $lt = $(if (Test-Path -LiteralPath (Join-Path $sState 'live.toml')) { [System.IO.File]::ReadAllText((Join-Path $sState 'live.toml')) } else { '' })
        Check ($lt.Contains('name = "gwh-sitemap"') -and $lt.Contains('pattern = "gearworldhub.com/sitemap.xml", zone_name = "gearworldhub.com"') -and $lt.Contains('workers_dev = false')) 'sitemap live: the live Worker with its own route'
        $note = @(Get-ChildItem -LiteralPath (Join-Path $sWork 'backups') -Filter 'gwh-sitemap-before-live-*.txt' -ErrorAction SilentlyContinue)
        Check ($note.Count -eq 1 -and [System.IO.File]::ReadAllText($note[0].FullName).Contains('npx wrangler rollback ' + $sVer + ' --name gwh-sitemap')) 'sitemap live: rollback note with the old live version'
        Check (@(Get-ChildItem -LiteralPath (Join-Path $sWork 'backups') -Filter 'gwh-sitemap-before-*.js' -ErrorAction SilentlyContinue).Count -eq 1) 'sitemap live: the old code is kept'
        Check (-not (SLast).Contains($sVer)) 'sitemap live: no version id in the report'
        Check ((Run-S @('-Step', 'remove-preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ SITEMAP LIVE')) -eq 1 -and (SCount 'delete gwh-sitemap-preview') -eq 0) 'sitemap remove-preview with the live phrase: nothing deleted'
        Check ((Run-S @('-Step', 'remove-preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ SITEMAP REMOVE PREVIEW')) -eq 0 -and (SCount 'delete gwh-sitemap-preview') -eq 1) 'sitemap remove-preview: deletes the test Worker once'
        Check (-not ((SCalls) -match 'delete gwh-sitemap(\s|$)')) 'sitemap remove-preview: the live Worker is never named'
        Check (@(Get-ChildItem -LiteralPath $sWork -Directory -Filter 'empty-for-delete-*' -ErrorAction SilentlyContinue).Count -eq 0) 'sitemap remove-preview: the empty folder is removed afterwards'
        Check ((Run-S @('-Step', 'remove-preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ SITEMAP REMOVE PREVIEW')) -eq 0 -and (SLast).Contains('δεν υπάρχει ήδη')) 'sitemap remove-preview twice: already gone is fine'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 12. gw-old-workers.ps1 (which old Workers can go) with a fake wrangler and fake Cloudflare answers (Windows only)
if ($isWin) {
    Write-Host 'gw-old-workers.ps1 (fake wrangler and fake Cloudflare)'
    $oTool = Join-Path (Join-Path $repo 'tools') 'gw-old-workers.ps1'
    $oState = Join-Path $work 'gwo-state'
    $oBin = Join-Path $work 'gwo-bin'
    $oWork = Join-Path $work 'gwo-work'
    $oOut = Join-Path $work 'gwo-out'
    New-Item -ItemType Directory -Path $oState, $oBin -Force | Out-Null
    $oToken = 'tok-SECRET-never-shown-' + [guid]::NewGuid().ToString('N').Substring(0, 6)
    $oNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /C:"auth token" >nul && goto token',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        'exit /b 0',
        ':token',
        ('echo {"type":"oauth","token":"' + $oToken + '"}'),
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $oBin 'npx.cmd'), $oNpx + "`r`n", [System.Text.Encoding]::ASCII)
    # Fake Cloudflare: 2 old Workers safe, 1 used by the Hub, 1 with its own domain, the other 5 already gone.
    $A = 'acc1'
    $ok = { param($r) @{ success = $true; result = $r; result_info = @{ total_pages = 1 } } }
    $fake = @{}
    $fake['GET /accounts?page=1&per_page=50'] = & $ok @(@{ id = $A; name = 'Gear World' })
    $scripts = @('gear-world-hub', 'gwh-sitemap', 'construction-gear-uk', 'gw-ml-isolated-hub-test', 'gw-ml-isolated-client-test', 'constraction-gear-uk', 'construction-gear-uk-preview')
    $fake["GET /accounts/$A/workers/scripts?page=1&per_page=50"] = & $ok @($scripts | ForEach-Object { @{ id = $_ } })
    $fake["GET /accounts/$A/workers/subdomain"] = & $ok @{ subdomain = 'example' }
    $fake["GET /accounts/$A/workers/domains?page=1&per_page=50"] = & $ok @(@{ hostname = 'gearworldhub.com'; service = 'gear-world-hub' }, @{ hostname = 'old.example.com'; service = 'constraction-gear-uk' })
    $fake['GET /zones?page=1&per_page=50'] = & $ok @()
    $fake["GET /accounts/$A/storage/kv/namespaces?page=1&per_page=50"] = & $ok @()
    $fake["GET /accounts/$A/queues?page=1&per_page=50"] = & $ok @()
    $fake["GET /accounts/$A/pages/projects?page=1&per_page=50"] = & $ok @()
    foreach ($s in $scripts) {
        $bindings = @()
        if ($s -eq 'gear-world-hub') { $bindings = @(@{ type = 'service'; name = 'HELPER'; service = 'gw-ml-isolated-client-test' }) }
        $fake["GET /accounts/$A/workers/scripts/$s/settings"] = & $ok @{ bindings = $bindings; tail_consumers = @() }
        $fake["GET /accounts/$A/workers/scripts/$s/subdomain"] = & $ok @{ enabled = $true }
        $fake["GET /accounts/$A/workers/scripts/$s/schedules"] = & $ok @{ schedules = @() }
        $fake["GET /accounts/$A/workers/scripts/$s/deployments"] = & $ok @{ deployments = @(@{ created_on = '2026-10-11T17:45:10Z' }) }
        $fake["GET /accounts/$A/workers/scripts/$s/references"] = & $ok @{ services = @{ incoming = @() }; durable_objects = @(); dispatch_outbounds = @() }
        $fake["GET /accounts/$A/workers/tails/by-consumer/$s"] = & $ok @()
        $fake["GET /accounts/$A/workers/scripts/$s/content/v2"] = @{ success = $true; raw_text = ('// code of ' + $s); type = 'application/javascript' }
        $fake["DELETE /accounts/$A/workers/scripts/$s" + '?force=false'] = & $ok $null
    }
    $oFake = Join-Path $oState 'fake-cloudflare.json'
    [System.IO.File]::WriteAllText($oFake, ($fake | ConvertTo-Json -Depth 10), (New-Object System.Text.UTF8Encoding($false)))
    $oldPath = $env:PATH
    $env:PATH = $oBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $oState
    $env:GW_CF_FAKE = $oFake
    function Run-O([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $oTool, '-WorkDir', $oWork, '-OutDir', $oOut, '-SkipInstall', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function OLast { return [System.IO.File]::ReadAllText((@(Get-ChildItem -LiteralPath $oOut -Filter 'GW_OLD_WORKERS_*.txt' | Sort-Object LastWriteTime, Name | Select-Object -Last 1)[0]).FullName) }
    function OBackups { return @(Get-ChildItem -LiteralPath (Join-Path $oWork 'backups') -Recurse -File -ErrorAction SilentlyContinue) }
    try {
        Check ((Run-O @('-Step', 'check')) -eq 0) 'old workers check: exit 0'
        $r = OLast
        Check ($r.Contains('gw-ml-isolated-hub-test') -and ([regex]::Matches($r, 'ΑΣΦΑΛΕΣ ΝΑ ΣΒΗΣΤΕΙ')).Count -eq 2 -and ([regex]::Matches($r, '🟡 ΜΕΝΕΙ')).Count -eq 2 -and ([regex]::Matches($r, 'ΔΕΝ ΥΠΑΡΧΕΙ ΗΔΗ')).Count -eq 5) 'old workers check: 2 safe, 2 stay, 5 already gone'
        Check ($r.Contains('τον χρησιμοποιεί: gear-world-hub') -and $r.Contains('old.example.com') -and $r.Contains('Ασφαλείς να σβηστούν: 2 από 9')) 'old workers check: says who uses a Worker and which domain points to it'
        Check (-not $r.Contains($oToken) -and -not $r.Contains('tok-SECRET')) 'old workers check: the Cloudflare login is never in the report'
        Check ((OBackups).Count -eq 0) 'old workers check: nothing saved, nothing deleted'
        Check ((Run-O @('-Step', 'delete')) -eq 0 -and (OBackups).Count -eq 0 -and -not (OLast).Contains('Σβήστηκε')) 'old workers delete without -Apply: nothing changes'
        Check ((Run-O @('-Step', 'delete', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB PHOTO LIVE')) -eq 1 -and (OBackups).Count -eq 0) 'old workers delete with the wrong phrase: nothing changes'
        Check ((Run-O @('-Step', 'check', '-Only', 'gwh-sitemap')) -eq 2) 'old workers: gwh-sitemap can never be touched'
        Check ((Run-O @('-Step', 'delete', '-Only', 'gear-world-hub', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΔΙΑΓΡΑΦΗ ΠΑΛΙΩΝ WORKERS')) -eq 2 -and (OBackups).Count -eq 0) 'old workers: a live Worker can never be deleted'
        Check ((Run-O @('-Step', 'delete', '-Only', 'gw-ml-isolated-client-test', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΔΙΑΓΡΑΦΗ ΠΑΛΙΩΝ WORKERS')) -eq 0 -and (OLast).Contains('Τίποτα να σβήσω') -and (OBackups).Count -eq 0) 'old workers: a Worker that the Hub uses is not deleted'
        Check ((Run-O @('-Step', 'delete', '-Apply', '-Approve', 'egkrino diagrafi palion workers')) -eq 1) 'old workers: the phrase must be the Greek one'
        Check ((Run-O @('-Step', 'delete', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΔΙΑΓΡΑΦΗ ΠΑΛΙΩΝ WORKERS')) -eq 0) 'old workers delete with approval: exit 0'
        $r = OLast
        Check ($r.Contains('Σβήστηκε: gw-ml-isolated-hub-test') -and $r.Contains('Σβήστηκε: construction-gear-uk-preview') -and -not $r.Contains('Σβήστηκε: gw-ml-isolated-client-test') -and -not $r.Contains('Σβήστηκε: constraction-gear-uk')) 'old workers delete: only the 2 safe ones'
        $saved = @(OBackups | ForEach-Object { $_.Name })
        Check (($saved -contains 'gw-ml-isolated-hub-test-code.js') -and ($saved -contains 'gw-ml-isolated-hub-test-settings.json') -and ($saved -contains 'construction-gear-uk-preview-code.js') -and ($saved -contains 'README.txt') -and -not ($saved -contains 'gw-ml-isolated-client-test-code.js')) 'old workers delete: a backup of each one first'
        Check (-not $r.Contains($oToken) -and -not ((Get-Content -Raw -LiteralPath (Join-Path $oState 'calls.log')).Contains($oToken))) 'old workers delete: the login is never written anywhere'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
        Remove-Item Env:\GW_CF_FAKE -ErrorAction SilentlyContinue
    }
}

# 13. poster-setup.ps1 and poster-stats.ps1 (poster QR scans, lessons L76) with a fake wrangler, fake site tools and a
#     fake hub folder (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'poster-setup.ps1 and poster-stats.ps1 (fake wrangler and fake site tools)'
    $qTool = Join-Path (Join-Path $repo 'tools') 'poster-setup.ps1'
    $qStats = Join-Path (Join-Path $repo 'tools') 'poster-stats.ps1'
    $qHome = Join-Path $work 'pst-home'
    $qState = Join-Path $work 'pst-state'
    $qBin = Join-Path $work 'pst-bin'
    $qTools = Join-Path $work 'pst-tools'
    $qOut = Join-Path $qHome 'gear-world-reports'
    $qHub = Join-Path $qHome 'gear-world-hub'
    $qWork = Join-Path $qHome 'gear-world-posters'
    New-Item -ItemType Directory -Path $qState, $qBin, $qTools, $qHub -Force | Out-Null
    $qDb = [guid]::NewGuid().ToString()
    $qOtherDb = [guid]::NewGuid().ToString()
    $qVer = [guid]::NewGuid().ToString()
    $qVer2 = [guid]::NewGuid().ToString()
    # The live configs of the 4 new sites on the "PC" (as their d1/domain steps write them)
    $qPc = @{ 'sporty-gear-world' = 'sportygearworld.com'; 'technology-gear-world' = 'technologygearworld.com'; 'car-gear-world' = 'cargearworld.com'; 'travel-gear-world' = 'travelgearworld.com' }
    foreach ($k in $qPc.Keys) {
        New-Item -ItemType Directory -Path (Join-Path $qHome $k) -Force | Out-Null
        Write-Utf8 (Join-Path (Join-Path $qHome $k) 'wrangler.jsonc') ("// $k`r`n{`r`n  `"name`": `"$k`",`r`n  `"main`": `"worker.js`",`r`n  `"d1_databases`": [{ `"binding`": `"DB`", `"database_name`": `"$k`", `"database_id`": `"$qOtherDb`" }],`r`n  `"ai`": { `"binding`": `"AI`" },`r`n  `"observability`": { `"enabled`": true },`r`n  `"routes`": [{ `"pattern`": `"$($qPc[$k])`", `"custom_domain`": true }]`r`n}`r`n")
    }
    # The fake hub runs the version before the change: the repo files, but worker.js has one more line and there is no
    # poster-scan.js yet. The test baseline lists the fake hub exactly as it is.
    $qRepoHub = Join-Path (Join-Path $repo 'sites') 'gwh'
    Write-Utf8 (Join-Path $qHub 'wrangler.toml') ("name = `"gear-world-hub`"`r`nmain = `"worker.js`"`r`n`r`n[[d1_databases]]`r`nbinding = `"gear_world_registry`"`r`ndatabase_name = `"gear-world-registry`"`r`ndatabase_id = `"$qOtherDb`"`r`n")
    foreach ($n in @('worker.js', 'photo-search.js')) { Copy-Item -LiteralPath (Join-Path $qRepoHub $n) -Destination (Join-Path $qHub $n) -Force }
    [System.IO.File]::AppendAllText((Join-Path $qHub 'worker.js'), "`n// before the poster scans`n")
    Copy-Item -LiteralPath (Join-Path $qRepoHub 'public') -Destination $qHub -Recurse -Force
    $qPub = Join-Path $qHub 'public'
    $qBase = Join-Path $work 'pst-baseline.txt'
    $bl = @('# test baseline', '# version: test hub before posters', '# path | bytes | sha256 | kind')
    $qRels = @('worker.js', 'photo-search.js') + @(Get-ChildItem -LiteralPath $qPub -Recurse -File | Sort-Object FullName | ForEach-Object { 'public/' + $_.FullName.Substring($qPub.Length).TrimStart('\', '/').Replace('\', '/') })
    foreach ($rel in $qRels) {
        $f = Join-Path $qHub ($rel.Replace('/', '\'))
        $bl += ('{0} | {1} | {2} | file' -f $rel, (Get-Item -LiteralPath $f).Length, (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash.ToLowerInvariant())
    }
    Write-Utf8 $qBase (($bl -join "`n") + "`n")
    # Fake site tools: they write down how they were called, and fail when their flag file is there.
    $fakeTool = @(
        'param([string]$Step, [switch]$Apply, [string]$Approve, [string]$OutDir, [switch]$NoClipboard, [switch]$SkipInstall, [switch]$NoHttpCheck)',
        '$name = [System.IO.Path]::GetFileNameWithoutExtension($PSCommandPath)',
        'Add-Content -LiteralPath (Join-Path $env:GW_FAKE_STATE ''sites.log'') -Value (''{0} {1} {2} {3}'' -f $name, $Step, [bool]$Apply, $Approve)',
        'if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }',
        'Set-Content -LiteralPath (Join-Path $OutDir ($name + ''-fake-report.txt'')) -Value (''fake report of '' + $name)',
        'if (Test-Path -LiteralPath (Join-Path $env:GW_FAKE_STATE (''fail-'' + $name + ''.flag''))) { exit 9 }',
        'exit 0'
    ) -join "`r`n"
    foreach ($t in @('sgw-cloudflare', 'tgw-cloudflare', 'agw-cloudflare', 'vgw-cloudflare', 'cgw-engine', 'mgw-engine', 'wgw-engine', 'kgw-engine', 'hgw-engine', 'ggw-engine')) {
        [System.IO.File]::WriteAllText((Join-Path $qTools ($t + '.ps1')), $fakeTool + "`r`n", [System.Text.Encoding]::ASCII)
    }
    $qNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /L /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /L /C:"DELETE FROM" >nul && goto delete',
        'echo %* | findstr /L /C:"BETWEEN" >nul && goto stats',
        'echo %* | findstr /L /C:"sqlite_master" >nul && goto table',
        'echo %* | findstr /L /C:"COALESCE" >nul && goto others',
        'echo %* | findstr /L /C:"ORDER BY day, site" >nul && goto testrows',
        'echo %* | findstr /L /C:"ORDER BY day, campaign, site" >nul && goto allrows',
        'echo %* | findstr /L /C:"AS n FROM poster_scans" >nul && goto left',
        'echo %* | findstr /L /C:"migrations apply" >nul && goto ok',
        'echo %* | findstr /L /C:"d1 create" >nul && goto create',
        'echo %* | findstr /L /C:"d1 list" >nul && goto list',
        'echo %* | findstr /L /C:"deployments list" >nul && goto deployments',
        'echo %* | findstr /L /C:" deploy" >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        'exit /b 0',
        ':ok',
        'echo done',
        'exit /b 0',
        ':create',
        'echo created > "%GW_FAKE_STATE%\db.flag"',
        'echo Created your new D1 database.',
        'exit /b 0',
        ':list',
        ('if exist "%GW_FAKE_STATE%\db.flag" echo [{"uuid":"' + $qDb + '","name":"gear-world-posters"},{"uuid":"' + $qOtherDb + '","name":"kids-gear-world"}]'),
        ('if not exist "%GW_FAKE_STATE%\db.flag" echo [{"uuid":"' + $qOtherDb + '","name":"kids-gear-world"}]'),
        'exit /b 0',
        ':table',
        'echo [{"results":[{"name":"poster_scans"}],"success":true}]',
        'exit /b 0',
        ':others',
        'echo [{"results":[{"n":5,"s":17}],"success":true}]',
        'exit /b 0',
        ':testrows',
        'if exist "%GW_FAKE_STATE%\rows.flag" echo [{"results":[{"day":"2026-10-27","campaign":"poster-test","site":"kgw","scans":1},{"day":"2026-10-27","campaign":"poster-test","site":"hub","scans":2}],"success":true}]',
        'if not exist "%GW_FAKE_STATE%\rows.flag" echo [{"results":[],"success":true}]',
        'exit /b 0',
        ':left',
        'echo [{"results":[{"n":0}],"success":true}]',
        'exit /b 0',
        ':allrows',
        'echo [{"results":[{"day":"2026-11-01","campaign":"other","site":"hub","scans":1},{"day":"2026-11-04","campaign":"other","site":"cgw","scans":2},{"day":"2026-11-04","campaign":"poster-a","site":"zgw","scans":4}],"success":true}]',
        'exit /b 0',
        ':delete',
        'del "%GW_FAKE_STATE%\rows.flag" 2>nul',
        'echo deleted',
        'exit /b 0',
        ':stats',
        'echo [{"results":[{"day":"2026-10-26","campaign":"poster-a","site":"cgw","scans":3},{"day":"2026-10-27","campaign":"poster-a","site":"cgw","scans":2},{"day":"2026-10-27","campaign":"poster10","site":"hub","scans":200},{"day":"2026-10-27","campaign":"other","site":"sgw","scans":1}],"success":true}]',
        'exit /b 0',
        ':deployments',
        'echo %* | findstr /L /C:"gear-world-posters" >nul && goto counterdep',
        ('echo Version(s):  (100%%) ' + $qVer),
        'exit /b 0',
        ':counterdep',
        'if not exist "%GW_FAKE_STATE%\counter.flag" goto nocounter',
        ('if exist "%GW_FAKE_STATE%\verB.flag" echo Version(s):  (100%%) ' + $qVer2),
        ('if not exist "%GW_FAKE_STATE%\verB.flag" echo Version(s):  (100%%) ' + $qVer),
        'exit /b 0',
        ':nocounter',
        'echo X [ERROR] This Worker does not exist on your account. [code: 10007]',
        'exit /b 1',
        ':toggle',
        'if exist "%GW_FAKE_STATE%\verB.flag" (del "%GW_FAKE_STATE%\verB.flag") else (echo b> "%GW_FAKE_STATE%\verB.flag")',
        'exit /b 0',
        ':deploy',
        'echo %* | findstr /L /C:"posters" >nul && echo up > "%GW_FAKE_STATE%\counter.flag"',
        'echo %* | findstr /L /C:"posters" >nul && call :toggle',
        'echo %* | findstr /L /C:"gear-world-hub" >nul && if exist "%GW_FAKE_STATE%\hubfail.flag" goto deployfail',
        'echo Uploaded',
        'exit /b 0',
        ':deployfail',
        'echo X [ERROR] A request to the Cloudflare API failed. Something else. [code: 10021]',
        'exit /b 1'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $qBin 'npx.cmd'), $qNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $qBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $qState
    $qCalls = Join-Path $qState 'calls.log'
    $qSites = Join-Path $qState 'sites.log'
    function Run-Q([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $qTool, '-PcHome', $qHome, '-BaselineFile', $qBase, '-SiteToolDir', $qTools, '-SkipInstall', '-NoClipboard', '-NoHttpCheck') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function QText([string]$p) { if (Test-Path -LiteralPath $p) { return [System.IO.File]::ReadAllText($p) } else { return '' } }
    function QCount([string]$pattern) { return ([regex]::Matches((QText $qCalls), $pattern)).Count }
    function QLast([string]$filter) {
        $f = @(Get-ChildItem -LiteralPath $qOut -Filter $filter -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($f.Count -eq 0) { return '' }
        return [System.IO.File]::ReadAllText($f[0].FullName)
    }
    function QPcHash { $s = ''; foreach ($k in ($qPc.Keys | Sort-Object)) { $s += (Get-FileHash -LiteralPath (Join-Path (Join-Path $qHome $k) 'wrangler.jsonc') -Algorithm SHA256).Hash }; return $s }
    $qHubBefore = Get-TreeHash $qHub
    $qPcBefore = QPcHash
    try {
        # check: reads only
        Check ((Run-Q @('-Step', 'check')) -eq 0) 'posters check: exit 0'
        $r = QLast 'POSTER_SETUP_CHECK_*.txt'
        Check ($r.Contains('Αποτέλεσμα: ΕΝΤΑΞΕΙ') -and $r.Contains('δεν υπάρχει ακόμα') -and $r.Contains('POSTERS: θα μπει') -and $r.Contains('worker.js, poster-scan.js')) 'posters check: ready, the database and the counter are new, the Hub plan is worker.js and poster-scan.js'
        Check ((QCount 'd1 create|migrations apply| deploy ') -eq 0 -and (QPcHash) -eq $qPcBefore -and (Get-TreeHash $qHub) -eq $qHubBefore -and -not (Test-Path -LiteralPath $qSites)) 'posters check: nothing made, deployed or written, no site tool run'
        Check (-not $r.Contains($qVer) -and -not $r.Contains($qOtherDb)) 'posters check: no version or database id in the report'
        # apply without -Apply, with the wrong phrase, with a missing PC config: nothing changes
        Check ((Run-Q @('-Step', 'apply')) -eq 0 -and (QCount 'd1 create| deploy ') -eq 0 -and (QPcHash) -eq $qPcBefore) 'posters apply without -Apply: nothing changes'
        Check ((Run-Q @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ POSTER CLEANUP')) -eq 1 -and (QCount 'd1 create| deploy ') -eq 0 -and (QPcHash) -eq $qPcBefore -and -not (Test-Path -LiteralPath $qSites)) 'posters apply with the wrong phrase: nothing changes'
        $qMove = Join-Path (Join-Path $qHome 'car-gear-world') 'wrangler.jsonc'
        Move-Item -LiteralPath $qMove -Destination ($qMove + '.away') -Force
        Check ((Run-Q @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ POSTER STATS')) -eq 8 -and (QCount 'd1 create| deploy ') -eq 0) 'posters apply: a missing PC config stops before any change (exit 8)'
        Check ((QLast 'POSTER_SETUP_APPLY_*.txt').Contains('car-gear-world')) 'posters apply: the missing config is named'
        Move-Item -LiteralPath ($qMove + '.away') -Destination $qMove -Force
        # a failing site tool: stops there, the next sites and the Hub are not touched
        Write-Utf8 (Join-Path $qState 'fail-kgw-engine.flag') 'fail'
        Check ((Run-Q @('-Step', 'apply', '-Apply', '-Approve', 'egkrino poster stats')) -eq 12) 'posters apply: a failing site update stops the run (exit 12)'
        $s = QText $qSites
        Check ($s.Contains('kgw-engine update True EGKRINO KGW UPDATE') -and -not $s.Contains('hgw-engine') -and -not $s.Contains('ggw-engine') -and (QCount 'gear-world-hub\\wrangler.toml') -eq 0) 'posters apply: after the failing site, no other site and no Hub deploy'
        Check ((Get-TreeHash $qHub) -eq $qHubBefore) 'posters apply: the Hub folder is untouched when a site fails'
        Remove-Item -LiteralPath (Join-Path $qState 'fail-kgw-engine.flag') -Force
        # a failing Hub deploy (after the 10 sites): the hub folder goes back as it was
        Remove-Item -LiteralPath $qSites -Force -ErrorAction SilentlyContinue
        $hubDeploys = QCount 'deploy --config "[^"]*gear-world-hub\\wrangler\.toml"'
        Write-Utf8 (Join-Path $qState 'hubfail.flag') 'fail'
        Check ((Run-Q @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ POSTER STATS')) -eq 9) 'posters apply: a failing Hub deploy stops (exit 9)'
        Check (@((QText $qSites) -split "`r?`n" | Where-Object { $_ }).Count -eq 10 -and (QCount 'deploy --config "[^"]*gear-world-hub\\wrangler\.toml"') -eq ($hubDeploys + 1)) 'posters apply: the Hub deploy came after the 10 sites, and failed once'
        Check ((Get-TreeHash $qHub) -eq $qHubBefore) 'posters apply: after a failing Hub deploy the hub folder (and its wrangler.toml) is back as it was'
        Remove-Item -LiteralPath (Join-Path $qState 'hubfail.flag') -Force
        # the full run
        Remove-Item -LiteralPath $qSites -Force -ErrorAction SilentlyContinue
        $before = QCount 'd1 create'
        Check ((Run-Q @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ POSTER STATS')) -eq 0) 'posters apply with approval: exit 0'
        Check ((QCount 'd1 create') -eq $before) 'posters apply: the database made in an earlier run is not made again'
        $order = @((QText $qSites) -split "`r?`n" | Where-Object { $_ } | ForEach-Object { ($_ -split ' ')[0] })
        Check (($order -join ',') -eq 'sgw-cloudflare,tgw-cloudflare,agw-cloudflare,vgw-cloudflare,cgw-engine,mgw-engine,wgw-engine,kgw-engine,hgw-engine,ggw-engine') 'posters apply: the 10 sites in order, SGW first'
        Check (@((QText $qSites) -split "`r?`n" | Where-Object { $_ -and $_ -notmatch ' update True EGKRINO [A-Z]{3} UPDATE$' }).Count -eq 0) 'posters apply: every site with its own update step and phrase'
        $c = QText $qCalls
        Check ($c.LastIndexOf('migrations apply gear-world-posters --remote') -lt $c.LastIndexOf('sites\posters\wrangler.jsonc') -and $c.LastIndexOf('sites\posters\wrangler.jsonc') -lt $c.LastIndexOf('gear-world-hub\wrangler.toml')) 'posters apply: table, then the counter Worker, then (after the sites) the Hub'
        foreach ($k in $qPc.Keys) {
            $t = QText (Join-Path (Join-Path $qHome $k) 'wrangler.jsonc')
            Check (([regex]::Matches($t, '"POSTERS"')).Count -eq 1 -and $t.Contains($qOtherDb) -and $t.Contains('"routes"')) ('posters apply: POSTERS once in the PC config of ' + $k + ', the rest kept')
        }
        $ht = QText (Join-Path $qHub 'wrangler.toml')
        Check (([regex]::Matches($ht, 'binding = "POSTERS"')).Count -eq 1 -and $ht.Contains('service = "gear-world-posters"') -and $ht.Contains($qOtherDb)) 'posters apply: POSTERS once in the Hub wrangler.toml'
        Check ((Get-FileHash -LiteralPath (Join-Path $qHub 'worker.js')).Hash -eq (Get-FileHash -LiteralPath (Join-Path $qRepoHub 'worker.js')).Hash -and (Get-FileHash -LiteralPath (Join-Path $qHub 'poster-scan.js')).Hash -eq (Get-FileHash -LiteralPath (Join-Path $qRepoHub 'poster-scan.js')).Hash) 'posters apply: the new worker.js and poster-scan.js in the Hub folder'
        # one backup folder per run that got past the checks (the run with the failing site, the failing Hub, the full run)
        $bks = @(Get-ChildItem -LiteralPath (Join-Path $qWork 'backups') -Directory -Filter 'before-poster-stats-*' | Sort-Object Name)
        Check ($bks.Count -eq 3) 'posters apply: a backup folder for every run that changed something'
        if ($bks.Count -ge 1) {
            $bk = $bks[$bks.Count - 1].FullName
            $rb = QText (Join-Path $bk 'rollback.txt')
            Check ($rb.Contains('rollback ' + $qVer + ' --name sporty-gear-world') -and $rb.Contains('--name construction-gear-uk') -and $rb.Contains('--name gear-world-hub')) 'posters apply: the rollback note has the live versions of the sites and the Hub'
            Check ((Test-Path -LiteralPath (Join-Path $bk 'car-gear-world.wrangler.jsonc')) -and (Test-Path -LiteralPath (Join-Path $bk 'gear-world-hub.wrangler.toml')) -and (Test-Path -LiteralPath (Join-Path $bk 'gear-world-hub-folder.zip'))) 'posters apply: copies of the PC configs and a zip of the Hub folder'
            Check (-not (QText (Join-Path $bks[0].FullName 'car-gear-world.wrangler.jsonc')).Contains('POSTERS') -and -not (QText (Join-Path $bk 'gear-world-hub.wrangler.toml')).Contains('POSTERS')) 'posters apply: the copies are from before the change'
        }
        Check ((QText (Join-Path $qWork 'wrangler.jsonc')).Contains($qDb)) 'posters apply: the counter config on the PC has the database id'
        $r = QLast 'POSTER_SETUP_APPLY_*.txt'
        Check ($r.Contains('ΕΤΟΙΜΟ') -and $r.Contains('poster-scan.js | ') -and -not $r.Contains($qDb) -and -not $r.Contains($qVer)) 'posters apply: report ready, with the Hub baseline lines, no database or version id'
        # running it again is safe
        Check ((Run-Q @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ POSTER STATS')) -eq 0) 'posters apply again: exit 0'
        Check (([regex]::Matches((QText (Join-Path (Join-Path $qHome 'sporty-gear-world') 'wrangler.jsonc')), '"POSTERS"')).Count -eq 1 -and ([regex]::Matches((QText (Join-Path $qHub 'wrangler.toml')), 'binding = "POSTERS"')).Count -eq 1) 'posters apply again: POSTERS still once'
        # test-cleanup: only the poster-test rows, after a file that can put them back
        Write-Utf8 (Join-Path $qState 'rows.flag') 'rows'
        Check ((Run-Q @('-Step', 'test-cleanup')) -eq 0 -and (QCount 'DELETE FROM') -eq 0) 'posters test-cleanup without -Apply: nothing deleted'
        Check ((QLast 'POSTER_SETUP_TEST-CLEANUP_*.txt').Contains('Δοκιμαστικές γραμμές (poster-test): 2, με 3 μετρήσεις')) 'posters test-cleanup: the test rows are listed'
        Check ((Run-Q @('-Step', 'test-cleanup', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ POSTER STATS')) -eq 1 -and (QCount 'DELETE FROM') -eq 0) 'posters test-cleanup with the wrong phrase: nothing deleted'
        Check ((Run-Q @('-Step', 'test-cleanup', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ POSTER CLEANUP')) -eq 0 -and (QCount "DELETE FROM poster_scans WHERE campaign = 'poster-test'") -eq 1) 'posters test-cleanup with approval: one DELETE of the test rows only'
        $undo = @(Get-ChildItem -LiteralPath (Join-Path $qWork 'backups') -Filter 'poster-test-rows-*.sql' | Select-Object -Last 1)
        Check ($undo.Count -eq 1 -and ([regex]::Matches((QText $undo[0].FullName), 'INSERT INTO poster_scans')).Count -eq 2) 'posters test-cleanup: the file to put them back has the 2 rows'
        Check ((QLast 'POSTER_SETUP_TEST-CLEANUP_*.txt').Contains('Δοκιμαστικές γραμμές τώρα: 0: ΕΝΤΑΞΕΙ')) 'posters test-cleanup: 0 test rows left'
        # counter (lessons L95): only the counter Worker, after a rollback note and a copy of every row
        $cDeploys = QCount 'sites\\posters\\wrangler\.jsonc'
        $cHub = QCount 'gear-world-hub\\wrangler\.toml'
        $cPc = QPcHash
        Remove-Item -LiteralPath $qSites -Force -ErrorAction SilentlyContinue
        Check ((Run-Q @('-Step', 'counter')) -eq 0) 'posters counter without -Apply: exit 0'
        $r = QLast 'POSTER_SETUP_COUNTER_*.txt'
        Check ($r.Contains('sgw,bgw,pgw,zgw') -and $r.Contains('poster-hub,poster13,poster-cgw') -and $r.Contains('3 γραμμές, 7 σαρώσεις') -and $r.Contains('Μόνο έλεγχος')) 'posters counter check: the new sites and posters, the rows now, nothing changed'
        Check ((QCount 'sites\\posters\\wrangler\.jsonc') -eq $cDeploys -and @(Get-ChildItem -LiteralPath (Join-Path $qWork 'backups') -Directory -Filter 'before-poster-counter-*' -ErrorAction SilentlyContinue).Count -eq 0) 'posters counter check: no deploy, no backup'
        Check ((Run-Q @('-Step', 'counter', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ POSTER STATS')) -eq 1 -and (QCount 'sites\\posters\\wrangler\.jsonc') -eq $cDeploys) 'posters counter with the wrong phrase: no deploy'
        Check ((Run-Q @('-Step', 'counter', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ POSTER COUNTER')) -eq 0) 'posters counter with approval: exit 0'
        Check ((QCount 'sites\\posters\\wrangler\.jsonc') -eq ($cDeploys + 1) -and (QCount 'gear-world-hub\\wrangler\.toml') -eq $cHub -and -not (Test-Path -LiteralPath $qSites) -and (QPcHash) -eq $cPc) 'posters counter: one deploy of the counter only; no site tool, no Hub deploy, the PC configs as they were'
        $cb = @(Get-ChildItem -LiteralPath (Join-Path $qWork 'backups') -Directory -Filter 'before-poster-counter-*' | Sort-Object Name | Select-Object -Last 1)
        Check ($cb.Count -eq 1) 'posters counter: a backup folder'
        if ($cb.Count -eq 1) {
            $rb = QText (Join-Path $cb[0].FullName 'rollback.txt')
            $dump = QText (Join-Path $cb[0].FullName 'poster-scans.sql')
            Check ($rb.Contains('--name gear-world-posters') -and ($rb.Contains('rollback ' + $qVer + ' ') -or $rb.Contains('rollback ' + $qVer2 + ' '))) 'posters counter: the rollback note has the live version from before'
            Check (([regex]::Matches($dump, 'INSERT INTO poster_scans')).Count -eq 3 -and $dump.Contains("'2026-11-04', 'poster-a', 'zgw', 4")) 'posters counter: every row saved first, in a file that puts them back'
        }
        $r = QLast 'POSTER_SETUP_COUNTER_*.txt'
        Check ($r.Contains('ΕΤΟΙΜΟ') -and $r.Contains('νέα ζωντανή έκδοση: ΕΝΤΑΞΕΙ') -and $r.Contains('καμία δεν χάθηκε') -and -not $r.Contains($qVer) -and -not $r.Contains($qVer2) -and -not $r.Contains($qDb)) 'posters counter: ready, new version, rows all there, no ids in the report'
        # poster-stats: read-only matrix
        & $exe -NoProfile -ExecutionPolicy Bypass -File $qStats -Days 30 -WorkDir $qWork -OutDir $qOut -SkipInstall -NoClipboard | Out-Null
        Check ($LASTEXITCODE -eq 0) 'poster-stats: exit 0'
        $r = QLast 'POSTER_STATS_*.txt'
        Check ($r.Contains('Σύνολο: 206 σαρώσεις') -and $r.Contains('HUB') -and $r.Contains('SGW') -and $r.Contains('2026-10-27')) 'poster-stats: total, site columns and days'
        Check ($r -match '(?m)^poster-a\s+0\s+5\s' -and $r -match '(?m)^poster10\s+200\s') 'poster-stats: poster x site cells'
        Check ($r.Contains('έφτασε το όριο των 200') -and $r.Contains('2026-10-27 poster10 HUB')) 'poster-stats: the daily cap is pointed out'
        Check ((QCount 'BETWEEN') -ge 1 -and -not ((QText $qCalls) -match 'INSERT|UPDATE poster')) 'poster-stats: only reads'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 14. seasonal-sites.ps1 (seasonal banners on the deals pages of the 10 sites) with fake site tools (Windows only)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'seasonal-sites.ps1 (fake site tools)'
    $zTool = Join-Path (Join-Path $repo 'tools') 'seasonal-sites.ps1'
    $zState = Join-Path $work 'ssn-state'
    $zTools = Join-Path $work 'ssn-tools'
    $zOut = Join-Path $work 'ssn-reports'
    New-Item -ItemType Directory -Path $zState, $zTools -Force | Out-Null
    # Fake site tools: they write down how they were called, and fail when their flag file is there.
    $zFake = @(
        'param([string]$Step, [switch]$Apply, [string]$Approve, [string]$OutDir, [switch]$NoClipboard, [switch]$SkipInstall, [switch]$NoHttpCheck)',
        '$name = [System.IO.Path]::GetFileNameWithoutExtension($PSCommandPath)',
        'Add-Content -LiteralPath (Join-Path $env:GW_FAKE_STATE ''sites.log'') -Value (''{0} {1} {2} {3}'' -f $name, $Step, [bool]$Apply, $Approve)',
        'if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }',
        'Set-Content -LiteralPath (Join-Path $OutDir ($name + ''-fake-report.txt'')) -Value (''fake report of '' + $name)',
        'if (Test-Path -LiteralPath (Join-Path $env:GW_FAKE_STATE (''fail-'' + $name + ''.flag''))) { exit 9 }',
        'exit 0'
    ) -join "`r`n"
    $zNames = @('sgw-cloudflare', 'tgw-cloudflare', 'agw-cloudflare', 'vgw-cloudflare', 'cgw-engine', 'mgw-engine', 'wgw-engine', 'kgw-engine', 'hgw-engine', 'ggw-engine')
    foreach ($t in $zNames) { [System.IO.File]::WriteAllText((Join-Path $zTools ($t + '.ps1')), $zFake + "`r`n", [System.Text.Encoding]::ASCII) }
    $env:GW_FAKE_STATE = $zState
    $zSites = Join-Path $zState 'sites.log'
    function Run-Z([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $zTool, '-OutDir', $zOut, '-SiteToolDir', $zTools, '-SkipInstall', '-NoClipboard', '-NoHttpCheck') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function ZText([string]$p) { if (Test-Path -LiteralPath $p) { return [System.IO.File]::ReadAllText($p) } else { return '' } }
    function ZLast([string]$filter) {
        $f = @(Get-ChildItem -LiteralPath $zOut -Filter $filter -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($f.Count -eq 0) { return '' }
        return [System.IO.File]::ReadAllText($f[0].FullName)
    }
    try {
        # check: reads only, today's season comes from src/lib/seasons.js
        Check ((Run-Z @('-Step', 'check')) -eq 0) 'seasonal check: exit 0'
        $r = ZLast 'SEASONAL_SITES_CHECK_*.txt'
        Check ($r -match 'Εποχή σήμερα: (halloween|black-friday|christmas) \(\d{4}-\d{2}-\d{2} έως \d{4}-\d{2}-\d{2}\)|Εποχή σήμερα: καμία') 'seasonal check: today''s season from the engine'
        Check ($r.Contains('ΕΓΚΡΙΝΩ SEASONAL BANNERS') -and $r.Contains('ΔΕΝ αλλάζουν') -and $r.Contains('gwh-sitemap') -and $r.Contains('μόνο έλεγχος, δεν άλλαξε τίποτα')) 'seasonal check: the plan, what does not change, nothing changed'
        Check ($r -match 'Μαζί ανεβαίνουν οι προσφορές αυτής της έκδοσης \(promos/promos\.js, εγκεκριμένες με «ΕΓΚΡΙΝΩ ΠΡΟΣΦΟΡΕΣ»\): \d+') 'seasonal check: the offers of this version are listed in the plan'
        Check (-not (Test-Path -LiteralPath $zSites)) 'seasonal check: no site tool run'
        # apply without -Apply, with the wrong phrase, with a missing site tool: no site tool runs
        Check ((Run-Z @('-Step', 'apply')) -eq 0 -and -not (Test-Path -LiteralPath $zSites)) 'seasonal apply without -Apply: nothing changes'
        Check ((Run-Z @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB LIVE')) -eq 1 -and -not (Test-Path -LiteralPath $zSites)) 'seasonal apply with the wrong phrase: nothing changes'
        $zAway = Join-Path $zTools 'hgw-engine.ps1'
        Move-Item -LiteralPath $zAway -Destination ($zAway + '.away') -Force
        Check ((Run-Z @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ SEASONAL BANNERS')) -eq 2 -and -not (Test-Path -LiteralPath $zSites)) 'seasonal apply: a missing site tool stops before any change (exit 2)'
        Check ((ZLast 'SEASONAL_SITES_APPLY_*.txt').Contains('hgw-engine')) 'seasonal apply: the missing tool is named'
        Move-Item -LiteralPath ($zAway + '.away') -Destination $zAway -Force
        # a failing site: stops there, the next sites are not touched
        Write-Utf8 (Join-Path $zState 'fail-wgw-engine.flag') 'fail'
        Check ((Run-Z @('-Step', 'apply', '-Apply', '-Approve', 'egkrino seasonal banners')) -eq 12) 'seasonal apply: a failing site update stops the run (exit 12)'
        $s = ZText $zSites
        Check ($s.Contains('wgw-engine update True EGKRINO WGW UPDATE') -and -not $s.Contains('kgw-engine') -and -not $s.Contains('ggw-engine')) 'seasonal apply: after the failing site, no other site'
        $r = ZLast 'SEASONAL_SITES_APPLY_*.txt'
        Check ($r.Contains('Ανέβηκαν ήδη: SGW, TGW, AGW, VGW, CGW, MGW') -and $r.Contains('fake report of wgw-engine')) 'seasonal apply: the report names the sites already updated and quotes the failing site report'
        Remove-Item -LiteralPath (Join-Path $zState 'fail-wgw-engine.flag') -Force
        # the full run
        Remove-Item -LiteralPath $zSites -Force
        Check ((Run-Z @('-Step', 'apply', '-Apply', '-Approve', 'Εγκρίνω seasonal banners')) -eq 0) 'seasonal apply with approval (lower case, accent): exit 0'
        $lines = @((ZText $zSites) -split "`r?`n" | Where-Object { $_ })
        Check ((($lines | ForEach-Object { ($_ -split ' ')[0] }) -join ',') -eq ($zNames -join ',')) 'seasonal apply: the 10 sites in order, SGW first'
        Check (@($lines | Where-Object { $_ -notmatch ' update True EGKRINO [A-Z]{3} UPDATE$' }).Count -eq 0) 'seasonal apply: every site with its own update step and phrase'
        $r = ZLast 'SEASONAL_SITES_APPLY_*.txt'
        Check ($r.Contains('ΕΤΟΙΜΟ') -and $r.Contains('fake report of ggw-engine') -and $r.Contains('GGW: ΕΝΤΑΞΕΙ')) 'seasonal apply: report ready, with each site report'
    } finally {
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 16. gwh-mailerlite.ps1 (Gear World email step 5a: Hub sign-ups to MailerLite) with a fake wrangler (Windows only)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'gwh-mailerlite.ps1 (fake wrangler)'
    $mTool = Join-Path (Join-Path $repo 'tools') 'gwh-mailerlite.ps1'
    $mState = Join-Path $work 'gwhm-state'
    $mWork = Join-Path $work 'gwhm-work'
    $mOut = Join-Path $work 'gwhm-out'
    $mBin = Join-Path $work 'gwhm-bin'
    $mHub = Join-Path $work 'gwhm-hub'
    New-Item -ItemType Directory -Path $mState, $mBin, $mHub -Force | Out-Null
    $mDb = [guid]::NewGuid().ToString()
    $mVer = [guid]::NewGuid().ToString()
    $mRepo = Join-Path (Join-Path $repo 'sites') 'gwh'
    # The fake hub on the "PC" runs the version before the change: the files of the repo, except the 4 changed files
    # (one more line, so they differ) and mailerlite.js (not there yet). The baseline lists it exactly.
    $mCfg = "name = `"gear-world-hub`"`nmain = `"worker.js`"`n[[d1_databases]]`ndatabase_name = `"gear-world-registry`"`ndatabase_id = `"$mDb`"`n`n[[services]]`nbinding = `"POSTERS`"`nservice = `"gear-world-posters`"`n"
    Write-Utf8 (Join-Path $mHub 'wrangler.toml') $mCfg
    foreach ($n in @('worker.js', 'photo-search.js', 'poster-scan.js')) { Copy-Item -LiteralPath (Join-Path $mRepo $n) -Destination (Join-Path $mHub $n) -Force }
    Copy-Item -LiteralPath (Join-Path $mRepo 'public') -Destination $mHub -Recurse -Force
    $mPub = Join-Path $mHub 'public'
    [System.IO.File]::AppendAllText((Join-Path $mHub 'worker.js'), "`n// before MailerLite`n")
    foreach ($n in @('email-signup.js', 'index.html', 'privacy\index.html')) { [System.IO.File]::AppendAllText((Join-Path $mPub $n), "`n<!-- before MailerLite -->`n") }
    Write-Utf8 (Join-Path $mHub '.dev.vars') 'SECRET=never-in-the-zip'
    $mBase = Join-Path $work 'gwhm-baseline.txt'
    $bl = @('# test baseline', '# version: test hub before mailerlite', '# path | bytes | sha256 | kind')
    $mRels = @('worker.js', 'photo-search.js', 'poster-scan.js') + @(Get-ChildItem -LiteralPath $mPub -Recurse -File | Sort-Object FullName | ForEach-Object { 'public/' + $_.FullName.Substring($mPub.Length).TrimStart('\', '/').Replace('\', '/') })
    foreach ($rel in $mRels) {
        $f = Join-Path $mHub ($rel.Replace('/', '\'))
        $bl += ('{0} | {1} | {2} | file' -f $rel, (Get-Item -LiteralPath $f).Length, (Get-FileHash -LiteralPath $f -Algorithm SHA256).Hash.ToLowerInvariant())
    }
    Write-Utf8 $mBase (($bl -join "`n") + "`n")
    # A baseline where one more file differs (styles.css): the tool must refuse, it is not part of step 5a.
    $mBaseOther = Join-Path $work 'gwhm-baseline-other.txt'
    Write-Utf8 $mBaseOther ((($bl | ForEach-Object { if ($_ -like 'public/styles.css |*') { 'public/styles.css | 1 | ' + ('0' * 64) + ' | file' } else { $_ } }) -join "`n") + "`n")
    $mNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /C:"d1 list" >nul && goto d1list',
        'echo %* | findstr /C:"secret list" >nul && goto secretlist',
        'echo %* | findstr /C:"secret bulk" >nul && goto secret',
        'echo %* | findstr /C:"deployments list" >nul && goto deployments',
        'echo %* | findstr /C:"time-travel info" >nul && goto ttinfo',
        'echo %* | findstr /C:"--file" >nul && goto d1file',
        'echo %* | findstr /C:"PRAGMA" >nul && goto pragma',
        'echo %* | findstr /C:"GROUP BY" >nul && goto groups',
        'echo %* | findstr /C:"COUNT" >nul && goto count',
        'echo %* | findstr /C:"delete gear-world-hub-preview" >nul && goto delpreview',
        'echo %* | findstr /C:" deploy" >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':ttinfo',
        ('echo The current bookmark is 00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')),
        'exit /b 0',
        ':d1file',
        'if exist "%GW_FAKE_STATE%\migfail.flag" goto d1filefail',
        'echo done> "%GW_FAKE_STATE%\migrated.flag"',
        'echo OK',
        'exit /b 0',
        ':d1filefail',
        'echo X [ERROR] duplicate column name: ml_status',
        'exit /b 1',
        ':pragma',
        'if exist "%GW_FAKE_STATE%\migrated.flag" echo [{"results":[{"cid":0,"name":"id"},{"cid":1,"name":"email"},{"cid":9,"name":"ml_status"}],"success":true}]',
        'if not exist "%GW_FAKE_STATE%\migrated.flag" echo [{"results":[{"cid":0,"name":"id"},{"cid":1,"name":"email"}],"success":true}]',
        'exit /b 0',
        ':groups',
        'echo [{"results":[{"s":"hold","n":7}],"success":true}]',
        'exit /b 0',
        ':count',
        'echo [{"results":[{"n":7}],"success":true}]',
        'exit /b 0',
        ':delpreview',
        'echo Successfully deleted gear-world-hub-preview',
        'exit /b 0',
        ':whoami',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        'exit /b 0',
        ':d1list',
        ('echo [{"uuid":"' + $mDb + '","name":"gear-world-registry"},{"uuid":"x","name":"other-site"}]'),
        'exit /b 0',
        ':secretlist',
        'if exist "%GW_FAKE_STATE%\key.flag" echo [{"name":"GW_INTERNAL_TOKEN","type":"secret_text"},{"name":"MAILERLITE_API_KEY","type":"secret_text"},{"name":"PHOTO_LIMIT_SALT","type":"secret_text"}]',
        'if not exist "%GW_FAKE_STATE%\key.flag" echo [{"name":"PHOTO_LIMIT_SALT","type":"secret_text"}]',
        'exit /b 0',
        ':secret',
        'echo Finished processing secrets file',
        'exit /b 0',
        ':deployments',
        ('echo Version(s):  (100%%) ' + $mVer),
        'exit /b 0',
        ':deploy',
        'if exist "%GW_FAKE_STATE%\failother.flag" goto deployfail',
        'echo Uploaded the Worker',
        'echo   https://gear-world-hub-preview.example-test.workers.dev',
        'exit /b 0',
        ':deployfail',
        'echo X [ERROR] A request to the Cloudflare API failed. Something else. [code: 10021]',
        'exit /b 1'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $mBin 'npx.cmd'), $mNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $mBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $mState
    $mCalls = Join-Path $mState 'calls.log'
    Write-Utf8 (Join-Path $mState 'key.flag') 'key'
    function Run-M([string[]]$a, [string]$base = $mBase) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $mTool, '-HubDir', $mHub, '-WorkDir', $mWork, '-OutDir', $mOut, '-BaselineFile', $base, '-SkipInstall', '-NoClipboard', '-NoHttpCheck') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function MCalls { if (Test-Path -LiteralPath $mCalls) { return [System.IO.File]::ReadAllText($mCalls) } else { return '' } }
    function MCount([string]$pattern) { return ([regex]::Matches((MCalls), $pattern)).Count }
    function MLast { return [System.IO.File]::ReadAllText((@(Get-ChildItem -LiteralPath $mOut -Filter 'GWH_MAILERLITE_*.txt' | Sort-Object LastWriteTime, Name | Select-Object -Last 1)[0]).FullName) }
    $mHubBefore = Get-TreeHash $mHub
    try {
        Check ((Run-M @('-Step', 'check')) -eq 0) 'mailerlite hub check: exit 0'
        $r = MLast
        Check ($r.Contains('ίδιος με την έκδοση που τρέχει live (test hub before mailerlite') -and $r.Contains('Αποτέλεσμα: ΕΝΤΑΞΕΙ') -and $r.Contains('MAILERLITE_API_KEY) στον Hub: υπάρχει') -and $r.Contains('7 εγγραφές')) 'mailerlite hub check: live version, key there, 7 sign-ups counted, ready'
        Check ($r.Contains('Στον φάκελο του Hub μπαίνουν 5 αρχεία') -and $r.Contains('- mailerlite.js:') -and $r.Contains('- worker.js:') -and $r.Contains('- public/email-signup.js:') -and $r.Contains('- public/index.html:') -and $r.Contains('- public/privacy/index.html:') -and -not $r.Contains('photo-search.js:')) 'mailerlite hub check: the plan is exactly the 5 files of step 5a'
        Check ((MCount 'deploy --config') -eq 0 -and (MCount '--file') -eq 0 -and (Get-TreeHash $mHub) -eq $mHubBefore) 'mailerlite hub check: only reads'
        Check (-not $r.Contains($mDb) -and -not $r.Contains($mVer)) 'mailerlite hub check: no database id or version id in the report'
        Check ((Run-M @('-Step', 'check') $mBaseOther) -eq 13) 'mailerlite hub: a difference outside step 5a (styles.css) stops the tool'
        # preview
        Check ((Run-M @('-Step', 'preview')) -eq 0 -and (MCount 'deploy --config') -eq 0) 'mailerlite hub preview without -Apply: nothing changes'
        Check ((Run-M @('-Step', 'preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW')) -eq 1 -and (MCount 'deploy --config') -eq 0) 'mailerlite hub preview with another phrase: nothing changes'
        Check ((Run-M @('-Step', 'preview', '-Apply', '-Approve', 'egkrino mailerlite sites')) -eq 0 -and (MCount 'deploy --config') -eq 1) 'mailerlite hub preview with approval (Latin form): deploys once'
        $cfgs = @(Get-ChildItem -LiteralPath (Join-Path $mWork 'deploy') -Recurse -Filter 'wrangler.preview.toml' -ErrorAction SilentlyContinue)
        $pc = $(if ($cfgs.Count) { [System.IO.File]::ReadAllText($cfgs[0].FullName) } else { '' })
        Check ($pc -match '(?m)^name = "gear-world-hub-preview"' -and $pc.Contains('GWH_PREVIEW = "1"') -and $pc.Contains($mDb) -and -not $pc.Contains('POSTERS') -and $pc -notmatch '(?m)^crons') 'mailerlite hub preview: test Worker, preview rules on, no poster counting, no cron'
        Check ((MCount '--file') -eq 0 -and (Get-TreeHash $mHub) -eq $mHubBefore) 'mailerlite hub preview: no D1 change, the hub folder is not changed'
        # live: refused without the key, with the wrong phrase, after a failed migration
        Remove-Item -LiteralPath (Join-Path $mState 'key.flag') -Force
        Check ((Run-M @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ MAILERLITE SITES')) -eq 8 -and (MCount 'deploy --config') -eq 1 -and (MCount '--file') -eq 0) 'mailerlite hub live: refused without the MailerLite key'
        Write-Utf8 (Join-Path $mState 'key.flag') 'key'
        Check ((Run-M @('-Step', 'live')) -eq 0 -and (Get-TreeHash $mHub) -eq $mHubBefore) 'mailerlite hub live without -Apply: nothing changes'
        Check ((Run-M @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB LIVE')) -eq 1 -and (MCount '--file') -eq 0 -and (Get-TreeHash $mHub) -eq $mHubBefore) 'mailerlite hub live with another phrase: nothing changes'
        Write-Utf8 (Join-Path $mState 'migfail.flag') 'fail'
        Check ((Run-M @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ MAILERLITE SITES')) -eq 12 -and (MCount 'deploy --config') -eq 1 -and (Get-TreeHash $mHub) -eq $mHubBefore) 'mailerlite hub live: a failed D1 change stops before the files and the deploy'
        Remove-Item -LiteralPath (Join-Path $mState 'migfail.flag') -Force
        Write-Utf8 (Join-Path $mState 'failother.flag') 'always'
        Check ((Run-M @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ MAILERLITE SITES')) -eq 9 -and (MCount 'deploy --config') -eq 2) 'mailerlite hub live: a failed deploy stops at once (exit 9)'
        Check ((Get-TreeHash $mHub) -eq $mHubBefore) 'mailerlite hub live: after a failed deploy the hub folder and wrangler.toml are back as they were'
        Check (Test-Path -LiteralPath (Join-Path $mState 'migrated.flag')) 'mailerlite hub live: the D1 change (additive) stays after a failed deploy'
        Remove-Item -LiteralPath (Join-Path $mState 'failother.flag') -Force
        Check ((Run-M @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ MAILERLITE SITES')) -eq 0 -and (MCount 'deploy --config') -eq 3) 'mailerlite hub live with approval: deploys once'
        Check ((MCount '--file') -eq 2) 'mailerlite hub live: the D1 migration is not run again once its columns exist'
        $c = MCalls
        Check ($c -match ('deploy --config "' + [regex]::Escape((Join-Path $mHub 'wrangler.toml')) + '"')) 'mailerlite hub live: deploys the hub folder with its own wrangler.toml'
        $cfgNow = [System.IO.File]::ReadAllText((Join-Path $mHub 'wrangler.toml'))
        Check ($cfgNow -match '(?m)^\[triggers\]' -and $cfgNow -match '(?m)^crons = \["\*/10 \* \* \* \*"\]' -and $cfgNow.Contains('binding = "POSTERS"') -and $cfgNow.Contains($mDb)) 'mailerlite hub live: the cron is added, POSTERS and the database id are kept'
        $same = $true
        foreach ($rel in @('mailerlite.js', 'worker.js', 'public\email-signup.js', 'public\index.html', 'public\privacy\index.html')) {
            if ((Get-FileHash -LiteralPath (Join-Path $mHub $rel) -Algorithm SHA256).Hash -ne (Get-FileHash -LiteralPath (Join-Path $mRepo $rel) -Algorithm SHA256).Hash) { $same = $false }
        }
        Check $same 'mailerlite hub live: the 5 files in the hub folder are the files of this version'
        $r = MLast
        Check ($r.Contains('mailerlite.js | ') -and $r.Contains('ΕΤΟΙΜΟ') -and -not $r.Contains($mDb) -and -not $r.Contains($mVer)) 'mailerlite hub live: report with the baseline lines, without ids'
        $notes = @(Get-ChildItem -LiteralPath (Join-Path $mWork 'backups') -Filter 'gwh-before-mailerlite-live-*.txt' | Sort-Object Name)
        $zips = @(Get-ChildItem -LiteralPath (Join-Path $mWork 'backups') -Filter 'gwh-before-mailerlite-live-*.zip')
        $nt = $(if ($notes.Count) { [System.IO.File]::ReadAllText($notes[-1].FullName) } else { '' })
        Check ($zips.Count -ge 1 -and $nt.Contains($mVer) -and $nt.Contains('time-travel restore gear-world-registry --bookmark=')) 'mailerlite hub live: zip, live version and D1 restore point kept first'
        $zipNames = @()
        Add-Type -AssemblyName System.IO.Compression.FileSystem
        $za = [System.IO.Compression.ZipFile]::OpenRead($zips[0].FullName)
        try { $zipNames = @($za.Entries | ForEach-Object { $_.FullName }) } finally { $za.Dispose() }
        Check (($zipNames -join ',') -notmatch 'dev\.vars' -and ($zipNames -join ',') -match 'wrangler\.toml') 'mailerlite hub live: the backup has wrangler.toml, never .dev.vars'
        $deploys = MCount 'deploy --config'
        Check ((Run-M @('-Step', 'live', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ MAILERLITE SITES')) -eq 0 -and (MCount 'deploy --config') -eq $deploys) 'mailerlite hub live again: already live, nothing to do'
        Check ((Run-M @('-Step', 'remove-preview', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW')) -eq 0 -and (MCount 'delete gear-world-hub-preview') -eq 1 -and (MCount 'delete gear-world-hub ') -eq 0) 'mailerlite hub remove-preview: deletes only the test Worker'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 17. awin-setup.ps1 (Awin sales in the private dashboard, lessons L91) with a fake wrangler (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'awin-setup.ps1 (fake wrangler)'
    $aTool = Join-Path (Join-Path $repo 'tools') 'awin-setup.ps1'
    $aHome = Join-Path $work 'awn-home'
    $aState = Join-Path $work 'awn-state'
    $aBin = Join-Path $work 'awn-bin'
    $aOut = Join-Path $aHome 'gear-world-reports'
    $aWork = Join-Path $aHome 'gear-world-awin'
    New-Item -ItemType Directory -Path $aState, $aBin -Force | Out-Null
    $aDb = [guid]::NewGuid().ToString()
    $aOtherDb = [guid]::NewGuid().ToString()
    $aVer = [guid]::NewGuid().ToString()
    $aToken = 'awinTestToken0123456789abcdef'
    $aNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /L /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /L /C:"secret put" >nul && goto secretput',
        'echo %* | findstr /L /C:"secret list" >nul && goto secretlist',
        'echo %* | findstr /L /C:"awin_sync_runs" >nul && goto runs',
        'echo %* | findstr /L /C:"FROM awin_transactions" >nul && goto totals',
        'echo %* | findstr /L /C:"migrations apply" >nul && goto ok',
        'echo %* | findstr /L /C:"d1 create" >nul && goto create',
        'echo %* | findstr /L /C:"d1 list" >nul && goto list',
        'echo %* | findstr /L /C:"deployments list" >nul && goto deployments',
        'echo %* | findstr /L /C:" deploy" >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        'exit /b 0',
        ':ok',
        'echo done',
        'exit /b 0',
        ':create',
        'echo created > "%GW_FAKE_STATE%\db.flag"',
        'echo Created your new D1 database.',
        'exit /b 0',
        ':list',
        ('if exist "%GW_FAKE_STATE%\db.flag" echo [{"uuid":"' + $aDb + '","name":"gear-world-awin"},{"uuid":"' + $aOtherDb + '","name":"kids-gear-world"}]'),
        ('if not exist "%GW_FAKE_STATE%\db.flag" echo [{"uuid":"' + $aOtherDb + '","name":"kids-gear-world"}]'),
        'exit /b 0',
        ':runs',
        'if exist "%GW_FAKE_STATE%\db.flag" echo [{"results":[],"success":true}]',
        'if exist "%GW_FAKE_STATE%\db.flag" exit /b 0',
        'echo X [ERROR] no such table: awin_sync_runs',
        'exit /b 1',
        ':totals',
        'echo [{"results":[{"n":0,"c":null,"last":null}],"success":true}]',
        'exit /b 0',
        ':deployments',
        ('if exist "%GW_FAKE_STATE%\worker.flag" echo Version(s):  (100%%) ' + $aVer),
        'if exist "%GW_FAKE_STATE%\worker.flag" exit /b 0',
        'echo X [ERROR] This Worker does not exist on your account. [code: 10007]',
        'exit /b 1',
        ':deploy',
        'if exist "%GW_FAKE_STATE%\deployfail.flag" goto deployfail',
        'echo up > "%GW_FAKE_STATE%\worker.flag"',
        'echo Uploaded gear-world-awin-sync',
        'exit /b 0',
        ':deployfail',
        'echo X [ERROR] A request to the Cloudflare API failed. Something else. [code: 10021]',
        'exit /b 1',
        ':secretlist',
        'if not exist "%GW_FAKE_STATE%\worker.flag" echo X [ERROR] This Worker does not exist on your account. [code: 10007]',
        'if not exist "%GW_FAKE_STATE%\worker.flag" exit /b 1',
        'if exist "%GW_FAKE_STATE%\secret.txt" echo [{"name":"AWIN_TOKEN","type":"secret_text"}]',
        'if not exist "%GW_FAKE_STATE%\secret.txt" echo []',
        'exit /b 0',
        ':secretput',
        'set "GWSECRET="',
        'for /f "usebackq delims=" %%L in (`more`) do if not defined GWSECRET set "GWSECRET=%%L"',
        '>"%GW_FAKE_STATE%\secret.txt" echo %GWSECRET%',
        'echo Success! Uploaded secret AWIN_TOKEN',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $aBin 'npx.cmd'), $aNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $aBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $aState
    $env:GW_TEST_AWIN_TOKEN = $aToken
    $aCalls = Join-Path $aState 'calls.log'
    function Run-A([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $aTool, '-PcHome', $aHome, '-SkipInstall', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function AText([string]$p) { if (Test-Path -LiteralPath $p) { return [System.IO.File]::ReadAllText($p) } else { return '' } }
    function ACount([string]$pattern) { return ([regex]::Matches((AText $aCalls), $pattern)).Count }
    function ALast([string]$filter) {
        $f = @(Get-ChildItem -LiteralPath $aOut -Filter $filter -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($f.Count -eq 0) { return '' }
        return [System.IO.File]::ReadAllText($f[0].FullName)
    }
    try {
        # check: reads only
        Check ((Run-A @('-Step', 'check')) -eq 0) 'awin check: exit 0'
        $r = ALast 'AWIN_SETUP_CHECK_*.txt'
        Check ($r.Contains('Αποτέλεσμα: ΕΝΤΑΞΕΙ') -and $r.Contains('δεν υπάρχει ακόμα (θα φτιαχτεί)') -and $r.Contains('δεν υπάρχει ακόμα (θα ανέβει)') -and $r.Contains('ΕΓΚΡΙΝΩ AWIN SYNC')) 'awin check: the database, the Worker and the token are new; the plan names the phrase'
        Check ((ACount 'd1 create|migrations apply| deploy |secret put') -eq 0) 'awin check: nothing made, deployed or stored'
        # apply without -Apply, with the wrong phrase: nothing changes
        Check ((Run-A @('-Step', 'apply')) -eq 0 -and (ACount 'd1 create| deploy |secret put') -eq 0) 'awin apply without -Apply: nothing changes'
        Check ((Run-A @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ POSTER STATS')) -eq 1 -and (ACount 'd1 create| deploy |secret put') -eq 0) 'awin apply with the wrong phrase: nothing changes'
        # a failing deploy: stops before the token
        Write-Utf8 (Join-Path $aState 'deployfail.flag') 'fail'
        Check ((Run-A @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ AWIN SYNC', '-TokenEnv', 'GW_TEST_AWIN_TOKEN')) -eq 7 -and (ACount 'secret put') -eq 0) 'awin apply: a failing deploy stops before the token (exit 7)'
        Remove-Item -LiteralPath (Join-Path $aState 'deployfail.flag') -Force
        # a token that does not look like one: not stored
        $env:GW_TEST_AWIN_TOKEN = 'has a space'
        Check ((Run-A @('-Step', 'apply', '-Apply', '-Approve', 'egkrino awin sync', '-TokenEnv', 'GW_TEST_AWIN_TOKEN')) -eq 8 -and (ACount 'secret put') -eq 0) 'awin apply: a wrong token is not stored (exit 8)'
        $env:GW_TEST_AWIN_TOKEN = $aToken
        # the full run
        $creates = ACount 'd1 create'
        Check ((Run-A @('-Step', 'apply', '-Apply', '-Approve', 'Εγκρίνω awin sync', '-TokenEnv', 'GW_TEST_AWIN_TOKEN')) -eq 0) 'awin apply with approval: exit 0'
        Check ((ACount 'd1 create') -eq $creates) 'awin apply: the database made in an earlier run is not made again'
        $c = AText $aCalls
        Check ($c.LastIndexOf('migrations apply gear-world-awin --remote') -lt $c.LastIndexOf(' deploy --config') -and $c.LastIndexOf(' deploy --config') -lt $c.LastIndexOf('secret put AWIN_TOKEN --name gear-world-awin-sync')) 'awin apply: tables, then the Worker, then the token'
        Check ((AText (Join-Path $aState 'secret.txt')).Trim() -eq $aToken) 'awin apply: the token reached wrangler (through its input)'
        Check (-not $c.Contains($aToken)) 'awin apply: the token is never on a command line'
        $r = ALast 'AWIN_SETUP_APPLY_*.txt'
        Check ($r.Contains('ΕΤΟΙΜΟ') -and -not $r.Contains($aToken) -and -not $r.Contains($aDb) -and -not $r.Contains($aVer)) 'awin apply: report ready, without the token, the database id or the version'
        Check ($r.Contains('wrangler delete --name gear-world-awin-sync') -and $r.Contains('d1 delete gear-world-awin')) 'awin apply: the report says how to undo it'
        $cfg = AText (Join-Path $aWork 'wrangler.jsonc')
        Check ($cfg.Contains($aDb) -and $cfg.Contains('"workers_dev": false') -and -not $cfg.Contains('"routes"') -and -not $cfg.Contains($aToken)) 'awin apply: the config on the PC has the database id, no public address, no token'
        $tracked = @(Get-ChildItem -LiteralPath (Join-Path (Join-Path $repo 'sites') 'awin') -Recurse -File | Where-Object { $_.Name -eq 'wrangler.jsonc' })
        Check ($tracked.Count -eq 0) 'awin apply: no real wrangler.jsonc in the repo folder'
        # running it again keeps the token when asked
        $puts = ACount 'secret put'
        Check ((Run-A @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ AWIN SYNC', '-KeepToken')) -eq 0 -and (ACount 'secret put') -eq $puts) 'awin apply again with -KeepToken: exit 0, the token is not asked again'
        # -Step token (Awin revoked all keys on 3/11/2026): only the secret changes, and only a key Awin accepts
        $deploys = ACount ' deploy --config'
        $creates = ACount 'd1 create|migrations apply'
        $env:GW_TEST_AWIN_TOKEN = 'newAwinTestToken9876543210abcd'
        Check ((Run-A @('-Step', 'token')) -eq 0 -and (ACount 'secret put') -eq $puts) 'awin token without -Apply: nothing changes'
        Check ((Run-A @('-Step', 'token', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ AWIN SYNC', '-TokenEnv', 'GW_TEST_AWIN_TOKEN')) -eq 1 -and (ACount 'secret put') -eq $puts) 'awin token with the wrong phrase: nothing changes'
        $env:GW_TEST_AWIN_API = 'refused'
        Check ((Run-A @('-Step', 'token', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ AWIN TOKEN', '-TokenEnv', 'GW_TEST_AWIN_TOKEN')) -eq 10 -and (ACount 'secret put') -eq $puts) 'awin token: a key Awin refuses is not stored'
        $env:GW_TEST_AWIN_API = 'ok'
        Check ((Run-A @('-Step', 'token', '-Apply', '-Approve', 'egkrino awin token', '-TokenEnv', 'GW_TEST_AWIN_TOKEN')) -eq 0 -and (ACount 'secret put') -eq ($puts + 1)) 'awin token with approval: exit 0, the secret is replaced once'
        Check ((AText (Join-Path $aState 'secret.txt')).Trim() -eq 'newAwinTestToken9876543210abcd' -and -not (AText $aCalls).Contains('newAwinTestToken9876543210abcd')) 'awin token: the new key reached wrangler through its input, never on a command line'
        Check ((ACount ' deploy --config') -eq $deploys -and (ACount 'd1 create|migrations apply') -eq $creates) 'awin token: no deploy, no database change'
        $r = ALast 'AWIN_SETUP_TOKEN_*.txt'
        Check ($r.Contains('ΕΤΟΙΜΟ') -and $r.Contains('secret delete AWIN_TOKEN --name gear-world-awin-sync') -and -not $r.Contains('newAwinTestToken9876543210abcd')) 'awin token: report ready, with how to undo, without the key'
        Remove-Item Env:\GW_TEST_AWIN_API -ErrorAction SilentlyContinue
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
        Remove-Item Env:\GW_TEST_AWIN_TOKEN -ErrorAction SilentlyContinue
    }
}

# 17c. bol-refresh-setup.ps1 (the daily bol.com price refresh, private Worker gear-world-bol-refresh, lessons L205) with a
# fake wrangler (Windows only: runs .cmd files and DPAPI). No call reaches bol.com: the key test answers through
# GW_TEST_BOL_API, and the live-version guard through the GW_GUARD_TEST_* hooks set at the top of this file.
Write-Host 'bol-refresh-setup.ps1: the same 10 sites as the Worker'
$brTool = Join-Path (Join-Path $repo 'tools') 'bol-refresh-setup.ps1'
$brText = [System.IO.File]::ReadAllText($brTool)
$brJs = [System.IO.File]::ReadAllText((Join-Path (Join-Path $repo 'src') 'bol-refresh.js'))
$brTpl = [System.IO.File]::ReadAllText((Join-Path (Join-Path (Join-Path $repo 'sites') 'bol-refresh') 'wrangler.jsonc.example'))
$brPs = @([regex]::Matches($brText, "@\{ Code = '([a-z]{3})'; Db = '([a-z\-]+)'; Layout = '(legacy|native)' \}") | ForEach-Object { $_.Groups[1].Value + '=' + $_.Groups[2].Value + '=' + $_.Groups[3].Value })
$brJsSites = @([regex]::Matches($brJs, "\{ code: '([a-z]{3})', binding: 'DB_[A-Z]{3}', database: '([a-z\-]+)', layout: '(legacy|native)'") | ForEach-Object { $_.Groups[1].Value + '=' + $_.Groups[2].Value + '=' + $_.Groups[3].Value })
Check ($brPs.Count -eq 10 -and (($brPs -join ',') -eq ($brJsSites -join ','))) 'bol refresh: the setup tool and the Worker name the same 10 sites, databases and layouts'
Check (@($brPs | Where-Object { $brTpl.Contains('"REPLACE_WITH_DATABASE_ID_' + $_.Substring(0, 3).ToUpper() + '"') -and $brTpl.Contains('"database_name": "' + $_.Split('=')[1] + '"') }).Count -eq 10 -and $brTpl.Contains('REPLACE_WITH_DATABASE_ID_SALES')) 'bol refresh: the template has a placeholder for each of the 10 site databases and the sales database'
Check (-not ($brText -cmatch '\$l\b')) 'bol refresh tool: no variable l that Say would take for its report'
Check ($brText.Contains("'ΕΓΚΡΙΝΩ BOL ΑΝΑΝΕΩΣΗ'") -and $brText.Contains("'ΕΓΚΡΙΝΩ BOL ΑΝΑΝΕΩΣΗ ΚΛΕΙΔΙΑ'") -and $brText.Contains("'ΕΓΚΡΙΝΩ BOL ΑΝΑΝΕΩΣΗ ΠΑΥΣΗ'") -and $brText.Contains("'ΕΓΚΡΙΝΩ BOL ΑΝΑΝΕΩΣΗ ΕΝΑΡΞΗ'")) 'bol refresh tool: its four approval phrases'
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'bol-refresh-setup.ps1 (fake wrangler)'
    $brHome = Join-Path $work 'br-home'
    $brState = Join-Path $work 'br-state'
    $brBin = Join-Path $work 'br-bin'
    $brOut = Join-Path $brHome 'gear-world-reports'
    $brWork = Join-Path $brHome 'gear-world-bol-refresh'
    New-Item -ItemType Directory -Path $brState, $brBin, (Join-Path $brState 'secrets') -Force | Out-Null
    $brNames = @('gear-world-awin', 'construction-gear-customers', 'home-gear-world', 'garden-gear-world', 'womens-gear-world', 'mens-gear-world', 'kids-gear-world', 'car-gear-world', 'sporty-gear-world', 'travel-gear-world', 'pets-gear-world', 'technology-gear-world')
    $brIds = @{}
    foreach ($n in $brNames) { $brIds[$n] = [guid]::NewGuid().ToString() }
    $brListJson = { param([string[]]$skip) '[' + ((@($brNames | Where-Object { $skip -notcontains $_ }) | ForEach-Object { '{"uuid":"' + $brIds[$_] + '","name":"' + $_ + '"}' }) -join ',') + ']' }
    $brVer = [guid]::NewGuid().ToString()
    $brBm = '00000085-0000024c-00004c6d-' + ('9f' * 16)
    $brCommit = $env:GW_GUARD_TEST_COMMIT
    $brNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /L /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /L /C:"secret bulk" >nul && goto secretbulk',
        'echo %* | findstr /L /C:"partner.bol.com" >nul && goto bolnames',
        'echo %* | findstr /L /C:"retailer IN (" >nul && goto bolcounts',
        'echo %* | findstr /L /C:"secret list" >nul && goto secretlist',
        'echo %* | findstr /L /C:"sqlite_master" >nul && goto tables',
        'echo %* | findstr /L /C:"INSERT INTO bol_refresh_meta" >nul && goto metaput',
        'echo %* | findstr /L /C:"FROM bol_refresh_meta" >nul && goto metaget',
        'echo %* | findstr /L /C:"bol_refresh_runs" >nul && goto runs',
        'echo %* | findstr /L /C:"migrations apply" >nul && goto migrate',
        'echo %* | findstr /L /C:"time-travel info" >nul && goto timetravel',
        'echo %* | findstr /L /C:"d1 export" >nul && goto export',
        'echo %* | findstr /L /C:"d1 list" >nul && goto list',
        'echo %* | findstr /L /C:"deployments list" >nul && goto deployments',
        'echo %* | findstr /L /C:"deployments status" >nul && goto depstatus',
        'echo %* | findstr /L /C:" deploy" >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        'exit /b 0',
        ':list',
        'if exist "%GW_FAKE_STATE%\nosales.flag" goto listnosales',
        'if exist "%GW_FAKE_STATE%\nosite.flag" goto listnosite',
        ('echo ' + (& $brListJson @())),
        'exit /b 0',
        ':listnosales',
        ('echo ' + (& $brListJson @('gear-world-awin'))),
        'exit /b 0',
        ':listnosite',
        ('echo ' + (& $brListJson @('pets-gear-world'))),
        'exit /b 0',
        ':tables',
        'if exist "%GW_FAKE_STATE%\migrated.flag" echo [{"results":[{"name":"bol_refresh_runs"},{"name":"bol_refresh_meta"},{"name":"bol_refresh_checked"},{"name":"bol_refresh_hidden"}],"success":true}]',
        'if not exist "%GW_FAKE_STATE%\migrated.flag" echo [{"results":[],"success":true}]',
        'exit /b 0',
        ':metaput',
        'echo %* | findstr /L /C:"''enabled'', ''0''" >nul && goto meta0',
        'echo %* | findstr /L /C:"''enabled'', ''1''" >nul && goto meta1',
        '>"%GW_FAKE_STATE%\commit.txt" echo %GW_GUARD_TEST_COMMIT%',
        'echo done',
        'exit /b 0',
        ':meta0',
        'if exist "%GW_FAKE_STATE%\disabled.txt" del "%GW_FAKE_STATE%\disabled.txt"',
        '>"%GW_FAKE_STATE%\enabled.txt" echo 0',
        'echo done',
        'exit /b 0',
        ':meta1',
        'if exist "%GW_FAKE_STATE%\disabled.txt" del "%GW_FAKE_STATE%\disabled.txt"',
        '>"%GW_FAKE_STATE%\enabled.txt" echo 1',
        'echo done',
        'exit /b 0',
        ':metaget',
        'if not exist "%GW_FAKE_STATE%\migrated.flag" echo X [ERROR] no such table: bol_refresh_meta',
        'if not exist "%GW_FAKE_STATE%\migrated.flag" exit /b 1',
        'set "GWE="',
        'set "GWC="',
        'set "GWD="',
        'if exist "%GW_FAKE_STATE%\enabled.txt" set /p GWE=<"%GW_FAKE_STATE%\enabled.txt"',
        'if exist "%GW_FAKE_STATE%\commit.txt" set /p GWC=<"%GW_FAKE_STATE%\commit.txt"',
        'if exist "%GW_FAKE_STATE%\disabled.txt" set /p GWD=<"%GW_FAKE_STATE%\disabled.txt"',
        'echo [{"results":[{"key":"enabled","value":"%GWE%"},{"key":"commit","value":"%GWC%"},{"key":"disabled_reason","value":"%GWD%"}],"success":true}]',
        'exit /b 0',
        ':runs',
        'if exist "%GW_FAKE_STATE%\migrated.flag" echo [{"results":[{"ran_at":"2026-11-21T04:13:00.000Z","ok":1,"state":"ok","calls":281,"tokens":1,"found":1200,"updated":90,"hidden":12,"reshown":3,"pending":0,"message":"cycle 2026-11-21T04h: lists read, done"},{"ran_at":"2026-11-21T03:13:00.000Z","ok":2,"state":"held","calls":0,"tokens":0,"found":0,"updated":0,"hidden":0,"reshown":0,"pending":0,"message":"kill switch off"},{"ran_at":"2026-11-21T02:13:00.000Z","ok":0,"state":"error","calls":0,"tokens":1,"found":0,"updated":0,"hidden":0,"reshown":0,"pending":5,"message":"bol.com refused the keys (401)"}],"success":true}]',
        'if exist "%GW_FAKE_STATE%\migrated.flag" exit /b 0',
        'echo X [ERROR] no such table: bol_refresh_runs',
        'exit /b 1',
        ':migrate',
        'echo done > "%GW_FAKE_STATE%\migrated.flag"',
        'if exist "%GW_FAKE_STATE%\enabled.txt" goto migrated',
        '>"%GW_FAKE_STATE%\enabled.txt" echo 1',
        ':migrated',
        'echo Migrations applied',
        'exit /b 0',
        ':timetravel',
        'if exist "%GW_FAKE_STATE%\ttfail.flag" goto ttfail',
        'echo %* | findstr /L /C:"time-travel info gear-world-awin" >nul && goto ttok',
        'if exist "%GW_FAKE_STATE%\ttsitefail.flag" goto ttfail',
        ':ttok',
        ('echo The current bookmark is ''' + $brBm + ''''),
        'exit /b 0',
        ':ttfail',
        'echo X [ERROR] time travel is not available',
        'exit /b 1',
        ':export',
        'echo -- dump > %8',
        'echo Exported',
        'exit /b 0',
        ':depstatus',
        ('if exist "%GW_FAKE_STATE%\worker.flag" echo Version(s):  (100%%) ' + $brVer),
        'if exist "%GW_FAKE_STATE%\worker.flag" exit /b 0',
        'echo X [ERROR] This Worker does not exist on your account. [code: 10007]',
        'exit /b 1',
        ':deployments',
        ('if exist "%GW_FAKE_STATE%\worker.flag" echo Version(s):  (100%%) ' + $brVer),
        'if exist "%GW_FAKE_STATE%\worker.flag" exit /b 0',
        'echo X [ERROR] This Worker does not exist on your account. [code: 10007]',
        'exit /b 1',
        ':deploy',
        'if exist "%GW_FAKE_STATE%\deployfail.flag" goto deployfail',
        'echo up > "%GW_FAKE_STATE%\worker.flag"',
        'echo Uploaded gear-world-bol-refresh',
        'exit /b 0',
        ':deployfail',
        'echo X [ERROR] A request to the Cloudflare API failed. Something else. [code: 10021]',
        'exit /b 1',
        ':secretlist',
        'if not exist "%GW_FAKE_STATE%\worker.flag" echo X [ERROR] This Worker does not exist on your account. [code: 10007]',
        'if not exist "%GW_FAKE_STATE%\worker.flag" exit /b 1',
        'if exist "%GW_FAKE_STATE%\listfail.flag" echo X [ERROR] A request to the Cloudflare API failed. [code: 10013]',
        'if exist "%GW_FAKE_STATE%\listfail.flag" exit /b 1',
        'echo [',
        'for %%F in ("%GW_FAKE_STATE%\secrets\*.txt") do echo {"name":"%%~nF","type":"secret_text"},',
        'echo {"name":"_end","type":"secret_text"}]',
        'exit /b 0',
        ':bolnames',
        'if not exist "%GW_FAKE_STATE%\misname.flag" goto bolnamesok',
        'echo %* | findstr /L /C:"home-gear-world" >nul && goto bolnamesbad',
        ':bolnamesok',
        'echo [{"results":[{"retailer":"bol.com","n":4}],"success":true}]',
        'exit /b 0',
        ':bolcounts',
        'if not exist "%GW_FAKE_STATE%\alias.flag" goto bolcountsok',
        'echo %* | findstr /L /C:"home-gear-world" >nul && goto bolcountsalias',
        ':bolcountsok',
        'echo [{"results":[{"retailer":"bol.com","n":4}],"success":true}]',
        'exit /b 0',
        ':bolcountsalias',
        'echo [{"results":[{"retailer":"bol.com","n":4},{"retailer":"bol.com NL","n":2}],"success":true}]',
        'exit /b 0',
        ':bolnamesbad',
        'echo [{"results":[{"retailer":"bol.com","n":4},{"retailer":"bol.com NL","n":3}],"success":true}]',
        'exit /b 0',
        ':secretbulk',
        'if exist "%GW_FAKE_STATE%\bulkfail.flag" echo X [ERROR] A request to the Cloudflare API failed. [code: 10021]',
        'if exist "%GW_FAKE_STATE%\bulkfail.flag" exit /b 1',
        'set "GWSECRET="',
        'for /f "usebackq delims=" %%L in (`more`) do if not defined GWSECRET set "GWSECRET=%%L"',
        '>"%GW_FAKE_STATE%\bulk.txt" echo %GWSECRET%',
        '>"%GW_FAKE_STATE%\secrets\BOL_CATALOG_CLIENT_ID.txt" echo %GWSECRET%',
        '>"%GW_FAKE_STATE%\secrets\BOL_CATALOG_CLIENT_SECRET.txt" echo %GWSECRET%',
        'echo Finished processing secrets: 2 secrets successfully uploaded',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $brBin 'npx.cmd'), $brNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $brBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $brState
    # The PC's catalog keys as bol-feed-download -Step keys keeps them: DPAPI of this Windows user, JSON with id and secret.
    $brId = 'gwBolCatalog' + ([guid]::NewGuid().ToString('N').Substring(0, 10))
    $brSecret = 'gwBolSecret' + ([guid]::NewGuid().ToString('N').Substring(0, 18))
    $brKeyFile = Join-Path (Join-Path $brHome 'gear-world-secrets') 'bol-api.dat'
    New-Item -ItemType Directory -Path (Split-Path -Parent $brKeyFile) -Force | Out-Null
    $brJson = '{"id":"' + $brId + '","secret":"' + $brSecret + '","saved":"2026-11-20 10:00"}'
    [System.IO.File]::WriteAllText($brKeyFile, (ConvertFrom-SecureString (ConvertTo-SecureString $brJson -AsPlainText -Force)), [System.Text.Encoding]::ASCII)
    $env:GW_TEST_BRK_BOL_CATALOG_CLIENT_ID = 'promptCatalogId0001'
    $env:GW_TEST_BRK_BOL_CATALOG_CLIENT_SECRET = 'promptCatalogSecret0123456789'
    $brCalls = Join-Path $brState 'calls.log'
    function Run-BRP([string]$prefix, [string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $brTool, '-PcHome', $brHome, '-SkipInstall', '-NoClipboard', '-SecretEnvPrefix', $prefix) + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function Run-BR([string[]]$a) { return (Run-BRP 'GW_TEST_NONE_' $a) }
    function BRText([string]$p) { if (Test-Path -LiteralPath $p) { return [System.IO.File]::ReadAllText($p) } else { return '' } }
    function BRCount([string]$pattern) { return ([regex]::Matches((BRText $brCalls), $pattern)).Count }
    function BRBulk { return (BRText (Join-Path $brState 'bulk.txt')).Trim() }
    function BRPair([string]$id, [string]$secret) { $j = BRBulk; return ($j.Contains('"BOL_CATALOG_CLIENT_ID":"' + $id + '"') -and $j.Contains('"BOL_CATALOG_CLIENT_SECRET":"' + $secret + '"')) }
    function BRLast([string]$filter) {
        $f = @(Get-ChildItem -LiteralPath $brOut -Filter $filter -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($f.Count -eq 0) { return '' }
        return [System.IO.File]::ReadAllText($f[0].FullName)
    }
    function BRFlag([string]$name, [bool]$on) {
        $p = Join-Path $brState $name
        if ($on) { Write-Utf8 $p 'x' } elseif (Test-Path -LiteralPath $p) { Remove-Item -LiteralPath $p -Force }
    }
    $brChanges = 'migrations apply| deploy --config|secret bulk|secret put|time-travel|d1 export|INSERT INTO bol_refresh_meta'
    $brApply = @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ BOL ΑΝΑΝΕΩΣΗ')
    $brKeys = @('-Step', 'keys', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ BOL ΑΝΑΝΕΩΣΗ ΚΛΕΙΔΙΑ')
    $brNoKeys = Join-Path $brHome 'no-such-keys.dat'
    try {
        # check: reads only
        Check ((Run-BR @('-Step', 'check')) -eq 0) 'bol refresh check: exit 0'
        $r = BRLast 'BOL_REFRESH_CHECK_*.txt'
        Check ($r.Contains('Αποτέλεσμα: 🟢 ΕΝΤΑΞΕΙ') -and $r.Contains('Βάσεις των 10 sites: βρέθηκαν όλες') -and $r.Contains('που λείπουν (θα φτιαχτούν)') -and $r.Contains('δεν υπάρχει ακόμα (θα ανέβει)')) 'bol refresh check: the 10 site databases found, new tables and Worker'
        Check ($r.Contains('ΕΓΚΡΙΝΩ BOL ΑΝΑΝΕΩΣΗ ΚΛΕΙΔΙΑ') -and $r.Contains('ΕΓΚΡΙΝΩ BOL ΑΝΑΝΕΩΣΗ ΠΑΥΣΗ') -and $r.Contains('ΕΓΚΡΙΝΩ BOL ΑΝΑΝΕΩΣΗ ΕΝΑΡΞΗ') -and $r.Contains('φράση: ΕΓΚΡΙΝΩ BOL ΑΝΑΝΕΩΣΗ)') -and $r.Contains('δεν προσθέτει ποτέ προϊόν')) 'bol refresh check: the plan names the four phrases and that no product is ever added'
        Check ($r.Contains('Κλειδιά του καταλόγου σε αυτόν τον υπολογιστή (bol-feed-download -Step keys): υπάρχουν') -and $r.Contains('Αυτή η έκδοση κώδικα: ' + $brCommit.Substring(0, 7))) 'bol refresh check: the PC key file is seen (not opened) and the code version shown'
        Check ((BRCount $brChanges) -eq 0) 'bol refresh check: nothing made, deployed or stored'
        Check (-not $r.Contains($brIds['gear-world-awin']) -and -not $r.Contains($brIds['car-gear-world']) -and -not $r.Contains($brId) -and -not $r.Contains($brSecret)) 'bol refresh check: no database id and no key in the report'
        Check ($r.Contains('Γραμμές «bol.com» στα sites (μόνο από το ευρετήριο του καταστήματος): CGW 4, HGW 4') -and $r.Contains('Ψευδώνυμα του bol.com με γραμμές: κανένα: 🟢 ΕΝΤΑΞΕΙ') -and $r.Contains('-Step scan-links')) 'bol refresh check: the bol.com rows per site, and where the link scan is'
        Check ((BRCount 'partner\.bol\.com') -eq 0 -and (BRCount "d1 execute home-gear-world --remote --json --command `"SELECT retailer, COUNT\(\*\) AS n FROM products WHERE retailer IN \('bol\.com'\) GROUP BY retailer") -eq 1 -and (BRCount "d1 execute car-gear-world --remote --json --command `"SELECT retailer, COUNT\(\*\) AS n FROM products WHERE is_active IN \(0, 1\) AND retailer IN \('bol\.com'\)") -eq 1) 'bol refresh check (P2-1): counts only through the retailer index (no link scan, is_active IN (0, 1) on the new layout)'
        BRFlag 'alias.flag' $true
        Check ((Run-BR @('-Step', 'check')) -eq 0 -and (BRLast 'BOL_REFRESH_CHECK_*.txt').Contains('🟡 ΠΡΟΣΟΧΗ: HGW (home-gear-world): 2 γραμμές με το όνομα «bol.com NL» (ψευδώνυμο του bol.com)')) 'bol refresh check: rows under a bol.com alias are a ΠΡΟΣΟΧΗ'
        BRFlag 'alias.flag' $false
        # the link scan: its own read-only step, which says that it reads every row
        BRFlag 'misname.flag' $true
        $before = BRCount 'partner\.bol\.com'
        Check ((Run-BR @('-Step', 'scan-links')) -eq 0 -and (BRCount 'partner\.bol\.com') -eq ($before + 10) -and (BRCount $brChanges) -eq 0) 'bol refresh scan-links: one read-only scan per site database, nothing changed'
        $r = BRLast 'BOL_REFRESH_SCAN-LINKS_*.txt'
        Check ($r.Contains('διαβάζει ΚΑΘΕ γραμμή') -and $r.Contains('ΜΙΑ φορά, πριν από την εισαγωγή') -and $r.Contains('🟡 ΠΡΟΣΟΧΗ: HGW (home-gear-world): 3 γραμμές με links του partner.bol.com έχουν το όνομα «bol.com NL»')) 'bol refresh scan-links (P2-5): says it reads every row; links under another retailer name are a ΠΡΟΣΟΧΗ'
        BRFlag 'misname.flag' $false
        # gw-run wiring: the tool runs through the runner, which names the chat at the end
        $gwOut = @(& $exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path (Join-Path $repo 'tools') 'gw-run.ps1') -LocalRepo $repo -Tool bol-refresh-setup -Step check -PcHome $brHome -SkipInstall -NoClipboard -Chat 'Manager test chat')
        Check ($LASTEXITCODE -eq 0 -and (($gwOut | ForEach-Object { "$_" }) -join "`n").Contains('Manager test chat')) 'bol refresh: runs through gw-run.ps1 -Tool bol-refresh-setup'
        # apply without -Apply, a wrong phrase, missing databases, keys or switch before apply: nothing changes
        Check ((Run-BR @('-Step', 'apply')) -eq 0 -and (BRCount $brChanges) -eq 0) 'bol refresh apply without -Apply: nothing changes'
        Check ((Run-BR @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ AWIN SYNC')) -eq 1 -and (BRCount $brChanges) -eq 0) 'bol refresh apply with the wrong phrase: nothing changes'
        BRFlag 'nosales.flag' $true
        Check ((Run-BR $brApply) -eq 5 -and (BRCount $brChanges) -eq 0) 'bol refresh apply without the sales database: stops (exit 5)'
        BRFlag 'nosales.flag' $false
        BRFlag 'nosite.flag' $true
        Check ((Run-BR $brApply) -eq 5 -and (BRCount $brChanges) -eq 0 -and (BRLast 'BOL_REFRESH_APPLY_*.txt').Contains('ΔΕΝ βρέθηκαν: pets-gear-world')) 'bol refresh apply with a site database missing: stops (exit 5), names it'
        BRFlag 'nosite.flag' $false
        Check ((Run-BR $brKeys) -eq 7 -and (BRCount $brChanges) -eq 0) 'bol refresh keys before any apply: stops (exit 7)'
        Check ((Run-BR @('-Step', 'disable', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ BOL ΑΝΑΝΕΩΣΗ ΠΑΥΣΗ')) -eq 7 -and (BRCount $brChanges) -eq 0) 'bol refresh disable before any apply: stops (exit 7)'
        # the live-version guard: a version without a commit never deploys
        $env:GW_GUARD_TEST_COMMIT = ''
        Check ((Run-BR $brApply) -eq 13 -and (BRCount $brChanges) -eq 0) 'bol refresh apply: no known code version, no change (exit 13)'
        $env:GW_GUARD_TEST_COMMIT = $brCommit
        # no restore point (of the sales database, or of one site database): nothing changes
        BRFlag 'ttfail.flag' $true
        Check ((Run-BR $brApply) -eq 11 -and (BRCount 'migrations apply| deploy --config|secret bulk|d1 export') -eq 0) 'bol refresh apply: no restore point, no change (exit 11)'
        BRFlag 'ttfail.flag' $false
        BRFlag 'ttsitefail.flag' $true
        Check ((Run-BR $brApply) -eq 11 -and (BRCount 'migrations apply| deploy --config|secret bulk') -eq 0) 'bol refresh apply: no restore point of a site database, no change (exit 11)'
        BRFlag 'ttsitefail.flag' $false
        # a failing deploy stops before the keys; the undo drops only the tables this run made
        BRFlag 'deployfail.flag' $true
        $env:GW_TEST_BOL_API = 'ok'
        Check ((Run-BR $brApply) -eq 7 -and (BRCount 'secret bulk') -eq 0) 'bol refresh apply: a failing deploy stops before the keys (exit 7)'
        $r = BRLast 'BOL_REFRESH_APPLY_*.txt'
        Check ($r.Contains('DROP TABLE IF EXISTS bol_refresh_runs') -and $r.Contains('DROP TABLE IF EXISTS d1_migrations_bol_refresh') -and -not $r.Contains('wrangler delete --name')) 'bol refresh apply: after a failed deploy the undo drops only the new tables'
        BRFlag 'deployfail.flag' $false
        # keys that bol.com refuses are not stored; the Worker made in this run is the undo (with the warning)
        $env:GW_TEST_BOL_API = 'refused'
        Check ((Run-BR $brApply) -eq 8 -and (BRCount 'secret bulk') -eq 0) 'bol refresh apply: refused keys are not stored (exit 8)'
        $r = BRLast 'BOL_REFRESH_APPLY_*.txt'
        Check ($r.Contains('ΔΕΝ δέχτηκε τα κλειδιά (401)') -and -not $r.Contains($brId) -and -not $r.Contains($brSecret)) 'bol refresh apply: the report says bol.com refused the keys, without the keys'
        Check ($r.Contains('wrangler delete --name gear-world-bol-refresh') -and $r.Contains('tools/bol-remove.ps1') -and -not $r.Contains('DROP TABLE') -and -not $r.Contains('secret delete')) 'bol refresh apply: the undo names the Worker this run made, with the warning to remove the bol.com products first'
        Check ((BRCount (' deploy --config [^\r\n]* --var GW_COMMIT:' + $brCommit)) -ge 1 -and (BRText (Join-Path $brState 'commit.txt')).Trim() -eq $brCommit) 'bol refresh apply: deployed with its version, which is written to bol_refresh_meta'
        $cfg = BRText (Join-Path $brWork 'wrangler.jsonc')
        Check ($cfg.Contains($brIds['gear-world-awin']) -and $cfg.Contains($brIds['pets-gear-world']) -and $cfg.Contains($brIds['construction-gear-customers']) -and -not $cfg.Contains($brIds['technology-gear-world']) -and -not $cfg.Contains('REPLACE_WITH') -and $cfg.Contains('"workers_dev": false') -and -not $cfg.Contains('"routes"') -and -not $cfg.Contains($brSecret)) 'bol refresh apply: the config on the PC has the 11 database ids found by name, no public address, no key'
        Check (@(Get-ChildItem -LiteralPath (Join-Path (Join-Path $repo 'sites') 'bol-refresh') -Recurse -File | Where-Object { $_.Name -eq 'wrangler.jsonc' }).Count -eq 0) 'bol refresh apply: no real wrangler.jsonc in the repo folder'
        # blocked (403/429): not stored, no new try
        $env:GW_TEST_BOL_API = 'blocked'
        Check ((Run-BR $brKeys) -eq 8 -and (BRCount 'secret bulk') -eq 0 -and (BRLast 'BOL_REFRESH_KEYS_*.txt').Contains('403/429')) 'bol refresh keys: bol.com answering 403/429 stores nothing (exit 8)'
        # with approval: the keys from the PC's DPAPI file, after the backup, the tables, the Worker and its version
        $env:GW_TEST_BOL_API = 'ok'
        Check ((Run-BR @('-Step', 'apply', '-Apply', '-Approve', 'Εγκρίνω bol ανανέωση')) -eq 0) 'bol refresh apply with approval: exit 0'
        $c = BRText $brCalls
        Check ($c.LastIndexOf('time-travel info gear-world-awin') -lt $c.LastIndexOf('d1 export gear-world-awin') -and $c.LastIndexOf('d1 export gear-world-awin') -lt $c.LastIndexOf('time-travel info pets-gear-world') -and $c.LastIndexOf('time-travel info pets-gear-world') -lt $c.LastIndexOf('migrations apply gear-world-awin --remote') -and $c.LastIndexOf('migrations apply gear-world-awin --remote') -lt $c.LastIndexOf(' deploy --config') -and $c.LastIndexOf(' deploy --config') -lt $c.LastIndexOf('INSERT INTO bol_refresh_meta') -and $c.LastIndexOf('INSERT INTO bol_refresh_meta') -lt $c.LastIndexOf('secret bulk --name gear-world-bol-refresh')) 'bol refresh apply: backup (11 restore points), tables, Worker, its version, then the two keys'
        Check ((BRCount 'migrations apply construction-gear-customers|migrations apply car-gear-world|migrations apply pets-gear-world') -eq 0) 'bol refresh apply: migrations only on gear-world-awin, never on a site database'
        Check ((BRPair $brId $brSecret) -and (BRCount 'secret bulk') -eq 1 -and (BRCount 'secret put') -eq 0 -and -not $c.Contains($brId) -and -not $c.Contains($brSecret)) 'bol refresh apply: both PC keys in ONE request (secret bulk) through wrangler''s input, never on a command line'
        $r = BRLast 'BOL_REFRESH_APPLY_*.txt'
        Check ($r.Contains('Αποτέλεσμα: 🟢 ΕΤΟΙΜΟ') -and $r.Contains('κρυπτογραφημένο αρχείο του υπολογιστή') -and -not $r.Contains($brId) -and -not $r.Contains($brSecret) -and -not $r.Contains($brIds['gear-world-awin']) -and -not $r.Contains($brVer) -and -not $r.Contains($brBm)) 'bol refresh apply: ready, without keys, database ids, the version or the restore point'
        Check ($r.Contains('secret delete BOL_CATALOG_CLIENT_SECRET --name gear-world-bol-refresh') -and $r.Contains('npx wrangler rollback') -and $r.Contains('time-travel restore gear-world-awin') -and $r.Contains('-Step disable') -and $r.Contains('στο rollback.txt') -and -not $r.Contains('wrangler delete --name')) 'bol refresh apply: the undo names the keys, the previous code, the restore point and the switch'
        Check ($r.Contains('ΣΒΗΝΕΤΑΙ από τον Worker') -and $r.Contains('bol-api.dat.old-') -and $r.Contains('Οι εντολές αναίρεσης (npx wrangler ...) τρέχουν στον φάκελο: ') -and $r.Contains('gear-world-bol-refresh\deploy\')) 'bol refresh apply (P3): the undo says the keys are deleted, how to put keys back, and the folder of the undo commands'
        $bk = @(Get-ChildItem -LiteralPath (Join-Path $brWork 'backups') -Directory | Sort-Object Name | Select-Object -Last 1)
        $rb = BRText (Join-Path $bk[0].FullName 'rollback.txt')
        Check ($bk.Count -eq 1 -and $rb.Contains($brBm) -and $rb.Contains('npx wrangler rollback ' + $brVer + ' --name gear-world-bol-refresh') -and $rb.Contains('time-travel restore pets-gear-world') -and $rb.Contains('time-travel restore construction-gear-customers') -and (Test-Path -LiteralPath (Join-Path $bk[0].FullName 'gear-world-awin.sql'))) 'bol refresh apply: dated backup folder with the database copy, the 11 restore points and the rollback'
        Check ($r.Contains('⏸ ΣΕ ΠΑΥΣΗ') -and $r.Contains('🟢 ΕΝΤΑΞΕΙ  κλήσεις 281') -and $r.Contains('🔴 ΠΡΟΒΛΗΜΑ') -and $r.Contains('Διακόπτης (kill switch): ΑΝΟΙΧΤΟΣ')) 'bol refresh apply: the last runs in words (ok, held, problem) and the switch'
        # again: the keys are there and kept; the Worker deployed again
        $puts = BRCount 'secret bulk'
        $deploys = BRCount ' deploy --config'
        Check ((Run-BR $brApply) -eq 0 -and (BRCount 'secret bulk') -eq $puts -and (BRCount ' deploy --config') -eq ($deploys + 1)) 'bol refresh apply again: keys kept, the Worker deployed again'
        Check ((BRLast 'BOL_REFRESH_APPLY_*.txt').Contains('ΠΑΡΑΛΕΙΦΘΗΚΕ (κρατήθηκαν τα κλειδιά')) 'bol refresh apply again: the kept keys are told'
        Check ((Run-BR ($brApply + @('-ReplaceKeys'))) -eq 0 -and (BRCount 'secret bulk') -eq ($puts + 1)) 'bol refresh apply -ReplaceKeys: the two keys stored again, in one request'
        BRFlag 'bulkfail.flag' $true
        $before = BRBulk
        Check ((Run-BR $brKeys) -eq 8 -and (BRBulk) -eq $before -and (BRLast 'BOL_REFRESH_KEYS_*.txt').Contains('Μπαίνουν και τα δύο μαζί σε μία αίτηση')) 'bol refresh keys (P3): a failing upload changes neither key (both or neither)'
        BRFlag 'bulkfail.flag' $false
        # keys only: the apply phrase is not the keys phrase; the PC keys, or the hidden prompt when there is no file
        Check ((Run-BR @('-Step', 'keys', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ BOL ΑΝΑΝΕΩΣΗ')) -eq 1) 'bol refresh keys: the apply phrase is not the keys phrase (exit 1)'
        $deploys = BRCount ' deploy --config|migrations apply|time-travel|d1 export'
        Check ((Run-BRP 'GW_TEST_BRK_' ($brKeys + @('-SecretFile', $brNoKeys))) -eq 0 -and (BRPair 'promptCatalogId0001' 'promptCatalogSecret0123456789') -and (BRCount ' deploy --config|migrations apply|time-travel|d1 export') -eq $deploys) 'bol refresh keys: no file on the PC, the keys from the hidden prompt; no deploy, migration or backup'
        $r = BRLast 'BOL_REFRESH_KEYS_*.txt'
        Check ($r.Contains('την κρυφή ερώτηση') -and -not $r.Contains('promptCatalogSecret0123456789') -and -not (BRText $brCalls).Contains('promptCatalogSecret0123456789') -and $r.Contains('secret delete BOL_CATALOG_CLIENT_ID') -and -not $r.Contains('time-travel restore')) 'bol refresh keys: no key in the report or on a command line; the undo names the keys only'
        $puts = BRCount 'secret bulk'
        Check ((Run-BR ($brKeys + @('-SecretFile', $brNoKeys))) -eq 0 -and (BRCount 'secret bulk') -eq $puts -and (BRLast 'BOL_REFRESH_KEYS_*.txt').Contains('ΠΑΡΑΛΕΙΦΘΗΚΕ')) 'bol refresh keys: Enter at the hidden prompt changes nothing (ΠΑΡΑΛΕΙΦΘΗΚΕ)'
        $env:GW_TEST_BRS_BOL_CATALOG_CLIENT_ID = 'short'
        $env:GW_TEST_BRS_BOL_CATALOG_CLIENT_SECRET = 'short'
        Check ((Run-BRP 'GW_TEST_BRS_' ($brKeys + @('-SecretFile', $brNoKeys))) -eq 8 -and (BRCount 'secret bulk') -eq $puts) 'bol refresh keys: keys that do not look right are not stored (exit 8)'
        Check ((Run-BR $brKeys) -eq 0 -and (BRPair $brId $brSecret)) 'bol refresh keys: the PC keys again (after new keys in bol-feed-download)'
        # unreadable key names: no key is touched
        BRFlag 'listfail.flag' $true
        $puts = BRCount 'secret bulk'
        Check ((Run-BR ($brApply + @('-ReplaceKeys'))) -eq 14 -and (BRCount 'secret bulk') -eq $puts) 'bol refresh apply: key names unreadable, no key changed (exit 14)'
        BRFlag 'listfail.flag' $false
        # the kill switch: off and on, each with its own phrase
        Check ((Run-BR @('-Step', 'disable')) -eq 0 -and (BRText (Join-Path $brState 'enabled.txt')).Trim() -eq '1') 'bol refresh disable without -Apply: nothing changes'
        Check ((Run-BR @('-Step', 'disable', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ BOL ΑΝΑΝΕΩΣΗ ΕΝΑΡΞΗ')) -eq 1 -and (BRText (Join-Path $brState 'enabled.txt')).Trim() -eq '1') 'bol refresh disable with the enable phrase: nothing changes (exit 1)'
        Check ((Run-BR @('-Step', 'disable', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ BOL ΑΝΑΝΕΩΣΗ ΠΑΥΣΗ')) -eq 0 -and (BRText (Join-Path $brState 'enabled.txt')).Trim() -eq '0') 'bol refresh disable: the switch is off'
        $r = BRLast 'BOL_REFRESH_DISABLE_*.txt'
        Check ($r.Contains('ΚΛΕΙΣΤΟΣ') -and $r.Contains('-Step enable') -and $r.Contains('δεν ελέγχθηκε 24 ώρες κρύβεται')) 'bol refresh disable: the report says what still happens and how to turn it on'
        Check ($r.Contains('⏸ Σε παύση: τον έκλεισες με -Step disable') -and -not $r.Contains('ΠΡΟΒΛΗΜΑ: τον έκλεισε')) 'bol refresh disable: the owner''s pause is a pause, not a ΠΡΟΒΛΗΜΑ'
        # the removal tool closed it (disabled_reason 'removal tool ...'): a pause, never the Worker's ΠΡΟΒΛΗΜΑ
        Write-Utf8 (Join-Path $brState 'disabled.txt') 'removal tool 2026-11-21 06:00'
        $r = ''
        if ((Run-BR @('-Step', 'check')) -eq 0) { $r = BRLast 'BOL_REFRESH_CHECK_*.txt' }
        Check ($r.Contains('ΚΛΕΙΣΤΟ από το εργαλείο αφαίρεσης') -and $r.Contains('2026-11-21 06:00') -and -not $r.Contains('ΠΡΟΒΛΗΜΑ: τον έκλεισε')) 'bol refresh check: closed by the removal tool is shown as a pause (ΚΛΕΙΣΤΟ από το εργαλείο αφαίρεσης), not a ΠΡΟΒΛΗΜΑ'
        Check ((Run-BR $brApply) -eq 0 -and (BRLast 'BOL_REFRESH_APPLY_*.txt').Contains('Ο διακόπτης έμεινε ΚΛΕΙΣΤΟΣ: το apply δεν τον ανοίγει ποτέ') -and (BRText (Join-Path $brState 'enabled.txt')).Trim() -eq '0') 'bol refresh apply (P2-6) never turns a switch on that is off (the removal tool''s first step), and says so'
        # the Worker turned it off itself after a 401/403: check says so in words and what to do; enable clears the reason
        Write-Utf8 (Join-Path $brState 'disabled.txt') 'worker 2026-11-21T04:13:05.000Z: bol.com answered 401 (token); turn on with -Step enable'
        Check ((Run-BR @('-Step', 'check')) -eq 0 -and (BRLast 'BOL_REFRESH_CHECK_*.txt').Contains('🔴 ΠΡΟΒΛΗΜΑ: τον έκλεισε ο ίδιος ο Worker') -and (BRLast 'BOL_REFRESH_CHECK_*.txt').Contains('bol.com answered 401 (token)')) 'bol refresh check (P1-2): a switch the Worker turned off after a 401 is a ΠΡΟΒΛΗΜΑ, with the reason'
        Check ((Run-BR @('-Step', 'enable', '-Apply', '-Approve', 'εγκρινω bol ανανεωση εναρξη')) -eq 0 -and (BRText (Join-Path $brState 'enabled.txt')).Trim() -eq '1' -and -not (Test-Path -LiteralPath (Join-Path $brState 'disabled.txt'))) 'bol refresh enable: the switch is on again and the Worker''s reason cleared'
        # the guard: a Worker that runs a version this one does not contain is never replaced; a Worker that does not
        # say its version yet is not replaced either
        Write-Utf8 (Join-Path $brState 'commit.txt') ('cd' * 20)
        $env:GW_GUARD_TEST_COMPARE = 'behind'
        $before = BRCount $brChanges
        Check ((Run-BR $brApply) -eq 13 -and (BRCount $brChanges) -eq $before) 'bol refresh apply: the Worker runs a newer version, no change (exit 13)'
        Check ((BRLast 'BOL_REFRESH_APPLY_*.txt').Contains('ΔΕΝ έχει μέσα την έκδοση του Worker cdcdcdc')) 'bol refresh apply: the report says which version would be lost'
        $env:GW_GUARD_TEST_COMPARE = 'ahead'
        Remove-Item -LiteralPath (Join-Path $brState 'commit.txt') -Force
        Check ((Run-BR $brApply) -eq 13 -and (BRCount $brChanges) -eq $before -and (BRLast 'BOL_REFRESH_APPLY_*.txt').Contains('δεν διάβασα ποια έκδοση τρέχει ο Worker')) 'bol refresh apply: a Worker that does not say its version is not replaced (exit 13)'
        Write-Utf8 (Join-Path $brState 'commit.txt') $brCommit
        # P3: the Worker exists but its tables are gone (a restore of gear-world-awin): only the tables, then a clear stop
        BRFlag 'migrated.flag' $false
        $deploys = BRCount ' deploy --config|secret bulk'
        Check ((Run-BR $brApply) -eq 13 -and (BRCount ' deploy --config|secret bulk') -eq $deploys -and (Test-Path -LiteralPath (Join-Path $brState 'migrated.flag'))) 'bol refresh apply: Worker without its tables, only the tables are made and it stops (exit 13), no deploy, no keys'
        $r = BRLast 'BOL_REFRESH_APPLY_*.txt'
        Check ($r.Contains('Ο Worker υπάρχει, αλλά οι πίνακές του') -and $r.Contains('ΣΤΑΜΑΤΗΣΑ ΣΚΟΠΙΜΑ μετά τους πίνακες') -and $r.Contains('ξανατρέξε την ίδια εντολή') -and $r.Contains('DROP TABLE IF EXISTS bol_refresh_checked')) 'bol refresh apply: the report explains the next step and the undo of the new tables'
        Check ((Run-BR $brApply) -eq 0) 'bol refresh apply after the tables are back: exit 0'
        # check afterwards: the Worker, its keys by name, the switch, the last runs
        Check ((Run-BR @('-Step', 'check')) -eq 0) 'bol refresh check after apply: exit 0'
        $r = BRLast 'BOL_REFRESH_CHECK_*.txt'
        Check ($r.Contains('Worker gear-world-bol-refresh: υπάρχει') -and $r.Contains('Κλειδιά του Worker: υπάρχουν (BOL_CATALOG_CLIENT_ID, BOL_CATALOG_CLIENT_SECRET, μόνο ονόματα)') -and $r.Contains('Έκδοση κώδικα του Worker: ' + $brCommit.Substring(0, 7)) -and $r.Contains('Πίνακες της ανανέωσης: υπάρχουν όλοι') -and -not $r.Contains($brSecret)) 'bol refresh check after apply: Worker, keys by name, version and tables'
    } finally {
        $env:PATH = $oldPath
        foreach ($v in @('GW_FAKE_STATE', 'GW_TEST_BOL_API', 'GW_TEST_BRK_BOL_CATALOG_CLIENT_ID', 'GW_TEST_BRK_BOL_CATALOG_CLIENT_SECRET', 'GW_TEST_BRS_BOL_CATALOG_CLIENT_ID', 'GW_TEST_BRS_BOL_CATALOG_CLIENT_SECRET')) { Remove-Item ('Env:\' + $v) -ErrorAction SilentlyContinue }
        $env:GW_GUARD_TEST_COMMIT = $brCommit
        $env:GW_GUARD_TEST_COMPARE = 'ahead'
    }
}

# 18. hub-members.ps1 (the one member list in the Hub, lessons L92) with a fake wrangler (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'hub-members.ps1 (fake wrangler)'
    $mTool = Join-Path (Join-Path $repo 'tools') 'hub-members.ps1'
    $mHome = Join-Path $work 'mbr-home'
    $mState = Join-Path $work 'mbr-state'
    $mBin = Join-Path $work 'mbr-bin'
    $mOut = Join-Path $mHome 'gear-world-reports'
    $mWork = Join-Path $mHome 'gear-world-members'
    $mHub = Join-Path $mHome 'gear-world-hub'
    New-Item -ItemType Directory -Path $mState, $mBin, $mHub -Force | Out-Null
    Write-Utf8 (Join-Path $mHub 'wrangler.toml') "name = `"gear-world-hub`"`r`nmain = `"worker.js`"`r`n`r`n[[services]]`r`nbinding = `"POSTERS`"`r`nservice = `"gear-world-posters`"`r`n"
    $mBook = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    $mBase = '{"name":"id"},{"name":"email"},{"name":"locale"},{"name":"marketing_consent"},{"name":"consent_version"},{"name":"source"},{"name":"status"},{"name":"created_at"},{"name":"updated_at"}'
    $mMl = ',{"name":"ml_status"},{"name":"ml_synced_at"},{"name":"ml_attempts"},{"name":"ml_error"}'
    $mNew = ',{"name":"site"},{"name":"first_name"},{"name":"country"},{"name":"member_source"},{"name":"mailerlite_group"},{"name":"mailerlite_status"},{"name":"mailerlite_tries"},{"name":"mailerlite_synced_at"}'
    $mNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /L /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /L /C:"time-travel info" >nul && goto tt',
        'echo %* | findstr /L /C:"--file" >nul && goto d1file',
        'echo %* | findstr /L /C:"PRAGMA table_info" >nul && goto pragma',
        'echo %* | findstr /L /C:"substr(member_source" >nul && goto after',
        'echo %* | findstr /L /C:"SELECT * FROM hub_subscribers" >nul && goto allrows',
        'echo %* | findstr /L /C:"FROM hub_subscribers" >nul && goto hubcount',
        'echo %* | findstr /L /C:"construction-gear-customers" >nul && goto cgw',
        'echo %* | findstr /L /C:"mens-gear-world" >nul && goto mgw',
        'echo %* | findstr /L /C:"FROM customers" >nul && goto none',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        'exit /b 0',
        ':tt',
        ('echo The current bookmark is ' + $mBook),
        'exit /b 0',
        ':pragma',
        'if exist "%GW_FAKE_STATE%\noml.flag" goto pragmaold',
        ('if exist "%GW_FAKE_STATE%\migrated.flag" echo [{"results":[' + $mBase + $mMl + $mNew + '],"success":true}]'),
        ('if not exist "%GW_FAKE_STATE%\migrated.flag" echo [{"results":[' + $mBase + $mMl + '],"success":true}]'),
        'exit /b 0',
        ':pragmaold',
        ('echo [{"results":[' + $mBase + '],"success":true}]'),
        'exit /b 0',
        ':hubcount',
        'echo [{"results":[{"n":1,"c":1}],"success":true}]',
        'exit /b 0',
        ':allrows',
        'echo [{"results":[{"id":1,"email":"first@hub.example","marketing_consent":1}],"success":true}]',
        'exit /b 0',
        ':after',
        'echo [{"results":[{"n":3,"c":2,"r":2,"p":0}],"success":true}]',
        'exit /b 0',
        ':cgw',
        'echo [{"results":[{"email":"Maria.K@Example.com ","first_name":"Maria","country":"GB","marketing_consent":1,"created_at":"2026-09-20 10:00:00"},{"email":"bob@builder.example","first_name":"Bob","country":"GB","marketing_consent":0,"created_at":"2026-09-21 10:00:00"}],"success":true}]',
        'exit /b 0',
        ':mgw',
        'echo [{"results":[{"email":"not-an-email","first_name":"X","country":null,"marketing_consent":1,"created_at":null}],"success":true}]',
        'exit /b 0',
        ':none',
        'echo [{"results":[],"success":true}]',
        'exit /b 0',
        ':d1file',
        'set NEXT=',
        'for %%a in (%*) do (',
        '  if defined NEXT copy /y %%a "%GW_FAKE_STATE%\import.sql" >nul',
        '  set NEXT=',
        '  if /i "%%~a"=="--file" set NEXT=1',
        ')',
        'echo migrated> "%GW_FAKE_STATE%\migrated.flag"',
        'echo OK',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $mBin 'npx.cmd'), $mNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $mBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $mState
    $mCalls = Join-Path $mState 'calls.log'
    function Run-M([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $mTool, '-PcHome', $mHome, '-SkipInstall', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function MText([string]$p) { if (Test-Path -LiteralPath $p) { return [System.IO.File]::ReadAllText($p) } else { return '' } }
    function MLast([string]$filter) {
        $f = @(Get-ChildItem -LiteralPath $mOut -Filter $filter -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($f.Count -eq 0) { return '' }
        return [System.IO.File]::ReadAllText($f[0].FullName)
    }
    try {
        # A Hub without the MailerLite fields of email step 5 (ml_status): nothing changes
        Write-Utf8 (Join-Path $mState 'noml.flag') 'old'
        Check ((Run-M @('-Step', 'check')) -eq 2) 'members check before email step 5: ΠΡΟΣΟΧΗ (exit 2)'
        Check ((Run-M @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB MEMBERS')) -eq 7 -and -not ((MText $mCalls) -match '--file|time-travel')) 'members apply before email step 5: stops, nothing changes'
        Remove-Item -LiteralPath (Join-Path $mState 'noml.flag') -Force
        Check ((Run-M @('-Step', 'check')) -eq 0) 'members check: exit 0'
        $r = MLast 'HUB_MEMBERS_CHECK_*.txt'
        Check ($r.Contains('CGW: 2 μέλη, 1 με συγκατάθεση') -and $r.Contains('MGW: 0 μέλη, 0 με συγκατάθεση (1 χωρίς σωστό email') -and $r.Contains('λείπουν 8') -and $r.Contains('κράτηση')) 'members check: counts per site, the missing fields and the hold'
        Check ($r.Contains('m***@example.com') -and -not $r.Contains('maria.k@example.com') -and -not $r.Contains('bob@builder.example')) 'members check: email addresses only masked in the report'
        Check (-not ((MText $mCalls) -match '--file|secret')) 'members check: nothing changed'
        Check ((Run-M @('-Step', 'apply')) -eq 0 -and -not ((MText $mCalls) -match '--file')) 'members apply without -Apply: nothing changes'
        Check ((Run-M @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ DEAL UPDATES')) -eq 1 -and -not ((MText $mCalls) -match '--file')) 'members apply with the wrong phrase: nothing changes'
        Check ((Run-M @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB MEMBERS')) -eq 0) 'members apply with approval: exit 0'
        $sql = MText (Join-Path $mState 'import.sql')
        Check ($sql.Contains('ALTER TABLE hub_subscribers ADD COLUMN member_source TEXT;') -and $sql.Contains('CREATE TABLE IF NOT EXISTS member_rate') -and -not $sql.Contains("SET mailerlite_group")) 'members apply: the new fields and the limits table'
        Check ($sql.Contains("'maria.k@example.com', 'en-GB', 1") -and $sql.Contains("'bob@builder.example', 'en-GB', 0") -and $sql.Contains("'Maria'") -and -not $sql.Contains('not-an-email') -and $sql.Contains("'rewards:cgw', 'hold')")) 'members apply: the Rewards members with their consent, on hold; a wrong email is left out'
        Check ($sql.Contains("SET ml_status = 'hold' WHERE substr(member_source, 1, 8) = 'rewards:' AND ml_status = 'pending' AND ml_synced_at IS NULL")) 'members apply: Rewards members still waiting for MailerLite go on hold (L92)'
        Check ($sql.Contains('marketing_consent = MAX(hub_subscribers.marketing_consent, excluded.marketing_consent)') -and -not ($sql -match '(?i)\b(DELETE|DROP)\b|phone|last_name|trade') -and -not ($sql -match "(?i)ON CONFLICT[^;]*ml_status")) 'members apply: nobody deleted, consent never taken away, the MailerLite state of a member already there never changes'
        Check (@(Get-ChildItem -LiteralPath $mWork -Filter 'members-*.sql' -ErrorAction SilentlyContinue).Count -eq 0) 'members apply: the file with the email addresses does not stay on the disk'
        $bk = @(Get-ChildItem -LiteralPath (Join-Path $mWork 'backups') -Directory | Select-Object -Last 1)
        Check ($bk.Count -eq 1 -and (MText (Join-Path $bk[0].FullName 'rollback.txt')).Contains('--bookmark=' + $mBook) -and (Test-Path -LiteralPath (Join-Path $bk[0].FullName 'hub_subscribers.json'))) 'members apply: restore point and all members from before, in the backup'
        Check (-not (MText (Join-Path $mHub 'wrangler.toml')).Contains('crons') -and -not ((MText $mCalls) -match 'secret')) 'members apply: the Hub config and its secrets are not touched'
        $r = MLast 'HUB_MEMBERS_APPLY_*.txt'
        Check ($r.Contains('ΕΤΟΙΜΟ') -and -not $r.Contains('maria.k@example.com') -and -not $r.Contains($mBook)) 'members apply: report ready, without the email addresses or the bookmark'
        # again: the fields are there, nothing is added twice
        Check ((Run-M @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB MEMBERS')) -eq 0) 'members apply again: exit 0'
        $sql = MText (Join-Path $mState 'import.sql')
        Check (-not $sql.Contains('ALTER TABLE') -and $sql.Contains("'maria.k@example.com'")) 'members apply again: no field added twice'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 19. deal-updates-sites.ps1 ("Get deal updates" on the 12 sites, lessons L92) with fake site tools (Windows only)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'deal-updates-sites.ps1 (fake site tools)'
    $dTool = Join-Path (Join-Path $repo 'tools') 'deal-updates-sites.ps1'
    $dHome = Join-Path $work 'dus-home'
    $dState = Join-Path $work 'dus-state'
    $dTools = Join-Path $work 'dus-tools'
    $dOut = Join-Path $dHome 'gear-world-reports'
    New-Item -ItemType Directory -Path $dState, $dTools -Force | Out-Null
    $dDb = [guid]::NewGuid().ToString()
    $dPc = @{ 'sporty-gear-world' = 'sportygearworld.com'; 'technology-gear-world' = 'technologygearworld.com'; 'car-gear-world' = 'cargearworld.com'; 'travel-gear-world' = 'travelgearworld.com'; 'biker-gear-world' = 'bikergearworld.com'; 'gaming-gear-world' = 'gaminggearworld.com' }
    foreach ($k in $dPc.Keys) {
        Write-Utf8 (Join-Path (Join-Path $dHome $k) 'wrangler.jsonc') ("// $k`r`n{`r`n  `"name`": `"$k`",`r`n  `"main`": `"worker.js`",`r`n  `"d1_databases`": [{ `"binding`": `"DB`", `"database_name`": `"$k`", `"database_id`": `"$dDb`" }],`r`n  `"services`": [{ `"binding`": `"POSTERS`", `"service`": `"gear-world-posters`" }],`r`n  `"observability`": { `"enabled`": true },`r`n  `"routes`": [{ `"pattern`": `"$($dPc[$k])`", `"custom_domain`": true }]`r`n}`r`n")
    }
    $dBaseNo = Join-Path $work 'dus-baseline-no.txt'
    $dBaseYes = Join-Path $work 'dus-baseline-yes.txt'
    Write-Utf8 $dBaseNo "# version: old hub`nworker.js | 1 | abc | file`n"
    Write-Utf8 $dBaseYes "# version: hub with members`nworker.js | 1 | abc | file`nmembers.js | 1 | def | file`n"
    $dFake = @(
        'param([string]$Step, [switch]$Apply, [string]$Approve, [string]$OutDir, [switch]$NoClipboard)',
        '$name = [System.IO.Path]::GetFileNameWithoutExtension($PSCommandPath)',
        'Add-Content -LiteralPath (Join-Path $env:GW_FAKE_STATE ''sites.log'') -Value (''{0} {1} {2} {3}'' -f $name, $Step, [bool]$Apply, $Approve)',
        'if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }',
        'Set-Content -LiteralPath (Join-Path $OutDir ($name + ''-fake-report.txt'')) -Value (''fake report of '' + $name)',
        'if (Test-Path -LiteralPath (Join-Path $env:GW_FAKE_STATE (''fail-'' + $name + ''.flag''))) { exit 9 }',
        'exit 0'
    ) -join "`r`n"
    $dNames = @('sgw-cloudflare', 'tgw-cloudflare', 'agw-cloudflare', 'vgw-cloudflare', 'bgw-cloudflare', 'pgw-cloudflare', 'cgw-engine', 'mgw-engine', 'wgw-engine', 'kgw-engine', 'hgw-engine', 'ggw-engine')
    foreach ($t in $dNames) { [System.IO.File]::WriteAllText((Join-Path $dTools ($t + '.ps1')), $dFake + "`r`n", [System.Text.Encoding]::ASCII) }
    $env:GW_FAKE_STATE = $dState
    $dSites = Join-Path $dState 'sites.log'
    function Run-D([string]$base, [string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $dTool, '-PcHome', $dHome, '-BaselineFile', $base, '-SiteToolDir', $dTools, '-NoClipboard', '-NoHttpCheck') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function DText([string]$p) { if (Test-Path -LiteralPath $p) { return [System.IO.File]::ReadAllText($p) } else { return '' } }
    function DLast([string]$filter) {
        $f = @(Get-ChildItem -LiteralPath $dOut -Filter $filter -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($f.Count -eq 0) { return '' }
        return [System.IO.File]::ReadAllText($f[0].FullName)
    }
    function DHubCount { $n = 0; foreach ($k in $dPc.Keys) { $n += ([regex]::Matches((DText (Join-Path (Join-Path $dHome $k) 'wrangler.jsonc')), '"HUB"')).Count }; return $n }
    try {
        Check ((Run-D $dBaseNo @('-Step', 'check')) -eq 2 -and (DLast 'DEAL_UPDATES_CHECK_*.txt').Contains('ΔΕΝ είναι ακόμα live')) 'deal updates check: waits for the Hub with the member list (exit 2)'
        Check ((Run-D $dBaseNo @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ DEAL UPDATES')) -eq 8 -and -not (Test-Path -LiteralPath $dSites) -and (DHubCount) -eq 0) 'deal updates apply before the Hub: nothing changes (exit 8)'
        Check ((Run-D $dBaseYes @('-Step', 'check')) -eq 0) 'deal updates check with the new Hub live: exit 0'
        $r = DLast 'DEAL_UPDATES_CHECK_*.txt'
        Check ($r.Contains('SGW: HUB θα μπει') -and $r.Contains('PGW: HUB θα μπει') -and $r.Contains('SGW, TGW, AGW, VGW, BGW, PGW, CGW, MGW, WGW, KGW, HGW, GGW')) 'deal updates check: the 6 configs and the 12 sites in the plan'
        Check ((Run-D $dBaseYes @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB MEMBERS')) -eq 1 -and -not (Test-Path -LiteralPath $dSites) -and (DHubCount) -eq 0) 'deal updates apply with the wrong phrase: nothing changes'
        Write-Utf8 (Join-Path $dState 'fail-wgw-engine.flag') 'fail'
        Check ((Run-D $dBaseYes @('-Step', 'apply', '-Apply', '-Approve', 'egkrino deal updates')) -eq 12) 'deal updates apply: a failing site stops the run (exit 12)'
        $s = DText $dSites
        Check ($s.Contains('wgw-engine update True EGKRINO WGW UPDATE') -and -not $s.Contains('kgw-engine') -and (DLast 'DEAL_UPDATES_APPLY_*.txt').Contains('fake report of wgw-engine')) 'deal updates apply: after the failing site, no other site; its report is quoted'
        Remove-Item -LiteralPath (Join-Path $dState 'fail-wgw-engine.flag') -Force
        Remove-Item -LiteralPath $dSites -Force
        Check ((Run-D $dBaseYes @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ DEAL UPDATES')) -eq 0) 'deal updates apply with approval: exit 0'
        $lines = @((DText $dSites) -split "`r?`n" | Where-Object { $_ })
        Check ((($lines | ForEach-Object { ($_ -split ' ')[0] }) -join ',') -eq ($dNames -join ',')) 'deal updates apply: the 12 sites in order, newer ones first'
        Check (@($lines | Where-Object { $_ -notmatch ' update True EGKRINO [A-Z]{3} UPDATE$' }).Count -eq 0) 'deal updates apply: every site with its own update step and phrase'
        Check ((DHubCount) -eq 6) 'deal updates apply: HUB once in each of the 6 configs'
        foreach ($k in $dPc.Keys) { $t = DText (Join-Path (Join-Path $dHome $k) 'wrangler.jsonc'); Check ($t.Contains('"POSTERS"') -and $t.Contains($dDb) -and $t.Contains('"routes"')) ('deal updates apply: the rest of the config of ' + $k + ' is kept') }
        $bks = @(Get-ChildItem -LiteralPath (Join-Path (Join-Path $dHome 'gear-world-deal-updates') 'backups') -Directory)
        Check ($bks.Count -ge 1 -and -not (DText (Join-Path $bks[0].FullName 'sgw.wrangler.jsonc')).Contains('"HUB"')) 'deal updates apply: the copies are from before the change'
        Check ((Run-D $dBaseYes @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ DEAL UPDATES')) -eq 0 -and (DHubCount) -eq 6) 'deal updates apply again: exit 0, HUB still once'
    } finally {
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 20. google-ads-sites.ps1 (Google Ads tag and its label on the 13 sites, lessons L93) with fake site tools (Windows only)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'google-ads-sites.ps1 (fake site tools)'
    $gTool = Join-Path (Join-Path $repo 'tools') 'google-ads-sites.ps1'
    $gHome = Join-Path $work 'gas-home'
    $gState = Join-Path $work 'gas-state'
    $gTools = Join-Path $work 'gas-tools'
    $gOut = Join-Path $gHome 'gear-world-reports'
    New-Item -ItemType Directory -Path $gState, $gTools -Force | Out-Null
    $gFake = @(
        'param([string]$Step, [switch]$Apply, [string]$Approve, [string]$OutDir, [switch]$NoClipboard)',
        '$name = [System.IO.Path]::GetFileNameWithoutExtension($PSCommandPath)',
        'Add-Content -LiteralPath (Join-Path $env:GW_FAKE_STATE ''sites.log'') -Value (''{0} {1} {2} {3}'' -f $name, $Step, [bool]$Apply, $Approve)',
        'if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }',
        'Set-Content -LiteralPath (Join-Path $OutDir ($name + ''-fake-report.txt'')) -Value (''fake report of '' + $name)',
        'if (Test-Path -LiteralPath (Join-Path $env:GW_FAKE_STATE (''fail-'' + $name + ''.flag''))) { exit 9 }',
        'exit 0'
    ) -join "`r`n"
    $gNames = @('sgw-cloudflare', 'tgw-cloudflare', 'agw-cloudflare', 'vgw-cloudflare', 'bgw-cloudflare', 'pgw-cloudflare', 'zgw-cloudflare', 'cgw-engine', 'mgw-engine', 'wgw-engine', 'kgw-engine', 'hgw-engine', 'ggw-engine')
    foreach ($t in $gNames) { [System.IO.File]::WriteAllText((Join-Path $gTools ($t + '.ps1')), $gFake + "`r`n", [System.Text.Encoding]::ASCII) }
    $env:GW_FAKE_STATE = $gState
    $gSites = Join-Path $gState 'sites.log'
    function Run-G([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $gTool, '-PcHome', $gHome, '-SiteToolDir', $gTools, '-NoClipboard', '-NoHttpCheck') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function GText([string]$p) { if (Test-Path -LiteralPath $p) { return [System.IO.File]::ReadAllText($p) } else { return '' } }
    function GLast([string]$filter) {
        $f = @(Get-ChildItem -LiteralPath $gOut -Filter $filter -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($f.Count -eq 0) { return '' }
        return [System.IO.File]::ReadAllText($f[0].FullName)
    }
    try {
        Check ((Run-G @('-Step', 'check')) -eq 0 -and -not (Test-Path -LiteralPath $gSites)) 'google ads check: exit 0, no site touched'
        $r = GLast 'GOOGLE_ADS_CHECK_*.txt'
        Check ($r.Contains('ΕΓΚΡΙΝΩ GOOGLE ADS LABEL') -and $r.Contains('SGW, TGW, AGW, VGW, BGW, PGW, ZGW, CGW, MGW, WGW, KGW, HGW, GGW') -and $r.Contains('Y2PgCP3X0bEdEPKuwo9F')) 'google ads check: the phrase, the label and the 13 sites in the plan'
        Check ((Run-G @('-Step', 'apply')) -eq 0 -and -not (Test-Path -LiteralPath $gSites)) 'google ads apply without -Apply: nothing changes'
        Check ((Run-G @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ GOOGLE ADS TAG')) -eq 1 -and -not (Test-Path -LiteralPath $gSites)) 'google ads apply with the wrong phrase: nothing changes'
        Write-Utf8 (Join-Path $gState 'fail-mgw-engine.flag') 'fail'
        Check ((Run-G @('-Step', 'apply', '-Apply', '-Approve', 'egkrino google ads label')) -eq 12) 'google ads apply: a failing site stops the run (exit 12)'
        $s = GText $gSites
        Check ($s.Contains('mgw-engine update True EGKRINO MGW UPDATE') -and -not $s.Contains('wgw-engine') -and (GLast 'GOOGLE_ADS_APPLY_*.txt').Contains('fake report of mgw-engine')) 'google ads apply: after the failing site, no other site; its report is quoted'
        Remove-Item -LiteralPath (Join-Path $gState 'fail-mgw-engine.flag') -Force
        Remove-Item -LiteralPath $gSites -Force
        Check ((Run-G @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ GOOGLE ADS LABEL')) -eq 0) 'google ads apply with approval: exit 0'
        $lines = @((GText $gSites) -split "`r?`n" | Where-Object { $_ })
        Check ((($lines | ForEach-Object { ($_ -split ' ')[0] }) -join ',') -eq ($gNames -join ',')) 'google ads apply: the 13 sites in order, newer ones (Pets too) first'
        Check (@($lines | Where-Object { $_ -notmatch ' update True EGKRINO [A-Z]{3} UPDATE$' }).Count -eq 0) 'google ads apply: every site with its own update step and phrase'
        Check ((GLast 'GOOGLE_ADS_APPLY_*.txt').Contains('ΕΤΟΙΜΟ')) 'google ads apply: report ready'
    } finally {
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 22. ads-fixes-sites.ps1 (the Google Ads review fixes on the 13 sites, lessons L101) with fake site tools (Windows only)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'ads-fixes-sites.ps1 (fake site tools)'
    $fxTool = Join-Path (Join-Path $repo 'tools') 'ads-fixes-sites.ps1'
    $fxHome = Join-Path $work 'fx-home'
    $fxState = Join-Path $work 'fx-state'
    $fxTools = Join-Path $work 'fx-tools'
    $fxOut = Join-Path $fxHome 'gear-world-reports'
    $fxBin = Join-Path $work 'fx-bin'
    New-Item -ItemType Directory -Path $fxState, $fxTools, $fxBin -Force | Out-Null
    # L105: before any site, tools/d1-native-index.ps1 -Verify reads the schema of the 6 new-layout databases (fake wrangler).
    $fxIdx = '{"type":"index","name":"idx_products_category","tbl_name":"products","sql":"CREATE INDEX idx_products_category ON products (is_active, category_slug, price)"}'
    $fxTable = '{"type":"table","name":"products","tbl_name":"products","sql":"CREATE TABLE products (id INTEGER PRIMARY KEY, gtin TEXT)"}'
    $fxGroup = '{"type":"index","name":"idx_products_group_key","tbl_name":"products","sql":"CREATE INDEX idx_products_group_key ON products(COALESCE(NULLIF(TRIM(gtin), ''''), ''id:'' || id))"}'
    Write-Utf8 (Join-Path $fxState 'schema-done.json') ('[{"results":[' + $fxIdx + ',' + $fxGroup + ',' + $fxTable + '],"success":true}]')
    Write-Utf8 (Join-Path $fxState 'schema-base.json') ('[{"results":[' + $fxIdx + ',' + $fxTable + '],"success":true}]')
    $fxNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\npx.log"',
        'echo %* | findstr /L /C:"ORDER BY type, name" >nul && goto schema',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':schema',
        'if exist "%GW_FAKE_STATE%\noindex.flag" goto noindex',
        'type "%GW_FAKE_STATE%\schema-done.json"',
        'exit /b 0',
        ':noindex',
        'type "%GW_FAKE_STATE%\schema-base.json"',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $fxBin 'npx.cmd'), $fxNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $fxNpxLog = Join-Path $fxState 'npx.log'
    $fxFake = @(
        'param([string]$Step, [switch]$Apply, [string]$Approve, [string]$OutDir, [switch]$NoClipboard)',
        '$name = [System.IO.Path]::GetFileNameWithoutExtension($PSCommandPath)',
        'Add-Content -LiteralPath (Join-Path $env:GW_FAKE_STATE ''sites.log'') -Value (''{0} {1} {2} {3}'' -f $name, $Step, [bool]$Apply, $Approve)',
        'if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }',
        'Set-Content -LiteralPath (Join-Path $OutDir ($name + ''-fake-report.txt'')) -Value (''fake report of '' + $name)',
        'if (Test-Path -LiteralPath (Join-Path $env:GW_FAKE_STATE (''fail-'' + $name + ''.flag''))) { exit 9 }',
        'exit 0'
    ) -join "`r`n"
    $fxNames = @('sgw-cloudflare', 'tgw-cloudflare', 'agw-cloudflare', 'vgw-cloudflare', 'bgw-cloudflare', 'pgw-cloudflare', 'zgw-cloudflare', 'cgw-engine', 'mgw-engine', 'wgw-engine', 'kgw-engine', 'hgw-engine', 'ggw-engine')
    foreach ($t in $fxNames) { [System.IO.File]::WriteAllText((Join-Path $fxTools ($t + '.ps1')), $fxFake + "`r`n", [System.Text.Encoding]::ASCII) }
    $env:GW_FAKE_STATE = $fxState
    $fxOldPath = $env:PATH
    $env:PATH = $fxBin + ';' + $fxOldPath
    $fxSites = Join-Path $fxState 'sites.log'
    function Run-FX([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $fxTool, '-PcHome', $fxHome, '-SiteToolDir', $fxTools, '-SkipInstall', '-NoClipboard', '-NoHttpCheck') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function FXText([string]$p) { if (Test-Path -LiteralPath $p) { return [System.IO.File]::ReadAllText($p) } else { return '' } }
    function FXLast([string]$filter) {
        $f = @(Get-ChildItem -LiteralPath $fxOut -Filter $filter -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($f.Count -eq 0) { return '' }
        return [System.IO.File]::ReadAllText($f[0].FullName)
    }
    try {
        # L105: a database without the group-key index: the check says so, and the apply publishes NOTHING
        Write-Utf8 (Join-Path $fxState 'noindex.flag') 'no index yet'
        Check ((Run-FX @('-Step', 'check')) -eq 2 -and -not (Test-Path -LiteralPath $fxSites)) 'ads fixes check without the L105 index: exit 2, no site touched'
        $r = FXLast 'ADS_FIXES_CHECK_*.txt'
        Check ($r.Contains('d1-native-index.ps1') -and $r.Contains('ΕΓΚΡΙΝΩ ΕΥΡΕΤΗΡΙΑ D1') -and $r.Contains('ΠΕΡΙΣΣΟΤΕΡΕΣ') -and $r.Contains('ΛΕΙΠΕΙ')) 'ads fixes check without the index: says to run d1-native-index first, and which index is missing'
        Check ((Run-FX @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ADS FIXES')) -eq 14 -and -not (Test-Path -LiteralPath $fxSites)) 'ads fixes apply without the L105 index: refuses, no site published (exit 14)'
        Check ((FXLast 'ADS_FIXES_APPLY_*.txt').Contains('ΔΕΝ ανέβηκε κανένα site')) 'ads fixes apply without the index: the report says nothing was published'
        $nl = $(if (Test-Path -LiteralPath $fxNpxLog) { [System.IO.File]::ReadAllText($fxNpxLog) } else { '' })
        Check (($nl -match 'car-gear-world --remote --json --command "SELECT') -and ($nl -match 'pets-gear-world') -and -not ($nl -match 'technology-gear-world') -and -not ($nl -match '--file')) 'ads fixes: the index check only reads the 6 databases that group offers (not TGW)'
        Remove-Item -LiteralPath (Join-Path $fxState 'noindex.flag') -Force
        Remove-Item -LiteralPath $fxNpxLog -Force -ErrorAction SilentlyContinue
        Check ((Run-FX @('-Step', 'check')) -eq 0 -and -not (Test-Path -LiteralPath $fxSites)) 'ads fixes check: exit 0, no site touched'
        Check ((FXLast 'ADS_FIXES_CHECK_*.txt').Contains('υπάρχει με το σωστό κείμενο: ΕΝΤΑΞΕΙ')) 'ads fixes check with the index in the 6 databases: ready'
        $r = FXLast 'ADS_FIXES_CHECK_*.txt'
        Check ($r.Contains('ΕΓΚΡΙΝΩ ADS FIXES') -and $r.Contains('SGW, TGW, AGW, VGW, BGW, PGW, ZGW, CGW, MGW, WGW, KGW, HGW, GGW') -and $r.Contains('Saved list')) 'ads fixes check: the phrase, the saved list and the 13 sites in the plan'
        # L107 (Google Ads compliance): the plan says what changes, that no index or database changes, and that the Hub goes after.
        Check ($r.Contains('L107') -and $r.Contains('Below RRP') -and $r.Contains('Check price and stock at the retailer') -and $r.Contains('ΕΓΚΡΙΝΩ HUB COMPLIANCE LIVE') -and $r.Contains('κανένα νέο ευρετήριο')) 'ads fixes check: the L107 plan (country view, 30/14 days, RRP, Hub after the sites)'
        Check ((Run-FX @('-Step', 'apply')) -eq 0 -and -not (Test-Path -LiteralPath $fxSites)) 'ads fixes apply without -Apply: nothing changes'
        Check ((Run-FX @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ GOOGLE ADS LABEL')) -eq 1 -and -not (Test-Path -LiteralPath $fxSites)) 'ads fixes apply with the wrong phrase: nothing changes'
        Write-Utf8 (Join-Path $fxState 'fail-mgw-engine.flag') 'fail'
        Check ((Run-FX @('-Step', 'apply', '-Apply', '-Approve', 'egkrino ads fixes')) -eq 12) 'ads fixes apply: a failing site stops the run (exit 12)'
        $s = FXText $fxSites
        Check ($s.Contains('mgw-engine update True EGKRINO MGW UPDATE') -and -not $s.Contains('wgw-engine') -and (FXLast 'ADS_FIXES_APPLY_*.txt').Contains('fake report of mgw-engine')) 'ads fixes apply: after the failing site, no other site; its report is quoted'
        Remove-Item -LiteralPath (Join-Path $fxState 'fail-mgw-engine.flag') -Force
        Remove-Item -LiteralPath $fxSites -Force
        Check ((Run-FX @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ADS FIXES')) -eq 0) 'ads fixes apply with approval: exit 0'
        $lines = @((FXText $fxSites) -split "`r?`n" | Where-Object { $_ })
        Check ((($lines | ForEach-Object { ($_ -split ' ')[0] }) -join ',') -eq ($fxNames -join ',')) 'ads fixes apply: the 13 sites in order, newer ones (Pets too) first'
        Check (@($lines | Where-Object { $_ -notmatch ' update True EGKRINO [A-Z]{3} UPDATE$' }).Count -eq 0) 'ads fixes apply: every site with its own update step and phrase'
        Check ((FXLast 'ADS_FIXES_APPLY_*.txt').Contains('ΕΤΟΙΜΟ')) 'ads fixes apply: report ready'
    } finally {
        $env:PATH = $fxOldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 23. d1-native-index.ps1 (the group-key index of the 6 new-layout databases that group offers, lessons L105) with a fake wrangler (Windows only)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'd1-native-index.ps1 (fake wrangler)'
    $nxTool = Join-Path (Join-Path $repo 'tools') 'd1-native-index.ps1'
    $nxRunner = Join-Path (Join-Path $repo 'tools') 'gw-run.ps1'
    $nxState = Join-Path $work 'nx-state'
    $nxBin = Join-Path $work 'nx-bin'
    $nxWork = Join-Path $work 'nx-work'
    $nxOut = Join-Path $work 'nx-out'
    New-Item -ItemType Directory -Path $nxState, $nxBin -Force | Out-Null
    # The answers of the fake wrangler are files (JSON with || inside: never through a batch echo).
    $nxIdx = '{"type":"index","name":"idx_products_category","tbl_name":"products","sql":"CREATE INDEX idx_products_category ON products (is_active, category_slug, price)"}'
    $nxTable = '{"type":"table","name":"products","tbl_name":"products","sql":"CREATE TABLE products (id INTEGER PRIMARY KEY, gtin TEXT)"}'
    $nxGroup = '{"type":"index","name":"idx_products_group_key","tbl_name":"products","sql":"CREATE INDEX idx_products_group_key ON products(COALESCE(NULLIF(TRIM(gtin), ''''), ''id:'' || id))"}'
    $nxOther = '{"type":"index","name":"idx_products_group_key","tbl_name":"products","sql":"CREATE INDEX idx_products_group_key ON products(gtin)"}'
    Write-Utf8 (Join-Path $nxState 'schema-base.json') ('[{"results":[' + $nxIdx + ',' + $nxTable + '],"success":true}]')
    Write-Utf8 (Join-Path $nxState 'schema-done.json') ('[{"results":[' + $nxIdx + ',' + $nxGroup + ',' + $nxTable + '],"success":true}]')
    Write-Utf8 (Join-Path $nxState 'schema-wrong.json') ('[{"results":[' + $nxIdx + ',' + $nxOther + ',' + $nxTable + '],"success":true}]')
    Write-Utf8 (Join-Path $nxState 'verify-yes.json') ('[{"results":[' + $nxGroup + '],"success":true}]')
    Write-Utf8 (Join-Path $nxState 'verify-no.json') '[{"results":[],"success":true}]'
    Write-Utf8 (Join-Path $nxState 'maxid.json') '[{"results":[{"n":36211}],"success":true}]'
    $nxNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /L /C:"--file" >nul && goto addidx',
        'echo %* | findstr /L /C:"MAX(id)" >nul && goto maxid',
        'echo %* | findstr /L /C:"AND name =" >nul && goto verify',
        'echo %* | findstr /L /C:"ORDER BY type, name" >nul && goto schema',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':addidx',
        'echo done> "%GW_FAKE_STATE%\created.flag"',
        'echo Executed 1 command.',
        'exit /b 0',
        ':maxid',
        'type "%GW_FAKE_STATE%\maxid.json"',
        'exit /b 0',
        ':verify',
        'if exist "%GW_FAKE_STATE%\created.flag" goto verifyyes',
        'type "%GW_FAKE_STATE%\verify-no.json"',
        'exit /b 0',
        ':verifyyes',
        'type "%GW_FAKE_STATE%\verify-yes.json"',
        'exit /b 0',
        ':schema',
        'if exist "%GW_FAKE_STATE%\wrong.flag" goto schemawrong',
        'if exist "%GW_FAKE_STATE%\created.flag" goto schemadone',
        'type "%GW_FAKE_STATE%\schema-base.json"',
        'exit /b 0',
        ':schemadone',
        'type "%GW_FAKE_STATE%\schema-done.json"',
        'exit /b 0',
        ':schemawrong',
        'type "%GW_FAKE_STATE%\schema-wrong.json"',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $nxBin 'npx.cmd'), $nxNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $nxCreate = "CREATE INDEX IF NOT EXISTS idx_products_group_key ON products(COALESCE(NULLIF(TRIM(gtin), ''), 'id:' || id));"
    $oldPath = $env:PATH
    $env:PATH = $nxBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $nxState
    $nxCalls = Join-Path $nxState 'calls.log'
    function Run-NX([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $nxTool, '-WorkDir', $nxWork, '-OutDir', $nxOut, '-SkipInstall', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function NXCalls { if (Test-Path -LiteralPath $nxCalls) { return [System.IO.File]::ReadAllText($nxCalls) } else { return '' } }
    function NXLast([string]$filter) {
        $f = @(Get-ChildItem -LiteralPath $nxOut -Filter $filter -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($f.Count -eq 0) { return '' }
        return [System.IO.File]::ReadAllText($f[0].FullName)
    }
    function NXBackup([string]$filter) { return @(Get-ChildItem -LiteralPath (Join-Path $nxWork 'backups') -Filter $filter -ErrorAction SilentlyContinue) }
    try {
        Check ((Run-NX @()) -eq 0) 'd1 index check: exit 0'
        $c = NXCalls
        Check (-not ($c -match '--file') -and ($c -match 'car-gear-world --remote --json --command "SELECT') -and ($c -match 'pets-gear-world') -and -not ($c -match 'technology-gear-world')) 'd1 index check: only SELECTs, on the new-layout databases that group offers (not TGW)'
        Check (@([regex]::Matches($c, 'ORDER BY type, name')).Count -eq 6) 'd1 index check: the schema of each of the 6 databases, once'
        $r = NXLast 'D1_NATIVE_INDEX_CHECK_*.txt'
        Check ($r.Contains('ΕΓΚΡΙΝΩ ΕΥΡΕΤΗΡΙΑ D1') -and $r.Contains($nxCreate) -and $r.Contains('idx_products_category') -and $r.Contains('npx wrangler d1 execute car-gear-world --remote --command "DROP INDEX IF EXISTS idx_products_group_key"') -and $r.Contains('-PaidPlan')) 'd1 index check: the indexes there, the phrase, the statement, the rollback and -PaidPlan (6 x 36,211 rows) in the report'
        $iSites = $r.IndexOf('ΠΡΩΤΑ τα 13 sites πίσω στον κώδικα πριν από το L105')
        $iDrop = $r.IndexOf('DROP INDEX IF EXISTS idx_products_group_key')
        Check ($iSites -ge 0 -and $iDrop -gt $iSites -and $r.Contains('-Ref 12e54c0271e20080d9ed93e54c7760cc83408285') -and $r.Contains('ΠΕΡΙΣΣΟΤΕΡΕΣ')) 'd1 index check: the rollback puts the sites back to 12e54c0 FIRST, the DROP INDEX only after'
        Remove-Item -LiteralPath $nxCalls -Force -ErrorAction SilentlyContinue
        Check ((Run-NX @('-Verify')) -eq 9) 'd1 index -Verify without the index: exit 9'
        Check ((NXLast 'D1_NATIVE_INDEX_VERIFY_*.txt').Contains('Πρώτα το tools/d1-native-index.ps1') -and -not ((NXCalls) -match '--file|MAX\(id\)')) 'd1 index -Verify: only reads the schema, says what to run first'
        Check ((Run-NX @('-Verify', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΕΥΡΕΤΗΡΙΑ D1')) -eq 2 -and -not ((NXCalls) -match '--file')) 'd1 index -Verify never goes with -Apply'
        Remove-Item -LiteralPath $nxCalls -Force -ErrorAction SilentlyContinue
        Check ((Run-NX @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΕΥΡΕΤΗΡΙΑ D1')) -eq 7 -and -not ((NXCalls) -match '--file')) 'd1 index apply above 90,000 writes without -PaidPlan: stops, nothing changes'
        Check ((Run-NX @('-Apply', '-PaidPlan', '-Approve', 'ΕΓΚΡΙΝΩ ADS FIXES')) -eq 1 -and -not ((NXCalls) -match '--file')) 'd1 index apply with the wrong phrase: nothing changes'
        Check ((Run-NX @('-Only', 'xyz')) -eq 2) 'd1 index: an unknown site in -Only is refused'
        Remove-Item -LiteralPath $nxCalls -Force -ErrorAction SilentlyContinue
        Check ((Run-NX @('-Only', 'agw', '-Apply', '-Approve', 'Εγκρίνω ευρετήρια D1')) -eq 0) 'd1 index apply (AGW only, phrase in small letters with accents): exit 0'
        $c = NXCalls
        $iBackup = $c.LastIndexOf('ORDER BY type, name')
        $iFile = $c.IndexOf('--file')
        Check ((@([regex]::Matches($c, '--file')).Count -eq 1) -and ($c -match 'car-gear-world --remote --file') -and -not ($c -match 'travel-gear-world')) 'd1 index apply -Only agw: only the AGW database'
        Check ($iBackup -ge 0 -and $iFile -gt $iBackup -and $c.IndexOf('AND name =') -gt $iFile) 'd1 index apply: the schema backup first, then the index, then the check'
        $bk = NXBackup 'agw-sqlite_master-before-index-*.json'
        Check ($bk.Count -eq 1 -and ([System.IO.File]::ReadAllText($bk[0].FullName)).Contains('idx_products_category')) 'd1 index apply: the schema saved to a dated file'
        $sq = NXBackup 'agw-add-index-*.sql'
        Check ($sq.Count -eq 1 -and ([System.IO.File]::ReadAllText($sq[0].FullName)).Trim() -eq $nxCreate) 'd1 index apply: the file sent is exactly the one CREATE INDEX statement (L28)'
        $rb = NXBackup 'agw-rollback-index-*.txt'
        $rbText = $(if ($rb.Count -eq 1) { [System.IO.File]::ReadAllText($rb[0].FullName) } else { '' })
        Check ($rbText.Contains('npx wrangler d1 execute car-gear-world --remote --command "DROP INDEX IF EXISTS idx_products_group_key"') -and $rbText.IndexOf('-Ref 12e54c0271e20080d9ed93e54c7760cc83408285') -ge 0 -and $rbText.IndexOf('-Ref 12e54c0') -lt $rbText.IndexOf('DROP INDEX')) 'd1 index apply: the rollback written next to the backup, sites first, then the index'
        Check ((NXLast 'D1_NATIVE_INDEX_APPLY_*.txt').Contains('ΕΤΟΙΜΟ')) 'd1 index apply: report ready'
        Remove-Item -LiteralPath $nxCalls -Force -ErrorAction SilentlyContinue
        Check ((Run-NX @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΕΥΡΕΤΗΡΙΑ D1')) -eq 0 -and -not ((NXCalls) -match '--file')) 'd1 index apply again: the index is there, nothing changes'
        Check ((NXLast 'D1_NATIVE_INDEX_APPLY_*.txt').Contains('υπάρχει ήδη')) 'd1 index apply again: says the index is already there'
        Check ((Run-NX @('-Verify')) -eq 0 -and (NXLast 'D1_NATIVE_INDEX_VERIFY_*.txt').Contains('ΕΝΤΑΞΕΙ')) 'd1 index -Verify with the index in the 6 databases: exit 0'
        Write-Utf8 (Join-Path $nxState 'wrong.flag') 'other text'
        Check ((Run-NX @()) -eq 2) 'd1 index check: an index of that name with another text is a problem'
        Remove-Item -LiteralPath $nxCalls -Force -ErrorAction SilentlyContinue
        Check ((Run-NX @('-Apply', '-PaidPlan', '-Approve', 'ΕΓΚΡΙΝΩ ΕΥΡΕΤΗΡΙΑ D1')) -eq 8 -and -not ((NXCalls) -match '--file')) 'd1 index apply: never touches an index of another text'
        Remove-Item -LiteralPath (Join-Path $nxState 'wrong.flag') -Force
        & $exe -NoProfile -ExecutionPolicy Bypass -File $nxRunner -LocalRepo $repo -Tool d1-native-index -WorkDir $nxWork -OutDir $nxOut -SkipInstall -NoClipboard | Out-Null
        Check ($LASTEXITCODE -eq 0) 'd1 index: runs through gw-run'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 23b. d1-fast-lists.ps1 (the indexes of lessons L159 in the 7 new-layout databases and of L193 in the 6 older ones) with a
#      fake wrangler (Windows only). The fake answers every database with one schema that holds the columns and indexes of
#      both layouts, so each site finds its own.
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'd1-fast-lists.ps1 (fake wrangler)'
    $flTool = Join-Path (Join-Path $repo 'tools') 'd1-fast-lists.ps1'
    $flRunner = Join-Path (Join-Path $repo 'tools') 'gw-run.ps1'
    $flState = Join-Path $work 'fl-state'
    $flBin = Join-Path $work 'fl-bin'
    $flWork = Join-Path $work 'fl-work'
    $flOut = Join-Path $work 'fl-out'
    New-Item -ItemType Directory -Path $flState, $flBin -Force | Out-Null
    $flTable = '{"type":"table","name":"products","tbl_name":"products","sql":"CREATE TABLE products (id INTEGER PRIMARY KEY, gtin TEXT, category_slug TEXT, first_seen_at TEXT, last_seen_at TEXT, in_stock INTEGER, site_category TEXT, stock_status TEXT, created_at TEXT, updated_at TEXT, ean TEXT, specs_json TEXT)"}'
    $flNewTable = '{"type":"table","name":"products","tbl_name":"products","sql":"CREATE TABLE products (id INTEGER PRIMARY KEY, gtin TEXT, category_slug TEXT, first_seen_at TEXT, last_seen_at TEXT, in_stock INTEGER)"}'
    $flCategory = '{"type":"index","name":"idx_products_category","tbl_name":"products","sql":"CREATE INDEX idx_products_category ON products (is_active, category_slug, price)"}'
    $flAll = '{"type": "index", "name": "idx_products_cat_featured", "tbl_name": "products", "sql": "CREATE INDEX idx_products_cat_featured ON products (is_active, category_slug, in_stock DESC, ((id * 1103515245 + 12345) % 2147483647))"},{"type": "index", "name": "idx_products_cat_newest", "tbl_name": "products", "sql": "CREATE INDEX idx_products_cat_newest ON products (is_active, category_slug, first_seen_at)"},{"type": "index", "name": "idx_products_cat_saving", "tbl_name": "products", "sql": "CREATE INDEX idx_products_cat_saving ON products (is_active, category_slug, (CASE WHEN was_price > price THEN (was_price - price) / was_price ELSE 0 END) DESC)"},{"type": "index", "name": "idx_products_deals", "tbl_name": "products", "sql": "CREATE INDEX idx_products_deals ON products (is_active, ((was_price - price) / was_price) DESC)"},{"type": "index", "name": "idx_products_cat_cover", "tbl_name": "products", "sql": "CREATE INDEX idx_products_cat_cover ON products (is_active, category_slug, retailer, last_seen_at, in_stock, brand, price, gtin)"}'
    $flTwo = '{"type": "index", "name": "idx_products_cat_featured", "tbl_name": "products", "sql": "CREATE INDEX idx_products_cat_featured ON products (is_active, category_slug, in_stock DESC, ((id * 1103515245 + 12345) % 2147483647))"},{"type": "index", "name": "idx_products_cat_newest", "tbl_name": "products", "sql": "CREATE INDEX idx_products_cat_newest ON products (is_active, category_slug, first_seen_at)"}'
    $flWrong = '{"type": "index", "name": "idx_products_cat_cover", "tbl_name": "products", "sql": "CREATE INDEX idx_products_cat_cover ON products (is_active)"}'
    # The older sites' 7 statements (L193): the first 4 are there already on the live databases (L51, CGW's category index).
    $flOldStatements = @([System.IO.File]::ReadAllLines((Join-Path $repo 'sites\cgw\migrations\0001_fast_lists.sql'), [System.Text.Encoding]::UTF8) | Where-Object { $_ -like 'CREATE INDEX*' })
    function FL-Row([string]$st) {
        $name = [regex]::Match($st, 'EXISTS (\w+)').Groups[1].Value
        $sql = ($st -replace ' IF NOT EXISTS', '').TrimEnd(';')
        return (@{ type = 'index'; name = $name; tbl_name = 'products'; sql = $sql } | ConvertTo-Json -Compress)
    }
    $flShared = (@($flOldStatements | Select-Object -First 4 | ForEach-Object { FL-Row $_ })) -join ','
    $flSharedNoCategory = (@($flOldStatements | Select-Object -Skip 1 -First 3 | ForEach-Object { FL-Row $_ })) -join ','
    $flOldOwn = (@($flOldStatements | Select-Object -Skip 4 | ForEach-Object { FL-Row $_ })) -join ','
    $flBase = $flTable + ',' + $flCategory + ',' + $flShared
    Write-Utf8 (Join-Path $flState 'schema-base.json') ('[{"results":[' + $flBase + '],"success":true}]')
    Write-Utf8 (Join-Path $flState 'schema-two.json') ('[{"results":[' + $flBase + ',' + $flTwo + '],"success":true}]')
    Write-Utf8 (Join-Path $flState 'schema-done.json') ('[{"results":[' + $flBase + ',' + $flAll + ',' + $flOldOwn + '],"success":true}]')
    Write-Utf8 (Join-Path $flState 'schema-wrong.json') ('[{"results":[' + $flBase + ',' + $flWrong + '],"success":true}]')
    Write-Utf8 (Join-Path $flState 'schema-noshared.json') ('[{"results":[' + $flTable + ',' + $flCategory + ',' + $flSharedNoCategory + '],"success":true}]')
    Write-Utf8 (Join-Path $flState 'schema-newtable.json') ('[{"results":[' + $flNewTable + ',' + $flCategory + ',' + $flShared + '],"success":true}]')
    Write-Utf8 (Join-Path $flState 'verify-yes.json') ('[{"results":[' + $flAll + ',' + $flShared + ',' + $flOldOwn + '],"success":true}]')
    Write-Utf8 (Join-Path $flState 'verify-no.json') '[{"results":[],"success":true}]'
    Write-Utf8 (Join-Path $flState 'maxid.json') '[{"results":[{"n":43399}],"success":true}]'
    $flNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /L /C:"--file" >nul && goto addidx',
        'echo %* | findstr /L /C:"MAX(id)" >nul && goto maxid',
        'echo %* | findstr /L /C:"AND name IN" >nul && goto verify',
        'echo %* | findstr /L /C:"ORDER BY type, name" >nul && goto schema',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':addidx',
        'echo done> "%GW_FAKE_STATE%\created.flag"',
        'echo Executed 5 commands.',
        'exit /b 0',
        ':maxid',
        'type "%GW_FAKE_STATE%\maxid.json"',
        'exit /b 0',
        ':verify',
        'if exist "%GW_FAKE_STATE%\created.flag" goto verifyyes',
        'type "%GW_FAKE_STATE%\verify-no.json"',
        'exit /b 0',
        ':verifyyes',
        'type "%GW_FAKE_STATE%\verify-yes.json"',
        'exit /b 0',
        ':schema',
        'if exist "%GW_FAKE_STATE%\wrong.flag" goto schemawrong',
        'if exist "%GW_FAKE_STATE%\created.flag" goto schemadone',
        'if exist "%GW_FAKE_STATE%\two.flag" goto schematwo',
        'if exist "%GW_FAKE_STATE%\noshared.flag" goto schemanoshared',
        'if exist "%GW_FAKE_STATE%\newtable.flag" goto schemanewtable',
        'type "%GW_FAKE_STATE%\schema-base.json"',
        'exit /b 0',
        ':schemadone',
        'type "%GW_FAKE_STATE%\schema-done.json"',
        'exit /b 0',
        ':schematwo',
        'type "%GW_FAKE_STATE%\schema-two.json"',
        'exit /b 0',
        ':schemanoshared',
        'type "%GW_FAKE_STATE%\schema-noshared.json"',
        'exit /b 0',
        ':schemanewtable',
        'type "%GW_FAKE_STATE%\schema-newtable.json"',
        'exit /b 0',
        ':schemawrong',
        'type "%GW_FAKE_STATE%\schema-wrong.json"',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $flBin 'npx.cmd'), $flNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $flStatements = @([System.IO.File]::ReadAllLines((Join-Path $repo 'sites\agw\migrations\0003_fast_lists.sql'), [System.Text.Encoding]::UTF8) | Where-Object { $_ -like 'CREATE INDEX*' })
    $oldPath = $env:PATH
    $env:PATH = $flBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $flState
    $flCalls = Join-Path $flState 'calls.log'
    function Run-FL([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $flTool, '-WorkDir', $flWork, '-OutDir', $flOut, '-SkipInstall', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function FLCalls { if (Test-Path -LiteralPath $flCalls) { return [System.IO.File]::ReadAllText($flCalls) } else { return '' } }
    function FLLast([string]$filter) {
        $f = @(Get-ChildItem -LiteralPath $flOut -Filter $filter -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($f.Count -eq 0) { return '' }
        return [System.IO.File]::ReadAllText($f[0].FullName)
    }
    function FLBackup([string]$filter) { return @(Get-ChildItem -LiteralPath (Join-Path $flWork 'backups') -Filter $filter -ErrorAction SilentlyContinue) }
    function FLSent([string]$code) {
        $sq = @(FLBackup ($code + '-add-fast-lists-*.sql') | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($sq.Count -ne 1) { return @() }
        return @([System.IO.File]::ReadAllLines($sq[0].FullName) | Where-Object { $_ })
    }
    function FLRollback([string]$code) {
        $rb = @(FLBackup ($code + '-rollback-fast-lists-*.txt') | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($rb.Count -ne 1) { return '' }
        return [System.IO.File]::ReadAllText($rb[0].FullName)
    }
    try {
        Check ($flStatements.Count -eq 5) 'fast lists: the five statements of migration 0003'
        $same = $true
        foreach ($s in @('tgw', 'vgw', 'sgw', 'bgw', 'pgw', 'zgw')) {
            $o = @([System.IO.File]::ReadAllLines((Join-Path $repo ('sites\' + $s + '\migrations\0003_fast_lists.sql')), [System.Text.Encoding]::UTF8) | Where-Object { $_ -like 'CREATE INDEX*' })
            if (($o -join '|') -ne ($flStatements -join '|')) { $same = $false }
        }
        Check $same 'fast lists: the same migration 0003 on the 7 new-layout sites'
        Check ($flOldStatements.Count -eq 7) 'fast lists (L193): the seven statements of the older sites'' migration 0001'
        $same = $true
        foreach ($s in @('mgw', 'wgw', 'kgw', 'hgw', 'ggw')) {
            $o = @([System.IO.File]::ReadAllLines((Join-Path $repo ('sites\' + $s + '\migrations\0001_fast_lists.sql')), [System.Text.Encoding]::UTF8) | Where-Object { $_ -like 'CREATE INDEX*' })
            if (($o -join '|') -ne ($flOldStatements -join '|')) { $same = $false }
        }
        Check $same 'fast lists (L193): the same migration 0001 on the 6 older sites'
        Check ((Run-FL @()) -eq 0) 'fast lists check: exit 0'
        $c = FLCalls
        Check (-not ($c -match '--file') -and ($c -match 'car-gear-world --remote --json --command "SELECT') -and ($c -match 'technology-gear-world') -and ($c -match 'pets-gear-world') -and ($c -match 'construction-gear-customers --remote --json --command "SELECT') -and ($c -match 'garden-gear-world')) 'fast lists check: only SELECTs, on the 7 new-layout and the 6 older databases'
        Check (@([regex]::Matches($c, 'ORDER BY type, name')).Count -eq 13) 'fast lists check: the schema of each of the 13 databases, once'
        $r = FLLast 'D1_FAST_LISTS_CHECK_*.txt'
        $allIn = $true
        foreach ($st in $flStatements) { if (-not $r.Contains($st)) { $allIn = $false } }
        foreach ($st in @($flOldStatements | Select-Object -Skip 4)) { if (-not $r.Contains($st)) { $allIn = $false } }
        Check ($allIn -and $r.Contains('ΕΓΚΡΙΝΩ ΕΥΡΕΤΗΡΙΑ ΛΙΣΤΩΝ') -and $r.Contains('-PaidPlan') -and $r.Contains('npx wrangler d1 execute car-gear-world --remote --command "DROP INDEX IF EXISTS idx_products_cat_cover"') -and $r.Contains('216995') -and $r.Contains('ο κώδικας των sites δεν αλλάζει')) 'fast lists check: the statements, the phrase, -PaidPlan (5 x 43,399 rows a new database), the rollback (indexes only) in the report'
        Check ($r.Contains('130197') -and $r.Contains('npx wrangler d1 execute construction-gear-customers --remote --command "DROP INDEX IF EXISTS idx_products_old_cover"') -and -not $r.Contains('DROP INDEX IF EXISTS idx_products_group_key') -and -not $r.Contains('DROP INDEX IF EXISTS idx_products_active_created') -and -not ($r -match 'DROP INDEX IF EXISTS idx_products_active_category\b')) 'fast lists check (L193): the older sites add 3 (3 x 43,399 rows), and their rollback never drops the L51 indexes they had'
        Remove-Item -LiteralPath $flCalls -Force -ErrorAction SilentlyContinue
        Check ((Run-FL @('-Verify')) -eq 9 -and -not ((FLCalls) -match '--file|MAX\(id\)')) 'fast lists -Verify without the indexes: exit 9, only the schema read'
        Check ((Run-FL @('-Verify', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΕΥΡΕΤΗΡΙΑ ΛΙΣΤΩΝ')) -eq 2 -and -not ((FLCalls) -match '--file')) 'fast lists -Verify never goes with -Apply'
        Remove-Item -LiteralPath $flCalls -Force -ErrorAction SilentlyContinue
        Check ((Run-FL @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΕΥΡΕΤΗΡΙΑ ΛΙΣΤΩΝ')) -eq 7 -and -not ((FLCalls) -match '--file')) 'fast lists apply above 90,000 writes without -PaidPlan: stops, nothing changes'
        Check ((Run-FL @('-Apply', '-PaidPlan', '-Approve', 'ΕΓΚΡΙΝΩ ΕΥΡΕΤΗΡΙΑ D1')) -eq 1 -and -not ((FLCalls) -match '--file')) 'fast lists apply with another tool''s phrase: nothing changes'
        Check ((Run-FL @('-Only', 'xgw')) -eq 2) 'fast lists: an unknown site in -Only is refused'
        Remove-Item -LiteralPath $flCalls -Force -ErrorAction SilentlyContinue
        Check ((Run-FL @('-Only', 'mgw')) -eq 0 -and ((FLCalls) -match 'execute mens-gear-world --remote') -and -not ((FLCalls) -match 'womens-gear-world|car-gear-world|construction')) 'fast lists -Only mgw (L193): only the MGW database'
        # L193: an older database (CGW) with the 4 shared indexes: only the 3 new ones are sent, and the rollback has only them.
        Remove-Item -LiteralPath $flCalls -Force -ErrorAction SilentlyContinue
        Check ((Run-FL @('-Only', 'cgw', '-Apply', '-PaidPlan', '-Approve', 'ΕΓΚΡΙΝΩ ΕΥΡΕΤΗΡΙΑ ΛΙΣΤΩΝ')) -eq 0) 'fast lists apply (CGW only): exit 0'
        $c = FLCalls
        $iBackup = $c.LastIndexOf('ORDER BY type, name')
        $iFile = $c.IndexOf('--file')
        Check ((@([regex]::Matches($c, '--file')).Count -eq 1) -and ($c -match 'construction-gear-customers --remote --file') -and $iBackup -ge 0 -and $iFile -gt $iBackup -and $c.IndexOf('AND name IN') -gt $iFile) 'fast lists apply (CGW): the schema backup first, then the indexes of that database only, then the check'
        $sent = FLSent 'cgw'
        Check ($sent.Count -eq 3 -and ($sent -join '|') -eq ((@($flOldStatements | Select-Object -Skip 4)) -join '|')) 'fast lists apply (CGW): exactly the three new CREATE INDEX statements are sent (L28)'
        $rbText = FLRollback 'cgw'
        Check ($rbText.Contains('npx wrangler d1 execute construction-gear-customers --remote --command "DROP INDEX IF EXISTS idx_products_old_featured"') -and $rbText.Contains('L193') -and -not $rbText.Contains('idx_products_group_key') -and -not $rbText.Contains('idx_products_active_category_price_id')) 'fast lists apply (CGW): the rollback drops only the indexes of the lists, never the L51 ones'
        Remove-Item -LiteralPath (Join-Path $flState 'created.flag') -Force -ErrorAction SilentlyContinue
        # An older database without CGW's plain category index (GGW): it goes in too, and its rollback has it.
        Write-Utf8 (Join-Path $flState 'noshared.flag') 'noshared'
        Check ((Run-FL @('-Only', 'ggw', '-Apply', '-PaidPlan', '-Approve', 'ΕΓΚΡΙΝΩ ΕΥΡΕΤΗΡΙΑ ΛΙΣΤΩΝ')) -eq 0) 'fast lists apply (GGW without the category index): exit 0'
        $sent = FLSent 'ggw'
        $rbText = FLRollback 'ggw'
        Check ($sent.Count -eq 4 -and $sent[0] -eq $flOldStatements[0] -and $rbText.Contains('DROP INDEX IF EXISTS idx_products_active_category"') -and -not $rbText.Contains('idx_products_group_key')) 'fast lists apply (GGW): the missing category index is added and is in its rollback; the L51 ones are not'
        Remove-Item -LiteralPath (Join-Path $flState 'noshared.flag') -Force
        Remove-Item -LiteralPath (Join-Path $flState 'created.flag') -Force -ErrorAction SilentlyContinue
        # A database whose table is of the other layout (a wrong name): never touched.
        Write-Utf8 (Join-Path $flState 'newtable.flag') 'newtable'
        Check ((Run-FL @('-Only', 'hgw')) -eq 2 -and (FLLast 'D1_FAST_LISTS_CHECK_*.txt').Contains('δεν έχει τις στήλες')) 'fast lists (L193): an older site whose table is not of the older layout is a problem'
        Remove-Item -LiteralPath $flCalls -Force -ErrorAction SilentlyContinue
        Check ((Run-FL @('-Only', 'hgw', '-Apply', '-PaidPlan', '-Approve', 'ΕΓΚΡΙΝΩ ΕΥΡΕΤΗΡΙΑ ΛΙΣΤΩΝ')) -eq 8 -and -not ((FLCalls) -match '--file')) 'fast lists apply (L193): never touches a table of the other layout'
        Remove-Item -LiteralPath (Join-Path $flState 'newtable.flag') -Force
        # Two of the five already there: only the three missing ones are sent.
        Write-Utf8 (Join-Path $flState 'two.flag') 'two'
        Remove-Item -LiteralPath $flCalls -Force -ErrorAction SilentlyContinue
        Check ((Run-FL @('-Only', 'agw', '-Apply', '-PaidPlan', '-Approve', 'Εγκρίνω ευρετήρια λιστών')) -eq 0) 'fast lists apply (AGW only, phrase in small letters with accents): exit 0'
        Remove-Item -LiteralPath (Join-Path $flState 'two.flag') -Force
        $c = FLCalls
        $iBackup = $c.LastIndexOf('ORDER BY type, name')
        $iFile = $c.IndexOf('--file')
        Check ((@([regex]::Matches($c, '--file')).Count -eq 1) -and ($c -match 'car-gear-world --remote --file') -and -not ($c -match 'travel-gear-world')) 'fast lists apply -Only agw: only the AGW database'
        Check ($iBackup -ge 0 -and $iFile -gt $iBackup -and $c.IndexOf('AND name IN') -gt $iFile) 'fast lists apply: the schema backup first, then the indexes, then the check'
        $bk = FLBackup 'agw-sqlite_master-before-fast-lists-*.json'
        Check ($bk.Count -eq 1 -and ([System.IO.File]::ReadAllText($bk[0].FullName)).Contains('idx_products_category')) 'fast lists apply: the schema saved to a dated file'
        $sent = FLSent 'agw'
        Check ($sent.Count -eq 3 -and ($sent -join '|') -eq (($flStatements | Select-Object -Skip 2) -join '|')) 'fast lists apply: exactly the three missing CREATE INDEX statements are sent (L28)'
        $rbText = FLRollback 'agw'
        Check ($rbText.Contains('npx wrangler d1 execute car-gear-world --remote --command "DROP INDEX IF EXISTS idx_products_cat_featured"') -and $rbText.Contains('L159')) 'fast lists apply: the rollback written next to the backup'
        Check ((FLLast 'D1_FAST_LISTS_APPLY_*.txt').Contains('ΕΤΟΙΜΟ')) 'fast lists apply: report ready'
        Remove-Item -LiteralPath $flCalls -Force -ErrorAction SilentlyContinue
        Check ((Run-FL @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΕΥΡΕΤΗΡΙΑ ΛΙΣΤΩΝ')) -eq 0 -and -not ((FLCalls) -match '--file')) 'fast lists apply again: all of them there in the 13 databases, nothing changes'
        Check ((FLLast 'D1_FAST_LISTS_APPLY_*.txt').Contains('ήδη')) 'fast lists apply again: says they are already there'
        Check ((Run-FL @('-Verify')) -eq 0 -and (FLLast 'D1_FAST_LISTS_VERIFY_*.txt').Contains('ΕΝΤΑΞΕΙ')) 'fast lists -Verify with all of them in the 13 databases: exit 0'
        Write-Utf8 (Join-Path $flState 'wrong.flag') 'other text'
        Remove-Item -LiteralPath (Join-Path $flState 'created.flag') -Force -ErrorAction SilentlyContinue
        Check ((Run-FL @()) -eq 2) 'fast lists check: an index of that name with another text is a problem'
        Remove-Item -LiteralPath $flCalls -Force -ErrorAction SilentlyContinue
        Check ((Run-FL @('-Apply', '-PaidPlan', '-Approve', 'ΕΓΚΡΙΝΩ ΕΥΡΕΤΗΡΙΑ ΛΙΣΤΩΝ')) -eq 8 -and -not ((FLCalls) -match '--file')) 'fast lists apply: never touches an index of another text'
        Remove-Item -LiteralPath (Join-Path $flState 'wrong.flag') -Force
        & $exe -NoProfile -ExecutionPolicy Bypass -File $flRunner -LocalRepo $repo -Tool d1-fast-lists -WorkDir $flWork -OutDir $flOut -SkipInstall -NoClipboard | Out-Null
        Check ($LASTEXITCODE -eq 0) 'fast lists: runs through gw-run'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 23c. d1-photo-column.ps1 (the column of the extra product photos, lessons L206, in the 13 databases) with a fake wrangler
#      (Windows only). The fake answers every database with one column list that holds the columns of both layouts, so
#      each site finds its own; after the ALTER it answers with the images column too.
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'd1-photo-column.ps1 (fake wrangler)'
    $pcTool = Join-Path (Join-Path $repo 'tools') 'd1-photo-column.ps1'
    $pcRunner = Join-Path (Join-Path $repo 'tools') 'gw-run.ps1'
    $pcState = Join-Path $work 'pc-state'
    $pcBin = Join-Path $work 'pc-bin'
    $pcWork = Join-Path $work 'pc-work'
    $pcOut = Join-Path $work 'pc-out'
    New-Item -ItemType Directory -Path $pcState, $pcBin -Force | Out-Null
    $pcBookmark = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    $pcBoth = @('id', 'category_slug', 'first_seen_at', 'last_seen_at', 'in_stock', 'site_category', 'stock_status', 'created_at', 'updated_at', 'image_url')
    $pcNewOnly = @('id', 'category_slug', 'first_seen_at', 'last_seen_at', 'in_stock', 'image_url')
    function PC-Cols([string[]]$names) { return '[{"results":[' + ((@($names | ForEach-Object { '{"name":"' + $_ + '"}' })) -join ',') + '],"success":true}]' }
    Write-Utf8 (Join-Path $pcState 'cols-without.json') (PC-Cols $pcBoth)
    Write-Utf8 (Join-Path $pcState 'cols-with.json') (PC-Cols ($pcBoth + @('images')))
    Write-Utf8 (Join-Path $pcState 'cols-new.json') (PC-Cols $pcNewOnly)
    Write-Utf8 (Join-Path $pcState 'schema.json') '[{"results":[{"type":"table","name":"products","tbl_name":"products","sql":"CREATE TABLE products (id INTEGER PRIMARY KEY)"}],"success":true}]'
    $pcNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /L /C:"--file" >nul && goto addcol',
        'echo %* | findstr /L /C:"time-travel info" >nul && goto ttinfo',
        'echo %* | findstr /L /C:"pragma_table_info" >nul && goto cols',
        'echo %* | findstr /L /C:"sqlite_master" >nul && goto schema',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':addcol',
        'echo done> "%GW_FAKE_STATE%\created.flag"',
        'echo Executed 1 command.',
        'exit /b 0',
        ':ttinfo',
        'if exist "%GW_FAKE_STATE%\nott.flag" goto ttnone',
        ('echo The current bookmark is ' + $pcBookmark),
        'exit /b 0',
        ':ttnone',
        'echo X [ERROR] Time Travel is not available.',
        'exit /b 1',
        ':cols',
        'if exist "%GW_FAKE_STATE%\newtable.flag" goto colsnew',
        'if exist "%GW_FAKE_STATE%\created.flag" goto colswith',
        'type "%GW_FAKE_STATE%\cols-without.json"',
        'exit /b 0',
        ':colswith',
        'type "%GW_FAKE_STATE%\cols-with.json"',
        'exit /b 0',
        ':colsnew',
        'type "%GW_FAKE_STATE%\cols-new.json"',
        'exit /b 0',
        ':schema',
        'type "%GW_FAKE_STATE%\schema.json"',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $pcBin 'npx.cmd'), $pcNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $pcBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $pcState
    $pcCalls = Join-Path $pcState 'calls.log'
    function Run-PC([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $pcTool, '-WorkDir', $pcWork, '-OutDir', $pcOut, '-SkipInstall', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function PCCalls { if (Test-Path -LiteralPath $pcCalls) { return [System.IO.File]::ReadAllText($pcCalls) } else { return '' } }
    function PCLast([string]$filter) {
        $f = @(Get-ChildItem -LiteralPath $pcOut -Filter $filter -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($f.Count -eq 0) { return '' }
        return [System.IO.File]::ReadAllText($f[0].FullName)
    }
    function PCBackup([string]$filter) { return @(Get-ChildItem -LiteralPath (Join-Path $pcWork 'backups') -Filter $filter -ErrorAction SilentlyContinue) }
    try {
        $pcStatement = 'ALTER TABLE products ADD COLUMN images TEXT;'
        $same = $true
        foreach ($s in @('agw', 'tgw', 'vgw', 'sgw', 'bgw', 'pgw', 'zgw')) {
            $o = @([System.IO.File]::ReadAllLines((Join-Path $repo ('sites\' + $s + '\migrations\0004_product_images.sql')), [System.Text.Encoding]::UTF8) | Where-Object { $_.Trim() -and -not $_.StartsWith('--') })
            if (($o -join '|') -ne $pcStatement) { $same = $false }
        }
        foreach ($s in @('cgw', 'mgw', 'wgw', 'kgw', 'hgw', 'ggw')) {
            $o = @([System.IO.File]::ReadAllLines((Join-Path $repo ('sites\' + $s + '\migrations\0002_product_images.sql')), [System.Text.Encoding]::UTF8) | Where-Object { $_.Trim() -and -not $_.StartsWith('--') })
            if (($o -join '|') -ne $pcStatement) { $same = $false }
        }
        Check $same 'photo column (L206): the same one statement in the migrations of the 13 sites'
        Check ((Run-PC @()) -eq 0) 'photo column check: exit 0'
        $c = PCCalls
        Check (-not ($c -match '--file|time-travel') -and (@([regex]::Matches($c, 'pragma_table_info')).Count -eq 13) -and ($c -match 'car-gear-world --remote --json --command "SELECT name FROM pragma_table_info') -and ($c -match 'construction-gear-customers') -and ($c -match 'garden-gear-world')) 'photo column check: only the column list of each of the 13 databases is read'
        $r = PCLast 'D1_PHOTO_COLUMN_CHECK_*.txt'
        Check ($r.Contains('ΕΓΚΡΙΝΩ ΣΤΗΛΗ ΦΩΤΟΓΡΑΦΙΩΝ') -and $r.Contains($pcStatement) -and $r.Contains('d1 time-travel restore home-gear-world --bookmark=') -and -not $r.Contains('--command "ALTER TABLE products DROP COLUMN') -and $r.Contains('ΟΧΙ DROP COLUMN') -and $r.Contains('d1 time-travel restore car-gear-world') -and $r.Contains('η σειρά με το ALL UPDATES δεν έχει σημασία')) 'photo column check: the statement, the phrase and the ways back in the report'
        Remove-Item -LiteralPath $pcCalls -Force -ErrorAction SilentlyContinue
        Check ((Run-PC @('-Verify')) -eq 9 -and -not ((PCCalls) -match '--file|time-travel')) 'photo column -Verify without the column: exit 9, only reads'
        Check ((Run-PC @('-Verify', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΣΤΗΛΗ ΦΩΤΟΓΡΑΦΙΩΝ')) -eq 2 -and -not ((PCCalls) -match '--file')) 'photo column -Verify never goes with -Apply'
        Check ((Run-PC @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΕΥΡΕΤΗΡΙΑ ΛΙΣΤΩΝ')) -eq 1 -and -not ((PCCalls) -match '--file|time-travel')) 'photo column apply with another tool''s phrase: nothing changes'
        Check ((Run-PC @('-Only', 'xgw')) -eq 2) 'photo column: an unknown site in -Only is refused'
        # No restore point: nothing changes.
        Write-Utf8 (Join-Path $pcState 'nott.flag') 'no'
        Remove-Item -LiteralPath $pcCalls -Force -ErrorAction SilentlyContinue
        Check ((Run-PC @('-Only', 'mgw', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΣΤΗΛΗ ΦΩΤΟΓΡΑΦΙΩΝ')) -eq 11 -and -not ((PCCalls) -match '--file')) 'photo column apply without a restore point: stops, nothing changes'
        Remove-Item -LiteralPath (Join-Path $pcState 'nott.flag') -Force
        # A database whose table is of the other layout (a wrong name): never touched.
        Write-Utf8 (Join-Path $pcState 'newtable.flag') 'new'
        Check ((Run-PC @('-Only', 'hgw')) -eq 2 -and (PCLast 'D1_PHOTO_COLUMN_CHECK_*.txt').Contains('δεν έχει τις στήλες')) 'photo column: an older site whose table is not of the older layout is a problem'
        Remove-Item -LiteralPath $pcCalls -Force -ErrorAction SilentlyContinue
        Check ((Run-PC @('-Only', 'hgw', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΣΤΗΛΗ ΦΩΤΟΓΡΑΦΙΩΝ')) -eq 8 -and -not ((PCCalls) -match '--file|time-travel')) 'photo column apply: never touches a table of the other layout'
        Remove-Item -LiteralPath (Join-Path $pcState 'newtable.flag') -Force
        # One database, with the phrase in small letters with accents.
        Remove-Item -LiteralPath $pcCalls -Force -ErrorAction SilentlyContinue
        Check ((Run-PC @('-Only', 'mgw', '-Apply', '-Approve', 'Εγκρίνω στήλη φωτογραφιών')) -eq 0) 'photo column apply (MGW only): exit 0'
        $c = PCCalls
        $iTT = $c.IndexOf('time-travel info mens-gear-world')
        $iFile = $c.IndexOf('--file')
        Check ((@([regex]::Matches($c, '--file')).Count -eq 1) -and ($c -match 'mens-gear-world --remote --file') -and -not ($c -match 'womens-gear-world')) 'photo column apply -Only mgw: only the MGW database'
        Check ($iTT -ge 0 -and $iFile -gt $iTT -and $c.LastIndexOf('pragma_table_info') -gt $iFile) 'photo column apply: the restore point first, then the column, then the check'
        $sent = @(PCBackup 'mgw-add-photo-column-*.sql')
        Check ($sent.Count -eq 1 -and ([System.IO.File]::ReadAllText($sent[0].FullName)).Trim() -eq $pcStatement) 'photo column apply: exactly the one ALTER statement is sent'
        $rb = @(PCBackup 'mgw-rollback-photo-column-*.txt')
        Check ($rb.Count -eq 1 -and ([System.IO.File]::ReadAllText($rb[0].FullName)).Contains('--bookmark=' + $pcBookmark) -and ([System.IO.File]::ReadAllText($rb[0].FullName)).Contains('ΟΧΙ DROP COLUMN') -and -not ([System.IO.File]::ReadAllText($rb[0].FullName)).Contains('--command')) 'photo column apply: the restore point (Time Travel, the only way back) written next to the backup'
        Check ((PCBackup 'mgw-sqlite_master-before-photo-column-*.json').Count -eq 1) 'photo column apply: the schema saved to a dated file'
        Check ((PCLast 'D1_PHOTO_COLUMN_APPLY_*.txt').Contains('ΕΤΟΙΜΟ')) 'photo column apply: report ready'
        Remove-Item -LiteralPath $pcCalls -Force -ErrorAction SilentlyContinue
        Check ((Run-PC @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΣΤΗΛΗ ΦΩΤΟΓΡΑΦΙΩΝ')) -eq 0 -and -not ((PCCalls) -match '--file|time-travel')) 'photo column apply again: every database has it, nothing changes'
        Check ((PCLast 'D1_PHOTO_COLUMN_APPLY_*.txt').Contains('έχουν ήδη τη στήλη')) 'photo column apply again: says it is already there'
        Check ((Run-PC @('-Verify')) -eq 0 -and (PCLast 'D1_PHOTO_COLUMN_VERIFY_*.txt').Contains('ΕΝΤΑΞΕΙ')) 'photo column -Verify with the column in the 13 databases: exit 0'
        & $exe -NoProfile -ExecutionPolicy Bypass -File $pcRunner -LocalRepo $repo -Tool d1-photo-column -WorkDir $pcWork -OutDir $pcOut -SkipInstall -NoClipboard | Out-Null
        Check ($LASTEXITCODE -eq 0) 'photo column: runs through gw-run'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 24. Security fixes of 8/11/2026 (lessons L106): TLS 1.2 in every tool with web requests, the Cloudflare challenge on
#     /out/ in the 6 engine tools, and gw-security-fixes.ps1 (Turnstile keys, unused secrets, old widgets) with a fake wrangler
Write-Host 'TLS 1.2 in every tool that makes web requests (L106)'
$webPattern = 'Invoke-WebRequest|Invoke-RestMethod|HttpWebRequest|Net\.WebClient|WebRequest\]::Create'
$tlsLine = '[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12'
$noTls = @()
foreach ($f in $psFiles) {
    if ($f.FullName -match '[\\/]tests[\\/]') { continue }
    $t = [System.IO.File]::ReadAllText($f.FullName)
    if ($t -match $webPattern -and -not $t.Contains($tlsLine)) { $noTls += $f.Name }
}
foreach ($n in $noTls) { Write-Host ('    without TLS 1.2: ' + $n) -ForegroundColor Yellow }
Check ($noTls.Count -eq 0) 'every .ps1 that makes web requests sets TLS 1.2 (L106)'
Check ((('$r = Invoke-' + 'RestMethod -Uri https://api.github.com') -match $webPattern) -and (('$q = [System.Net.Http' + 'WebRequest]::Create($u)') -match $webPattern)) 'the TLS 1.2 check finds a web request'

Write-Host 'Cloudflare challenge on /out/ in the engine tools (L106)'
$chTexts = @()
foreach ($code in @('cgw', 'mgw', 'wgw', 'kgw', 'hgw', 'ggw')) {
    $p = Join-Path (Join-Path $repo 'tools') ($code + '-engine.ps1')
    $tk = $null; $pe = $null
    $ast = [System.Management.Automation.Language.Parser]::ParseFile($p, [ref]$tk, [ref]$pe)
    $fn = $ast.Find({ param($node) ($node -is [System.Management.Automation.Language.FunctionDefinitionAst]) -and ($node.Name -eq 'Test-CloudflareChallenge') }, $true)
    Check ($null -ne $fn) ('challenge check in ' + $code + '-engine.ps1')
    if ($null -ne $fn) { $chTexts += $fn.Extent.Text }
    $t = [System.IO.File]::ReadAllText($p)
    Check ((-not ($t -match 'Invoke-(WebRequest|RestMethod)[^\r\n]*/out/')) -and $t.Contains("`$req.Method = 'HEAD'") -and $t.Contains('Test-CloudflareChallenge ([int]$er.StatusCode) $er.Headers)) { $challenge = $true; $er.Close() } else { throw }')) ($code + '-engine: /out/ only with HEAD (never a GET); any other error stays a problem')
    Check ($t.Contains('Κουμπί καταστήματος: ΕΝΤΑΞΕΙ - η προστασία του Cloudflare στο /out/ ζητά έλεγχο από ρομπότ: κανονικό, οι κανονικοί επισκέπτες περνάνε')) ($code + '-engine: the challenge is reported as OK, in words')
}
Check ((@($chTexts | Select-Object -Unique)).Count -eq 1) 'the same challenge check in the 6 engine tools'
if ($chTexts.Count -gt 0) {
    . ([scriptblock]::Create($chTexts[0]))
    $hA = New-Object System.Net.WebHeaderCollection
    $hA.Add('Server', 'cloudflare')
    $hA.Add('cf-mitigated', 'challenge')
    $hB = New-Object System.Net.WebHeaderCollection
    $hB.Add('Server', 'cloudflare')
    $hB.Add('cf-chl-bypass', '1')
    $hC = New-Object System.Net.WebHeaderCollection
    $hC.Add('Server', 'cloudflare')
    $hD = New-Object System.Net.WebHeaderCollection
    $hD.Add('Server', 'nginx')
    $hD.Add('cf-chl-bypass', '1')
    Check (Test-CloudflareChallenge 403 $hA) 'challenge: a 403 with cf-mitigated: challenge is the Cloudflare check (OK)'
    Check (Test-CloudflareChallenge 403 $hB) 'challenge: a Cloudflare 403 with a cf-chl header is the check too'
    Check (-not (Test-CloudflareChallenge 403 $hC)) 'challenge: a plain Cloudflare 403 stays a problem'
    Check (-not (Test-CloudflareChallenge 403 $hD)) 'challenge: a 403 that is not from Cloudflare stays a problem'
    Check (-not (Test-CloudflareChallenge 500 $hA)) 'challenge: a 500 stays a problem, even with the header'
    Check (-not (Test-CloudflareChallenge 403 $null)) 'challenge: no headers is a problem'
}

if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'gw-security-fixes.ps1 (fake wrangler)'
    $sfTool = Join-Path (Join-Path $repo 'tools') 'gw-security-fixes.ps1'
    $sfState = Join-Path $work 'sf-state'
    # The PC's plain-text copy of the CGW admin token (F16): a made-up value; the tool must never open it.
    $sfHome = Join-Path $work 'sf-home'
    $sfTokenFile = Join-Path $sfHome 'construction-gear-uk\backups\cgw-admin-token.txt'
    $sfTokenText = 'ADMIN_TOKEN=' + ('Zq7' * 10)
    Write-Utf8 $sfTokenFile $sfTokenText
    $sfTokenSize = (Get-Item -LiteralPath $sfTokenFile).Length
    $sfBin = Join-Path $work 'sf-bin'
    $sfWork = Join-Path $work 'sf-work'
    $sfOut = Join-Path $work 'sf-out'
    New-Item -ItemType Directory -Path $sfState, $sfBin -Force | Out-Null
    $sfVer = [guid]::NewGuid().ToString()
    $sfSite1 = '0x4FAKEsiteONEaaaaaaaa'
    $sfSite2 = '0x4FAKEsiteTWOaaaaaaaa'
    $sfSecret1 = '0x4FAKEsecretONE' + ('b' * 20)
    $sfSecret2 = '0x4FAKEsecretTWO' + ('b' * 20)
    # The misnamed secret: its NAME is TURNSTILE_SECRET_KEY followed by a (here made-up) secret value.
    $sfMis = 'TURNSTILE_SECRET_KEY' + '0x4FAKEoldGARDENsecret' + ('c' * 14)
    $sfOld = '0x4FAKEoldGARDENcccc'
    $sfMixed = '0x4FAKEmixeddddddddd'
    $sfOther = '0x4FAKEotherrrrrrrrr'
    $sfW1Hosts = @('gearworldhub.com', 'constructiongearworld.com', 'mensgearworld.com', 'womensgearworld.com', 'kidsgearworld.com', 'homegearworld.com', 'gardengearworld.com', 'technologygearworld.com', 'cargearworld.com', 'travelgearworld.com')
    $sfW2Hosts = @('sportygearworld.com', 'bikergearworld.com', 'gaminggearworld.com', 'petsgearworld.com')
    $sfWorkers = @('gear-world-hub', 'construction-gear-uk', 'mens-gear-world', 'womens-gear-world', 'kids-gear-world', 'home-gear-world', 'garden-gear-world', 'technology-gear-world', 'car-gear-world', 'travel-gear-world', 'sporty-gear-world', 'biker-gear-world', 'gaming-gear-world', 'pets-gear-world')
    function SFJson([string[]]$names) { return '[' + ((@($names | Where-Object { $_ }) | ForEach-Object { '{"name":"' + $_ + '","type":"secret_text"}' }) -join ',') + ']' }
    function SFHosts([string[]]$h) { return '[' + ((@($h) | ForEach-Object { '"' + $_ + '"' }) -join ',') + ']' }
    # Secret names before (s-), after the Turnstile step (p-) and after the clean-up (a-).
    foreach ($w in $sfWorkers) {
        # As live (owner's audit, 8/11/2026): no Worker has ADMIN_TOKEN; admintoken.flag gives construction-gear-uk one.
        $before = @()
        $after = @()
        $ts = @('TURNSTILE_SITE_KEY')
        if ($w -eq 'gear-world-hub') { $before = @('MAILERLITE_API_KEY', 'PHOTO_LIMIT_SALT', 'GW_INTERNAL_TOKEN'); $after = @('MAILERLITE_API_KEY', 'PHOTO_LIMIT_SALT'); $ts = @('TURNSTILE_SECRET_KEY', 'TURNSTILE_SECRET_KEY_2', 'TURNSTILE_SITE_KEY') }
        if ($w -eq 'garden-gear-world') { $before = @('TURNSTILE_SECRET_KEY', $sfMis, 'GW_INTERNAL_TOKEN'); $after = @($sfMis) }
        if ($w -eq 'construction-gear-uk') { $before = @('CGW_ADMIN_TOKEN', 'TURNSTILE_SECRET_KEY') }
        if ($w -eq 'home-gear-world') { $before = @('HGW_ADMIN_TOKEN', 'SOMETHING_ELSE'); $after = @('SOMETHING_ELSE') }
        Write-Utf8 (Join-Path $sfState ('s-' + $w + '.json')) (SFJson $before)
        Write-Utf8 (Join-Path $sfState ('p-' + $w + '.json')) (SFJson (@($before) + @($ts)))
        Write-Utf8 (Join-Path $sfState ('a-' + $w + '.json')) (SFJson (@($after) + @($ts)))
        Write-Utf8 (Join-Path $sfState ('p-' + $w + '.json.admin')) (SFJson (@('ADMIN_TOKEN') + @($before) + @($ts)))
        Write-Utf8 (Join-Path $sfState ('a-' + $w + '.json.admin')) (SFJson (@('ADMIN_TOKEN') + @($after) + @($ts)))
        if ($w -eq 'garden-gear-world') { Write-Utf8 (Join-Path $sfState ('m-' + $w + '.json')) (SFJson @($ts)) }
    }
    $sfW1 = '{"sitekey":"' + $sfSite1 + '","secret":"' + $sfSecret1 + '","name":"Gear World sign-up 1","domains":' + (SFHosts $sfW1Hosts) + ',"mode":"managed"}'
    $sfW2 = '{"sitekey":"' + $sfSite2 + '","secret":"' + $sfSecret2 + '","name":"Gear World sign-up 2","domains":' + (SFHosts $sfW2Hosts) + ',"mode":"managed"}'
    $sfOldW = '{"sitekey":"' + $sfOld + '","name":"Garden newsletter","domains":["gardengearworld.com","www.gardengearworld.com"],"mode":"managed"}'
    $sfMixedW = '{"sitekey":"' + $sfMixed + '","name":"Shared","domains":["gardengearworld.com","example.org"],"mode":"managed"}'
    $sfOtherW = '{"sitekey":"' + $sfOther + '","name":"Other site","domains":["example.org"],"mode":"managed"}'
    Write-Utf8 (Join-Path $sfState 'w1.json') $sfW1
    Write-Utf8 (Join-Path $sfState 'w2.json') $sfW2
    Write-Utf8 (Join-Path $sfState 'widgets.json') ('[' + $sfOldW + ',' + $sfMixedW + ',' + $sfOtherW + ']')
    Write-Utf8 (Join-Path $sfState 'widgets-after.json') ('[' + ($sfW1 -replace ',"secret":"[^"]*"', '') + ',' + ($sfW2 -replace ',"secret":"[^"]*"', '') + ',' + $sfOldW + ',' + $sfMixedW + ',' + $sfOtherW + ']')
    Write-Utf8 (Join-Path $sfState 'widgets-final.json') ('[' + ($sfW1 -replace ',"secret":"[^"]*"', '') + ',' + ($sfW2 -replace ',"secret":"[^"]*"', '') + ',' + $sfMixedW + ',' + $sfOtherW + ']')
    # The wrangler that npm ci puts in the tool's folder: the misnamed secret is deleted through it with node, never npx.
    $sfVerDir = Join-Path (Join-Path $sfWork 'wrangler') ((Split-Path -Leaf $repo) -replace '[^A-Za-z0-9\-]', '')
    $sfJsDir = Join-Path $sfVerDir 'node_modules\wrangler\bin'
    Write-Utf8 (Join-Path $sfVerDir 'node_modules\wrangler\package.json') '{ "name": "wrangler", "type": "commonjs" }'
    Write-Utf8 (Join-Path $sfJsDir 'wrangler.js') ("const fs = require('fs'), path = require('path');`nconst st = process.env.GW_FAKE_STATE, a = process.argv.slice(2);`nfs.appendFileSync(path.join(st, 'direct.log'), a.join(' ') + ' logs=' + (process.env.npm_config_logs_max || '') + ' wlogs=' + (process.env.WRANGLER_WRITE_LOGS || '') + '\n');`nif (a[0] === 'secret' && a[1] === 'delete') { fs.writeFileSync(path.join(st, 'misgone.flag'), 'x'); console.log('Success! Deleted secret ' + a[2]); process.exit(0); }`nconsole.error('unknown command'); process.exit(1);`n")
    $sfNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        '>>"%GW_FAKE_STATE%\env.log" echo logs=%npm_config_logs_max% wlogs=%WRANGLER_WRITE_LOGS%',
        'echo %* | findstr /L /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /L /C:"secret list" >nul && goto secretlist',
        'echo %* | findstr /L /C:"secret put" >nul && goto secretput',
        'echo %* | findstr /L /C:"secret delete" >nul && goto secretdelete',
        'echo %* | findstr /L /C:"deployments list" >nul && goto deployments',
        'echo %* | findstr /L /C:"widget list" >nul && goto widgetlist',
        'echo %* | findstr /L /C:"widget create" >nul && goto widgetcreate',
        'echo %* | findstr /L /C:"widget get" >nul && goto widgetget',
        'echo %* | findstr /L /C:"widget delete" >nul && goto widgetdelete',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        'exit /b 0',
        ':secretlist',
        'set "GWF=%GW_FAKE_STATE%\s-%6.json"',
        'if exist "%GW_FAKE_STATE%\put.flag" set "GWF=%GW_FAKE_STATE%\p-%6.json"',
        'if exist "%GW_FAKE_STATE%\after.flag" set "GWF=%GW_FAKE_STATE%\a-%6.json"',
        'if exist "%GW_FAKE_STATE%\misgone.flag" if exist "%GW_FAKE_STATE%\m-%6.json" set "GWF=%GW_FAKE_STATE%\m-%6.json"',
        'if exist "%GW_FAKE_STATE%\admintoken.flag" if "%6"=="construction-gear-uk" if exist "%GWF%.admin" set "GWF=%GWF%.admin"',
        'if exist "%GWF%" (type "%GWF%") else (echo [])',
        'exit /b 0',
        ':secretput',
        'set "GWSECRET="',
        'for /f "usebackq delims=" %%L in (`more`) do if not defined GWSECRET set "GWSECRET=%%L"',
        '>>"%GW_FAKE_STATE%\puts.log" echo %7 %5 %GWSECRET%',
        'echo x> "%GW_FAKE_STATE%\put.flag"',
        'echo Success! Uploaded secret %5',
        'exit /b 0',
        ':secretdelete',
        'echo x> "%GW_FAKE_STATE%\after.flag"',
        'echo Success! Deleted secret %5',
        'exit /b 0',
        ':deployments',
        ('echo Version(s):  (100%%) ' + $sfVer),
        'exit /b 0',
        ':widgetlist',
        'if exist "%GW_FAKE_STATE%\nowidgets.flag" goto widgetfail',
        'if exist "%GW_FAKE_STATE%\oldgone.flag" goto widgetfinal',
        'if exist "%GW_FAKE_STATE%\created.flag" (type "%GW_FAKE_STATE%\widgets-after.json") else (type "%GW_FAKE_STATE%\widgets.json")',
        'exit /b 0',
        ':widgetfinal',
        'type "%GW_FAKE_STATE%\widgets-final.json"',
        'exit /b 0',
        ':widgetfail',
        'echo X [ERROR] A request to the Cloudflare API failed. Unauthorized to access requested resource [code: 9109] 1>&2',
        'exit /b 1',
        ':widgetcreate',
        'echo x> "%GW_FAKE_STATE%\created.flag"',
        'echo %* | findstr /L /C:"sign-up 1" >nul && goto w1',
        'type "%GW_FAKE_STATE%\w2.json"',
        'exit /b 0',
        ':widgetget',
        ('echo %* | findstr /L /C:"' + $sfSite1 + '" >nul && goto w1'),
        'type "%GW_FAKE_STATE%\w2.json"',
        'exit /b 0',
        ':w1',
        'type "%GW_FAKE_STATE%\w1.json"',
        'exit /b 0',
        ':widgetdelete',
        'echo x> "%GW_FAKE_STATE%\oldgone.flag"',
        'echo Deleted widget',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $sfBin 'npx.cmd'), $sfNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $sfBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $sfState
    $sfCalls = Join-Path $sfState 'calls.log'
    $sfPuts = Join-Path $sfState 'puts.log'
    $script:sfConsole = ''
    function Run-SF([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $sfTool, '-PcHome', $sfHome, '-WorkDir', $sfWork, '-OutDir', $sfOut, '-SkipInstall', '-NoClipboard', '-NoHttpCheck') + $a
        $o = & $exe @all | Out-String
        $c = $LASTEXITCODE
        $script:sfConsole += $o
        return $c
    }
    function SFText([string]$p) { if (Test-Path -LiteralPath $p) { return [System.IO.File]::ReadAllText($p) } else { return '' } }
    function SFCount([string]$pattern) { return ([regex]::Matches((SFText $sfCalls), $pattern)).Count }
    function SFLast([string]$filter) {
        $f = @(Get-ChildItem -LiteralPath $sfOut -Filter $filter -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($f.Count -eq 0) { return '' }
        return [System.IO.File]::ReadAllText($f[0].FullName)
    }
    # Every report, note and line on the screen: never a secret value, never the misnamed name.
    function SFLeaks {
        $all = $script:sfConsole
        foreach ($d in @($sfOut, (Join-Path $sfWork 'backups'))) {
            foreach ($f in @(Get-ChildItem -LiteralPath $d -File -ErrorAction SilentlyContinue)) { $all += [System.IO.File]::ReadAllText($f.FullName) }
        }
        return ($all.Contains($sfMis) -or $all.Contains($sfSecret1) -or $all.Contains($sfSecret2) -or $all.Contains('0x4FAKEoldGARDENsecret') -or $all.Contains('Zq7Zq7'))
    }
    $sfChanges = 'secret put|secret delete|widget create|widget delete'
    $ell = [string][char]0x2026
    try {
        Check ((Run-SF @()) -eq 0) 'security check: exit 0'
        Check ((SFCount $sfChanges) -eq 0 -and (SFCount 'secret list --name') -eq 14) 'security check: only reads (the secret names of the 14 Workers), changes nothing'
        $r = SFLast 'GW_SECURITY_CHECK_*.txt'
        Check ($r.Contains('θα σβηστεί: GW_INTERNAL_TOKEN') -and $r.Contains('θα σβηστεί: CGW_ADMIN_TOKEN') -and $r.Contains('θα σβηστεί: HGW_ADMIN_TOKEN') -and $r.Contains('ΕΓΚΡΙΝΩ TURNSTILE') -and $r.Contains('ΕΓΚΡΙΝΩ ΔΙΑΓΡΑΦΗ ΜΥΣΤΙΚΩΝ') -and $r.Contains('ΕΓΚΡΙΝΩ ΔΙΑΓΡΑΦΗ ΠΑΛΙΩΝ TURNSTILE')) 'security check: the plan with what goes and the three phrases'
        Check ($r.Contains('TURNSTILE_SECRET_KEY' + $ell + ' (το όνομα') -and -not (SFLeaks)) 'security check: the misnamed secret shows only as TURNSTILE_SECRET_KEY... (F07)'
        Check (-not ($r -match 'θα σβηστεί: (ADMIN_TOKEN|MAILERLITE_API_KEY|PHOTO_LIMIT_SALT|SOMETHING_ELSE)')) 'security check: what the code reads, and unknown names, stay'
        Check ($r.Contains('σβήνεται και το αρχείο ~\construction-gear-uk\backups\cgw-admin-token.txt (' + $sfTokenSize + ' bytes') -and (Test-Path -LiteralPath $sfTokenFile)) 'security check: the plain-text CGW admin token file is in the plan (name and size only)'
        Check ((Run-SF @('-Step', 'old-widgets', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΔΙΑΓΡΑΦΗ ΠΑΛΙΩΝ TURNSTILE')) -eq 8 -and (SFCount 'widget delete') -eq 0) 'old widgets before the new ones exist: refused, nothing deleted'
        Write-Utf8 (Join-Path $sfState 'nowidgets.flag') 'x'
        Check ((Run-SF @('-Step', 'turnstile', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ TURNSTILE')) -eq 5 -and (SFCount $sfChanges) -eq 0) 'turnstile: widgets not readable (older login): stops, nothing changes'
        Check ((SFLast 'GW_SECURITY_TURNSTILE_*.txt').Contains('https://dash.cloudflare.com/?to=/:account/turnstile') -and (SFLast 'GW_SECURITY_TURNSTILE_*.txt').Contains('-Manual')) 'turnstile: says to log in again, or -Manual with the dashboard link'
        Remove-Item -LiteralPath (Join-Path $sfState 'nowidgets.flag') -Force
        Check ((Run-SF @('-Step', 'turnstile')) -eq 0 -and (SFCount $sfChanges) -eq 0) 'turnstile without -Apply: plan only'
        Check ((Run-SF @('-Step', 'turnstile', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΔΙΑΓΡΑΦΗ ΜΥΣΤΙΚΩΝ')) -eq 1 -and (SFCount $sfChanges) -eq 0) 'turnstile with the wrong phrase: nothing changes'
        Check ((Run-SF @('-Step', 'turnstile', '-Apply', '-Approve', 'Εγκρίνω turnstile')) -eq 0) 'turnstile with approval: exit 0'
        $c = SFText $sfCalls
        Check ($c.Contains('widget create "Gear World sign-up 1" --domain ' + ($sfW1Hosts -join ' --domain ') + ' --mode managed --json') -and $c.Contains('widget create "Gear World sign-up 2" --domain ' + ($sfW2Hosts -join ' --domain ') + ' --mode managed --json')) 'turnstile: two widgets, at most 10 hostnames each, the Hub and all 13 sites'
        $pl = @((SFText $sfPuts) -split "`r?`n" | Where-Object { $_.Trim() } | ForEach-Object { $_.Trim() })
        Check ($pl.Count -eq 16 -and ($pl -contains ('gear-world-hub TURNSTILE_SECRET_KEY ' + $sfSecret1)) -and ($pl -contains ('gear-world-hub TURNSTILE_SECRET_KEY_2 ' + $sfSecret2)) -and ($pl -contains ('gear-world-hub TURNSTILE_SITE_KEY ' + $sfSite1)) -and ($pl -contains ('garden-gear-world TURNSTILE_SITE_KEY ' + $sfSite1)) -and ($pl -contains ('sporty-gear-world TURNSTILE_SITE_KEY ' + $sfSite2)) -and ($pl -contains ('pets-gear-world TURNSTILE_SITE_KEY ' + $sfSite2))) 'turnstile: the Hub gets both secret keys and its sitekey, each site the sitekey of its widget'
        Check (-not $c.Contains($sfSecret1) -and -not $c.Contains($sfSecret2) -and -not (SFLeaks)) 'turnstile: the secret keys only through standard input, never on a command line, the screen, a report or a note'
        $note = @(Get-ChildItem -LiteralPath (Join-Path $sfWork 'backups') -Filter 'turnstile-before-*.txt' -ErrorAction SilentlyContinue)
        Check ($note.Count -eq 1 -and ([System.IO.File]::ReadAllText($note[0].FullName)).Contains('npx wrangler rollback ' + $sfVer + ' --name pets-gear-world') -and $c.IndexOf('deployments list') -lt $c.IndexOf('secret put')) 'turnstile: the live version of each Worker noted first, with the rollback'
        Check ((SFLast 'GW_SECURITY_TURNSTILE_*.txt').Contains('ΕΤΟΙΜΟ')) 'turnstile: report ready'
        Check ((Run-SF @('-Step', 'turnstile', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ TURNSTILE')) -eq 0 -and (SFCount 'widget create') -eq 2 -and (SFCount 'widget get') -eq 2 -and -not (SFLeaks)) 'turnstile again: the two widgets are found and kept (no new ones)'
        # Step 5 order (L106): old-widgets FIRST, then secrets. Before it, secrets keeps the misnamed one and says why.
        Check ((Run-SF @('-Step', 'secrets')) -eq 0 -and (SFCount 'secret delete') -eq 0 -and (Test-Path -LiteralPath $sfTokenFile)) 'secrets without -Apply: plan only (the token file stays)'
        $r = SFLast 'GW_SECURITY_SECRETS_*.txt'
        Check ($r.Contains('cgw-admin-token.txt (' + $sfTokenSize + ' bytes, απλό κείμενο')) 'secrets plan: the token file with its size, never its content'
        Check ($r.Contains('ΜΕΝΕΙ προς το παρόν') -and $r.Contains('ΠΡΩΤΑ το -Step old-widgets')) 'secrets plan before old-widgets: the misnamed secret waits until its key is dead'
        Check ((Run-SF @('-Step', 'old-widgets')) -eq 0 -and (SFCount 'widget delete') -eq 0) 'old widgets without -Apply: plan only'
        $r = SFLast 'GW_SECURITY_OLD_WIDGETS_*.txt'
        Check ($r.Contains($sfOld) -and $r.Contains('ΔΕΝ σβήνεται «Shared»')) 'old widgets: the old Garden widget goes; one shared with another site stays'
        Check ((Run-SF @('-Step', 'old-widgets', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ TURNSTILE')) -eq 1 -and (SFCount 'widget delete') -eq 0) 'old widgets with the wrong phrase: nothing deleted'
        Check ((Run-SF @('-Step', 'old-widgets', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΔΙΑΓΡΑΦΗ ΠΑΛΙΩΝ TURNSTILE')) -eq 0) 'old widgets with approval: exit 0'
        Check ((SFCount 'widget delete') -eq 1 -and (SFCount ('widget delete ' + $sfOld + ' --skip-confirmation')) -eq 1) 'old widgets: only the old Garden widget is deleted (not ours, not shared, not another site)'
        Check ((SFLast 'GW_SECURITY_OLD_WIDGETS_*.txt').Contains('Επόμενο: -Step secrets')) 'old widgets: says secrets comes next'
        Check ((Run-SF @('-Step', 'secrets', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ TURNSTILE')) -eq 1 -and (SFCount 'secret delete') -eq 0 -and (Test-Path -LiteralPath $sfTokenFile)) 'secrets with the wrong phrase: nothing deleted, the file stays'
        # A Worker with ADMIN_TOKEN (the admin token the code reads): the file may hold a working token, so it stays.
        # The widget shared with another site still covers gardengearworld.com: the misnamed secret still waits.
        Write-Utf8 (Join-Path $sfState 'admintoken.flag') 'x'
        Check ((Run-SF @('-Step', 'secrets', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΔΙΑΓΡΑΦΗ ΜΥΣΤΙΚΩΝ')) -eq 0) 'secrets with approval: exit 0'
        $r = SFLast 'GW_SECURITY_SECRETS_*.txt'
        Check ((Test-Path -LiteralPath $sfTokenFile) -and $r.Contains('ΜΕΝΕΙ: οι Workers construction-gear-uk έχουν ADMIN_TOKEN')) 'secrets: a Worker with ADMIN_TOKEN keeps the token file (it may still work)'
        Check ($r.Contains('1 widget(s) εκτός από τα δύο νέα') -and -not (Test-Path -LiteralPath (Join-Path $sfState 'direct.log'))) 'secrets: a widget shared with another site keeps the misnamed secret waiting (its name passed nowhere)'
        $c = SFText $sfCalls
        Check ((SFCount 'secret delete') -eq 6 -and $c.Contains('secret delete GW_INTERNAL_TOKEN --name gear-world-hub') -and $c.Contains('secret delete CGW_ADMIN_TOKEN --name construction-gear-uk') -and $c.Contains('secret delete TURNSTILE_SECRET_KEY --name construction-gear-uk') -and $c.Contains('secret delete HGW_ADMIN_TOKEN --name home-gear-world') -and $c.Contains('secret delete TURNSTILE_SECRET_KEY --name garden-gear-world') -and $c.Contains('secret delete GW_INTERNAL_TOKEN --name garden-gear-world')) 'secrets: the 6 unused ones go'
        Check ((SFCount 'secret delete (MAILERLITE_API_KEY|PHOTO_LIMIT_SALT|ADMIN_TOKEN|SOMETHING_ELSE|TURNSTILE_SITE_KEY|TURNSTILE_SECRET_KEY_2) ') -eq 0 -and (SFCount 'secret delete TURNSTILE_SECRET_KEY --name gear-world-hub') -eq 0) 'secrets: never one that the code reads (the Hub keeps its Turnstile keys)'
        $note = @(Get-ChildItem -LiteralPath (Join-Path $sfWork 'backups') -Filter 'secrets-before-*.txt' -ErrorAction SilentlyContinue)
        Check ($note.Count -eq 1 -and ([System.IO.File]::ReadAllText($note[0].FullName)).Contains('npx wrangler rollback ' + $sfVer + ' --name garden-gear-world') -and $c.LastIndexOf('deployments list') -lt $c.IndexOf('secret delete')) 'secrets: the names and live versions noted before the first delete'
        Remove-Item -LiteralPath (Join-Path $sfState 'admintoken.flag') -Force
        Check ((Run-SF @('-Step', 'secrets', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΔΙΑΓΡΑΦΗ ΜΥΣΤΙΚΩΝ')) -eq 0 -and -not (Test-Path -LiteralPath $sfTokenFile) -and (SFCount 'secret delete') -eq 6) 'secrets again, no Worker with ADMIN_TOKEN: the token file is deleted, no secret twice'
        $r = SFLast 'GW_SECURITY_SECRETS_*.txt'
        Check ($r.Contains('σβήστηκε χωρίς να ανοιχτεί: ΕΝΤΑΞΕΙ') -and $r.Contains('Το κλειδί που είχε δεν ισχύει πια πουθενά') -and -not (SFLeaks)) 'secrets: the report says the token works nowhere; its content never shown'
        # The owner deleted the shared widget in the dashboard (or checked it is not the Garden one): -Manual.
        Check ((Run-SF @('-Step', 'secrets', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΔΙΑΓΡΑΦΗ ΜΥΣΤΙΚΩΝ', '-Manual')) -eq 0) 'secrets -Manual: the misnamed secret goes'
        $dl = @((SFText (Join-Path $sfState 'direct.log')) -split "`r?`n" | Where-Object { $_.Trim() })
        Check ($dl.Count -eq 1 -and $dl[0].Trim() -eq ('secret delete ' + $sfMis + ' --name garden-gear-world logs=0 wlogs=false') -and -not (SFText $sfCalls).Contains($sfMis)) 'secrets: the misnamed name goes only to wrangler run with node (no npm, no npm or wrangler log)'
        $el = @((SFText (Join-Path $sfState 'env.log')) -split "`r?`n" | Where-Object { $_.Trim() } | Select-Object -Unique)
        Check ($el.Count -eq 1 -and $el[0].Trim() -eq 'logs=0 wlogs=false') 'every npx call of the tool: npm debug log and wrangler log off'
        Check (-not (SFLeaks) -and (SFLast 'GW_SECURITY_SECRETS_*.txt').Contains('TURNSTILE_SECRET_KEY' + $ell)) 'secrets: the misnamed name never on the screen, in a report or a note (F07)'
        Check ((Run-SF @('-Step', 'secrets', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΔΙΑΓΡΑΦΗ ΜΥΣΤΙΚΩΝ')) -eq 0 -and (SFLast 'GW_SECURITY_SECRETS_*.txt').Contains('Κανένα μυστικό να σβήσω')) 'secrets a final time: nothing left, exit 0'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 25. Google Ads compliance (lessons L107): one season switch for the sites and the Hub, Black Friday off; no Halloween
# code; the visitor's country reaches the sites; the tools ask this release's phrases and plain quotes only (PS 5.1).
if (Get-Command node -ErrorAction SilentlyContinue) {
    Write-Host 'Google Ads compliance (L107)'
    $promosText = [System.IO.File]::ReadAllText((Join-Path (Join-Path $repo 'promos') 'promos.js'))
    $hubJs = [System.IO.File]::ReadAllText((Join-Path (Join-Path (Join-Path (Join-Path $repo 'sites') 'gwh') 'public') 'hub-v2.js'))
    Check ($promosText -match "(?m)^  'black-friday': false,\s*$" -and $hubJs.Contains('"black-friday":false')) 'L107: Black Friday is off in promos.js and in the Hub script'
    Check (-not ($promosText -match "code: 'halloween'|bar: '" + [char]0xD83C + [char]0xDF83 + "'")) 'L107: no Joybuy Halloween code or pumpkin bar left in promos.js'
    & node (Join-Path (Join-Path $repo 'tools') 'gwh-deals.mjs') --check | Out-Null
    Check ($LASTEXITCODE -eq 0) 'L107: hub-deals.json and the season switches of hub-v2.js are made from promos.js (node tools/gwh-deals.mjs --check)'
    $hubWorker = [System.IO.File]::ReadAllText((Join-Path (Join-Path (Join-Path $repo 'sites') 'gwh') 'worker.js'))
    Check ($hubWorker.Contains('if (deliverTo) endpoint.searchParams.set("deliver_to", deliverTo);')) 'L107: the Hub passes its visitor''s country to the sites'
    $l107Tools = @('ads-fixes-sites.ps1', 'gwh-hub-v2.ps1') | ForEach-Object { [System.IO.File]::ReadAllText((Join-Path (Join-Path $repo 'tools') $_)) }
    $curly = ([string][char]0x2018) + ([string][char]0x2019) + ([string][char]0x201C) + ([string][char]0x201D)
    Check (@($l107Tools | Where-Object { $_.IndexOfAny($curly.ToCharArray()) -ge 0 }).Count -eq 0) 'L107: the two deploy tools have no curly quotes (Windows PowerShell 5.1 reads them as quotes)'
    Check ($l107Tools[1].Contains('then ΕΓΚΡΙΝΩ HUB COMPLIANCE LIVE together with remove-preview') -and $l107Tools[0].Contains('ΕΓΚΡΙΝΩ HUB COMPLIANCE LIVE')) 'L107: the Hub tool names ΕΓΚΡΙΝΩ HUB COMPLIANCE LIVE (live since 9/11/2026) and the sites tool names it'
    # L119 (Mitgo verification and guide prices, 13/11/2026): the Hub asks its own new phrases, never one of an earlier
    # release (L109: HUB GUIDE PRICES, live since 9/11/2026).
    Check ($l107Tools[1].Contains("`$PhrasePreview = 'ΕΓΚΡΙΝΩ HUB GR PREVIEW'") -and $l107Tools[1].Contains("`$PhraseLive = 'ΕΓΚΡΙΝΩ HUB GR LIVE'") -and -not ($l107Tools[1] -match "\`$Phrase(Preview|Live) = 'ΕΓΚΡΙΝΩ (HUB (GUIDE PRICES|MITGO|SOVRN|IMPACT|BADGES|STORES|AI|LOOK)|CHRISTMAS DELIVERY) ")) 'L180: the Hub asks ΕΓΚΡΙΝΩ HUB GR PREVIEW and LIVE (L282 white first; L282 HUB LOOK live 6/12/2026; L271; L254 CHRISTMAS DELIVERY live 1/12/2026, L173 AI live 17/11/2026, L166 STORES live 16/11/2026, (L150 IMPACT, L121 SOVRN, L119 MITGO and L109 GUIDE PRICES are earlier releases)'
    # L119: the Mitgo code is never in the repo: the Worker reads the secret MITGO_VERIFICATION, and every tool that compares
    # the live Hub page with its file takes the tag (and the country bar) out first.
    Check ($hubWorker.Contains('env.MITGO_VERIFICATION') -and -not ($hubWorker -match 'mitgo-verification" content="[0-9a-f]')) 'L119: the Worker takes the Mitgo code from its secret, never from its own text'
    foreach ($lt in @('gwh-hub-v2.ps1', 'gwh-mailerlite.ps1', 'gwh-photo.ps1', 'gwh-search-labels.ps1', 'poster-setup.ps1')) {
        $ltText = [System.IO.File]::ReadAllText((Join-Path (Join-Path $repo 'tools') $lt))
        Check ($ltText.Contains('<meta name="mitgo-verification" content="[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}">') -and $ltText.Contains('<div class="gwh2-country-bar" role="note">')) ('L119: ' + $lt + ' takes the Mitgo tag and the country bar out before it compares the live Hub page')
        Check ($ltText.Contains("<meta name='impact-site-verification' value='[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'>")) ('L150: ' + $lt + ' takes the Impact tag out too')
        Check ($ltText.Contains('<meta name="convertiser-verification" content="[0-9a-f]{40}">')) ('L213: ' + $lt + ' takes the Convertiser tag out too')
    }
}

# L321: sites-hub-all.ps1 - the 13 sites, the Group AND the Hub with ONE approval (owner, 14 Dec 2026). A fake
# sites-update-all.ps1 and a fake gw-run.ps1 record what they are asked and write their reports.
Write-Host 'sites-hub-all.ps1'
$shTool = Join-Path (Join-Path $repo 'tools') 'sites-hub-all.ps1'
$shw = Join-Path ([System.IO.Path]::GetTempPath()) ('gw-sitehub-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
$shDir = Join-Path $shw 'tools'
$shOut = Join-Path $shw 'out'
$shLog = Join-Path $shw 'log.txt'
$shRef = ('ab' * 20)
$shFakeBatch = "param([string]`$Step = 'check', [switch]`$Apply, [string]`$Approve = '', [string]`$OutDir = '', [switch]`$NoClipboard, [switch]`$KeepGoing)`r`n" +
    "`$kg = ''`r`nif (`$KeepGoing) { `$kg = '|keep' }`r`n" +
    "Add-Content -LiteralPath `$env:GW_FAKE_LOG -Value ('batch|' + `$Step + '|' + `$Approve + '|' + `$Apply.IsPresent + '|' + `$NoClipboard.IsPresent + `$kg) -Encoding UTF8`r`n" +
    "New-Item -ItemType Directory -Force -Path `$OutDir | Out-Null`r`n" +
    "Set-Content -LiteralPath (Join-Path `$OutDir ('SITES_UPDATE_ALL_APPLY_' + [guid]::NewGuid().ToString('N').Substring(0, 6) + '.txt')) -Value 'fake sites report' -Encoding UTF8`r`n" +
    "if (`$env:GW_FAKE_FAIL -eq 'batch') { exit 12 }`r`nexit 0`r`n"
$shFakeRun = "param([string]`$Ref = '', [string]`$Tool = '')`r`n" +
    "`$o = ''`r`nfor (`$i = 0; `$i -lt `$args.Count; `$i++) { if (([string]`$args[`$i]) -eq '-OutDir') { `$o = [string]`$args[`$i + 1] } }`r`n" +
    "Add-Content -LiteralPath `$env:GW_FAKE_LOG -Value ('run|' + `$Ref + '|' + `$Tool + '|' + (`$args -join ' ')) -Encoding UTF8`r`n" +
    "New-Item -ItemType Directory -Force -Path `$o | Out-Null`r`n" +
    "Set-Content -LiteralPath (Join-Path `$o ('GWH_HUB_ALL_APPLY_' + [guid]::NewGuid().ToString('N').Substring(0, 6) + '.txt')) -Value 'fake hub report' -Encoding UTF8`r`n" +
    "if (`$env:GW_FAKE_FAIL -eq 'hub') { exit 12 }`r`nexit 0`r`n"
Write-Utf8 (Join-Path $shDir 'sites-update-all.ps1') $shFakeBatch
Write-Utf8 (Join-Path $shDir 'gw-run.ps1') $shFakeRun
$env:GW_FAKE_LOG = $shLog
$env:GW_FAKE_FAIL = ''
$shLines = { if (Test-Path -LiteralPath $shLog) { @([System.IO.File]::ReadAllLines($shLog) | Where-Object { $_ }) } else { @() } }
& $exe -NoProfile -ExecutionPolicy Bypass -File $shTool -Step check -HubRef $shRef -ToolDir $shDir -OutDir $shOut -NoClipboard | Out-Null
Check ($LASTEXITCODE -eq 0 -and (& $shLines).Count -eq 0) 'L321: check shows the plan and runs nothing'
& $exe -NoProfile -ExecutionPolicy Bypass -File $shTool -Step apply -Apply -HubRef 'main' -ToolDir $shDir -OutDir $shOut -NoClipboard -Approve 'EGKRINO ALL UPDATES KAI HUB' | Out-Null
Check ($LASTEXITCODE -eq 2 -and (& $shLines).Count -eq 0) 'L321: without a full commit for the Hub nothing runs (exit 2)'
& $exe -NoProfile -ExecutionPolicy Bypass -File $shTool -Step apply -HubRef $shRef -ToolDir $shDir -OutDir $shOut -NoClipboard -Approve 'EGKRINO ALL UPDATES KAI HUB' | Out-Null
Check ($LASTEXITCODE -eq 0 -and (& $shLines).Count -eq 0) 'L321: apply without -Apply changes nothing'
& $exe -NoProfile -ExecutionPolicy Bypass -File $shTool -Step apply -Apply -HubRef $shRef -ToolDir $shDir -OutDir $shOut -NoClipboard -Approve 'EGKRINO ALL UPDATES' | Out-Null
Check ($LASTEXITCODE -eq 1 -and (& $shLines).Count -eq 0) 'L321: the phrase of the sites alone is not enough, nothing runs'
& $exe -NoProfile -ExecutionPolicy Bypass -File $shTool -Step apply -Apply -HubRef $shRef -ToolDir $shDir -OutDir $shOut -NoClipboard -Approve 'egkrino all  updates kai hub' | Out-Null
$shRuns = @(& $shLines)
Check ($LASTEXITCODE -eq 0 -and $shRuns.Count -eq 2) ('L321: one phrase runs the sites and then the Hub, ran ' + $shRuns.Count)
Check ($shRuns.Count -eq 2 -and $shRuns[0] -eq 'batch|apply|EGKRINO ALL UPDATES|True|True') 'L321: the sites through sites-update-all with its own phrase'
Check ($shRuns.Count -eq 2 -and $shRuns[1].StartsWith('run|' + $shRef + '|gwh-hub-all|') -and $shRuns[1].Contains('-Step apply -Apply -Approve EGKRINO HUB ALL') -and $shRuns[1].Contains('-NoNotify') -and $shRuns[1].Contains('-NoClipboard')) 'L321: then the Hub from its own pinned version, gwh-hub-all with its own phrase'
$shRep = @(Get-ChildItem -LiteralPath $shOut -Filter 'SITES_HUB_ALL_APPLY_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)
$shText = ''
if ($shRep.Count -eq 1) { $shText = [System.IO.File]::ReadAllText($shRep[0].FullName) }
Check ($shText.Contains('fake sites report') -and $shText.Contains('fake hub report') -and $shText.Contains('ΕΤΟΙΜΟ')) 'L321: one report with the end of both'
Remove-Item -LiteralPath $shLog -Force -ErrorAction SilentlyContinue
$env:GW_FAKE_FAIL = 'batch'
& $exe -NoProfile -ExecutionPolicy Bypass -File $shTool -Step apply -Apply -HubRef $shRef -ToolDir $shDir -OutDir $shOut -NoClipboard -Approve 'ΕΓΚΡΙΝΩ ALL UPDATES ΚΑΙ HUB' | Out-Null
$shRuns = @(& $shLines)
Check ($LASTEXITCODE -eq 12 -and $shRuns.Count -eq 1 -and $shRuns[0].StartsWith('batch|')) 'L321: sites that stop: the Hub does not run (exit 12)'
Remove-Item -LiteralPath $shLog -Force -ErrorAction SilentlyContinue
$env:GW_FAKE_FAIL = 'hub'
& $exe -NoProfile -ExecutionPolicy Bypass -File $shTool -Step apply -Apply -HubRef $shRef -ToolDir $shDir -OutDir $shOut -NoClipboard -Approve 'EGKRINO ALL UPDATES KAI HUB' | Out-Null
$shRep = @(Get-ChildItem -LiteralPath $shOut -Filter 'SITES_HUB_ALL_APPLY_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)
$shText = ''
if ($shRep.Count -eq 1) { $shText = [System.IO.File]::ReadAllText($shRep[0].FullName) }
Check ($LASTEXITCODE -eq 12 -and (& $shLines).Count -eq 2 -and $shText.Contains('ΣΤΑΜΑΤΗΣΕ στο Hub')) 'L321: a Hub that stops: the report says so (exit 12)'
# L328 (owner, 16 Dec 2026): -KeepGoing - the sites get -KeepGoing too, and the Hub runs even when a site failed.
$shLast = { $r = @(Get-ChildItem -LiteralPath $shOut -Filter 'SITES_HUB_ALL_APPLY_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1); if ($r.Count -eq 1) { [System.IO.File]::ReadAllText($r[0].FullName) } else { '' } }
Remove-Item -LiteralPath $shLog -Force -ErrorAction SilentlyContinue
$env:GW_FAKE_FAIL = 'batch'
& $exe -NoProfile -ExecutionPolicy Bypass -File $shTool -Step apply -Apply -KeepGoing -HubRef $shRef -ToolDir $shDir -OutDir $shOut -NoClipboard -Approve 'EGKRINO ALL UPDATES KAI HUB' | Out-Null
$shCode = $LASTEXITCODE
$shRuns = @(& $shLines)
$shText = & $shLast
Check ($shCode -eq 12 -and $shRuns.Count -eq 2 -and $shRuns[0] -eq 'batch|apply|EGKRINO ALL UPDATES|True|True|keep' -and $shRuns[1].StartsWith('run|' + $shRef + '|gwh-hub-all|')) 'L328: -KeepGoing: sites with -KeepGoing, a site failure does not stop the Hub (exit 12)'
Check ($shText.Contains('Συνεχίζω με το Hub') -and $shText.Contains('ΤΕΛΕΙΩΣΕ ΜΕ ΛΑΘΗ') -and $shText.Contains('fake hub report')) 'L328: -KeepGoing: the report says the sites failed, the Hub ran, the end'
Remove-Item -LiteralPath $shLog -Force -ErrorAction SilentlyContinue
$env:GW_FAKE_FAIL = 'hub'
& $exe -NoProfile -ExecutionPolicy Bypass -File $shTool -Step apply -Apply -KeepGoing -HubRef $shRef -ToolDir $shDir -OutDir $shOut -NoClipboard -Approve 'EGKRINO ALL UPDATES KAI HUB' | Out-Null
$shCode = $LASTEXITCODE
$shText = & $shLast
Check ($shCode -eq 12 -and (& $shLines).Count -eq 2 -and $shText.Contains('ΠΡΟΒΛΗΜΑ στο Hub') -and $shText.Contains('ΤΕΛΕΙΩΣΕ ΜΕ ΛΑΘΗ')) 'L328: -KeepGoing: a Hub that fails: exit 12, the report says so'
Remove-Item -LiteralPath $shLog -Force -ErrorAction SilentlyContinue
$env:GW_FAKE_FAIL = ''
& $exe -NoProfile -ExecutionPolicy Bypass -File $shTool -Step apply -Apply -KeepGoing -HubRef $shRef -ToolDir $shDir -OutDir $shOut -NoClipboard -Approve 'EGKRINO ALL UPDATES KAI HUB' | Out-Null
$shCode = $LASTEXITCODE
$shText = & $shLast
Check ($shCode -eq 0 -and (& $shLines).Count -eq 2 -and $shText.Contains('ΕΤΟΙΜΟ') -and -not $shText.Contains('ΤΕΛΕΙΩΣΕ ΜΕ ΛΑΘΗ')) 'L328: -KeepGoing with nothing failing: ready (exit 0)'
# L368 (owner, 23 Dec 2026: «ola me mia egrisi»): -BackupDatabases - after the sites and the Hub, whatever happened
# to them, gw-backup.ps1 -OnlyDatabases with its own phrase, all under ONE phrase that names the backup's drive.
$shFakeBackup = "param([switch]`$Apply, [string]`$Approve = '', [string]`$Target = '', [string]`$OnlyDatabases = '', [string]`$OutDir = '', [switch]`$NoClipboard)`r`n" +
    "Add-Content -LiteralPath `$env:GW_FAKE_LOG -Value ('backup|' + `$Approve + '|' + `$Target + '|' + `$OnlyDatabases + '|' + `$Apply.IsPresent + '|' + `$NoClipboard.IsPresent) -Encoding UTF8`r`n" +
    "New-Item -ItemType Directory -Force -Path `$OutDir | Out-Null`r`n" +
    "Set-Content -LiteralPath (Join-Path `$OutDir ('GW_BACKUP_' + [guid]::NewGuid().ToString('N').Substring(0, 6) + '.txt')) -Value 'fake backup report' -Encoding UTF8`r`n" +
    "if (`$env:GW_FAKE_FAIL -eq 'backup') { exit 3 }`r`nexit 0`r`n"
Write-Utf8 (Join-Path $shDir 'gw-backup-db.ps1') $shFakeBackup
$shDbs = 'gear-world-prices,mega-stores-gear-world-catalog'
Remove-Item -LiteralPath $shLog -Force -ErrorAction SilentlyContinue
$env:GW_FAKE_FAIL = ''
& $exe -NoProfile -ExecutionPolicy Bypass -File $shTool -Step apply -Apply -KeepGoing -HubRef $shRef -BackupDatabases $shDbs -ToolDir $shDir -OutDir $shOut -NoClipboard -Approve 'EGKRINO ALL UPDATES KAI HUB' | Out-Null
Check ($LASTEXITCODE -eq 1 -and (& $shLines).Count -eq 0) 'L368: with a backup, the phrase without it is not enough, nothing runs'
& $exe -NoProfile -ExecutionPolicy Bypass -File $shTool -Step apply -Apply -KeepGoing -HubRef $shRef -BackupDatabases 'gear-world-prices,Bad_Name' -ToolDir $shDir -OutDir $shOut -NoClipboard -Approve 'EGKRINO ALL UPDATES KAI HUB KAI BACKUP D' | Out-Null
Check ($LASTEXITCODE -eq 2 -and (& $shLines).Count -eq 0) 'L368: a wrong database name: nothing runs (exit 2)'
Remove-Item -LiteralPath $shLog -Force -ErrorAction SilentlyContinue
& $exe -NoProfile -ExecutionPolicy Bypass -File $shTool -Step apply -Apply -KeepGoing -HubRef $shRef -BackupDatabases $shDbs -ToolDir $shDir -OutDir $shOut -NoClipboard -Approve 'egkrino all updates kai hub kai backup d' | Out-Null
$shCode = $LASTEXITCODE
$shRuns = @(& $shLines)
$shText = & $shLast
Check ($shCode -eq 0 -and $shRuns.Count -eq 3) ('L368: one phrase runs the sites, the Hub and the backup, ran ' + $shRuns.Count)
Check ($shRuns.Count -eq 3 -and $shRuns[0].StartsWith('batch|apply|EGKRINO ALL UPDATES|') -and $shRuns[1].StartsWith('run|' + $shRef + '|gwh-hub-all|') -and $shRuns[2] -eq ('backup|EGKRINO BACKUP D|D:\GearWorldBackup|' + $shDbs + '|True|True')) 'L368: in that order; the backup with its own phrase, the drive and only those databases'
Check ($shText.Contains('fake backup report') -and $shText.Contains('και το backup των βάσεων έγινε')) 'L368: the report has the end of the backup and says it was done'
Remove-Item -LiteralPath $shLog -Force -ErrorAction SilentlyContinue
$env:GW_FAKE_FAIL = 'batch'
& $exe -NoProfile -ExecutionPolicy Bypass -File $shTool -Step apply -Apply -HubRef $shRef -BackupDatabases $shDbs -ToolDir $shDir -OutDir $shOut -NoClipboard -Approve 'ΕΓΚΡΙΝΩ ALL UPDATES ΚΑΙ HUB ΚΑΙ BACKUP D' | Out-Null
$shCode = $LASTEXITCODE
$shRuns = @(& $shLines)
Check ($shCode -eq 12 -and $shRuns.Count -eq 2 -and $shRuns[0].StartsWith('batch|') -and $shRuns[1].StartsWith('backup|')) 'L368: sites that stop (no -KeepGoing): no Hub, but the backup still runs (exit 12)'
Remove-Item -LiteralPath $shLog -Force -ErrorAction SilentlyContinue
$env:GW_FAKE_FAIL = 'backup'
& $exe -NoProfile -ExecutionPolicy Bypass -File $shTool -Step apply -Apply -KeepGoing -HubRef $shRef -BackupDatabases $shDbs -ToolDir $shDir -OutDir $shOut -NoClipboard -Approve 'EGKRINO ALL UPDATES KAI HUB KAI BACKUP D' | Out-Null
$shCode = $LASTEXITCODE
$shText = & $shLast
Check ($shCode -eq 12 -and (& $shLines).Count -eq 3 -and $shText.Contains('ΠΡΟΒΛΗΜΑ στο backup') -and $shText.Contains('το backup όχι')) 'L368: a backup that fails: exit 12, the sites and the Hub are up, the report says so'
Remove-Item -LiteralPath $shLog -Force -ErrorAction SilentlyContinue
Remove-Item -LiteralPath (Join-Path $shDir 'gw-backup-db.ps1') -Force -ErrorAction SilentlyContinue
$env:GW_FAKE_FAIL = ''
& $exe -NoProfile -ExecutionPolicy Bypass -File $shTool -Step apply -Apply -KeepGoing -HubRef $shRef -BackupDatabases $shDbs -ToolDir $shDir -OutDir $shOut -NoClipboard -Approve 'EGKRINO ALL UPDATES KAI HUB KAI BACKUP D' | Out-Null
Check ($LASTEXITCODE -eq 8 -and (& $shLines).Count -eq 0) 'L368: without gw-backup-db.ps1 in the version nothing runs (exit 8)'
$env:GW_FAKE_FAIL = ''
$env:GW_FAKE_LOG = ''
& $exe -NoProfile -ExecutionPolicy Bypass -File $shTool -Step check -HubRef $shRef -OutDir $shOut -NoClipboard | Out-Null
Check ($LASTEXITCODE -eq 0) 'L321: the real sites-update-all.ps1 and gw-run.ps1 are in this version'
& $exe -NoProfile -ExecutionPolicy Bypass -File $shTool -Step check -HubRef $shRef -BackupDatabases 'gear-world-prices,mega-stores-gear-world-catalog' -OutDir $shOut -NoClipboard | Out-Null
Check ($LASTEXITCODE -eq 0) 'L368: the real gw-backup-db.ps1 is in this version too (L380)'
Remove-Item -LiteralPath $shw -Recurse -Force -ErrorAction SilentlyContinue
# L319: gwh-hub-all.ps1 - the Hub's preview, live -AfterPreview and remove-preview with ONE approval (owner, 14 Dec 2026).
# A fake gwh-hub-v2.ps1 records what it is asked and writes a report; remove-preview runs even after a stop.
Write-Host 'gwh-hub-all.ps1'
$haTool = Join-Path (Join-Path $repo 'tools') 'gwh-hub-all.ps1'
$haw = Join-Path ([System.IO.Path]::GetTempPath()) ('gw-huball-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
$haDir = Join-Path $haw 'tools'
$haOut = Join-Path $haw 'out'
$haLog = Join-Path $haw 'log.txt'
$haFake = "param([string]`$Step = 'check', [switch]`$Apply, [string]`$Approve = '', [string]`$OutDir = '', [switch]`$NoClipboard, [switch]`$AfterPreview)`r`n" +
    "`$PhrasePreview = 'ΕΓΚΡΙΝΩ HUB TEST PREVIEW'`r`n`$PhraseLive = 'ΕΓΚΡΙΝΩ HUB TEST LIVE'`r`n`$PhraseRemovePreview = 'ΕΓΚΡΙΝΩ HUB REMOVE PREVIEW'`r`n" +
    "Add-Content -LiteralPath `$env:GW_FAKE_LOG -Value (`$Step + '|' + `$Approve + '|' + `$Apply.IsPresent + '|' + `$AfterPreview.IsPresent + '|' + `$NoClipboard.IsPresent) -Encoding UTF8`r`n" +
    "New-Item -ItemType Directory -Force -Path `$OutDir | Out-Null`r`n" +
    "Set-Content -LiteralPath (Join-Path `$OutDir ('GWH_HUB_V2_' + `$Step.ToUpper() + '_' + [guid]::NewGuid().ToString('N').Substring(0, 6) + '.txt')) -Value ('fake report ' + `$Step) -Encoding UTF8`r`n" +
    "if (`$env:GW_FAKE_FAIL -eq `$Step) { exit 20 }`r`nif (`$env:GW_FAKE_WARN -eq `$Step) { exit 26 }`r`nexit 0`r`n"
Write-Utf8 (Join-Path $haDir 'gwh-hub-v2.ps1') $haFake
$env:GW_FAKE_WARN = ''
$env:GW_FAKE_LOG = $haLog
$env:GW_FAKE_FAIL = ''
$haLines = { if (Test-Path -LiteralPath $haLog) { @([System.IO.File]::ReadAllLines($haLog) | Where-Object { $_ }) } else { @() } }
& $exe -NoProfile -ExecutionPolicy Bypass -File $haTool -Step check -ToolDir $haDir -OutDir $haOut -NoClipboard | Out-Null
Check ($LASTEXITCODE -eq 0 -and (& $haLines).Count -eq 0) 'L319: check shows the plan and runs nothing'
& $exe -NoProfile -ExecutionPolicy Bypass -File $haTool -Step apply -ToolDir $haDir -OutDir $haOut -NoClipboard -Approve 'EGKRINO HUB ALL' | Out-Null
Check ($LASTEXITCODE -eq 0 -and (& $haLines).Count -eq 0) 'L319: apply without -Apply changes nothing'
& $exe -NoProfile -ExecutionPolicy Bypass -File $haTool -Step apply -Apply -ToolDir $haDir -OutDir $haOut -NoClipboard -Approve 'EGKRINO HUB TEST LIVE' | Out-Null
Check ($LASTEXITCODE -eq 1 -and (& $haLines).Count -eq 0) 'L319: a wrong phrase stops before any step'
& $exe -NoProfile -ExecutionPolicy Bypass -File $haTool -Step apply -Apply -ToolDir $haDir -OutDir $haOut -NoClipboard -Approve 'egkrino  hub all' | Out-Null
$haRuns = & $haLines
Check ($LASTEXITCODE -eq 0 -and $haRuns.Count -eq 3) ('L319: one phrase runs the 3 steps, ran ' + $haRuns.Count)
Check ($haRuns.Count -eq 3 -and $haRuns[0] -eq 'preview|EGKRINO HUB TEST PREVIEW|True|False|True' -and $haRuns[1] -eq 'live|EGKRINO HUB TEST LIVE|True|True|True' -and $haRuns[2] -eq 'remove-preview|EGKRINO HUB REMOVE PREVIEW|True|False|True') 'L319: preview, live -AfterPreview, remove-preview, each with the phrase gwh-hub-v2.ps1 asks'
$haRep = @(Get-ChildItem -LiteralPath $haOut -Filter 'GWH_HUB_ALL_APPLY_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)
$haText = ''
if ($haRep.Count -eq 1) { $haText = [System.IO.File]::ReadAllText($haRep[0].FullName) }
Check ($haText.Contains('fake report preview') -and $haText.Contains('fake report live') -and $haText.Contains('fake report remove-preview') -and $haText.Contains('ΕΤΟΙΜΟ')) 'L319: one report with the end of the three reports'
Remove-Item -LiteralPath $haLog -Force -ErrorAction SilentlyContinue
$env:GW_FAKE_FAIL = 'preview'
& $exe -NoProfile -ExecutionPolicy Bypass -File $haTool -Step apply -Apply -ToolDir $haDir -OutDir $haOut -NoClipboard -Approve 'EGKRINO HUB ALL' | Out-Null
$haRuns = & $haLines
Check ($LASTEXITCODE -eq 12 -and $haRuns.Count -eq 2 -and $haRuns[0].StartsWith('preview|') -and $haRuns[1].StartsWith('remove-preview|')) 'L319: a preview that stops: no live, the test Worker is still deleted (exit 12)'
Remove-Item -LiteralPath $haLog -Force -ErrorAction SilentlyContinue
$env:GW_FAKE_FAIL = 'live'
& $exe -NoProfile -ExecutionPolicy Bypass -File $haTool -Step apply -Apply -ToolDir $haDir -OutDir $haOut -NoClipboard -Approve 'EGKRINO HUB ALL' | Out-Null
$haRuns = & $haLines
$haRep = @(Get-ChildItem -LiteralPath $haOut -Filter 'GWH_HUB_ALL_APPLY_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)
$haText = ''
if ($haRep.Count -eq 1) { $haText = [System.IO.File]::ReadAllText($haRep[0].FullName) }
Check ($LASTEXITCODE -eq 12 -and $haRuns.Count -eq 3 -and $haRuns[2].StartsWith('remove-preview|') -and $haText.Contains('ΣΤΑΜΑΤΗΣΕ στο live (κωδικός 20)')) 'L319: a live that stops (e.g. PRICE): the report says so, the test Worker is deleted'
$env:GW_FAKE_FAIL = ''
# L360: a live that went up with a ΠΡΟΒΛΗΜΑ line in its checks (exit 26): the test Worker is deleted and the end says
# «ΕΤΟΙΜΟ ΜΕ ΠΡΟΒΛΗΜΑ» with exit 26, never a plain «Αποτέλεσμα: ΕΤΟΙΜΟ».
Remove-Item -LiteralPath $haLog -Force -ErrorAction SilentlyContinue
$env:GW_FAKE_WARN = 'live'
& $exe -NoProfile -ExecutionPolicy Bypass -File $haTool -Step apply -Apply -ToolDir $haDir -OutDir $haOut -NoClipboard -Approve 'EGKRINO HUB ALL' | Out-Null
$haCode = $LASTEXITCODE
$haRuns = & $haLines
$haRep = @(Get-ChildItem -LiteralPath $haOut -Filter 'GWH_HUB_ALL_APPLY_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)
$haText = ''
if ($haRep.Count -eq 1) { $haText = [System.IO.File]::ReadAllText($haRep[0].FullName) }
Check ($haCode -eq 26 -and $haRuns.Count -eq 3 -and $haRuns[2].StartsWith('remove-preview|') -and $haText.Contains('live: ΕΤΟΙΜΟ ΜΕ ΠΡΟΒΛΗΜΑ (κωδικός 26)') -and $haText.Contains('Αποτέλεσμα: ΕΤΟΙΜΟ ΜΕ ΠΡΟΒΛΗΜΑ') -and -not $haText.Contains('Αποτέλεσμα: ΕΤΟΙΜΟ - ')) ('L360: a live with a ΠΡΟΒΛΗΜΑ check ends ΕΤΟΙΜΟ ΜΕ ΠΡΟΒΛΗΜΑ (exit 26), the test Worker is deleted; exit ' + $haCode)
$env:GW_FAKE_WARN = ''
# L360: the real gwh-hub-v2.ps1 counts the ΠΡΟΒΛΗΜΑ lines of its live checks (exit 26) and asks a new page again after a 404.
$hv2Text = [System.IO.File]::ReadAllText((Join-Path (Join-Path $repo 'tools') 'gwh-hub-v2.ps1'))
Check ($hv2Text.Contains('Finish 26') -and $hv2Text.Contains('ΕΤΟΙΜΟ ΜΕ ΠΡΟΒΛΗΜΑ') -and $hv2Text.Contains("`$liveProblems = @(`$L | Select-Object -Skip `$liveFrom") -and $hv2Text.Contains("Get-WebNew (`$GrUrl + '/blog/?gwcheck=' + `$stamp) 'GR' '' `$isLive")) 'L360: the live step counts its ΠΡΟΒΛΗΜΑ lines (exit 26) and asks the new blog again after a 404'
$env:GW_FAKE_LOG = ''
& $exe -NoProfile -ExecutionPolicy Bypass -File $haTool -Step check -OutDir $haOut -NoClipboard | Out-Null
Check ($LASTEXITCODE -eq 0) 'L319: the real gwh-hub-v2.ps1 is there and its 3 phrases are found'
Remove-Item -LiteralPath $haw -Recurse -Force -ErrorAction SilentlyContinue

# L131: sites-update-all.ps1 - the 13 sites and the Group with ONE approval (owner, 14 Nov 2026). Fake site tools record
# what they are asked; the real tools must ask exactly the phrases the batch passes them.
Write-Host 'sites-update-all.ps1'
$batch = Join-Path (Join-Path $repo 'tools') 'sites-update-all.ps1'
$bw = Join-Path ([System.IO.Path]::GetTempPath()) ('gw-batch-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
$fakeDir = Join-Path $bw 'tools'
$bOut = Join-Path $bw 'out'
$bLog = Join-Path $bw 'log.txt'
$bTools = @('cgw-engine', 'ggw-engine', 'hgw-engine', 'kgw-engine', 'agw-cloudflare', 'bgw-cloudflare', 'mgw-engine', 'wgw-engine', 'tgw-cloudflare', 'vgw-cloudflare', 'sgw-cloudflare', 'pgw-cloudflare', 'zgw-cloudflare', 'group-site')
foreach ($t in $bTools) {
    $fake = "param([string]`$Step = 'check', [switch]`$Apply, [string]`$Approve = '', [string]`$OutDir = '', [switch]`$NoClipboard)`r`n" +
        "Add-Content -LiteralPath `$env:GW_FAKE_LOG -Value ('$t|' + `$Step + '|' + `$Approve + '|' + `$Apply.IsPresent + '|' + `$NoClipboard.IsPresent + '|' + (`$OutDir -ne '')) -Encoding UTF8`r`n" +
        "if (`$env:GW_FAKE_FAIL -eq ('$t ' + `$Step)) { exit 3 }`r`nexit 0`r`n"
    Write-Utf8 (Join-Path $fakeDir ($t + '.ps1')) $fake
}
$env:GW_FAKE_LOG = $bLog
$env:GW_FAKE_FAIL = ''
$bLines = { if (Test-Path -LiteralPath $bLog) { @([System.IO.File]::ReadAllLines($bLog) | Where-Object { $_ }) } else { @() } }
& $exe -NoProfile -ExecutionPolicy Bypass -File $batch -Step check -ToolDir $fakeDir -OutDir $bOut -NoClipboard | Out-Null
Check ($LASTEXITCODE -eq 0 -and (& $bLines).Count -eq 0) 'L131: check shows the plan and runs no site tool'
& $exe -NoProfile -ExecutionPolicy Bypass -File $batch -Step apply -ToolDir $fakeDir -OutDir $bOut -NoClipboard -Approve 'EGKRINO ALL UPDATES' | Out-Null
Check ($LASTEXITCODE -eq 0 -and (& $bLines).Count -eq 0) 'L131: apply without -Apply changes nothing'
& $exe -NoProfile -ExecutionPolicy Bypass -File $batch -Step apply -Apply -ToolDir $fakeDir -OutDir $bOut -NoClipboard -Approve 'EGKRINO CGW UPDATE' | Out-Null
Check ($LASTEXITCODE -eq 1 -and (& $bLines).Count -eq 0) 'L131: a wrong phrase stops before any site'
& $exe -NoProfile -ExecutionPolicy Bypass -File $batch -Step apply -Apply -ToolDir $fakeDir -OutDir $bOut -NoClipboard -Approve 'egkrino all   updates' | Out-Null
$runs = & $bLines
Check ($LASTEXITCODE -eq 0 -and $runs.Count -eq 20) ('L131: one phrase (case and spaces free) runs all 20 steps, ran ' + $runs.Count)
Check ($runs.Count -eq 20 -and $runs[0] -eq 'cgw-engine|update|EGKRINO CGW UPDATE|True|True|True' -and $runs[1] -eq 'cgw-engine|remove-preview|EGKRINO CGW REMOVE PREVIEW|True|True|True') 'L131: each site tool gets its own step, -Apply, its own phrase, -NoClipboard and -OutDir'
Check ($runs.Count -eq 20 -and $runs[19] -eq 'group-site|update|EGKRINO GROUP UPDATE|True|True|True') 'L131: the Group page goes last'
Check (@($runs | Where-Object { $_ -match '\|(update|remove-preview)\|' }).Count -eq 20) 'L131: only update and remove-preview steps'
$order = ($runs | ForEach-Object { ($_ -split '\|')[0] + ' ' + ($_ -split '\|')[1] }) -join ','
Check ($order -eq 'cgw-engine update,cgw-engine remove-preview,ggw-engine update,ggw-engine remove-preview,hgw-engine update,hgw-engine remove-preview,kgw-engine update,kgw-engine remove-preview,agw-cloudflare update,bgw-cloudflare update,mgw-engine update,mgw-engine remove-preview,wgw-engine update,wgw-engine remove-preview,tgw-cloudflare update,vgw-cloudflare update,sgw-cloudflare update,pgw-cloudflare update,zgw-cloudflare update,group-site update') 'L131: the order of the paste of 13/11, every engine site with its remove-preview'
# L156: one site whose live version is not inside the new one stops ALL of them, before the phrase: no site tool runs.
Remove-Item -LiteralPath $bLog -Force -ErrorAction SilentlyContinue
$env:GW_GUARD_TEST_LIVE = ('*=none;gearworldgroup.com=' + ('cd' * 20))
$env:GW_GUARD_TEST_COMPARE = 'diverged'
& $exe -NoProfile -ExecutionPolicy Bypass -File $batch -Step apply -Apply -ToolDir $fakeDir -OutDir $bOut -NoClipboard -Approve 'EGKRINO ALL UPDATES' | Out-Null
Check ($LASTEXITCODE -eq 13 -and (& $bLines).Count -eq 0) 'L156: ALL UPDATES from a version without the live Group: refused (13), no site touched'
$gRep = @(Get-ChildItem -LiteralPath $bOut -Filter 'SITES_UPDATE_ALL_APPLY_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)
$gText = ''
if ($gRep.Count -eq 1) { $gText = [System.IO.File]::ReadAllText($gRep[0].FullName) }
Check ($gText.Contains('gearworldgroup.com: ΣΤΟΠ') -and $gText.Contains('ΔΕΝ έχει μέσα') -and $gText.Contains('που έδωσε την εντολή') -and -not $gText.Contains('1 · Gear World Manager')) 'L156: the report names the site and says who to send it to (the chat that gave the command, never a fixed chat)'
& $exe -NoProfile -ExecutionPolicy Bypass -File $batch -Step check -ToolDir $fakeDir -OutDir $bOut -NoClipboard | Out-Null
Check ($LASTEXITCODE -eq 13 -and (& $bLines).Count -eq 0) 'L156: the read-only check shows the same stop'
$env:GW_GUARD_TEST_LIVE = 'cargearworld.com=error;*=none'
$env:GW_GUARD_TEST_COMPARE = 'ahead'
& $exe -NoProfile -ExecutionPolicy Bypass -File $batch -Step apply -Apply -ToolDir $fakeDir -OutDir $bOut -NoClipboard -Approve 'EGKRINO ALL UPDATES' | Out-Null
Check ($LASTEXITCODE -eq 13 -and (& $bLines).Count -eq 0) 'L156: one site that does not answer: refused (13), no site touched'
$env:GW_GUARD_TEST_COMMIT = 'not-a-commit'
& $exe -NoProfile -ExecutionPolicy Bypass -File $batch -Step apply -Apply -ToolDir $fakeDir -OutDir $bOut -NoClipboard -Approve 'EGKRINO ALL UPDATES' | Out-Null
Check ($LASTEXITCODE -eq 13 -and (& $bLines).Count -eq 0) 'L156: a version without a known commit (not run through gw-run.ps1 -Ref): refused (13)'
$env:GW_GUARD_TEST_COMMIT = ('ab' * 20)
$env:GW_GUARD_TEST_LIVE = '*=none'
$env:GW_GUARD_TEST_COMPARE = 'ahead'
Remove-Item -LiteralPath $bLog -Force -ErrorAction SilentlyContinue
$env:GW_FAKE_FAIL = 'agw-cloudflare update'
& $exe -NoProfile -ExecutionPolicy Bypass -File $batch -Step apply -Apply -ToolDir $fakeDir -OutDir $bOut -NoClipboard -Approve 'EGKRINO ALL UPDATES' | Out-Null
$runs = & $bLines
Check ($LASTEXITCODE -eq 12 -and $runs.Count -eq 9 -and $runs[8].StartsWith('agw-cloudflare|update')) 'L131: a failing step stops the rest (exit 12)'
$bRep = @(Get-ChildItem -LiteralPath $bOut -Filter 'SITES_UPDATE_ALL_APPLY_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)
$bText = ''
if ($bRep.Count -eq 1) { $bText = [System.IO.File]::ReadAllText($bRep[0].FullName) }
Check ($bText.Contains('ΠΡΟΒΛΗΜΑ στο AGW update') -and $bText.Contains('CGW update, CGW remove-preview, GGW update') -and $bText.Contains('KGW remove-preview')) 'L131: the report says where it stopped and which 8 steps already ran'
# L328 (owner, 16 Dec 2026: "if something goes wrong, go on to the next step"): -KeepGoing writes the failure down and
# runs every other step; exit 12 at the end, the report lists what was done and what was not.
Remove-Item -LiteralPath $bLog -Force -ErrorAction SilentlyContinue
& $exe -NoProfile -ExecutionPolicy Bypass -File $batch -Step apply -Apply -KeepGoing -ToolDir $fakeDir -OutDir $bOut -NoClipboard -Approve 'EGKRINO ALL UPDATES' | Out-Null
$kgCode = $LASTEXITCODE
$runs = & $bLines
Check ($kgCode -eq 12 -and $runs.Count -eq 20 -and $runs[19].StartsWith('group-site|update')) ('L328: -KeepGoing: a failing step does not stop the others, all 20 ran, exit 12; ran ' + $runs.Count + ' exit ' + $kgCode)
$bRep = @(Get-ChildItem -LiteralPath $bOut -Filter 'SITES_UPDATE_ALL_APPLY_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)
$bText = ''
if ($bRep.Count -eq 1) { $bText = [System.IO.File]::ReadAllText($bRep[0].FullName) }
Check ($bText.Contains('Το γράφω και συνεχίζω') -and $bText.Contains('ΔΕΝ έγιναν (1): AGW update (κωδικός 3)') -and $bText.Contains('Έγιναν 19 από τα 20') -and $bText.Contains('ΤΕΛΕΙΩΣΕ ΜΕ ΛΑΘΗ')) 'L328: -KeepGoing: the report lists the 19 done and the 1 that failed'
$env:GW_FAKE_FAIL = 'cgw-engine update'
Remove-Item -LiteralPath $bLog -Force -ErrorAction SilentlyContinue
& $exe -NoProfile -ExecutionPolicy Bypass -File $batch -Step apply -Apply -KeepGoing -ToolDir $fakeDir -OutDir $bOut -NoClipboard -Approve 'EGKRINO ALL UPDATES' | Out-Null
$runs = & $bLines
Check ($LASTEXITCODE -eq 12 -and $runs.Count -eq 20 -and $runs[1].StartsWith('cgw-engine|remove-preview')) 'L328: -KeepGoing: after a failed update its remove-preview still runs (no test Worker left)'
# A version check that does not pass: with -KeepGoing the batch goes on (each real site tool checks itself and refuses
# only its own site, exit 13); without it nothing runs, as L156. The read-only check still says ΣΤΟΠ (13).
$env:GW_FAKE_FAIL = ''
$env:GW_GUARD_TEST_LIVE = ('*=none;gearworldgroup.com=' + ('cd' * 20))
$env:GW_GUARD_TEST_COMPARE = 'diverged'
Remove-Item -LiteralPath $bLog -Force -ErrorAction SilentlyContinue
& $exe -NoProfile -ExecutionPolicy Bypass -File $batch -Step apply -Apply -KeepGoing -ToolDir $fakeDir -OutDir $bOut -NoClipboard -Approve 'EGKRINO ALL UPDATES' | Out-Null
$kgCode = $LASTEXITCODE
$bRep = @(Get-ChildItem -LiteralPath $bOut -Filter 'SITES_UPDATE_ALL_APPLY_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)
$bText = ''
if ($bRep.Count -eq 1) { $bText = [System.IO.File]::ReadAllText($bRep[0].FullName) }
Check ($kgCode -eq 0 -and (& $bLines).Count -eq 20 -and $bText.Contains('gearworldgroup.com: ΣΤΟΠ') -and $bText.Contains('Συνεχίζω (-KeepGoing)')) 'L328: -KeepGoing: a failed version check is shown and the steps go on (each site tool checks itself)'
Remove-Item -LiteralPath $bLog -Force -ErrorAction SilentlyContinue
& $exe -NoProfile -ExecutionPolicy Bypass -File $batch -Step check -KeepGoing -ToolDir $fakeDir -OutDir $bOut -NoClipboard | Out-Null
Check ($LASTEXITCODE -eq 13 -and (& $bLines).Count -eq 0) 'L328: the read-only check with -KeepGoing still stops at the version check (13)'
$env:GW_GUARD_TEST_LIVE = '*=none'
$env:GW_GUARD_TEST_COMPARE = 'ahead'
$env:GW_FAKE_FAIL = ''
$env:GW_FAKE_LOG = ''
Remove-Item -LiteralPath (Join-Path $fakeDir 'zgw-cloudflare.ps1') -Force
& $exe -NoProfile -ExecutionPolicy Bypass -File $batch -Step apply -Apply -ToolDir $fakeDir -OutDir $bOut -NoClipboard -Approve 'EGKRINO ALL UPDATES' | Out-Null
Check ($LASTEXITCODE -eq 8) 'L131: a missing site tool stops everything before the phrase (exit 8)'
& $exe -NoProfile -ExecutionPolicy Bypass -File $batch -Step check -OutDir $bOut -NoClipboard | Out-Null
Check ($LASTEXITCODE -eq 0) 'L131: every real site tool is in this version'
$phraseMiss = @()
foreach ($t in $bTools) {
    $text = [System.IO.File]::ReadAllText((Join-Path (Join-Path $repo 'tools') ($t + '.ps1')))
    $code = ($t -split '-')[0].ToUpper()
    if ($t -eq 'group-site') { $code = 'GROUP' }
    if (-not $text.Contains("'ΕΓΚΡΙΝΩ $code UPDATE'")) { $phraseMiss += "$t update" }
    if ($t -like '*-engine' -and -not $text.Contains("'ΕΓΚΡΙΝΩ $code REMOVE PREVIEW'")) { $phraseMiss += "$t remove-preview" }
}
Check ($phraseMiss.Count -eq 0) ('L131: the real tools ask exactly the phrases the batch passes them ' + ($phraseMiss -join ', '))
# L156: every one of the 14 tools checks the live version before its live update, and every deploy writes its version.
$guardMiss = @()
foreach ($t in $bTools) {
    $text = [System.IO.File]::ReadAllText((Join-Path (Join-Path $repo 'tools') ($t + '.ps1')))
    if (-not $text.Contains("'live-guard.ps1')")) { $guardMiss += "$t loads the guard" }
    if (-not $text.Contains('Assert-GwLiveGuard @($Domain) $repo')) { $guardMiss += "$t checks before update" }
    foreach ($line in ($text -split "`n")) {
        if ($line -match 'Invoke-Wrangler' -and $line -match "'deploy[ ']" -and -not $line.Contains('$GwVersionVar')) { $guardMiss += "$t deploy without its version" }
    }
}
Check ($guardMiss.Count -eq 0) ('L156: all 14 site tools check the live version and write their own ' + ($guardMiss -join ', '))
Remove-Item -LiteralPath $bw -Recurse -Force -ErrorAction SilentlyContinue
# 21. pc-disk-cleanup.ps1 (8 Nov 2026: "ENOSPC: no space left on device" in an import): read-only by default, one phrase,
#     keeps the version running now and the newest other copy, the feeds in use, backups and the .txt reports.
Write-Host 'pc-disk-cleanup.ps1'
$dc = Join-Path $work 'disk-cleanup'
$dcHome = Join-Path $dc 'home'
$dcTemp = Join-Path $dc 'temp'
$dcArch = Join-Path $dcHome 'Downloads\GW_AWIN_BULK_ARCHIVE'
$dcOut = Join-Path $dcHome 'gear-world-reports'
$dcNpm = Join-Path $dc 'npm-cache'
$dcLogs = Join-Path $dc 'wrangler-logs'
$dcSite = Join-Path $dcHome 'sporty-gear-world'
$dcKeepVer = 'gear-world-code-' + ('1' * 40)
$dcKeepCache = 'gear-world-code-' + ('1' * 12)
$dcOld = (Get-Date).AddHours(-5)
function Dc-Old([string]$p, [int]$hours) { (Get-Item -LiteralPath $p -Force).LastWriteTime = (Get-Date).AddHours(-1 * $hours) }
foreach ($n in @('aaaaaaaaaaaa', 'bbbbbbbbbbbb', 'cccccccccccc', '111111111111')) { Write-Utf8 (Join-Path $dcTemp ('gear-world-code-' + $n + '\gear-world-code-x\tools\a.ps1')) 'x' }
Write-Utf8 (Join-Path $dcTemp 'gear-world-code-xyz\a.txt') 'not a code copy'
Write-Utf8 (Join-Path $dcTemp 'other-folder\a.txt') 'not ours'
Dc-Old (Join-Path $dcTemp 'gear-world-code-111111111111') 9
Dc-Old (Join-Path $dcTemp 'gear-world-code-aaaaaaaaaaaa') 8
Dc-Old (Join-Path $dcTemp 'gear-world-code-bbbbbbbbbbbb') 6
Dc-Old (Join-Path $dcTemp 'gear-world-code-cccccccccccc') 3
foreach ($n in @('a', 'b', 'c')) { Write-Utf8 (Join-Path $dcSite ('deploy\gear-world-code-' + ($n * 40) + '\node_modules\pkg\index.js')) ('x' * 5000) }
Write-Utf8 (Join-Path $dcSite ('deploy\' + $dcKeepVer + '\node_modules\pkg\index.js')) 'running now'
Dc-Old (Join-Path $dcSite ('deploy\' + $dcKeepVer)) 9
Dc-Old (Join-Path $dcSite ('deploy\gear-world-code-' + ('a' * 40))) 8
Dc-Old (Join-Path $dcSite ('deploy\gear-world-code-' + ('b' * 40))) 6
Dc-Old (Join-Path $dcSite ('deploy\gear-world-code-' + ('c' * 40))) 3
Write-Utf8 (Join-Path $dcSite 'backups\sgw-d1-restore-point.txt') 'bookmark'
Write-Utf8 (Join-Path $dcHome 'Documents\projects\deploy\gear-world-code-x\mine.txt') 'one level too deep: not ours'
foreach ($n in @('20261108_100000', '20261108_120000', '20261108_220000')) { Write-Utf8 (Join-Path $dcArch ('_old\' + $n + '\AWIN_1.csv.gz')) 'old feed' }
Write-Utf8 (Join-Path $dcArch 'AWIN_1.csv.gz') 'feed in use'
Write-Utf8 (Join-Path $dcArch 'AWIN_2.csv.gz.part') 'half'
Write-Utf8 (Join-Path $dcOut 'IMPORT_PLAN_luxe_20261108\report.txt') 'plan report'
Write-Utf8 (Join-Path $dcOut 'IMPORT_PLAN_luxe_20261108\sql\001.sql') 'INSERT 1'
Write-Utf8 (Join-Path $dcOut 'SGW_IMPORT_PLAN_20261108\report.txt') 'plan report'
Write-Utf8 (Join-Path $dcOut 'SGW_IMPORT_PLAN_20261108\002.sql') 'INSERT 2'
Write-Utf8 (Join-Path $dcOut 'TGW_IMPORT_PLAN_now\sql\003.sql') 'INSERT 3 (new plan)'
Write-Utf8 (Join-Path $dcOut 'GW_BACKUP_HGW\db.sql') 'a backup'
Dc-Old (Join-Path $dcOut 'IMPORT_PLAN_luxe_20261108') 5
Dc-Old (Join-Path $dcOut 'SGW_IMPORT_PLAN_20261108') 5
Dc-Old (Join-Path $dcOut 'GW_BACKUP_HGW') 50
Write-Utf8 (Join-Path $dcLogs 'wrangler-old.log') 'old log'
Write-Utf8 (Join-Path $dcLogs 'wrangler-new.log') 'new log'
Dc-Old (Join-Path $dcLogs 'wrangler-old.log') 5
Write-Utf8 (Join-Path $dcNpm '_cacache\index-v5\a') 'cache'
Write-Utf8 (Join-Path $dcNpm '_npx\b\package.json') '{}'
Write-Utf8 (Join-Path $dcNpm 'other\keep.txt') 'not ours'
$dcArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $repo 'tools\pc-disk-cleanup.ps1'), '-PcHome', $dcHome, '-TempRoot', $dcTemp, '-Archive', $dcArch, '-OutDir', $dcOut, '-NpmCache', $dcNpm, '-WranglerLogs', $dcLogs, '-KeepVersion', $dcKeepVer, '-KeepCache', $dcKeepCache, '-NoClipboard')
function Dc-Report {
    $f = @(Get-ChildItem -LiteralPath $dcOut -Filter 'DISK_CLEANUP_*.txt' | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
    if ($f.Count -eq 0) { return '' }
    $t = [System.IO.File]::ReadAllText($f[0].FullName)
    Remove-Item -LiteralPath $f[0].FullName -Force
    return $t
}
$dcBefore = Get-TreeHash $dc
& $exe @dcArgs | Out-Null
Check ($LASTEXITCODE -eq 0) 'disk cleanup read-only: exit 0'
$r = Dc-Report
Check ($r.Contains('Μπορούν να σβηστούν: 12 ') -and $r.Contains('ΕΓΚΡΙΝΩ DISK CLEANUP') -and $r.Contains('Μόνο ανάγνωση')) 'disk cleanup read-only: 12 items listed with the phrase'
Check ($r.Contains('παλιές εκδόσεις στα deploy των sites: 2') -and $r.Contains('αντίγραφα κώδικα στο TEMP: 2') -and $r.Contains('παλιά feeds (_old): 2') -and $r.Contains('αρχεία SQL παλιών σχεδίων εισαγωγής: 2')) 'disk cleanup read-only: counts per kind'
Check ((Get-TreeHash $dc) -eq $dcBefore) 'disk cleanup read-only: nothing deleted'
& $exe @dcArgs -Apply -Approve 'ΕΓΚΡΙΝΩ DISK CLEAN' | Out-Null
Check ($LASTEXITCODE -eq 1) 'disk cleanup with a wrong phrase: exit 1'
[void](Dc-Report)
Check ((Get-TreeHash $dc) -eq $dcBefore) 'disk cleanup with a wrong phrase: nothing deleted'
& $exe @dcArgs -Apply -Approve 'egkrino disk cleanup' | Out-Null
Check ($LASTEXITCODE -eq 0) 'disk cleanup with the phrase: exit 0'
$r = Dc-Report
Check ($r.Contains('ΕΤΟΙΜΟ: σβήστηκαν 12 από 12')) 'disk cleanup with the phrase: 12 of 12 deleted'
Check (-not (Test-Path -LiteralPath (Join-Path $dcTemp 'gear-world-code-aaaaaaaaaaaa')) -and -not (Test-Path -LiteralPath (Join-Path $dcTemp 'gear-world-code-bbbbbbbbbbbb'))) 'disk cleanup: old code copies in TEMP deleted'
Check ((Test-Path -LiteralPath (Join-Path $dcTemp 'gear-world-code-111111111111')) -and (Test-Path -LiteralPath (Join-Path $dcTemp 'gear-world-code-cccccccccccc')) -and (Test-Path -LiteralPath (Join-Path $dcTemp 'gear-world-code-xyz\a.txt')) -and (Test-Path -LiteralPath (Join-Path $dcTemp 'other-folder\a.txt'))) 'disk cleanup: the running copy, the newest other one and other folders stay'
Check (-not (Test-Path -LiteralPath (Join-Path $dcSite ('deploy\gear-world-code-' + ('a' * 40)))) -and -not (Test-Path -LiteralPath (Join-Path $dcSite ('deploy\gear-world-code-' + ('b' * 40))))) 'disk cleanup: old deploy copies with node_modules deleted'
Check ((Test-Path -LiteralPath (Join-Path $dcSite ('deploy\' + $dcKeepVer + '\node_modules\pkg\index.js'))) -and (Test-Path -LiteralPath (Join-Path $dcSite ('deploy\gear-world-code-' + ('c' * 40)))) -and (Test-Path -LiteralPath (Join-Path $dcSite 'backups\sgw-d1-restore-point.txt')) -and (Test-Path -LiteralPath (Join-Path $dcHome 'Documents\projects\deploy\gear-world-code-x\mine.txt'))) 'disk cleanup: the running version, the newest other one, backups and other folders stay'
Check (-not (Test-Path -LiteralPath (Join-Path $dcArch '_old\20261108_100000')) -and -not (Test-Path -LiteralPath (Join-Path $dcArch '_old\20261108_120000')) -and (Test-Path -LiteralPath (Join-Path $dcArch '_old\20261108_220000\AWIN_1.csv.gz')) -and (Test-Path -LiteralPath (Join-Path $dcArch 'AWIN_1.csv.gz')) -and -not (Test-Path -LiteralPath (Join-Path $dcArch 'AWIN_2.csv.gz.part'))) 'disk cleanup: old feed copies and half downloads go, the newest _old and the feeds in use stay'
Check (-not (Test-Path -LiteralPath (Join-Path $dcOut 'IMPORT_PLAN_luxe_20261108\sql')) -and -not (Test-Path -LiteralPath (Join-Path $dcOut 'SGW_IMPORT_PLAN_20261108\002.sql')) -and (Test-Path -LiteralPath (Join-Path $dcOut 'IMPORT_PLAN_luxe_20261108\report.txt')) -and (Test-Path -LiteralPath (Join-Path $dcOut 'SGW_IMPORT_PLAN_20261108\report.txt'))) 'disk cleanup: SQL of old plans deleted, their .txt reports stay'
Check ((Test-Path -LiteralPath (Join-Path $dcOut 'TGW_IMPORT_PLAN_now\sql\003.sql')) -and (Test-Path -LiteralPath (Join-Path $dcOut 'GW_BACKUP_HGW\db.sql'))) 'disk cleanup: a new plan and backups stay'
Check (-not (Test-Path -LiteralPath (Join-Path $dcLogs 'wrangler-old.log')) -and (Test-Path -LiteralPath (Join-Path $dcLogs 'wrangler-new.log')) -and -not (Test-Path -LiteralPath (Join-Path $dcNpm '_cacache')) -and -not (Test-Path -LiteralPath (Join-Path $dcNpm '_npx')) -and (Test-Path -LiteralPath (Join-Path $dcNpm 'other\keep.txt'))) 'disk cleanup: old wrangler logs and the npm cache go, other files stay'
& $exe @dcArgs | Out-Null
Check ($LASTEXITCODE -eq 0 -and (Dc-Report).Contains('Δεν υπάρχει τίποτα για σβήσιμο')) 'disk cleanup again: nothing left to delete'

# 21a. reports-archive.ps1 (30 Nov 2026: 8,176 entries in gear-world-reports, more than the 8,000 a folder listing through
#      the Claude app shows, lessons L257): read-only by default, one phrase, MOVES (never deletes) reports older than
#      -Days into _archive\<time>, keeps the newest of each kind, backups and _ names, and -Restore moves them back.
Write-Host 'reports-archive.ps1'
$ra = Join-Path $work 'reports-archive'
$raOut = Join-Path $ra 'gear-world-reports'
function Ra-Old([string]$p, [int]$days) { (Get-Item -LiteralPath $p -Force).LastWriteTime = (Get-Date).AddDays(-1 * $days) }
Write-Utf8 (Join-Path $raOut 'DISK_CLEANUP_20261101_100000.txt') 'old disk report'
Write-Utf8 (Join-Path $raOut 'DISK_CLEANUP_20261129_100000.txt') 'new disk report'
Write-Utf8 (Join-Path $raOut 'D1_NATIVE_INDEX_VERIFY_20261031_100000.txt') 'the only one of its kind'
Write-Utf8 (Join-Path $raOut 'IMPORT_PLAN_luxe_20261101\report.txt') 'old plan'
Write-Utf8 (Join-Path $raOut 'IMPORT_PLAN_luxe_20261105\report.txt') 'newest old plan'
Write-Utf8 (Join-Path $raOut 'GW_BACKUP_HGW\db.sql') 'a backup'
Write-Utf8 (Join-Path $raOut 'hgw-restore-point-20261101.txt') 'a restore point note'
Write-Utf8 (Join-Path $raOut 'REPORTS_20261101_100000.txt') 'old joined'
Write-Utf8 (Join-Path $raOut 'REPORTS_20261102_100000.txt') 'newer joined'
Ra-Old (Join-Path $raOut 'DISK_CLEANUP_20261101_100000.txt') 29
Ra-Old (Join-Path $raOut 'D1_NATIVE_INDEX_VERIFY_20261031_100000.txt') 30
Ra-Old (Join-Path $raOut 'IMPORT_PLAN_luxe_20261101') 29
Ra-Old (Join-Path $raOut 'IMPORT_PLAN_luxe_20261105') 25
Ra-Old (Join-Path $raOut 'GW_BACKUP_HGW') 50
Ra-Old (Join-Path $raOut 'hgw-restore-point-20261101.txt') 29
Ra-Old (Join-Path $raOut 'REPORTS_20261101_100000.txt') 29
Ra-Old (Join-Path $raOut 'REPORTS_20261102_100000.txt') 28
$raArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $repo 'tools\reports-archive.ps1'), '-OutDir', $raOut, '-NoClipboard')
function Ra-Report {
    $f = @(Get-ChildItem -LiteralPath $raOut -Filter 'ARCHIVE_REPORTS_*.txt' | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
    if ($f.Count -eq 0) { return '' }
    $t = [System.IO.File]::ReadAllText($f[0].FullName)
    Remove-Item -LiteralPath $f[0].FullName -Force
    return $t
}
$raBefore = Get-TreeHash $ra
& $exe @raArgs | Out-Null
Check ($LASTEXITCODE -eq 0) 'reports archive read-only: exit 0'
$r = Ra-Report
Check ($r.Contains('Θα μετακινηθούν στο _archive: 3 ') -and $r.Contains('ΕΓΚΡΙΝΩ ΑΡΧΕΙΟ ΑΝΑΦΟΡΩΝ') -and $r.Contains('Μόνο ανάγνωση') -and $r.Contains('Στοιχεία στην κορυφή του φακέλου τώρα: 9 ')) 'reports archive read-only: 3 of 9 listed with the phrase'
Check ((Get-TreeHash $ra) -eq $raBefore) 'reports archive read-only: nothing moved'
& $exe @raArgs -Apply -Approve 'ΕΓΚΡΙΝΩ ΑΡΧΕΙΟ' | Out-Null
Check ($LASTEXITCODE -eq 1) 'reports archive with a wrong phrase: exit 1'
[void](Ra-Report)
Check ((Get-TreeHash $ra) -eq $raBefore) 'reports archive with a wrong phrase: nothing moved'
& $exe @raArgs -Apply -Approve 'ΕΓΚΡΙΝΩ ΑΡΧΕΙΟ ΑΝΑΦΟΡΩΝ' | Out-Null
Check ($LASTEXITCODE -eq 0) 'reports archive with the phrase: exit 0'
$r = Ra-Report
$raDirs = @(Get-ChildItem -LiteralPath (Join-Path $raOut '_archive') -Directory -ErrorAction SilentlyContinue)
Check ($r.Contains('ΕΤΟΙΜΟ: μετακινήθηκαν 3 από 3') -and $raDirs.Count -eq 1 -and $raDirs[0].Name -match '^\d{8}_\d{6}$') 'reports archive with the phrase: 3 of 3 moved into one dated folder'
$raA = $raDirs[0].FullName
Check ((Test-Path -LiteralPath (Join-Path $raA 'DISK_CLEANUP_20261101_100000.txt')) -and (Test-Path -LiteralPath (Join-Path $raA 'IMPORT_PLAN_luxe_20261101\report.txt')) -and (Test-Path -LiteralPath (Join-Path $raA 'REPORTS_20261101_100000.txt')) -and ([System.IO.File]::ReadAllText((Join-Path $raA 'MOVED.txt'))).Contains('IMPORT_PLAN_luxe_20261101')) 'reports archive: the old reports and the list of what moved are in the archive'
Check ((Test-Path -LiteralPath (Join-Path $raOut 'DISK_CLEANUP_20261129_100000.txt')) -and (Test-Path -LiteralPath (Join-Path $raOut 'D1_NATIVE_INDEX_VERIFY_20261031_100000.txt')) -and (Test-Path -LiteralPath (Join-Path $raOut 'IMPORT_PLAN_luxe_20261105\report.txt')) -and (Test-Path -LiteralPath (Join-Path $raOut 'GW_BACKUP_HGW\db.sql')) -and (Test-Path -LiteralPath (Join-Path $raOut 'hgw-restore-point-20261101.txt')) -and (Test-Path -LiteralPath (Join-Path $raOut 'REPORTS_20261102_100000.txt'))) 'reports archive: new reports, the newest of each kind, backups and restore notes stay'
& $exe @raArgs -Restore $raDirs[0].Name -Apply -Approve 'ΕΓΚΡΙΝΩ ΑΡΧΕΙΟ ΑΝΑΦΟΡΩΝ' | Out-Null
Check ($LASTEXITCODE -eq 0) 'reports archive restore: exit 0'
$r = Ra-Report
Check ($r.Contains('ΕΤΟΙΜΟ: γύρισαν πίσω 3 από 3') -and (Test-Path -LiteralPath (Join-Path $raOut 'IMPORT_PLAN_luxe_20261101\report.txt')) -and (Test-Path -LiteralPath (Join-Path $raOut 'DISK_CLEANUP_20261101_100000.txt')) -and -not (Test-Path -LiteralPath $raA)) 'reports archive restore: everything is back at the top'

# 21b. prices-setup.ps1 (the daily price log, lessons L100) with a fake wrangler (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'prices-setup.ps1 (fake wrangler)'
    $pTool = Join-Path (Join-Path $repo 'tools') 'prices-setup.ps1'
    $pHome = Join-Path $work 'prc-home'
    $pState = Join-Path $work 'prc-state'
    $pBin = Join-Path $work 'prc-bin'
    $pOut = Join-Path $pHome 'gear-world-reports'
    $pWork = Join-Path $pHome 'gear-world-prices'
    New-Item -ItemType Directory -Path $pState, $pBin -Force | Out-Null
    $pNames = @('construction-gear-customers', 'mens-gear-world', 'womens-gear-world', 'kids-gear-world', 'home-gear-world', 'garden-gear-world', 'technology-gear-world', 'car-gear-world', 'travel-gear-world', 'sporty-gear-world', 'biker-gear-world', 'gaming-gear-world', 'pets-gear-world')
    $pIds = @{}
    foreach ($n in $pNames) { $pIds[$n] = [guid]::NewGuid().ToString() }
    $pDb = [guid]::NewGuid().ToString()
    $pVer = [guid]::NewGuid().ToString()
    $pVer2 = [guid]::NewGuid().ToString()
    $pAllIds = @($pIds.Values) + @($pDb, $pVer, $pVer2)
    $pJson = (($pNames | ForEach-Object { '{"uuid":"' + $pIds[$_] + '","name":"' + $_ + '"}' }) -join ',')
    $pJson12 = (($pNames | Where-Object { $_ -ne 'pets-gear-world' } | ForEach-Object { '{"uuid":"' + $pIds[$_] + '","name":"' + $_ + '"}' }) -join ',')
    $pToday = [DateTime]::UtcNow.ToString('yyyy-MM-dd')
    $pNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /L /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /L /C:"sqlite_master" >nul && goto tables',
        'echo %* | findstr /L /C:"price_runs" >nul && goto runs',
        'echo %* | findstr /L /C:"migrations apply" >nul && goto migrate',
        'echo %* | findstr /L /C:"d1 create" >nul && goto create',
        'echo %* | findstr /L /C:"d1 list" >nul && goto list',
        'echo %* | findstr /L /C:"deployments list" >nul && goto deployments',
        'echo %* | findstr /L /C:" deploy " >nul && goto deploy',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'echo You are logged in with an OAuth Token, associated with the email test@example.com.',
        'exit /b 0',
        ':list',
        'if exist "%GW_FAKE_STATE%\nosite.flag" goto listnosite',
        ('if exist "%GW_FAKE_STATE%\db.flag" echo [' + $pJson + ',{"uuid":"' + $pDb + '","name":"gear-world-prices"}]'),
        ('if not exist "%GW_FAKE_STATE%\db.flag" echo [' + $pJson + ']'),
        'exit /b 0',
        ':listnosite',
        ('echo [' + $pJson12 + ']'),
        'exit /b 0',
        ':create',
        'echo created> "%GW_FAKE_STATE%\db.flag"',
        'echo Created your new D1 database.',
        'exit /b 0',
        ':migrate',
        'echo made> "%GW_FAKE_STATE%\tables.flag"',
        'echo Migrations applied.',
        'exit /b 0',
        ':tables',
        'if exist "%GW_FAKE_STATE%\tables.flag" echo [{"results":[{"name":"price_last"},{"name":"price_log"},{"name":"price_runs"}],"success":true}]',
        'if not exist "%GW_FAKE_STATE%\tables.flag" echo [{"results":[],"success":true}]',
        'exit /b 0',
        ':runs',
        ('echo [{"results":[{"day":"' + $pToday + '","site":"cgw","status":"ok","products":3,"changed":1,"added":0,"gone":0,"writes":2,"ms":1500,"attempts":1,"error":null},{"day":"' + $pToday + '","site":"mgw","status":"error","products":0,"changed":0,"added":0,"gone":0,"writes":0,"ms":200,"attempts":2,"error":"D1_ERROR: overloaded"}],"success":true}]'),
        'exit /b 0',
        ':deployments',
        'if not exist "%GW_FAKE_STATE%\worker.flag" goto noworker',
        ('if exist "%GW_FAKE_STATE%\verB.flag" echo Version(s):  (100%%) ' + $pVer2),
        ('if not exist "%GW_FAKE_STATE%\verB.flag" echo Version(s):  (100%%) ' + $pVer),
        'exit /b 0',
        ':noworker',
        'echo X [ERROR] This Worker does not exist on your account. [code: 10007]',
        'exit /b 1',
        ':toggle',
        'if exist "%GW_FAKE_STATE%\verB.flag" (del "%GW_FAKE_STATE%\verB.flag") else (echo b> "%GW_FAKE_STATE%\verB.flag")',
        'exit /b 0',
        ':deploy',
        'if exist "%GW_FAKE_STATE%\deployfail.flag" goto deployfail',
        'echo up> "%GW_FAKE_STATE%\worker.flag"',
        'call :toggle',
        'echo Uploaded gear-world-prices',
        'findstr /L /C:"*/15 * * * *" %5 >nul && echo   schedule: */15 * * * *',
        'exit /b 0',
        ':deployfail',
        'echo X [ERROR] A request to the Cloudflare API failed. Something else. [code: 10021]',
        'exit /b 1'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $pBin 'npx.cmd'), $pNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $pBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $pState
    $pCalls = Join-Path $pState 'calls.log'
    function Run-P([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $pTool, '-PcHome', $pHome, '-SkipInstall', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function PText([string]$p) { if (Test-Path -LiteralPath $p) { return [System.IO.File]::ReadAllText($p) } else { return '' } }
    function PCount([string]$pattern) { return ([regex]::Matches((PText $pCalls), $pattern)).Count }
    function PLast([string]$filter) {
        $f = @(Get-ChildItem -LiteralPath $pOut -Filter $filter -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($f.Count -eq 0) { return '' }
        return [System.IO.File]::ReadAllText($f[0].FullName)
    }
    function PNoIds([string]$t) { foreach ($i in $pAllIds) { if ($t.Contains($i)) { return $false } }; return $true }
    function PFlag([string]$n, [bool]$on) { $f = Join-Path $pState ($n + '.flag'); if ($on) { Write-Utf8 $f 'x' } else { Remove-Item -LiteralPath $f -Force -ErrorAction SilentlyContinue } }
    $pChanges = 'd1 create| deploy |migrations apply'
    try {
        # check: reads only
        Check ((Run-P @('-Step', 'check')) -eq 0) 'prices check: exit 0'
        $r = PLast 'PRICES_SETUP_CHECK_*.txt'
        Check ($r.Contains('Αποτέλεσμα: ΕΝΤΑΞΕΙ') -and $r.Contains('Οι 13 βάσεις των sites') -and $r.Contains('δεν υπάρχει ακόμα') -and $r.Contains('[ΕΓΚΡΙΝΩ PRICES D1]') -and $r.Contains('[ΕΓΚΡΙΝΩ PRICES WORKER]')) 'prices check: ready, both phrases in the plan'
        Check ((PCount $pChanges) -eq 0 -and (PNoIds $r)) 'prices check: nothing made or deployed, no id in the report'
        # nothing changes without -Apply, with the wrong phrase, or with a site database missing
        Check ((Run-P @('-Step', 'apply')) -eq 0 -and (PCount $pChanges) -eq 0) 'prices apply without -Apply: nothing changes'
        Check ((Run-P @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ PRICES WORKER', '-ApproveWorker', 'ΕΓΚΡΙΝΩ PRICES WORKER')) -eq 1 -and (PCount $pChanges) -eq 0) 'prices apply with the wrong D1 phrase: nothing changes'
        Check (-not (Test-Path -LiteralPath (Join-Path $pWork 'backups'))) 'prices apply with the wrong phrase: no backup folder either'
        PFlag 'nosite' $true
        Check ((Run-P @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ PRICES D1', '-ApproveWorker', 'ΕΓΚΡΙΝΩ PRICES WORKER')) -eq 8 -and (PCount $pChanges) -eq 0) 'prices apply: a missing site database stops before any change (exit 8)'
        Check ((PLast 'PRICES_SETUP_APPLY_*.txt').Contains('pets-gear-world')) 'prices apply: the missing site database is named'
        PFlag 'nosite' $false
        # the D1 phrase only: the database and its tables, no Worker
        Check ((Run-P @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ PRICES D1', '-ApproveWorker', 'ΕΓΚΡΙΝΩ PRICES STOP')) -eq 1) 'prices apply with the D1 phrase only: exit 1'
        Check ((PCount 'd1 create gear-world-prices') -eq 1 -and (PCount 'migrations apply gear-world-prices --remote') -eq 1 -and (PCount ' deploy ') -eq 0) 'prices apply with the D1 phrase only: the database and its tables, no deploy'
        $cfgText = PText (Join-Path $pWork 'wrangler.jsonc')
        Check ($cfgText.Contains($pDb) -and @($pIds.Values | Where-Object { -not $cfgText.Contains($_) }).Count -eq 0 -and $cfgText.Contains('*/15 * * * *')) 'prices apply: the config on the PC has the price database and the 13 site database ids, and the cron'
        Check (@(Get-ChildItem -LiteralPath $pWork -Filter 'ids-*.json' -ErrorAction SilentlyContinue).Count -eq 0) 'prices apply: the temporary id file is gone'
        $r = PLast 'PRICES_SETUP_APPLY_*.txt'
        Check ($r.Contains('ο Worker ΔΕΝ ανέβηκε') -or $r.Contains('Ο Worker ΔΕΝ ανέβηκε')) 'prices apply with the D1 phrase only: the report says the Worker did not go up'
        Check ((PNoIds $r)) 'prices apply: no id in the report'
        $bk = @(Get-ChildItem -LiteralPath (Join-Path $pWork 'backups') -Directory -Filter 'before-prices-*' | Sort-Object Name | Select-Object -Last 1)
        Check ($bk.Count -eq 1 -and (PText (Join-Path $bk[0].FullName 'rollback.txt')).Contains('did not exist') -and (PText (Join-Path $bk[0].FullName 'databases-before.txt')).Contains('pets-gear-world') -and (PNoIds (PText (Join-Path $bk[0].FullName 'databases-before.txt')))) 'prices apply: a rollback note and the list of databases (names only) first'
        # a failing deploy: exit 9, the database is not made again
        PFlag 'deployfail' $true
        Check ((Run-P @('-Step', 'apply', '-Apply', '-ApproveWorker', 'ΕΓΚΡΙΝΩ PRICES WORKER')) -eq 9 -and (PCount 'd1 create') -eq 1 -and (PCount 'migrations apply') -eq 1 -and (PCount ' deploy ') -eq 1) 'prices apply: a failing deploy stops (exit 9); the database is not made again'
        PFlag 'deployfail' $false
        # the Worker phrase: deploy, live version, cron
        Check ((Run-P @('-Step', 'apply', '-Apply', '-ApproveWorker', 'egkrino prices worker')) -eq 0 -and (PCount ' deploy ') -eq 2) 'prices apply with the Worker phrase: exit 0, one more deploy'
        $r = PLast 'PRICES_SETUP_APPLY_*.txt'
        Check ($r.Contains('ΕΤΟΙΜΟ') -and $r.Contains('νέα ζωντανή έκδοση: ΕΝΤΑΞΕΙ') -and $r.Contains('κάθε 15 λεπτά (*/15 * * * *): ΕΝΤΑΞΕΙ') -and (PNoIds $r)) 'prices apply: ready, new live version, the cron, no ids'
        # from nothing, both phrases in one run: the database, its tables, then the Worker
        foreach ($f in @('db', 'tables', 'worker', 'verB')) { PFlag $f $false }
        Remove-Item -LiteralPath $pCalls -Force
        Check ((Run-P @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ PRICES D1', '-ApproveWorker', 'ΕΓΚΡΙΝΩ PRICES WORKER')) -eq 0) 'prices apply with both phrases: exit 0'
        $c = PText $pCalls
        Check ($c.IndexOf('d1 create gear-world-prices') -ge 0 -and $c.IndexOf('d1 create gear-world-prices') -lt $c.IndexOf('migrations apply gear-world-prices') -and $c.IndexOf('migrations apply gear-world-prices') -lt $c.IndexOf(' deploy --config')) 'prices apply: the database, then its tables, then the Worker'
        # again: the database is there, only the Worker goes up; the note has its live version
        Check ((Run-P @('-Step', 'apply', '-Apply', '-ApproveWorker', 'ΕΓΚΡΙΝΩ PRICES WORKER')) -eq 0 -and (PCount 'd1 create') -eq 1 -and (PCount 'migrations apply') -eq 1 -and (PCount ' deploy ') -eq 2) 'prices apply again: only the Worker, no database step'
        $bk = @(Get-ChildItem -LiteralPath (Join-Path $pWork 'backups') -Directory -Filter 'before-prices-2*' | Sort-Object Name | Select-Object -Last 1)
        Check ($bk.Count -eq 1 -and (PText (Join-Path $bk[0].FullName 'rollback.txt')) -match ('rollback (' + $pVer + '|' + $pVer2 + ') --name gear-world-prices')) 'prices apply again: the rollback note has the live version from before'
        # status: reads only
        Check ((Run-P @('-Step', 'status')) -eq 0) 'prices status: exit 0'
        $r = PLast 'PRICES_SETUP_STATUS_*.txt'
        Check ($r.Contains('CGW: ok') -and $r.Contains('MGW: error') -and $r.Contains('λάθος: D1_ERROR: overloaded') -and $r.Contains('Μόνο ανάγνωση') -and (PNoIds $r)) 'prices status: the runs of today, site by site, with the error'
        # stop: the Worker without its cron, the data stay
        $before = PCount ' deploy '
        Check ((Run-P @('-Step', 'stop')) -eq 0 -and (PCount ' deploy ') -eq $before) 'prices stop without -Apply: nothing changes'
        Check ((Run-P @('-Step', 'stop', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ PRICES WORKER')) -eq 1 -and (PCount ' deploy ') -eq $before) 'prices stop with the wrong phrase: nothing changes'
        Check ((Run-P @('-Step', 'stop', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ PRICES STOP')) -eq 0 -and (PCount ' deploy ') -eq ($before + 1)) 'prices stop with approval: one deploy'
        $cfgText = PText (Join-Path $pWork 'wrangler.jsonc')
        Check ($cfgText -match '"crons":\s*\[\]' -and -not $cfgText.Contains('*/15') -and $cfgText.Contains($pDb)) 'prices stop: the config has no cron, the same databases'
        Check ((PLast 'PRICES_SETUP_STOP_*.txt').Contains('χωρίς ρολόι')) 'prices stop: the report says it no longer logs'
        # never anything but SELECT on a database, never a delete or a rollback
        $exec = @((PText $pCalls) -split "`r?`n" | Where-Object { $_ -match 'd1 execute' })
        Check ($exec.Count -ge 3 -and @($exec | Where-Object { $_ -notmatch '--command "SELECT ' }).Count -eq 0) 'prices: every database query is a SELECT'
        Check (-not ((PText $pCalls) -match '(?i)\bdelete\b|\brollback\b|INSERT|UPDATE |DROP ')) 'prices: no delete, rollback or write command'
        $allReports = (@(Get-ChildItem -LiteralPath $pOut -Filter 'PRICES_SETUP_*.txt') | ForEach-Object { PText $_.FullName }) -join "`n"
        Check (PNoIds $allReports) 'prices: no database or version id in any report'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 21c2. fts-trigger.ps1 (part A of the D1 costs, lessons L404: the search index of the 5 older sites) with a fake wrangler (Windows only).
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'fts-trigger.ps1 (fake wrangler)'
    $ftTool = Join-Path (Join-Path $repo 'tools') 'fts-trigger.ps1'
    $ftState = Join-Path $work 'fts-state'
    $ftBin = Join-Path $work 'fts-bin'
    $ftWork = Join-Path $work 'fts-work'
    $ftOut = Join-Path $work 'fts-reports'
    New-Item -ItemType Directory -Path $ftState, $ftBin -Force | Out-Null
    $ftBookmark = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    $ftNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /L /C:"time-travel info" >nul && goto ttinfo',
        'echo %* | findstr /L /C:"sqlite_master" >nul && goto trig',
        'echo %* | findstr /L /C:"fts-trigger-narrow.sql" >nul && goto narrow',
        'echo %* | findstr /L /C:"fts-trigger-wide.sql" >nul && goto wide',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':ttinfo',
        'if exist "%GW_FAKE_STATE%\ttfail.flag" exit /b 1',
        ('echo The current bookmark is ' + $ftBookmark),
        'exit /b 0',
        ':trig',
        'if exist "%GW_FAKE_STATE%\odd.flag" echo [{"results":[{"sql":"CREATE TRIGGER products_fts_au BEFORE UPDATE ON products BEGIN x"}],"success":true}]',
        'if exist "%GW_FAKE_STATE%\odd.flag" exit /b 0',
        'if exist "%GW_FAKE_STATE%\%5.nar" echo [{"results":[{"sql":"CREATE TRIGGER products_fts_au\nAFTER UPDATE OF product_name, brand, id ON products\nBEGIN\n x"}],"success":true}]',
        'if not exist "%GW_FAKE_STATE%\%5.nar" echo [{"results":[{"sql":"CREATE TRIGGER products_fts_au\nAFTER UPDATE ON products\nBEGIN\n x"}],"success":true}]',
        'exit /b 0',
        ':narrow',
        'if exist "%GW_FAKE_STATE%\fail.flag" exit /b 1',
        'echo x> "%GW_FAKE_STATE%\%5.nar"',
        'echo Executed 2 commands.',
        'exit /b 0',
        ':wide',
        'del "%GW_FAKE_STATE%\%5.nar" >nul 2>&1',
        'echo Executed 2 commands.',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $ftBin 'npx.cmd'), $ftNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $ftBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $ftState
    $ftCalls = Join-Path $ftState 'calls.log'
    function Run-FT([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $ftTool, '-WorkDir', $ftWork, '-OutDir', $ftOut, '-SkipInstall', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function FTCount([string]$pattern) { if (-not (Test-Path -LiteralPath $ftCalls)) { return 0 }; return ([regex]::Matches([System.IO.File]::ReadAllText($ftCalls), $pattern)).Count }
    function FTFlag([string]$n, [bool]$on) { $f = Join-Path $ftState ($n + '.flag'); if ($on) { Write-Utf8 $f 'x' } else { Remove-Item -LiteralPath $f -Force -ErrorAction SilentlyContinue } }
    $ftNar = { @(Get-ChildItem -LiteralPath $ftState -Filter '*.nar' -ErrorAction SilentlyContinue).Count }
    $ftP = 'ΕΓΚΡΙΝΩ A ΕΥΡΕΤΗΡΙΟ ΑΝΑΖΗΤΗΣΗΣ 5 SITES'
    $ftB = 'ΕΓΚΡΙΝΩ A ΕΠΑΝΑΦΟΡΑ ΕΥΡΕΤΗΡΙΟΥ 5 SITES'
    try {
        Check ((Run-FT @('-Step', 'check')) -eq 0 -and (FTCount '--file') -eq 0 -and (FTCount 'time-travel') -eq 0) 'fts-trigger check (L404): only reads'
        Check ((Run-FT @('-Step', 'check', '-Apply')) -eq 2) 'fts-trigger check with -Apply (L404): wrong use, exit 2'
        Check ((Run-FT @('-Step', 'apply', '-Apply', '-Approve', $ftB)) -eq 1 -and (FTCount '--file') -eq 0) 'fts-trigger apply with the other phrase (L404): nothing changes'
        FTFlag 'ttfail' $true
        Check ((Run-FT @('-Step', 'apply', '-Apply', '-Approve', $ftP)) -eq 11 -and (FTCount '--file') -eq 0) 'fts-trigger apply (L404): without a restore point nothing changes, exit 11'
        FTFlag 'ttfail' $false
        FTFlag 'odd' $true
        Check ((Run-FT @('-Step', 'apply', '-Apply', '-Approve', $ftP)) -eq 6 -and (FTCount '--file') -eq 0) 'fts-trigger apply (L404): an unknown trigger is never replaced, exit 6'
        FTFlag 'odd' $false
        FTFlag 'fail' $true
        Check ((Run-FT @('-Step', 'apply', '-Apply', '-Approve', $ftP)) -eq 12 -and (& $ftNar) -eq 0) 'fts-trigger apply (L404): a failed change stops at once, exit 12'
        FTFlag 'fail' $false
        Check ((Run-FT @('-Step', 'apply', '-Apply', '-Approve', $ftP)) -eq 0 -and (& $ftNar) -eq 5) 'fts-trigger apply with the phrase (L404): the 5 sites, exit 0'
        $ftFiles = FTCount '--file'
        Check ((Run-FT @('-Step', 'apply', '-Apply', '-Approve', $ftP)) -eq 0 -and (FTCount '--file') -eq $ftFiles) 'fts-trigger apply again (L404): nothing to do'
        Check ((Run-FT @('-Step', 'remove', '-Apply', '-Approve', $ftB)) -eq 0 -and (& $ftNar) -eq 0) 'fts-trigger remove with its phrase (L404): the old trigger is back'
        $ftNotes = @(Get-ChildItem -LiteralPath (Join-Path $ftWork 'backups') -Recurse -Filter 'rollback.txt' | ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }) -join ' '
        Check (([regex]::Matches($ftNotes, 'd1 time-travel restore [a-z\-]+ --bookmark=')).Count -ge 10) 'fts-trigger (L404): the way back of every database is written before the change'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 21c3. shop-hold.ps1 (one shop with wrong prices off the sites, lessons L405) with a fake wrangler (Windows only).
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'shop-hold.ps1 (fake wrangler)'
    $shTool = Join-Path (Join-Path $repo 'tools') 'shop-hold.ps1'
    $shState = Join-Path $work 'sh-state'
    $shBin = Join-Path $work 'sh-bin'
    $shWork = Join-Path $work 'sh-work'
    $shOut = Join-Path $work 'sh-reports'
    New-Item -ItemType Directory -Path $shState, $shBin -Force | Out-Null
    $shBookmark = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    # A small stand-in: <db>.shown and <db>.hidden hold the number of cards; an UPDATE moves at most 3,000.
    Write-Utf8 (Join-Path $shBin 'fake.js') ("const fs=require('fs'),p=require('path'),d=process.env.GW_FAKE_STATE,a=process.argv.slice(2).join(' ');" +
        "fs.appendFileSync(p.join(d,'calls.log'),a+'\n');const flag=n=>fs.existsSync(p.join(d,n+'.flag'));" +
        "if(a.includes('time-travel info')){if(flag('ttfail'))process.exit(1);console.log('The current bookmark is " + $shBookmark + "');process.exit(0)}" +
        "const db=(/execute ([a-z-]+)/.exec(a)||[])[1];const f=k=>p.join(d,db+'.'+k);const get=k=>fs.existsSync(f(k))?+fs.readFileSync(f(k),'utf8'):0;const set=(k,n)=>fs.writeFileSync(f(k),String(n));" +
        "if(/UPDATE products/.test(a)){if(flag('fail')){console.log('X [ERROR] something');process.exit(1)}const from=/SET is_active = 0/.test(a)?'shown':'hidden',to=from==='shown'?'hidden':'shown',n=Math.min(3000,get(from));set(from,get(from)-n);set(to,get(to)+n);console.log(JSON.stringify([{results:[],success:true}]));process.exit(0)}" +
        "const k=/is_active = 0/.test(a)?'hidden':'shown';console.log(JSON.stringify([{results:[{n:get(k),a:'2026-12-30 01:42:49',b:'2026-12-30 01:42:49'}],success:true}]));")
    [System.IO.File]::WriteAllText((Join-Path $shBin 'npx.cmd'), ("@echo off`r`nnode `"" + (Join-Path $shBin 'fake.js') + "`" %*`r`nexit /b %ERRORLEVEL%`r`n"), [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $shBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $shState
    function Run-SH([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $shTool, '-Retailer', 'PCHUB.UK', '-WorkDir', $shWork, '-OutDir', $shOut, '-SkipInstall', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function SHNum([string]$n) { $f = Join-Path $shState $n; if (Test-Path -LiteralPath $f) { return [int]([System.IO.File]::ReadAllText($f)) } else { return 0 } }
    function SHCalls { return [System.IO.File]::ReadAllText((Join-Path $shState 'calls.log')) }
    function SHFlag([string]$n, [bool]$on) { $f = Join-Path $shState ($n + '.flag'); if ($on) { Write-Utf8 $f 'x' } else { Remove-Item -LiteralPath $f -Force -ErrorAction SilentlyContinue } }
    $shP = 'ΕΓΚΡΙΝΩ ΑΠΟΚΡΥΨΗ PCHUB.UK'
    try {
        [System.IO.File]::WriteAllText((Join-Path $shState 'technology-gear-world.shown'), '7100')
        [System.IO.File]::WriteAllText((Join-Path $shState 'gaming-gear-world.shown'), '1655')
        Check ((Run-SH @('-Step', 'check')) -eq 0 -and -not ((SHCalls) -match 'UPDATE|time-travel')) 'shop-hold check (L405): only reads'
        Check ((Run-SH @('-Step', 'hide')) -eq 0 -and -not ((SHCalls) -match 'UPDATE')) 'shop-hold hide without -Apply (L405): nothing changes'
        Check ((Run-SH @('-Step', 'hide', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΑΠΟΚΡΥΨΗ')) -eq 1 -and -not ((SHCalls) -match 'UPDATE')) 'shop-hold hide with another phrase (L405): nothing changes'
        Check ((Run-SH @('-Step', 'hide', '-Sites', 'tgw,xxx', '-Apply', '-Approve', $shP)) -eq 2) 'shop-hold (L405): an unknown site stops, exit 2'
        SHFlag 'ttfail' $true
        Check ((Run-SH @('-Step', 'hide', '-Apply', '-Approve', $shP)) -eq 11 -and -not ((SHCalls) -match 'UPDATE')) 'shop-hold hide (L405): without a restore point nothing changes, exit 11'
        SHFlag 'ttfail' $false
        SHFlag 'fail' $true
        Check ((Run-SH @('-Step', 'hide', '-Apply', '-Approve', $shP)) -eq 12 -and (SHNum 'technology-gear-world.shown') -eq 7100) 'shop-hold hide (L405): a failed change stops at once, exit 12'
        SHFlag 'fail' $false
        Check ((Run-SH @('-Step', 'hide', '-Apply', '-Approve', $shP)) -eq 0 -and (SHNum 'technology-gear-world.shown') -eq 0 -and (SHNum 'gaming-gear-world.shown') -eq 0 -and (SHNum 'technology-gear-world.hidden') -eq 7100) 'shop-hold hide with the phrase (L405): every card of the shop on both sites, 3,000 at a time'
        Check ((SHCalls) -match "UPDATE products SET is_active = 0, updated_at = '\d{4}-\d\d-\d\d \d\d:\d\d:\d\d' WHERE id IN \(SELECT id FROM products WHERE retailer = 'PCHUB\.UK' AND is_active = 1 LIMIT 3000\)") 'shop-hold hide (L405): only this shop, nothing deleted'
        $shNote = @(Get-ChildItem -LiteralPath (Join-Path $shWork 'backups') -Recurse -Filter 'rollback.txt' | Sort-Object LastWriteTime | Select-Object -Last 1 | ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }) -join ''
        $shAt = [regex]::Match($shNote, "-HiddenAt '([^']+)'").Groups[1].Value
        Check (([regex]::Matches($shNote, 'd1 time-travel restore [a-z\-]+ --bookmark=')).Count -eq 2 -and $shAt -match '^\d{4}-') 'shop-hold (L405): the way back is written before the change'
        Check ((Run-SH @('-Step', 'undo', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΕΠΑΝΑΦΟΡΑ PCHUB.UK')) -eq 2) 'shop-hold undo without the time (L405): wrong use, exit 2'
        Check ((Run-SH @('-Step', 'undo', '-HiddenAt', $shAt, '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΕΠΑΝΑΦΟΡΑ PCHUB.UK')) -eq 0 -and (SHNum 'technology-gear-world.shown') -eq 7100 -and (SHCalls) -match "is_active = 0 AND updated_at = '\d{4}") 'shop-hold undo with the time and its phrase (L405): the same cards are shown again'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 21c. memo-table.ps1 (P1 of the D1 reads, lessons L315: the table gw_memo on the 13 sites) with a fake wrangler (Windows only).
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'memo-table.ps1 (fake wrangler)'
    $mTool = Join-Path (Join-Path $repo 'tools') 'memo-table.ps1'
    $mState = Join-Path $work 'memo-state'
    $mBin = Join-Path $work 'memo-bin'
    $mWork = Join-Path $work 'memo-work'
    $mOut = Join-Path $work 'memo-reports'
    New-Item -ItemType Directory -Path $mState, $mBin -Force | Out-Null
    $mBookmark = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    $mNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /L /C:"time-travel info" >nul && goto ttinfo',
        'echo %* | findstr /L /C:"sqlite_master" >nul && goto tables',
        'echo %* | findstr /L /C:"COUNT(*)" >nul && goto count',
        'echo %* | findstr /L /C:"gw-memo-drop" >nul && goto drop',
        'echo %* | findstr /L /C:"--file" >nul && goto create',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':ttinfo',
        'if exist "%GW_FAKE_STATE%\ttfail.flag" goto ttfail',
        ('echo The current bookmark is ' + $mBookmark),
        'exit /b 0',
        ':ttfail',
        'echo X [ERROR] A request to the Cloudflare API failed. [code: 7500]',
        'exit /b 1',
        ':tables',
        'if exist "%GW_FAKE_STATE%\%5.tbl" echo [{"results":[{"name":"gw_memo"}],"success":true}]',
        'if not exist "%GW_FAKE_STATE%\%5.tbl" echo [{"results":[],"success":true}]',
        'exit /b 0',
        ':count',
        'echo [{"results":[{"n":0}],"success":true}]',
        'exit /b 0',
        ':create',
        'if exist "%GW_FAKE_STATE%\createfail.flag" goto createfail',
        'echo made> "%GW_FAKE_STATE%\%5.tbl"',
        'echo Executed 1 command.',
        'exit /b 0',
        ':createfail',
        'echo X [ERROR] A request to the Cloudflare API failed. Something else. [code: 10021]',
        'exit /b 1',
        ':drop',
        'del "%GW_FAKE_STATE%\%5.tbl" >nul 2>&1',
        'echo Executed 1 command.',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $mBin 'npx.cmd'), $mNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $mBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $mState
    $mCalls = Join-Path $mState 'calls.log'
    function Run-M([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $mTool, '-WorkDir', $mWork, '-OutDir', $mOut, '-SkipInstall', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function MText([string]$p) { if (Test-Path -LiteralPath $p) { return [System.IO.File]::ReadAllText($p) } else { return '' } }
    function MCount([string]$pattern) { return ([regex]::Matches((MText $mCalls), $pattern)).Count }
    function MLast([string]$filter) {
        $f = @(Get-ChildItem -LiteralPath $mOut -Filter $filter -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($f.Count -eq 0) { return '' }
        return [System.IO.File]::ReadAllText($f[0].FullName)
    }
    function MFlag([string]$n, [bool]$on) { $f = Join-Path $mState ($n + '.flag'); if ($on) { Write-Utf8 $f 'x' } else { Remove-Item -LiteralPath $f -Force -ErrorAction SilentlyContinue } }
    $mTables = { @(Get-ChildItem -LiteralPath $mState -Filter '*.tbl' -ErrorAction SilentlyContinue).Count }
    try {
        # check: reads only
        Check ((Run-M @('-Step', 'check')) -eq 0) 'memo-table check: exit 0'
        $r = MLast 'MEMO_TABLE_CHECK_*.txt'
        Check ($r.Contains('Με τον πίνακα: 0 από 13') -and ([regex]::Matches($r, 'δεν υπάρχει ακόμα')).Count -eq 13 -and $r.Contains('ΕΓΚΡΙΝΩ P1 ΠΙΝΑΚΑΣ GW_MEMO 13 SITES')) 'memo-table check: 13 databases without the table, the phrase named'
        Check ((MCount '--file') -eq 0 -and (MCount 'time-travel') -eq 0) 'memo-table check: nothing executed, no restore point'
        Check ((Run-M @('-Step', 'check', '-Apply')) -eq 2) 'memo-table check with -Apply: wrong use, exit 2'
        # nothing changes without -Apply or with the wrong phrase
        Check ((Run-M @('-Step', 'apply')) -eq 0 -and (MCount '--file') -eq 0) 'memo-table apply without -Apply: nothing changes'
        Check ((Run-M @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ P1 ΣΒΗΣΙΜΟ GW_MEMO 13 SITES')) -eq 1 -and (MCount '--file') -eq 0) 'memo-table apply with the wrong phrase: exit 1, nothing changes'
        Check (-not (Test-Path -LiteralPath (Join-Path $mWork 'backups'))) 'memo-table apply with the wrong phrase: no backup folder either'
        # backup first: no restore point, no change
        MFlag 'ttfail' $true
        Check ((Run-M @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ P1 ΠΙΝΑΚΑΣ GW_MEMO 13 SITES')) -eq 11 -and (MCount '--file') -eq 0 -and (& $mTables) -eq 0) 'memo-table apply: no restore point, exit 11 and no table made'
        MFlag 'ttfail' $false
        # the phrase: 13 restore points first, then the 13 tables
        Remove-Item -LiteralPath $mCalls -Force
        Check ((Run-M @('-Step', 'apply', '-Apply', '-Approve', 'εγκρίνω p1 πίνακας gw_memo 13 sites')) -eq 0) 'memo-table apply with the phrase (accents and case do not matter): exit 0'
        $c = MText $mCalls
        Check ((MCount 'time-travel info') -eq 13 -and (MCount '--file') -eq 13 -and $c.LastIndexOf('time-travel info') -lt $c.IndexOf('--file') -and (& $mTables) -eq 13) 'memo-table apply: 13 restore points before any change, then the 13 tables'
        Check ((MCount '_gw_memo\.sql') -eq 13 -and (MCount '0004_gw_memo\.sql') -eq 6 -and (MCount '0006_gw_memo\.sql') -eq 7) 'memo-table apply: each site the statement of its own migration file'
        $r = MLast 'MEMO_TABLE_APPLY_*.txt'
        Check ($r.Contains('Αποτέλεσμα: ΕΤΟΙΜΟ') -and ([regex]::Matches($r, 'ο πίνακας υπάρχει \(άδειος\): ΕΝΤΑΞΕΙ')).Count -eq 13) 'memo-table apply: the report says each table is there'
        $bk = @(Get-ChildItem -LiteralPath (Join-Path $mWork 'backups') -Directory -Filter 'apply-*' | Sort-Object Name | Select-Object -Last 1)
        $note = ''
        if ($bk.Count -eq 1) { $note = MText (Join-Path $bk[0].FullName 'rollback.txt') }
        Check (([regex]::Matches($note, 'd1 time-travel restore [a-z\-]+ --bookmark=' + [regex]::Escape($mBookmark))).Count -eq 13 -and $note.Contains('-Step remove -Apply')) 'memo-table apply: the rollback note has the 13 restore commands and the way to remove the table'
        # again: there already, nothing asked or changed
        Check ((Run-M @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ P1 ΠΙΝΑΚΑΣ GW_MEMO 13 SITES')) -eq 0 -and (MCount '--file') -eq 13) 'memo-table apply again: already on the 13, nothing changes'
        Check ((MLast 'MEMO_TABLE_APPLY_*.txt').Contains('υπάρχει ήδη και στις 13')) 'memo-table apply again: the report says so'
        # a failing change stops there and says what is done
        Remove-Item -LiteralPath (Join-Path $mState 'car-gear-world.tbl') -Force
        MFlag 'createfail' $true
        Check ((Run-M @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ P1 ΠΙΝΑΚΑΣ GW_MEMO 13 SITES')) -eq 12) 'memo-table apply: a failing change, exit 12'
        Check ((MLast 'MEMO_TABLE_APPLY_*.txt').Contains('AGW: ΠΡΟΒΛΗΜΑ')) 'memo-table apply: the failing site is named'
        MFlag 'createfail' $false
        Check ((Run-M @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ P1 ΠΙΝΑΚΑΣ GW_MEMO 13 SITES')) -eq 0 -and (& $mTables) -eq 13) 'memo-table apply: the missing one after the failure'
        # remove: its own phrase, restore points first, then the 13 tables go
        Check ((Run-M @('-Step', 'remove', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ P1 ΠΙΝΑΚΑΣ GW_MEMO 13 SITES')) -eq 1 -and (& $mTables) -eq 13) 'memo-table remove with the apply phrase: exit 1, nothing removed'
        Check ((Run-M @('-Step', 'remove', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ P1 ΣΒΗΣΙΜΟ GW_MEMO 13 SITES')) -eq 0 -and (& $mTables) -eq 0 -and (MCount 'gw-memo-drop') -eq 13) 'memo-table remove with its phrase: the 13 tables go'
        # never anything but the table: no products, no other table, no ids in the reports
        $allCalls = MText $mCalls
        Check (-not ($allCalls -match '(?i)products|INSERT|UPDATE |DELETE ')) 'memo-table: never the products or another statement on the command line'
        $allReports = (@(Get-ChildItem -LiteralPath $mOut -Filter 'MEMO_TABLE_*.txt') | ForEach-Object { MText $_.FullName }) -join "`n"
        Check (-not ($allReports -match '\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b')) 'memo-table: no id in any report'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 26. bol-remove.ps1 (bol.com off every site at once, lessons L204) with a fake wrangler (Windows only: runs .cmd files).
# Its own folders and names (bolrm-*, Rm*): section 17c (the bol.com refresh) has br-* and BR*, and PowerShell names ignore case.
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'bol-remove.ps1 (fake wrangler)'
    $rmTool = Join-Path (Join-Path $repo 'tools') 'bol-remove.ps1'
    $rmHome = Join-Path $work 'bolrm-home'
    $rmState = Join-Path $work 'bolrm-state'
    $rmBin = Join-Path $work 'bolrm-bin'
    $rmOut = Join-Path $rmHome 'gear-world-reports'
    New-Item -ItemType Directory -Path $rmState, $rmBin, $rmHome -Force | Out-Null
    $rmBookmark = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    $rmVersion = [guid]::NewGuid().ToString()
    $rmNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /L /C:"time-travel info" >nul && goto ttinfo',
        'echo %* | findstr /L /C:"deployments list" >nul && goto deployments',
        'echo %* | findstr /L /C:"delete gear-world-bol-refresh" >nul && goto wdelete',
        'echo %* | findstr /L /C:"--file" >nul && goto file',
        'echo %* | findstr /L /C:"bol_refresh_meta WHERE key" >nul && goto switch',
        'echo %* | findstr /L /C:"sqlite_master" >nul && goto tables',
        'echo %* | findstr /L /C:"--command" >nul && goto count',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':switch',
        'if exist "%GW_FAKE_STATE%\switchoff.txt" goto switchoff',
        'echo [{"results":[{"value":"1","updated_at":"2026-11-20 06:00:00"}],"success":true}]',
        'exit /b 0',
        ':switchoff',
        'echo [{"results":[{"value":"0","updated_at":"2026-11-21 06:00:00"}],"success":true}]',
        'exit /b 0',
        ':ttinfo',
        ('echo The current bookmark is ' + $rmBookmark),
        'exit /b 0',
        ':deployments',
        'if not exist "%GW_FAKE_STATE%\worker.flag" goto noworker',
        ('echo Created: 2026-11-21T06:00:00Z (100%%) ' + $rmVersion),
        'exit /b 0',
        ':noworker',
        'echo This Worker does not exist on your account. [code: 10007]',
        'exit /b 1',
        ':wdelete',
        'if exist "%GW_FAKE_STATE%\workerfail.flag" goto wfail',
        'del "%GW_FAKE_STATE%\worker.flag"',
        'echo Successfully deleted gear-world-bol-refresh',
        'exit /b 0',
        ':wfail',
        'echo Authentication error [code: 10001]',
        'exit /b 1',
        ':file',
        'echo %* | findstr /L /C:"gear-world-awin" >nul && goto fileawin',
        'echo deleted > "%GW_FAKE_STATE%\deleted.txt"',
        'echo OK',
        'exit /b 0',
        ':fileawin',
        'echo switch > "%GW_FAKE_STATE%\switchoff.txt"',
        'echo OK',
        'exit /b 0',
        ':tables',
        'echo %* | findstr /L /C:"gear-world-awin" >nul && goto tawin',
        'echo %* | findstr /L /C:"construction-gear-customers" >nul && goto tcgw',
        'echo %* | findstr /L /C:"gear-world-prices" >nul && goto tprices',
        'echo [{"results":[{"name":"affiliate_clicks"},{"name":"products"},{"name":"products_fts"}],"success":true}]',
        'exit /b 0',
        ':tawin',
        'echo [{"results":[{"name":"awin_transactions"},{"name":"bol_refresh_meta"},{"name":"bol_refresh_hidden"}],"success":true}]',
        'exit /b 0',
        ':tcgw',
        'echo [{"results":[{"name":"affiliate_clicks"},{"name":"product_group_offers"},{"name":"product_groups"},{"name":"products"}],"success":true}]',
        'exit /b 0',
        ':tprices',
        'echo [{"results":[{"name":"price_last"},{"name":"price_log"},{"name":"price_runs"}],"success":true}]',
        'exit /b 0',
        ':count',
        'if exist "%GW_FAKE_STATE%\deleted.txt" goto zero',
        'echo %* | findstr /L /C:"construction-gear-customers" >nul && goto ccgw',
        'echo %* | findstr /L /C:"gear-world-prices" >nul && goto cprices',
        'echo %* | findstr /L /C:"home-gear-world" >nul && goto chgw',
        'echo [{"results":[{"products":0,"active":0}],"success":true}]',
        'exit /b 0',
        ':ccgw',
        'echo [{"results":[{"product_groups":1,"product_group_offers":2,"products":5,"active":4}],"success":true}]',
        'exit /b 0',
        ':cprices',
        'echo [{"results":[{"price_log":30,"price_last":6}],"success":true}]',
        'exit /b 0',
        ':chgw',
        'echo [{"results":[{"products":3,"active":3}],"success":true}]',
        'exit /b 0',
        ':zero',
        'echo %* | findstr /L /C:"construction-gear-customers" >nul && goto zcgw',
        'echo %* | findstr /L /C:"gear-world-prices" >nul && goto zprices',
        'echo [{"results":[{"products":0,"active":0}],"success":true}]',
        'exit /b 0',
        ':zcgw',
        'echo [{"results":[{"product_groups":0,"product_group_offers":0,"products":0,"active":0}],"success":true}]',
        'exit /b 0',
        ':zprices',
        'echo [{"results":[{"price_log":0,"price_last":0}],"success":true}]',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $rmBin 'npx.cmd'), $rmNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $rmBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $rmState
    $rmCalls = Join-Path $rmState 'calls.log'
    function Run-Rm([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $rmTool, '-PcHome', $rmHome, '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function RmCalls { if (Test-Path -LiteralPath $rmCalls) { return [System.IO.File]::ReadAllText($rmCalls) } else { return '' } }
    # The calls that would be a change, shown when a read-only check fails (so CI says which one).
    function RmWrites([string]$c) { $w = @(($c -split "`r?`n") | Where-Object { $_ -match '--file|time-travel|delete gear-world' }); foreach ($x in $w) { Write-Host ('    change call: ' + $x) }; return ($w.Count -gt 0) }
    function RmLast([string]$pattern) {
        $f = @(Get-ChildItem -LiteralPath $rmOut -Filter $pattern -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name)
        if ($f.Count -eq 0) { return '' }
        return [System.IO.File]::ReadAllText($f[$f.Count - 1].FullName)
    }
    try {
        [System.IO.File]::WriteAllText((Join-Path $rmState 'worker.flag'), 'x')
        Check ((Run-Rm @()) -eq 0) 'bol-remove check: exit 0'
        $c = RmCalls
        Check (-not (RmWrites $c)) 'bol-remove check: only reads'
        Check (([regex]::Matches($c, 'd1 execute (?!gear-world-awin)[a-z-]+ --remote --json --command "SELECT ')).Count -eq 28) 'bol-remove check: the 13 site databases and Price Watch, tables and counts (28 SELECTs)'
        Check ($c.Contains('d1 execute gear-world-awin --remote --json --command "SELECT value, updated_at FROM bol_refresh_meta WHERE key = ''enabled''"')) 'bol-remove check: reads the kill switch of the daily refresh (L205)'
        $r = RmLast 'BOL_REMOVE_CHECK_*.txt'
        Check ($r.Contains('ΕΓΚΡΙΝΩ ΑΦΑΙΡΕΣΗ BOL') -and $r.Contains('product_group_offers 2, products 5 (ενεργά: 4)') -and $r.Contains('price_log 30, price_last 6')) 'bol-remove check: the counts per table and the phrase'
        Check ($r.Contains('gear-world-bol-refresh') -and $r.Contains('ΥΠΑΡΧΕΙ') -and $r.Contains('το Hub δεν κρατά προϊόντα') -and $r.Contains('bol_refresh_meta enabled): ΑΝΟΙΧΤΟΣ')) 'bol-remove check: the refresh Worker, its switch and the Hub'
        Check (-not ($r -match '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}')) 'bol-remove check: no Cloudflare id in the report'
        Check ((Run-Rm @('-Step', 'apply')) -eq 0 -and -not (RmWrites (RmCalls))) 'bol-remove apply without -Apply: only reads'
        Check ((Run-Rm @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ALL IMPORTS')) -eq 1 -and -not (RmWrites (RmCalls))) 'bol-remove with another phrase: stops, changes nothing'
        [System.IO.File]::WriteAllText((Join-Path $rmState 'workerfail.flag'), 'x')
        if (Test-Path -LiteralPath $rmCalls) { Remove-Item -LiteralPath $rmCalls -Force }
        Check ((Run-Rm @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΑΦΑΙΡΕΣΗ BOL')) -eq 14) 'bol-remove apply, the Worker cannot be deleted: the products go all the same (exit 14)'
        $c = RmCalls
        $iT = $c.LastIndexOf('time-travel info')
        $iS = $c.IndexOf('d1 execute gear-world-awin --remote --file')
        $iW = $c.IndexOf('delete gear-world-bol-refresh')
        $iF = $c.IndexOf('d1 execute construction-gear-customers --remote --file')
        Check (([regex]::Matches($c, 'time-travel info (construction-gear-customers|home-gear-world|gear-world-prices|gear-world-awin)')).Count -eq 4 -and $iT -lt $iS -and $iS -lt $iW -and $iW -lt $iF) 'bol-remove apply: restore points (3 databases with rows and gear-world-awin), then the kill switch, then the Worker, then the deletes'
        $swf = @(Get-ChildItem -LiteralPath (Join-Path (Join-Path $rmHome 'gear-world-bol-remove') 'backups') -Recurse -Filter 'awin-refresh-off.sql' -ErrorAction SilentlyContinue)
        Check ($swf.Count -eq 1 -and ([System.IO.File]::ReadAllText($swf[0].FullName)).Contains("INSERT INTO bol_refresh_meta (key, value, updated_at) VALUES ('enabled', '0',") -and ([System.IO.File]::ReadAllText($swf[0].FullName)).Contains("VALUES ('disabled_reason', 'removal tool ") -and -not ([System.IO.File]::ReadAllText($swf[0].FullName)).Contains('bol_refresh_hidden')) 'bol-remove apply: the switch off in bol_refresh_meta (the contract of L205), bol_refresh_hidden left'
        Check (([regex]::Matches($c, 'd1 execute (construction-gear-customers|home-gear-world|gear-world-prices) --remote --file')).Count -eq 3 -and -not ($c -match 'd1 execute mens-gear-world --remote --file')) 'bol-remove apply: only the databases with bol.com rows change'
        $r = RmLast 'BOL_REMOVE_APPLY_*.txt'
        Check ($r.Contains('npx wrangler d1 time-travel restore construction-gear-customers --bookmark=' + $rmBookmark) -and $r.Contains('npx wrangler d1 time-travel restore gear-world-prices --bookmark=' + $rmBookmark)) 'bol-remove apply: the rollback of each database with its restore point'
        Check ($r.Contains('products 5 -> 0') -and $r.Contains('price_log 30 -> 0') -and $r.Contains('npx wrangler delete gear-world-bol-refresh') -and $r.Contains('ΕΝΤΑΞΕΙ: διακόπτης ανανέωσης 0')) 'bol-remove apply: what was removed, the switch, and the command for the Worker'
        Check ($r.Contains('npx wrangler d1 time-travel restore gear-world-awin --bookmark=' + $rmBookmark)) 'bol-remove apply: the rollback of gear-world-awin too'
        $bk = @(Get-ChildItem -LiteralPath (Join-Path (Join-Path $rmHome 'gear-world-bol-remove') 'backups') -Recurse -Filter 'cgw-delete.sql' -ErrorAction SilentlyContinue)
        Check ($bk.Count -eq 1 -and ([System.IO.File]::ReadAllText($bk[0].FullName)).Contains('DELETE FROM product_group_offers WHERE product_id IN (SELECT id FROM products WHERE')) 'bol-remove apply: the CGW file deletes the group offers too'
        $rp = @(Get-ChildItem -LiteralPath (Join-Path (Join-Path $rmHome 'gear-world-bol-remove') 'backups') -Recurse -Filter 'restore-points.txt' -ErrorAction SilentlyContinue)
        Check ($rp.Count -eq 1 -and ([System.IO.File]::ReadAllText($rp[0].FullName)).Contains($rmBookmark)) 'bol-remove apply: the restore points are saved on the PC'
        # Again, the Worker can be deleted now: nothing left in the databases, the Worker goes.
        Remove-Item -LiteralPath (Join-Path $rmState 'workerfail.flag') -Force
        Check ((Run-Rm @('-Step', 'apply', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΑΦΑΙΡΕΣΗ BOL')) -eq 0 -and -not (Test-Path -LiteralPath (Join-Path $rmState 'worker.flag'))) 'bol-remove apply again: the Worker is deleted, exit 0'
        Check ((Run-Rm @()) -eq 0 -and (RmLast 'BOL_REMOVE_CHECK_*.txt').Contains('ΔΕΝ ΥΠΑΡΧΕΙ')) 'bol-remove check afterwards: no Worker, no rows'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 26b. The bol.com import gate (lessons L204, L205; Manager, 20 Nov 2026): legacy-import.ps1 with -Apply reads the daily
# refresh's kill switch FIRST (tools/lib/bol-guard.ps1) and loads nothing while it is off or not set up (exit 16). A fresh
# synthetic bol.com file (the download's own row code) and a fake wrangler (Windows only: runs .cmd files).
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'bol.com import gate (legacy-import.ps1, fake wrangler)'
    $bgateTool = Join-Path (Join-Path $repo 'tools') 'legacy-import.ps1'
    $bgateState = Join-Path $work 'bolgate-state'
    $bgateBin = Join-Path $work 'bolgate-bin'
    $bgateArch = Join-Path $work 'bolgate-arch'
    $bgateWork = Join-Path $work 'bolgate-work'
    New-Item -ItemType Directory -Path $bgateState, $bgateBin, $bgateArch, $bgateWork -Force | Out-Null
    $bgateGen = @'
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
const [repo, dir] = process.argv.slice(2);
const { rowOf, BOL_COLUMNS } = await import(pathToFileURL(join(repo, 'tools', 'bol-feed.mjs')).href);
const { csvLine } = await import(pathToFileURL(join(repo, 'tools', 'network-links.mjs')).href);
const body = '871000000123';
let s = 0;
for (let i = 0; i < 12; i++) s += Number(body[11 - i]) * (i % 2 === 0 ? 3 : 1);
const ean = body + ((10 - (s % 10)) % 10);
const p = { ean, bolProductId: '9200000123', title: 'Tefal koekenpan 28 cm', url: 'https://www.bol.com/nl/nl/p/x/' + ean + '/',
  image: { url: 'https://media.s-bol.com/' + ean + '.jpg' }, offer: { price: 34.99, strikethroughPrice: 69.98, deliveryDescription: 'Morgen in huis' },
  rating: 4.2, gpc: [{ level: 1, name: 'Koken & Tafelen' }, { level: 2, name: 'Pannen' }, { level: 3, name: 'Koekenpannen' }] };
const row = rowOf(p, { country: 'NL', categoryId: '11764', categoryName: 'Koken & Tafelen', stamp: new Date().toISOString() }).row;
writeFileSync(join(dir, 'BOL_11764_NL.csv.gz'), gzipSync(csvLine(BOL_COLUMNS) + csvLine(BOL_COLUMNS.map(c => row[c]))));
'@
    $bgateGenFile = Join-Path $work 'bolgate-gen.mjs'
    [System.IO.File]::WriteAllText($bgateGenFile, $bgateGen, (New-Object System.Text.UTF8Encoding($false)))
    & node $bgateGenFile $repo $bgateArch
    $bgateNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /L /C:"bol_refresh_meta" >nul && goto switch',
        'echo %* | findstr /L /C:"FROM bol_refresh_runs" >nul && goto runs',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':runs',
        'set "GWR="',
        'if exist "%GW_FAKE_STATE%\runs.txt" set /p GWR=<"%GW_FAKE_STATE%\runs.txt"',
        'if "%GWR%"=="none" goto runsnone',
        'if "%GWR%"=="ok" echo [{"results":[{"n":2}],"success":true}]',
        'if not "%GWR%"=="ok" echo [{"results":[{"n":0}],"success":true}]',
        'exit /b 0',
        ':runsnone',
        'echo X [ERROR] no such table: bol_refresh_runs: SQLITE_ERROR [code: 7500]',
        'exit /b 1',
        ':switch',
        'if not exist "%GW_FAKE_STATE%\switch.txt" goto none',
        'set "GWS="',
        'set /p GWS=<"%GW_FAKE_STATE%\switch.txt"',
        'if "%GWS%"=="empty" goto empty',
        'if "%GWS%"=="fail" goto fail',
        'echo [{"results":[{"value":"%GWS%"}],"success":true}]',
        'exit /b 0',
        ':none',
        'echo X [ERROR] no such table: bol_refresh_meta: SQLITE_ERROR [code: 7500]',
        'exit /b 1',
        ':empty',
        'echo [{"results":[],"success":true}]',
        'exit /b 0',
        ':fail',
        'echo X [ERROR] A request to the Cloudflare API failed. [code: 7500]',
        'exit /b 1'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $bgateBin 'npx.cmd'), $bgateNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $bgateBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $bgateState
    $bgateCalls = Join-Path $bgateState 'calls.log'
    $bgateSwitch = Join-Path $bgateState 'switch.txt'
    $script:bgateRun = 0
    $script:bgateOut = ''
    function Run-BGate([string]$switchValue, [string[]]$a, [string]$runsValue = 'ok') {
        if (Test-Path -LiteralPath $bgateCalls) { Remove-Item -LiteralPath $bgateCalls -Force }
        if ($switchValue) { [System.IO.File]::WriteAllText($bgateSwitch, $switchValue) } elseif (Test-Path -LiteralPath $bgateSwitch) { Remove-Item -LiteralPath $bgateSwitch -Force }
        [System.IO.File]::WriteAllText((Join-Path $bgateState 'runs.txt'), $runsValue)
        $script:bgateRun++
        $script:bgateOut = Join-Path $work ('bolgate-out-' + $script:bgateRun)
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $bgateTool, '-Retailer', 'bol-nl', '-Site', 'hgw', '-Archive', $bgateArch, '-WorkDir', $bgateWork, '-OutDir', $script:bgateOut, '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function BGateCalls { if (Test-Path -LiteralPath $bgateCalls) { return [System.IO.File]::ReadAllText($bgateCalls) } else { return '' } }
    function BGateReport {
        $f = @(Get-ChildItem -LiteralPath $script:bgateOut -Filter 'IMPORT_BOL-NL_HGW_*.txt' -ErrorAction SilentlyContinue)
        if ($f.Count -eq 0) { return '' }
        return [System.IO.File]::ReadAllText($f[0].FullName)
    }
    $bgateSql = 'd1 execute gear-world-awin --remote --json --command "SELECT value FROM bol_refresh_meta WHERE key = ''enabled''"'
    $bgateApply = @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ BOL-NL HGW')
    try {
        Check (Test-Path -LiteralPath (Join-Path $bgateArch 'BOL_11764_NL.csv.gz')) 'bol.com gate: the synthetic bol.com file is written'
        [void](Run-BGate '0' @())
        $c = BGateCalls
        $plans = @(Get-ChildItem -LiteralPath $script:bgateOut -Recurse -Filter 'plan.json' -ErrorAction SilentlyContinue)
        Check ($plans.Count -eq 1 -and ([System.IO.File]::ReadAllText($plans[0].FullName)) -match '"hgw"\s*:\s*\{\s*"products"\s*:\s*[1-9]') 'bol.com gate: the plan has the HGW product (the fixture works)'
        Check (-not $c.Contains('bol_refresh_meta') -and -not ($c -match '--file|time-travel')) 'bol.com gate: without -Apply the switch is not needed and nothing changes'
        $code = Run-BGate '' $bgateApply
        $c = BGateCalls
        $r = BGateReport
        Check ($code -eq 16) 'bol.com gate: the refresh not set up (no table): refused, exit 16'
        Check ($c.Contains($bgateSql) -and -not ($c -match '--file|time-travel')) 'bol.com gate, no table: one read-only SELECT on gear-world-awin, nothing else'
        Check ($r.Contains('δεν έχει στηθεί ακόμα') -and $r.Contains('tools/bol-refresh-setup.ps1 -Step apply') -and $r.Contains('ΔΕΝ φορτώθηκε τίποτα')) 'bol.com gate, no table: the Greek message says the refresh setup step first'
        Check (((Run-BGate 'empty' $bgateApply) -eq 16) -and (BGateReport).Contains('δεν έχει στηθεί ακόμα') -and -not ((BGateCalls) -match '--file|time-travel')) 'bol.com gate, no switch row: refused, exit 16'
        $code = Run-BGate '0' $bgateApply
        $r = BGateReport
        Check ($code -eq 16 -and $r.Contains('ΚΛΕΙΣΤΟΣ') -and $r.Contains('-Step enable') -and $r.Contains('ΜΗΝ τον ανοίξεις') -and -not ((BGateCalls) -match '--file|time-travel')) 'bol.com gate, switch off (0): refused, exit 16, nothing loaded'
        Check (((Run-BGate 'fail' $bgateApply) -eq 16) -and (BGateReport).Contains('δεν μπόρεσα να διαβάσω') -and -not ((BGateCalls) -match '--file|time-travel')) 'bol.com gate, switch not readable: refused, exit 16'
        # Review of 6954a135: the switch on is not enough: a successful refresh run in the last 2 hours, and fresh files now.
        $code = Run-BGate '1' $bgateApply 'zero'
        $c = BGateCalls
        $r = BGateReport
        Check ($code -eq 16 -and $r.Contains('δεν έχει τρέξει ακόμα με επιτυχία τις τελευταίες 2 ώρες') -and $r.Contains('tools/bol-refresh-setup.ps1 -Step check') -and $c.Contains('FROM bol_refresh_runs WHERE ok = 1 AND ran_at BETWEEN ''') -and -not ($c -match '--file|time-travel')) 'bol.com gate, switch on but no successful refresh run in 2 hours: refused, exit 16'
        Check (((Run-BGate '1' $bgateApply 'none') -eq 16) -and (BGateReport).Contains('δεν έχει τρέξει ακόμα με επιτυχία')) 'bol.com gate, no runs table: refused, exit 16'
        $env:GW_BOL_GATE_TEST_NOW = [DateTime]::UtcNow.AddHours(13).ToString('o')
        $code = Run-BGate '1' $bgateApply 'ok'
        Remove-Item Env:\GW_BOL_GATE_TEST_NOW -ErrorAction SilentlyContinue
        Check ($code -eq 16 -and (BGateReport).Contains('παλιότερα από 12 ώρες τώρα που φορτώνονται') -and -not ((BGateCalls) -match '--file|time-travel')) 'bol.com gate: files older than 12 hours when it loads (the plan made earlier): refused, exit 16'
        $code = Run-BGate '1' $bgateApply 'ok'
        $r = BGateReport
        Check ($code -eq 4 -and $r.Contains('ΑΝΟΙΧΤΟΣ') -and $r.Contains('έτρεξε με επιτυχία') -and $r.Contains('νεότερα από 12 ώρες: ΕΝΤΑΞΕΙ') -and $r.Contains('ΥΠΕΝΘΥΜΙΣΗ: το Price Watch') -and -not $r.Contains('ΣΕ ΑΝΑΜΟΝΗ') -and $r.Contains('Δεν μπόρεσα να διαβάσω τη βάση') -and -not ((BGateCalls) -match '--file|time-travel')) 'bol.com gate, switch on, a good run, fresh files: passes, reminds of Price Watch, and the import goes on (L243: not paused) to its read-only look at the database (the fake wrangler stops it there: exit 4), nothing loaded'
        Check ($r.IndexOf('ΑΝΟΙΧΤΟΣ') -ge 0 -and $r.IndexOf('ΑΝΟΙΧΤΟΣ') -lt $r.IndexOf('Δεν μπόρεσα να διαβάσω τη βάση')) 'bol.com gate: the switch is read before anything else of the import'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 26d. The free-space rule (lessons L245; owner, 28 Nov 2026: 30 GB before every import, refresh or feed download).
Write-Host 'Free-space rule (tools/lib/disk-guard.ps1, L245)'
. (Join-Path (Join-Path (Join-Path $repo 'tools') 'lib') 'disk-guard.ps1')
$env:GW_GUARD_TEST_MIN_FREE_GB = ''
Check ((Get-GwMinFreeGb) -eq 30) 'L245: the rule is 30 GB'
$env:GW_GUARD_TEST_MIN_FREE_GB = '999999'
$dk = Test-GwFreeSpace $work
Check ((-not $dk.Ok) -and $dk.FreeGb -ge 0 -and $dk.Message.Contains('L245') -and $dk.Message.Contains('pc-disk-cleanup') -and $dk.Message.Contains('ΕΓΚΡΙΝΩ DISK CLEANUP')) 'L245: below the rule nothing starts and the report says what to do'
$dk2 = Test-GwFreeSpace (Join-Path (Join-Path $work 'no-such-folder-l245') 'sub')
Check ((-not $dk2.Ok) -and $dk2.FreeGb -ge 0) 'L245: a folder that does not exist yet is measured on the disk of its parent'
$env:GW_GUARD_TEST_MIN_FREE_GB = '0'
$dk3 = Test-GwFreeSpace $work
Check ($dk3.Ok -and $dk3.Message.Contains('ΕΝΤΑΞΕΙ') -and $dk3.Drive) 'L245: with enough space it says ΕΝΤΑΞΕΙ and names the disk'
foreach ($tool in @('legacy-import.ps1', 'legacy-refresh.ps1', 'legacy-import-batch.ps1', 'awin-feed-download.ps1', 'bol-feed-download.ps1', 'cj-feed-download.ps1',
    'daisycon-feed-download.ps1', 'adtraction-feed-download.ps1', 'linkwise-feed-download.ps1', 'rakuten-feed-download.ps1', 'tgw-cloudflare.ps1', 'bgw-cloudflare.ps1',
    'sgw-cloudflare.ps1', 'agw-cloudflare.ps1', 'pgw-cloudflare.ps1', 'zgw-cloudflare.ps1', 'vgw-cloudflare.ps1')) {
    $src = [System.IO.File]::ReadAllText((Join-Path (Join-Path $repo 'tools') $tool))
    $hasRule = $src.Contains('disk-guard.ps1') -and ($src.Contains('Test-GwFreeSpace') -or $src.Contains('Get-GwMinFreeGb'))
    Check $hasRule ('L245: ' + $tool + ' checks the free space before it imports, refreshes or downloads')
}
# End to end: below the rule the Awin download (-Apply) stops before it asks for a key or the phrase, exit 21, and says why.
$dkOut = Join-Path $work 'disk-rule-out'
$env:GW_GUARD_TEST_MIN_FREE_GB = '999999'
& $exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repo 'tools\awin-feed-download.ps1') -Apply -Archive (Join-Path $work 'disk-rule-archive') -KeyFile (Join-Path $work 'disk-rule-no-key.dat') -OutDir $dkOut -NoClipboard | Out-Null
$dkCode = $LASTEXITCODE
$env:GW_GUARD_TEST_MIN_FREE_GB = '0'
$dkRep = @(Get-ChildItem -LiteralPath $dkOut -File -Filter 'AWIN_FEED_DOWNLOAD_*.txt' -ErrorAction SilentlyContinue)
Check ($dkCode -eq 21 -and $dkRep.Count -eq 1 -and ([System.IO.File]::ReadAllText($dkRep[0].FullName)).Contains('L245')) 'L245: the Awin download stops below the rule (exit 21) with the reason in its report'
# The import batch takes the same rule by default (-MinFreeMb not given): below it, exit 6 before any pair runs.
$dkBatchOut = Join-Path $work 'disk-rule-batch'
$env:GW_GUARD_TEST_MIN_FREE_GB = '999999'
& $exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $repo 'tools\legacy-import-batch.ps1') -Pairs 'joybuy:wgw' -OutDir $dkBatchOut -NoClipboard | Out-Null
$dkBatchCode = $LASTEXITCODE
$env:GW_GUARD_TEST_MIN_FREE_GB = '0'
$dkBatchRep = @(Get-ChildItem -LiteralPath $dkBatchOut -File -Filter 'IMPORT_BATCH_*.txt' -ErrorAction SilentlyContinue)
Check ($dkBatchCode -eq 6 -and $dkBatchRep.Count -eq 1 -and ([System.IO.File]::ReadAllText($dkBatchRep[0].FullName)).Contains('L245')) 'L245: the import batch stops below the rule by default (exit 6), even for the dry run'

# 26c. The bol.com gate on its own (re-review of 51a8b88): a plan WITH bol.com products but no download time (an older
# plan.json or bol.txt) is refused; a plan with none to load needs no time. A child PowerShell with a fake Say and
# Invoke-Wrangler (switch on, a good run), so it runs anywhere.
Write-Host 'bol.com gate (tools/lib/bol-guard.ps1 on its own)'
$bgUnit = Join-Path $work 'bolgate-unit'
New-Item -ItemType Directory -Path $bgUnit -Force | Out-Null
[System.IO.File]::WriteAllText((Join-Path $bgUnit 'bol.txt'), "bol.com sources in this plan: 43646`nbol.com products: 2`n")
$bgScript = @(
    ('$lib = ''{0}''' -f (Join-Path (Join-Path (Join-Path $repo 'tools') 'lib') 'bol-guard.ps1')),
    ('$plan = ''{0}''' -f $bgUnit),
    '$global:Said = New-Object System.Collections.Generic.List[string]',
    'function Say([string]$text, [string]$color = '''') { $global:Said.Add($text) }',
    'function Invoke-Wrangler([string]$Folder, [string]$Arguments, [switch]$NonInteractive, [switch]$Retry) {',
    '    if ($Arguments -match ''bol_refresh_runs'') { return @{ code = 0; text = ''[{"results":[{"n":1}],"success":true}]'' } }',
    '    return @{ code = 0; text = ''[{"results":[{"value":"1"}],"success":true}]'' }',
    '}',
    '. $lib',
    '$fresh = [DateTime]::UtcNow.AddHours(-1).ToString(''yyyy-MM-dd HH:mm:ss'', [Globalization.CultureInfo]::InvariantCulture)',
    '$r1 = Test-BolImportGate ''x'' -OldestDownload '''' -BolRows 3',
    '$t1 = [int](($global:Said -join " ").Contains(''bol-feed-download.ps1 -Step download), '' + [char]0x03BC + [char]0x03B5 + [char]0x03C4 + [char]0x03AC))',
    '$r2 = Test-BolImportGate ''x'' -OldestDownload '''' -BolRows 0',
    '$r3 = Test-BolImportGate ''x'' -NonInteractive -OldestDownload $fresh -BolRows 3',
    '$r4 = Test-BolImportGate ''x'' -OldestDownload ''''',
    '$r5 = Test-BolImportGate ''x'' -NonInteractive -OldestDownload (Get-BolPlanStamp $plan) -BolRows (Get-BolPlanCount $plan)',
    'Write-Output (''GATE R1={0};R2={1};R3={2};R4={3};R5={4};S=[{5}];C={6};T1={7}'' -f $r1, $r2, $r3, $r4, $r5, (Get-BolPlanStamp $plan), (Get-BolPlanCount $plan), $t1)'
) -join "`r`n"
$bgFile = Join-Path $bgUnit 'gate-unit.ps1'
[System.IO.File]::WriteAllText($bgFile, $bgScript + "`r`n", (New-Object System.Text.UTF8Encoding($true)))
$bgOut = (@(& $exe -NoProfile -ExecutionPolicy Bypass -File $bgFile) | ForEach-Object { "$_" }) -join "`n"
Check ($bgOut.Contains('GATE R1=False;R2=True;R3=True;R4=False;R5=False;S=[];C=2;T1=1')) ('bol.com gate: bol.com products without a download time are refused (an old bol.txt too), none to load needs none (' + $bgOut.Trim() + ')')

# 27. yadore.ps1 (Yadore, lessons L235) with a fake wrangler (Windows only): the key goes to the 13 Workers only through
# wrangler's input (never a command line or the report), one phrase per step, the undo in the report, off and pause.
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'yadore.ps1 (fake wrangler)'
    $ydTool = Join-Path (Join-Path $repo 'tools') 'yadore.ps1'
    $ydHome = Join-Path $work 'yd-home'
    $ydState = Join-Path $work 'yd-state'
    $ydBin = Join-Path $work 'yd-bin'
    $ydOut = Join-Path $ydHome 'gear-world-reports'
    New-Item -ItemType Directory -Path $ydState, $ydBin -Force | Out-Null
    $ydNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\npx.log"',
        'if "%3"=="whoami" goto whoami',
        'if "%3 %4"=="secret list" goto list',
        'if "%3 %4"=="secret bulk" goto bulk',
        'if "%3 %4"=="secret delete" goto del',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'echo You are logged in with an API Token, associated with the email test@example.com.',
        'exit /b 0',
        ':list',
        'echo [{"name":"OTHER_SECRET","type":"secret_text"}',
        'if exist "%GW_FAKE_STATE%\%6.key" echo ,{"name":"YADORE_API_KEY","type":"secret_text"}',
        'if exist "%GW_FAKE_STATE%\%6.pause" echo ,{"name":"YADORE_PAUSE","type":"secret_text"}',
        'echo ]',
        'exit /b 0',
        ':bulk',
        'if exist "%GW_FAKE_STATE%\fail-bulk-%6.flag" exit /b 1',
        'findstr "^" > "%GW_FAKE_STATE%\%6.bulk"',
        'findstr /C:"YADORE_API_KEY" "%GW_FAKE_STATE%\%6.bulk" >nul && type nul > "%GW_FAKE_STATE%\%6.key"',
        'findstr /C:"YADORE_PAUSE" "%GW_FAKE_STATE%\%6.bulk" >nul && type nul > "%GW_FAKE_STATE%\%6.pause"',
        'echo Success! Uploaded 1 secret',
        'exit /b 0',
        ':del',
        'if "%5"=="YADORE_API_KEY" del "%GW_FAKE_STATE%\%7.key" 2>nul',
        'if "%5"=="YADORE_PAUSE" del "%GW_FAKE_STATE%\%7.pause" 2>nul',
        'echo Success! Deleted secret %5',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $ydBin 'npx.cmd'), $ydNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $ydLog = Join-Path $ydState 'npx.log'
    $ydKey = 'yd-test-key-0123456789abcdef'
    $env:GW_FAKE_STATE = $ydState
    $env:GW_T_YADORE_API_KEY = $ydKey
    $env:GW_TEST_YADORE_API = '{"ok":true,"markets":["gr","ie","uk"],"lines":["ok"]}'
    $env:GW_TEST_YADORE_VERSION = ('cd' * 20)
    $ydOldPath = $env:PATH
    $env:PATH = $ydBin + ';' + $ydOldPath
    $ydWorkers = @('construction-gear-uk', 'garden-gear-world', 'home-gear-world', 'kids-gear-world', 'mens-gear-world', 'womens-gear-world', 'car-gear-world', 'biker-gear-world', 'technology-gear-world', 'travel-gear-world', 'sporty-gear-world', 'gaming-gear-world', 'pets-gear-world')
    function Run-YD([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $ydTool, '-PcHome', $ydHome, '-SkipInstall', '-NoClipboard', '-SecretEnvPrefix', 'GW_T_') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function YDLast([string]$filter) {
        $f = @(Get-ChildItem -LiteralPath $ydOut -Filter $filter -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($f.Count -eq 0) { return '' }
        return [System.IO.File]::ReadAllText($f[0].FullName)
    }
    function YDLog { if (Test-Path -LiteralPath $ydLog) { return [System.IO.File]::ReadAllText($ydLog) } else { return '' } }
    function YDCount([string]$ext) { return @(Get-ChildItem -LiteralPath $ydState -Filter ('*.' + $ext) -ErrorAction SilentlyContinue).Count }
    try {
        Check ((Run-YD @('-Step', 'keys')) -eq 0 -and (YDCount 'key') -eq 0 -and -not ((YDLog) -match 'secret bulk')) 'yadore keys without -Apply: the plan only, no secret set'
        $r = YDLast 'YADORE_KEYS_*.txt'
        Check ($r.Contains('ΕΓΚΡΙΝΩ YADORE ΚΛΕΙΔΙ') -and $r.Contains('-Step off') -and $r.Contains('TGW technology-gear-world') -and $r.Contains('YADORE_API_KEY=όχι') -and -not $r.Contains($ydKey)) 'yadore keys plan: the phrase, the undo, the 13 Workers and what they have; never the key'
        Check ((Run-YD @('-Step', 'keys', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ YADORE OFF')) -eq 1 -and (YDCount 'key') -eq 0) 'yadore keys with another step''s phrase: nothing changes'
        Check ((Run-YD @('-Step', 'keys', '-Apply', '-Approve', 'egkrino yadore kleidi')) -eq 1) 'yadore keys: a Latin phrase other than EGKRINO + the Greek words is refused'
        Check ((Run-YD @('-Step', 'keys', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ YADORE ΚΛΕΙΔΙ')) -eq 0 -and (YDCount 'key') -eq 13) 'yadore keys with the phrase: the secret on the 13 Workers'
        $log = YDLog
        Check (-not $log.Contains($ydKey) -and @($ydWorkers | Where-Object { -not $log.Contains('secret bulk --name ' + $_) }).Count -eq 0) 'yadore keys: every Worker through secret bulk, the key never on a command line'
        $b = [System.IO.File]::ReadAllText((Join-Path $ydState 'pets-gear-world.bulk'))
        Check ($b.Contains('"YADORE_API_KEY"') -and $b.Contains($ydKey)) 'yadore keys: the key went through wrangler''s input'
        $r = YDLast 'YADORE_KEYS_*.txt'
        Check ($r.Contains('ΕΤΟΙΜΟ') -and $r.Contains('ίδια έκδοση') -and $r.Contains('-Step off -Apply') -and -not $r.Contains($ydKey)) 'yadore keys report: ready, the same code version, the undo, never the key'
        Check ((Run-YD @('-Step', 'pause', '-Stores', 'Alpha.gr, https://www.beta.gr/x', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ YADORE ΠΑΥΣΗ')) -eq 0 -and (YDCount 'pause') -eq 13) 'yadore pause: the secret YADORE_PAUSE on the 13 Workers'
        Check ((YDLast 'YADORE_PAUSE_*.txt').Contains('-Step pause -Clear -Apply')) 'yadore pause: the first pause gives -Clear as its undo (never an empty -Stores)'
        Check (([System.IO.File]::ReadAllText((Join-Path $ydState 'home-gear-world.bulk'))).Contains('"YADORE_PAUSE":"alpha.gr,beta.gr"')) 'yadore pause: store names cleaned (lower case, no www, no address)'
        # A name with spaces stays one name, Greek letters reach wrangler as \uXXXX (PS 5.1 pipes ASCII), the list before is shown.
        $ydGreek = 'Tsakiris  Mallas GR, ' + [string][char]0x0386 + [string][char]0x03BB + [string][char]0x03C6 + [string][char]0x03B1 + '.gr, B&B Toys (UK)'
        Check ((Run-YD @('-Step', 'pause', '-Stores', $ydGreek, '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ YADORE ΠΑΥΣΗ')) -eq 0) 'yadore pause: names with spaces and Greek letters'
        $b = [System.IO.File]::ReadAllText((Join-Path $ydState 'kids-gear-world.bulk'))
        Check ($b.Contains('"YADORE_PAUSE":"tsakiris mallas gr,\u03ac\u03bb\u03c6\u03b1.gr,b&b toys (uk)"')) ('yadore pause: one name with its spaces, Greek letters as \u escapes, & and brackets kept (' + $b.Trim() + ')')
        $r = YDLast 'YADORE_PAUSE_*.txt'
        Check ($r.Contains('alpha.gr,beta.gr') -and $r.Contains('-Stores ''alpha.gr,beta.gr''')) 'yadore pause: the report shows the list before and the undo with it'
        $pf = Join-Path (Join-Path $ydHome 'gear-world-secrets') 'yadore-pause.txt'
        Check ((Test-Path -LiteralPath $pf) -and ([System.IO.File]::ReadAllText($pf, [System.Text.Encoding]::UTF8)).StartsWith('tsakiris mallas gr,')) 'yadore pause: the new list kept on this PC'
        Check ((Run-YD @('-Step', 'pause', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ YADORE ΠΑΥΣΗ')) -eq 2 -and (YDCount 'pause') -eq 13) 'yadore pause without -Stores or -Clear: refused, nothing changes'
        Check ((Run-YD @('-Step', 'pause', '-Clear', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ YADORE ΠΑΥΣΗ')) -eq 0 -and (YDCount 'pause') -eq 0) 'yadore pause -Clear: the pause secret is deleted'
        Write-Utf8 (Join-Path $ydState 'fail-bulk-mens-gear-world.flag') 'x'
        Remove-Item -LiteralPath (Join-Path $ydState 'mens-gear-world.key') -Force
        Check ((Run-YD @('-Step', 'keys', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ YADORE ΚΛΕΙΔΙ')) -eq 7) 'yadore keys: a failing Worker stops the run (exit 7)'
        Check ((YDLast 'YADORE_KEYS_*.txt').Contains('Έγιναν ήδη: CGW, GGW, HGW, KGW')) 'yadore keys: the report says which Workers were done before the failure'
        Remove-Item -LiteralPath (Join-Path $ydState 'fail-bulk-mens-gear-world.flag') -Force
        Check ((Run-YD @('-Step', 'off', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ YADORE OFF')) -eq 0 -and (YDCount 'key') -eq 0) 'yadore off: the key deleted from every Worker that had it'
        Check ((YDLog).Contains('secret delete YADORE_API_KEY --name pets-gear-world') -and (YDLast 'YADORE_OFF_*.txt').Contains('mens-gear-world: δεν είχε το secret')) 'yadore off: through wrangler secret delete; a Worker without it is left alone'
        Check ((Run-YD @('-Step', 'keys', '-Sites', 'tgw,pgw', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ YADORE ΚΛΕΙΔΙ')) -eq 0 -and (YDCount 'key') -eq 2) 'yadore keys -Sites: only those sites'
        Check ((Run-YD @('-Step', 'keys', '-Sites', 'xyz')) -eq 2) 'yadore: unknown site letters refused'
        $ydKeysBefore = YDCount 'key'
        Check ((Run-YD @('-Step', 'plan', '-Market', 'de')) -eq 2 -and (YDCount 'key') -eq $ydKeysBefore) 'yadore -Market: only gr or uk (30 Nov 2026), another market is refused before anything runs'
        $env:GW_T_YADORE_API_KEY = ''
        Check ((Run-YD @('-Step', 'report')) -eq 1) 'yadore report without a key on this PC: stops (exit 1), asks for -Step plan first'
        Check ((Run-YD @('-Step', 'keys', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ YADORE ΚΛΕΙΔΙ')) -eq 1) 'yadore keys without a key on this PC: nothing changes'
    } finally {
        $env:PATH = $ydOldPath
        foreach ($n in @('GW_FAKE_STATE', 'GW_T_YADORE_API_KEY', 'GW_TEST_YADORE_API', 'GW_TEST_YADORE_VERSION')) { Remove-Item ('Env:\' + $n) -ErrorAction SilentlyContinue }
    }
}

# 28. kelkoo.ps1 (Kelkoo in the Yadore box, lessons L276) with a fake wrangler (Windows only): the token goes to the 13
# Workers only through wrangler's input (never a command line or the report), tested first, one phrase per step, the undo.
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'kelkoo.ps1 (fake wrangler)'
    $kkTool = Join-Path (Join-Path $repo 'tools') 'kelkoo.ps1'
    $kkHome = Join-Path $work 'kk-home'
    $kkState = Join-Path $work 'kk-state'
    $kkBin = Join-Path $work 'kk-bin'
    $kkOut = Join-Path $kkHome 'gear-world-reports'
    New-Item -ItemType Directory -Path $kkState, $kkBin -Force | Out-Null
    $kkNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\npx.log"',
        'if "%3"=="whoami" goto whoami',
        'if "%3 %4"=="secret list" goto list',
        'if "%3 %4"=="secret bulk" goto bulk',
        'if "%3 %4"=="secret delete" goto del',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':whoami',
        'echo You are logged in with an API Token, associated with the email test@example.com.',
        'exit /b 0',
        ':list',
        'echo [{"name":"YADORE_API_KEY","type":"secret_text"}',
        'if exist "%GW_FAKE_STATE%\%6.key" echo ,{"name":"KELKOO_API_KEY","type":"secret_text"}',
        'if exist "%GW_FAKE_STATE%\%6.pause" echo ,{"name":"KELKOO_PAUSE","type":"secret_text"}',
        'echo ]',
        'exit /b 0',
        ':bulk',
        'findstr "^" > "%GW_FAKE_STATE%\%6.bulk"',
        'findstr /C:"KELKOO_API_KEY" "%GW_FAKE_STATE%\%6.bulk" >nul && type nul > "%GW_FAKE_STATE%\%6.key"',
        'findstr /C:"KELKOO_PAUSE" "%GW_FAKE_STATE%\%6.bulk" >nul && type nul > "%GW_FAKE_STATE%\%6.pause"',
        'echo Success! Uploaded 1 secret',
        'exit /b 0',
        ':del',
        'if "%5"=="KELKOO_API_KEY" del "%GW_FAKE_STATE%\%7.key" 2>nul',
        'if "%5"=="KELKOO_PAUSE" del "%GW_FAKE_STATE%\%7.pause" 2>nul',
        'echo Success! Deleted secret %5',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $kkBin 'npx.cmd'), $kkNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $kkLog = Join-Path $kkState 'npx.log'
    $kkKey = 'kk-test-token-0123456789abcdef'
    $env:GW_FAKE_STATE = $kkState
    $env:GW_T_KELKOO_API_KEY = $kkKey
    $env:GW_TEST_KELKOO_API = '{"ok":true,"countries":["gr","uk"],"lines":["Kelkoo ok"]}'
    $env:GW_TEST_KELKOO_VERSION = ('ef' * 20)
    $kkOldPath = $env:PATH
    $env:PATH = $kkBin + ';' + $kkOldPath
    $kkWorkers = @('construction-gear-uk', 'garden-gear-world', 'home-gear-world', 'kids-gear-world', 'mens-gear-world', 'womens-gear-world', 'car-gear-world', 'biker-gear-world', 'technology-gear-world', 'travel-gear-world', 'sporty-gear-world', 'gaming-gear-world', 'pets-gear-world')
    function Run-KK([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $kkTool, '-PcHome', $kkHome, '-SkipInstall', '-NoClipboard', '-SecretEnvPrefix', 'GW_T_') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function KKLast([string]$filter) {
        $f = @(Get-ChildItem -LiteralPath $kkOut -Filter $filter -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($f.Count -eq 0) { return '' }
        return [System.IO.File]::ReadAllText($f[0].FullName)
    }
    function KKLog { if (Test-Path -LiteralPath $kkLog) { return [System.IO.File]::ReadAllText($kkLog) } else { return '' } }
    function KKCount([string]$ext) { return @(Get-ChildItem -LiteralPath $kkState -Filter ('*.' + $ext) -ErrorAction SilentlyContinue).Count }
    try {
        Check ((Run-KK @('-Step', 'test')) -eq 0 -and -not ((KKLog) -match 'secret')) 'kelkoo test: read-only, the token tested, no Cloudflare call'
        Check ((KKLast 'KELKOO_TEST_*.txt').Contains('Kelkoo ok') -and -not (KKLast 'KELKOO_TEST_*.txt').Contains($kkKey)) 'kelkoo test report: Kelkoo''s answer, never the token'
        Check ((Run-KK @('-Step', 'keys')) -eq 0 -and (KKCount 'key') -eq 0 -and -not ((KKLog) -match 'secret bulk')) 'kelkoo keys without -Apply: the plan only, no secret set'
        $r = KKLast 'KELKOO_KEYS_*.txt'
        Check ($r.Contains('ΕΓΚΡΙΝΩ KELKOO ΚΛΕΙΔΙ') -and $r.Contains('-Step off') -and $r.Contains('TGW technology-gear-world') -and $r.Contains('KELKOO_API_KEY=όχι') -and -not $r.Contains($kkKey)) 'kelkoo keys plan: the phrase, the undo, the 13 Workers and what they have; never the token'
        Check ((Run-KK @('-Step', 'keys', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ YADORE ΚΛΕΙΔΙ')) -eq 1 -and (KKCount 'key') -eq 0) 'kelkoo keys with Yadore''s phrase: nothing changes'
        Check ((Run-KK @('-Step', 'keys', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ KELKOO ΚΛΕΙΔΙ')) -eq 0 -and (KKCount 'key') -eq 13) 'kelkoo keys with the phrase: the secret on the 13 Workers'
        $log = KKLog
        Check (-not $log.Contains($kkKey) -and @($kkWorkers | Where-Object { -not $log.Contains('secret bulk --name ' + $_) }).Count -eq 0) 'kelkoo keys: every Worker through secret bulk, the token never on a command line'
        $b = [System.IO.File]::ReadAllText((Join-Path $kkState 'pets-gear-world.bulk'))
        Check ($b.Contains('"KELKOO_API_KEY"') -and $b.Contains($kkKey)) 'kelkoo keys: the token went through wrangler''s input'
        $r = KKLast 'KELKOO_KEYS_*.txt'
        Check ($r.Contains('ΕΤΟΙΜΟ') -and $r.Contains('ίδια έκδοση') -and $r.Contains('-Step off -Apply') -and -not $r.Contains($kkKey)) 'kelkoo keys report: ready, the same code version, the undo, never the token'
        Check ((Run-KK @('-Step', 'pause', '-Stores', 'Delta GR, https://www.epsilon.gr/x', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ KELKOO ΠΑΥΣΗ')) -eq 0 -and (KKCount 'pause') -eq 13) 'kelkoo pause: the secret KELKOO_PAUSE on the 13 Workers'
        Check (([System.IO.File]::ReadAllText((Join-Path $kkState 'home-gear-world.bulk'))).Contains('"KELKOO_PAUSE":"delta gr,epsilon.gr"')) 'kelkoo pause: store names cleaned'
        Check ((Run-KK @('-Step', 'pause', '-Clear', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ KELKOO ΠΑΥΣΗ')) -eq 0 -and (KKCount 'pause') -eq 0) 'kelkoo pause -Clear: the pause secret is deleted'
        Check ((Run-KK @('-Step', 'off', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ KELKOO OFF')) -eq 0 -and (KKCount 'key') -eq 0) 'kelkoo off: the token deleted from every Worker'
        Check ((KKLog).Contains('secret delete KELKOO_API_KEY --name pets-gear-world') -and -not (KKLog).Contains('secret delete YADORE')) 'kelkoo off: only Kelkoo''s secret, never Yadore''s'
        $env:GW_TEST_KELKOO_API = '{"ok":false,"lines":["401"]}'
        Check ((Run-KK @('-Step', 'keys', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ KELKOO ΚΛΕΙΔΙ')) -eq 5 -and (KKCount 'key') -eq 0) 'kelkoo keys: a token Kelkoo refuses goes nowhere (exit 5)'
        $env:GW_TEST_KELKOO_API = '{"ok":true,"countries":["gr"],"lines":["Kelkoo ok"]}'
        $env:GW_TEST_KELKOO_CHECK = '{"ok":true,"lines":["Σελίδες: 4, με πλαίσιο: 4 (από αυτές με Kelkoo: 3), με πρόβλημα: 0."]}'
        Check ((Run-KK @('-Step', 'check')) -eq 0 -and (KKLast 'KELKOO_CHECK_*.txt').Contains('με Kelkoo: 3')) 'kelkoo check: read-only, the live check''s lines in the report'
        $kkRep = 'kk-report-token-0123456789abcdef'
        $env:GW_T_KELKOO_REPORT_KEY = $kkRep
        $env:GW_TEST_KELKOO_REPORT = '{"ok":true,"lines":["Αναφορά Kelkoo 2026-12-02 – 2026-12-08","  TGW Technology: κλικ 40"]}'
        $kkLogBefore = KKLog
        Check ((Run-KK @('-Step', 'report')) -eq 0 -and (KKLog) -eq $kkLogBefore) 'kelkoo report: read-only, no Cloudflare call'
        $r = KKLast 'KELKOO_REPORT_*.txt'
        Check ($r.Contains('TGW Technology: κλικ 40') -and $r.Contains('ΕΝΤΑΞΕΙ') -and -not $r.Contains($kkRep) -and -not $r.Contains($kkKey)) 'kelkoo report: Kelkoo''s lines in the report, never a token'
        $env:GW_TEST_KELKOO_REPORT = '{"ok":false,"lines":["Αναφορά Kelkoo: 403"]}'
        Check ((Run-KK @('-Step', 'report')) -eq 5) 'kelkoo report: a token without the Reporting scope stops (exit 5)'
        $env:GW_T_KELKOO_REPORT_KEY = ''
        Check ((Run-KK @('-Step', 'report')) -eq 1) 'kelkoo report without its own token stops: never the Shopping API token'
        Check ((Run-KK @('-Step', 'keys', '-Sites', 'xyz')) -eq 2) 'kelkoo: unknown site letters refused'
        $env:GW_T_KELKOO_API_KEY = ''
        Check ((Run-KK @('-Step', 'keys', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ KELKOO ΚΛΕΙΔΙ')) -eq 1 -and (KKCount 'key') -eq 0) 'kelkoo keys without a token: nothing changes'
    } finally {
        $env:PATH = $kkOldPath
        foreach ($n in @('GW_FAKE_STATE', 'GW_T_KELKOO_API_KEY', 'GW_TEST_KELKOO_API', 'GW_TEST_KELKOO_VERSION', 'GW_TEST_KELKOO_CHECK', 'GW_T_KELKOO_REPORT_KEY', 'GW_TEST_KELKOO_REPORT')) { Remove-Item ('Env:\' + $n) -ErrorAction SilentlyContinue }
    }
}

# 60. seo-index.ps1 (the index allowlist of the 13 sites, chat 1, 11 Dec 2026) with a fake wrangler (Windows only). The fake
#     answers MAX(id) with 30, the "old" SELECT of mens-gear-world with 4 rows (one of a shop that does not deliver to the
#     UK) and every other SELECT with no rows, so MGW gets 3 products and the 12 others the mark 0 (one row).
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'seo-index.ps1 (fake wrangler)'
    $siTool = Join-Path (Join-Path $repo 'tools') 'seo-index.ps1'
    $siRunner = Join-Path (Join-Path $repo 'tools') 'gw-run.ps1'
    $siState = Join-Path $work 'si-state'
    $siBin = Join-Path $work 'si-bin'
    $siWork = Join-Path $work 'si-work'
    $siOut = Join-Path $work 'si-out'
    New-Item -ItemType Directory -Path $siState, $siBin -Force | Out-Null
    $siBookmark = '00000085-0000024c-00004c6d-' + [guid]::NewGuid().ToString('N')
    function SI-Row([int]$id, [string]$retailer) { return '{"id":' + $id + ',"retailer":"' + $retailer + '","mpid":"SI-' + $id + '","apid":"' + $id + '","first_seen":"2026-10-01 10:00:00","last_seen":"2099-01-01 00:00:00","q":"old"}' }
    Write-Utf8 (Join-Path $siState 'max.json') '[{"results":[{"m":30}],"success":true}]'
    Write-Utf8 (Join-Path $siState 'old-mgw.json') ('[{"results":[' + ((@((SI-Row 1 'Finediam'), (SI-Row 2 'Finediam'), (SI-Row 3 'Joybuy UK'), (SI-Row 4 'TEMU'))) -join ',') + '],"success":true}]')
    Write-Utf8 (Join-Path $siState 'none.json') '[{"results":[],"success":true}]'
    Write-Utf8 (Join-Path $siState 'tables-had.json') '[{"results":[{"name":"seo_index"}],"success":true}]'
    Write-Utf8 (Join-Path $siState 'tables-after.json') '[{"results":[{"name":"seo_index"},{"name":"seo_index_prev"}],"success":true}]'
    Write-Utf8 (Join-Path $siState 'count3.json') '[{"results":[{"n":3}],"success":true}]'
    Write-Utf8 (Join-Path $siState 'count1.json') '[{"results":[{"n":1}],"success":true}]'
    Write-Utf8 (Join-Path $siState 'count2.json') '[{"results":[{"n":2}],"success":true}]'
    Write-Utf8 (Join-Path $siState 'status.json') '[{"results":[{"n":3,"added":"2026-12-11 12:00:00","zero":0}],"success":true}]'
    $siNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /L /C:"--file" >nul && goto file',
        'echo %* | findstr /L /C:"time-travel info" >nul && goto ttinfo',
        'echo %* | findstr /L /C:"MAX(id)" >nul && goto max',
        'echo %* | findstr /L /C:"''old'' AS q" >nul && goto old',
        'echo %* | findstr /L /C:"''gsc'' AS q" >nul && goto none',
        'echo %* | findstr /L /C:"sqlite_master" >nul && goto tables',
        'echo %* | findstr /L /C:"MAX(added_at)" >nul && goto status',
        'echo %* | findstr /L /C:"COUNT(*) AS n FROM seo_index" >nul && goto count',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':file',
        'echo %* | findstr /L /C:"-fill.sql" >nul && if exist "%GW_FAKE_STATE%\fillfail.flag" exit /b 1',
        'echo %* | findstr /L /C:"-swap" >nul && echo done> "%GW_FAKE_STATE%\swapped.flag"',
        'echo Executed 1 command.',
        'exit /b 0',
        ':ttinfo',
        'if exist "%GW_FAKE_STATE%\nott.flag" goto ttnone',
        ('echo The current bookmark is ' + $siBookmark),
        'exit /b 0',
        ':ttnone',
        'echo X [ERROR] Time Travel is not available.',
        'exit /b 1',
        ':max',
        'type "%GW_FAKE_STATE%\max.json"',
        'exit /b 0',
        ':old',
        'echo %* | findstr /L /C:" mens-gear-world " >nul && goto oldmgw',
        'type "%GW_FAKE_STATE%\none.json"',
        'exit /b 0',
        ':oldmgw',
        'type "%GW_FAKE_STATE%\old-mgw.json"',
        'exit /b 0',
        ':none',
        'type "%GW_FAKE_STATE%\none.json"',
        'exit /b 0',
        ':tables',
        'if exist "%GW_FAKE_STATE%\swapped.flag" goto tablesafter',
        'if exist "%GW_FAKE_STATE%\hadlist.flag" goto tableshad',
        'type "%GW_FAKE_STATE%\none.json"',
        'exit /b 0',
        ':tablesafter',
        'type "%GW_FAKE_STATE%\tables-after.json"',
        'exit /b 0',
        ':tableshad',
        'type "%GW_FAKE_STATE%\tables-had.json"',
        'exit /b 0',
        ':status',
        'type "%GW_FAKE_STATE%\status.json"',
        'exit /b 0',
        ':count',
        'if exist "%GW_FAKE_STATE%\badcount.flag" goto count2',
        'echo %* | findstr /L /C:" mens-gear-world " >nul && goto count3',
        'type "%GW_FAKE_STATE%\count1.json"',
        'exit /b 0',
        ':count2',
        'type "%GW_FAKE_STATE%\count2.json"',
        'exit /b 0',
        ':count3',
        'type "%GW_FAKE_STATE%\count3.json"',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $siBin 'npx.cmd'), $siNpx + "`r`n", [System.Text.Encoding]::ASCII)
    $siOldPath = $env:PATH
    $env:PATH = $siBin + ';' + $siOldPath
    $env:GW_FAKE_STATE = $siState
    # The sites' /api/stats (how many products the UK view shows) without the network.
    $env:GW_TEST_SEO_STATS = '1000'
    $siCalls = Join-Path $siState 'calls.log'
    function Run-SI([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $siTool, '-WorkDir', $siWork, '-OutDir', $siOut, '-SkipInstall', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function SICalls { if (Test-Path -LiteralPath $siCalls) { return [System.IO.File]::ReadAllText($siCalls) } else { return '' } }
    function SIReset { Remove-Item -LiteralPath $siCalls -Force -ErrorAction SilentlyContinue }
    function SIFlag([string]$name, [bool]$on) { $f = Join-Path $siState $name; if ($on) { Write-Utf8 $f 'x' } else { Remove-Item -LiteralPath $f -Force -ErrorAction SilentlyContinue } }
    function SILast([string]$filter) {
        $f = @(Get-ChildItem -LiteralPath $siOut -Filter $filter -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($f.Count -eq 0) { return '' }
        return [System.IO.File]::ReadAllText($f[0].FullName)
    }
    function SIPlanSql([string]$name) {
        $d = @(Get-ChildItem -LiteralPath (Join-Path $siWork 'plans') -Directory | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($d.Count -eq 0) { return '' }
        $f = Join-Path (Join-Path $d[0].FullName 'sql') $name
        if (-not (Test-Path -LiteralPath $f)) { return '' }
        return [System.IO.File]::ReadAllText($f)
    }
    try {
        # Plan: read-only, the 13 databases read, the phrase for all of them in the report.
        Check ((Run-SI @()) -eq 0) 'seo index plan: exit 0'
        $c = SICalls
        Check ((@([regex]::Matches($c, 'MAX\(id\)')).Count -eq 13) -and -not ($c -match '--file|time-travel') -and ($c -match "mens-gear-world --remote --json --command `"SELECT id, retailer, merchant_product_id AS mpid") -and ($c -match 'construction-gear-customers') -and ($c -match 'pets-gear-world')) 'seo index plan: only SELECTs, all 13 databases (the home rule needs them)'
        Check (-not ($c -match "--command `"[^`"]*[<>]")) 'seo index plan: no < or > on a cmd line (BETWEEN only)'
        $r = SILast 'SEO_INDEX_PLAN_*.txt'
        Check ($r.Contains('ΕΓΚΡΙΝΩ SEO INDEX ALL') -and $r.Contains('MGW: 3 προϊόντα στη λίστα από 1000 ορατά στο ΗΒ σήμερα') -and $r.Contains('1 όχι για το ΗΒ') -and $r.Contains('CGW: 0 προϊόντα') -and $r.Contains('ΚΑΝΕΝΑ προϊόν') -and $r.Contains('δεν άλλαξε τίποτα')) 'seo index plan: per site the list and why, the phrase, nothing changed'
        $fillM = SIPlanSql 'mgw-fill.sql'
        Check ($fillM.Contains('CREATE TABLE seo_index_next (product_id INTEGER PRIMARY KEY') -and $fillM.Contains("(1, 'old', '") -and $fillM.Contains("(3, 'old', '") -and -not $fillM.Contains("(4, 'old'")) 'seo index plan: the MGW fill file has its 3 products, not the one hidden from the UK'
        Check ((SIPlanSql 'cgw-fill.sql').Contains("(0, 'none', '")) 'seo index plan: a site with no product gets the mark 0'
        Check ((Run-SI @('-Before', '15/11/2026')) -eq 2) 'seo index: a bad -Before is refused'
        Check ((Run-SI @('-Only', 'xgw')) -eq 2) 'seo index: an unknown site in -Only is refused'
        Check ((Run-SI @('-Step', 'nothing')) -eq 2) 'seo index: an unknown -Step is refused'
        SIReset
        Check ((Run-SI @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ SEO INDEX MGW')) -eq 1 -and -not ((SICalls) -match '--file|time-travel')) 'seo index apply (13 sites) with the one-site phrase: nothing changes'
        SIReset
        Check ((Run-SI @('-Only', 'mgw', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ SEO INDEX ALL')) -eq 1 -and -not ((SICalls) -match '--file|time-travel')) 'seo index apply -Only mgw with the ALL phrase: nothing changes'
        # No restore point: nothing changes.
        SIFlag 'nott.flag' $true
        SIReset
        Check ((Run-SI @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ SEO INDEX ALL')) -eq 11 -and -not ((SICalls) -match '--file')) 'seo index apply without a restore point: stops, nothing changes'
        SIFlag 'nott.flag' $false
        # The fill of the first site fails: no swap anywhere, and every restore point was taken first.
        SIFlag 'fillfail.flag' $true
        SIReset
        Check ((Run-SI @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ SEO INDEX ALL')) -eq 12) 'seo index apply: a failed fill stops (exit 12)'
        $c = SICalls
        $iFile = $c.IndexOf('--file')
        Check ((@([regex]::Matches($c, 'time-travel info')).Count -eq 13) -and $iFile -gt $c.LastIndexOf('time-travel info') -and -not ($c -match '-swap')) 'seo index apply: the 13 restore points before any change; no swap after a failed fill'
        SIFlag 'fillfail.flag' $false
        # The copy has the wrong number of rows: no swap.
        SIFlag 'badcount.flag' $true
        SIReset
        Check ((Run-SI @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ SEO INDEX ALL')) -eq 12 -and -not ((SICalls) -match '-swap')) 'seo index apply: a wrong count in the copy stops before the swap'
        SIFlag 'badcount.flag' $false
        # All 13 with the phrase in small letters with accents.
        SIReset
        Check ((Run-SI @('-Apply', '-Approve', 'Εγκρίνω seo index all')) -eq 0) 'seo index apply (13 sites, one phrase): exit 0'
        $c = SICalls
        Check ((@([regex]::Matches($c, '-fill\.sql')).Count -eq 13) -and (@([regex]::Matches($c, '-swap-first\.sql')).Count -eq 13) -and ($c.IndexOf('--file') -gt $c.LastIndexOf('time-travel info'))) 'seo index apply: 13 restore points first, then per site the copy and the swap'
        Check (($c -match 'mens-gear-world --remote --file "[^"]*mgw-fill\.sql"') -and ($c -match 'pets-gear-world --remote --file "[^"]*zgw-swap-first\.sql"')) 'seo index apply: each site its own files'
        $r = SILast 'SEO_INDEX_APPLY_2*.txt'
        Check ($r.Contains('ΕΤΟΙΜΟ') -and $r.Contains('MGW: η λίστα είναι live: 3 προϊόντα') -and $r.Contains('CGW: η λίστα είναι live: κανένα προϊόν') -and $r.Contains('d1 time-travel restore mens-gear-world --bookmark=') -and $r.Contains('-off.sql')) 'seo index apply: report ready, with the ways back'
        Check ((@(Get-ChildItem -LiteralPath $siOut -Filter 'SEO_INDEX_APPLY_???_*.txt')).Count -ge 13 -and (SILast 'SEO_INDEX_APPLY_MGW_*.txt').Contains('3 προϊόντα')) 'seo index apply: one report per site'
        Check ((@(Get-ChildItem -LiteralPath (Join-Path $siWork 'backups') -Filter '*-seo-index-before-*.txt')).Count -ge 13) 'seo index apply: a dated backup note per site'
        # One site again, with a list there already: the swap that keeps the previous list.
        SIFlag 'swapped.flag' $false
        SIFlag 'hadlist.flag' $true
        SIReset
        Check ((Run-SI @('-Only', 'mgw', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ SEO INDEX MGW')) -eq 0) 'seo index apply -Only mgw: exit 0'
        $c = SICalls
        Check (($c -match 'mens-gear-world --remote --file "[^"]*mgw-swap\.sql"') -and -not ($c -match 'womens-gear-world --remote --file') -and (@([regex]::Matches($c, 'time-travel info')).Count -eq 1)) 'seo index apply -Only mgw: only MGW written, the previous list kept (seo_index_prev)'
        Check ((SILast 'SEO_INDEX_APPLY_2*.txt').Contains('-rollback.sql')) 'seo index apply: the way back to the previous list in the report'
        SIFlag 'hadlist.flag' $false
        SIReset
        Check ((Run-SI @('-Step', 'status')) -eq 0 -and -not ((SICalls) -match '--file|time-travel')) 'seo index status: read-only, exit 0'
        Check ((SILast 'SEO_INDEX_STATUS_*.txt').Contains('MGW: διακόπτης ΑΝΟΙΧΤΟΣ')) 'seo index status: the switch and the list per site'
        Check ((Run-SI @('-Step', 'status', '-Apply')) -eq 2) 'seo index status never goes with -Apply'
        & $exe -NoProfile -ExecutionPolicy Bypass -File $siRunner -LocalRepo $repo -Tool seo-index -WorkDir $siWork -OutDir $siOut -SkipInstall -NoClipboard | Out-Null
        Check ($LASTEXITCODE -eq 0) 'seo index: runs through gw-run'
    } finally {
        $env:PATH = $siOldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
        Remove-Item Env:\GW_TEST_SEO_STATS -ErrorAction SilentlyContinue
    }
}

# L323 (owner, 15 Dec 2026: «Με μια φράση, δεν μπορώ να είμαι στο PC waiting»): tools/overnight-import.ps1 runs ALL UPDATES,
# the downloads, the dry run and the import with ONE phrase, and imports only what passed the dry run with a fresh feed.
Write-Host 'Overnight import with one approval (L323)'
$ovDir = Join-Path $work 'overnight'
$ovTools = Join-Path $ovDir 'tools'
$ovOut = Join-Path $ovDir 'out'
$ovArch = Join-Path $ovDir 'arch'
foreach ($d in @($ovTools, $ovOut, $ovArch)) { New-Item -ItemType Directory -Force -Path $d | Out-Null }
Copy-Item -LiteralPath (Join-Path (Join-Path $repo 'tools') 'overnight-import.ps1') -Destination $ovTools
$ovFake = @'
param([string]$Step, [switch]$Apply, [string]$Approve, [string]$OutDir, [switch]$NoClipboard, [string]$Advertiser, [string]$Program,
      [string]$Country, [string]$Currency, [string]$Pairs, [string]$Sites, [int]$FreshHours, [switch]$PaidPlan, [string]$Market,
      [string]$AcceptSmaller)
$name = [System.IO.Path]::GetFileNameWithoutExtension($MyInvocation.MyCommand.Path)
Add-Content -LiteralPath $env:GW_OV_LOG -Value ('{0} apply={1} approve={2} pairs={3} sites={4} paid={5} country={6} currency={7} adv={8} prog={9} step={10} market={11} accept={12}' -f $name, $Apply, $Approve, $Pairs, $Sites, $PaidPlan, $Country, $Currency, $Advertiser, $Program, $Step, $Market, $AcceptSmaller)
if ($name -eq 'sites-update-all' -and $env:GW_OV_UPDATE_EXIT) { exit ([int]$env:GW_OV_UPDATE_EXIT) }
if ($name -eq 'legacy-import-batch') {
    $lines = @('IMPORT BATCH')
    if ($Pairs -like 'file:*') { $lines += '  wk-sneakin-uk -> WGW: exit 0'; $lines += '  wc-chiko-us -> WGW: exit 3' }
    elseif ($Pairs -ne 'none') { foreach ($p in ($Pairs -split ',')) { $q = $p -split ':'; $lines += ('  {0} -> {1}: exit 0' -f $q[0], $q[1].ToUpper()) } }
    foreach ($s in ($Sites -split ',')) { if ($s) { $q = $s -split ':'; $lines += ('  {0} ({1}): exit 0' -f $q[0].ToUpper(), ($q[1] -replace '\+', ',')) } }
    [System.IO.File]::WriteAllLines((Join-Path $OutDir ('IMPORT_BATCH_' + [guid]::NewGuid().ToString('N') + '.txt')), $lines)
}
exit 0
'@
foreach ($t in @('sites-update-all', 'awin-feed-download', 'daisycon-feed-download', 'legacy-import-batch', 'cj-feed-download', 'rakuten-feed-download', 'adtraction-feed-download', 'linkwise-feed-download')) {
    [System.IO.File]::WriteAllText((Join-Path $ovTools ($t + '.ps1')), $ovFake, (New-Object System.Text.UTF8Encoding($true)))
}
# A fresh feed for AGW 20228 and SGW 20607; none for SGW 85619 (it must stay out, L236).
foreach ($f in @('AWIN_20228_63867.csv.gz', 'DAISYCON_20607.csv.gz')) { [System.IO.File]::WriteAllText((Join-Path $ovArch $f), 'x') }
$ovExe = (Get-Process -Id $PID).Path
$env:GW_OV_LOG = Join-Path $ovDir 'calls.log'
function Run-OV([string[]]$extra) {
    if (Test-Path -LiteralPath $env:GW_OV_LOG) { Remove-Item -LiteralPath $env:GW_OV_LOG -Force }
    $a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $ovTools 'overnight-import.ps1'), '-Advertiser', '20228,85621', '-Daisycon', '20607',
        '-Pairs', 'file:tools/massive/wave-k1-1215.txt', '-Sites', 'agw:20228,sgw:20607+85619', '-PaidPlan', '-Archive', $ovArch, '-OutDir', $ovOut, '-NoClipboard') + $extra
    & $ovExe @a | Out-Null
    return $LASTEXITCODE
}
function OV-Calls { if (Test-Path -LiteralPath $env:GW_OV_LOG) { return [System.IO.File]::ReadAllText($env:GW_OV_LOG) } else { return '' } }
try {
    Check ((Run-OV @()) -eq 0 -and (OV-Calls) -eq '') 'overnight import without -Apply: the plan only, no tool runs'
    Check ((Run-OV @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ALL IMPORTS')) -eq 1 -and (OV-Calls) -eq '') 'overnight import: another phrase changes nothing'
    $env:GW_OV_UPDATE_EXIT = '13'
    $code = Run-OV @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ALL UPDATES ΚΑΙ ALL IMPORTS')
    $c = OV-Calls
    Check ($code -eq 12 -and $c.Contains('sites-update-all apply=True approve=EGKRINO ALL UPDATES') -and -not $c.Contains('legacy-import-batch') -and -not $c.Contains('feed-download')) 'overnight import: ALL UPDATES not OK -> no download, no import'
    Remove-Item Env:\GW_OV_UPDATE_EXIT -ErrorAction SilentlyContinue
    $code = Run-OV @('-Apply', '-Approve', 'EGKRINO ALL UPDATES ΚΑΙ ALL IMPORTS')
    $c = OV-Calls
    Check ($code -eq 0) 'overnight import with the phrase: exit 0'
    Check ($c.Contains('awin-feed-download apply=True approve=EGKRINO FEED DOWNLOAD') -and $c.Contains('daisycon-feed-download apply=True approve=EGKRINO DAISYCON FEED DOWNLOAD')) 'overnight import: both downloads with their own phrase'
    Check ($c.Contains('legacy-import-batch apply=False approve= pairs=file:tools/massive/wave-k1-1215.txt sites=agw:20228,sgw:20607,sgw:85619')) 'overnight import: the dry run first, one entry per new-engine shop'
    Check ($c.Contains('legacy-import-batch apply=True approve=EGKRINO ALL IMPORTS pairs=wk-sneakin-uk:wgw sites=agw:20228,sgw:20607 paid=True')) 'overnight import: only what passed the dry run with a fresh feed is imported (Chiko exit 3 and SGW 85619 without a fresh feed stay out)'
    $ovRep = @(Get-ChildItem -LiteralPath $ovOut -Filter 'OVERNIGHT_IMPORT_*.txt' | Sort-Object LastWriteTime)
    $ovText = ''
    if ($ovRep.Count -gt 0) { $ovText = [System.IO.File]::ReadAllText($ovRep[$ovRep.Count - 1].FullName) }
    Check ($ovText.Contains('έξω: wc-chiko-us:wgw') -and $ovText.Contains('έξω: sgw:85619') -and $ovText.Contains('ΕΝΤΑΞΕΙ: 3')) 'overnight import: the report names what was left out and why'
    # 16 Dec 2026 (L323): the Daisycon feeds come as DAISYCON_<programme>.csv.gz (no -Country, which adds "_GB" to the name
    # while the sites' sources read the name without it), and -NoUpdates leaves out ALL UPDATES with its own phrase.
    Check ($c.Contains('daisycon-feed-download apply=True approve=EGKRINO DAISYCON FEED DOWNLOAD') -and $c.Contains('country= currency=GBP')) 'overnight import: Daisycon in pounds without -Country, so the file keeps the name the sites read'
    Check ((Run-OV @('-NoUpdates', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ALL UPDATES ΚΑΙ ALL IMPORTS')) -eq 1 -and (OV-Calls) -eq '') 'overnight import -NoUpdates: the ALL UPDATES phrase is not its phrase'
    $code = Run-OV @('-NoUpdates', '-Apply', '-Approve', 'EGKRINO ΛΗΨΕΙΣ ΚΑΙ ALL IMPORTS')
    $c = OV-Calls
    Check ($code -eq 0 -and -not $c.Contains('sites-update-all') -and $c.Contains('legacy-import-batch apply=True')) 'overnight import -NoUpdates: no ALL UPDATES, the downloads and the import run'
    Check (-not $c.Contains('cj-feed-download') -and -not $c.Contains('rakuten-feed-download') -and -not $c.Contains('adtraction-feed-download') -and -not $c.Contains('linkwise-feed-download')) 'overnight import: without -Cj, -Rakuten, -Adtraction, -Linkwise no other download runs'
    # 21 Dec 2026 (L347, the weekly refresh): the CJ, Rakuten, Adtraction and Linkwise downloads with the same one phrase,
    # each tool with its own phrase, and a new-engine shop of those networks counts as fresh by its own file.
    [System.IO.File]::WriteAllText((Join-Path $ovArch 'LINKWISE_85619.csv.gz'), 'x')
    $code = Run-OV @('-NoUpdates', '-Cj', '7468134,5360120', '-Rakuten', '41440', '-Adtraction', '2040572774', '-Linkwise', '85619', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΛΗΨΕΙΣ ΚΑΙ ALL IMPORTS')
    $c = OV-Calls
    Check ($code -eq 0) 'overnight import with the other networks: exit 0'
    Check ($c.Contains('cj-feed-download apply=True approve=EGKRINO CJ FEED DOWNLOAD') -and $c.Contains('adv=7468134,5360120')) 'overnight import: CJ download with its phrase and the -Cj list'
    Check ($c.Contains('rakuten-feed-download apply=True approve=EGKRINO RAKUTEN FEED DOWNLOAD') -and $c.Contains('adv=41440')) 'overnight import: Rakuten download with its phrase'
    Check ($c.Contains('adtraction-feed-download apply=True approve=EGKRINO ADTRACTION FEED DOWNLOAD') -and $c.Contains('prog=2040572774 step=download market=GB')) 'overnight import: Adtraction -Step download -Market GB with its phrase'
    Check ($c.Contains('linkwise-feed-download apply=True approve=EGKRINO LINKWISE FEED DOWNLOAD') -and $c.Contains('prog=85619 step= market=')) 'overnight import: Linkwise download with its phrase'
    $ovLines = @($c -split "`r?`n" | Where-Object { $_ })
    $ovOrder = @($ovLines | ForEach-Object { ($_ -split ' ')[0] })
    Check ([array]::IndexOf($ovOrder, 'linkwise-feed-download') -lt [array]::IndexOf($ovOrder, 'legacy-import-batch')) 'overnight import: every download before the dry run'
    Check ($c.Contains('legacy-import-batch apply=True approve=EGKRINO ALL IMPORTS') -and $c.Contains('sites=agw:20228,sgw:20607,sgw:85619 paid=True')) 'overnight import: a shop of the new engine with a fresh LINKWISE_ file (SGW 85619 here) is imported'
    Check ((Run-OV @('-Cj', '12a4', '-Apply', '-Approve', 'EGKRINO ALL UPDATES ΚΑΙ ALL IMPORTS')) -eq 2 -and (OV-Calls) -eq '') 'overnight import: a wrong number in -Cj stops before anything runs'
    # 22 Dec 2026 (L353): with -IdsFromPairs the download lists come from the rules of the pairs (tools/pairs-feed-ids.mjs,
    # a stand-in here that prints what the real one prints), added to the typed lists; a pair with its own files is named.
    $ovIdsFake = "process.stdout.write('{`"pairs`":3,`"awin`":[`"116033`",`"20228`"],`"daisycon`":[`"20705`"],`"cj`":[],`"rakuten`":[`"44648`"],`"adtraction`":[],`"linkwise`":[],`"other`":[{`"key`":`"fila`",`"why`":`"\\u03b4\\u03b9\\u03b1\\u03b2\\u03ac\\u03b6\\u03b5\\u03b9 19475-retail-en_GB.csv.gz`"}]}');"
    [System.IO.File]::WriteAllText((Join-Path $ovTools 'pairs-feed-ids.mjs'), $ovIdsFake, (New-Object System.Text.UTF8Encoding($false)))
    Get-ChildItem -LiteralPath $ovOut -File -Filter 'OVERNIGHT_IMPORT_*.txt' | Remove-Item
    $code = Run-OV @('-NoUpdates', '-IdsFromPairs', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΛΗΨΕΙΣ ΚΑΙ ALL IMPORTS')
    $c = OV-Calls
    Check ($code -eq 0) 'overnight import -IdsFromPairs: exit 0'
    Check ($c.Contains('awin-feed-download apply=True') -and $c.Contains('adv=20228,85621,116033 ')) 'overnight import -IdsFromPairs: the Awin numbers of the rules are added to the typed ones, each once'
    Check ($c.Contains('prog=20607,20705 ')) 'overnight import -IdsFromPairs: the Daisycon programmes of the rules are added'
    Check ($c.Contains('rakuten-feed-download apply=True') -and $c.Contains('adv=44648 ')) 'overnight import -IdsFromPairs: a Rakuten shop of the pairs is downloaded too'
    $ovRep = @(Get-ChildItem -LiteralPath $ovOut -File -Filter 'OVERNIGHT_IMPORT_*.txt' | Sort-Object LastWriteTime)
    $ovRepText = ''
    if ($ovRep.Count -gt 0) { $ovRepText = [System.IO.File]::ReadAllText($ovRep[$ovRep.Count - 1].FullName, [System.Text.Encoding]::UTF8) }
    Check ($ovRepText.Contains('fila: ' + [string][char]0x03B4 + [string][char]0x03B9 + [string][char]0x03B1 + [string][char]0x03B2 + [string][char]0x03AC + [string][char]0x03B6 + [string][char]0x03B5 + [string][char]0x03B9 + ' 19475-retail-en_GB')) 'overnight import -IdsFromPairs: a pair with its own files is named in the report (Greek kept)'
    $ovPrevAwin = @($c -split "`r?`n" | Where-Object { $_ -like 'awin-feed-download *' }) -join ''
    Check ($ovPrevAwin.EndsWith('accept=')) 'overnight import: without -AcceptSmaller no tool is told to accept a smaller feed'
    # 22 Dec 2026 (L354): -AcceptSmaller 'awin:..,rakuten:..,cj:..' gives each download tool the shops whose smaller feed
    # the owner accepts, names them in the plan, and a wrong entry stops before anything runs.
    Get-ChildItem -LiteralPath $ovOut -File -Filter 'OVERNIGHT_IMPORT_*.txt' | Remove-Item
    $code = Run-OV @('-NoUpdates', '-IdsFromPairs', '-AcceptSmaller', 'awin:116033, rakuten:44648,cj:5030015', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΛΗΨΕΙΣ ΚΑΙ ALL IMPORTS')
    $c = OV-Calls
    $ovAwinLine = @($c -split "`r?`n" | Where-Object { $_ -like 'awin-feed-download *' }) -join ''
    $ovRakLine = @($c -split "`r?`n" | Where-Object { $_ -like 'rakuten-feed-download *' }) -join ''
    Check ($code -eq 0 -and $ovAwinLine.EndsWith('accept=116033') -and $ovRakLine.EndsWith('accept=44648')) 'overnight import -AcceptSmaller (L354): the Awin and Rakuten tools get their own accepted shops'
    $ovDcLine = @($c -split "`r?`n" | Where-Object { $_ -like 'daisycon-feed-download *' }) -join ''
    Check ($ovDcLine.EndsWith('accept=')) 'overnight import -AcceptSmaller (L354): a tool without -AcceptSmaller gets none'
    $ovRep = @(Get-ChildItem -LiteralPath $ovOut -File -Filter 'OVERNIGHT_IMPORT_*.txt' | Sort-Object LastWriteTime)
    $ovAccText = ''
    if ($ovRep.Count -gt 0) { $ovAccText = [System.IO.File]::ReadAllText($ovRep[$ovRep.Count - 1].FullName, [System.Text.Encoding]::UTF8) }
    Check ($ovAccText.Contains('L354): awin 116033, rakuten 44648, cj 5030015 (')) 'overnight import -AcceptSmaller (L354): the plan names every accepted shop, and one not downloaded tonight'
    Check ((Run-OV @('-NoUpdates', '-IdsFromPairs', '-AcceptSmaller', 'bol:123', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΛΗΨΕΙΣ ΚΑΙ ALL IMPORTS')) -eq 2 -and (OV-Calls) -eq '') 'overnight import -AcceptSmaller (L354): a wrong entry stops before anything runs'
    $liSrc = [System.IO.File]::ReadAllText((Join-Path (Join-Path $repo 'tools') 'legacy-import.ps1'))
    Check ($liSrc.Contains('[switch]$HideMissing') -and $liSrc.Contains('if ($HideMissing -and -not $AddOnly -and -not $CategoriesOnly -and $goneN -gt 0 -and -not $hideGone) { $hideGone = $true') -and $liSrc.Contains('-HideMissing, L355')) 'legacy-import -HideMissing (L355): the products missing from a really smaller feed are hidden only with the owner''s switch, never in an add-only or categories-only run'
    foreach ($asTool in @('rakuten-feed-download', 'cj-feed-download')) {
        $asSrc = [System.IO.File]::ReadAllText((Join-Path (Join-Path $repo 'tools') ($asTool + '.ps1')))
        Check ($asSrc.Contains('[string]$AcceptSmaller') -and $asSrc.Contains('$acceptIds -contains') -and $asSrc.Contains('-AcceptSmaller, L354') -and $asSrc.Contains('$newRows -lt ($oldRows / 2)')) ('{0} (L354): below half the rows the old copy stays, unless the owner accepts that shop with -AcceptSmaller' -f $asTool)
    }
    # 24 Dec 2026 (L369): the shops of -Sites too: -Sites from a file, a Daisycon run per currency or country, and a shop
    # whose file has a country in its name (DAISYCON_18704_NL) counts as fresh by it.
    $ovIdsFake2 = "process.stdout.write('{`"pairs`":0,`"awin`":[],`"daisycon`":[],`"cj`":[],`"rakuten`":[],`"adtraction`":[],`"linkwise`":[],`"other`":[],`"daisyconGroups`":[{`"country`":`"`",`"currency`":`"EUR`",`"ids`":[`"17002`",`"20822`"]},{`"country`":`"NL`",`"currency`":`"`",`"ids`":[`"18704`"]}]}');"
    [System.IO.File]::WriteAllText((Join-Path $ovTools 'pairs-feed-ids.mjs'), $ovIdsFake2, (New-Object System.Text.UTF8Encoding($false)))
    foreach ($f in @('DAISYCON_17002.csv.gz', 'DAISYCON_18704_NL.csv.gz')) { [System.IO.File]::WriteAllText((Join-Path $ovArch $f), 'x') }
    $ovSitesFile = Join-Path $ovDir 'sites.txt'
    [System.IO.File]::WriteAllText($ovSitesFile, "# head`r`nsgw:17002  # PUMA ES`r`nsgw:18704  # Trail NL`r`n")
    if (Test-Path -LiteralPath $env:GW_OV_LOG) { Remove-Item -LiteralPath $env:GW_OV_LOG -Force }
    & $ovExe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $ovTools 'overnight-import.ps1') -NoUpdates -IdsFromPairs -Sites ('file:' + $ovSitesFile) -PaidPlan -Archive $ovArch -OutDir $ovOut -NoClipboard -Apply -Approve 'ΕΓΚΡΙΝΩ ΛΗΨΕΙΣ ΚΑΙ ALL IMPORTS' | Out-Null
    $code = $LASTEXITCODE
    $c = OV-Calls
    Check ($code -eq 0 -and $c.Contains('country= currency=EUR adv= prog=17002,20822 ') -and $c.Contains('country=NL currency= adv= prog=18704 ')) 'overnight import -Sites from a file (L369): Daisycon runs once per currency and once per country'
    Check ($c.Contains('legacy-import-batch apply=True approve=EGKRINO ALL IMPORTS pairs=none sites=sgw:17002,sgw:18704 paid=True')) 'overnight import (L369): both shops are imported, the one with a country in its file name too'
    Remove-Item -LiteralPath (Join-Path $ovTools 'pairs-feed-ids.mjs') -Force
    Check ((Run-OV @('-NoUpdates', '-IdsFromPairs', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΛΗΨΕΙΣ ΚΑΙ ALL IMPORTS')) -eq 2 -and (OV-Calls) -eq '') 'overnight import -IdsFromPairs: without the lists nothing runs'
    # 16 Dec 2026 (L323): ATP Autoteile DE stopped at SQL file 172 of 251 on "File could not be uploaded ... InternalError".
    foreach ($ovSite in @('agw', 'bgw', 'sgw', 'tgw', 'vgw', 'pgw', 'zgw')) {
        $ovT = [System.IO.File]::ReadAllText((Join-Path (Join-Path $repo 'tools') ($ovSite + '-cloudflare.ps1')))
        Check ($ovT.Contains("code: 7429|DB is overloaded|exceeded its CPU time limit|File could not be uploaded|InternalError|ServiceUnavailable") -and $ovT.Contains('$network = $busy -or')) ('{0}-cloudflare: a busy or failed Cloudflare upload is tried again (UPSERT, safe)' -f $ovSite)
    }
    # 15 Dec 2026 evening (owner: «θέλω να βλέπω τι κάνει»): a pipe turned the tools' Greek into "?" in Windows PowerShell 5.1.
    $ovSrc = [System.IO.File]::ReadAllText((Join-Path (Join-Path $repo 'tools') 'overnight-import.ps1'))
    Check (($ovSrc -match 'Start-Process -FilePath \$exe -ArgumentList \$line -NoNewWindow -Wait -PassThru') -and -not ($ovSrc -match '\|\s*Out-Host')) 'overnight import: each tool writes straight into the window (Start-Process -NoNewWindow, no pipe), so its Greek stays readable'
} finally {
    Remove-Item Env:\GW_OV_LOG -ErrorAction SilentlyContinue
    Remove-Item Env:\GW_OV_UPDATE_EXIT -ErrorAction SilentlyContinue
}

# 61. gw-pc-move.ps1 (owner, 25 Dec 2026: «Πώς θα περάσω τις εντολές να γίνονται από το καινούργιο υπολογιστή?», L376):
# the Gear World folders of the backup drive into a new computer's user folder, never replacing a file (Windows only:
# robocopy). Never *.dat (DPAPI opens only on the computer that wrote it), node_modules or .wrangler.
if ($isWin) {
    Write-Host 'gw-pc-move.ps1'
    $pmTool = Join-Path (Join-Path $repo 'tools') 'gw-pc-move.ps1'
    $pmSrc = Join-Path $work 'pm-drive\GearWorldBackup'
    $pmHome = Join-Path $work 'pm-home'
    $pmOut = Join-Path $work 'pm-out'
    Write-Utf8 (Join-Path $pmSrc 'files\gear-world-hub\wrangler.toml') 'name = "gear-world-hub"'
    Write-Utf8 (Join-Path $pmSrc 'files\gear-world-hub\public\index.html') '<!doctype html><title>new</title>'
    Write-Utf8 (Join-Path $pmSrc 'files\gear-world-hub\node_modules\x\index.js') 'module.exports = 1;'
    Write-Utf8 (Join-Path $pmSrc 'files\gear-world-tools\gw-notify.ps1') 'Write-Host 1'
    Write-Utf8 (Join-Path $pmSrc 'files\gear-world-tools\old-key.dat') 'DPAPI-BLOB'
    # An older gw-backup also copied keys to the drive (25 Dec 2026): they must never reach the new computer.
    Write-Utf8 (Join-Path $pmSrc 'files\gear-world-secrets\awin-feed-key.dat') 'DPAPI-BLOB'
    Write-Utf8 (Join-Path $pmSrc 'files\gear-world-secrets\note.txt') 'not a key, but in the keys folder'
    Write-Utf8 (Join-Path $pmSrc 'files\gear-world-hub\.dev.vars') 'TURNSTILE_SECRET=TOPSECRETVALUE123'
    Write-Utf8 (Join-Path $pmSrc 'files\gear-world-import\.env') 'TOKEN=TOPSECRETVALUE123'
    Write-Utf8 (Join-Path $pmSrc 'files\gear-world-import\router.js') 'export default 1;'
    Write-Utf8 (Join-Path $pmSrc 'files\Downloads\GW_AWIN_BULK_ARCHIVE\1234.csv.gz') 'feed'
    Write-Utf8 (Join-Path $pmSrc 'README-RESTORE.txt') "GEAR WORLD - ΑΝΤΙΓΡΑΦΟ ΑΣΦΑΛΕΙΑΣ / BACKUP`r`nΤελευταία ενημέρωση / last run: 2026-12-25 18:00`r`n"
    # A file that is already on the new computer, different from the drive's: it must stay as it is.
    Write-Utf8 (Join-Path $pmHome 'gear-world-tools\gw-notify.ps1') 'Write-Host 2'
    function Run-Pm([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $pmTool, '-Source', $pmSrc, '-HomeDir', $pmHome, '-OutDir', $pmOut, '-NoClipboard', '-NoAntivirusCheck', '-MinFreeGB', '0') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function Pm-Report {
        $f = @(Get-ChildItem -LiteralPath $pmOut -Filter 'GW_PC_MOVE_*.txt' -File -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($f.Count -eq 0) { return '' }
        return [System.IO.File]::ReadAllText($f[0].FullName, [System.Text.Encoding]::UTF8)
    }
    $pmHubToml = Join-Path $pmHome 'gear-world-hub\wrangler.toml'
    Check ((Run-Pm @()) -eq 0 -and -not (Test-Path -LiteralPath $pmHubToml) -and (Pm-Report).Contains('gear-world-hub: 2 αρχεία') -and (Pm-Report).Contains('τελευταίο αντίγραφο: 2026-12-25 18:00') -and (Pm-Report).Contains('Rakuten (εργαλείο rakuten-feed-download)')) 'gw-pc-move check: the plan (node_modules and *.dat not counted), the keys to type again, nothing copied (L376)'
    Check ((Run-Pm @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ BACKUP D')) -eq 1 -and -not (Test-Path -LiteralPath $pmHubToml)) 'gw-pc-move with the wrong phrase: exit 1, nothing copied (L376)'
    Check ((Run-Pm @('-Apply', '-Approve', 'egkrino gw-pc copy')) -eq 0 -and (Test-Path -LiteralPath $pmHubToml) -and (Test-Path -LiteralPath (Join-Path $pmHome 'gear-world-hub\public\index.html')) -and (Test-Path -LiteralPath (Join-Path $pmHome 'Downloads\GW_AWIN_BULK_ARCHIVE\1234.csv.gz'))) 'gw-pc-move with approval: the folders and the Downloads feeds are copied (L376)'
    Check (-not (Test-Path -LiteralPath (Join-Path $pmHome 'gear-world-hub\node_modules')) -and -not (Test-Path -LiteralPath (Join-Path $pmHome 'gear-world-tools\old-key.dat'))) 'gw-pc-move: never node_modules or a DPAPI *.dat (L376)'
    Check (-not (Test-Path -LiteralPath (Join-Path $pmHome 'gear-world-secrets')) -and -not (Test-Path -LiteralPath (Join-Path $pmHome 'gear-world-hub\.dev.vars')) -and -not (Test-Path -LiteralPath (Join-Path $pmHome 'gear-world-import\.env')) -and (Test-Path -LiteralPath (Join-Path $pmHome 'gear-world-import\router.js'))) 'gw-pc-move: never the keys folder, .dev.vars or .env, even when the drive has them (L376)'
    Check ((Pm-Report).Contains('gear-world-secrets: ΔΕΝ αντιγράφεται') -and -not (Pm-Report).Contains('TOPSECRETVALUE123')) 'gw-pc-move: the report says the keys stay behind and never shows one (L376)'
    Check ([System.IO.File]::ReadAllText((Join-Path $pmHome 'gear-world-tools\gw-notify.ps1')).Trim() -eq 'Write-Host 2') 'gw-pc-move: a file already on the new computer is never replaced (L376)'
    Check ((Pm-Report).Contains((Join-Path $pmHome 'gear-world-hub')) -and (Pm-Report).Contains('ΕΤΟΙΜΟ') -and -not (Pm-Report).Contains((Join-Path $pmHome 'gear-world-tools') + "`r`n")) 'gw-pc-move: the report lists only the folders that were new, for the undo (L376)'
    Check ((Run-Pm @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ GW-PC COPY')) -eq 0 -and (Pm-Report).Contains('gear-world-hub: ΕΝΤΑΞΕΙ, 0 νέα αρχεία')) 'gw-pc-move again: nothing new to copy (L376)'
    $pmNo = Join-Path $work 'pm-none'
    New-Item -ItemType Directory -Path $pmNo -Force | Out-Null
    & $exe -NoProfile -ExecutionPolicy Bypass -File $pmTool -Source $pmNo -HomeDir $pmHome -OutDir $pmOut -NoClipboard -NoAntivirusCheck | Out-Null
    Check ($LASTEXITCODE -eq 3) 'gw-pc-move without the backup drive: exit 3, nothing copied (L376)'
}

# 8z. gw-notify.ps1 and gw-notify-setup.ps1 (end-of-command notifications, owner 27 Nov 2026, lessons L240)
Write-Host 'gw-notify.ps1'
$gnTool = Join-Path (Join-Path $repo 'tools') 'gw-notify.ps1'
$gnSetup = Join-Path (Join-Path $repo 'tools') 'gw-notify-setup.ps1'
$gnText = [System.IO.File]::ReadAllText($gnTool)
Check (-not ($gnText -match '(?m)^\s*exit\b') -and -not ($gnText -match '\$ErrorActionPreference\s*=\s*.Stop.')) 'gw-notify: no exit and no Stop, so it never stops or changes the command that calls it'
$gnDry = Join-Path $work 'gn-dry.txt'
function Gn-Dry { if (Test-Path -LiteralPath $gnDry) { $x = [System.IO.File]::ReadAllText($gnDry, [System.Text.Encoding]::UTF8); Remove-Item -LiteralPath $gnDry -Force; return @($x.Split("`n")) }; return @() }
& $exe -NoProfile -ExecutionPolicy Bypass -File $gnTool -Name 'Τεστ εντολή' -Code 0 -Quiet -NoPopup -DryRunFile $gnDry | Out-Null
$gnLines = @(Gn-Dry)
Check ($LASTEXITCODE -eq 0 -and $gnLines.Count -eq 1 -and $gnLines[0] -eq ('Gear World ' + [char]0x2013 + ' Τεστ εντολή: ΕΤΟΙΜΟ')) 'gw-notify: code 0 gives «Gear World – <name>: ΕΤΟΙΜΟ», exit 0'
& $exe -NoProfile -ExecutionPolicy Bypass -File $gnTool -Name 'Τεστ εντολή' -Code 5 -Quiet -NoPopup -DryRunFile $gnDry | Out-Null
$gnLines = @(Gn-Dry)
Check ($LASTEXITCODE -eq 0 -and $gnLines.Count -eq 1 -and $gnLines[0].EndsWith('Τεστ εντολή: ΣΦΑΛΜΑ')) 'gw-notify: code 5 gives ΣΦΑΛΜΑ and still exits 0'
& $exe -NoProfile -ExecutionPolicy Bypass -File $gnTool -Name 'x' -Phone -Quiet -NoPopup -TopicFile (Join-Path $work 'gn-none\ntfy-topic.dat') -DryRunFile $gnDry | Out-Null
$gnLines = @(Gn-Dry)
Check ($LASTEXITCODE -eq 0 -and $gnLines.Count -eq 1) 'gw-notify -Phone without a topic: sends nothing, exit 0'
$gnRules = [System.IO.File]::ReadAllText((Join-Path $repo 'CLAUDE.md'))
Check ($gnRules.Contains("gw-notify.ps1'; if (Test-Path `$nf) { powershell -NoProfile -ExecutionPolicy Bypass -File `$nf -Name") -and -not $gnRules.Contains('-Failed:')) 'CLAUDE.md: the notify line for every command (with -Code, not -Failed:)'
if ($isWin) {
    Write-Host 'gw-notify-setup.ps1 (DPAPI)'
    $gnHome = Join-Path $work 'gn-home'
    $gnTools = Join-Path $gnHome 'gear-world-tools'
    $gnSec = Join-Path $gnHome 'gear-world-secrets'
    $gnRep = Join-Path $gnHome 'gear-world-reports'
    $gnArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $gnSetup, '-ToolsDir', $gnTools, '-SecretsDir', $gnSec, '-OutDir', $gnRep, '-NoClipboard', '-NoNotify', '-NoWait', '-NoTest')
    function Gn-Report { $f = @(Get-ChildItem -LiteralPath $gnRep -File -Filter 'NOTIFY_SETUP_*.txt' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name | Select-Object -Last 1); if ($f.Count -eq 1) { return [System.IO.File]::ReadAllText($f[0].FullName, [System.Text.Encoding]::UTF8) }; return '' }
    function Gn-Topic { $p = Join-Path $gnSec 'ntfy-topic.dat'; if (-not (Test-Path -LiteralPath $p)) { return '' }; $s = ConvertTo-SecureString ([System.IO.File]::ReadAllText($p).Trim()); return [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR([System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)) }
    & $exe @gnArgs | Out-Null
    Check ($LASTEXITCODE -eq 0 -and (Gn-Report).Contains('Μόνο ανάγνωση') -and -not (Test-Path -LiteralPath $gnTools) -and -not (Test-Path -LiteralPath $gnSec)) 'notify setup read-only: exit 0, plan only, nothing written'
    & $exe @gnArgs -Apply -Approve 'ΕΓΚΡΙΝΩ ΕΙΔΟΠΟΙΗΣΗ' | Out-Null
    Check ($LASTEXITCODE -eq 1 -and -not (Test-Path -LiteralPath $gnSec)) 'notify setup with a wrong phrase: exit 1, nothing written'
    Start-Sleep -Milliseconds 1100
    $gnScreen = (& $exe @gnArgs -Apply -Approve 'egkrino eidopoihseis ntfy' 2>&1 | Out-String)
    $gnT1 = Gn-Topic
    $gnRep1 = Gn-Report
    Check ($LASTEXITCODE -eq 0 -and $gnRep1.Contains('ΕΤΟΙΜΟ: οι ειδοποιήσεις στήθηκαν')) 'notify setup with the phrase (Latin form): exit 0'
    Check ((Test-Path -LiteralPath (Join-Path $gnTools 'gw-notify.ps1')) -and (Get-FileHash -LiteralPath (Join-Path $gnTools 'gw-notify.ps1')).Hash -eq (Get-FileHash -LiteralPath $gnTool).Hash) 'notify setup: gw-notify.ps1 copied to gear-world-tools'
    Check ($gnT1 -match '^gw(-[a-hj-km-np-z2-9]{4}){5}$') 'notify setup: a random topic gw-xxxx-xxxx-xxxx-xxxx-xxxx without i, l, o, 0, 1'
    Check ($gnScreen.Contains($gnT1) -and -not $gnRep1.Contains($gnT1) -and -not ($gnRep1 -match 'gw(-[a-z0-9]{4}){5}')) 'notify setup: the topic is shown on the screen only, never in the report'
    Check (-not ([System.IO.File]::ReadAllText((Join-Path $gnSec 'ntfy-topic.dat'))).Contains($gnT1)) 'notify setup: the topic file is encrypted (DPAPI)'
    Start-Sleep -Milliseconds 1100
    & $exe @gnArgs -Apply -Approve 'ΕΓΚΡΙΝΩ ΕΙΔΟΠΟΙΗΣΕΙΣ NTFY' | Out-Null
    Check ($LASTEXITCODE -eq 0 -and (Gn-Topic) -eq $gnT1 -and @(Get-ChildItem -LiteralPath $gnTools -Filter 'gw-notify.ps1.bak-*').Count -eq 1) 'notify setup again: same topic (the phone stays subscribed), old script backed up'
    Start-Sleep -Milliseconds 1100
    & $exe @gnArgs -Apply -Approve 'ΕΓΚΡΙΝΩ ΕΙΔΟΠΟΙΗΣΕΙΣ NTFY' -NewTopic | Out-Null
    $gnT2 = Gn-Topic
    Check ($LASTEXITCODE -eq 0 -and $gnT2 -ne $gnT1 -and $gnT2 -match '^gw(-[a-z0-9]{4}){5}$' -and @(Get-ChildItem -LiteralPath $gnSec -Filter 'ntfy-topic.dat.bak-*').Count -eq 1) 'notify setup -NewTopic: a new topic, the old file backed up'
    Start-Sleep -Milliseconds 1100
    $gnScreen = (& $exe @gnArgs -ShowTopic 2>&1 | Out-String)
    Check ($LASTEXITCODE -eq 0 -and $gnScreen.Contains($gnT2) -and -not (Gn-Report).Contains($gnT2)) 'notify setup -ShowTopic: on the screen, not in the report'
    $gnFile = Join-Path $gnSec 'ntfy-topic.dat'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $gnTool -Name 'Εισαγωγή Priority A 12345' -Code 0 -Phone -Quiet -NoPopup -TopicFile $gnFile -DryRunFile $gnDry | Out-Null
    $gnLines = @(Gn-Dry)
    $gnSent = ''
    $gnJson = $null
    if ($gnLines.Count -eq 3) { $gnSent = $gnLines[1] + "`n" + $gnLines[2]; try { $gnJson = ($gnLines[2] | ConvertFrom-Json) } catch { } }
    Check ($LASTEXITCODE -eq 0 -and $gnLines.Count -eq 3 -and $gnLines[1] -eq 'https://ntfy.sh' -and $gnJson -and $gnJson.topic -eq $gnT2 -and $gnJson.title -eq 'Gear World' -and ([string]$gnJson.message) -match '^Τελείωσε \d\d:\d\d$') 'gw-notify -Phone: to ntfy.sh, only «Τελείωσε HH:mm» with the title Gear World'
    Check (-not $gnSent.Contains('Priority') -and -not $gnSent.Contains('12345')) 'gw-notify -Phone: never the command name or its numbers'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $gnTool -Name 'x' -Code 3 -Phone -Quiet -NoPopup -TopicFile $gnFile -DryRunFile $gnDry | Out-Null
    $gnLines = @(Gn-Dry)
    $gnJson = $null
    if ($gnLines.Count -eq 3) { try { $gnJson = ($gnLines[2] | ConvertFrom-Json) } catch { } }
    Check ($LASTEXITCODE -eq 0 -and $gnJson -and ([string]$gnJson.message) -match '^Σφάλμα \d\d:\d\d$') 'gw-notify -Phone with code 3: only «Σφάλμα HH:mm»'
}

# 62. gwh-pc-refresh.ps1 (owner, 25 Dec 2026, L377: the Hub folder of GW-PC came from the 12:03 backup and the Hub went
# live from the laptop at 13:26): the Hub folder of this computer brought to live-baseline.txt, each file checked by its
# sha256 (Windows only). Fake files only, never the network (-RawDir, -LiveCommit).
if ($isWin) {
    Write-Host 'gwh-pc-refresh.ps1'
    $prTool = Join-Path (Join-Path $repo 'tools') 'gwh-pc-refresh.ps1'
    $prRoot = Join-Path $work 'pr'
    $prHub = Join-Path $prRoot 'hub'
    $prRaw = Join-Path $prRoot 'raw'
    $prOut = Join-Path $prRoot 'out'
    $prWork = Join-Path $prRoot 'work'
    function Pr-Write([string]$path, [string]$text) {
        New-Item -ItemType Directory -Path (Split-Path -Parent $path) -Force | Out-Null
        [System.IO.File]::WriteAllText($path, $text, (New-Object System.Text.UTF8Encoding($false)))
    }
    function Pr-Sha([string]$path) { return (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant() }
    Pr-Write (Join-Path $prRaw 'zz-pr-worker.js') 'export default 2;'
    Pr-Write (Join-Path $prRaw 'public\zz-pr\index.html') '<p>live</p>'
    Pr-Write (Join-Path $prRaw 'public\zz-pr\new.jpg') 'JPG2'
    $prBase = Join-Path $prRoot 'live-baseline.txt'
    $prRows = @('# test baseline', '# path | bytes | sha256 | kind')
    foreach ($rel in @('zz-pr-worker.js', 'public/zz-pr/index.html', 'public/zz-pr/new.jpg')) {
        $prF = Join-Path $prRaw ($rel.Replace('/', '\'))
        $prRows += ('{0} | {1} | {2} | file' -f $rel, (Get-Item -LiteralPath $prF).Length, (Pr-Sha $prF))
    }
    [System.IO.File]::WriteAllLines($prBase, $prRows)
    # The Hub folder one version behind: an older worker and page, a new picture missing, a file the live no longer has.
    Pr-Write (Join-Path $prHub 'wrangler.toml') 'name = "gear-world-hub"'
    Pr-Write (Join-Path $prHub 'zz-pr-worker.js') 'export default 1;'
    Pr-Write (Join-Path $prHub 'public\zz-pr\index.html') '<p>old</p>'
    Pr-Write (Join-Path $prHub 'public\zz-pr\gone.css') 'a{}'
    function Run-Pr([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $prTool, '-HubDir', $prHub, '-BaselineFile', $prBase, '-OutDir', $prOut, '-WorkDir', $prWork, '-LiveCommit', ('cd' * 20), '-RawDir', $prRaw, '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function Pr-Report {
        $f = @(Get-ChildItem -LiteralPath $prOut -Filter 'GWH_PC_REFRESH_*.txt' -File -ErrorAction SilentlyContinue | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($f.Count -eq 0) { return '' }
        return [System.IO.File]::ReadAllText($f[0].FullName, [System.Text.Encoding]::UTF8)
    }
    $prOld = Pr-Sha (Join-Path $prHub 'zz-pr-worker.js')
    $prToml = Pr-Sha (Join-Path $prHub 'wrangler.toml')
    Check ((Run-Pr @()) -eq 0 -and (Pr-Sha (Join-Path $prHub 'zz-pr-worker.js')) -eq $prOld -and (Pr-Report).Contains('3 αρχεία πίσω ή λείπουν, 1 αρχεία') -and (Pr-Report).Contains('public/zz-pr/new.jpg: λείπει εδώ')) 'gwh-pc-refresh check: the files behind, missing and extra; nothing changes (L377)'
    Check ((Run-Pr @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB ALL')) -eq 1 -and (Pr-Sha (Join-Path $prHub 'zz-pr-worker.js')) -eq $prOld) 'gwh-pc-refresh with the wrong phrase: exit 1, nothing changes (L377)'
    Pr-Write (Join-Path $prRaw 'public\zz-pr\new.jpg') 'JPG-WRONG'
    Check ((Run-Pr @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB PC SYNC')) -eq 13 -and (Pr-Sha (Join-Path $prHub 'zz-pr-worker.js')) -eq $prOld -and -not (Test-Path -LiteralPath (Join-Path $prHub 'public\zz-pr\new.jpg'))) 'gwh-pc-refresh: a live file with another sha256 stops everything, nothing written (L377)'
    Pr-Write (Join-Path $prRaw 'public\zz-pr\new.jpg') 'JPG2'
    Check ((Run-Pr @('-Apply', '-Approve', 'egkrino hub pc sync')) -eq 0 -and (Pr-Report).Contains('ΕΤΟΙΜΟ')) 'gwh-pc-refresh with approval: done (L377)'
    Check ((Pr-Sha (Join-Path $prHub 'zz-pr-worker.js')) -eq (Pr-Sha (Join-Path $prRaw 'zz-pr-worker.js')) -and (Pr-Sha (Join-Path $prHub 'public\zz-pr\index.html')) -eq (Pr-Sha (Join-Path $prRaw 'public\zz-pr\index.html')) -and (Test-Path -LiteralPath (Join-Path $prHub 'public\zz-pr\new.jpg')) -and -not (Test-Path -LiteralPath (Join-Path $prHub 'public\zz-pr\gone.css')) -and (Pr-Sha (Join-Path $prHub 'wrangler.toml')) -eq $prToml) 'gwh-pc-refresh: the folder is exactly the live version, wrangler.toml untouched (L377)'
    $prBk = @(Get-ChildItem -LiteralPath $prWork -Recurse -File -Filter 'zz-pr-worker.js' -ErrorAction SilentlyContinue)
    $prBkCss = @(Get-ChildItem -LiteralPath $prWork -Recurse -File -Filter 'gone.css' -ErrorAction SilentlyContinue)
    Check ($prBk.Count -eq 1 -and (Pr-Sha $prBk[0].FullName) -eq $prOld -and $prBkCss.Count -eq 1) 'gwh-pc-refresh: the old files and the extra file are kept in the backup folder first (L377)'
    Check ((Run-Pr @()) -eq 0 -and (Pr-Report).Contains('είναι ήδη ίδιος με το live')) 'gwh-pc-refresh again: nothing to do (L377)'
    Remove-Item -LiteralPath (Join-Path $prHub 'wrangler.toml') -Force
    Check ((Run-Pr @()) -eq 2) 'gwh-pc-refresh without the Hub folder: exit 2 (L377)'
}

# 63. gw-backup-db.ps1 (L380: the sites line's gw-backup, kept for -OnlyDatabases, L342/L343) with a fake home, a fake drive folder and a fake wrangler (Windows only: runs .cmd files and robocopy)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'gw-backup-db.ps1 (fake home and wrangler)'
    $bTool = Join-Path (Join-Path $repo 'tools') 'gw-backup-db.ps1'
    $bHome = Join-Path $work 'bkdb-home'
    $bTarget = Join-Path $work 'bkdb-drive\GearWorldBackup'
    $bState = Join-Path $work 'bkdb-state'
    $bBin = Join-Path $work 'bkdb-bin'
    New-Item -ItemType Directory -Path $bState, $bBin -Force | Out-Null
    Write-Utf8 (Join-Path $bHome 'gear-world-hub\worker.js') 'export default {}'
    Write-Utf8 (Join-Path $bHome 'gear-world-hub\.dev.vars') 'X=1'
    Write-Utf8 (Join-Path $bHome 'gear-world-hub\node_modules\pkg\index.js') '// package'
    Write-Utf8 (Join-Path $bHome 'construction-gear-world-engine\backups\note.txt') 'bookmark'
    Write-Utf8 (Join-Path $bHome 'sporty-gear-world\wrangler.jsonc') '{}'
    Write-Utf8 (Join-Path $bHome 'Documents\private.txt') 'not gear world'
    Write-Utf8 (Join-Path $bHome 'Downloads\GW_AWIN_BULK_ARCHIVE\AWIN_1_2.csv.gz') 'feed'
    Write-Utf8 (Join-Path $bHome 'Downloads\48473-retail-en_GB.csv.gz') 'google feed'
    Write-Utf8 (Join-Path $bHome 'Downloads\holiday.jpg') 'photo'
    $bNpx = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"d1 list" >nul && goto d1list',
        'echo %* | findstr /C:"sqlite_master" >nul && goto schema',
        'echo %* | findstr /C:"price_log" >nul && goto keyed',
        'echo %* | findstr /C:"MIN(rowid)" >nul && goto range',
        'echo %* | findstr /C:"BETWEEN" >nul && goto rows',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':d1list',
        'echo [{"uuid":"x","name":"test-db"},{"uuid":"y","name":"test-db2"}]',
        'exit /b 0',
        ':keyed',
        'node "%GW_FAKE_STATE%\fake-keyed.js" %*',
        'exit /b %ERRORLEVEL%',
        ':schema',
        'echo [{"results":[{"type":"table","name":"price_log","tbl_name":"price_log","sql":"CREATE TABLE price_log (site TEXT, day TEXT, PRIMARY KEY (site, day)) WITHOUT ROWID"},{"type":"table","name":"products","tbl_name":"products","sql":"CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT)"},{"type":"table","name":"products_fts","tbl_name":"products_fts","sql":"CREATE VIRTUAL TABLE products_fts USING fts5(name)"},{"type":"table","name":"products_fts_data","tbl_name":"products_fts_data","sql":"CREATE TABLE products_fts_data(id INTEGER PRIMARY KEY, block BLOB)"}],"success":true}]',
        'exit /b 0',
        ':range',
        'echo [{"results":[{"a":1,"b":5,"n":5}],"success":true}]',
        'exit /b 0',
        ':rows',
        'echo [{"results":[{"_rowid":1,"id":1,"name":"Drill"}],"success":true}]',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $bBin 'npx.cmd'), $bNpx + "`r`n", [System.Text.Encoding]::ASCII)
    # L343: a table WITHOUT ROWID of 2,600 rows (keys site, day; Greek and a euro in the rows), answered page by page by
    # the key the tool sends (BETWEEN the last key and X'FF', without the last key), and no rowid.
    $fakeKeyed = @(
        'const a = process.argv.slice(2).join(" ");',
        'if (/MIN\(rowid\)/.test(a)) { process.stderr.write("no such column: rowid"); process.exit(1); }',
        'if (/pragma_table_info/.test(a)) { process.stdout.write(JSON.stringify([{ results: [{ name: "site" }, { name: "day" }], success: true }])); process.exit(0); }',
        'const rows = [];',
        'for (const site of ["agw", "gr-Ελλάδα"]) for (let i = 0; i < 1300; i++) rows.push({ site, day: "d" + String(i).padStart(5, "0"), note: "Ελλάδα €" });',
        'const cmp = (x, y) => (x.site < y.site ? -1 : x.site > y.site ? 1 : x.day < y.day ? -1 : x.day > y.day ? 1 : 0);',
        'rows.sort((x, y) => Buffer.compare(Buffer.from(x.site), Buffer.from(y.site)) || cmp(x, y));',
        'const lim = Number((a.match(/LIMIT (\d+)/) || [])[1] || 0);',
        'const m = a.match(/BETWEEN \(CAST\(X.([0-9A-F]+). AS TEXT\), CAST\(X.([0-9A-F]+). AS TEXT\)\) AND \(X.FF., X.FF.\) AND \(site, day\) != /);',
        'if (/[<>]/.test(a) || !lim || (/WHERE/.test(a) && !m)) { process.stderr.write("bad query: " + a); process.exit(1); }',
        'let from = 0;',
        'if (m) { const k = { site: Buffer.from(m[1], "hex").toString("utf8"), day: Buffer.from(m[2], "hex").toString("utf8") }; from = rows.findIndex(r => r.site === k.site && r.day === k.day) + 1; }',
        'process.stdout.write(JSON.stringify([{ results: rows.slice(from, from + lim), success: true }]));'
    ) -join "`n"
    [System.IO.File]::WriteAllText((Join-Path $bState 'fake-keyed.js'), $fakeKeyed + "`n", (New-Object System.Text.UTF8Encoding($false)))
    $oldPath = $env:PATH
    $env:PATH = $bBin + ';' + $oldPath
    $env:GW_FAKE_STATE = $bState
    function Run-B([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $bTool, '-Target', $bTarget, '-HomeDir', $bHome, '-AllowSystemDrive', '-SkipGitHub', '-PageRows', '3', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    try {
        $drive = ([string]$env:SystemDrive).TrimEnd(':').ToUpper()
        Check ((Run-B @()) -eq 0 -and -not (Test-Path -LiteralPath $bTarget)) 'backup without -Apply: writes nothing'
        $rep = @(Get-ChildItem -LiteralPath (Join-Path $bHome 'gear-world-reports') -Filter 'GW_BACKUP_*.txt' | Select-Object -Last 1)
        $rt = $(if ($rep.Count) { [System.IO.File]::ReadAllText($rep[0].FullName) } else { '' })
        Check ($rt.Contains('gear-world-hub') -and $rt.Contains('test-db') -and $rt.Contains('ΕΓΚΡΙΝΩ BACKUP ' + $drive) -and -not $rt.Contains('Documents')) 'backup plan: Gear World folders and databases, not other folders'
        Check ((Run-B @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ BACKUP Q')) -eq 1 -and -not (Test-Path -LiteralPath $bTarget)) 'backup with the wrong phrase: writes nothing'
        Check ((Run-B @('-Apply', '-Approve', ('egkrino backup ' + $drive))) -eq 0) 'backup with approval: exit 0'
        $f = Join-Path $bTarget 'files'
        Check ((Test-Path -LiteralPath (Join-Path $f 'gear-world-hub\worker.js')) -and (Test-Path -LiteralPath (Join-Path $f 'gear-world-hub\.dev.vars')) -and (Test-Path -LiteralPath (Join-Path $f 'construction-gear-world-engine\backups\note.txt'))) 'backup: Gear World folders copied'
        Check (Test-Path -LiteralPath (Join-Path $f 'sporty-gear-world\wrangler.jsonc')) 'backup: a new site folder (sporty-gear-world) is copied too'
        Check (-not (Test-Path -LiteralPath (Join-Path $f 'gear-world-hub\node_modules')) -and -not (Test-Path -LiteralPath (Join-Path $f 'Documents'))) 'backup: node_modules and other folders skipped'
        Check ((Test-Path -LiteralPath (Join-Path $f 'Downloads\GW_AWIN_BULK_ARCHIVE\AWIN_1_2.csv.gz')) -and (Test-Path -LiteralPath (Join-Path $f 'Downloads\48473-retail-en_GB.csv.gz')) -and -not (Test-Path -LiteralPath (Join-Path $f 'Downloads\holiday.jpg'))) 'backup: Awin feeds copied, other downloads not'
        $d = Join-Path $bTarget 'd1\test-db'
        Check ((Test-Path -LiteralPath (Join-Path $d 'products-0001.json')) -and (Test-Path -LiteralPath (Join-Path $d 'products-0002.json')) -and -not (Test-Path -LiteralPath (Join-Path $d 'products_fts_data-0001.json'))) 'backup: table rows in pages, search index tables skipped'
        Check (([System.IO.File]::ReadAllText((Join-Path $d 'schema.sql'))).Contains('CREATE VIRTUAL TABLE products_fts')) 'backup: schema has every table'
        # L343: Windows PowerShell 5.1 gave the JSON list of databases as ONE object, so 18 databases became one name.
        Check ($rt.Contains('2 βάσεις: test-db, test-db2')) 'backup plan: every database of the list on its own (L343)'
        Check ((Test-Path -LiteralPath (Join-Path $bTarget 'd1\test-db2\schema.sql')) -and (Test-Path -LiteralPath (Join-Path $bTarget 'd1\test-db2\products-0001.json'))) 'backup: the second database is copied too (L343)'
        $calls = [System.IO.File]::ReadAllText((Join-Path $bState 'calls.log'))
        Check (-not ($calls -match '(?i)INSERT|UPDATE|DELETE|DROP|deploy|time-travel restore')) 'backup: databases only read'
        Check (Test-Path -LiteralPath (Join-Path $bTarget 'README-RESTORE.txt')) 'backup: restore instructions written'
        # L343: the table WITHOUT ROWID in pages by its key: every row once, the Greek and the euro written right (UTF-8).
        $kp = @(Get-ChildItem -LiteralPath $d -Filter 'price_log-*.json' | Sort-Object Name)
        if ($kp.Count -lt 2) {
            # What the tool said about the table, so a failure on Windows shows why.
            $bkRep = @(Get-ChildItem -LiteralPath (Join-Path $bHome 'gear-world-reports') -Filter 'GW_BACKUP_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)
            if ($bkRep.Count) { foreach ($ln in [System.IO.File]::ReadAllLines($bkRep[0].FullName)) { if ($ln -match 'ΠΡΟΒΛΗΜΑ|price_log') { Write-Host ('    report: ' + $ln) } } }
            foreach ($ln in @([System.IO.File]::ReadAllLines((Join-Path $bState 'calls.log')) | Where-Object { $_ -match 'price_log' } | Select-Object -Last 4)) { Write-Host ('    call: ' + $ln) }
        }
        $kRows = @(); foreach ($kf in $kp) { $kRows += @((ConvertFrom-Json ([System.IO.File]::ReadAllText($kf.FullName)) | ForEach-Object { $_ })[0].results | ForEach-Object { $_ }) }
        $kUnique = @($kRows | ForEach-Object { $_.site + '|' + $_.day } | Sort-Object -Unique)
        Check ($kp.Count -ge 2 -and $kRows.Count -eq 2600 -and $kUnique.Count -eq 2600) ('backup: a table WITHOUT ROWID in pages by its key, every row once (L343): {0} pages, {1} rows, {2} unique' -f $kp.Count, $kRows.Count, $kUnique.Count)
        $greek = [string]([char]0x0395) + [char]0x03BB + [char]0x03BB + [char]0x03AC + [char]0x03B4 + [char]0x03B1 + ' ' + [char]0x20AC
        Check ($kp.Count -gt 0 -and [System.IO.File]::ReadAllText($kp[-1].FullName, [System.Text.Encoding]::UTF8).Contains($greek)) 'backup: Greek letters and the euro written right (wrangler read as UTF-8, L343)'
        $rt2 = [System.IO.File]::ReadAllText(@(Get-ChildItem -LiteralPath (Join-Path $bHome 'gear-world-reports') -Filter 'GW_BACKUP_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)[0].FullName)
        Check ($rt2.Contains('test-db.price_log: 2600') -and -not $rt2.Contains('ΠΡΟΒΛΗΜΑ')) 'backup report: the keyed table with its rows, no problem (L343)'
        # L343: -OnlyDatabases: only that database, no folders, feeds or GitHub.
        $bOnly = Join-Path $work 'bkdb-drive2\GearWorldBackup'
        $oc = & $exe -NoProfile -ExecutionPolicy Bypass -File $bTool -Target $bOnly -HomeDir $bHome -AllowSystemDrive -PageRows 3 -NoClipboard -OnlyDatabases 'test-db2' -Apply -Approve ('ΕΓΚΡΙΝΩ BACKUP ' + $drive) | Out-Null; $oc = $LASTEXITCODE
        Check ($oc -eq 0 -and (Test-Path -LiteralPath (Join-Path $bOnly 'd1\test-db2\price_log-0001.json')) -and -not (Test-Path -LiteralPath (Join-Path $bOnly 'd1\test-db')) -and -not (Test-Path -LiteralPath (Join-Path $bOnly 'files'))) 'backup -OnlyDatabases: only that database, no folders (L343)'
        $oc2 = & $exe -NoProfile -ExecutionPolicy Bypass -File $bTool -Target $bOnly -HomeDir $bHome -AllowSystemDrive -NoClipboard -OnlyDatabases 'no-such-db' -Apply -Approve ('ΕΓΚΡΙΝΩ BACKUP ' + $drive) | Out-Null; $oc2 = $LASTEXITCODE
        Check ($oc2 -eq 2) 'backup -OnlyDatabases with a database that does not exist: nothing, exit 2 (L343)'
        Remove-Item -LiteralPath (Join-Path $bHome 'gear-world-hub\worker.js')
        Check ((Run-B @('-Apply', '-Approve', ('ΕΓΚΡΙΝΩ BACKUP ' + $drive), '-SkipDatabases')) -eq 0 -and (Test-Path -LiteralPath (Join-Path $f 'gear-world-hub\worker.js'))) 'backup again: a file deleted on the PC stays on the drive'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_FAKE_STATE -ErrorAction SilentlyContinue
    }
}

# 64. ogw-daily.ps1 (owner, 26 Dec 2026, L382): the daily renewal of the Mega Stores prices as a Windows task, with fake tools
# (Windows only: Task Scheduler). The test task has its own name and is always deleted.
if ($isWin) {
    Write-Host 'ogw-daily.ps1'
    $odRef = 'a' * 40
    $odRepo = Join-Path $work ('od\gear-world-code-' + $odRef)
    $odHome = Join-Path $work 'od-home'
    $odOut = Join-Path $work 'od-out'
    $odFake = Join-Path $work 'od-fake'
    $odTask = 'Gear World test ' + [guid]::NewGuid().ToString('N').Substring(0, 8)
    New-Item -ItemType Directory -Path (Join-Path $odRepo 'tools'), $odOut, $odFake -Force | Out-Null
    foreach ($n in @('ogw-daily.ps1', 'gw-run.ps1')) { Copy-Item -LiteralPath (Join-Path (Join-Path $repo 'tools') $n) -Destination (Join-Path $odRepo 'tools') }
    $odTool = Join-Path $odRepo 'tools\ogw-daily.ps1'
    $odLog = Join-Path $odOut 'calls.log'
    $odBody = @'
$out = $args[[array]::IndexOf($args, '-OutDir') + 1]
[System.IO.File]::AppendAllText((Join-Path $out 'calls.log'), ('NAME ' + ($args -join '|') + "`n"), (New-Object System.Text.UTF8Encoding($false)))
[System.IO.File]::WriteAllText((Join-Path $out 'REPORT_1.txt'), 'fake report NAME', (New-Object System.Text.UTF8Encoding($true)))
if (Test-Path -LiteralPath (Join-Path $out 'fail-NAME')) { exit 9 }
exit 0
'@
    Write-Utf8 (Join-Path $odFake 'linkwise-feed-download.ps1') $odBody.Replace('NAME', 'feeds').Replace('REPORT_1', 'LINKWISE_FEED_DOWNLOAD_1')
    Write-Utf8 (Join-Path $odFake 'ogw-site.ps1') $odBody.Replace('NAME', 'catalog').Replace('REPORT_1', 'OGW_SITE_CATALOG_1')
    function Run-Od([string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $odTool, '-HomeDir', $odHome, '-ToolsDir', $odFake, '-OutDir', $odOut, '-TaskName', $odTask, '-NoClipboard', '-WaitMinutes', '0') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function Od-Report {
        $f = @(Get-ChildItem -LiteralPath $odOut -Filter 'OGW_DAILY_*.txt' -File | Sort-Object LastWriteTime, Name | Select-Object -Last 1)
        if ($f.Count -eq 0) { return '' }
        return [System.IO.File]::ReadAllText($f[0].FullName, [System.Text.Encoding]::UTF8)
    }
    $odPhrase = 'ΕΓΚΡΙΝΩ ΕΡΓΑΣΙΑ MEGA STORES ΚΑΘΕ ΜΕΡΑ'
    try {
        Check ((Run-Od @()) -eq 3 -and -not (Get-ScheduledTask -TaskName $odTask -ErrorAction SilentlyContinue)) 'ogw-daily: without the Linkwise code on the computer: exit 3, no task (L382)'
        Write-Utf8 (Join-Path $odHome 'gear-world-secrets\linkwise-code.dat') 'fake'
        Check ((Run-Od @()) -eq 0 -and (Od-Report).Contains('Μόνο ανάγνωση') -and (Od-Report).Contains($odPhrase) -and -not (Get-ScheduledTask -TaskName $odTask -ErrorAction SilentlyContinue)) 'ogw-daily plan: shows the phrase, makes no task (L382)'
        Check ((Run-Od @('-Step', 'run', '-Apply')) -eq 1 -and -not (Test-Path -LiteralPath $odLog)) 'ogw-daily run without the approval kept by install: exit 1, no tool runs (L382)'
        Check ((Run-Od @('-Step', 'install', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ')) -eq 1 -and -not (Get-ScheduledTask -TaskName $odTask -ErrorAction SilentlyContinue)) 'ogw-daily install with the wrong phrase: exit 1, no task (L382)'
        Check ((Run-Od @('-Step', 'install', '-Apply', '-Time', '25:00', '-Approve', $odPhrase)) -eq 2) 'ogw-daily: a wrong time is refused (L382)'
        $odCode = Run-Od @('-Step', 'install', '-Apply', '-Approve', $odPhrase)
        $odT = Get-ScheduledTask -TaskName $odTask -ErrorAction SilentlyContinue
        $odArg = ''
        if ($odT) { $odArg = [string]$odT.Actions[0].Arguments }
        Check ($odCode -eq 0 -and $odArg.Contains('-Ref ' + $odRef) -and $odArg.Contains('-Tool ogw-daily -NoNotify -Step run -Apply') -and $odArg.Contains('-NonInteractive') -and [string]$odT.Principal.RunLevel -eq 'Limited' -and $odT.Settings.StartWhenAvailable) 'ogw-daily install: the task is there, pinned to the version, without administrator rights (L382)'
        Check (-not (Test-Path -LiteralPath $odLog) -and (Test-Path -LiteralPath (Join-Path $odHome 'gear-world-tools\mega-daily\gw-run.ps1'))) 'ogw-daily install without -RunNow: no renewal, its own gw-run.ps1 (L382)'
        # Old copies: a 10-day-old one goes, the newest of each programme and other programmes stay.
        $odOld = Join-Path $odHome 'Downloads\GW_AWIN_BULK_ARCHIVE\_old'
        foreach ($x in @(@('t1', '138', 20), @('t2', '138', 10), @('t3', '469', 10), @('t1', '11890', 20))) {
            $xf = Join-Path $odOld ('{0}\LINKWISE_{1}.csv.gz' -f $x[0], $x[1])
            Write-Utf8 $xf 'feed'
            (Get-Item -LiteralPath (Split-Path -Parent $xf)).CreationTime = (Get-Date).AddDays(-1 * $x[2])
        }
        $odCode = Run-Od @('-Step', 'run', '-Apply')
        $odCalls = @([System.IO.File]::ReadAllLines($odLog, [System.Text.Encoding]::UTF8))
        Check ($odCode -eq 0 -and $odCalls.Count -eq 2 -and $odCalls[0].StartsWith('feeds ') -and $odCalls[0].Contains('-Program|138,469,13026,11754,12158|') -and $odCalls[0].Contains('ΕΓΚΡΙΝΩ LINKWISE FEED DOWNLOAD') -and $odCalls[1].StartsWith('catalog -Step|catalog|') -and $odCalls[1].Contains('ΕΓΚΡΙΝΩ OGW ΚΑΤΑΛΟΓΟΣ') -and $odCalls[1].Contains('-NoClipboard')) 'ogw-daily run: first the 5 feeds, then the catalogue, never the clipboard (L382)'
        Check (-not (Test-Path -LiteralPath (Join-Path $odOld 't1\LINKWISE_138.csv.gz')) -and (Test-Path -LiteralPath (Join-Path $odOld 't2\LINKWISE_138.csv.gz')) -and (Test-Path -LiteralPath (Join-Path $odOld 't3\LINKWISE_469.csv.gz')) -and (Test-Path -LiteralPath (Join-Path $odOld 't1\LINKWISE_11890.csv.gz'))) 'ogw-daily run: old copies of its 5 feeds only, the newest of each stays (L382)'
        Check ((Od-Report).Contains('fake report feeds') -and (Od-Report).Contains('fake report catalog') -and (Od-Report).Contains('ΕΤΟΙΜΟ')) 'ogw-daily run: one report with both steps (L382)'
        Write-Utf8 (Join-Path $odOut 'fail-catalog') 'x'
        Check ((Run-Od @('-Step', 'run', '-Apply')) -eq 12 -and (Od-Report).Contains('🔴 ΠΡΟΒΛΗΜΑ')) 'ogw-daily run: a step that fails gives exit 12 and says so (L382)'
        Remove-Item -LiteralPath (Join-Path $odOut 'fail-catalog') -Force
        # Another Gear World command is running: with no time to wait it skips.
        Remove-Item -LiteralPath $odLog -Force
        $odSleep = Join-Path $odFake 'gw-run.ps1'
        Write-Utf8 $odSleep 'Start-Sleep -Seconds 60'
        $odP = Start-Process -FilePath $exe -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"' + $odSleep + '"'), '-Tool', 'gw-backup') -PassThru -WindowStyle Hidden
        Start-Sleep -Seconds 3
        $odCode = Run-Od @('-Step', 'run', '-Apply')
        try { $odP.Kill() } catch { }
        Check ($odCode -eq 5 -and -not (Test-Path -LiteralPath $odLog) -and (Od-Report).Contains('gw-backup')) 'ogw-daily run: another command is running: exit 5, nothing changes (L382)'
        Check ((Run-Od @('-Step', 'install', '-Apply', '-Approve', $odPhrase, '-RunNow')) -eq 0 -and @([System.IO.File]::ReadAllLines($odLog)).Count -eq 2 -and @(Get-ChildItem -LiteralPath (Join-Path $odHome 'gear-world-tools\mega-daily') -Filter 'task-before-*.xml').Count -eq 1) 'ogw-daily install -RunNow again: the old task is kept as XML and the renewal follows (L382)'
        Check ((Run-Od @('-Step', 'remove', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΣΒΗΣΙΜΟ ΕΡΓΑΣΙΑ MEGA STORES')) -eq 0 -and -not (Get-ScheduledTask -TaskName $odTask -ErrorAction SilentlyContinue) -and (Run-Od @('-Step', 'run', '-Apply')) -eq 1) 'ogw-daily remove: no task and no approval left (L382)'
    } finally {
        Unregister-ScheduledTask -TaskName $odTask -Confirm:$false -ErrorAction SilentlyContinue
    }
}

# 65. gwh-hub-v2.ps1 Get-Web (L385, 28 Dec 2026): on the laptop a connection broke while an answer was being read and
# the preview ended with exit code 1 and no report. A page that cannot be read in full must be status 0, never an error.
Write-Host 'gwh-hub-v2.ps1 Get-Web (L385)'
$gwAst = [System.Management.Automation.Language.Parser]::ParseFile((Join-Path (Join-Path $repo 'tools') 'gwh-hub-v2.ps1'), [ref]$null, [ref]$null)
$gwFns = @($gwAst.FindAll({ param($n) ($n -is [System.Management.Automation.Language.FunctionDefinitionAst]) -and ($n.Name -eq 'Get-WebOnce' -or $n.Name -eq 'Get-Web') }, $true))
Check ($gwFns.Count -eq 2) 'gwh-hub-v2.ps1: Get-WebOnce and Get-Web (L385)'
if ($gwFns.Count -eq 2) {
    foreach ($fn in $gwFns) { . ([scriptblock]::Create($fn.Extent.Text)) }
    $gwProbe = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, 0)
    $gwProbe.Start()
    $gwPort = ([System.Net.IPEndPoint]$gwProbe.LocalEndpoint).Port
    $gwProbe.Stop()
    # A server that promises 5000 bytes, sends 10 and cuts the connection, twice (the first ask and the one more).
    $gwJob = Start-Job -ArgumentList $gwPort -ScriptBlock {
        param($port)
        $l = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $port)
        $l.Start()
        $n = 0
        $until = (Get-Date).AddSeconds(60)
        while ($n -lt 2 -and (Get-Date) -lt $until) {
            if ($l.Pending()) {
                $c = $l.AcceptTcpClient()
                $s = $c.GetStream()
                $buf = New-Object byte[] 8192
                Start-Sleep -Milliseconds 200
                [void]$s.Read($buf, 0, $buf.Length)
                $h = [System.Text.Encoding]::ASCII.GetBytes("HTTP/1.1 200 OK`r`nContent-Type: text/plain`r`nContent-Length: 5000`r`nConnection: close`r`n`r`nonly ten..")
                $s.Write($h, 0, $h.Length)
                $s.Flush()
                Start-Sleep -Milliseconds 300
                $c.Client.LingerState = New-Object System.Net.Sockets.LingerOption($true, 0)
                $c.Close()
                $n++
            } else { Start-Sleep -Milliseconds 100 }
        }
        $l.Stop()
        $n
    }
    Start-Sleep -Seconds 3
    $gwThrew = ''
    $gwRes = $null
    try { $gwRes = Get-Web ('http://127.0.0.1:{0}/broken' -f $gwPort) } catch { $gwThrew = $_.Exception.Message }
    $null = @(Receive-Job -Job $gwJob -Wait -AutoRemoveJob)
    # .NET Framework may hand back the 10 bytes it got; newer .NET throws inside CopyTo. Either way: no error out of Get-Web.
    Check ($gwThrew -eq '' -and $null -ne $gwRes) ('gwh-hub-v2.ps1 Get-Web: an answer cut while it is read ends no tool (L385) ' + $gwThrew)
    Check ([regex]::IsMatch($gwFns[0].Extent.Text + $gwFns[1].Extent.Text, '(?s)try \{\s+\$ms = New-Object System\.IO\.MemoryStream\s+\$resp\.GetResponseStream\(\)\.CopyTo\(\$ms\).*?\} catch \{\s+return \$none')) 'gwh-hub-v2.ps1 Get-WebOnce: the read of the answer has its own catch (L385)'
    # Nobody answers on a closed port: status 0, asked once more after 3 seconds.
    $gwSw = [System.Diagnostics.Stopwatch]::StartNew()
    $gwRes = Get-Web ('http://127.0.0.1:{0}/closed' -f $gwPort)
    $gwSw.Stop()
    Check ($gwRes.status -eq 0 -and $gwSw.Elapsed.TotalSeconds -ge 2.5) ('gwh-hub-v2.ps1 Get-Web: a status 0 is asked once more after 3 seconds (L385) ' + [math]::Round($gwSw.Elapsed.TotalSeconds, 1))
}

# §66 (L387): the push send tool against a fake Hub on this computer. The plan sends nothing, the send needs its window
# and its phrase, every page names its languages (never an empty list, which the Hub would send to everyone) and the key
# never reaches the report.
Write-Host 'gwh-push-send.ps1 (L387)'
$psTool = Join-Path (Join-Path $repo 'tools') 'gwh-push-send.ps1'
$psCamp = [System.IO.File]::ReadAllText((Join-Path (Join-Path $repo 'tools') 'gwh-push-campaigns.json'), [System.Text.Encoding]::UTF8) | ConvertFrom-Json
$psNy = $psCamp.campaigns.'newyear-2027'
Check ($psNy -and [string]$psNy.phrase -eq ('ΕΓΚΡΙΝΩ PUSH 01/01/2027')) 'gwh-push-campaigns.json: newyear-2027 with its phrase (L387)'
$psProbe = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, 0)
$psProbe.Start()
$psPort = ([System.Net.IPEndPoint]$psProbe.LocalEndpoint).Port
$psProbe.Stop()
$psLog = Join-Path $work 'push-hub-log.txt'
[System.IO.File]::WriteAllText($psLog, '')
$psJob = Start-Job -ArgumentList $psPort, $psLog -ScriptBlock {
    param($port, $log)
    $l = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $port)
    $l.Start()
    $until = (Get-Date).AddSeconds(150)
    $enc = New-Object System.Text.UTF8Encoding($false)
    while ((Get-Date) -lt $until) {
        if (-not $l.Pending()) { Start-Sleep -Milliseconds 50; continue }
        $c = $l.AcceptTcpClient()
        try {
            $s = $c.GetStream()
            $s.ReadTimeout = 10000
            $ms = New-Object System.IO.MemoryStream
            $buf = New-Object byte[] 8192
            $head = ''
            while ($true) {
                $k = $s.Read($buf, 0, $buf.Length)
                if ($k -le 0) { break }
                $ms.Write($buf, 0, $k)
                $all = $enc.GetString($ms.ToArray())
                $hi = $all.IndexOf("`r`n`r`n")
                if ($hi -ge 0) { $head = $all.Substring(0, $hi); break }
            }
            if ($head -match '(?im)^Expect:\s*100-continue') { $b = $enc.GetBytes("HTTP/1.1 100 Continue`r`n`r`n"); $s.Write($b, 0, $b.Length) }
            $len = 0
            if ($head -match '(?im)^Content-Length:\s*(\d+)') { $len = [int]$Matches[1] }
            $hb = $enc.GetBytes($head + "`r`n`r`n").Length
            while ($ms.Length - $hb -lt $len) { $k = $s.Read($buf, 0, $buf.Length); if ($k -le 0) { break }; $ms.Write($buf, 0, $k) }
            $raw = $ms.ToArray()
            $body = $enc.GetString($raw, $hb, $raw.Length - $hb)
            $auth = ($head -match '(?im)^Authorization:\s*Bearer test-key-L387\s*$')
            $m = $body | ConvertFrom-Json
            if ($m.dry_run -and [string]$m.title -eq 'Gear World') {
                $out = '{"ok":true,"dry_run":true,"groups":[{"kind":"web","lang":"el","country":"GR","n":2},{"kind":"expo","lang":"el","country":"GR","n":1},{"kind":"web","lang":"en-GB","country":"GB","n":3},{"kind":"web","lang":"de","country":"DE","n":4}]}'
            } elseif ($m.dry_run) {
                $out = '{"ok":true,"dry_run":true,"groups":[]}'
            } else {
                $next = 'null'
                if (@($m.kinds) -contains 'web' -and [int]$m.after_id -eq 0) { $next = '7' }
                $out = '{"ok":true,"sent":1,"removed":0,"failed":0,"next_after_id":' + $next + '}'
            }
            [System.IO.File]::AppendAllText($log, ('{0}|{1}' -f $auth, $body) + "`n", $enc)
            $ob = $enc.GetBytes($out)
            $hd = $enc.GetBytes(('HTTP/1.1 {0} OK' -f $(if ($auth) { 200 } else { 403 })) + "`r`nContent-Type: application/json`r`nContent-Length: " + $ob.Length + "`r`nConnection: close`r`n`r`n")
            $s.Write($hd, 0, $hd.Length)
            $s.Write($ob, 0, $ob.Length)
            $s.Flush()
        } catch { } finally { $c.Close() }
    }
    $l.Stop()
}
Start-Sleep -Seconds 3
$psKey = Join-Path $work 'push-key.dat'
[System.IO.File]::WriteAllText($psKey, (ConvertTo-SecureString 'test-key-L387' -AsPlainText -Force | ConvertFrom-SecureString), [System.Text.Encoding]::ASCII)
$psExe = (Get-Process -Id $PID).Path
function Run-PushTool([string]$name, [string[]]$more) {
    $out = Join-Path $work ('push-out-' + $name)
    $before = @([System.IO.File]::ReadAllLines($psLog)).Count
    $args1 = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $psTool, '-Base', ('http://127.0.0.1:{0}' -f $psPort), '-TokenFile', $psKey, '-OutDir', $out, '-NoClipboard') + $more
    & $psExe @args1 *> $null
    $code = $LASTEXITCODE
    $rep = ''
    $f = @(Get-ChildItem -LiteralPath $out -Filter 'GWH_PUSH_SEND_*.txt' -ErrorAction SilentlyContinue)
    if ($f.Count -gt 0) { $rep = [System.IO.File]::ReadAllText($f[0].FullName, [System.Text.Encoding]::UTF8) }
    $reqs = @([System.IO.File]::ReadAllLines($psLog) | Select-Object -Skip $before)
    return @{ code = $code; rep = $rep; reqs = $reqs; sends = @($reqs | Where-Object { $_ -notmatch '"dry_run":true' }) }
}
$r1 = Run-PushTool 'plan' @('-Step', 'plan')
Check ($r1.code -eq 0 -and $r1.rep.Contains('ΣΧΕΔΙΟ ΕΤΟΙΜΟ') -and $r1.sends.Count -eq 0 -and $r1.reqs.Count -ge 4) ('gwh-push-send.ps1 plan: nothing is sent, only the Hub''s dry_run (L387) code ' + $r1.code + ', sends ' + $r1.sends.Count)
Check (-not $r1.rep.Contains('test-key-L387') -and @($r1.reqs | Where-Object { $_ -notlike 'True|*' }).Count -eq 0) 'gwh-push-send.ps1: the key only in the header, never in the report (L387)'
Check ($r1.rep.Contains('Happy New Year from Gear World') -and $r1.rep.Contains('Καλή Χρονιά από το Gear World!') -and -not $r1.rep.Contains(' de ')) 'gwh-push-send.ps1 plan: the UK and the Greek text, nothing for other languages (L387)'
$r2 = Run-PushTool 'early' @('-Step', 'send', '-Apply', '-Approve', 'EGKRINO PUSH 01/01/2027', '-NowUtc', '2026-12-31T12:00:00Z')
Check ($r2.code -eq 7 -and $r2.sends.Count -eq 0) ('gwh-push-send.ps1 send before 01/01 10:00 UTC without -Wait: nothing sent (L387) code ' + $r2.code)
$r3 = Run-PushTool 'late' @('-Step', 'send', '-Apply', '-Approve', 'EGKRINO PUSH 01/01/2027', '-NowUtc', '2027-01-01T21:00:00Z')
Check ($r3.code -eq 8 -and $r3.sends.Count -eq 0) ('gwh-push-send.ps1 send after the window: nothing sent (L387) code ' + $r3.code)
$r4 = Run-PushTool 'nophrase' @('-Step', 'send', '-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB ALL', '-NowUtc', '2027-01-01T10:05:00Z')
Check ($r4.code -eq 1 -and $r4.sends.Count -eq 0) ('gwh-push-send.ps1 send with another phrase: nothing sent (L387) code ' + $r4.code)
$r5 = Run-PushTool 'send' @('-Step', 'send', '-Apply', '-Approve', 'EGKRINO PUSH 01/01/2027', '-NowUtc', '2027-01-01T10:05:00Z')
$psSent = @($r5.sends | ForEach-Object { ($_ -replace '^[^|]*\|', '') | ConvertFrom-Json })
$psGr = @($psSent | Where-Object { [string]$_.title -eq 'Καλή Χρονιά από το Gear World!' })
$psUk = @($psSent | Where-Object { [string]$_.title -eq 'Happy New Year from Gear World 🎉' })
$psLangOk = (@($psSent | Where-Object { @($_.langs).Count -eq 0 }).Count -eq 0)
Check ($r5.code -eq 0 -and $psGr.Count -eq 3 -and $psUk.Count -eq 2 -and $psLangOk) ('gwh-push-send.ps1 send: GR browsers 2 pages and app 1, UK browsers 2 pages, every page with its languages (L387) code ' + $r5.code + ', GR ' + $psGr.Count + ', UK ' + $psUk.Count)
Check (@($r5.sends | Where-Object { $_ -notmatch '"langs":\["(el|en-GB)"\]' -or $_ -notmatch '"kinds":\["(web|expo)"\]' }).Count -eq 0) 'gwh-push-send.ps1 send: languages and kind always go as lists, also in Windows PowerShell 5.1 (L387)'
Check ((@($psGr | Where-Object { (@($_.langs) -join ',') -ne 'el' }).Count -eq 0) -and (@($psUk | Where-Object { (@($_.langs) -join ',') -ne 'en-GB' }).Count -eq 0) -and (@($psSent | Where-Object { [string]$_.id -ne 'newyear-2027' }).Count -eq 0)) 'gwh-push-send.ps1 send: Greek only to el, English only to en-GB, never de (L387)'
Check ((@($psGr | Where-Object { @($_.kinds) -contains 'expo' -and [string]$_.url -like '*utm_medium=app*' }).Count -eq 1) -and (@($psSent | Where-Object { @($_.kinds) -contains 'web' -and [int]$_.after_id -eq 7 }).Count -eq 2)) 'gwh-push-send.ps1 send: the app gets url_app, the next page starts after the last id (L387)'
Stop-Job -Job $psJob -ErrorAction SilentlyContinue
Remove-Job -Job $psJob -Force -ErrorAction SilentlyContinue

# 67. adtraction-key.ps1 (L389, 28 Dec 2026): one Adtraction key for the computer and the sales sync Worker, with a fake
# Adtraction and a fake wrangler (Windows only: DPAPI, .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'adtraction-key.ps1 (checks first, key tested, DPAPI and Worker secret, L389)'
    $akDir = Join-Path $work 'ak'
    $akBin = Join-Path $akDir 'bin'
    $akOut = Join-Path $akDir 'out'
    New-Item -ItemType Directory -Path $akBin, $akOut -Force | Out-Null
    $akKey = 'NEWKEY' + 'abcdef0123456789XYZ'
    $akKeyFile = Join-Path $akDir 'typed.txt'
    $akSecret = Join-Path $akDir 'adtraction-token.dat'
    $akChannel = Join-Path $akDir 'channel.txt'
    $akPut = Join-Path $akDir 'put.txt'
    [System.IO.File]::WriteAllText((Join-Path $akBin 'npx.cmd'), (@('@echo off',
        'if "%3"=="whoami" echo You are logged in with an OAuth Token, associated with the email x',
        'if "%3 %4"=="secret list" if exist "%GW_FAKE_AK%\nosecret.flag" (echo []) else (echo [{ "name": "ADTRACTION_TOKEN", "type": "secret_text" }])',
        'if "%3 %4"=="secret put" goto put', 'exit /b 0', ':put',
        'if exist "%GW_FAKE_AK%\putfail.flag" exit /b 1',
        'findstr "^" > "%GW_FAKE_AK%\put.txt"', 'echo %* > "%GW_FAKE_AK%\put-args.txt"', 'exit /b 0') -join "`r`n") + "`r`n", [System.Text.Encoding]::ASCII)
    $akSrv = Join-Path $akDir 'server.js'
    Write-Utf8 $akSrv @'
const http = require('http');
http.createServer((q, s) => {
  q.resume();
  q.on('end', () => {
    if (q.headers['x-token'] !== process.argv[2]) { s.writeHead(401); return s.end('{}'); }
    s.writeHead(200, { 'Content-Type': 'application/json' });
    s.end(JSON.stringify([{ programId: 1500, programName: 'Living Chic', market: 'GB', currency: 'GBP', approvalStatus: 1, feeds: [] }]));
  });
}).listen(8797, '127.0.0.1');
'@
    $akProc = Start-Process -FilePath (Get-Command node).Source -ArgumentList @($akSrv, $akKey) -PassThru -WindowStyle Hidden
    Start-Sleep -Seconds 2
    $akOldPath = $env:Path
    $env:Path = $akBin + ';' + $env:Path
    $env:GW_FAKE_AK = $akDir
    try {
        $akTool = Join-Path (Join-Path $repo 'tools') 'adtraction-key.ps1'
        $akArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $akTool, '-Channel', '12345', '-Base', 'http://127.0.0.1:8797', '-SecretFile', $akSecret, '-ChannelFile', $akChannel,
            '-KeyFromFile', $akKeyFile, '-OutDir', $akOut, '-NoClipboard')
        $akYes = @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ ΚΛΕΙΔΙ ADTRACTION')
        Write-Utf8 $akKeyFile $akKey
        & $exe @akArgs | Out-Null
        Check ($LASTEXITCODE -eq 0 -and -not (Test-Path -LiteralPath $akSecret) -and -not (Test-Path -LiteralPath $akPut)) 'adtraction-key: without -Apply nothing changes'
        & $exe @($akArgs + @('-Apply', '-Approve', 'wrong')) | Out-Null
        Check ($LASTEXITCODE -eq 1 -and -not (Test-Path -LiteralPath $akSecret) -and -not (Test-Path -LiteralPath $akPut)) 'adtraction-key: a wrong phrase changes nothing'
        Write-Utf8 (Join-Path $akDir 'nosecret.flag') 'x'
        & $exe @($akArgs + $akYes) | Out-Null
        Check ($LASTEXITCODE -eq 5 -and -not (Test-Path -LiteralPath $akSecret)) 'adtraction-key: without the Worker secret it stops before the key is asked'
        Remove-Item -LiteralPath (Join-Path $akDir 'nosecret.flag')
        Write-Utf8 $akKeyFile ('WRONG' + 'KEY0123456789abcdef')
        & $exe @($akArgs + $akYes) | Out-Null
        Check ($LASTEXITCODE -eq 1 -and -not (Test-Path -LiteralPath $akSecret) -and -not (Test-Path -LiteralPath $akPut)) 'adtraction-key: a key that Adtraction refuses is kept nowhere'
        Write-Utf8 $akKeyFile $akKey
        Write-Utf8 (Join-Path $akDir 'putfail.flag') 'x'
        & $exe @($akArgs + $akYes) | Out-Null
        Check ($LASTEXITCODE -eq 12 -and (Test-Path -LiteralPath $akSecret) -and -not (Test-Path -LiteralPath $akPut)) 'adtraction-key: a Worker that did not take the key is a clear problem (12)'
        Remove-Item -LiteralPath (Join-Path $akDir 'putfail.flag')
        & $exe @($akArgs + $akYes + @('-UseSaved')) | Out-Null
        Check ($LASTEXITCODE -eq 0 -and ([System.IO.File]::ReadAllText($akPut)).Trim() -ceq $akKey) 'adtraction-key -UseSaved: the kept key goes to the Worker'
        Remove-Item -LiteralPath $akPut, $akSecret, $akChannel
        & $exe @($akArgs + $akYes) | Out-Null
        Check ($LASTEXITCODE -eq 0 -and ([System.IO.File]::ReadAllText($akPut)).Trim() -ceq $akKey -and ([System.IO.File]::ReadAllText($akChannel)) -eq '12345') 'adtraction-key: the new key is on the computer and in the Worker'
        Check (([System.IO.File]::ReadAllText((Join-Path $akDir 'put-args.txt'))).Contains('secret put ADTRACTION_TOKEN --name gear-world-network-sync')) 'adtraction-key: only that secret of that Worker'
        Check (-not ([System.IO.File]::ReadAllText($akSecret)).Contains($akKey)) 'adtraction-key: the key on the computer is encrypted'
        $akAll = (@(Get-ChildItem -LiteralPath $akOut -Filter 'ADTRACTION_KEY_*.txt') | ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }) -join "`n"
        Check ($akAll.Contains('ΕΤΟΙΜΟ') -and -not $akAll.Contains($akKey) -and -not ([System.IO.File]::ReadAllText((Join-Path $akDir 'put-args.txt'))).Contains($akKey)) 'adtraction-key: the key is in no report and in no command line'
    } finally {
        $env:Path = $akOldPath
        $env:GW_FAKE_AK = $null
        if ($akProc -and -not $akProc.HasExited) { Stop-Process -Id $akProc.Id -Force -ErrorAction SilentlyContinue }
    }
}

Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue

Write-Host ''
Write-Host ('{0} passed, {1} failed' -f $passes, $failures.Count)
if ($failures.Count -gt 0) { exit 1 }
exit 0
