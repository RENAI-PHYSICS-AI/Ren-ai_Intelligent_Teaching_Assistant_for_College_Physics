param(
  [Parameter(Mandatory=$true)][string]$StageRoot,
  [Parameter(Mandatory=$true)][string]$QaRoot,
  [string]$Only = ''
)
$ErrorActionPreference = 'Stop'
$taskStage = (Resolve-Path -LiteralPath $StageRoot).Path
$taskQa = [System.IO.Path]::GetFullPath($QaRoot)
New-Item -ItemType Directory -Path $taskQa -Force | Out-Null
$taskManifestPath = Join-Path $taskStage 'pptx_manifest.json'
if (-not (Test-Path -LiteralPath $taskManifestPath)) { $taskManifestPath = Join-Path $taskStage 'pptx_manifest_partial.json' }
$taskManifest = Get-Content -LiteralPath $taskManifestPath -Raw -Encoding utf8 | ConvertFrom-Json
$taskPpt = New-Object -ComObject PowerPoint.Application
$taskInitialCount = $taskPpt.Presentations.Count
$taskOpened = $null
$taskRecords = @()
try {
  foreach ($taskArtifact in $taskManifest.artifacts) {
    if ($Only -and "$($taskArtifact.course):$($taskArtifact.lessonNo)" -ne $Only) { continue }
    $taskPptxPath = Join-Path $taskStage $taskArtifact.pptx
    $taskDigest = (Get-FileHash -LiteralPath $taskPptxPath -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($taskDigest -ne $taskArtifact.pptxSha256) { throw 'PPTX bytes changed before rendering' }
    $taskLessonQa = Join-Path $taskQa $taskArtifact.directory
    New-Item -ItemType Directory -Path $taskLessonQa -Force | Out-Null
    # Open only the generated file, read-only and without a document window.
    $taskOpened = $taskPpt.Presentations.Open($taskPptxPath, -1, 0, 0)
    if ($taskOpened.Slides.Count -ne $taskArtifact.slideCount) { throw 'PowerPoint slide count mismatch' }
    $taskPages = @()
    for ($taskPage = 1; $taskPage -le $taskOpened.Slides.Count; $taskPage++) {
      $taskPngPath = Join-Path $taskLessonQa ('slide-{0:D2}.png' -f $taskPage)
      $taskSlide = $taskOpened.Slides.Item($taskPage)
      $taskSlide.Export($taskPngPath, 'PNG', 1280, 720)
      $taskPages += [pscustomobject]@{page=$taskPage;path=$taskPngPath;sha256=(Get-FileHash -LiteralPath $taskPngPath -Algorithm SHA256).Hash.ToLowerInvariant()}
      [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($taskSlide)
    }
    $taskOpened.Close()
    [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($taskOpened)
    $taskOpened = $null
    if ((Get-FileHash -LiteralPath $taskPptxPath -Algorithm SHA256).Hash.ToLowerInvariant() -ne $taskDigest) { throw 'PowerPoint modified read-only source' }
    $taskRecords += [pscustomobject]@{course=$taskArtifact.course;lessonNo=$taskArtifact.lessonNo;slideCount=$taskArtifact.slideCount;pptxSha256=$taskDigest;pngs=$taskPages;renderer='Microsoft PowerPoint read-only COM';errors=@()}
    [pscustomobject]@{course=$taskArtifact.course;lessonNo=$taskArtifact.lessonNo;renderedSlides=$taskPages.Count} | ConvertTo-Json -Compress
  }
  $taskAudit = [pscustomobject]@{version=1;renderer='Microsoft PowerPoint';artifacts=$taskRecords;errors=@()}
  $taskAudit | ConvertTo-Json -Depth 15 | Set-Content -LiteralPath (Join-Path $taskQa 'render_audit.json') -Encoding utf8
} finally {
  if ($null -ne $taskOpened) {
    $taskOpened.Close()
    [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($taskOpened)
  }
  # Leave any pre-existing or newly opened user presentation alone.
  if ($taskInitialCount -eq 0 -and $taskPpt.Presentations.Count -eq 0) { $taskPpt.Quit() }
  [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($taskPpt)
}
