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
if ($env:CI -eq 'true' -and $isWin) {
    Check ($PSVersionTable.PSVersion.Major -eq 5) 'CI runs on Windows PowerShell 5.1'
}

# 1. Every .ps1 parses without errors, and any .ps1 with non-ASCII text starts with a UTF-8 BOM
Write-Host 'Syntax and encoding'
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
        Check ($r4.Contains('gw-site-snapshot v2')) 'report shows tool version'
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

    # gw-feed-gaps.ps1: read-only scan of every feed in the archive for the thin categories
    $gapsTool = Join-Path (Join-Path $repo 'tools') 'gw-feed-gaps.ps1'
    $gapsOut = Join-Path $work 'gaps'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $gapsTool -Archive $arch -OutDir $gapsOut -NoClipboard
    Check ($LASTEXITCODE -eq 0) 'feed gaps: exit code 0'
    $gapsReports = @(Get-ChildItem -LiteralPath $gapsOut -Filter 'GW_FEED_GAPS_*.txt' -ErrorAction SilentlyContinue)
    Check ($gapsReports.Count -eq 1) 'feed gaps: one report written'
    if ($gapsReports.Count -ge 1) {
        $gr = [System.IO.File]::ReadAllText($gapsReports[0].FullName)
        Check ($gr.Contains('Feed files: 1') -and $gr.Contains('Nothing was imported')) 'feed gaps: report lists the feed and says nothing was imported'
    }
    Check ((Get-FileHash -LiteralPath $gzPath -Algorithm SHA256).Hash -eq $archHash) 'feed gaps: Awin archive unchanged'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $gapsTool -Archive (Join-Path $work 'no-such-folder') -OutDir $gapsOut -NoClipboard
    Check ($LASTEXITCODE -eq 2) 'feed gaps: missing archive gives exit code 2'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool gw-feed-gaps -Archive $arch -OutDir (Join-Path $work 'gaps-run') -NoClipboard
    Check ($LASTEXITCODE -eq 0 -and @(Get-ChildItem -LiteralPath (Join-Path $work 'gaps-run') -Filter '*.txt' -ErrorAction SilentlyContinue).Count -eq 1) 'feed gaps: runs through gw-run'

    $runOut = Join-Path $work 'plan-run'
    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool tgw-import-plan -Archive $arch -OutDir $runOut -NoClipboard
    Check ($LASTEXITCODE -eq 0) 'gw-run: runs a tool from a local copy'
    Check (@(Get-ChildItem -LiteralPath $runOut -Directory -ErrorAction SilentlyContinue).Count -eq 1) 'gw-run: passes the arguments to the tool'

    & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -LocalRepo $repo -Tool 'bad name!' -NoClipboard
    Check ($LASTEXITCODE -eq 2) 'gw-run: rejects a bad tool name'

    if ($env:CI -eq 'true' -and $env:GITHUB_SHA) {
        $dlOut = Join-Path $work 'plan-download'
        & $exe -NoProfile -ExecutionPolicy Bypass -File $runTool -Ref $env:GITHUB_SHA -Tool tgw-import-plan -Archive $arch -OutDir $dlOut -NoClipboard
        Check ($LASTEXITCODE -eq 0) 'gw-run: downloads this commit from GitHub and runs the tool'
        Check (@(Get-ChildItem -LiteralPath $dlOut -Directory -ErrorAction SilentlyContinue).Count -eq 1) 'gw-run: downloaded tool wrote its report'
    }
} else {
    Write-Host '  (Node.js not installed: import plan tests skipped)' -ForegroundColor Yellow
}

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
        $reports = @(Get-ChildItem -LiteralPath $cfOut -Filter 'TGW_CLOUDFLARE_*.txt' -ErrorAction SilentlyContinue)
        Check ($reports.Count -ge 6) 'cloudflare: a report for every run'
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

