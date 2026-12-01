[CmdletBinding()]
param(
  [Parameter(Mandatory=$true)][string]$StagePath,
  [string]$OutputDirectory = '',
  [Parameter(Mandatory=$true)][string]$CertificateThumbprint,
  [string]$CertificatePath = '' ,
  [string]$SignToolPath = ''
)

$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$sourceStage = [IO.Path]::GetFullPath($StagePath)
if ([string]::IsNullOrWhiteSpace($OutputDirectory)) { $OutputDirectory = Join-Path $projectRoot 'dist' }
$outputRoot = [IO.Path]::GetFullPath($OutputDirectory)
$manifestPath = Join-Path $sourceStage 'application-stage-manifest.json'
if (-not (Test-Path -LiteralPath $manifestPath -PathType Leaf)) { throw 'The portable package requires an application-stage manifest.' }
if (-not $CertificatePath) { $CertificatePath = Join-Path $projectRoot 'secrets\dev-signing.cer' }
$certificateFile = [IO.Path]::GetFullPath($CertificatePath)
if (-not (Test-Path -LiteralPath $certificateFile -PathType Leaf)) { throw 'Run scripts/create-dev-cert.ps1 before building the local development ZIP.' }
$thumbprint = ($CertificateThumbprint -replace '\s','').ToUpperInvariant()
$certificate = Get-ChildItem Cert:\CurrentUser\My -ErrorAction Stop | Where-Object { $_.Thumbprint -eq $thumbprint -and $_.HasPrivateKey } | Select-Object -First 1
if (-not $certificate -or $certificate.Subject -ne 'CN=DWBOT Local Development Code Signing' -or $certificate.Subject -ne $certificate.Issuer) { throw 'The requested certificate is not the expected local self-signed DWBOT development certificate.' }
if (-not (Test-Path -LiteralPath $outputRoot -PathType Container)) { New-Item -ItemType Directory -Path $outputRoot -Force | Out-Null }
$packageManifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
if ($packageManifest.packageKind -ne 'windows-application-stage' -or $packageManifest.fullInstallerBuilt -ne $false) { throw 'Input must be a staged app, not an installer or arbitrary directory.' }
$packageJson = Get-Content -LiteralPath (Join-Path $sourceStage 'package.json') -Raw | ConvertFrom-Json
$version = ([string]$packageJson.version) -replace '[^A-Za-z0-9._-]',''
if (-not $version) { throw 'The staged application version is invalid.' }
$base = 'DWBOT-Portable-' + $version + '-local-self-signed'
$zipPath = Join-Path $outputRoot ($base + '.zip')
if (Test-Path -LiteralPath $zipPath) { throw "Output already exists and will not be overwritten: $zipPath" }
if ([string]::IsNullOrWhiteSpace($SignToolPath)) {
  $signToolCommand = Get-Command signtool.exe -ErrorAction SilentlyContinue
  if ($signToolCommand) { $SignToolPath = $signToolCommand.Source }
}
if (-not $SignToolPath -or -not (Test-Path -LiteralPath $SignToolPath -PathType Leaf)) { throw 'signtool.exe is required; pass -SignToolPath or install the Windows SDK signing tools.' }
$tempRoot = Join-Path $outputRoot ('.portable-build-' + [guid]::NewGuid().ToString('N'))
$appRoot = Join-Path $tempRoot 'app'
$completed = $false
try {
  New-Item -ItemType Directory -Path $tempRoot | Out-Null
  Copy-Item -LiteralPath $sourceStage -Destination $appRoot -Recurse
  $signer = Join-Path $PSScriptRoot 'sign-binaries.ps1'
  & $signer -StagePath $appRoot -CertificateThumbprint $thumbprint -SignToolPath $SignToolPath -LocalDevelopmentSigning
  if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) { throw 'Local development signing failed.' }

  $portableInstructions = @'
# DWBOT portable package

1. Extract the complete ZIP to a folder you control, such as a folder under your user profile. Do not run DWBOT from inside the ZIP.
2. Open the extracted `app` folder and double-click `run-dwbot.cmd`.
3. DWBOT stores local records under `%LOCALAPPDATA%\DWBOT\data` by default. Keep backups of records you need.

## Windows security notices

This is a local development package signed with a self-signed certificate. The included `dev-signing.cer` is public-only; it does not contain the signing private key and does not make this publisher trusted on another PC. Do not import a certificate from an unverified download into the Windows Root or Trusted People stores.

