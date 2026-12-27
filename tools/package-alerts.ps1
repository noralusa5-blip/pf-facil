# Build the independent notification-only extension. Only identity checks and the QR library are shared with the full edition.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$source = Join-Path $root 'alerts'
$files = @('calendar.js','policy.js','manifest.json','icon16.png','icon48.png','icon128.png','messages.js','panel.js','panel.css','panel.html','worker.js','使用说明.txt')
$listed = @(Get-ChildItem -LiteralPath $source -Force | Select-Object -ExpandProperty Name)
if (Compare-Object $listed $files) { throw 'Check alerts folder before packaging' }
$manifest = Get-Content -LiteralPath (Join-Path $source 'manifest.json') -Raw | ConvertFrom-Json
if ($manifest.version -notmatch '^\d+\.\d+\.\d+$' -or $manifest.name -notlike 'PF Fácil Alerts*') { throw 'Wrong edition' }
$dist = Join-Path $root 'dist'
New-Item -ItemType Directory -Path $dist -Force | Out-Null
$name = 'PF-Facil-Alerts-' + $manifest.version
$unpacked = Join-Path $dist $name
$zip = Join-Path $dist "$name.zip"
$paths = @($files | ForEach-Object { Join-Path $source $_ })
$paths += @('extension/scope.js','extension/qr.js','extension/THIRD_PARTY.txt','LICENSE') | ForEach-Object { Join-Path $root $_ }
$expected = @($paths | ForEach-Object { Split-Path -Leaf $_ })
if (Test-Path -LiteralPath $unpacked) {
    $dir = Get-Item -LiteralPath $unpacked -Force
    if (!$dir.PSIsContainer -or $dir.LinkType) { throw 'Unexpected output directory' }
    $items = @(Get-ChildItem -LiteralPath $unpacked -Force)
    if ($items | Where-Object { $_.Name -notin $expected -or $_.PSIsContainer -or $_.LinkType }) {throw 'Unexpected files in previous build folder'}
}
$calendar = Get-Content -LiteralPath (Join-Path $source 'calendar.js') -Raw
if (([regex]::Matches($calendar, '\.click\(')).Count -ne 1 -or !$calendar.Contains('arrow.click();')) {throw 'Review calendar interactions before packaging'}
foreach ($script in ($paths | Where-Object { $_ -match '\.(js|html)$' -and $_ -notmatch 'qr\.js$' })){
    $body = Get-Content -LiteralPath $script -Raw
    if ($body -match 'horarios-dia|async function (book|permit)\(|validSlot\(|name="mode"|\.submit\(|requestSubmit\(') {throw "Unexpected scheduling functionality in $script"}
}
Compress-Archive -LiteralPath $paths -DestinationPath $zip -Force
Expand-Archive -LiteralPath $zip -DestinationPath $unpacked -Force
$actual = @(Get-ChildItem -LiteralPath $unpacked -Force | Select-Object -ExpandProperty Name)
if (Compare-Object $actual $expected) {throw 'Unexpected contents in unpacked release'}
foreach ($file in $paths){
    $dest = Join-Path $unpacked (Split-Path -Leaf $file)
    if ((Get-FileHash -LiteralPath $file).Hash -ne (Get-FileHash -LiteralPath $dest).Hash) {throw "Mismatch $file"}
}
$hash = (Get-FileHash -LiteralPath $zip).Hash
"$hash  $name.zip" | Set-Content -LiteralPath "$zip.sha256" -Encoding ascii
Write-Output "Verified $($paths.Count) files in $zip"
Write-Output $hash
