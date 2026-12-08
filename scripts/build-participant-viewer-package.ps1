param(
  [string]$GatewayUrl,
  [string]$EventCode,
  [switch]$Standalone,
  [string]$DisplayName,
  [Parameter(Mandatory = $true)][string]$PackageName,
  [string]$SnapshotPublicKeyPem,
  [string]$SnapshotKeyId,
  [string]$InitialSnapshotPath,
  [string]$OutputRoot,
  [string]$RuntimeRoot
)

$ErrorActionPreference = 'Stop'
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$distRoot = [System.IO.Path]::GetFullPath((Join-Path $projectRoot 'packaging\windows\dist'))
if ($Standalone) {
  if ($EventCode -or $GatewayUrl -or $DisplayName -or $SnapshotPublicKeyPem -or $SnapshotKeyId -or $InitialSnapshotPath) { throw 'Standalone Reader does not accept event configuration.' }
  if (-not $OutputRoot) { throw 'Standalone Reader requires an explicit output root.' }
} elseif (-not $EventCode) { throw 'Event-specific participant packages require -EventCode.' }
$runtimeRoot = if ($RuntimeRoot) { [System.IO.Path]::GetFullPath($RuntimeRoot) } elseif ($Standalone) { Join-Path $projectRoot 'node' } else { Join-Path $distRoot 'node-runtime' }
$outputRoot = if ($OutputRoot) { [System.IO.Path]::GetFullPath($OutputRoot) } else { $distRoot }
if ($Standalone) {
  if ($outputRoot.Equals($projectRoot,[StringComparison]::OrdinalIgnoreCase) -or $outputRoot.StartsWith($projectRoot.TrimEnd('\')+'\',[StringComparison]::OrdinalIgnoreCase) -or $projectRoot.StartsWith($outputRoot.TrimEnd('\')+'\',[StringComparison]::OrdinalIgnoreCase)) { throw 'Standalone output must be separate from the application stage.' }
  if ($runtimeRoot -ine (Join-Path $projectRoot 'node')) { throw 'Standalone Reader requires the staged Node runtime.' }
  $parentPath=Split-Path -Parent $outputRoot
  for ($parent=(Get-Item -LiteralPath $parentPath -Force);$null -ne $parent;$parent=$parent.Parent) {
    if ($parent -isnot [IO.DirectoryInfo] -or -not $parent.Exists -or ($parent.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw 'Standalone Reader output requires a regular non-linked parent directory.' }
  }
  if (Test-Path -LiteralPath $outputRoot) {
    $existing=Get-Item -LiteralPath $outputRoot -Force
    if ($existing -isnot [IO.DirectoryInfo] -or ($existing.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw 'Standalone Reader output root must be a regular directory.' }
  }
}
$null = New-Item -ItemType Directory -Path $outputRoot -Force
$builder = Join-Path $projectRoot 'scripts\participant-viewer-package.js'
$node = Join-Path $runtimeRoot 'node.exe'
if ($PackageName -notmatch '^participant-viewer-[A-Za-z0-9._-]+$') { throw 'PackageName must use participant-viewer- followed by letters, digits, dots, underscores, or hyphens.' }
if (-not (Test-Path -LiteralPath $node -PathType Leaf)) { throw 'The pinned local Node runtime is missing.' }
$nodeManifest = Join-Path $runtimeRoot 'dwbot-node-runtime-manifest.json'
if (-not (Test-Path -LiteralPath $nodeManifest -PathType Leaf)) { throw 'The pinned local Node runtime manifest is missing.' }
$stagePath = Join-Path $outputRoot $PackageName
$archivePath = Join-Path $outputRoot ($PackageName + '.zip')
$sidecarPath = $archivePath + '.sha256'
if (Test-Path -LiteralPath $stagePath) { throw 'The participant package staging folder already exists; it will not be overwritten.' }
if (Test-Path -LiteralPath $archivePath) { throw 'The participant package archive already exists; it will not be overwritten.' }
if (Test-Path -LiteralPath $sidecarPath) { throw 'The participant package checksum sidecar already exists; it will not be overwritten.' }

function Get-Sha256ForFile([string]$FilePath) {
  $fileStream = [System.IO.File]::OpenRead($FilePath)
  try {
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try { return [System.BitConverter]::ToString($sha.ComputeHash($fileStream)).Replace('-', '').ToLowerInvariant() }
    finally { $sha.Dispose() }
  } finally { $fileStream.Dispose() }
}
if ($Standalone) {
  $lock=Get-Content -LiteralPath (Join-Path $projectRoot 'packaging/windows/runtime-lock.json') -Raw | ConvertFrom-Json
  if ($lock.runtime.nodeExeSha256 -cnotmatch '^[a-f0-9]{64}$' -or (Get-Sha256ForFile $node) -cne $lock.runtime.nodeExeSha256) { throw 'Standalone Reader runtime hash differs from the pinned runtime.' }
  $signature=Get-AuthenticodeSignature -LiteralPath $node
  if ($signature.Status -ne 'Valid' -or -not $signature.SignerCertificate -or -not $signature.TimeStamperCertificate) { throw 'Standalone Reader requires the trusted timestamped upstream Node executable.' }
}
try {
  $builderArgs = @('--output', $PackageName, '--output-root', $outputRoot, '--runtime-root', $runtimeRoot)
  if ($Standalone) { $builderArgs += '--standalone' } else { $builderArgs += @('--event-code', $EventCode) }
  if ($DisplayName) { $builderArgs += @('--display-name', $DisplayName) }
  if ($GatewayUrl) { $builderArgs += @('--gateway-url', $GatewayUrl) }
  if ($SnapshotPublicKeyPem -or $SnapshotKeyId) {
    if (-not $SnapshotPublicKeyPem -or $SnapshotKeyId -notmatch '^[a-f0-9]{24}$') { throw 'Signed-update public key and key ID must be supplied together.' }
    $builderArgs += @('--snapshot-public-key-pem', $SnapshotPublicKeyPem, '--snapshot-key-id', $SnapshotKeyId)
  }
  if ($InitialSnapshotPath) { $builderArgs += @('--initial-snapshot-path', $InitialSnapshotPath) }
  & $node $builder @builderArgs
  if ($LASTEXITCODE -ne 0) { throw 'Participant package staging failed.' }
  if ($Standalone) {
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [IO.Compression.ZipFile]::CreateFromDirectory($stagePath,$archivePath,[IO.Compression.CompressionLevel]::Optimal,$false)
  } else {
    Compress-Archive -Path (Join-Path $stagePath '*') -DestinationPath $archivePath -CompressionLevel Optimal
  }
  $hash = Get-Sha256ForFile $archivePath
  Set-Content -LiteralPath $sidecarPath -Value ($hash + '  ' + [System.IO.Path]::GetFileName($archivePath)) -Encoding ascii
  & (Join-Path $PSScriptRoot 'verify-participant-viewer-package.ps1') -StagePath $stagePath -ArchivePath $archivePath | Out-Null
  Write-Output "Participant viewer archive: $archivePath"
  Write-Output "SHA-256: $hash"
  if ($Standalone) {
    $manifestPath=Join-Path $stagePath 'participant-package-manifest.json'
    $manifest=Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
    if ($manifest.standalone -ne $true -or $null -ne $manifest.eventCode -or $null -ne $manifest.gatewayUrl -or $null -ne $manifest.signedUpdateKeyId -or $manifest.initialSnapshotIncluded -ne $false -or $manifest.productionQualified -ne $false -or $manifest.productionRelease -ne $false) { throw 'Standalone Reader manifest must remain unconfigured and unqualified.' }
    $zip=[IO.Compression.ZipFile]::OpenRead($archivePath)
    try {
      $entry=$zip.GetEntry('participant-package-manifest.json')
      if (-not $entry -or $entry.Length -ne (Get-Item -LiteralPath $manifestPath).Length) { throw 'Standalone ZIP manifest differs from the stage.' }
      $stream=$entry.Open()
      try {
        $sha=[Security.Cryptography.SHA256]::Create()
        try { $manifestHash=([BitConverter]::ToString($sha.ComputeHash($stream))).Replace('-','').ToLowerInvariant() } finally { $sha.Dispose() }
      } finally { $stream.Dispose() }
      if ($manifestHash -cne (Get-Sha256ForFile $manifestPath)) { throw 'Standalone ZIP manifest digest mismatch.' }
    } finally { $zip.Dispose() }
    Write-Output ([pscustomobject]@{PackageKind='standalone-participant-reader-candidate';Archive=[IO.Path]::GetFileName($archivePath);Sha256=$hash;Bytes=(Get-Item -LiteralPath $archivePath).Length;ManifestSha256=$manifestHash;Files=$manifest.files.Count;ProductionQualified=$false;NodePublisherSignaturePreserved=$true} | ConvertTo-Json -Compress)
  } else {
    Write-Output 'One-use invitation code and all owner credentials are excluded; send a code separately only when the package uses the owner-local read-only gateway.'
  }
  Write-Output "Reviewable staging folder: $stagePath"
} catch {
  $buildFailure = $_
  if (Test-Path -LiteralPath $archivePath) { Remove-Item -LiteralPath $archivePath -Force -ErrorAction SilentlyContinue }
  if (Test-Path -LiteralPath $sidecarPath) { Remove-Item -LiteralPath $sidecarPath -Force -ErrorAction SilentlyContinue }
  $resolvedStage = [System.IO.Path]::GetFullPath($stagePath)
  if ((Split-Path -Parent $resolvedStage) -eq $outputRoot -and (Split-Path -Leaf $resolvedStage) -ceq $PackageName -and (Test-Path -LiteralPath $resolvedStage -PathType Container)) {
    Remove-Item -LiteralPath $resolvedStage -Recurse -Force -ErrorAction SilentlyContinue
  }
  throw $buildFailure
}