# 7. gw-app-brand.ps1: copies the app brand pack to a new folder (read-only without -Apply and the phrase)
Write-Host 'gw-app-brand.ps1'
$brandTool = Join-Path (Join-Path $repo 'tools') 'gw-app-brand.ps1'
$brandTarget = Join-Path (Join-Path $work 'gear-world-app') 'brand'
$brandOut = Join-Path $work 'brand-out'
$brandSrc = Join-Path (Join-Path $repo 'app') 'brand'
$srcCount = @(Get-ChildItem -LiteralPath $brandSrc -Recurse -File).Count
Check ($srcCount -ge 40) 'brand pack: at least 40 files in app/brand'
foreach ($rel in @('ios/AppIcon-1024.png', 'android/play-store-icon-512.png', 'android/play-feature-graphic-1024x500.png', 'expo/icon.png', 'expo/adaptive-icon.png', 'splash/splash-1284x2778.png', 'svg/icon-1024.svg')) {
    Check (Test-Path -LiteralPath (Join-Path $brandSrc $rel)) ('brand pack has ' + $rel)
}
& $exe -NoProfile -ExecutionPolicy Bypass -File $brandTool -Target $brandTarget -OutDir $brandOut -NoClipboard -NoOpen
Check ($LASTEXITCODE -eq 0 -and -not (Test-Path -LiteralPath $brandTarget)) 'brand: check only, nothing written'
& $exe -NoProfile -ExecutionPolicy Bypass -File $brandTool -Target $brandTarget -OutDir $brandOut -NoClipboard -NoOpen -Apply -Approve 'ΕΓΚΡΙΝΩ ΚΑΤΙ ΑΛΛΟ'
Check ($LASTEXITCODE -eq 4 -and -not (Test-Path -LiteralPath $brandTarget)) 'brand: wrong phrase changes nothing'
& $exe -NoProfile -ExecutionPolicy Bypass -File $brandTool -Target $brandTarget -OutDir $brandOut -NoClipboard -NoOpen -Apply -Approve 'ΕΓΚΡΙΝΩ GEAR WORLD APP LOGO'
Check ($LASTEXITCODE -eq 0 -and @(Get-ChildItem -LiteralPath $brandTarget -Recurse -File).Count -eq $srcCount) 'brand: pack copied with the phrase'
$sampleSrc = (Get-FileHash -LiteralPath (Join-Path $brandSrc 'ios/AppIcon-1024.png') -Algorithm SHA256).Hash
$sampleDst = (Get-FileHash -LiteralPath (Join-Path $brandTarget 'ios/AppIcon-1024.png') -Algorithm SHA256).Hash
Check ($sampleSrc -eq $sampleDst) 'brand: copied files are identical'
& $exe -NoProfile -ExecutionPolicy Bypass -File $brandTool -Target $brandTarget -OutDir $brandOut -NoClipboard -NoOpen -Apply -Approve 'ΕΓΚΡΙΝΩ GEAR WORLD APP LOGO'
$brandBackups = @(Get-ChildItem -LiteralPath (Join-Path (Join-Path $work 'gear-world-app') 'backups') -Directory -ErrorAction SilentlyContinue)
Check ($LASTEXITCODE -eq 0 -and $brandBackups.Count -eq 1) 'brand: existing folder moved to backup first'
Check (@(Get-ChildItem -LiteralPath $brandOut -Filter 'GW_APP_BRAND_*.txt').Count -ge 1) 'brand: report written'
& $exe -NoProfile -ExecutionPolicy Bypass -File $brandTool -Target $brandTarget -OutDir $brandOut -NoClipboard -NoOpen -Apply -Approve 'ΕΓΚΡΙΝΩ GEAR WORLD APP LOGO' -Store pl
$brandReport = Get-ChildItem -LiteralPath $brandOut -Filter 'GW_APP_BRAND_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1
$brandText = [System.IO.File]::ReadAllText($brandReport.FullName)
Check ($LASTEXITCODE -eq 0 -and $brandText.Contains('gear-world-pl-1-home.jpg') -and $brandText.Contains('listing-pl-PL.md') -and $brandText.Contains('appstore-pl-PL.md')) 'brand -Store pl: lists the Polish store texts and screenshots'
Check ($brandText.Contains('Google Play: 6 screenshots') -and $brandText.Contains('App Store (iPhone): 6 screenshots')) 'brand -Store pl: 6 Play and 6 iPhone screenshots'
& $exe -NoProfile -ExecutionPolicy Bypass -File $brandTool -Target $brandTarget -OutDir $brandOut -NoClipboard -NoOpen -Store 'p;l'
Check ($LASTEXITCODE -eq 2) 'brand -Store: a wrong language stops before anything'

