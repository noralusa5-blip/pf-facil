$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$inputFolder = Join-Path $root 'extension'
$files = @('calendar.js','policy.js','scope.js','manifest.json','icon16.png','icon48.png','icon128.png','messages.js','qr.js','THIRD_PARTY.txt','panel.js','panel.css','panel.html','worker.js')
$actualFiles = @(Get-ChildItem -LiteralPath $inputFolder -Force | Select-Object -ExpandProperty Name)
if (Compare-Object $actualFiles $files) {throw 'Check extension files before packaging'}
$version = (Get-Content (Join-Path $inputFolder 'manifest.json') -Raw | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') {throw 'Invalid version'}
$out = Join-Path $root 'dist'
New-Item -ItemType Directory -Path $out -Force | Out-Null
$zip = Join-Path $out "PF-Facil-$version.zip"
$paths = $files | ForEach-Object {Join-Path $inputFolder $_}
$paths += @('LICENSE','使用说明.md') | ForEach-Object {Join-Path $root $_}
Compress-Archive -LiteralPath $paths -DestinationPath $zip -Force
$test = Join-Path $out ('check-'+[Guid]::NewGuid().ToString('N'))
Expand-Archive -LiteralPath $zip -DestinationPath $test
$expected = @($paths | ForEach-Object {Split-Path -Leaf $_})
$actual = @(Get-ChildItem -LiteralPath $test -Force | Select-Object -ExpandProperty Name)
if (Compare-Object $actual $expected) {throw 'Unexpected files in unpacked release'}
foreach ($path in $paths) {
  $file = Split-Path -Leaf $path
  if ((Get-FileHash -LiteralPath (Join-Path $test $file)).Hash -ne (Get-FileHash -LiteralPath $path).Hash) {throw "Mismatch $file"}
}
(Get-FileHash -LiteralPath $zip).Hash + "  PF-Facil-$version.zip" | Set-Content -LiteralPath "$zip.sha256" -Encoding ascii
Write-Output "Verified $($paths.Length) files. Test folder: $test"
