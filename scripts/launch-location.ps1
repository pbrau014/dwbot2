function Test-DwbotTemporaryLaunchPath {
  [CmdletBinding()]
  param(
    [Parameter(Mandatory=$true)][string]$ApplicationRoot,
    [Parameter(Mandatory=$true)][string]$TemporaryRoot
  )

  try {
    $applicationPath = [IO.Path]::GetFullPath($ApplicationRoot).TrimEnd('\','/')
    $temporaryPath = [IO.Path]::GetFullPath($TemporaryRoot).TrimEnd('\','/')
    if ([string]::IsNullOrWhiteSpace($applicationPath) -or [string]::IsNullOrWhiteSpace($temporaryPath)) { return $false }
    if ($applicationPath.Equals($temporaryPath,[StringComparison]::OrdinalIgnoreCase)) { return $true }
    $temporaryPrefix = $temporaryPath + [IO.Path]::DirectorySeparatorChar
    $applicationPrefix = $applicationPath + [IO.Path]::DirectorySeparatorChar
    return $applicationPrefix.StartsWith($temporaryPrefix,[StringComparison]::OrdinalIgnoreCase)
  } catch {
    return $false
  }
}

function Confirm-DwbotMicrosoftDistributableCodeTerms {
  param(
    [Parameter(Mandatory=$true)][string]$TermsPath,
    [ValidatePattern('\AHKCU:\\Software(?:\\DWBOT-Install-Test-[A-Za-z0-9_-]+)?\z')]
    [string]$RegistrySoftwareRoot = 'HKCU:\Software'
  )
  $ErrorActionPreference = 'Stop'
  $bytes = [IO.File]::ReadAllBytes($TermsPath)
  $terms = [Text.UTF8Encoding]::new($false,$true).GetString($bytes)
  if ([string]::IsNullOrWhiteSpace($terms)) { throw 'Microsoft Distributable Code terms are empty.' }
  $algorithm = [Security.Cryptography.SHA256]::Create()
  try { $digest = ([BitConverter]::ToString($algorithm.ComputeHash($bytes))).Replace('-','').ToLowerInvariant() }
  finally { $algorithm.Dispose() }

  $keyPath = $RegistrySoftwareRoot.Substring('HKCU:\'.Length) + '\DWBOT\MicrosoftDistributableCodeAgreement'
  $key = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey($keyPath)
  if ($null -ne $key) {
    try { if ([string]$key.GetValue($digest) -ceq 'accepted') { return } }
    finally { $key.Dispose() }
  }

  if ($RegistrySoftwareRoot -ne 'HKCU:\Software') {
    throw 'The isolated installer profile has no matching Microsoft terms receipt.'
  }
  Add-Type -AssemblyName System.Windows.Forms
  $choice = [Windows.Forms.MessageBox]::Show(
    ($terms + "`r`n`r`nDo you agree to these terms? Choose Yes to accept or No to decline."),
    'DWBOT Microsoft Distributable Code Terms',
    [Windows.Forms.MessageBoxButtons]::YesNo,
    [Windows.Forms.MessageBoxIcon]::Information,
    [Windows.Forms.MessageBoxDefaultButton]::Button2
  )
  if ($choice -ne [Windows.Forms.DialogResult]::Yes) { throw 'Microsoft Distributable Code terms were declined.' }
  $key = [Microsoft.Win32.Registry]::CurrentUser.CreateSubKey($keyPath)
  try { $key.SetValue($digest,'accepted',[Microsoft.Win32.RegistryValueKind]::String) }
  finally { $key.Dispose() }
}
