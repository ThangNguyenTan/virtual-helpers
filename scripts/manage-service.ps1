param(
  [ValidateSet('start', 'stop', 'restart', 'status')]
  [string]$Action = 'status'
)

$ErrorActionPreference = 'SilentlyContinue'
$RootDir = Split-Path -Parent $PSScriptRoot
$PidFile = Join-Path $RootDir 'data\service.pid.json'
$VbsLauncher = Join-Path $RootDir 'scripts\start-virtual-helpers-hidden.vbs'

function Get-ServicePidInfo {
  if (Test-Path $PidFile) {
    try {
      return (Get-Content -Path $PidFile -Raw | ConvertFrom-Json)
    } catch {
      return $null
    }
  }
  return $null
}

function Stop-VirtualHelpersService {
  $info = Get-ServicePidInfo
  if ($info -and $info.watchdogPid) {
    $wp = Get-Process -Id ([int]$info.watchdogPid)
    if ($wp) {
      Stop-Process -Id $wp.Id -Force
      Write-Output "Stopped watchdog PID $($wp.Id)"
    }
  }
  if ($info -and $info.nodePid) {
    $np = Get-Process -Id ([int]$info.nodePid)
    if ($np) {
      Stop-Process -Id $np.Id -Force
      Write-Output "Stopped node PID $($np.Id)"
    }
  }
  # Also clean up any lingering watchdog or dist-server node process
  Get-CimInstance Win32_Process | Where-Object {
    ($_.Name -eq 'powershell.exe' -and $_.CommandLine -like '*virtual-helpers-watchdog.ps1*') -or
    ($_.Name -eq 'node.exe' -and $_.CommandLine -like '*office-hq-ui*dist-server*index.js*')
  } | ForEach-Object {
    Stop-Process -Id $_.ProcessId -Force
  }
  if (Test-Path $PidFile) {
    Remove-Item -Path $PidFile -Force
  }
}

function Start-VirtualHelpersService {
  $task = Get-ScheduledTask -TaskName 'VirtualHelpers-AlwaysOn' -ErrorAction SilentlyContinue
  if ($task) {
    Start-ScheduledTask -TaskName 'VirtualHelpers-AlwaysOn'
  } else {
    Start-Process -FilePath 'wscript.exe' -ArgumentList "`"$VbsLauncher`"" -WindowStyle Hidden
  }
  for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Milliseconds 500
    try {
      $r = Invoke-WebRequest -Uri 'http://127.0.0.1:4100/api/health' -TimeoutSec 2 -UseBasicParsing
      if ($r.StatusCode -eq 200) {
        Write-Output 'Virtual Helpers is UP on http://127.0.0.1:4100/ and http://127.0.0.1:5174/'
        return
      }
    } catch {}
  }
  Write-Error 'Timed out waiting for Virtual Helpers health check on :4100'
  exit 1
}

switch ($Action) {
  'stop' {
    Stop-VirtualHelpersService
  }
  'start' {
    Start-VirtualHelpersService
  }
  'restart' {
    Stop-VirtualHelpersService
    Start-Sleep -Milliseconds 400
    Start-VirtualHelpersService
  }
  'status' {
    $info = Get-ServicePidInfo
    $wAlive = $false
    $nAlive = $false
    if ($info -and $info.watchdogPid) { $wAlive = [bool](Get-Process -Id ([int]$info.watchdogPid)) }
    if ($info -and $info.nodePid) { $nAlive = [bool](Get-Process -Id ([int]$info.nodePid)) }
    $http4100 = $false
    $http5174 = $false
    try { $http4100 = (Invoke-WebRequest -Uri 'http://127.0.0.1:4100/api/health' -TimeoutSec 2 -UseBasicParsing).StatusCode -eq 200 } catch {}
    try { $http5174 = (Invoke-WebRequest -Uri 'http://127.0.0.1:5174/' -TimeoutSec 2 -UseBasicParsing).StatusCode -eq 200 } catch {}
    Write-Output "watchdogAlive=$wAlive (PID=$($info.watchdogPid)) nodeAlive=$nAlive (PID=$($info.nodePid)) :4100=$http4100 :5174=$http5174"
  }
}
