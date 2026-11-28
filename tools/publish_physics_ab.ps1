param([switch]$PreflightOnly)
$ErrorActionPreference='Stop'
$taskTarget='D:\OneDrive\桌面\仁爱学院\2_自己的教学文档\00_长期教学资源\大学物理与实验\01_大学物理\05_个人维护课件\new'
$taskStage=(Resolve-Path -LiteralPath 'output/大学物理AB课件_20261014').Path
$taskSnapshot=Get-Content -LiteralPath 'tmp/physics_ab_20261014/original_snapshot.json' -Raw|ConvertFrom-Json
$taskManifest=Get-Content -LiteralPath (Join-Path $taskStage 'manifest.json') -Raw|ConvertFrom-Json
$taskPpt=Get-Content -LiteralPath (Join-Path $taskStage 'pptx_manifest.json') -Raw|ConvertFrom-Json
$taskAudit=Get-Content -LiteralPath 'tmp/physics_ab_20261014/final_consistency_audit.json' -Raw|ConvertFrom-Json
if(-not $taskAudit.passed -or $taskAudit.lessons -ne 40 -or $taskPpt.artifactCount -ne 40){throw 'Final audit missing'}
$taskRoot=(Resolve-Path -LiteralPath $taskTarget).Path.TrimEnd('\')
$taskArchive=Join-Path $taskRoot '大学物理1和2'
if(Test-Path -LiteralPath $taskArchive){throw 'Archive target already exists; inspect before merging'}
function Assert-TaskPath([string]$taskPath,[string]$taskParent){
 $taskResolved=[IO.Path]::GetFullPath($taskPath)
 if(-not $taskResolved.StartsWith($taskParent.TrimEnd('\')+'\',[StringComparison]::OrdinalIgnoreCase)){throw "Out-of-scope path $taskResolved"}
 return $taskResolved
}
$taskFiles=@(Get-ChildItem -LiteralPath $taskRoot -File -Recurse)
if($taskFiles.Count -ne $taskSnapshot.files.Count){throw 'Original target file count changed'}
foreach($taskFile in $taskSnapshot.files){
 $taskSource=Assert-TaskPath (Join-Path $taskRoot $taskFile.path) $taskRoot
 if(-not(Test-Path -LiteralPath $taskSource -PathType Leaf)){throw "Missing original $taskSource"}
 if((Get-FileHash -LiteralPath $taskSource -Algorithm SHA256).Hash.ToLowerInvariant() -ne $taskFile.sha256){throw "Original changed $taskSource"}
}
$taskDeliveries=[Collections.Generic.List[object]]::new()
foreach($taskArtifact in $taskManifest.artifacts){
 foreach($taskName in @('lesson.md','lesson.pdf','lesson.pptx','逐字稿.md','逐字稿.pdf')){
  $taskRelative=Join-Path $taskArtifact.directory $taskName
  $taskSource=Assert-TaskPath (Join-Path $taskStage $taskRelative) $taskStage
  $taskDest=Assert-TaskPath (Join-Path $taskRoot $taskRelative) $taskRoot
  $taskDeliveries.Add([pscustomobject]@{source=$taskSource;dest=$taskDest;sha=(Get-FileHash -LiteralPath $taskSource).Hash})
 }
 foreach($taskVisual in $taskArtifact.visuals){
  $taskSource=Assert-TaskPath (Join-Path $taskStage $taskVisual.file) $taskStage
  $taskDest=Assert-TaskPath (Join-Path $taskRoot $taskVisual.file) $taskRoot
  if((Get-FileHash -LiteralPath $taskSource).Hash.ToLowerInvariant() -ne $taskVisual.sha256){throw 'Visual hash changed'}
  $taskDeliveries.Add([pscustomobject]@{source=$taskSource;dest=$taskDest;sha=$taskVisual.sha256})
 }
}
foreach($taskName in @('README.md','大学物理AB课件索引.md')){
 $taskSource=Assert-TaskPath (Join-Path $taskStage $taskName) $taskStage
 $taskDeliveries.Add([pscustomobject]@{source=$taskSource;dest=(Assert-TaskPath (Join-Path $taskRoot $taskName) $taskRoot);sha=(Get-FileHash -LiteralPath $taskSource).Hash})
}
if($PreflightOnly){[pscustomobject]@{preflight='passed';originalFiles=$taskFiles.Count;newFiles=$taskDeliveries.Count}|ConvertTo-Json;return}
New-Item -ItemType Directory -Path $taskArchive|Out-Null
$taskTop=@(Get-ChildItem -LiteralPath $taskRoot|Where-Object {$_.FullName -ne $taskArchive})
foreach($taskItem in $taskTop){
 $taskSource=Assert-TaskPath $taskItem.FullName $taskRoot
 $taskDest=Assert-TaskPath (Join-Path $taskArchive $taskItem.Name) $taskRoot
 if(Test-Path -LiteralPath $taskDest){throw 'Move would overwrite an existing item'}
 Move-Item -LiteralPath $taskSource -Destination $taskDest
}
foreach($taskFile in $taskSnapshot.files){
 $taskSaved=Assert-TaskPath (Join-Path $taskArchive $taskFile.path) $taskRoot
 if((Get-FileHash -LiteralPath $taskSaved).Hash.ToLowerInvariant() -ne $taskFile.sha256){throw 'Archive verification failed'}
}
foreach($taskFile in $taskDeliveries){
 New-Item -ItemType Directory -Path (Split-Path -Parent $taskFile.dest) -Force|Out-Null
 if(Test-Path -LiteralPath $taskFile.dest){throw 'Publication would overwrite an unexpected file'}
 Copy-Item -LiteralPath $taskFile.source -Destination $taskFile.dest
 if((Get-FileHash -LiteralPath $taskFile.dest).Hash.ToLowerInvariant() -ne $taskFile.sha.ToLowerInvariant()){throw 'Published file verification failed'}
}
$taskReceipt=[pscustomobject]@{completed=(Get-Date).ToString('o');target=$taskRoot;archivedOriginalFiles=$taskSnapshot.files.Count;publishedFiles=$taskDeliveries.Count;lessons=40;allFileHashesVerified=$true}
$taskReceipt|ConvertTo-Json|Set-Content -LiteralPath 'tmp/physics_ab_20261014/publication_receipt.json' -Encoding utf8
$taskReceipt|ConvertTo-Json
