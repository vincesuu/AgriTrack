<#
Emulator regression test for Android activity recreation. Install the release APK
and sign in first. No records are written. Original display settings are restored.
Run from the project root: .\android\test-activity-recreation.ps1
#>
param(
  [ValidatePattern('^emulator-\d+$')]
  [string]$Serial = 'emulator-5554',
  [string]$AdbPath = (Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe')
)

$ErrorActionPreference = 'Stop'
$env:ANDROID_USER_HOME = Join-Path $env:TEMP 'agritrack-android'
$reportDirectory = Join-Path $PSScriptRoot 'app\build\reports'
$null = New-Item -ItemType Directory -Force -Path $reportDirectory
$testResults = [System.Collections.Generic.List[object]]::new()

function Invoke-Adb {
  param([string[]]$Arguments)
  # adb reports successful pulls on stderr in Windows PowerShell 5.
  $ErrorActionPreference = 'Continue'
  $output = & $AdbPath -s $Serial @Arguments 2>&1
  if ($LASTEXITCODE -ne 0) {
    throw "adb failed: $($Arguments[0..([Math]::Min(1, $Arguments.Length - 1))] -join ' ')"
  }
  return ($output -join "`n").Trim()
}

function Get-AppUi {
  $remote = '/data/local/tmp/agritrack-lifecycle-' + [guid]::NewGuid().ToString('N') + '.xml'
  for ($attempt = 0; $attempt -lt 3; $attempt++) {
    $dump = Invoke-Adb @('shell', 'uiautomator', 'dump', $remote)
    if ($dump -match 'dumped to:') {
      $local = Join-Path $reportDirectory 'activity-recreation-ui.xml'
      $null = Invoke-Adb @('pull', $remote, $local)
      return [xml](Get-Content -LiteralPath $local -Raw)
    }
    Start-Sleep -Milliseconds 300
  }
  throw 'Could not read a fresh emulator UI hierarchy.'
}

function Wait-AppReady {
  $deadline = [DateTime]::UtcNow.AddSeconds(45)
  do {
    try { $tree = Get-AppUi } catch {
      Start-Sleep -Milliseconds 300
      continue
    }
    $homeTabs = @($tree.SelectNodes('//node') | Where-Object {
      $_.package -eq 'com.agritrack' -and $_.'content-desc' -eq 'Home'
    })
    if ($homeTabs.Count -gt 0) {
      foreach ($label in @('Home', 'Farms', 'Crops', 'Activities', 'More')) {
        $tabs = @($tree.SelectNodes('//node') | Where-Object {
          $_.package -eq 'com.agritrack' -and $_.'content-desc' -eq $label
        })
        if ($tabs.Count -ne 1) { throw "Expected one $label navigation tab; found $($tabs.Count)." }
      }
      return $tree
    }
    Start-Sleep -Milliseconds 300
  } while ([DateTime]::UtcNow -lt $deadline)
  throw 'Authenticated navigation did not recover. Sign in before running this test.'
}

function Tap-Control {
  param([string]$Label)
  $tree = Wait-AppReady
  $control = $tree.SelectNodes('//node') | Where-Object {
    $_.package -eq 'com.agritrack' -and $_.'content-desc' -eq $Label
  } | Select-Object -First 1
  if (!$control) { throw "Control unavailable: $Label" }
  $bounds = [regex]::Matches($control.bounds, '\d+') | ForEach-Object { [int]$_.Value }
  $null = Invoke-Adb @('shell', 'input', 'tap',
    [string][int](($bounds[0] + $bounds[2]) / 2),
    [string][int](($bounds[1] + $bounds[3]) / 2))
}

function Open-NestedScreen {
  param([string]$Label)
  Tap-Control 'More'
  $tree = Wait-AppReady
  if (@($tree.SelectNodes('//node') | Where-Object { $_.'content-desc' -eq 'Back to More' }).Count) {
    Tap-Control 'Back to More'
  }
  Tap-Control $Label
  $null = Wait-AppReady
}

function Get-ActivityInstance {
  $dump = Invoke-Adb @('shell', 'dumpsys', 'activity', 'top')
  $appSection = [regex]::Match($dump, '(?ms)^\s*ACTIVITY com\.agritrack/\.MainActivity\b.*?(?=^\s*ACTIVITY |\z)').Value
  return [regex]::Match($appSection, 'Local Activity ([0-9a-f]+) State:').Groups[1].Value
}

function Assert-NavigationResponsive {
  Tap-Control 'Crops'
  $tree = Wait-AppReady
  if (@($tree.SelectNodes('//node') | Where-Object {
    $_.package -eq 'com.agritrack' -and $_.'content-desc' -eq 'Add crop'
  }).Count -ne 1) { throw 'Navigation did not respond after restoration.' }
}

function Test-ConfigurationChange {
  param([string]$Name, [string[]]$Change, [bool]$MustRecreate)
  $beforePid = Invoke-Adb @('shell', 'pidof', 'com.agritrack')
  $beforeInstance = Get-ActivityInstance
  if (!$beforeInstance) { throw 'Could not identify the current activity instance.' }
  $null = Invoke-Adb $Change
  Start-Sleep -Seconds 2
  try { $afterPid = Invoke-Adb @('shell', 'pidof', 'com.agritrack') } catch {
    throw "$Name terminated the app process."
  }
  if ($beforePid -ne $afterPid) { throw "$Name terminated or restarted the app process." }
  $null = Wait-AppReady
  $afterInstance = Get-ActivityInstance
  if ($MustRecreate -and $beforeInstance -eq $afterInstance) {
    throw "$Name did not exercise activity recreation."
  }
  # A post-recreation tap also checks that navigation is interactive.
  Assert-NavigationResponsive
  $testResults.Add([pscustomobject]@{
    Name = $Name; Passed = $true; ActivityRecreated = ($beforeInstance -ne $afterInstance)
    SameProcess = $true; UniqueNavigationTabs = $true; NavigationResponded = $true
  })
  Write-Output "PASS: $Name"
}

function Test-BackgroundProcessRestore {
  Open-NestedScreen 'Crop Problems. Track pests, diseases, deficiencies, and field issues.'
  $beforePid = Invoke-Adb @('shell', 'pidof', 'com.agritrack')
  $null = Invoke-Adb @('shell', 'input', 'keyevent', 'KEYCODE_HOME')
  Start-Sleep -Seconds 2
  # Kill the stopped process, preserving Android's saved activity/task state.
  $null = Invoke-Adb @('shell', 'am', 'kill', 'com.agritrack')
  Start-Sleep -Seconds 1
  try { $remainingPid = Invoke-Adb @('shell', 'pidof', 'com.agritrack') } catch { $remainingPid = '' }
  if ($remainingPid) { throw 'The background process was not terminated; restoration was not tested.' }
  $null = Invoke-Adb @('shell', 'am', 'start', '-W', '-n', 'com.agritrack/.MainActivity')
  $null = Wait-AppReady
  $afterPid = Invoke-Adb @('shell', 'pidof', 'com.agritrack')
  if ($beforePid -eq $afterPid) { throw 'Expected a new process after background process death.' }
  Assert-NavigationResponsive
  $testResults.Add([pscustomobject]@{
    Name = 'Background process death from nested Crop Problems'; Passed = $true
    ProcessRestarted = $true; AuthenticatedSessionRestored = $true
    UniqueNavigationTabs = $true; NavigationResponded = $true
  })
  Write-Output 'PASS: Background process death and authenticated restoration'
}

$originalFont = Invoke-Adb @('shell', 'settings', 'get', 'system', 'font_scale')
$size = Invoke-Adb @('shell', 'wm', 'size')
$density = Invoke-Adb @('shell', 'wm', 'density')
$originalSizeOverride = [regex]::Match($size, 'Override size:\s*(\d+x\d+)').Groups[1].Value
$originalDensityOverride = [regex]::Match($density, 'Override density:\s*(\d+)').Groups[1].Value
$effectiveSize = if ($originalSizeOverride) {
  [regex]::Match($originalSizeOverride, '(\d+)x(\d+)')
} else { [regex]::Match($size, 'Physical size:\s*(\d+)x(\d+)') }
$effectiveDensity = if ($originalDensityOverride) { [int]$originalDensityOverride } else {
  [int][regex]::Match($density, 'Physical density:\s*(\d+)').Groups[1].Value
}
$failure = $null
try {
  $null = Wait-AppReady
  Tap-Control 'Activities'
  $firstFont = if ($originalFont -eq '1.15') { '1.1' } else { '1.15' }
  Test-ConfigurationChange 'Font scale from Activities' @('shell', 'settings', 'put', 'system', 'font_scale', $firstFont) $true
  Open-NestedScreen 'Weather. Local farm conditions and upcoming forecasts.'
  Test-ConfigurationChange 'Font scale from nested Weather' @('shell', 'settings', 'put', 'system', 'font_scale', '1.3') $true
  Open-NestedScreen 'Farm Map. Explore farm locations across Bohol.'
  Test-ConfigurationChange 'Display density from nested Farm Map' @('shell', 'wm', 'density', [string]($effectiveDensity + 20)) $true
  $testSize = ([int]([int]$effectiveSize.Groups[1].Value * 0.8)).ToString() + 'x' + ([int]([int]$effectiveSize.Groups[2].Value * 0.8)).ToString()
  Test-ConfigurationChange 'Display size update' @('shell', 'wm', 'size', $testSize) $false
  Test-BackgroundProcessRestore
} catch {
  $failure = $_.Exception.Message
  Write-Output "FAIL: $failure"
} finally {
  $restored = $true
  $restoreFont = if ($originalFont -eq 'null') {
    @('shell', 'settings', 'delete', 'system', 'font_scale')
  } else { @('shell', 'settings', 'put', 'system', 'font_scale', $originalFont) }
  $restoreCommands = @(
    @('shell', 'wm', 'size', $(if ($originalSizeOverride) { $originalSizeOverride } else { 'reset' })),
    @('shell', 'wm', 'density', $(if ($originalDensityOverride) { $originalDensityOverride } else { 'reset' })),
    $restoreFont
  )
  foreach ($command in $restoreCommands) {
    try { $null = Invoke-Adb $command } catch { $restored = $false }
  }
  if (!$restored -and !$failure) { $failure = 'Could not restore all original display settings.' }
  $report = [pscustomobject]@{ Passed = ($null -eq $failure); Failure = $failure; Cases = @($testResults.ToArray()); DisplaySettingsRestored = $restored }
  $report | ConvertTo-Json -Depth 5 | Set-Content -Encoding UTF8 -LiteralPath (Join-Path $reportDirectory 'activity-recreation-results.json')
}
if ($failure) { throw $failure }
$null = Wait-AppReady
Write-Output 'PASS: Original display settings restored; authenticated app remains usable.'
