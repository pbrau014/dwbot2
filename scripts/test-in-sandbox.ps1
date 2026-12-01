[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$distRoot = Join-Path $projectRoot 'dist'
$sandboxFile = Join-Path $projectRoot 'test\dwbot2-sandbox.wsb'
$appId = 'Containers-DisposableClientVM'

function Get-WindowsEditionId {
  try { return [string](Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion' -ErrorAction Stop).EditionID }
  catch { return '' }
}

function Test-IsAdministrator {
  $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
  try {
    $principal = [Security.Principal.WindowsPrincipal]::new($identity)
    return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  } finally { $identity.Dispose() }
}

if (-not (Test-Path -LiteralPath $distRoot -PathType Container)) { throw "Portable package directory is missing: $distRoot" }
$portableZip = Get-ChildItem -LiteralPath $distRoot -Filter 'DWBOT-Portable-*.zip' -File | Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
if (-not $portableZip) { throw 'No Track 2 portable ZIP was found in dist. Build it with scripts/build-portable-zip.ps1 first.' }
if (-not (Test-Path -LiteralPath $sandboxFile -PathType Leaf)) { throw "Windows Sandbox configuration is missing: $sandboxFile" }
$checksumFile = $portableZip.FullName + '.sha256'
if (-not (Test-Path -LiteralPath $checksumFile -PathType Leaf)) { throw "Portable ZIP checksum sidecar is missing: $checksumFile" }
$checksumLine = (Get-Content -LiteralPath $checksumFile -Raw).Trim()
if ($checksumLine -notmatch '^([A-Fa-f0-9]{64})\s+') { throw 'Portable ZIP checksum sidecar has an invalid format.' }
$expectedHash = $Matches[1].ToLowerInvariant()
$actualHash = (Get-FileHash -LiteralPath $portableZip.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
if ($actualHash -ne $expectedHash) { throw 'Portable ZIP SHA-256 does not match its sidecar.' }

$edition = Get-WindowsEditionId
if ($edition -notmatch '^(Professional|Enterprise|Education|ProfessionalWorkstation|ProfessionalEducation|EnterpriseS)$') {
  Write-Error -ErrorAction Continue -Message ("Windows Sandbox requires a supported Windows Pro, Enterprise, or Education edition. This PC reports edition '{0}'. Windows Sandbox was not enabled or launched." -f $(if($edition){$edition}else{'unknown'}))
  exit 2
}

$administrator = Test-IsAdministrator
try {
  $feature = Get-WindowsOptionalFeature -Online -FeatureName $appId -ErrorAction Stop
} catch {
  if (-not $administrator) {
    Write-Error -ErrorAction Continue -Message 'Windows Sandbox status cannot be queried without Administrator rights. Re-run this script from an elevated PowerShell window on Windows Pro, Enterprise, or Education.'
    exit 2
  }
  throw ("Could not query the Windows Sandbox feature: {0}" -f $_.Exception.Message)
}

if ($feature.State -ne 'Enabled') {
  if (-not $administrator) {
    Write-Error -ErrorAction Continue -Message ("Windows Sandbox is {0}. Enabling it requires Administrator rights and may require a reboot. Re-run this script elevated." -f $feature.State)
    exit 2
  }
  $result = Enable-WindowsOptionalFeature -Online -FeatureName $appId -All -NoRestart -ErrorAction Stop
  if ($result.RestartNeeded) {
    Write-Output 'Windows Sandbox was enabled, but Windows requires a reboot. Restart the PC, then run this script again.'
    exit 3
  }
  $feature = Get-WindowsOptionalFeature -Online -FeatureName $appId -ErrorAction Stop
  if ($feature.State -ne 'Enabled') { throw "Windows Sandbox feature did not reach Enabled state (state: $($feature.State))." }
}

Write-Output ("Opening Windows Sandbox with {0}. The mapped dist folder is read-only; extracted files and app data inside Sandbox are disposable." -f $portableZip.Name)
try { Start-Process -FilePath $sandboxFile -ErrorAction Stop }
catch { throw ("Windows Sandbox is enabled, but its .wsb file could not be opened: {0}" -f $_.Exception.Message) }
