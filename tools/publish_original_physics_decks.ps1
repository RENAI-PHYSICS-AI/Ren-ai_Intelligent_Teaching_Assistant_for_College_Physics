param(
  [string]$Source = 'D:\OneDrive\文档\我的文件\git\TJRAC\仁爱大学物理智能助教\output\pdf\大学物理32次课_2025_v16_original_diagrams',
  [string]$Target = 'D:\OneDrive\桌面\仁爱学院\2_自己的教学文档\00_长期教学资源\大学物理与实验\01_大学物理\05_个人维护课件\new'
)
$ErrorActionPreference = 'Stop'
$expectedTarget = 'D:\OneDrive\桌面\仁爱学院\2_自己的教学文档\00_长期教学资源\大学物理与实验\01_大学物理\05_个人维护课件\new'
$sourceRoot = (Resolve-Path -LiteralPath $Source).Path
$targetRoot = (Resolve-Path -LiteralPath $Target).Path
if ($targetRoot -ne $expectedTarget) { throw 'Destination does not match the requested teaching directory.' }
if (!$sourceRoot.StartsWith('D:\OneDrive\文档\我的文件\git\TJRAC\仁爱大学物理智能助教\output\pdf\')) { throw 'Source must be a verified workspace PDF output.' }
$report = Get-Content -LiteralPath (Join-Path $sourceRoot 'build-report.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$sourceManifest = Get-Content -LiteralPath (Join-Path $sourceRoot 'manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$expectedPages = ($sourceManifest.artifacts | Measure-Object -Property slideCount -Sum).Sum
$expectedVisuals = ($sourceManifest.artifacts | ForEach-Object { $_.visuals.Count } | Measure-Object -Sum).Sum
if ($report.status -ne 'success' -or $sourceManifest.artifacts.Count -ne 32 -or $report.summary.lessons -ne 32 -or $expectedPages -lt 768 -or $report.summary.pdfPages -ne $expectedPages -or $expectedVisuals -lt 384 -or $report.summary.visualFiles -ne $expectedVisuals) { throw 'Source build is incomplete.' }
$sourceFiles = @(Get-ChildItem -LiteralPath $sourceRoot -Recurse -File)
$sourceIndex = @{}
foreach ($file in $sourceFiles) {
  $relative = $file.FullName.Substring($sourceRoot.Length).TrimStart('\')
  $sourceIndex[$relative] = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash
}
$oldManifest = Get-Content -LiteralPath (Join-Path $targetRoot 'manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$staleAssets = [System.Collections.Generic.List[string]]::new()
foreach ($artifact in $oldManifest.artifacts) {
  foreach ($kind in @('markdown', 'pdf')) {
    $relative = $artifact.$kind -replace '/', '\'
    $file = [System.IO.Path]::GetFullPath((Join-Path $targetRoot $relative))
    if (!$file.StartsWith($targetRoot + '\')) { throw "Unsafe old artifact: $file" }
    if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLower() -ne $artifact.sha256.$kind) { throw "User modified $file. Preserve the edit before publishing." }
  }
  foreach ($visual in $artifact.visuals) {
    $relative = $visual.file -replace '/', '\'
    $file = [System.IO.Path]::GetFullPath((Join-Path $targetRoot $relative))
    if (!$file.StartsWith($targetRoot + '\')) { throw "Unsafe old visual: $file" }
    if ((Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLower() -ne $visual.sha256) { throw "User modified $file. Preserve the edit before publishing." }
    if (!$sourceIndex.ContainsKey($relative)) {
      if ([System.IO.Path]::GetExtension($file).ToLower() -notin @('.png', '.jpg', '.jpeg', '.webp')) { throw "Unexpected stale file: $file" }
      $staleAssets.Add($file)
    }
  }
}
Get-ChildItem -LiteralPath $sourceRoot | Copy-Item -Destination $targetRoot -Recurse -Force
foreach ($file in $sourceFiles) {
  $relative = $file.FullName.Substring($sourceRoot.Length).TrimStart('\')
  $destination = Join-Path $targetRoot $relative
  if ((Get-FileHash -LiteralPath $destination -Algorithm SHA256).Hash -ne $sourceIndex[$relative]) { throw "Copy verification failed: $relative" }
}
foreach ($file in $staleAssets) { Remove-Item -LiteralPath $file -Force }
$extra = @(Get-ChildItem -LiteralPath $targetRoot -Recurse -File | Where-Object { !$sourceIndex.ContainsKey($_.FullName.Substring($targetRoot.Length).TrimStart('\')) })
if ($extra.Count) { throw "Unexpected unrelated files remain: $($extra.Count). They were preserved." }
Write-Output "Published $($sourceFiles.Count) verified files. Removed $($staleAssets.Count) obsolete screenshot assets."
Write-Output "Target: $targetRoot"
