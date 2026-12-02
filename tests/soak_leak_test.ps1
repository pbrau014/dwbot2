$ErrorActionPreference = 'Stop'
$nodeExe = (Get-Command node.exe).Source
$outputPath = [IO.Path]::GetTempFileName()
$errorPath = [IO.Path]::GetTempFileName()
$samples = [Collections.Generic.List[int]]::new()
try {
    $run = Start-Process -FilePath $nodeExe -ArgumentList 'soak_leak_test.mjs' -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput $outputPath -RedirectStandardError $errorPath
    try {
        while (!$run.WaitForExit(5000)) {
            $run.Refresh()
            try { $samples.Add($run.HandleCount) }
            catch [InvalidOperationException] { if (!$run.HasExited) { throw } }
        }
        if ($run.ExitCode -ne 0) {
            Get-Content -LiteralPath $errorPath -Tail 20
            throw "Soak worker exited with code $($run.ExitCode)."
        }
        $result = Get-Content -LiteralPath $outputPath -Raw | ConvertFrom-Json
        $warm = @($samples | Select-Object -Skip 12)
        if ($warm.Count -lt 20) { throw 'Too few Windows handle samples.' }
        $peak = ($warm | Measure-Object -Maximum).Maximum
        [pscustomobject]@{
            RefreshTicks = $result.ticks
            Heartbeats = $result.heartbeats
            PeakWorkingSetBytes = ($result.samples.rss | Measure-Object -Maximum).Maximum
            WindowsHandleSamples = $warm.Count
            WarmHandles = $warm[0]
            PeakHandles = $peak
            FinalHandles = $warm[-1]
        } | ConvertTo-Json -Compress
        if ($peak -gt $warm[0] + 16) { throw 'Windows handle count exceeded the warmed baseline by 16.' }
    } finally {
        if (!$run.HasExited) { $run.Kill(); $run.WaitForExit() }
        $run.Dispose()
    }
} finally {
    Remove-Item -LiteralPath $outputPath,$errorPath -ErrorAction SilentlyContinue
}
