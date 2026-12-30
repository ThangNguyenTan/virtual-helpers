$ErrorActionPreference = 'Continue'

$RootDir = Split-Path -Parent $PSScriptRoot
$AppDir = Join-Path $RootDir 'apps\office-hq-ui'
$EntryJs = Join-Path $AppDir 'dist-server\index.js'
$NodeCmd = Get-Command node -ErrorAction SilentlyContinue
$NodeExe = if ($NodeCmd) { $NodeCmd.Source } else { 'C:\Program Files\nodejs\node.exe' }
$DataDir = Join-Path $RootDir 'data'
$LogFile = Join-Path $DataDir 'service.log'
$OutLog = Join-Path $DataDir 'service.out.log'
$ErrLog = Join-Path $DataDir 'service.err.log'
$PidFile = Join-Path $DataDir 'service.pid.json'

if (-not (Test-Path $DataDir)) {
  New-Item -ItemType Directory -Path $DataDir -Force | Out-Null
}

function Write-SvcLog {
  param([string]$Message)
  try {
    if ((Test-Path $LogFile) -and ((Get-Item $LogFile).Length -gt 2MB)) {
      $backup = "$LogFile.1"
      if (Test-Path $backup) { Remove-Item $backup -Force -ErrorAction SilentlyContinue }
      Move-Item $LogFile $backup -Force -ErrorAction SilentlyContinue
    }
    $ts = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss')
    Add-Content -Path $LogFile -Value "[$ts] $Message" -Encoding UTF8
  } catch {
    # Ignore transient log errors
  }
}

$createdNew = $false
$mutex = New-Object System.Threading.Mutex($true, 'Local\VirtualHelpersAlwaysOnWatchdog', [ref]$createdNew)
if (-not $createdNew) {
  exit 0
}

Write-SvcLog "Watchdog started (PID=$PID)"

try {
  while ($true) {
    if (-not (Test-Path $EntryJs)) {
      Write-SvcLog "ERROR: Missing $EntryJs; retrying in 5s"
      Start-Sleep -Seconds 5
      continue
    }

    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $NodeExe
    $psi.Arguments = "`"$EntryJs`""
    $psi.WorkingDirectory = $AppDir
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.EnvironmentVariables['HQ_API_HOST'] = '127.0.0.1'
    $psi.EnvironmentVariables['HQ_API_PORT'] = '4100'
    $psi.EnvironmentVariables['HQ_EXTRA_PORTS'] = '5174'
    $psi.EnvironmentVariables['NODE_ENV'] = 'production'

    $proc = New-Object System.Diagnostics.Process
    $proc.StartInfo = $psi

    $outWriter = [System.IO.StreamWriter]::new($OutLog, $true, [System.Text.Encoding]::UTF8)
    $errWriter = [System.IO.StreamWriter]::new($ErrLog, $true, [System.Text.Encoding]::UTF8)
    $outWriter.AutoFlush = $true
    $errWriter.AutoFlush = $true

    $outEvent = Register-ObjectEvent -InputObject $proc -EventName OutputDataReceived -Action {
      if ($EventArgs.Data) {
        try { $Event.MessageData.WriteLine($EventArgs.Data) } catch {}
      }
    } -MessageData $outWriter

    $errEvent = Register-ObjectEvent -InputObject $proc -EventName ErrorDataReceived -Action {
      if ($EventArgs.Data) {
        try { $Event.MessageData.WriteLine($EventArgs.Data) } catch {}
      }
    } -MessageData $errWriter

    $started = $proc.Start()
    if (-not $started) {
      Write-SvcLog "ERROR: Failed to launch node process"
      Start-Sleep -Seconds 3
      continue
    }
    $proc.BeginOutputReadLine()
    $proc.BeginErrorReadLine()

    $pidInfo = @{
      watchdogPid = $PID
      nodePid = $proc.Id
      startedAt = (Get-Date).ToString('o')
      ports = @(4100, 5174)
    } | ConvertTo-Json
    Set-Content -Path $PidFile -Value $pidInfo -Encoding UTF8

    Write-SvcLog "Started Virtual Helpers server (NodePID=$($proc.Id)) on :4100 and :5174"

    $bootTime = Get-Date
    $consecutiveFails = 0

    while (-not $proc.HasExited) {
      Start-Sleep -Seconds 10
      if ($proc.HasExited) { break }
      if (((Get-Date) - $bootTime).TotalSeconds -lt 15) { continue }
      try {
        $resp = Invoke-WebRequest -Uri 'http://127.0.0.1:4100/api/health' -TimeoutSec 5 -UseBasicParsing
        if ($resp.StatusCode -eq 200) {
          $consecutiveFails = 0
        } else {
          $consecutiveFails++
        }
      } catch {
        $consecutiveFails++
      }
      if ($consecutiveFails -ge 3) {
        Write-SvcLog "Health check failed 3 consecutive times; killing hung NodePID=$($proc.Id)"
        try { $proc.Kill() } catch {}
        break
      }
    }

    $exitCode = $null
    try {
      $proc.WaitForExit(2000) | Out-Null
      $exitCode = $proc.ExitCode
    } catch {}

    Unregister-Event -SubscriptionId $outEvent.Id -ErrorAction SilentlyContinue
    Unregister-Event -SubscriptionId $errEvent.Id -ErrorAction SilentlyContinue
    try { $outWriter.Dispose() } catch {}
    try { $errWriter.Dispose() } catch {}
    try { $proc.Dispose() } catch {}

    Write-SvcLog "Node process exited (code=$exitCode); restarting in 2s"
    Start-Sleep -Seconds 2
  }
} finally {
  try { $mutex.ReleaseMutex() } catch {}
  try { $mutex.Dispose() } catch {}
}