# 8. gwh-legal-pages.ps1 with a fake hub folder and a fake wrangler (Windows only: runs .cmd files)
if ($isWin -and (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host 'gwh-legal-pages.ps1 (fake hub, fake wrangler)'
    $lpTool = Join-Path $repo 'tools\gwh-legal-pages.ps1'
    $lpHub = Join-Path $work 'lp-hub'
    $lpState = Join-Path $work 'lp-state'
    $lpBin = Join-Path $work 'lp-bin'
    $lpOut = Join-Path $work 'lp-out'
    New-Item -ItemType Directory -Path $lpState, $lpBin -Force | Out-Null
    & node (Join-Path $repo 'tests\fixtures\make-hub-fixture.mjs') $lpHub
    Add-Content -LiteralPath (Join-Path $lpHub 'wrangler.toml') -Value "`n[assets]`ndirectory = `"public`"`nbinding = `"ASSETS`"`n"
    $lpIndex = Join-Path $lpHub 'public\index.html'
    $footer = "  <footer>`r`n    <div class=`"container footer-inner`">`r`n      <span>&copy; <span id=`"year`"></span> Gear World. All rights reserved.</span>`r`n    </div>`r`n  </footer>`r`n</body>"
    [System.IO.File]::WriteAllText($lpIndex, ([System.IO.File]::ReadAllText($lpIndex)).Replace('</body>', $footer))
    $lpFake = @(
        '@echo off',
        'echo %* >> "%GW_LP_STATE%\calls.log"',
        'echo %* | findstr /C:"deployments list" >nul && goto deps',
        'echo %* | findstr /C:" deploy" >nul && goto ok',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':deps',
        'echo []',
        'exit /b 0',
        ':ok',
        'echo OK',
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $lpBin 'npx.cmd'), $lpFake + "`r`n", [System.Text.Encoding]::ASCII)
    $oldPath = $env:PATH
    $env:PATH = $lpBin + ';' + $oldPath
    $env:GW_LP_STATE = $lpState
    $lpCalls = Join-Path $lpState 'calls.log'
    function Run-Lp([string]$dir, [string[]]$a) {
        $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $lpTool, '-HubDir', $dir, '-OutDir', $lpOut, '-SkipOnline', '-NoClipboard') + $a
        & $exe @all | Out-Null
        return $LASTEXITCODE
    }
    function LpCalls { if (Test-Path -LiteralPath $lpCalls) { return [System.IO.File]::ReadAllText($lpCalls) } else { return '' } }
    try {
        $before = [System.IO.File]::ReadAllText($lpIndex)
        Check ((Run-Lp $lpHub @()) -eq 0) 'legal pages check: exit 0'
        Check ([System.IO.File]::ReadAllText($lpIndex) -eq $before -and -not (Test-Path -LiteralPath (Join-Path $lpHub 'public\privacy')) -and -not ((LpCalls) -match ' deploy')) 'legal pages check: changes nothing'
        Check ((Run-Lp $lpHub @('-Apply', '-Approve', 'yes')) -eq 1 -and [System.IO.File]::ReadAllText($lpIndex) -eq $before) 'legal pages wrong phrase: changes nothing'
        Check ((Run-Lp $lpHub @('-Apply', '-Approve', 'EGKRINO HUB LEGAL PAGES')) -eq 0) 'legal pages with approval: exit 0'
        $after = [System.IO.File]::ReadAllText($lpIndex)
        Check ($after.Contains('GWH-LEGAL-LINKS') -and (Test-Path -LiteralPath (Join-Path $lpHub 'public\privacy\index.html')) -and (Test-Path -LiteralPath (Join-Path $lpHub 'public\legal\legal.css'))) 'legal pages: pages and footer links written'
        Check ((LpCalls) -match ' deploy') 'legal pages: hub deployed'
        $rb = @(Get-ChildItem -LiteralPath (Join-Path $lpHub 'backups') -Recurse -Filter 'ROLLBACK.txt')
        Check ($rb.Count -eq 1 -and ([System.IO.File]::ReadAllText((Join-Path $rb[0].DirectoryName 'index.html'))) -eq $before) 'legal pages: backup of index.html and rollback written'
        Check ((Run-Lp $lpHub @()) -eq 0 -and [System.IO.File]::ReadAllText($lpIndex) -eq $after) 'legal pages second check: nothing more to do'
        $lpBroken = Join-Path $work 'lp-broken'
        & node (Join-Path $repo 'tests\fixtures\make-hub-fixture.mjs') $lpBroken
        Add-Content -LiteralPath (Join-Path $lpBroken 'wrangler.toml') -Value "`n[assets]`ndirectory = `"public`"`n"
        Check ((Run-Lp $lpBroken @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ HUB LEGAL PAGES')) -eq 6 -and -not (Test-Path -LiteralPath (Join-Path $lpBroken 'public\privacy'))) 'legal pages: unexpected footer changes nothing'
    } finally {
        $env:PATH = $oldPath
        Remove-Item Env:\GW_LP_STATE -ErrorAction SilentlyContinue
    }
}

# 9. gw-app-dev.ps1: copies the app to a new folder (read-only without -Apply and the phrase). Install and start are skipped here.
Write-Host 'gw-app-dev.ps1'
$adTool = Join-Path $repo 'tools\gw-app-dev.ps1'
$adTarget = Join-Path (Join-Path $work 'gear-world-app') 'mobile'
$adOut = Join-Path $work 'ad-out'
function Run-Ad([string[]]$a) {
    $all = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $adTool, '-Target', $adTarget, '-OutDir', $adOut, '-SkipNodeCheck', '-SkipInstall', '-NoStart', '-NoClipboard') + $a
    & $exe @all | Out-Null
    return $LASTEXITCODE
}
Check ((Run-Ad @()) -eq 0 -and -not (Test-Path -LiteralPath $adTarget)) 'app dev check: nothing written'
Check ((Run-Ad @('-Apply', '-Approve', 'yes')) -eq 1 -and -not (Test-Path -LiteralPath $adTarget)) 'app dev wrong phrase: nothing written'
Check ((Run-Ad @('-Apply', '-Approve', 'EGKRINO GEAR WORLD APP SETUP')) -eq 0) 'app dev with approval: exit 0'
Check ((Test-Path -LiteralPath (Join-Path $adTarget 'package.json')) -and (Test-Path -LiteralPath (Join-Path $adTarget 'package-lock.json')) -and (Test-Path -LiteralPath (Join-Path $adTarget 'src\app\(tabs)\index.tsx')) -and -not (Test-Path -LiteralPath (Join-Path $adTarget 'node_modules'))) 'app dev: app code copied, without node_modules'
$adJson = Join-Path $adTarget 'app.json'
[System.IO.File]::WriteAllText($adJson, ([System.IO.File]::ReadAllText($adJson)).Replace('"slug": "gear-world",', '"slug": "gear-world", "extra": { "eas": { "projectId": "test-project-id-123" } },'))
Check ((Run-Ad @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ GEAR WORLD APP SETUP')) -eq 0 -and @(Get-ChildItem -LiteralPath (Join-Path (Join-Path $work 'gear-world-app') 'backups') -Directory -Filter 'mobile-*' -ErrorAction SilentlyContinue).Count -eq 1) 'app dev: existing folder moved to backup first'
Check (([System.IO.File]::ReadAllText($adJson) | ConvertFrom-Json).expo.extra.eas.projectId -eq 'test-project-id-123') 'app dev: Expo project link kept after a new copy'
Check (([System.IO.File]::ReadAllText($adJson) | ConvertFrom-Json).expo.updates.url -eq 'https://u.expo.dev/test-project-id-123') 'app dev: updates address made from the Expo project link (1.0.2)'
Check ((Run-Ad @('-StartOnly')) -eq 2) 'app dev start-only: refuses when packages are not installed'
Check ((Run-Ad @('-BuildApk', '-BuildApprove', 'ΕΓΚΡΙΝΩ GEAR WORLD APP BUILD')) -eq 2) 'app dev build: refuses when packages are not installed'

# 9b. Test APK build with a fake npx (Windows only: runs a .cmd file). Nothing is sent anywhere.
if ($isWin) {
    $adBin = Join-Path $work 'ad-bin'
    $adState = Join-Path $work 'ad-state'
    New-Item -ItemType Directory -Path $adBin, $adState, (Join-Path $adTarget 'node_modules') -Force | Out-Null
    $fakeBuildId = [guid]::NewGuid().ToString()
    $fakeIosId = [guid]::NewGuid().ToString()
    $fakeAabId = [guid]::NewGuid().ToString()
    $fakeGroup = [guid]::NewGuid().ToString()
    $fakeEas = @(
        '@echo off',
        'echo %* >> "%GW_FAKE_STATE%\calls.log"',
        'echo %* | findstr /C:"whoami" >nul && goto whoami',
        'echo %* | findstr /C:"update:roll-back-to-embedded" >nul && goto undo',
        'echo %* | findstr /C:"update --channel" >nul && goto upd',
        'echo %* | findstr /C:"status --non-interactive" >nul && goto snap',
        'echo %* | findstr /C:"build:list --platform ios --status finished" >nul && goto iosdone',
        'echo %* | findstr /C:"submit --platform ios --id" >nul && goto iossubmit',
        'echo %* | findstr /C:"build --platform android --profile preview" >nul && goto build',
        'echo %* | findstr /C:"build --platform ios --profile production --auto-submit" >nul && goto ios',
        'echo %* | findstr /C:"build:list --platform ios" >nul && goto ioslist',
        'echo %* | findstr /C:"build:view" >nul && goto aabview',
        'echo %* | findstr /C:"build --platform android --profile production" >nul && goto aab',
        'echo unknown command 1>&2',
        'exit /b 1',
        ':iosdone',
        ('echo [{"id":"' + $fakeIosId + '","platform":"IOS","status":"FINISHED","appVersion":"1.0.1","appBuildVersion":"5"}]'),
        'exit /b 0',
        ':iossubmit',
        'echo Submitted to TestFlight',
        'exit /b 0',
        ':snap',
        'echo Recent builds: iOS 1.0.1 (5) in queue',
        'exit /b 0',
        ':whoami',
        'if defined GW_FAKE_NOLOGIN exit /b 1',
        'echo gearworld',
        'exit /b 0',
        ':build',
        'if not "%EAS_NO_VCS%"=="1" exit /b 7',
        ('echo [{"id":"' + $fakeBuildId + '","platform":"ANDROID","status":"NEW"}]'),
        'exit /b 0',
        ':ios',
        'if not "%EAS_NO_VCS%"=="1" exit /b 7',
        'echo Build queued',
        'exit /b 0',
        ':ioslist',
        ('echo [{"id":"' + $fakeIosId + '","platform":"IOS","status":"IN_QUEUE"}]'),
        'exit /b 0',
        ':aab',
        'if not "%EAS_NO_VCS%"=="1" exit /b 7',
        ('echo [{"id":"' + $fakeAabId + '","platform":"ANDROID","status":"NEW"}]'),
        'exit /b 0',
        ':upd',
        'if not "%EAS_NO_VCS%"=="1" exit /b 7',
        'if defined GW_FAKE_UPDATE_FAIL exit /b 5',
        ('echo [{"id":"' + [guid]::NewGuid().ToString() + '","group":"' + $fakeGroup + '","runtimeVersion":"1.0.3","platform":"android"}]'),
        'exit /b 0',
        ':undo',
        'if not "%EAS_NO_VCS%"=="1" exit /b 7',
        ('echo [{"id":"' + [guid]::NewGuid().ToString() + '","group":"' + [guid]::NewGuid().ToString() + '","isRollBackToEmbedded":true}]'),
        'exit /b 0',
        ':aabview',
        ('echo {"id":"' + $fakeAabId + '","status":"%GW_FAKE_AAB_STATUS%","appVersion":"1.0.1","appBuildVersion":"7","artifacts":{"buildUrl":"%GW_FAKE_AAB_URL%"}}'),
        'exit /b 0'
    ) -join "`r`n"
    [System.IO.File]::WriteAllText((Join-Path $adBin 'npx.cmd'), $fakeEas + "`r`n", [System.Text.Encoding]::ASCII)
    $adOldPath = $env:PATH
    $env:PATH = $adBin + ';' + $adOldPath
    $env:GW_FAKE_STATE = $adState
    $adCalls = Join-Path $adState 'calls.log'
    function AdCalls { if (Test-Path -LiteralPath $adCalls) { return [System.IO.File]::ReadAllText($adCalls) } else { return '' } }
    try {
        Check ((Run-Ad @('-BuildApk', '-BuildApprove', 'yes')) -eq 1 -and -not ((AdCalls) -match 'build')) 'app build wrong phrase: nothing sent'
        $before = @(Get-ChildItem -LiteralPath (Join-Path (Join-Path $work 'gear-world-app') 'backups') -Directory -Filter 'mobile-*').Count
        Check ((Run-Ad @('-Apply', '-Approve', 'ΕΓΚΡΙΝΩ GEAR WORLD APP SETUP', '-BuildApk', '-BuildApprove', 'wrong')) -eq 1) 'app setup + build with a wrong build phrase: stops'
        Check (@(Get-ChildItem -LiteralPath (Join-Path (Join-Path $work 'gear-world-app') 'backups') -Directory -Filter 'mobile-*').Count -eq $before -and -not ((AdCalls) -match 'build')) 'app setup + build with a wrong build phrase: nothing changed, nothing sent'
        $env:GW_FAKE_NOLOGIN = '1'
        Check ((Run-Ad @('-BuildApk', '-BuildApprove', 'ΕΓΚΡΙΝΩ GEAR WORLD APP BUILD')) -eq 4 -and -not ((AdCalls) -match 'profile')) 'app build: not logged in to Expo gives exit 4, no build'
        Remove-Item Env:\GW_FAKE_NOLOGIN
        Check ((Run-Ad @('-BuildApk', '-BuildApprove', 'EGKRINO GEAR WORLD APP BUILD')) -eq 0) 'app build with approval: exit 0'
        Check ((AdCalls) -match 'eas-cli@latest build --platform android --profile preview --non-interactive --no-wait --json') 'app build: preview APK only, no store submit'
        Check (-not ((AdCalls) -match 'submit|production')) 'app build: never submits to a store'
        $adRep = @(Get-ChildItem -LiteralPath $adOut -Filter 'GW_APP_DEV_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)
        Check ($adRep.Count -eq 1 -and ([System.IO.File]::ReadAllText($adRep[0].FullName)).Contains('https://expo.dev/accounts/gear-world/projects/gear-world/builds/' + $fakeBuildId)) 'app build: report has the link to the build'
        Check ((Run-Ad @('-BuildIos', '-IosApprove', 'wrong')) -eq 1 -and -not ((AdCalls) -match 'platform ios')) 'iPhone build wrong phrase: nothing sent'
        Check ((Run-Ad @('-BuildIos', '-IosApprove', 'ΕΓΚΡΙΝΩ GEAR WORLD IOS TESTFLIGHT')) -eq 0) 'iPhone build with approval: exit 0'
        Check ((AdCalls) -match 'build --platform ios --profile production --auto-submit --no-wait') 'iPhone build: production build that goes to TestFlight'
        Check (-not ((AdCalls) -match 'platform ios[^\r\n]*--non-interactive --no-wait')) 'iPhone build: interactive, so the Apple sign-in happens in the window'
        $iosRep = @(Get-ChildItem -LiteralPath $adOut -Filter 'GW_APP_DEV_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)
        Check ($iosRep.Count -eq 1 -and ([System.IO.File]::ReadAllText($iosRep[0].FullName)).Contains('builds/' + $fakeIosId) -and ([System.IO.File]::ReadAllText($iosRep[0].FullName)).Contains('TestFlight')) 'iPhone build: report has the build link and the TestFlight steps'
        [System.IO.File]::WriteAllText($adCalls, '')
        Check ((Run-Ad @('-Status')) -eq 0) 'app status: exit 0, no phrase needed'
        $stRep = @(Get-ChildItem -LiteralPath $adOut -Filter 'GW_APP_DEV_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)
        $stText = ''
        if ($stRep.Count -eq 1) { $stText = [System.IO.File]::ReadAllText($stRep[0].FullName) }
        Check ($stText.Contains('builds/' + $fakeIosId) -and $stText.Contains('IN_QUEUE') -and $stText.Contains('in queue')) 'app status: report has the iPhone build, its state and the Expo summary'
        Check (((AdCalls) -match 'build:list --platform ios') -and ((AdCalls) -match 'status --non-interactive') -and -not ((AdCalls) -match 'build --platform|submit')) 'app status: read-only, starts and sends nothing'
        [System.IO.File]::WriteAllText($adCalls, '')
        Check ((Run-Ad @('-SubmitIos', '-IosApprove', 'wrong')) -eq 1 -and -not ((AdCalls) -match 'submit --platform')) 'iPhone resend wrong phrase: nothing sent'
        Check ((Run-Ad @('-SubmitIos', '-IosApprove', 'ΕΓΚΡΙΝΩ GEAR WORLD IOS TESTFLIGHT')) -eq 0) 'iPhone resend with approval: exit 0'
        Check (((AdCalls) -match ('submit --platform ios --id ' + $fakeIosId + ' --profile production --wait')) -and -not ((AdCalls) -match 'build --platform')) 'iPhone resend: the ready build goes to TestFlight again, nothing is rebuilt'
        Check (-not ((AdCalls) -match 'submit --platform ios[^\r\n]*--non-interactive')) 'iPhone resend: interactive, so the Apple sign-in happens in the window'
        $srRep = @(Get-ChildItem -LiteralPath $adOut -Filter 'GW_APP_DEV_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1)
        Check ($srRep.Count -eq 1 -and ([System.IO.File]::ReadAllText($srRep[0].FullName)).Contains('1.0.1 (5)') -and ([System.IO.File]::ReadAllText($srRep[0].FullName)).Contains('TestFlight')) 'iPhone resend: report names the build and TestFlight'

        # 9c. Google Play file (AAB): built, waited for, and only then downloaded (never sent to Google Play)
        $playDir = Join-Path (Join-Path $work 'gear-world-app') 'play'
        function AabFiles { return @(Get-ChildItem -LiteralPath $playDir -Filter '*.aab' -ErrorAction SilentlyContinue).Count }
        function LastAdReport { $r = @(Get-ChildItem -LiteralPath $adOut -Filter 'GW_APP_DEV_*.txt' | Sort-Object LastWriteTime | Select-Object -Last 1); if ($r.Count -eq 1) { return [System.IO.File]::ReadAllText($r[0].FullName) } else { return '' } }
        $playOk = 'ΕΓΚΡΙΝΩ GEAR WORLD PLAY BUILD'
        Check ((Run-Ad @('-BuildAab', '-PlayApprove', 'wrong')) -eq 1 -and -not ((AdCalls) -match 'profile production --non-interactive')) 'Google Play build wrong phrase: nothing sent'
        $env:GW_FAKE_AAB_STATUS = 'ERRORED'
        $env:GW_FAKE_AAB_URL = 'https://expo.dev/artifacts/eas/test.aab'
        Check ((Run-Ad @('-BuildAab', '-PlayApprove', $playOk, '-NoOpen')) -eq 9) 'Google Play build that fails: exit 9'
        Check (((AdCalls) -match 'build --platform android --profile production --non-interactive --no-wait --json') -and ((AdCalls) -match ('build:view ' + $fakeAabId + ' --json'))) 'Google Play build: production AAB, then waits for it'
        Check (-not ((AdCalls) -match 'submit[^\r\n]*android|android[^\r\n]*submit')) 'Google Play build: never submits to Google Play'
        Check (((LastAdReport).Contains('builds/' + $fakeAabId)) -and ((LastAdReport).Contains('ERRORED')) -and (AabFiles) -eq 0) 'Google Play build that fails: report has the build link, nothing downloaded'
        $env:GW_FAKE_AAB_STATUS = 'FINISHED'
        $env:GW_FAKE_AAB_URL = 'http://expo.dev/artifacts/eas/test.aab'
        Check ((Run-Ad @('-BuildAab', '-PlayApprove', $playOk, '-NoOpen')) -eq 9 -and (AabFiles) -eq 0) 'Google Play build: a link that is not https is refused'
        $env:GW_FAKE_AAB_URL = 'https://expo.dev/artifacts/eas/test.apk'
        Check ((Run-Ad @('-BuildAab', '-PlayApprove', $playOk, '-NoOpen')) -eq 9 -and (AabFiles) -eq 0) 'Google Play build: a link that is not an .aab file is refused'
        $env:GW_FAKE_AAB_URL = 'https://gear-world-test.invalid/gear-world.aab'
        Check ((Run-Ad @('-BuildAab', '-PlayApprove', $playOk, '-NoOpen')) -eq 9 -and (AabFiles) -eq 0 -and (LastAdReport).Contains('builds/' + $fakeAabId)) 'Google Play build: a failed download leaves no file'
        [System.IO.File]::WriteAllText($adCalls, '')
        Check ((Run-Ad @('-BuildAab', '-PlayApprove', $playOk, '-BuildIos', '-IosApprove', 'wrong')) -eq 1 -and -not ((AdCalls) -match 'build')) 'iPhone + Google Play with one wrong phrase: nothing sent'
        $env:GW_FAKE_AAB_STATUS = 'ERRORED'
        Check ((Run-Ad @('-BuildAab', '-PlayApprove', $playOk, '-BuildIos', '-IosApprove', 'ΕΓΚΡΙΝΩ GEAR WORLD IOS TESTFLIGHT', '-NoOpen')) -eq 9) 'iPhone + Google Play: runs both'
        $c = AdCalls
        $iA = $c.IndexOf('--profile production --non-interactive --no-wait --json')
        $iI = $c.IndexOf('build --platform ios')
        $iV = $c.IndexOf('build:view')
        Check ($iA -ge 0 -and $iI -gt $iA -and $iV -gt $iI) 'iPhone + Google Play: AAB starts first, then the iPhone build, then the wait for the AAB'

        # 9d. Update from afar (EAS Update): only after a fresh copy, with its own phrase, Android, channel production
        $setupOk = 'ΕΓΚΡΙΝΩ GEAR WORLD APP SETUP'
        $updOk = 'ΕΓΚΡΙΝΩ GEAR WORLD APP UPDATE'
        $appVer = ([System.IO.File]::ReadAllText((Join-Path (Join-Path (Join-Path $repo 'app') 'mobile') 'app.json')) | ConvertFrom-Json).expo.version
        [System.IO.File]::WriteAllText($adCalls, '')
        Check ((Run-Ad @('-PublishUpdate', '-UpdateApprove', $updOk)) -eq 2 -and -not ((AdCalls) -match 'update')) 'app update without -Apply: refused, nothing sent'
        Check ((Run-Ad @('-Apply', '-Approve', $setupOk, '-PublishUpdate', '-UpdateApprove', $updOk, '-BuildAab', '-PlayApprove', $playOk)) -eq 2 -and -not ((AdCalls) -match 'update|build')) 'app update with a build: refused, nothing sent'
        $before = @(Get-ChildItem -LiteralPath (Join-Path (Join-Path $work 'gear-world-app') 'backups') -Directory -Filter 'mobile-*').Count
        Check ((Run-Ad @('-Apply', '-Approve', $setupOk, '-PublishUpdate', '-UpdateApprove', 'wrong')) -eq 1) 'app update wrong phrase: stops'
        Check (@(Get-ChildItem -LiteralPath (Join-Path (Join-Path $work 'gear-world-app') 'backups') -Directory -Filter 'mobile-*').Count -eq $before -and -not ((AdCalls) -match 'update')) 'app update wrong phrase: nothing changed, nothing sent'
        $env:GW_FAKE_NOLOGIN = '1'
        Check ((Run-Ad @('-Apply', '-Approve', $setupOk, '-PublishUpdate', '-UpdateApprove', $updOk)) -eq 4 -and -not ((AdCalls) -match 'update --channel')) 'app update: not logged in to Expo gives exit 4, nothing sent'
        Remove-Item Env:\GW_FAKE_NOLOGIN
        $env:GW_FAKE_UPDATE_FAIL = '1'
        Check ((Run-Ad @('-Apply', '-Approve', $setupOk, '-PublishUpdate', '-UpdateApprove', $updOk)) -eq 9 -and (LastAdReport).Contains('Τα κινητά μένουν όπως ήταν')) 'app update that fails: exit 9, phones stay as they were'
        Remove-Item Env:\GW_FAKE_UPDATE_FAIL
        [System.IO.File]::WriteAllText($adCalls, '')
        Check ((Run-Ad @('-Apply', '-Approve', $setupOk, '-PublishUpdate', '-UpdateApprove', 'EGKRINO GEAR WORLD APP UPDATE')) -eq 0) 'app update with approval: exit 0'
        Check ((AdCalls) -match 'eas-cli@latest update --channel production --platform android --environment production --message') 'app update: channel production, Android, environment production'
        Check (((AdCalls) -match '--non-interactive --json') -and -not ((AdCalls) -match 'build --platform|submit|roll-back')) 'app update: no build, no store, no roll back'
        $upRep = LastAdReport
        Check ($upRep.Contains('updates/' + $fakeGroup) -and $upRep.Contains('Gear World ' + $appVer) -and $upRep.Contains('ΕΓΚΡΙΝΩ GEAR WORLD APP UPDATE UNDO')) 'app update: report has the update link, the version and how to undo it'
        [System.IO.File]::WriteAllText($adCalls, '')
        Check ((Run-Ad @('-UndoUpdate', '-UpdateApprove', $updOk)) -eq 1 -and -not ((AdCalls) -match 'roll-back')) 'app update undo with the publish phrase: refused, nothing sent'
        Check ((Run-Ad @('-UndoUpdate', '-Apply', '-Approve', $setupOk, '-UpdateApprove', 'ΕΓΚΡΙΝΩ GEAR WORLD APP UPDATE UNDO')) -eq 2 -and -not ((AdCalls) -match 'roll-back')) 'app update undo with -Apply: refused, nothing changed'
        Check ((Run-Ad @('-UndoUpdate', '-UpdateApprove', 'ΕΓΚΡΙΝΩ GEAR WORLD APP UPDATE UNDO')) -eq 0) 'app update undo with approval: exit 0'
        Check ((AdCalls) -match ('update:roll-back-to-embedded --channel production --runtime-version ' + [regex]::Escape($appVer) + ' --platform android')) 'app update undo: back to the store code, same version, Android'
    } finally {
        $env:PATH = $adOldPath
        Remove-Item Env:\GW_FAKE_STATE, Env:\GW_FAKE_NOLOGIN, Env:\GW_FAKE_AAB_STATUS, Env:\GW_FAKE_AAB_URL, Env:\GW_FAKE_UPDATE_FAIL -ErrorAction SilentlyContinue
    }
}

Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue

Write-Host ''
Write-Host ('{0} passed, {1} failed' -f $passes, $failures.Count)
if ($failures.Count -gt 0) { exit 1 }
exit 0