If Microsoft Defender SmartScreen shows a warning and offers **More info → Run anyway**, that option applies to SmartScreen reputation warnings and may be unavailable under your organization's policy. Smart App Control has no per-app bypass. It may block this package because a local self-signed certificate is not a publicly trusted publisher identity. Do not disable Smart App Control to run this development build.

This ZIP has not been tested on a clean Windows 11 Smart App Control Enforcement VM and is not a production release. Its signatures are trusted only on the developer profile where the self-signed certificate was installed.
'@
  [IO.File]::WriteAllText((Join-Path $tempRoot 'HOW_TO_RUN.md'), $portableInstructions + "`r`n", [Text.UTF8Encoding]::new($false))
  Copy-Item -LiteralPath $certificateFile -Destination (Join-Path $tempRoot 'dev-signing.cer')
  $appManifest = Get-Content -LiteralPath (Join-Path $appRoot 'application-stage-manifest.json') -Raw | ConvertFrom-Json
  $release = [ordered]@{
    schemaVersion = 1
    packageKind = 'portable-development-zip'
    version = $version
    signed = $true
    signingChannel = 'local-development'
    productionQualified = $false
    smartAppControlEnforcementTested = $false
    certificateThumbprint = $thumbprint
    appStageManifestSha256 = (Get-FileHash -LiteralPath (Join-Path $appRoot 'application-stage-manifest.json') -Algorithm SHA256).Hash.ToLowerInvariant()
    appFiles = $appManifest.files.Count
    builtAtUtc = [DateTime]::UtcNow.ToString('o')
  }
  [IO.File]::WriteAllText((Join-Path $tempRoot 'PORTABLE-MANIFEST.json'), ($release | ConvertTo-Json -Depth 8) + "`r`n", [Text.UTF8Encoding]::new($false))

  & (Join-Path $PSScriptRoot 'verify-signatures.ps1') -StageOnly -AllowLocalDevelopmentSigning -InstalledDirectory $appRoot -SignToolPath $SignToolPath
  if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) { throw 'Portable app-stage signature verification failed.' }
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  [IO.Compression.ZipFile]::CreateFromDirectory($tempRoot, $zipPath, [IO.Compression.CompressionLevel]::Optimal, $false)
  $archive = [IO.Compression.ZipFile]::OpenRead($zipPath)
  try {
    if (-not ($archive.Entries | Where-Object FullName -eq 'app/application-stage-manifest.json')) { throw 'Portable ZIP does not contain the app-stage manifest.' }
    if ($archive.Entries | Where-Object { $_.FullName -match '(?i)\.pfx$|\.p12$|\.key$|(^|/)secrets?/' }) { throw 'Private signing material was included in the portable ZIP.' }
  } finally { $archive.Dispose() }
  $hash = (Get-FileHash -LiteralPath $zipPath -Algorithm SHA256).Hash.ToLowerInvariant()
  [IO.File]::WriteAllText($zipPath + '.sha256', ($hash + '  ' + (Split-Path -Leaf $zipPath) + "`r`n"), [Text.UTF8Encoding]::new($false))
  $completed = $true
  Write-Output ([pscustomobject]@{ Path=$zipPath; Sha256=$hash; Bytes=(Get-Item -LiteralPath $zipPath).Length; AppFiles=$appManifest.files.Count; SignedCodeFiles=$appManifest.signing.signedFiles; SignedWith='self-signed local development certificate'; ProductionQualified=$false; SmartAppControlTested=$false } | ConvertTo-Json -Compress)
} finally {
  if (Test-Path -LiteralPath $tempRoot -PathType Container) {
    $resolvedTemp = [IO.Path]::GetFullPath((Resolve-Path -LiteralPath $tempRoot).Path)
    if ([IO.Path]::GetDirectoryName($resolvedTemp) -ine $outputRoot.TrimEnd('\') -or -not [IO.Path]::GetFileName($resolvedTemp).StartsWith('.portable-build-')) { throw 'Refusing cleanup outside the exact generated portable build directory.' }
    Remove-Item -LiteralPath $resolvedTemp -Recurse -Force
  }
  if (-not $completed -and (Test-Path -LiteralPath $zipPath -PathType Leaf)) { Remove-Item -LiteralPath $zipPath -Force }
}
